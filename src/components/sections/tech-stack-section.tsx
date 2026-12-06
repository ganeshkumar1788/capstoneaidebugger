import { SectionHeader } from "@/components/ui/section-header";

const STACK_COLUMNS = [
  {
    category: "Web & Visualization Layer",
    status: "Implemented",
    items: [
      { name: "Next.js 16 (App Router)", detail: "Server/Client component boundaries & route streaming" },
      { name: "React 19 + TypeScript 5", detail: "Strict mode contracts for hardware/agent state" },
      { name: "Tailwind CSS 4", detail: "Dual dark/light design tokens with zero theme flash" },
      { name: "WebGL2 / GLSL + Motion", detail: "FluidType shaders & reduced-motion accessible choreography" },
    ],
  },
  {
    category: "Persistence & API Boundary",
    status: "Implemented + Schema Ready",
    items: [
      { name: "Drizzle ORM", detail: "Typed relational schema for projects, artifacts & reports" },
      { name: "PostgreSQL", detail: "Optional connection; marketing site operates zero-DB" },
      { name: "Next.js Route Handlers", detail: "Health, inquiry, and project API endpoints" },
      { name: "Typed Integration Contracts", detail: "Shared TypeScript interfaces matching backend payloads" },
    ],
  },
  {
    category: "AI & Knowledge Engine",
    status: "Integration Ready",
    items: [
      { name: "FastAPI Service Boundary", detail: "Async ingestion & analysis pipeline endpoints" },
      { name: "LangGraph State Machine", detail: "Deterministic 8-agent investigation DAG & checkpoints" },
      { name: "Gemini Reasoning Models", detail: "Multi-modal firmware, schematic, and trace synthesis" },
      { name: "Qdrant Vector Retrieval", detail: "Section-cited datasheet & technical manual RAG" },
    ],
  },
];

export function TechStackSection() {
  return (
    <section className="relative border-t border-[var(--border-subtle)] bg-[var(--bg-graphite)] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeader
          eyebrow="Technology Stack"
          title="Engineered with clear boundaries between UI, database, and AI runtime."
          description="Every layer is architected for maintainability today and seamless integration with FastAPI, LangGraph, Gemini, and Qdrant services."
        />

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {STACK_COLUMNS.map((col) => (
            <div key={col.category} className="surface-panel flex flex-col rounded-2xl p-6 sm:p-7">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {col.category}
                </h3>
                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--accent-lavender)]">
                  {col.status}
                </span>
              </div>

              <div className="mt-5 space-y-4">
                {col.items.map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                      {item.name}
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
