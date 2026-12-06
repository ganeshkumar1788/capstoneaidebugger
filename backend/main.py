from __future__ import annotations

import os
import re
import uuid
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from graph import LANGGRAPH_AVAILABLE, execute_investigation_pipeline

try:
    import pymupdf

    PYMUPDF_AVAILABLE = True
except Exception:
    PYMUPDF_AVAILABLE = False

try:
    from google import genai

    GENAI_SDK_AVAILABLE = True
except Exception:
    GENAI_SDK_AVAILABLE = False

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB per file
TEMP_UPLOAD_DIR = Path(__file__).parent / ".tmp_uploads"
TEMP_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {
    ".c", ".cpp", ".h", ".hpp", ".ino", ".py", ".s",
    ".json", ".yaml", ".yml", ".toml", ".ini", ".conf",
    ".png", ".jpg", ".jpeg", ".pdf", ".log", ".txt", ".csv",
}

app = FastAPI(title="PeriScope AI Diagnostic Backend", version="0.1.0")

cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


class InvestigateRequest(BaseModel):
    projectId: str | None = None
    hardware: dict[str, Any]
    firmwareFiles: list[dict[str, Any]] = []
    schematic: dict[str, Any] | None = None
    errorScreenshots: list[dict[str, Any]] = []
    errorLogs: list[dict[str, Any]] = []


@app.get("/health")
def health() -> dict[str, Any]:
    gemini_key = bool(os.getenv("GEMINI_API_KEY", "").strip())
    qdrant_url = bool(os.getenv("QDRANT_URL", "").strip())
    return {
        "status": "ok",
        "service": "periscope-python-fastapi",
        "capabilities": {
            "langgraph": LANGGRAPH_AVAILABLE,
            "pymupdf": PYMUPDF_AVAILABLE,
            "geminiSdk": GENAI_SDK_AVAILABLE,
            "geminiApiKeyConfigured": gemini_key,
            "qdrantConfigured": qdrant_url,
        },
    }


@app.post("/api/v1/upload/inspect")
async def upload_inspect(file: UploadFile = File(...)) -> dict[str, Any]:
    raw_name = Path(file.filename or "upload.txt").name
    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", raw_name)
    ext = Path(safe_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file extension '{ext}'. Only safe code, schematic, image, PDF, and log formats are accepted.",
        )

    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds {MAX_UPLOAD_BYTES // (1024 * 1024)} MB safety limit.",
        )

    temp_path = TEMP_UPLOAD_DIR / f"{uuid.uuid4().hex}-{safe_name}"
    temp_path.write_bytes(data)

    extracted_text = ""
    extraction_note = "Stored safely for analysis (uploaded files are never executed)."

    if ext == ".pdf":
        if PYMUPDF_AVAILABLE:
            try:
                doc = pymupdf.open(stream=data, filetype="pdf")
                pages_text = [page.get_text() for page in doc]
                extracted_text = "\n".join(pages_text)[:12000]
                extraction_note = f"Extracted text from {len(doc)} PDF page(s) via PyMuPDF."
            except Exception as exc:
                extraction_note = f"PyMuPDF parse note: {exc}"
        else:
            extraction_note = "PyMuPDF unavailable in current Python environment."
    elif ext in {".png", ".jpg", ".jpeg"}:
        gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
        if gemini_key and GENAI_SDK_AVAILABLE:
            try:
                client = genai.Client(api_key=gemini_key)
                mime = "image/png" if ext == ".png" else "image/jpeg"
                resp = client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=[
                        {
                            "inline_data": {"mime_type": mime, "data": data},
                        },
                        "Extract visible text, pin labels, or IDE error messages verbatim. If anything is blurry or unreadable, explicitly mark it [UNCERTAIN].",
                    ],
                )
                extracted_text = resp.text or ""
                extraction_note = "Extracted via Gemini multimodal vision."
            except Exception as exc:
                extraction_note = f"Gemini extraction fallback ({exc}); manual text edit enabled."
        else:
            extraction_note = "Original image preserved. Set server GEMINI_API_KEY for automatic multimodal OCR, or paste/edit extracted text manually."
    else:
        extracted_text = data.decode("utf-8", errors="replace")[:50000]
        extraction_note = "Decoded UTF-8 text safely for deterministic static parsing."

    return {
        "filename": safe_name,
        "extension": ext,
        "sizeBytes": len(data),
        "storageRef": temp_path.name,
        "extractedText": extracted_text,
        "extractionNote": extraction_note,
    }


@app.post("/api/v1/investigate")
def investigate(payload: InvestigateRequest) -> dict[str, Any]:
    return execute_investigation_pipeline(payload.model_dump())
