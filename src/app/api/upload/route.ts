import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { checkRateLimit } from "@/lib/rate-limit";
import { logApiEvent } from "@/lib/logger";
import { getFastApiBaseUrl } from "@/lib/fastapi-url";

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

export async function POST(request: Request) {
  const start = performance.now();
  const rl = checkRateLimit(request, "upload", 60, 60_000);
  if (!rl.allowed) {
    logApiEvent({ route: "/api/upload", status: 429, durationMs: performance.now() - start });
    return NextResponse.json(
      { error: "Upload rate limit exceeded. Please wait before uploading again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data upload." }, { status: 400 });
  }

  const file = formData.get("file");
  const kindRaw = formData.get("kind");
  const kind = typeof kindRaw === "string" ? kindRaw : "general";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing 'file' field in upload." }, { status: 400 });
  }

  const safeName = sanitizeFilename(file.name);
  const ext = path.extname(safeName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    logApiEvent({ route: "/api/upload", status: 400, durationMs: performance.now() - start, detail: "disallowed_extension" });
    return NextResponse.json(
      {
        error: `Unsupported extension '${ext || "none"}'. Only safe code, schematic, image, PDF, and log files are accepted.`,
      },
      { status: 400 },
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    logApiEvent({ route: "/api/upload", status: 413, durationMs: performance.now() - start, detail: "oversized" });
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
      proxyForm.append("kind", kind);
      const upstream = await fetch(`${fastapiUrl}/api/v1/upload/inspect`, {
        method: "POST",
        body: proxyForm,
        signal: AbortSignal.timeout(6000),
      });
      if (upstream.ok) {
        const upstreamData = (await upstream.json()) as Record<string, unknown>;
        logApiEvent({ route: "/api/upload", status: 200, durationMs: performance.now() - start, detail: "python_fastapi" });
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
  let extractionStatus = "extracted";
  let extractionNote = "Validated safely on server (uploaded files are never executed).";

  if (ext === ".pdf") {
    extractionStatus = "unavailable_requires_fastapi_pymupdf";
    extractionNote =
      "PDF stored safely. Connect FASTAPI_BACKEND_URL (with PyMuPDF) for automatic page text extraction, or enter schematic connections manually.";
  } else if (ext === ".png" || ext === ".jpg" || ext === ".jpeg") {
    extractionStatus = "unavailable_requires_gemini_key";
    extractionNote =
      "Image preserved safely. Connect FASTAPI_BACKEND_URL + GEMINI_API_KEY for multimodal OCR, or type/edit extracted text manually.";
  } else {
    extractedText = bytes.toString("utf-8").slice(0, 60000);
    extractionNote = "UTF-8 source/log text validated and parsed safely.";
  }

  logApiEvent({ route: "/api/upload", status: 200, durationMs: performance.now() - start, detail: "nextjs_validated_storage" });
  return NextResponse.json({
    filename: safeName,
    extension: ext,
    sizeBytes: file.size,
    storageRef,
    extractedText,
    pages: [],
    pageCount: 0,
    extractedConnections: [],
    extractionStatus,
    extractionNote,
    handledBy: "nextjs_validated_storage",
  });
}
