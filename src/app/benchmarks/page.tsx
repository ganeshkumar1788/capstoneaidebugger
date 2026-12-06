import type { Metadata } from "next";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { BenchmarkRunnerView } from "@/components/sections/benchmark-runner-view";
import { runReproducibleBenchmarkSuite } from "@/lib/benchmark-suite";

export const metadata: Metadata = {
  title: "Benchmarks",
  description:
    "Reproducible injected-fault benchmark suite comparing single-layer heuristics against PeriScope AI cross-layer verification.",
};

export default function BenchmarksPage() {
  const initialData = runReproducibleBenchmarkSuite();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-6xl px-4 pt-32 pb-24 sm:px-6">
        <div className="mb-10 max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--accent-lavender)]">
            Reproducible Fault Benchmark
          </span>
          <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Measured cross-layer accuracy across injected embedded faults.
          </h1>
          <p className="text-base leading-relaxed text-[var(--text-secondary)]">
            Every metric below is computed live by running our deterministic TypeScript analyzers
            against reproducible firmware, schematic, and error fixtures across ESP32, STM32,
            RP2040, and AVR.
          </p>
        </div>

        <BenchmarkRunnerView initialData={initialData} />
      </main>
      <Footer />
    </div>
  );
}
