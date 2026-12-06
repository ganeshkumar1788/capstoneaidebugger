"use client";

import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  FileCode2,
  FileText,
  GitBranch,
  Network,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { MULTI_AGENT_SPECS } from "@/data/periscope-data";
import type { AgentId } from "@/lib/backend-contracts";
import { SectionHeader } from "@/components/ui/section-header";
import { cn } from "@/lib/utils";

const AGENT_ICONS: Record<AgentId, typeof Cpu> = {
  orchestrator: Network,
  firmware_analysis: FileCode2,
  circuit_analysis: Cpu,
  error_intelligence: Radio,
  datasheet: BookOpen,
  cross_layer_correlation: GitBranch,
  verification: ShieldCheck,
  diagnostic_report: FileText,
};

export function MultiAgentSection() {
  const [selectedAgentId, setSelectedAgentId] = useState<AgentId>("orchestrator");

  const activeAgent =
    MULTI_AGENT_SPECS.find((agent) => agent.id === selectedAgentId) ?? MULTI_AGENT_SPECS[0]!;

  const orchestrator = MULTI_AGENT_SPECS[0]!;
  const specialists = MULTI_AGENT_SPECS.slice(1, 6);
  const finalStages = MULTI_AGENT_SPECS.slice(6);

  const renderAgentCard = (agent: (typeof MULTI_AGENT_SPECS)[number]) => {
    const Icon = AGENT_ICONS[agent.id];
    const isSelected = activeAgent.id === agent.id;
    const isPeer = activeAgent.collaboratesWith.includes(agent.id);

    return (
      <button
        key={agent.id}
        type="button"
        onClick={() => setSelectedAgentId(agent.id)}
        className={cn(
          "surface-panel group flex w-full flex-col justify-between rounded-xl p-4 text-left transition-all cursor-pointer",
          isSelected
            ? "border-[var(--accent-lavender)] shadow-[0_0_0_1px_var(--accent-lavender)] bg-[var(--bg-elevated)]"
            : isPeer
              ? "border-[var(--accent-rose)]/50 bg-[var(--bg-surface)]"
              : "hover:border-[var(--border-strong)]",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-lg border",
                isSelected
                  ? "border-[var(--accent-lavender)]/50 bg-[var(--accent-lavender)]/15 text-[var(--accent-lavender)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]",
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            <div>
              <div className="font-mono text-[10px] text-[var(--text-muted)]">
                STAGE 0{agent.stageOrder}
              </div>
              <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
                {agent.name}
              </div>
            </div>
          </div>

          {isPeer && !isSelected ? (
            <span className="rounded-full border border-[var(--accent-rose)]/40 bg-[var(--accent-rose)]/10 px-2 py-0.5 font-mono text-[9px] uppercase text-[var(--accent-rose)]">
              Linked
            </span>
          ) : null}
        </div>
      </button>
    );
  };

  return (
    <section
      id="multi-agent"
      className="relative border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeader
          eyebrow="Multi-Agent Intelligence"
          title="Eight specialized agents bound by evidence verification."
          description="Rather than isolated chat prompts, PeriScope AI routes typed hardware, firmware, and telemetry artifacts through a coordinated DAG with explicit verification gates."
        />

        <div className="mt-14 grid gap-8 lg:grid-cols-12">
          {/* Left: Coordinated DAG Visualization */}
          <div className="space-y-4 lg:col-span-7">
            {/* Stage 1: Orchestrator */}
            <div className="space-y-2">
              <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Phase 1 • Coordination &amp; Task Routing
              </div>
              {renderAgentCard(orchestrator)}
            </div>

            {/* Connector lines */}
            <div className="flex items-center justify-center gap-2 py-1 font-mono text-[11px] text-[var(--accent-lavender)]">
              <span className="h-px flex-1 bg-[var(--border-subtle)]" />
              <span>Dispatches Typed Artifact Slices</span>
              <span className="h-px flex-1 bg-[var(--border-subtle)]" />
            </div>

            {/* Phase 2: 5 Domain Specialists */}
            <div className="space-y-2">
              <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Phase 2 • Parallel Domain Evidence Extraction
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {specialists.map((agent) => renderAgentCard(agent))}
              </div>
            </div>

            {/* Connector lines */}
            <div className="flex items-center justify-center gap-2 py-1 font-mono text-[11px] text-[var(--accent-rose)]">
              <span className="h-px flex-1 bg-[var(--border-subtle)]" />
              <span>Cross-Evidence Gate &amp; Synthesis</span>
              <span className="h-px flex-1 bg-[var(--border-subtle)]" />
            </div>

            {/* Phase 3: Verification + Report */}
            <div className="space-y-2">
              <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Phase 3 • Audit Gate &amp; Report Generation
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {finalStages.map((agent) => renderAgentCard(agent))}
              </div>
            </div>
          </div>

          {/* Right: Active Agent Inspector */}
          <div className="surface-panel flex flex-col justify-between rounded-2xl p-6 sm:p-8 lg:col-span-5">
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
                <div>
                  <span className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-lavender)]">
                    Agent 0{activeAgent.stageOrder} Specification
                  </span>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
                    {activeAgent.name}
                  </h3>
                </div>
                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 font-mono text-xs text-[var(--text-secondary)]">
                  {activeAgent.shortName}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {activeAgent.role}
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                  <h4 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Consumes
                  </h4>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-[var(--text-primary)]">
                    {activeAgent.consumes.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <ArrowRight className="h-3 w-3 shrink-0 text-[var(--accent-lavender)]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                  <h4 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Emits
                  </h4>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-[var(--text-primary)]">
                    {activeAgent.produces.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <CheckCircle2 className="h-3 w-3 shrink-0 text-[var(--accent-emerald)]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--accent-rose)]/30 bg-[var(--accent-rose)]/10 p-4">
                <h4 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent-rose)]">
                  Verification Constraint
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)]">
                  {activeAgent.verificationGate}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4">
                <h4 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Illustrative ESP32 I2C Trace Packet
                </h4>
                <p className="mt-2 font-mono text-xs leading-relaxed text-[var(--accent-silver)]">
                  {activeAgent.esp32OutputSample}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 font-mono text-xs text-[var(--text-muted)]">
              <span>Click any agent node to inspect handoffs</span>
              <span className="text-[var(--accent-lavender)]">
                {activeAgent.collaboratesWith.length} peer links
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
