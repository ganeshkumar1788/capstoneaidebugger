import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { Esp32CaseStudySection } from "@/components/sections/esp32-case-study-section";
import { SECONDARY_CASE_STUDIES } from "@/data/periscope-data";

export const metadata: Metadata = {
  title: "Case Studies",
  description:
    "Illustrative embedded debugging case studies featuring the interactive ESP32 I2C timeout investigation.",
};

export default function CaseStudiesPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <main id="main-content" className="pt-28">
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--accent-lavender)]">
              Diagnostic Case Studies
            </span>
            <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              How multi-layer correlation isolates hardware-software mismatches.
            </h1>
            <p className="text-base leading-relaxed text-[var(--text-secondary)]">
              Explore our primary ESP32 I2C communication timeout walkthrough alongside
              illustrative cross-silicon fault scenarios.
            </p>
          </div>
        </section>

        <Esp32CaseStudySection />

        {/* Secondary Illustrative Multi-MCU Scenarios */}
        <section className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
                  Additional Illustrative Scenarios
                </h2>
                <p className="mt-2 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Info className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
                  <span>
                    All secondary examples below represent illustrative reference fault patterns,
                    not claims of automated bench execution.
                  </span>
                </p>
              </div>
              <Link
                href="/app"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-2 text-xs font-medium text-[var(--text-primary)]"
              >
                <span>Test in Workspace Preview</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {SECONDARY_CASE_STUDIES.map((cs) => (
                <article key={cs.id} className="surface-panel flex flex-col justify-between rounded-2xl p-6">
                  <div>
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-[var(--accent-lavender)]">{cs.mcu}</span>
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[var(--accent-rose)]">
                        {cs.protocol}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-lg font-semibold text-[var(--text-primary)]">
                      {cs.title}
                    </h3>
                    <p className="mt-2 font-mono text-xs text-[var(--accent-amber)]">
                      Symptom: {cs.symptom}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {cs.rootCause}
                    </p>
                  </div>

                  <div className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {cs.layersCorrelated.map((layer) => (
                        <span
                          key={layer}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]"
                        >
                          {layer}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-[var(--text-primary)]">
                      <strong>Resolution:</strong> {cs.resolutionSummary}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
