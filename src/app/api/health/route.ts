import { NextResponse } from "next/server";
import { getDb } from "@/db";

function getFastApiBaseUrl(): string {
  const configured = process.env.FASTAPI_BACKEND_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "development") return "http://127.0.0.1:8000";
  return "";
}

export async function GET() {
  const dbConfigured = Boolean(process.env.DATABASE_URL?.trim());
  const db = getDb();

  const fastapiUrl = getFastApiBaseUrl();
  let fastapiOnline = false;
  let fastapiCapabilities: Record<string, boolean> | null = null;

  if (fastapiUrl) {
    try {
      const res = await fetch(`${fastapiUrl}/health`, {
        signal: AbortSignal.timeout(1500),
      });
      if (res.ok) {
        const data = (await res.json()) as { capabilities?: Record<string, boolean> };
        fastapiOnline = true;
        fastapiCapabilities = data.capabilities ?? null;
      }
    } catch {
      fastapiOnline = false;
    }
  }

  return NextResponse.json({
    status: "ok",
    service: "periscope-ai-web",
    timestamp: new Date().toISOString(),
    integrations: {
      database: dbConfigured && db ? "configured" : "not_configured_demo_fallback",
      fastapiBackend: fastapiOnline
        ? "online"
        : fastapiUrl
          ? "offline_using_deterministic_fallback"
          : "serverless_deterministic_mode",
      fastapiCapabilities,
      geminiApiKey:
        Boolean(process.env.GEMINI_API_KEY?.trim()) ||
        Boolean(fastapiCapabilities?.geminiApiKeyConfigured)
          ? "configured"
          : "not_configured",
      qdrant:
        Boolean(process.env.QDRANT_URL?.trim()) ||
        Boolean(fastapiCapabilities?.qdrantConfigured)
          ? "configured"
          : "not_configured_local_adapter_index",
    },
  });
}
