# PeriScope AI — Universal Embedded Intelligence & Root Cause Analysis Platform

**See Beyond the Signal. Find the Root Cause.**

PeriScope AI investigates embedded hardware and firmware failures by correlating four technical evidence categories across vendor-specific microcontroller knowledge adapters:

1. **Firmware Source Code** (`.c`, `.cpp`, `.h`, `.ino`, `.py`, `.S`, `.s`, `.json`, `.yaml`, `.yml`, `.toml`)
2. **Circuit Schematics** (`PNG`, `JPG`, `JPEG`, `PDF`, JSON netlist + editable structured pin table)
3. **IDE Error Screenshots** (Arduino IDE, PlatformIO, VS Code, STM32CubeIDE, MPLAB X, Keil, IAR, ESP-IDF, Serial Monitor)
4. **Copied Error Messages & Logs** (compiler diagnostics, UART boot telemetry, I2C/SPI/CAN bus faults, stack traces)

ESP32 is the primary physical demonstration target, alongside modular hardware knowledge adapters and maturity tracking (`DESIGNED`, `DOCUMENTATION-INTEGRATED`, `ANALYZER-IMPLEMENTED`, `EXPERIMENTALLY-VALIDATED`) for STM32, AVR/PIC/SAM, RP2040/RP2350, Nordic, NXP, TI, Renesas, Infineon, and GD32/CH32/8051.

---

## Architecture

- **Frontend & Serverless API Boundary (`src/`)**: Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, WebGL `FluidType` typography, Drizzle ORM + PostgreSQL (optional; marketing and diagnostic workspace operate without DB dependency).
- **Deterministic Embedded Diagnostic Engine (`src/lib/diagnostic-engine/`)**: Line-numbered static pin extraction, cross-layer firmware-vs-schematic comparison, missing-evidence detection, trust-status classification (`CONFIRMED FROM PROVIDED EVIDENCE`, `LIKELY CAUSE`, `POSSIBLE CAUSE`, `INSUFFICIENT EVIDENCE`), and ordered guided debugging procedures.
- **Optional Python Diagnostic Backend (`backend/`)**: FastAPI + LangGraph 8-agent orchestration + PyMuPDF PDF extraction + optional Gemini multimodal OCR (`GEMINI_API_KEY`) & Qdrant vector retrieval (`QDRANT_URL`).

---

## Deploying to Vercel (Next.js Frontend + Serverless Diagnostic APIs)

1. Push this repository to GitHub and import it in **Vercel** (`Framework Preset: Next.js`).
2. Keep the root directory as `.` (`vercel.json` is pre-configured).
3. Optional Environment Variables in Vercel Project Settings:
   - `DATABASE_URL` — PostgreSQL connection string (e.g., Neon / Supabase / Vercel Postgres) to persist workspace projects and inquiries via Drizzle ORM.
   - `FASTAPI_BACKEND_URL` — Public HTTPS URL of a hosted `backend/` FastAPI service (e.g., Railway / Render / Fly.io). When omitted, Vercel runs the deterministic TypeScript analyzer directly (`nextjs_deterministic_serverless`).
   - `GEMINI_API_KEY` / `QDRANT_URL` — Configured on the FastAPI backend for multimodal image OCR and vector documentation search.
4. Deploy! All routes (`/`, `/platform`, `/technology`, `/hardware`, `/case-studies`, `/benchmarks`, `/app`, `/contact`) build and run with zero required secrets.

---

## Running Locally

### Frontend (Next.js 16)
```powershell
npm install
npm run dev
```
Open `http://localhost:3000` (and click **Start Debugging** or visit `http://localhost:3000/app`).

### Optional Python FastAPI + LangGraph Backend (`backend/`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

### Verification Commands
```powershell
npm run typecheck
npm run lint
npm run build
```
