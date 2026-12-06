import { Cpu, FileCode2, Image as ImageIcon, TerminalSquare } from "lucide-react";
import { SectionHeader } from "@/components/ui/section-header";

const CAPABILITIES = [
  {
    icon: FileCode2,
    tag: "Input 01 • C / C++ / Python / Configs",
    title: "Deterministic Firmware Analysis",
    description:
      "Extracts GPIO assignments, I2C/SPI/UART/CAN initialization structs, clock setups, register writes, and exact file paths with line numbers before invoking AI reasoning.",
    highlights: ["AST & macro resolution", "Architecture-specific pin rules", "Zero LLM guesswork on exact lines"],
  },
  {
    icon: Cpu,
    tag: "Input 02 • PNG / JPG / PDF / Netlist",
    title: "Circuit Schematic & Pin Correlation",
    description:
      "Builds an editable Component | Pin | MCU GPIO/Pin | Evidence | Confidence connection table, highlights pull-ups and power rails, and requests clarification on ambiguous wires.",
    highlights: ["Editable connection tables", "Never invents unclear traces", "Pull-up & voltage checks"],
  },
  {
    icon: ImageIcon,
    tag: "Input 03 • IDE & Monitor Captures",
    title: "Error Screenshot Intelligence",
    description:
      "Ingests error captures from Arduino IDE, PlatformIO, VS Code, STM32CubeIDE, MPLAB X, Keil, IAR, and ESP-IDF—preserving the original image alongside extracted diagnostics.",
    highlights: ["Compiler & debugger frames", "Exception code extraction", "Original image preserved"],
  },
  {
    icon: TerminalSquare,
    tag: "Input 04 • Serial, Build & Bus Logs",
    title: "Copied Error Logs & Cross-Layer Triage",
    description:
      "Combines pasted UART traces, runtime panics, and bus timeouts with vendor documentation to pinpoint cross-layer contradictions and generate a guided bench procedure.",
    highlights: ["Multiple pasted log sections", "Missing-evidence detection", "Status-bounded findings"],
  },
];

export function CapabilitiesSection() {
  return (
    <section
      id="platform-overview"
      className="relative border-t border-[var(--border-subtle)] bg-[var(--bg-graphite)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeader
          eyebrow="Four Universal Inputs"
          title="Submit firmware, schematics, screenshots, or logs—together or partially."
          description="PeriScope AI adapts gracefully to partial evidence, flags exactly what physical data is missing, and cross-checks every claim across layers."
        />

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <article
                key={cap.title}
                className="surface-panel flex flex-col justify-between rounded-2xl p-7 hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-silver)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 font-mono text-[11px] text-[var(--accent-lavender)]">
                      {cap.tag}
                    </span>
                  </div>

                  <h3 className="mt-6 font-display text-xl font-medium text-[var(--text-primary)]">
                    {cap.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {cap.description}
                  </p>
                </div>

                <ul className="mt-6 space-y-2 border-t border-[var(--border-subtle)] pt-5">
                  {cap.highlights.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex items-center gap-2.5 font-mono text-xs text-[var(--text-muted)]"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-rose)]" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
