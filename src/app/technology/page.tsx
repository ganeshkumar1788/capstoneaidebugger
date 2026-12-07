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

const EVIDENCE_GRAPH_NODES = [
  { layer: "01", node: "MCU Family", detail: "Vendor adapter (ESP32, STM32, RP2040, AVR)" },
  { layer: "02", node: "Development Board", detail: "ESP32-DevKitC V4 header slot coordinates" },
  { layer: "03", node: "Pin Metadata", detail: "Package pin vs GPIO pad, voltage, input-only, flash" },
  { layer: "04", node: "Signal Net", detail: "I2C_SDA ↔ GPIO21 / I2C_SCL ↔ GPIO22 (Physical)" },
  { layer: "05", node: "External Component", detail: "BME280 / SCD41 Sensor (3.3V open-drain 0x76)" },
  { layer: "06", node: "Firmware Assignment", detail: "sda_io_num = GPIO18 / scl_io_num = GPIO19 (Conflict!)" },
  { layer: "07", node: "Error Signature", detail: "ESP_ERR_TIMEOUT / NACK on I2C_NUM_0 bus" },
  { layer: "08", node: "Reference Doc", detail: "ESP32 TRM v5.1 §4.2 & §11 • DevKitC V4 Schematic" },
  { layer: "09", node: "Verification Outcome", detail: "Probe GPIO21 vs GPIO18, align pins, re-verify" },
];

const IEEE_LITERATURE_MATRIX = [
  {
    citation: "Zhang et al., 2024 • AutoChip (IEEE TCAS-I)",
    doi: "10.1109/TCSI.2024.3487486",
    focus: "Iterative Verilog/HDL synthesis using LLM generation and simulation compiler feedback.",
    gap: "Focuses on RTL simulation rather than correlating C/C++ firmware, board schematics, and physical sensor bus faults.",
    contribution: "Cross-layer correlation between firmware pin initialization, board-level schematic nets, and runtime bus error signatures.",
  },
  {
    citation: "Hwang et al., 2025 • Hardware Debugging with LLMs (CASCON)",
    doi: "10.1109/CASCON66301.2025.00044",
    focus: "Interactive natural-language LLM assistance for debugging hardware design errors.",
    gap: "Lacks structured pin-to-pin connection graphs, deterministic voltage/strapping rule validation, and hardware verification gates.",
    contribution: "Deterministic electrical & pin-multiplexing rule engine paired with observed/inferred/unknown evidence separation.",
  },
  {
    citation: "Al-Hawawreh et al., 2022 • Embedded IoT Firmware Analysis (IEEE IoT-J)",
    doi: "10.1109/JIOT.2022.3163606",
    focus: "Automated firmware inspection for IoT device vulnerabilities and behavioral anomalies.",
    gap: "Analyzes firmware binaries/code in isolation without physical schematic wiring context or multi-MCU Knowledge Adapters.",
    contribution: "Modular per-family Knowledge Adapters (ESP32, STM32, RP2040, AVR) correlated against physical wiring netlists.",
  },
  {
    citation: "Thakur et al., 2024 • VeriGen (IEEE / Design Automation)",
    doi: "Pre-silicon HDL benchmark",
    focus: "Domain-adapted language models fine-tuned for Verilog hardware description generation.",
    gap: "Pre-silicon HDL generation does not diagnose deployed PCB wiring faults, pull-up deficits, or strapping pin conflicts.",
    contribution: "Interactive Three.js 3D physical board model + datasheet-cited pin diagnostics and guided measurement closure.",
  },
  {
    citation: "Yan et al., 2025 • AssertLLM (IEEE / Hardware Verification)",
    doi: "Specification-to-SVA research",
    focus: "Generating formal SystemVerilog Verification Assertions from textual architectural specs.",
    gap: "Targets pre-silicon SVA testbenches instead of board bring-up telemetry and multimeter/logic-analyzer triage.",
    contribution: "Structured hardware-in-the-loop verification prompts requiring user measurement confirmation before closure.",
  },
  {
    citation: "Lin et al., 2025 & Recent Multi-Agent Embedded AI Systems (2026)",
    doi: "Tool-augmented bug triage",
    focus: "Multi-agent LLM orchestration for software/hardware defect localization.",
    gap: "Unconstrained agents can invent register facts or claim fixes prematurely without deterministic checks.",
    contribution: "8-stage deterministic-first LangGraph pipeline enforcing versioned reference docs and transparent validation maturity.",
  },
];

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

        {/* Cross-Layer Evidence Graph View */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="surface-panel rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-emerald)]">
                  Cross-Layer Evidence Graph Architecture
                </span>
                <h2 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">
                  From Silicon Metadata to Physical Verification Closure
                </h2>
              </div>
              <Link
                href="/hardware"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--hero-btn-bg)] px-4 py-2 font-mono text-xs font-semibold text-[var(--hero-btn-text)] transition hover:opacity-90"
              >
                Explore 3D Pin Graph <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
              Instead of flat text concatenation, PeriScope AI constructs a 9-layer directed
              evidence graph tying board geometry, pin electrical constraints, physical signal nets,
              firmware assignments, runtime error signatures, and verification steps together.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {EVIDENCE_GRAPH_NODES.map((item) => {
                const isConflict = item.layer === "04" || item.layer === "06";
                return (
                  <div
                    key={item.layer}
                    className={`rounded-2xl border p-4 ${
                      isConflict
                        ? "border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/10"
                        : "border-[var(--border-subtle)] bg-[var(--bg-graphite)]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Layer {item.layer}
                      </span>
                      {isConflict && (
                        <span className="rounded bg-[var(--accent-rose)]/20 px-2 py-0.5 font-mono text-[9px] text-[var(--accent-rose)]">
                          Correlation Pair
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 font-display text-base font-semibold text-[var(--text-primary)]">
                      {item.node}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                      {item.detail}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* IEEE Literature Review & Research Gap Matrix */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="mb-8 max-w-3xl space-y-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-lavender)]">
              Research Positioning & Academic Rigor
            </span>
            <h2 className="font-display text-3xl font-semibold tracking-tight">
              IEEE Literature Review & Research Gap Matrix
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Comparison of published IEEE/design-automation LLM hardware systems against PeriScope
              AI&apos;s multimodal embedded hardware-firmware diagnostic architecture.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-graphite)] font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3.5">Reference & Identifier</th>
                  <th className="px-4 py-3.5">Primary Focus</th>
                  <th className="px-4 py-3.5">Observed Research Gap</th>
                  <th className="px-4 py-3.5">PeriScope AI Contribution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {IEEE_LITERATURE_MATRIX.map((row) => (
                  <tr key={row.citation} className="align-top">
                    <td className="px-4 py-4">
                      <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
                        {row.citation}
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-[var(--accent-lavender)]">
                        {row.doi}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-[var(--text-secondary)]">{row.focus}</td>
                    <td className="px-4 py-4 text-[var(--accent-amber)]">{row.gap}</td>
                    <td className="px-4 py-4 text-[var(--accent-emerald)]">{row.contribution}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <TechStackSection />
      </main>
      <Footer />
    </div>
  );
}
