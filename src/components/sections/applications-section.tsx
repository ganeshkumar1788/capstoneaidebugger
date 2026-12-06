import { Compass, FlaskConical, Microchip, Wrench } from "lucide-react";
import { SectionHeader } from "@/components/ui/section-header";

const APPLICATIONS = [
  {
    icon: Microchip,
    title: "PCB Bring-Up & Pin Verification",
    detail:
      "Validate firmware pin assignments, strapping states, and alternate-function multiplexers against revision schematics before probing every trace manually.",
  },
  {
    icon: Wrench,
    title: "Peripheral Bus Timeout Triage",
    detail:
      "Diagnose silent I2C hangs, SPI clock phase skew, UART framing errors, and CAN bus-off events by combining captured wire logs with TRM timing specs.",
  },
  {
    icon: Compass,
    title: "Firmware Migration Across Silicon",
    detail:
      "Compare register models and pin constraints when porting drivers across ESP32, STM32, RP2040, Nordic, or NXP product revisions.",
  },
  {
    icon: FlaskConical,
    title: "Hardware Lab & Capstone Auditing",
    detail:
      "Provide structured, evidence-linked explanations and reproducible bench checklists for engineering teams, prototypes, and hardware research labs.",
  },
];

export function ApplicationsSection() {
  return (
    <section className="relative border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeader
          eyebrow="Engineering Applications"
          title="Built for the moments where software meets physical silicon."
          description="Practical diagnostic workflows across board bring-up, bus validation, cross-silicon migration, and hardware laboratory debugging."
        />

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {APPLICATIONS.map((app) => {
            const Icon = app.icon;
            return (
              <div
                key={app.title}
                className="surface-panel rounded-2xl p-6 hover:border-[var(--border-strong)]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-rose)]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-base font-semibold text-[var(--text-primary)]">
                  {app.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {app.detail}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
