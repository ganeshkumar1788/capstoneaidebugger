import Link from "next/link";
import { ArrowRight, Terminal } from "lucide-react";

export function FinalCtaSection() {
  return (
    <section className="relative overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--bg-graphite)] py-24 sm:py-32">
      {/* Subtle silver/rose/lavender horizon glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,var(--glow-lavender),var(--glow-rose)_35%,transparent_70%)]"
      />
      <div className="bg-trace-grid pointer-events-none absolute inset-0 opacity-40" />

      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--accent-lavender)]">
          PeriScope AI
        </span>
        <h2 className="mt-6 font-display text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-5xl">
          See Beyond the Signal.
          <span className="block text-[var(--accent-silver)]">Find the Root Cause.</span>
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
          Explore the interactive diagnostic workspace preview or inspect our complete ESP32 I2C
          multi-layer case study to see how PeriScope AI correlates hardware and firmware evidence.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/app"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--hero-btn-bg)] px-7 py-3.5 text-sm font-semibold text-[var(--hero-btn-text)] shadow-[0_0_32px_var(--hero-btn-shadow)] transition-transform duration-200 hover:scale-[1.03]"
          >
            <Terminal className="h-4 w-4" />
            <span>Open Workspace Preview</span>
          </Link>
          <Link
            href="/case-studies"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-3.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-lavender)]"
          >
            <span>Inspect Case Studies</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
