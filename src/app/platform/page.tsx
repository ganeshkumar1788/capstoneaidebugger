import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Cpu, Radio, Terminal } from "lucide-react";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { ApplicationsSection } from "@/components/sections/applications-section";
import { ArchitectureSection } from "@/components/sections/architecture-section";
import { CapabilitiesSection } from "@/components/sections/capabilities-section";
import { McuEcosystemSection } from "@/components/sections/mcu-ecosystem-section";
import { MultiAgentSection } from "@/components/sections/multi-agent-section";

export const metadata: Metadata = {
  title: "Platform",
  description:
    "Explore PeriScope AI product capabilities, protocol analyzers, multi-agent correlation, and universal MCU support.",
};

const PROTOCOL_ANALYZERS = [
  {
    name: "I2C Bus Analyzer",
    checks: ["SDA/SCL pin-mux vs netlist alignment", "Pull-up resistor presence & rise-time notes", "Target 7-bit address & ACK/NACK timeout isolation"],
  },
  {
    name: "SPI Framing Analyzer",
    checks: ["CPOL/CPHA clock mode verification", "MOSI/MISO/CS pin swap detection", "Clock divider & DMA buffer bounds checks"],
  },
  {
    name: "UART Telemetry Analyzer",
    checks: ["Boot panic & error code extraction", "TX/RX cross-over & baud drift detection", "FIFO overrun & framing error alignment"],
  },
  {
    name: "CAN / TWAI Analyzer",
    checks: ["Time-quanta & bit-rate prescaler validation", "Bus-off & arbitration error counter parsing", "Transceiver termination & standby pin audit"],
  },
];

export default function PlatformPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <main id="main-content" className="pt-28">
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="max-w-3xl space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--accent-lavender)]">
              PeriScope AI Platform
            </span>
            <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Cross-layer embedded diagnostics engineered for real hardware constraints.
            </h1>
            <p className="text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              PeriScope AI unifies source-level firmware analysis, schematic topology mapping,
              technical manual retrieval, and serial/bus telemetry into one verifiable investigation
              flow.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/app"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--hero-btn-bg)] px-6 py-3 text-sm font-semibold text-[var(--hero-btn-text)]"
              >
                <Terminal className="h-4 w-4" />
                <span>Launch Workspace Preview</span>
              </Link>
              <Link
                href="/case-studies"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-3 text-sm font-medium text-[var(--text-primary)]"
              >
                <span>Inspect ESP32 Case Study</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Protocol Analyzers */}
          <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PROTOCOL_ANALYZERS.map((proto) => (
              <div key={proto.name} className="surface-panel rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <Radio className="h-5 w-5 text-[var(--accent-rose)]" />
                  <Cpu className="h-4 w-4 text-[var(--text-muted)]" />
                </div>
                <h2 className="mt-4 font-display text-lg font-semibold text-[var(--text-primary)]">
                  {proto.name}
                </h2>
                <ul className="mt-4 space-y-2.5 text-xs text-[var(--text-secondary)]">
                  {proto.checks.map((c) => (
                    <li key={c} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-lavender)]" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <CapabilitiesSection />
        <ArchitectureSection />
        <MultiAgentSection />
        <ApplicationsSection />
        <McuEcosystemSection />
      </main>
      <Footer />
    </div>
  );
}
