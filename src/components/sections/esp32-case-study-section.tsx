"use client";

import { useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Cpu,
  FileCode2,
  Info,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { ESP32_PRIMARY_CASE_STUDY } from "@/data/periscope-data";
import { SectionHeader } from "@/components/ui/section-header";
import { cn } from "@/lib/utils";

type InspectorTab = "logs" | "firmware" | "circuit" | "datasheet" | "verification" | "report";

const TABS: Array<{ id: InspectorTab; label: string }> = [
  { id: "logs", label: "Bus Logs" },
  { id: "firmware", label: "Firmware" },
  { id: "circuit", label: "Circuit Map" },
  { id: "datasheet", label: "Datasheet" },
  { id: "verification", label: "Verification" },
  { id: "report", label: "Report" },
];

export function Esp32CaseStudySection() {
  const study = ESP32_PRIMARY_CASE_STUDY;
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<InspectorTab>("logs");
  const [previewFixedFirmware, setPreviewFixedFirmware] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [copiedReport, setCopiedReport] = useState(false);

  const currentStage = study.stages[activeStageIndex] ?? study.stages[0]!;

  const handleSelectStage = (index: number) => {
    setActiveStageIndex(index);
    const stage = study.stages[index];
    if (stage) {
      setActiveTab(stage.artifactTab);
    }
  };

  const handleAdvanceStage = () => {
    const next = (activeStageIndex + 1) % study.stages.length;
    handleSelectStage(next);
  };

  const handleToggleChecklist = (idx: number) => {
    setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleCopyMarkdownReport = async () => {
    const markdown = [
      `# ${study.title} — Diagnostic Report`,
      `Mode: ${study.disclaimer}`,
      ``,
      `## Root Cause Finding`,
      study.report.rootCauseTitle,
      ``,
      `## Observed Evidence`,
      ...study.report.observedEvidence.map(
        (ev) => `- [${ev.source}] (${ev.location}): ${ev.observation}`,
      ),
      ``,
      `## Inferred Hypothesis`,
      study.report.inferredHypothesis,
      ``,
      `## Confidence & Uncertainty`,
      `${study.report.confidenceAndUncertainty.assessment} ${study.report.confidenceAndUncertainty.uncertaintyNotes}`,
      ``,
      `## Recommended Correction`,
      study.report.recommendedCorrection.summary,
      ``,
      `## Verification Procedure`,
      ...study.report.verificationProcedure.map((step, i) => `${i + 1}. ${step}`),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2200);
    } catch {
      setCopiedReport(false);
    }
  };

  return (
    <section
      id="case-study"
      className="relative border-t border-[var(--border-subtle)] bg-[var(--bg-graphite)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeader
          eyebrow="Interactive Debugging Case Study"
          title="ESP32 I2C communication timeout workbench."
          description="Step through how PeriScope AI correlates boot logs, firmware pin structs, PCB circuit nets, and ESP32 Technical Reference Manual rules to surface a configuration mismatch."
          rightSlot={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAdvanceStage}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--hero-btn-bg)] px-5 py-2.5 text-xs font-semibold text-[var(--hero-btn-text)] transition-transform hover:scale-[1.02] cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                <span>
                  {activeStageIndex === study.stages.length - 1
                    ? "Restart Investigation"
                    : `Next Stage (${activeStageIndex + 2}/6)`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSelectStage(0);
                  setPreviewFixedFirmware(false);
                  setCheckedSteps({});
                }}
                aria-label="Reset case study state"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          }
        />

        {/* Honest Illustrative Simulation Banner */}
        <div className="mt-8 flex flex-col gap-2 rounded-2xl border border-[var(--accent-lavender)]/35 bg-[var(--accent-lavender)]/10 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-[var(--text-primary)]">
            <Info className="h-4 w-4 shrink-0 text-[var(--accent-lavender)]" />
            <span>
              <strong>Illustrative Scenario:</strong> {study.disclaimer}
            </span>
          </div>
          <span className="font-mono text-[11px] text-[var(--accent-rose)]">
            Target: {study.mcuPart} • Bus: {study.protocol}
          </span>
        </div>

        {/* Physical vs Firmware Quick Diff Banner */}
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="surface-panel rounded-xl p-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
              Physical Circuit Wiring
            </div>
            <div className="mt-2 space-y-1 font-mono text-xs text-[var(--text-primary)]">
              <div>SDA = GPIO 21</div>
              <div>SCL = GPIO 22</div>
            </div>
          </div>

          <div className="surface-panel rounded-xl p-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
              Firmware Pin Configuration
            </div>
            <div className="mt-2 space-y-1 font-mono text-xs text-[var(--accent-rose)]">
              <div>SDA = GPIO 18</div>
              <div>SCL = GPIO 19</div>
            </div>
          </div>

          <div className="surface-panel rounded-xl p-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
              Observed Failure Symptom
            </div>
            <div className="mt-2 font-mono text-xs text-[var(--accent-amber)]">
              I2C communication timeout (ESP_ERR_TIMEOUT)
            </div>
          </div>
        </div>

        {/* Main Interactive Investigation Workbench */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left Rail: 6 Investigation Stages */}
          <div className="space-y-2.5 lg:col-span-4">
            {study.stages.map((stage, idx) => {
              const isActive = idx === activeStageIndex;
              const isCompleted = idx < activeStageIndex;

              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => handleSelectStage(idx)}
                  className={cn(
                    "surface-panel flex w-full flex-col gap-2 rounded-xl p-4 text-left transition-all cursor-pointer",
                    isActive
                      ? "border-[var(--accent-lavender)] bg-[var(--bg-elevated)] shadow-[0_0_0_1px_var(--accent-lavender)]"
                      : "hover:border-[var(--border-strong)]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[var(--accent-lavender)]">
                      STAGE 0{stage.stepNumber}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-mono text-[10px]",
                        isActive
                          ? "bg-[var(--accent-lavender)]/20 text-[var(--accent-lavender)]"
                          : isCompleted
                            ? "bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)]"
                            : "bg-[var(--bg-elevated)] text-[var(--text-muted)]",
                      )}
                    >
                      {isActive ? "Active" : isCompleted ? "Inspected" : "Ready"}
                    </span>
                  </div>
                  <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
                    {stage.title}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--text-muted)]">
                    {stage.agentLabel}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Panel: Evidence & Artifact Workspace */}
          <div className="surface-panel flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-8">
            <div>
              {/* Stage Header Summary */}
              <div className="border-b border-[var(--border-subtle)] pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[var(--accent-lavender)]">
                    Stage 0{currentStage.stepNumber} • {currentStage.agentLabel}
                  </span>
                  <span className="rounded-full border border-[var(--accent-rose)]/35 bg-[var(--accent-rose)]/10 px-2.5 py-0.5 font-mono text-[11px] text-[var(--accent-rose)]">
                    {currentStage.findingBadge}
                  </span>
                </div>
                <h3 className="mt-1.5 font-display text-xl font-semibold text-[var(--text-primary)]">
                  {currentStage.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {currentStage.summary}
                </p>

                <ul className="mt-3 space-y-1.5">
                  {currentStage.observedData.map((obs) => (
                    <li
                      key={obs}
                      className="flex items-start gap-2 font-mono text-xs text-[var(--text-primary)]"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-lavender)]" />
                      <span>{obs}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Artifact Tabs */}
              <div
                role="tablist"
                aria-label="Investigation evidence tabs"
                className="mt-4 flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-3"
              >
                {TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 font-mono text-xs transition-colors cursor-pointer",
                      activeTab === tab.id
                        ? "bg-[var(--hero-btn-bg)] text-[var(--hero-btn-text)] font-semibold"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="mt-4">
                {activeTab === "logs" ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between font-mono text-xs text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Radio className="h-3.5 w-3.5 text-[var(--accent-rose)]" />
                        UART0 Monitor + Simulated Physical Net Probe
                      </span>
                      <span>100 kHz Target</span>
                    </div>
                    <pre className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                      <code>{study.busLogSnippet}</code>
                    </pre>
                  </div>
                ) : null}

                {activeTab === "firmware" ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text-muted)]">
                        <FileCode2 className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
                        {previewFixedFirmware
                          ? "Proposed Patch (Aligned to Physical GPIO 21 / 22)"
                          : "Original Firmware (GPIO 18 / 19)"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewFixedFirmware((p) => !p)}
                        className="rounded-full border border-[var(--accent-lavender)]/50 bg-[var(--accent-lavender)]/15 px-3 py-1 font-mono text-[11px] font-medium text-[var(--accent-lavender)] hover:bg-[var(--accent-lavender)]/25 cursor-pointer"
                      >
                        {previewFixedFirmware ? "View Buggy Original" : "Preview Recommended Fix"}
                      </button>
                    </div>
                    <pre className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                      <code>
                        {previewFixedFirmware ? study.fixedFirmwareSnippet : study.firmwareSnippet}
                      </code>
                    </pre>
                  </div>
                ) : null}

                {activeTab === "circuit" ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text-muted)]">
                        <Cpu className="h-3.5 w-3.5 text-[var(--accent-rose)]" />
                        Interactive Pin-to-Net Topology
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewFixedFirmware((p) => !p)}
                        className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1 font-mono text-[11px] text-[var(--text-primary)] cursor-pointer"
                      >
                        {previewFixedFirmware ? "Showing Aligned Routing" : "Simulate GPIO 21/22 Alignment"}
                      </button>
                    </div>

                    {/* Interactive SVG Schematic */}
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4">
                      <svg viewBox="0 0 640 230" className="h-auto w-full" fill="none">
                        <rect
                          x="20"
                          y="20"
                          width="210"
                          height="190"
                          rx="12"
                          stroke="var(--accent-lavender)"
                          strokeWidth="1.5"
                          fill="var(--bg-surface)"
                        />
                        <text
                          x="38"
                          y="48"
                          fill="var(--text-primary)"
                          fontFamily="monospace"
                          fontSize="13"
                          fontWeight="600"
                        >
                          ESP32-WROOM-32
                        </text>
                        <text x="38" y="88" fill="var(--text-primary)" fontFamily="monospace" fontSize="11">
                          IO21 (Pin 33) • Physical SDA
                        </text>
                        <text x="38" y="118" fill="var(--text-primary)" fontFamily="monospace" fontSize="11">
                          IO22 (Pin 36) • Physical SCL
                        </text>
                        <text x="38" y="158" fill="var(--accent-rose)" fontFamily="monospace" fontSize="11">
                          IO18 (FW SDA) -&gt; NC TP14
                        </text>
                        <text x="38" y="184" fill="var(--accent-rose)" fontFamily="monospace" fontSize="11">
                          IO19 (FW SCL) -&gt; NC TP15
                        </text>

                        {/* Physical traces */}
                        <path
                          d="M230 84 H420"
                          stroke={previewFixedFirmware ? "var(--accent-emerald)" : "var(--accent-lavender)"}
                          strokeWidth="2.2"
                        />
                        <path
                          d="M230 114 H420"
                          stroke={previewFixedFirmware ? "var(--accent-emerald)" : "var(--accent-lavender)"}
                          strokeWidth="2.2"
                        />

                        {/* Misrouted firmware driver lines */}
                        <path
                          d="M230 154 H335"
                          stroke={previewFixedFirmware ? "var(--text-muted)" : "var(--accent-rose)"}
                          strokeWidth="1.8"
                          strokeDasharray="5 4"
                        />
                        <path
                          d="M230 180 H335"
                          stroke={previewFixedFirmware ? "var(--text-muted)" : "var(--accent-rose)"}
                          strokeWidth="1.8"
                          strokeDasharray="5 4"
                        />
                        <circle cx="335" cy="154" r="4" fill="var(--accent-rose)" />
                        <circle cx="335" cy="180" r="4" fill="var(--accent-rose)" />

                        {/* Pull-ups */}
                        <text x="290" y="74" fill="var(--text-muted)" fontFamily="monospace" fontSize="10">
                          4.7kΩ to 3V3
                        </text>

                        {/* Target Sensor */}
                        <rect
                          x="420"
                          y="46"
                          width="196"
                          height="112"
                          rx="12"
                          stroke={previewFixedFirmware ? "var(--accent-emerald)" : "var(--accent-rose)"}
                          strokeWidth="1.5"
                          fill="var(--bg-surface)"
                        />
                        <text
                          x="438"
                          y="74"
                          fill="var(--text-primary)"
                          fontFamily="monospace"
                          fontSize="12"
                          fontWeight="600"
                        >
                          BME280 (0x76)
                        </text>
                        <text x="438" y="98" fill="var(--text-secondary)" fontFamily="monospace" fontSize="11">
                          SDI &lt;- Net I2C_SDA
                        </text>
                        <text x="438" y="120" fill="var(--text-secondary)" fontFamily="monospace" fontSize="11">
                          SCK &lt;- Net I2C_SCL
                        </text>
                        <text
                          x="438"
                          y="144"
                          fill={previewFixedFirmware ? "var(--accent-emerald)" : "var(--accent-rose)"}
                          fontFamily="monospace"
                          fontSize="10"
                        >
                          {previewFixedFirmware ? "ALIGNED TO IO21/IO22" : "STATUS: UNDRIVEN BUS"}
                        </text>
                      </svg>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {study.schematicNets.map((net) => (
                        <div
                          key={net.netName}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 font-mono text-[11px]"
                        >
                          <div className="flex items-center justify-between text-[var(--text-primary)]">
                            <span className="font-semibold">{net.netName}</span>
                            <span className="text-[var(--accent-lavender)]">{net.mcuPin}</span>
                          </div>
                          <div className="mt-1 text-[var(--text-secondary)]">{net.targetDevice}</div>
                          <div className="mt-1 text-[var(--text-muted)]">{net.electricalNotes}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {activeTab === "datasheet" ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
                      <div className="flex items-center gap-2 font-mono text-xs text-[var(--accent-lavender)]">
                        <BookOpen className="h-4 w-4" />
                        <span>{study.datasheetReference.documentTitle}</span>
                      </div>
                      <div className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                        {study.datasheetReference.section}
                      </div>
                      <blockquote className="mt-3 border-l-2 border-[var(--accent-lavender)] pl-4 text-sm leading-relaxed text-[var(--text-primary)]">
                        &ldquo;{study.datasheetReference.excerpt}&rdquo;
                      </blockquote>
                      <p className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Architectural Note: </strong>
                        {study.datasheetReference.constraintNote}
                      </p>
                    </div>
                  </div>
                ) : null}

                {activeTab === "verification" ? (
                  <div className="space-y-4">
                    <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[var(--bg-elevated)] font-mono text-[11px] uppercase text-[var(--text-muted)]">
                          <tr>
                            <th className="px-4 py-3">Signal</th>
                            <th className="px-4 py-3">Firmware</th>
                            <th className="px-4 py-3">Circuit Net</th>
                            <th className="px-4 py-3">Verification Verdict</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                          <tr>
                            <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">I2C SDA</td>
                            <td className="px-4 py-3 text-[var(--accent-rose)]">GPIO_NUM_18</td>
                            <td className="px-4 py-3 text-[var(--accent-lavender)]">IO21 (Pin 33)</td>
                            <td className="px-4 py-3 text-[var(--accent-rose)]">Pin Mismatch</td>
                          </tr>
                          <tr>
                            <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">I2C SCL</td>
                            <td className="px-4 py-3 text-[var(--accent-rose)]">GPIO_NUM_19</td>
                            <td className="px-4 py-3 text-[var(--accent-lavender)]">IO22 (Pin 36)</td>
                            <td className="px-4 py-3 text-[var(--accent-rose)]">Pin Mismatch</td>
                          </tr>
                          <tr>
                            <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">Sensor 3V3 / Address</td>
                            <td className="px-4 py-3 text-[var(--text-muted)]">Assumes 0x76</td>
                            <td className="px-4 py-3 text-[var(--text-muted)]">SDO unprobed</td>
                            <td className="px-4 py-3 text-[var(--accent-amber)]">Requires Bench Check</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="rounded-xl border border-[var(--accent-amber)]/35 bg-[var(--accent-amber)]/10 p-4 text-xs leading-relaxed text-[var(--text-primary)]">
                      <div className="flex items-center gap-2 font-mono font-semibold text-[var(--accent-amber)]">
                        <ShieldAlert className="h-4 w-4" />
                        <span>Confidence &amp; Uncertainty Boundary</span>
                      </div>
                      <p className="mt-1.5 text-[var(--text-secondary)]">
                        {study.report.confidenceAndUncertainty.assessment}{" "}
                        {study.report.confidenceAndUncertainty.uncertaintyNotes}
                      </p>
                    </div>
                  </div>
                ) : null}

                {activeTab === "report" ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-rose)]/35 bg-[var(--accent-rose)]/10 p-4">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[var(--accent-rose)]">
                          Primary Diagnostic Finding
                        </span>
                        <h4 className="mt-0.5 font-display text-base font-semibold text-[var(--text-primary)]">
                          {study.report.rootCauseTitle}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyMarkdownReport}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 font-mono text-xs text-[var(--text-primary)] hover:border-[var(--accent-lavender)] cursor-pointer"
                      >
                        {copiedReport ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <ClipboardCopy className="h-3.5 w-3.5" />
                            <span>Copy Report</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                        <h5 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent-lavender)]">
                          Observed Evidence
                        </h5>
                        <ul className="mt-2.5 space-y-2 text-xs text-[var(--text-secondary)]">
                          {study.report.observedEvidence.map((ev) => (
                            <li key={ev.location}>
                              <strong className="font-mono text-[var(--text-primary)]">
                                {ev.location}:
                              </strong>{" "}
                              {ev.observation}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                        <h5 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent-rose)]">
                          Inferred Hypothesis &amp; Correction
                        </h5>
                        <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {study.report.inferredHypothesis}
                        </p>
                        <pre className="mt-3 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-2.5 font-mono text-[11px] text-[var(--accent-emerald)]">
                          <code>{study.report.recommendedCorrection.afterCode}</code>
                        </pre>
                      </div>
                    </div>

                    {/* Interactive Bench Verification Checklist */}
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                      <h5 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                        Interactive Bench Verification Procedure
                      </h5>
                      <div className="mt-3 space-y-2">
                        {study.report.verificationProcedure.map((step, i) => {
                          const checked = Boolean(checkedSteps[i]);
                          return (
                            <label
                              key={step}
                              className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleChecklist(i)}
                                className="mt-0.5 h-4 w-4 accent-[var(--accent-lavender)]"
                              />
                              <span
                                className={cn(
                                  "leading-relaxed",
                                  checked
                                    ? "line-through text-[var(--text-muted)]"
                                    : "text-[var(--text-primary)]",
                                )}
                              >
                                {step}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]" />
                      <span>{study.report.confidenceAndUncertainty.uncertaintyNotes}</span>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
