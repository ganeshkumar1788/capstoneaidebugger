import { AlertTriangle, FileCode2, Cpu, Activity, BookOpen } from "lucide-react";
import { SectionHeader } from "@/components/ui/section-header";

const SILO_GAPS = [
  {
    icon: FileCode2,
    layer: "Firmware Source",
    signal: "GPIO_NUM_18 / GPIO_NUM_19",
    gap: "Compiles cleanly with zero warnings when routed via flexible GPIO matrices.",
  },
  {
    icon: Cpu,
    layer: "PCB & Circuit Schematic",
    signal: "Net I2C_SDA -> IO21, I2C_SCL -> IO22",
    gap: "Physical sensor and pull-ups reside on pins the firmware never toggles.",
  },
  {
    icon: BookOpen,
    layer: "MCU Datasheet & TRM",
    signal: "Section 4.2 GPIO Matrix",
    gap: "Silicon constraints, strapping pins, and register bitfields sit buried in 800-page PDFs.",
  },
  {
    icon: Activity,
    layer: "Serial & Bus Logs",
    signal: "ESP_ERR_TIMEOUT @ 0x76",
    gap: "Runtime errors report the symptom without isolating which layer broke the contract.",
  },
];

export function ProblemSection() {
  return (
    <section className="relative border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeader
          eyebrow="The Engineering Gap"
          title="Embedded failures rarely live inside a single file."
          description="When a peripheral times out on the bench, the root cause is usually split across firmware pin structs, schematic wiring, register bitmasks, and silicon errata."
        />

        <div className="mt-14 grid gap-6 lg:grid-cols-12">
          {/* Left: Siloed Layers Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {SILO_GAPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.layer}
                  className="surface-panel group rounded-2xl p-6 hover:border-[var(--border-strong)]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-lavender)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-[11px] text-[var(--accent-rose)]">
                      {item.signal}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-medium text-[var(--text-primary)]">
                    {item.layer}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {item.gap}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Right: Register & Oscilloscope Visual Card */}
          <div className="surface-panel relative flex flex-col justify-between overflow-hidden rounded-2xl p-6 sm:p-8 lg:col-span-5">
            <div className="bg-trace-grid pointer-events-none absolute inset-0 opacity-50" />
            <div className="relative z-10 space-y-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-lavender)]">
                  Cross-Layer Register Snapshot
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-rose)]/35 bg-[var(--accent-rose)]/10 px-2.5 py-0.5 font-mono text-[11px] text-[var(--accent-rose)]">
                  <AlertTriangle className="h-3 w-3" />
                  Signal Drift
                </span>
              </div>

              {/* Register bit-field diagram */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4 font-mono text-xs">
                <div className="flex items-center justify-between text-[var(--text-muted)]">
                  <span>GPIO_FUNC21_OUT_SEL_CFG</span>
                  <span>0x3FF44584</span>
                </div>
                <div className="mt-3 grid grid-cols-8 gap-1 text-center text-[10px]">
                  {[
                    { bit: "31..11", label: "RSVD", active: false },
                    { bit: "10", label: "OEN", active: false },
                    { bit: "9", label: "INV", active: false },
                    { bit: "8..6", label: "SEL", active: true },
                    { bit: "5..0", label: "SIG=0x1E", active: true },
                  ].map((field) => (
                    <div
                      key={field.bit}
                      className={`col-span-2 first:col-span-2 rounded border px-1.5 py-1.5 ${
                        field.active
                          ? "border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/10 text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                      }`}
                    >
                      <div className="text-[9px] opacity-70">{field.bit}</div>
                      <div className="mt-0.5 font-semibold">{field.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Oscilloscope Bus Comparison */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4">
                <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
                  <span>CH1: IO22 SCL (Physical)</span>
                  <span className="text-[var(--accent-rose)]">FLAT 3.30V • NO CLOCK</span>
                </div>
                <svg viewBox="0 0 320 44" className="mt-2 h-11 w-full" fill="none">
                  <line x1="0" y1="22" x2="320" y2="22" stroke="currentColor" strokeOpacity="0.1" />
                  <path
                    d="M4 12 H316"
                    stroke="var(--accent-rose)"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                  />
                </svg>

                <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
                  <span>Expected: 100kHz I2C START</span>
                  <span className="text-[var(--accent-lavender)]">POST-FIX TARGET</span>
                </div>
                <svg viewBox="0 0 320 44" className="mt-2 h-11 w-full" fill="none">
                  <path
                    d="M4 10 H36 V34 H58 V10 H80 V34 H102 V10 H124 V34 H146 V10 H168 V34 H190 V10 H212 V34 H234 V10 H256 V34 H278 V10 H316"
                    stroke="var(--accent-lavender)"
                    strokeWidth="1.8"
                  />
                </svg>
              </div>
            </div>

            <p className="relative z-10 mt-5 text-xs leading-relaxed text-[var(--text-muted)]">
              Generic code assistants only read source files in isolation. PeriScope AI correlates
              firmware configuration against physical circuit connectivity, datasheet rules, and
              runtime bus behavior.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
