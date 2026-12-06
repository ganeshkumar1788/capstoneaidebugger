import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB serverless-safe payload limit
const TEMP_DIR = path.join(os.tmpdir(), "periscope-uploads");

const ALLOWED_EXTENSIONS = new Set([
  ".c", ".cpp", ".h", ".hpp", ".ino", ".py", ".s",
  ".json", ".yaml", ".yml", ".toml", ".ini", ".conf",
  ".png", ".jpg", ".jpeg", ".pdf", ".log", ".txt", ".csv",
]);

function sanitizeFilename(raw: string): string {
  const base = path.basename(raw || "upload.txt");
  return base.replace(/[^A-Za-z0-9._-]/g, "_");
}

function getFastApiBaseUrl(): string {
  const configured = process.env.FASTAPI_BACKEND_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "development") return "http://127.0.0.1:8000";
  return "";
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data upload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing 'file' field in upload." }, { status: 400 });
  }

  const safeName = sanitizeFilename(file.name);
  const ext = path.extname(safeName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return NextResponse.json(
      {
        error: `Unsupported extension '${ext || "none"}'. Only safe code, schematic, image, PDF, and log files are accepted.`,
      },
      { status: 400 },
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "Uploaded file exceeds the 4 MB limit." },
      { status: 413 },
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());

  // Forward to Python FastAPI upload inspector when configured or running locally
  const fastapiUrl = getFastApiBaseUrl();
  if (fastapiUrl) {
    try {
      const proxyForm = new FormData();
      proxyForm.append(
        "file",
        new Blob([bytes], { type: file.type || "application/octet-stream" }),
        safeName,
      );
      const upstream = await fetch(`${fastapiUrl}/api/v1/upload/inspect`, {
        method: "POST",
        body: proxyForm,
        signal: AbortSignal.timeout(4000),
      });
      if (upstream.ok) {
        const upstreamData = (await upstream.json()) as Record<string, unknown>;
        return NextResponse.json({
          ...upstreamData,
          handledBy: "python_fastapi",
        });
      }
    } catch {
      // Fall back safely to serverless /tmp storage
    }
  }

  const storageRef = `${crypto.randomUUID()}-${safeName}`;
  try {
    await mkdir(TEMP_DIR, { recursive: true });
    await writeFile(path.join(TEMP_DIR, storageRef), bytes);
  } catch {
    // Non-fatal if ephemeral storage is unavailable
  }

  let extractedText = "";
  let extractionNote = "Validated safely on server (uploaded files are never executed).";

  if (ext === ".pdf") {
    extractionNote =
      "PDF validated safely. Connect FASTAPI_BACKEND_URL (with PyMuPDF) for automatic PDF text extraction, or enter schematic connections manually.";
  } else if (ext === ".png" || ext === ".jpg" || ext === ".jpeg") {
    extractionNote =
      "Image preserved safely. Connect FASTAPI_BACKEND_URL + GEMINI_API_KEY for multimodal OCR, or type/edit extracted text manually.";
  } else {
    extractedText = bytes.toString("utf-8").slice(0, 60000);
    extractionNote = "UTF-8 source/log text validated and parsed safely.";
  }

  return NextResponse.json({
    filename: safeName,
    extension: ext,
    sizeBytes: file.size,
    storageRef,
    extractedText,
    extractionNote,
    handledBy: "nextjs_validated_storage",
  });
}
