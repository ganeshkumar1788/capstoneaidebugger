import { SectionHeader } from "@/components/ui/section-header";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Ingest Hardware & Firmware Context",
    summary:
      "Select your target MCU family and supply firmware initialization code, PCB schematic netlists, datasheet sections, and captured UART/SPI/I2C/CAN logs.",
    artifactTags: ["firmware.c", "netlist.json", "trm.pdf", "bus_trace.log"],
  },
  {
    step: "02",
    title: "Specialist Agent Extraction",
    summary:
      "The Orchestrator dispatches typed artifact slices to Firmware, Circuit, Log, Protocol, and Datasheet agents running in parallel without cross-contaminating raw claims.",
    artifactTags: ["Pin Map AST", "Net Connectivity", "Bus Edge Timeline", "TRM Rules"],
  },
  {
    step: "03",
    title: "Cross-Evidence Verification",
    summary:
      "The Verification Agent diffs firmware GPIO/register assignments against physical circuit nets and silicon mux constraints, explicitly marking unprobed hardware unknowns.",
    artifactTags: ["Pin Diff Matrix", "Timing Check", "Uncertainty Bounds"],
  },
  {
    step: "04",
    title: "Diagnostic Report & Verification Plan",
    summary:
      "Outputs an audit-ready engineering report containing observed evidence, root-cause hypothesis, minimal patch diff, and step-by-step oscilloscope/logic-analyzer checks.",
    artifactTags: ["Observed vs Inferred", "Patch Diff", "Bench Checklist"],
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="relative border-t border-[var(--border-subtle)] bg-[var(--bg-graphite)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeader
          eyebrow="Investigation Workflow"
          title="From raw bus timeout to verified bench correction."
          description="A structured four-stage diagnostic protocol engineered to eliminate guesswork during embedded bring-up and regression triage."
        />

        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="surface-panel relative flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl font-semibold tracking-tight text-[var(--accent-lavender)]">
                    {item.step}
                  </span>
                  <span className="h-px flex-1 mx-4 bg-[var(--border-subtle)]" />
                </div>
                <h3 className="mt-5 font-display text-lg font-medium text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.summary}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-4">
                {item.artifactTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
