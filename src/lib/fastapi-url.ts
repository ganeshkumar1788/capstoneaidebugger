/**
 * Resolves the optional Python FastAPI diagnostic backend URL.
 * - Uses explicit FASTAPI_BACKEND_URL when configured (local or Vercel).
 * - On Vercel without FASTAPI_BACKEND_URL, skips localhost probing so serverless
 *   deterministic fallback runs without timeout overhead.
 * - Locally (both `next dev` and `next start`), defaults to http://127.0.0.1:8000.
 */
export function getFastApiBaseUrl(): string {
  const configured = process.env.FASTAPI_BACKEND_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }
  if (process.env.VERCEL === "1") {
    return "";
  }
  return "http://127.0.0.1:8000";
}
