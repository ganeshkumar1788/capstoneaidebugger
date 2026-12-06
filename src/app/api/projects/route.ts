import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db";

interface CreateProjectBody {
  name?: unknown;
  mcuFamily?: unknown;
  mcuPart?: unknown;
  boardRevision?: unknown;
  symptomSummary?: unknown;
}

export async function GET() {
  const db = getDb();
  if (!db) {
    return NextResponse.json({
      mode: "preview_no_db",
      projects: [],
    });
  }

  try {
    const rows = await db
      .select()
      .from(schema.projects)
      .orderBy(desc(schema.projects.createdAt))
      .limit(20);

    return NextResponse.json({
      mode: "postgresql",
      projects: rows,
    });
  } catch {
    return NextResponse.json({
      mode: "preview_fallback",
      projects: [],
    });
  }
}

export async function POST(request: Request) {
  let body: CreateProjectBody;
  try {
    body = (await request.json()) as CreateProjectBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const mcuFamily = typeof body.mcuFamily === "string" ? body.mcuFamily.trim() : "esp32";
  const mcuPart = typeof body.mcuPart === "string" ? body.mcuPart.trim() : "ESP32-WROOM-32";
  const boardRevision = typeof body.boardRevision === "string" ? body.boardRevision.trim() : "rev-1.0";
  const symptomSummary = typeof body.symptomSummary === "string" ? body.symptomSummary.trim() : "";

  if (!name || !symptomSummary) {
    return NextResponse.json(
      { error: "Project name and symptom summary are required." },
      { status: 400 },
    );
  }

  const db = getDb();
  if (db) {
    try {
      const [created] = await db
        .insert(schema.projects)
        .values({
          name,
          mcuFamily,
          mcuPart,
          boardRevision,
          symptomSummary,
          status: "draft",
        })
        .returning();

      return NextResponse.json({
        mode: "postgresql",
        project: created,
      });
    } catch {
      // Fallback to client preview response when DB is unreachable
    }
  }

  return NextResponse.json({
    mode: "preview_no_db",
    project: {
      id: `local-${Date.now()}`,
      name,
      mcuFamily,
      mcuPart,
      boardRevision,
      symptomSummary,
      status: "preview",
      createdAt: new Date().toISOString(),
    },
  });
}
