import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Database, FileCode2, Layers, ShieldCheck } from "lucide-react";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { ArchitectureSection } from "@/components/sections/architecture-section";
import { TechStackSection } from "@/components/sections/tech-stack-section";

export const metadata: Metadata = {
  title: "Technology",
  description:
    "Technical architecture, RAG pipeline design, Drizzle ORM PostgreSQL schema, and FastAPI/LangGraph integration contracts.",
};

const DB_TABLES = [
  {
    name: "projects",
    columns: ["id (uuid PK)", "name", "mcu_family", "mcu_part", "board_revision", "symptom_summary", "status"],
  },
  {
    name: "artifacts",
    columns: ["id (uuid PK)", "project_id (FK)", "kind (firmware|schematic|datasheet|bus_log)", "filename", "content_preview", "metadata (jsonb)"],
  },
  {
    name: "investigations",
    columns: ["id (uuid PK)", "project_id (FK)", "mode", "status", "agent_trace (jsonb)", "created_at", "completed_at"],
  },
  {
    name: "diagnostic_reports",
    columns: ["id (uuid PK)", "investigation_id (FK)", "root_cause_title", "observed_evidence (jsonb)", "inferred_hypothesis", "uncertainty_notes"],
  },
];

const API_CONTRACTS = `// src/lib/backend-contracts.ts — Universal Investigation Contract
export interface InvestigationRequestPayload {
  projectId?: string;
  hardware: {
    manufacturer: string;
    mcuFamily: SupportedMcuFamily;
    exactModel: string;
    framework: string;
    documentationVersion: string;
  };
  firmwareFiles: Array<{ filename: string; language: string; content: string }>;
  schematic?: { filename: string; connections: SchematicConnectionRow[] };
  errorScreenshots: Array<{ filename: string; ideOrTool: string; extractedText: string }>;
  errorLogs: Array<{ id: string; sourceLabel: string; content: string }>;
}`;

export default function TechnologyPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <main id="main-content" className="pt-28">
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="max-w-3xl space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--accent-lavender)]">
              Technical Architecture
            </span>
            <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Evidence-grounded RAG, deterministic schemas, and clean service boundaries.
            </h1>
            <p className="text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              PeriScope AI separates frontend visualization, relational investigation persistence,
              and future asynchronous FastAPI / LangGraph / Qdrant AI execution behind strict
              TypeScript contracts.
            </p>
          </div>

          {/* Evidence Guarantees */}
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            <div className="surface-panel rounded-2xl p-6">
              <ShieldCheck className="h-5 w-5 text-[var(--accent-emerald)]" />
              <h2 className="mt-4 font-display text-lg font-semibold">Observed vs. Inferred</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Every report separates literal artifact facts (file line numbers, net names, log
                timestamps) from causal hypotheses and unverified physical unknowns.
              </p>
            </div>
            <div className="surface-panel rounded-2xl p-6">
              <Layers className="h-5 w-5 text-[var(--accent-lavender)]" />
              <h2 className="mt-4 font-display text-lg font-semibold">Zero-DB Marketing Safety</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Drizzle ORM initializes lazily only inside API routes when <code>DATABASE_URL</code> is
                configured. Public pages render independently without PostgreSQL dependency.
              </p>
            </div>
            <div className="surface-panel rounded-2xl p-6">
              <FileCode2 className="h-5 w-5 text-[var(--accent-rose)]" />
              <h2 className="mt-4 font-display text-lg font-semibold">Backend Contract Parity</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Typed payloads in <code>src/lib/backend-contracts.ts</code> align directly with
                FastAPI ingestion, LangGraph state transitions, and Qdrant chunk citations.
              </p>
            </div>
          </div>

          {/* Drizzle Schema & Contract Code Blueprint */}
          <div className="mt-14 grid gap-6 lg:grid-cols-12">
            <div className="surface-panel rounded-2xl p-6 lg:col-span-6">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.15em] text-[var(--accent-lavender)]">
                <Database className="h-4 w-4" />
                <span>PostgreSQL + Drizzle ORM Schema (src/db/schema.ts)</span>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {DB_TABLES.map((tbl) => (
                  <div
                    key={tbl.name}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4 font-mono text-xs"
                  >
                    <div className="font-semibold text-[var(--accent-rose)]">{tbl.name}</div>
                    <ul className="mt-2 space-y-1 text-[11px] text-[var(--text-secondary)]">
                      {tbl.columns.map((col) => (
                        <li key={col}>{col}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div className="surface-panel rounded-2xl p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-[0.15em] text-[var(--accent-lavender)]">
                  Typed Backend Request Contract
                </span>
                <Link
                  href="/app"
                  className="inline-flex items-center gap-1 font-mono text-xs text-[var(--text-primary)] hover:text-[var(--accent-lavender)]"
                >
                  <span>Try Workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <pre className="mt-4 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                <code>{API_CONTRACTS}</code>
              </pre>
            </div>
          </div>
        </section>

        <ArchitectureSection />
        <TechStackSection />
      </main>
      <Footer />
    </div>
  );
}
