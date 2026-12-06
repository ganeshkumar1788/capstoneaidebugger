import { NextResponse } from "next/server";
import { runDeterministicInvestigation } from "@/lib/diagnostic-engine/correlator";
import type { InvestigationRequestPayload } from "@/lib/backend-contracts";

function getFastApiBaseUrl(): string {
  const configured = process.env.FASTAPI_BACKEND_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "development") return "http://127.0.0.1:8000";
  return "";
}

export async function POST(request: Request) {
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
  return NextResponse.json({
    ...result,
    executionSource:
      process.env.VERCEL === "1"
        ? "nextjs_deterministic_serverless"
        : "nextjs_deterministic_fallback",
  });
}
