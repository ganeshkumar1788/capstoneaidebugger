import { NextResponse } from "next/server";
import { runDeterministicInvestigation } from "@/lib/diagnostic-engine/correlator";
import type { InvestigationRequestPayload } from "@/lib/backend-contracts";
import { checkRateLimit } from "@/lib/rate-limit";
import { logApiEvent } from "@/lib/logger";
import { getFastApiBaseUrl } from "@/lib/fastapi-url";

export async function POST(request: Request) {
  const start = performance.now();
  const rl = checkRateLimit(request, "investigate", 30, 60_000);
  if (!rl.allowed) {
    logApiEvent({ route: "/api/investigate", status: 429, durationMs: performance.now() - start });
    return NextResponse.json(
      { error: "Investigation rate limit exceeded. Please wait briefly before retrying." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  let body: Partial<InvestigationRequestPayload>;
  try {
    body = (await request.json()) as Partial<InvestigationRequestPayload>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!body.hardware || !body.hardware.mcuFamily) {
    return NextResponse.json(
      { error: "Target hardware selection with mcuFamily is required." },
      { status: 400 },
    );
  }

  const payload: InvestigationRequestPayload = {
    projectId: body.projectId,
    hardware: body.hardware,
    firmwareFiles: Array.isArray(body.firmwareFiles) ? body.firmwareFiles : [],
    schematic: body.schematic,
    errorScreenshots: Array.isArray(body.errorScreenshots) ? body.errorScreenshots : [],
    errorLogs: Array.isArray(body.errorLogs) ? body.errorLogs : [],
  };

  const hasAnyEvidence =
    payload.firmwareFiles.some((f) => f.content.trim().length > 0) ||
    Boolean(
      payload.schematic &&
        (payload.schematic.connections.length > 0 || payload.schematic.previewDataUrl),
    ) ||
    payload.errorScreenshots.length > 0 ||
    payload.errorLogs.some((l) => l.content.trim().length > 0);

  if (!hasAnyEvidence) {
    return NextResponse.json(
      {
        error:
          "Provide at least one evidence input (code, schematic, screenshot, or log) before starting investigation.",
      },
      { status: 400 },
    );
  }

  // Proxy to Python FastAPI + LangGraph backend when configured or running in local dev
  const fastapiUrl = getFastApiBaseUrl();
  if (fastapiUrl) {
    try {
      const upstream = await fetch(`${fastapiUrl}/api/v1/investigate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      if (upstream.ok) {
        const upstreamResult = (await upstream.json()) as Record<string, unknown>;
        logApiEvent({
          route: "/api/investigate",
          status: 200,
          durationMs: performance.now() - start,
          detail: `python_fastapi:${payload.hardware.mcuFamily}`,
        });
        return NextResponse.json({
          ...upstreamResult,
          executionSource: "python_fastapi_langgraph",
        });
      }
    } catch {
      // Fall back cleanly to deterministic TypeScript adapter
    }
  }

  const result = runDeterministicInvestigation(payload);
  const executionSource =
    process.env.VERCEL === "1"
      ? "nextjs_deterministic_serverless"
      : "nextjs_deterministic_fallback";

  logApiEvent({
    route: "/api/investigate",
    status: 200,
    durationMs: performance.now() - start,
    detail: `${executionSource}:${payload.hardware.mcuFamily}`,
  });

  return NextResponse.json({
    ...result,
    executionSource,
  });
}
