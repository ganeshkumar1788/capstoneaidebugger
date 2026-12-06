import type { Metadata } from "next";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { WorkspacePreview } from "@/components/workspace/workspace-preview";

export const metadata: Metadata = {
  title: "Diagnostic Workspace",
  description:
    "PeriScope AI embedded debugging workspace: submit firmware code, circuit schematics, IDE error screenshots, and copied error logs to run cross-layer root cause analysis.",
};

export default function WorkspacePage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-6xl px-4 pt-28 pb-20 sm:px-6">
        <div className="mb-7 space-y-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--accent-lavender)]">
            Diagnostic Workspace
          </span>
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            PeriScope AI — Diagnostic Workspace
          </h1>
          <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
            Select your target microcontroller, attach any combination of firmware code, circuit
            schematics, IDE screenshots, or logs, and run cross-layer root cause correlation.
          </p>
        </div>

        <WorkspacePreview />
      </main>
      <Footer />
    </div>
  );
}
