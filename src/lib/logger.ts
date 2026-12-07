/**
 * Structured request observability logger.
 * Never logs raw source code, uploaded images, or secret environment values.
 */
export function logApiEvent(event: {
  route: string;
  status: number;
  durationMs: number;
  detail?: string;
}) {
  const payload = {
    ts: new Date().toISOString(),
    service: "periscope-api",
    route: event.route,
    status: event.status,
    durationMs: Number(event.durationMs.toFixed(1)),
    ...(event.detail ? { detail: event.detail } : {}),
  };
  if (event.status >= 500) {
    console.error(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}
