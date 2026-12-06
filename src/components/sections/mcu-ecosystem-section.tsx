"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Cpu } from "lucide-react";
import { HARDWARE_ADAPTER_REGISTRY } from "@/lib/hardware-adapters/registry";
import type { BusProtocol } from "@/lib/backend-contracts";
import { SectionHeader } from "@/components/ui/section-header";
import { cn } from "@/lib/utils";

const PROTOCOLS: Array<"ALL" | BusProtocol> = ["ALL", "I2C", "SPI", "UART", "CAN"];

export function McuEcosystemSection() {
  const [selectedProtocol, setSelectedProtocol] = useState<"ALL" | BusProtocol>("ALL");
  const [activeAdapterId, setActiveAdapterId] = useState<string>(
    HARDWARE_ADAPTER_REGISTRY[0]!.id,
  );

  const filtered = useMemo(() => {
    if (selectedProtocol === "ALL") return HARDWARE_ADAPTER_REGISTRY;
    return HARDWARE_ADAPTER_REGISTRY.filter((a) =>
      a.supportedProtocols.includes(selectedProtocol),
    );
  }, [selectedProtocol]);

  const activeAdapter =
    filtered.find((a) => a.id === activeAdapterId) ??
    filtered[0] ??
    HARDWARE_ADAPTER_REGISTRY[0]!;

  return (
    <section
      id="ecosystem"
      className="relative border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeader
          eyebrow="Universal Hardware Adapters"
          title="Modular silicon coverage with honest maturity tracking."
          description="Each MCU ecosystem has a dedicated Knowledge Adapter and documentation version. ESP32 is our primary physical demo platform; other families track adapter maturity transparently."
          rightSlot={
            <div className="flex flex-wrap items-center gap-3">
              <div
                role="group"
                aria-label="Filter MCU adapters by protocol"
                className="inline-flex flex-wrap gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
              >
                {PROTOCOLS.map((proto) => (
                  <button
                    key={proto}
                    type="button"
                    onClick={() => setSelectedProtocol(proto)}
                    className={cn(
                      "rounded-full px-3 py-1 font-mono text-xs transition-colors cursor-pointer",
                      selectedProtocol === proto
                        ? "bg-[var(--hero-btn-bg)] text-[var(--hero-btn-text)] font-semibold"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    {proto}
                  </button>
                ))}
              </div>
              <Link
                href="/hardware"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--accent-lavender)] hover:underline"
              >
                <span>Full Registry</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          }
        />

        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {filtered.map((adapter) => {
              const isSelected = activeAdapter.id === adapter.id;
              return (
                <button
                  key={adapter.id}
                  type="button"
                  onClick={() => setActiveAdapterId(adapter.id)}
                  className={cn(
                    "surface-panel flex flex-col justify-between rounded-2xl p-4 text-left transition-all cursor-pointer",
                    isSelected
                      ? "border-[var(--accent-lavender)] shadow-[0_0_0_1px_var(--accent-lavender)]"
                      : "hover:border-[var(--border-strong)]",
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-display text-sm font-semibold text-[var(--text-primary)]">
                        <Cpu className="h-4 w-4 shrink-0 text-[var(--accent-lavender)]" />
                        <span>{adapter.familyName}</span>
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 font-mono text-[9px]",
                          adapter.isPrimaryDemoPlatform
                            ? "border border-[var(--accent-rose)]/45 bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]"
                            : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]",
                        )}
                      >
                        {adapter.maturity}
                      </span>
                    </div>
                    <p className="mt-1.5 font-mono text-[11px] text-[var(--text-muted)]">
                      {adapter.variants.slice(0, 4).join(" • ")}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="surface-panel flex flex-col justify-between rounded-2xl p-6 sm:p-7 lg:col-span-5">
            <div className="space-y-4">
              <div className="border-b border-[var(--border-subtle)] pb-4">
                <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-[var(--accent-lavender)]">
                  {activeAdapter.manufacturer} • {activeAdapter.maturity}
                </span>
                <h3 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
                  {activeAdapter.familyName}
                </h3>
              </div>

              <div>
                <h4 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Pin Multiplexing &amp; Clock Model
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-primary)]">
                  {activeAdapter.pinMultiplexingModel}
                </p>
              </div>

              <div>
                <h4 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Silicon Errata &amp; Diagnostic Pitfalls
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-[var(--text-secondary)]">
                  {activeAdapter.hardwareErrataHighlights.map((err) => (
                    <li key={err} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-rose)]" />
                      <span>{err}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs text-[var(--text-muted)]">
              <span>{activeAdapter.documentationVersion}</span>
              <Link
                href="/hardware"
                className="shrink-0 font-mono text-[11px] text-[var(--accent-lavender)] hover:underline"
              >
                Inspect Adapter →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
