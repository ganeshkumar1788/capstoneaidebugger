"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Cpu, Search, ShieldAlert } from "lucide-react";
import {
  HARDWARE_ADAPTER_REGISTRY,
  MATURITY_DEFINITIONS,
} from "@/lib/hardware-adapters/registry";
import type { HardwareMaturityLevel } from "@/lib/backend-contracts";
import { cn } from "@/lib/utils";

const MATURITY_FILTERS: Array<"ALL" | HardwareMaturityLevel> = [
  "ALL",
  "ANALYZER-IMPLEMENTED",
  "DOCUMENTATION-INTEGRATED",
  "DESIGNED",
  "EXPERIMENTALLY-VALIDATED",
];

function maturityBadgeClass(level: HardwareMaturityLevel) {
  switch (level) {
    case "EXPERIMENTALLY-VALIDATED":
      return "border-[var(--accent-emerald)]/50 bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)]";
    case "ANALYZER-IMPLEMENTED":
      return "border-[var(--accent-lavender)]/50 bg-[var(--accent-lavender)]/15 text-[var(--accent-lavender)]";
    case "DOCUMENTATION-INTEGRATED":
      return "border-[var(--accent-rose)]/45 bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]";
    case "DESIGNED":
      return "border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]";
  }
}

export function HardwareRegistryView() {
  const [maturityFilter, setMaturityFilter] = useState<"ALL" | HardwareMaturityLevel>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(HARDWARE_ADAPTER_REGISTRY[0]!.id);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return HARDWARE_ADAPTER_REGISTRY.filter((adapter) => {
      const matchesMaturity =
        maturityFilter === "ALL" || adapter.maturity === maturityFilter;
      const matchesSearch =
        !q ||
        adapter.familyName.toLowerCase().includes(q) ||
        adapter.manufacturer.toLowerCase().includes(q) ||
        adapter.variants.some((v) => v.toLowerCase().includes(q));
      return matchesMaturity && matchesSearch;
    });
  }, [maturityFilter, searchQuery]);

  const activeAdapter =
    filtered.find((a) => a.id === selectedId) ??
    filtered[0] ??
    HARDWARE_ADAPTER_REGISTRY[0]!;

  return (
    <div className="space-y-12">
      {/* Maturity Definitions */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(MATURITY_DEFINITIONS) as HardwareMaturityLevel[]).map((level) => {
          const def = MATURITY_DEFINITIONS[level];
          const count = HARDWARE_ADAPTER_REGISTRY.filter((a) => a.maturity === level).length;
          return (
            <div key={level} className="surface-panel rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold",
                    maturityBadgeClass(level),
                  )}
                >
                  {def.label}
                </span>
                <span className="font-mono text-xs text-[var(--text-muted)]">{count}</span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                {def.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {MATURITY_FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setMaturityFilter(filter)}
              className={cn(
                "rounded-full px-3.5 py-1.5 font-mono text-[11px] transition-colors cursor-pointer",
                maturityFilter === filter
                  ? "bg-[var(--hero-btn-bg)] text-[var(--hero-btn-text)] font-semibold"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
              )}
            >
              {filter}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter vendor or variant (e.g. STM32H7, RP2350)..."
            aria-label="Filter hardware adapters"
            className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-10 pr-4 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-lavender)] focus:outline-none"
          />
        </div>
      </div>

      {/* Registry List & Adapter Inspector */}
      {filtered.length === 0 ? (
        <div className="surface-panel rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
          No hardware adapters match your filter. Note: <strong>EXPERIMENTALLY-VALIDATED</strong>{" "}
          remains empty until physical bench hardware validation tests are recorded.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:col-span-6">
            {filtered.map((adapter) => {
              const isSelected = activeAdapter.id === adapter.id;
              return (
                <button
                  key={adapter.id}
                  type="button"
                  onClick={() => setSelectedId(adapter.id)}
                  className={cn(
                    "surface-panel flex flex-col justify-between rounded-2xl p-5 text-left transition-all cursor-pointer",
                    isSelected
                      ? "border-[var(--accent-lavender)] bg-[var(--bg-elevated)] shadow-[0_0_0_1px_var(--accent-lavender)]"
                      : "hover:border-[var(--border-strong)]",
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                        {adapter.manufacturer}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold",
                          maturityBadgeClass(adapter.maturity),
                        )}
                      >
                        {adapter.maturity}
                      </span>
                    </div>
                    <h2 className="mt-2 flex items-center gap-2 font-display text-base font-semibold text-[var(--text-primary)]">
                      <Cpu className="h-4 w-4 shrink-0 text-[var(--accent-lavender)]" />
                      <span>{adapter.familyName}</span>
                    </h2>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {adapter.variants.slice(0, 5).map((v) => (
                        <span
                          key={v}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-code)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
                        >
                          {v}
                        </span>
                      ))}
                      {adapter.variants.length > 5 ? (
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          +{adapter.variants.length - 5}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Adapter Architecture Inspector */}
          <div className="surface-panel flex flex-col justify-between rounded-2xl p-6 sm:p-7 lg:col-span-6">
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-lavender)]">
                    {activeAdapter.manufacturer} • {activeAdapter.cpuArchitecture}
                  </span>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
                    {activeAdapter.familyName}
                  </h3>
                </div>
                <span
                  className={cn(
                    "rounded-full border px-3 py-1 font-mono text-[10px] font-semibold",
                    maturityBadgeClass(activeAdapter.maturity),
                  )}
                >
                  {activeAdapter.maturity}
                </span>
              </div>

              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {activeAdapter.maturityNote}
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Pin Multiplexing Model
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-primary)]">
                    {activeAdapter.pinMultiplexingModel}
                  </p>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Clock &amp; Interrupt Model
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-primary)]">
                    {activeAdapter.clockModel}
                  </p>
                </div>
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Documented Silicon Variants
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeAdapter.variants.map((v) => (
                    <span
                      key={v}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-code)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)]"
                    >
                      {v}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent-lavender)]">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Versioned Reference Documentation ({activeAdapter.documentationVersion})</span>
                </div>
                <ul className="mt-2 space-y-2 text-xs text-[var(--text-secondary)]">
                  {activeAdapter.documentationSources.map((src) => (
                    <li
                      key={src.title}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
                    >
                      <span className="font-semibold text-[var(--text-primary)]">
                        {src.title} ({src.version}):
                      </span>{" "}
                      {src.sectionHighlight}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent-rose)]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Adapter-Specific Errata &amp; Pitfalls</span>
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-[var(--text-secondary)]">
                  {activeAdapter.hardwareErrataHighlights.map((err) => (
                    <li key={err} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-rose)]" />
                      <span>{err}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
              <div className="font-mono text-[11px] text-[var(--text-muted)]">
                Toolchains: {activeAdapter.toolchains.join(", ")}
              </div>
              <Link
                href="/app"
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--hero-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--hero-btn-text)]"
              >
                <span>Open in Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
