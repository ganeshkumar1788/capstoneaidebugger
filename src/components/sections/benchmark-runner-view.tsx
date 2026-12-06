"use client";

import { useState } from "react";
import { CheckCircle2, Info, Play, RefreshCw, XCircle } from "lucide-react";
import type { BenchmarkSuiteResult } from "@/lib/benchmark-suite";
import { cn } from "@/lib/utils";

export function BenchmarkRunnerView({ initialData }: { initialData: BenchmarkSuiteResult }) {
  const [data, setData] = useState<BenchmarkSuiteResult>(initialData);
  const [running, setRunning] = useState(false);

  const handleRerun = async () => {
    setRunning(true);
    try {
      const response = await fetch("/api/benchmarks", { method: "POST" });
      if (response.ok) {
        const next = (await response.json()) as BenchmarkSuiteResult;
        setData(next);
      }
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* Honest Scope Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--accent-lavender)]/35 bg-[var(--accent-lavender)]/10 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-lavender)]" />
          <div className="space-y-1 text-xs leading-relaxed">
            <div className="font-semibold text-[var(--text-primary)]">
              Live Deterministic Ablation Suite ({data.totalFixtures} Reproducible Injected-Fault Fixtures)
            </div>
            <p className="text-[var(--text-secondary)]">{data.environmentNote}</p>
            <div className="font-mono text-[11px] text-[var(--text-muted)]">
              Last executed: {new Date(data.executedAt).toLocaleString()}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRerun}
          disabled={running}
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--hero-btn-bg)] px-5 py-2.5 text-xs font-semibold text-[var(--hero-btn-text)] transition-transform hover:scale-[1.02] disabled:opacity-60 cursor-pointer"
        >
          {running ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              <span>Executing Suite...</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              <span>Re-Run Benchmark Suite</span>
            </>
          )}
        </button>
      </div>

      {/* 3-Approach Ablation Comparison Cards */}
      <div className="grid gap-5 lg:grid-cols-3">
        {data.approaches.map((metric, idx) => {
          const isPeriscope = idx === 2;
          return (
            <div
              key={metric.approach}
              className={cn(
                "surface-panel flex flex-col justify-between rounded-2xl p-6",
                isPeriscope && "border-[var(--accent-lavender)] shadow-[0_0_0_1px_var(--accent-lavender)]",
              )}
            >
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent-lavender)]">
                  {isPeriscope ? "Full Architecture" : "Ablation Baseline"}
                </div>
                <h2 className="mt-2 font-display text-lg font-semibold text-[var(--text-primary)]">
                  {metric.approach}
                </h2>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-5 font-mono">
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Root Cause Match</div>
                  <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
                    {metric.rootCauseAccuracyPct}%
                  </div>
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    {metric.rootCauseMatchCount}/{metric.casesEvaluated} fixtures
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Traceable Citations</div>
                  <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
                    {metric.evidenceTraceabilityPct}%
                  </div>
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    Avg {metric.avgExecutionMs} ms
                  </div>
                </div>
                <div className="col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[11px]">
                  False Over-Confirmations on Missing Evidence:{" "}
                  <strong
                    className={
                      metric.falseOverconfirmationCount === 0
                        ? "text-[var(--accent-emerald)]"
                        : "text-[var(--accent-rose)]"
                    }
                  >
                    {metric.falseOverconfirmationCount}
                  </strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Per-Fixture Measured Table */}
      <div className="surface-panel overflow-hidden rounded-2xl">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4">
          <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Fixture-Level Diagnostic Comparison
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--bg-elevated)] font-mono text-[11px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3.5">Fixture &amp; Injected Fault</th>
                <th className="px-4 py-3.5">Target Silicon</th>
                <th className="px-4 py-3.5">A: Error-Only</th>
                <th className="px-4 py-3.5">B: FW-Only</th>
                <th className="px-4 py-3.5">C: PeriScope</th>
                <th className="px-4 py-3.5">Status Emitted</th>
                <th className="px-4 py-3.5">Time / Refs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {data.outcomes.map((row) => (
                <tr key={row.fixtureId} className="hover:bg-[var(--bg-elevated)]/50">
                  <td className="px-5 py-4">
                    <div className="font-display text-sm font-medium text-[var(--text-primary)]">
                      {row.title}
                    </div>
                    <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                      {row.injectedFault}
                    </div>
                  </td>
                  <td className="px-4 py-4 font-mono text-[11px] text-[var(--accent-lavender)]">
                    {row.mcuModel}
                  </td>
                  <td className="px-4 py-4">
                    {row.baselineErrorOnlyMatched ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)]" />
                    ) : (
                      <XCircle className="h-4 w-4 text-[var(--text-muted)]" />
                    )}
                  </td>
                  <td className="px-4 py-4">
                    {row.baselineFirmwareOnlyMatched ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)]" />
                    ) : (
                      <XCircle className="h-4 w-4 text-[var(--text-muted)]" />
                    )}
                  </td>
                  <td className="px-4 py-4">
                    {row.periscopeCrossLayerMatched ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent-emerald)]" />
                    ) : (
                      <XCircle className="h-4 w-4 text-[var(--accent-rose)]" />
                    )}
                  </td>
                  <td className="px-4 py-4 font-mono text-[10px] text-[var(--text-primary)]">
                    {row.periscopeStatus}
                  </td>
                  <td className="px-4 py-4 font-mono text-[11px] text-[var(--text-muted)]">
                    {row.periscopeDurationMs} ms • {row.evidenceCitationsCount} refs
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
