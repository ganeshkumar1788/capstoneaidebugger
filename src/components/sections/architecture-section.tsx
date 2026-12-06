import { ArrowRight, Database, FileSearch2, Network, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { ARCHITECTURE_LAYERS } from "@/data/periscope-data";
import { SectionHeader } from "@/components/ui/section-header";

const LAYER_ICONS = [FileSearch2, Database, Network, ShieldCheck];

export function ArchitectureSection() {
  return (
    <section className="relative border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeader
          eyebrow="System Architecture"
          title="Built for verifiable engineering pipelines, not black-box guesses."
          description="Every layer enforces strict separation between directly observed artifact spans, retrieved silicon documentation, and verified hypotheses."
          rightSlot={
            <Link
              href="/technology"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-lavender)]"
            >
              <span>Inspect Technical Stack</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        <div className="mt-14 grid gap-5 lg:grid-cols-4">
          {ARCHITECTURE_LAYERS.map((item, idx) => {
            const Icon = LAYER_ICONS[idx] ?? FileSearch2;
            return (
              <div
                key={item.layer}
                className="surface-panel relative flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[var(--accent-rose)]">
                      LAYER {item.layer}
                    </span>
                    <Icon className="h-4 w-4 text-[var(--accent-lavender)]" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-medium text-[var(--text-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {item.details}
                  </p>
                </div>

                <div className="mt-6 space-y-2 border-t border-[var(--border-subtle)] pt-4 font-mono text-[11px]">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[var(--text-muted)]">UI / Contract</span>
                    <span className="text-[var(--text-primary)]">{item.implemented}</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[var(--text-muted)]">Target Runtime</span>
                    <span className="text-[var(--accent-lavender)]">{item.futureService}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
