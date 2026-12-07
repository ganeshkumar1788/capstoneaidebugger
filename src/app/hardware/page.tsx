import type { Metadata } from "next";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { HardwareLab3D } from "@/components/hardware/hardware-lab-3d";
import { HardwareRegistryView } from "@/components/sections/hardware-registry-view";
import { ErrorBoundary } from "@/components/ui/error-boundary";

export const metadata: Metadata = {
  title: "Hardware Intelligence Lab & Registry",
  description:
    "Interactive Three.js 3D pin-to-pin hardware lab, deterministic electrical rule engine, and universal microcontroller Knowledge Adapter registry.",
};

const PROGRESSIVE_ROADMAP = [
  {
    phase: "Phase 1 • Primary Validation",
    families: "ESP32 / ESP32-S2 / S3 / C3 / C6",
    detail: "Complete firmware, schematic, screenshot, and log correlation workflow validated first on physical ESP32 hardware.",
  },
  {
    phase: "Phase 2 • Next Validation Targets",
    families: "STM32 + AVR / Microchip",
    detail: "Vendor-specific HAL/AFIO/RCC and AVR TWI parsers paired with reference manual citations and injected-fault fixtures.",
  },
  {
    phase: "Phase 3 • Core Ecosystem Expansion",
    families: "RP2040 / RP2350 + Nordic + NXP",
    detail: "IO_BANK0 bank rules, Zephyr devicetree pinctrl, and IOMUXC SION adapters with progressive bench verification.",
  },
  {
    phase: "Phase 4 • Adapter Interface Scale",
    families: "TI + Renesas + Infineon + GD32/CH32/8051",
    detail: "Every additional family plugs into the Common Diagnostic Interface with independent documentation versioning.",
  },
];

export default function HardwarePage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-[1440px] px-4 pt-32 pb-24 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--accent-lavender)]">
              Universal Hardware Registry
            </span>
            <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Modular silicon adapters with transparent validation maturity.
            </h1>
            <p className="text-base leading-relaxed text-[var(--text-secondary)]">
              PeriScope AI avoids hardcoded universal register maps. Every microcontroller family
              uses its own Knowledge Adapter, documentation version, and explicit maturity badge so
              architecture readiness is never confused with physical bench validation.
            </p>
          </div>
        </div>

        {/* Interactive 3D Hardware Intelligence Lab & Pin-to-Pin Rule Engine */}
        <div className="mt-10">
          <ErrorBoundary fallbackTitle="3D Hardware Lab Recovery">
            <HardwareLab3D />
          </ErrorBoundary>
        </div>

        {/* Progressive Validation Strategy */}
        <div className="mx-auto mt-14 grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROGRESSIVE_ROADMAP.map((stage) => (
            <div key={stage.phase} className="surface-panel rounded-2xl p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent-rose)]">
                {stage.phase}
              </div>
              <div className="mt-2 font-display text-base font-semibold text-[var(--text-primary)]">
                {stage.families}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {stage.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="mx-auto mt-14 max-w-6xl">
          <HardwareRegistryView />
        </div>
      </main>
      <Footer />
    </div>
  );
}
