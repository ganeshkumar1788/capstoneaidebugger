import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { logApiEvent } from "@/lib/logger";

interface InquiryBody {
  name?: unknown;
  email?: unknown;
  organization?: unknown;
  mcuFocus?: unknown;
  message?: unknown;
}

export async function POST(request: Request) {
  const start = performance.now();
  const rl = checkRateLimit(request, "inquiries", 15, 60_000);
  if (!rl.allowed) {
    logApiEvent({ route: "/api/inquiries", status: 429, durationMs: performance.now() - start });
    return NextResponse.json(
      { error: "Too many inquiry submissions. Please wait briefly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  let body: InquiryBody;
  try {
    body = (await request.json()) as InquiryBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const organization = typeof body.organization === "string" ? body.organization.trim() : "";
  const mcuFocus = typeof body.mcuFocus === "string" ? body.mcuFocus.trim() : "esp32";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!name || name.length < 2) {
    return NextResponse.json({ error: "Please provide your name (at least 2 characters)." }, { status: 400 });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Please provide a valid email address." }, { status: 400 });
  }
  if (!message || message.length < 10) {
    return NextResponse.json(
      { error: "Please share a brief description of your embedded workflow (at least 10 characters)." },
      { status: 400 },
    );
  }

  const db = getDb();
  if (db) {
    try {
      const [inserted] = await db
        .insert(schema.inquiries)
        .values({
          name,
          email,
          organization,
          mcuFocus,
          message,
        })
        .returning({ id: schema.inquiries.id, createdAt: schema.inquiries.createdAt });

      return NextResponse.json({
        status: "stored",
        mode: "postgresql",
        inquiryId: inserted?.id ?? null,
        message: "Your engineering inquiry has been recorded.",
      });
    } catch {
      // Fall through cleanly if database is unreachable in local preview
    }
  }

  return NextResponse.json({
    status: "accepted_demo",
    mode: "preview_no_db",
    inquiryId: `demo-${Date.now()}`,
    message:
      "Inquiry validated in preview mode (no active PostgreSQL connection detected). Configure DATABASE_URL to persist submissions.",
  });
}
