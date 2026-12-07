"use client";

import { useEffect, useState, type DragEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ClipboardPaste,
  Cpu,
  Download,
  FileCode2,
  Image as ImageIcon,
  Info,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Terminal,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { CodeViewer } from "@/components/workspace/code-viewer";
import { HARDWARE_LAB_HANDOFF_KEY } from "@/components/hardware/hardware-lab-3d";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { HARDWARE_ADAPTER_REGISTRY, getHardwareAdapter } from "@/lib/hardware-adapters/registry";
import type {
  CopiedErrorLogInput,
  ErrorScreenshotInput,
  FirmwareCodeInput,
  GuidedDebuggingStep,
  InvestigationResultPayload,
  SchematicConnectionRow,
  SupportedMcuFamily,
} from "@/lib/backend-contracts";
import { cn } from "@/lib/utils";

interface ExtendedInvestigationResult extends InvestigationResultPayload {
  executionSource?: string;
}

interface HealthSnapshot {
  integrations?: {
    database?: string;
    fastapiBackend?: string;
    fastapiCapabilities?: Record<string, boolean> | null;
    geminiApiKey?: string;
    qdrant?: string;
  };
}

interface SchematicPageItem {
  id: string;
  filename: string;
  sizeBytes: number;
  previewUrl?: string;
  extractedText?: string;
  pages?: string[];
  extractionNote?: string;
}

const DEV_ENVIRONMENTS = [
  "VS Code + PlatformIO",
  "ESP-IDF Extension / CLI",
  "Arduino IDE 2.x",
  "STM32CubeIDE",
  "MPLAB X IDE",
  "Keil uVision / MDK",
  "IAR Embedded Workbench",
  "Raspberry Pi Pico / CMake",
  "Zephyr West CLI",
];

const IDE_SOURCES = [
  "ESP-IDF Terminal",
  "Arduino IDE",
  "PlatformIO",
  "VS Code",
  "STM32CubeIDE",
  "MPLAB X",
  "Keil MDK",
  "IAR EWARM",
  "Serial Monitor",
];

const PIPELINE_STAGES = [
  "1. Project & Hardware ID",
  "2. Evidence Extraction",
  "3. Documentation Retrieval",
  "4. Cross-Layer Correlation",
  "5. Trust Verification",
  "6. Diagnostic Report",
];

const ESP32_DEMO_CODE = `#include "driver/i2c.h"

#define I2C_PORT_NUM       I2C_NUM_0
#define I2C_SDA_PIN        GPIO_NUM_18
#define I2C_SCL_PIN        GPIO_NUM_19
#define I2C_FREQ_HZ        100000

esp_err_t init_sensor_i2c(void) {
    i2c_config_t conf = {
        .mode = I2C_MODE_MASTER,
        .sda_io_num = I2C_SDA_PIN,
        .scl_io_num = I2C_SCL_PIN,
        .sda_pullup_en = GPIO_PULLUP_ENABLE,
        .scl_pullup_en = GPIO_PULLUP_ENABLE,
        .master.clk_speed = I2C_FREQ_HZ,
    };
    return i2c_param_config(I2C_PORT_NUM, &conf);
}`;

const ESP32_DEMO_CONNECTIONS: SchematicConnectionRow[] = [
  {
    id: "demo-sda",
    component: "BME280 Sensor",
    pin: "SDA",
    mcuGpioOrPin: "GPIO21",
    evidence: "Schematic Net I2C_SDA (4.7kΩ pull-up to 3.3V)",
    confidence: "high",
    userVerified: true,
  },
  {
    id: "demo-scl",
    component: "BME280 Sensor",
    pin: "SCL",
    mcuGpioOrPin: "GPIO22",
    evidence: "Schematic Net I2C_SCL (4.7kΩ pull-up to 3.3V)",
    confidence: "high",
    userVerified: true,
  },
  {
    id: "demo-vcc",
    component: "BME280 Sensor",
    pin: "VCC",
    mcuGpioOrPin: "3.3V",
    evidence: "Schematic Power Rail",
    confidence: "high",
    userVerified: true,
  },
  {
    id: "demo-gnd",
    component: "BME280 Sensor",
    pin: "GND",
    mcuGpioOrPin: "GND",
    evidence: "Schematic Ground Plane",
    confidence: "high",
    userVerified: true,
  },
];

function detectLanguage(filename: string): FirmwareCodeInput["language"] {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "cpp" || ext === "cc") return "cpp";
  if (ext === "h" || ext === "hpp") return "h";
  if (ext === "ino") return "ino";
  if (ext === "py") return "python";
  if (ext === "s") return "asm";
  if (ext === "json" || ext === "yaml" || ext === "yml" || ext === "toml" || ext === "ini") {
    return "config";
  }
  return "c";
}

function statusPillClass(status: string) {
  switch (status) {
    case "CONFIRMED FROM PROVIDED EVIDENCE":
      return "border-[var(--accent-emerald)]/50 bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)]";
    case "LIKELY CAUSE":
      return "border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]";
    case "POSSIBLE CAUSE":
      return "border-[var(--accent-amber)]/50 bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]";
    default:
      return "border-[var(--accent-lavender)]/50 bg-[var(--accent-lavender)]/15 text-[var(--accent-lavender)]";
  }
}

export function WorkspacePreview() {
  // Target Hardware State
  const [familyId, setFamilyId] = useState<SupportedMcuFamily>("esp32");
  const adapter = getHardwareAdapter(familyId);
  const [exactModel, setExactModel] = useState<string>(adapter.variants[0] ?? "ESP32");
  const [boardModel, setBoardModel] = useState<string>("ESP32-DevKitC-V4");
  const [devEnvironment, setDevEnvironment] = useState<string>(DEV_ENVIRONMENTS[1]!);
  const [framework, setFramework] = useState<string>(adapter.frameworks[0] ?? "ESP-IDF v5.x");
  const [toolchain, setToolchain] = useState<string>(adapter.toolchains[0] ?? "xtensa-esp32-elf-gcc");

  // Health & Backend Capabilities
  const [health, setHealth] = useState<HealthSnapshot | null>(null);

  // Input 01 — Firmware Code
  const [firmwareFiles, setFirmwareFiles] = useState<FirmwareCodeInput[]>([]);
  const [activeFirmwareIdx, setActiveFirmwareIdx] = useState<number>(0);
  const [pasteMode, setPasteMode] = useState<boolean>(false);
  const [pasteFilename, setPasteFilename] = useState<string>("src/main.c");
  const [pasteContent, setPasteContent] = useState<string>("");

  // Input 02 — Circuit Schematic
  const [schematicPages, setSchematicPages] = useState<SchematicPageItem[]>([]);
  const [activeSchematicIdx, setActiveSchematicIdx] = useState<number>(0);
  const [activePdfPageIdx, setActivePdfPageIdx] = useState<number>(0);
  const [schematicZoom, setSchematicZoom] = useState<number>(1);
  const [connections, setConnections] = useState<SchematicConnectionRow[]>([]);

  // Input 03 — IDE Error Screenshot
  const [screenshots, setScreenshots] = useState<ErrorScreenshotInput[]>([]);

  // Input 04 — Error Logs
  const [errorLogs, setErrorLogs] = useState<Array<CopiedErrorLogInput & { timestamp?: string }>>([
    {
      id: "log-initial",
      sourceLabel: "Serial / Compiler Output",
      timestamp: "",
      content: "",
    },
  ]);

  // Upload & Investigation State
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [running, setRunning] = useState<boolean>(false);
  const [activeStageIdx, setActiveStageIdx] = useState<number>(0);
  const [investigationError, setInvestigationError] = useState<string | null>(null);
  const [result, setResult] = useState<ExtendedInvestigationResult | null>(null);
  const [resultTab, setResultTab] = useState<
    "summary" | "findings" | "comparison" | "guided" | "report"
  >("findings");
  const [guidedSteps, setGuidedSteps] = useState<GuidedDebuggingStep[]>([]);
  const [measuredNote, setMeasuredNote] = useState<string>("");
  const [resolvedWithProof, setResolvedWithProof] = useState<boolean>(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: HealthSnapshot | null) => {
        if (d) setHealth(d);
      })
      .catch(() => {});
  }, []);

  // Import active session exported from the 3D Hardware Intelligence Lab
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = window.sessionStorage.getItem(HARDWARE_LAB_HANDOFF_KEY);
    if (!raw) return;

    const timerId = window.setTimeout(() => {
      try {
        const parsed = JSON.parse(raw) as {
          mcuFamily?: SupportedMcuFamily;
          exactModel?: string;
          boardModel?: string;
          firmwareFilename?: string;
          firmwareCode?: string;
          connections?: SchematicConnectionRow[];
          symptomSummary?: string;
        };
        window.sessionStorage.removeItem(HARDWARE_LAB_HANDOFF_KEY);

        if (parsed.mcuFamily) {
          const nextAdapter = getHardwareAdapter(parsed.mcuFamily);
          setFamilyId(parsed.mcuFamily);
          setExactModel(parsed.exactModel || nextAdapter.variants[0] || nextAdapter.familyName);
          setFramework(nextAdapter.frameworks[0] ?? "Custom");
          setToolchain(nextAdapter.toolchains[0] ?? "GCC");
        }
        if (parsed.boardModel) {
          setBoardModel(parsed.boardModel);
        }
        if (parsed.firmwareCode) {
          setFirmwareFiles([
            {
              filename: parsed.firmwareFilename || "hardware_lab_session.c",
              language: "c",
              content: parsed.firmwareCode,
            },
          ]);
          setActiveFirmwareIdx(0);
          setPasteMode(false);
        }
        if (Array.isArray(parsed.connections) && parsed.connections.length > 0) {
          setConnections(parsed.connections);
        }
        if (parsed.symptomSummary) {
          setErrorLogs([
            {
              id: "lab-handoff-log",
              sourceLabel: "3D Hardware Lab Handoff Context",
              timestamp: "",
              content: parsed.symptomSummary,
            },
          ]);
        }
      } catch {
        window.sessionStorage.removeItem(HARDWARE_LAB_HANDOFF_KEY);
      }
    }, 0);

    return () => window.clearTimeout(timerId);
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setActiveStageIdx((prev) => (prev < PIPELINE_STAGES.length - 1 ? prev + 1 : prev));
    }, 360);
    return () => window.clearInterval(timer);
  }, [running]);

  const handleSelectFamily = (nextFamily: SupportedMcuFamily) => {
    const nextAdapter = getHardwareAdapter(nextFamily);
    setFamilyId(nextFamily);
    setExactModel(nextAdapter.variants[0] ?? nextAdapter.familyName);
    setFramework(nextAdapter.frameworks[0] ?? "Custom");
    setToolchain(nextAdapter.toolchains[0] ?? "GCC");
  };

  const handleLoadEsp32Demo = () => {
    handleSelectFamily("esp32");
    setExactModel("ESP32");
    setBoardModel("ESP32-DevKitC-V4 (Illustrative Scenario)");
    setFramework("ESP-IDF v5.x");
    setToolchain("xtensa-esp32-elf-gcc");
    setFirmwareFiles([
      {
        filename: "src/drivers/i2c_driver_init.c",
        language: "c",
        content: ESP32_DEMO_CODE,
      },
    ]);
    setActiveFirmwareIdx(0);
    setPasteMode(false);
    setSchematicPages([
      {
        id: "demo-sch",
        filename: "esp32-i2c-wiring.svg",
        sizeBytes: 1200,
        previewUrl: "/diagrams/esp32-i2c-wiring.svg",
        extractionNote: "Loaded illustrative ESP32-BME280 reference wiring diagram.",
      },
    ]);
    setActiveSchematicIdx(0);
    setConnections(ESP32_DEMO_CONNECTIONS);
    setScreenshots([]);
    setErrorLogs([
      {
        id: "demo-log",
        sourceLabel: "ESP-IDF UART0 Monitor (Simulated Demo)",
        timestamp: "00:00:00.412",
        content:
          "E (412) sensor_task: I2C communication timeout (ESP_ERR_TIMEOUT) reading device 0x76",
      },
    ]);
    setUploadError(null);
    setInvestigationError(null);
    setResult(null);
    setResolvedWithProof(false);
  };

  const handleClearAll = () => {
    setFirmwareFiles([]);
    setPasteContent("");
    setSchematicPages([]);
    setConnections([]);
    setScreenshots([]);
    setErrorLogs([{ id: "log-clean", sourceLabel: "Serial / Compiler Output", timestamp: "", content: "" }]);
    setUploadError(null);
    setInvestigationError(null);
    setResult(null);
    setResolvedWithProof(false);
  };

  async function uploadToServer(
    file: File,
    kind: "firmware" | "schematic" | "screenshot",
  ): Promise<{
    filename: string;
    sizeBytes: number;
    extractedText: string;
    pages: string[];
    extractedConnections: SchematicConnectionRow[];
    extractionNote: string;
  }> {
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    const res = await fetch("/api/upload", { method: "POST", body: form });
    const data = (await res.json()) as {
      error?: string;
      filename?: string;
      sizeBytes?: number;
      extractedText?: string;
      pages?: string[];
      extractedConnections?: SchematicConnectionRow[];
      extractionNote?: string;
    };
    if (!res.ok) {
      throw new Error(data.error ?? `Upload failed for ${file.name}`);
    }
    return {
      filename: data.filename ?? file.name,
      sizeBytes: data.sizeBytes ?? file.size,
      extractedText: data.extractedText ?? "",
      pages: Array.isArray(data.pages) ? data.pages : [],
      extractedConnections: Array.isArray(data.extractedConnections)
        ? data.extractedConnections
        : [],
      extractionNote: data.extractionNote ?? "",
    };
  }

  const handleFirmwareFiles = async (fileList: FileList | null, replaceIndex?: number) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    setUploadingSlot("firmware");
    try {
      const added: FirmwareCodeInput[] = [];
      for (const file of Array.from(fileList)) {
        const uploaded = await uploadToServer(file, "firmware");
        added.push({
          filename: uploaded.filename,
          language: detectLanguage(uploaded.filename),
          content: uploaded.extractedText || (await file.text()),
        });
      }
      if (typeof replaceIndex === "number" && added[0]) {
        setFirmwareFiles((prev) => prev.map((f, i) => (i === replaceIndex ? added[0]! : f)));
      } else {
        setFirmwareFiles((prev) => [...prev, ...added]);
      }
      setPasteMode(false);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Firmware upload failed.");
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleAddPastedFirmware = () => {
    if (!pasteContent.trim()) return;
    const fname = pasteFilename.trim() || "pasted_firmware.c";
    setFirmwareFiles((prev) => [
      ...prev,
      {
        filename: fname,
        language: detectLanguage(fname),
        content: pasteContent,
      },
    ]);
    setPasteContent("");
    setPasteMode(false);
  };

  const handleSchematicFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    setUploadingSlot("schematic");
    try {
      for (const file of Array.from(fileList)) {
        const uploaded = await uploadToServer(file, "schematic");
        let previewUrl: string | undefined;
        if (file.type.startsWith("image/")) {
          previewUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
            reader.readAsDataURL(file);
          });
        } else if (uploaded.filename.endsWith(".json")) {
          try {
            const parsed = JSON.parse(uploaded.extractedText) as {
              nets?: Array<{ net?: string; mcuPin?: string; target?: string; pullup?: string }>;
            };
            if (Array.isArray(parsed.nets)) {
              setConnections(
                parsed.nets.map((n, i) => ({
                  id: `net-${Date.now()}-${i}`,
                  component: n.target ?? "Target Device",
                  pin: n.net ?? "PIN",
                  mcuGpioOrPin: n.mcuPin ?? "UNCERTAIN",
                  evidence: `${uploaded.filename} (${n.pullup ?? "netlist"})`,
                  confidence: n.mcuPin ? "high" : "ambiguous",
                })),
              );
            }
          } catch {
            // Keep manual table intact
          }
        }
        if (uploaded.extractedConnections.length > 0) {
          setConnections((prev) => [...prev, ...uploaded.extractedConnections]);
        }
        setActivePdfPageIdx(0);
        setSchematicPages((prev) => [
          ...prev,
          {
            id: `sch-${Date.now()}-${Math.random()}`,
            filename: uploaded.filename,
            sizeBytes: uploaded.sizeBytes,
            previewUrl,
            extractedText: uploaded.extractedText,
            pages: uploaded.pages,
            extractionNote: uploaded.extractionNote,
          },
        ]);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Schematic upload failed.");
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleScreenshotFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    setUploadingSlot("screenshot");
    try {
      for (const file of Array.from(fileList)) {
        const uploaded = await uploadToServer(file, "screenshot");
        const previewDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
          reader.readAsDataURL(file);
        });
        setScreenshots((prev) => [
          ...prev,
          {
            filename: uploaded.filename,
            ideOrTool: IDE_SOURCES[0]!,
            previewDataUrl,
            extractedText: uploaded.extractedText,
          },
        ]);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Screenshot upload failed.");
    } finally {
      setUploadingSlot(null);
    }
  };

  const handlePasteClipboardIntoLogs = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setErrorLogs((prev) =>
          prev.map((item, idx) =>
            idx === 0
              ? { ...item, content: item.content ? `${item.content}\n${text}` : text }
              : item,
          ),
        );
      }
    } catch {
      setUploadError("Clipboard read unavailable in browser context — paste directly with Ctrl+V.");
    }
  };

  const hasFirmware = firmwareFiles.some((f) => f.content.trim().length > 0);
  const hasSchematic = connections.length > 0 || schematicPages.length > 0;
  const hasScreenshots = screenshots.length > 0;
  const hasLogs = errorLogs.some((l) => l.content.trim().length > 0);
  const canStartInvestigation = hasFirmware || hasSchematic || hasScreenshots || hasLogs;

  const handleStartInvestigation = async () => {
    if (!canStartInvestigation) return;
    setRunning(true);
    setActiveStageIdx(0);
    setInvestigationError(null);

    try {
      const response = await fetch("/api/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: boardModel,
          hardware: {
            manufacturer: adapter.manufacturer,
            mcuFamily: familyId,
            exactModel,
            boardModel,
            cpuArchitecture: adapter.cpuArchitecture,
            framework: `${framework} (${devEnvironment})`,
            toolchain,
            documentationVersion: adapter.documentationVersion,
          },
          firmwareFiles: firmwareFiles.filter((f) => f.content.trim().length > 0),
          schematic: hasSchematic
            ? {
                filename: schematicPages[0]?.filename ?? "connection-table",
                fileType: "json",
                previewDataUrl: schematicPages[0]?.previewUrl,
                connections,
              }
            : undefined,
          errorScreenshots: screenshots,
          errorLogs: errorLogs
            .filter((l) => l.content.trim().length > 0)
            .map((l) => ({
              id: l.id,
              sourceLabel: l.timestamp ? `${l.sourceLabel} [${l.timestamp}]` : l.sourceLabel,
              content: l.content,
            })),
        }),
      });

      const payload = (await response.json()) as ExtendedInvestigationResult & { error?: string };
      if (!response.ok) {
        setInvestigationError(payload.error ?? "Investigation request failed.");
      } else {
        setActiveStageIdx(PIPELINE_STAGES.length - 1);
        setResult(payload);
        setGuidedSteps(payload.guidedDebugging);
        setResolvedWithProof(false);
        setResultTab("findings");
      }
    } catch {
      setInvestigationError("Network error communicating with /api/investigate.");
    } finally {
      setRunning(false);
    }
  };

  const handleExportReport = (format: "json" | "md") => {
    if (!result) return;
    const filename = `periscope-${familyId}-report.${format}`;
    let content = "";
    if (format === "json") {
      content = JSON.stringify({ ...result, guidedDebugging: guidedSteps }, null, 2);
    } else {
      content = [
        `# PeriScope AI Diagnostic Report`,
        `- Target MCU: ${result.hardware.manufacturer} ${result.hardware.exactModel} (${result.hardware.boardModel})`,
        `- Adapter Maturity: ${result.adapterMaturity}`,
        `- Execution Engine: ${result.executionSource ?? result.mode}`,
        ``,
        `## Problem Summary`,
        result.problemSummary,
        ``,
        `## Findings`,
        ...result.findings.map(
          (f) =>
            `### [${f.status}] (${f.severity.toUpperCase()}) ${f.title}\n${f.observation}\n- Reasoning: ${f.reasoning}\n- Verification: ${f.recommendedVerification}`,
        ),
        ``,
        `## Missing Evidence`,
        ...(result.missingEvidenceAlerts.length > 0
          ? result.missingEvidenceAlerts.map((m) => `- ${m.missingCategory}: ${m.message}`)
          : ["- None"]),
      ].join("\n\n");
    }

    const blob = new Blob([content], {
      type: format === "json" ? "application/json" : "text/markdown",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onDropFiles = (
    e: DragEvent<HTMLDivElement>,
    handler: (files: FileList | null) => void,
  ) => {
    e.preventDefault();
    handler(e.dataTransfer.files);
  };

  const activeFirmware = firmwareFiles[activeFirmwareIdx];
  const activeSchematic = schematicPages[activeSchematicIdx];

  return (
    <ErrorBoundary fallbackTitle="Diagnostic Workspace Recovery">
      <div className="space-y-6">
      {/* Top Hardware Selection + Action Bar */}
      <section className="surface-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                Select target hardware
              </h2>
              {familyId === "esp32" ? (
                <span className="rounded-full border border-[var(--accent-emerald)]/45 bg-[var(--accent-emerald)]/15 px-3 py-0.5 font-mono text-[11px] font-medium text-[var(--accent-emerald)]">
                  ESP32 — Primary demo
                </span>
              ) : null}
              <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--accent-lavender)]">
                {adapter.maturity}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Manufacturer / MCU / Board / Framework • {adapter.maturityNote}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadEsp32Demo}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-lavender)]/50 bg-[var(--accent-lavender)]/15 px-3.5 py-1.5 font-mono text-xs font-medium text-[var(--accent-lavender)] hover:bg-[var(--accent-lavender)]/25 cursor-pointer"
            >
              <Play className="h-3 w-3" />
              <span>Load ESP32 I2C Demo</span>
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Hardware Selectors */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label htmlFor="hw-family" className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Manufacturer &amp; Family
            </label>
            <select
              id="hw-family"
              value={familyId}
              onChange={(e) => handleSelectFamily(e.target.value as SupportedMcuFamily)}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              {HARDWARE_ADAPTER_REGISTRY.map((hw) => (
                <option key={hw.familyId} value={hw.familyId}>
                  {hw.familyName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="hw-model" className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Exact MCU Model
            </label>
            <select
              id="hw-model"
              value={exactModel}
              onChange={(e) => setExactModel(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              {adapter.variants.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="hw-board" className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Development Board
            </label>
            <input
              id="hw-board"
              type="text"
              value={boardModel}
              onChange={(e) => setBoardModel(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="hw-env" className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Dev Environment
            </label>
            <select
              id="hw-env"
              value={devEnvironment}
              onChange={(e) => setDevEnvironment(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              {DEV_ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="hw-fw" className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Framework / SDK
            </label>
            <select
              id="hw-fw"
              value={framework}
              onChange={(e) => setFramework(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              {adapter.frameworks.map((fw) => (
                <option key={fw} value={fw}>
                  {fw}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="hw-tc" className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Compiler / Toolchain
            </label>
            <select
              id="hw-tc"
              value={toolchain}
              onChange={(e) => setToolchain(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              {adapter.toolchains.map((tc) => (
                <option key={tc} value={tc}>
                  {tc}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Service Status Line */}
        {health?.integrations ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3 font-mono text-[10px] text-[var(--text-muted)]">
            <span>
              FastAPI:{" "}
              <strong className="text-[var(--text-primary)]">
                {health.integrations.fastapiBackend}
              </strong>
            </span>
            <span>•</span>
            <span>
              Gemini Multimodal Key:{" "}
              <strong className="text-[var(--text-primary)]">
                {health.integrations.geminiApiKey}
              </strong>
            </span>
            <span>•</span>
            <span>
              Qdrant:{" "}
              <strong className="text-[var(--text-primary)]">{health.integrations.qdrant}</strong>
            </span>
            <span>•</span>
            <span>
              PostgreSQL:{" "}
              <strong className="text-[var(--text-primary)]">
                {health.integrations.database}
              </strong>
            </span>
          </div>
        ) : null}
      </section>

      {uploadError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/10 px-4 py-3 text-xs text-[var(--accent-rose)]"
        >
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="font-mono underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* 2x2 Direct Evidence Submission Grid matching design layout */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* CARD 1: 1. Firmware Code */}
        <section className="surface-panel flex flex-col justify-between rounded-2xl p-5 sm:p-6">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-[var(--accent-lavender)]">
                  <FileCode2 className="h-4 w-4" />
                  <span>INPUT 01</span>
                </div>
                <h3 className="mt-1 font-display text-lg font-semibold text-[var(--text-primary)]">
                  1. Firmware Code
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Upload .c, .cpp, .h, .ino, .py, .S, .json, .yaml, .toml files or paste code.
                </p>
              </div>
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                {firmwareFiles.length} file(s)
              </span>
            </div>

            {/* Drag & drop + action pills */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => onDropFiles(e, (f) => void handleFirmwareFiles(f))}
              className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/60 p-4 text-center"
            >
              <div className="flex flex-wrap items-center justify-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--hero-btn-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--hero-btn-text)]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingSlot === "firmware" ? "Uploading..." : "Browse Files"}</span>
                  <input
                    type="file"
                    multiple
                    accept=".c,.cpp,.h,.hpp,.ino,.py,.S,.s,.json,.yaml,.yml,.toml,.ini,.conf,.txt"
                    onChange={(e) => void handleFirmwareFiles(e.target.files)}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setPasteMode((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <span>{pasteMode ? "View Uploaded Files" : "Paste Code"}</span>
                </button>
              </div>
              <p className="mt-2 font-mono text-[10px] text-[var(--text-muted)]">
                Drag and drop multiple source files here (files are never executed)
              </p>
            </div>

            {/* Paste Code Editor */}
            {pasteMode ? (
              <div className="mt-3 space-y-2">
                <div className="flex gap-2">
                  <input
                    aria-label="Pasted firmware filename"
                    value={pasteFilename}
                    onChange={(e) => setPasteFilename(e.target.value)}
                    placeholder="src/main.c"
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] px-3 py-1.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddPastedFirmware}
                    disabled={!pasteContent.trim()}
                    className="rounded-lg bg-[var(--hero-btn-bg)] px-3.5 py-1.5 font-mono text-xs font-semibold text-[var(--hero-btn-text)] disabled:opacity-40 cursor-pointer"
                  >
                    Add File
                  </button>
                </div>
                <textarea
                  aria-label="Paste firmware source code"
                  rows={6}
                  value={pasteContent}
                  onChange={(e) => setPasteContent(e.target.value)}
                  placeholder="Paste C, C++, Arduino, MicroPython, or config source code..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3 font-mono text-xs"
                />
              </div>
            ) : firmwareFiles.length > 0 ? (
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {firmwareFiles.map((fw, idx) => (
                    <div
                      key={fw.filename + idx}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px]",
                        idx === activeFirmwareIdx
                          ? "border-[var(--accent-lavender)] bg-[var(--accent-lavender)]/15 text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveFirmwareIdx(idx)}
                        className="cursor-pointer"
                      >
                        {fw.filename} ({fw.content.split(/\r?\n/).length}L)
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${fw.filename}`}
                        onClick={() => {
                          setFirmwareFiles((prev) => prev.filter((_, i) => i !== idx));
                          setActiveFirmwareIdx(0);
                        }}
                        className="text-[var(--text-muted)] hover:text-[var(--accent-rose)] cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                {activeFirmware ? (
                  <div className="space-y-2">
                    <div className="flex justify-end">
                      <label className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-[var(--accent-lavender)] hover:underline">
                        <Upload className="h-3 w-3" />
                        <span>Replace File</span>
                        <input
                          type="file"
                          accept=".c,.cpp,.h,.hpp,.ino,.py,.S,.s,.json,.yaml,.yml,.toml,.ini,.conf,.txt"
                          onChange={(e) => void handleFirmwareFiles(e.target.files, activeFirmwareIdx)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <CodeViewer
                      filename={activeFirmware.filename}
                      content={activeFirmware.content}
                      onChange={(nextContent) =>
                        setFirmwareFiles((prev) =>
                          prev.map((f, i) =>
                            i === activeFirmwareIdx ? { ...f, content: nextContent } : f,
                          ),
                        )
                      }
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        {/* CARD 2: 2. Circuit Schematic */}
        <section className="surface-panel flex flex-col justify-between rounded-2xl p-5 sm:p-6">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-[var(--accent-rose)]">
                  <Cpu className="h-4 w-4" />
                  <span>INPUT 02</span>
                </div>
                <h3 className="mt-1 font-display text-lg font-semibold text-[var(--text-primary)]">
                  2. Circuit Schematic
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Upload PNG, JPG, JPEG, PDF schematic pages and edit extracted pin connections.
                </p>
              </div>
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                {connections.length} pins
              </span>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => onDropFiles(e, (f) => void handleSchematicFiles(f))}
              className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/60 p-4 text-center"
            >
              <div className="flex flex-wrap items-center justify-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--hero-btn-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--hero-btn-text)]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingSlot === "schematic" ? "Uploading..." : "Browse Schematic"}</span>
                  <input
                    type="file"
                    multiple
                    accept=".png,.jpg,.jpeg,.pdf,.json"
                    onChange={(e) => void handleSchematicFiles(e.target.files)}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setConnections((prev) => [
                      ...prev,
                      {
                        id: `pin-${Date.now()}`,
                        component: "Sensor",
                        pin: "SDA",
                        mcuGpioOrPin: "GPIO21",
                        evidence: "Schematic Table Entry",
                        confidence: "high",
                        userVerified: true,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Connection</span>
                </button>
              </div>
              <p className="mt-2 font-mono text-[10px] text-[var(--text-muted)]">
                Unclear connections stay marked ambiguous—never guessed automatically
              </p>
            </div>

            {/* Schematic Preview + Zoom */}
            {schematicPages.length > 0 ? (
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {schematicPages.map((pg, idx) => (
                      <span
                        key={pg.id}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px]",
                          idx === activeSchematicIdx
                            ? "border-[var(--accent-lavender)] bg-[var(--accent-lavender)]/15"
                            : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveSchematicIdx(idx)}
                          className="cursor-pointer"
                        >
                          {pg.filename}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${pg.filename}`}
                          onClick={() => {
                            setSchematicPages((prev) => prev.filter((_, i) => i !== idx));
                            setActiveSchematicIdx(0);
                          }}
                          className="hover:text-[var(--accent-rose)] cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 font-mono text-[10px]">
                    <button
                      type="button"
                      aria-label="Zoom out schematic"
                      onClick={() => setSchematicZoom((z) => Math.max(0.75, z - 0.25))}
                      className="rounded border border-[var(--border-subtle)] p-1 cursor-pointer"
                    >
                      <ZoomOut className="h-3 w-3" />
                    </button>
                    <span>{Math.round(schematicZoom * 100)}%</span>
                    <button
                      type="button"
                      aria-label="Zoom in schematic"
                      onClick={() => setSchematicZoom((z) => Math.min(2.5, z + 0.25))}
                      className="rounded border border-[var(--border-subtle)] p-1 cursor-pointer"
                    >
                      <ZoomIn className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {activeSchematic?.previewUrl ? (
                  <div className="max-h-44 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeSchematic.previewUrl}
                      alt={activeSchematic.filename}
                      style={{ transform: `scale(${schematicZoom})`, transformOrigin: "top left" }}
                      className="max-h-36 rounded object-contain transition-transform"
                    />
                  </div>
                ) : activeSchematic?.pages && activeSchematic.pages.length > 0 ? (
                  <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3">
                    <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
                      <span>{activeSchematic.extractionNote}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={activePdfPageIdx <= 0}
                          onClick={() => setActivePdfPageIdx((p) => Math.max(0, p - 1))}
                          className="rounded border border-[var(--border-subtle)] px-2 py-0.5 disabled:opacity-40 cursor-pointer"
                        >
                          ← Prev
                        </button>
                        <span>
                          Page {activePdfPageIdx + 1} / {activeSchematic.pages.length}
                        </span>
                        <button
                          type="button"
                          disabled={activePdfPageIdx >= activeSchematic.pages.length - 1}
                          onClick={() =>
                            setActivePdfPageIdx((p) =>
                              Math.min((activeSchematic.pages?.length ?? 1) - 1, p + 1),
                            )
                          }
                          className="rounded border border-[var(--border-subtle)] px-2 py-0.5 disabled:opacity-40 cursor-pointer"
                        >
                          Next →
                        </button>
                      </div>
                    </div>
                    <pre className="max-h-36 overflow-auto font-mono text-[10px] leading-relaxed text-[var(--text-secondary)]">
                      <code>{activeSchematic.pages[activePdfPageIdx] || "(Empty PDF page)"}</code>
                    </pre>
                  </div>
                ) : activeSchematic?.extractionNote ? (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3 font-mono text-[11px] text-[var(--text-secondary)]">
                    {activeSchematic.extractionNote}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Editable Connection Table */}
            {connections.length > 0 ? (
              <div className="mt-3 max-h-44 overflow-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[var(--bg-elevated)] font-mono text-[10px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="px-2 py-1.5">Component</th>
                      <th className="px-2 py-1.5">Signal</th>
                      <th className="px-2 py-1.5">MCU Pin</th>
                      <th className="px-2 py-1.5">Conf.</th>
                      <th className="px-2 py-1.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                    {connections.map((row) => (
                      <tr key={row.id}>
                        <td className="p-1.5">
                          <input
                            aria-label="Component"
                            value={row.component}
                            onChange={(e) =>
                              setConnections((prev) =>
                                prev.map((r) =>
                                  r.id === row.id ? { ...r, component: e.target.value } : r,
                                ),
                              )
                            }
                            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-code)] px-1.5 py-1 text-[11px]"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            aria-label="Signal"
                            value={row.pin}
                            onChange={(e) =>
                              setConnections((prev) =>
                                prev.map((r) =>
                                  r.id === row.id ? { ...r, pin: e.target.value } : r,
                                ),
                              )
                            }
                            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-code)] px-1.5 py-1 text-[11px]"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            aria-label="MCU Pin"
                            value={row.mcuGpioOrPin}
                            onChange={(e) =>
                              setConnections((prev) =>
                                prev.map((r) =>
                                  r.id === row.id ? { ...r, mcuGpioOrPin: e.target.value } : r,
                                ),
                              )
                            }
                            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-code)] px-1.5 py-1 text-[11px] text-[var(--accent-lavender)]"
                          />
                        </td>
                        <td className="p-1.5">
                          <select
                            aria-label="Confidence"
                            value={row.confidence}
                            onChange={(e) =>
                              setConnections((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? {
                                        ...r,
                                        confidence: e.target.value as SchematicConnectionRow["confidence"],
                                      }
                                    : r,
                                ),
                              )
                            }
                            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-code)] px-1 py-1 text-[10px]"
                          >
                            <option value="high">Verified</option>
                            <option value="medium">Probable</option>
                            <option value="ambiguous">Uncertain</option>
                          </select>
                        </td>
                        <td className="p-1.5 text-right">
                          <button
                            type="button"
                            aria-label="Remove connection"
                            onClick={() =>
                              setConnections((prev) => prev.filter((r) => r.id !== row.id))
                            }
                            className="text-[var(--text-muted)] hover:text-[var(--accent-rose)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        </section>

        {/* CARD 3: 3. Error Screenshot */}
        <section className="surface-panel flex flex-col justify-between rounded-2xl p-5 sm:p-6">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-[var(--accent-lavender)]">
                  <ImageIcon className="h-4 w-4" />
                  <span>INPUT 03</span>
                </div>
                <h3 className="mt-1 font-display text-lg font-semibold text-[var(--text-primary)]">
                  3. Error Screenshot
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Upload IDE, compiler, or serial monitor screenshots (PNG, JPG, JPEG).
                </p>
              </div>
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                {screenshots.length} image(s)
              </span>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => onDropFiles(e, (f) => void handleScreenshotFiles(f))}
              className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/60 p-4 text-center"
            >
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--hero-btn-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--hero-btn-text)]">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingSlot === "screenshot" ? "Inspecting..." : "Browse Screenshots"}</span>
                <input
                  type="file"
                  multiple
                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                  onChange={(e) => void handleScreenshotFiles(e.target.files)}
                  className="sr-only"
                />
              </label>
              <p className="mt-2 font-mono text-[10px] text-[var(--text-muted)]">
                Arduino IDE, PlatformIO, VS Code, STM32CubeIDE, MPLAB X, Keil, IAR, ESP-IDF
              </p>
            </div>

            {screenshots.length > 0 ? (
              <div className="mt-3 space-y-3">
                {screenshots.map((shot, i) => (
                  <div
                    key={shot.filename + i}
                    className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="truncate font-mono text-[11px] font-semibold">
                        {shot.filename}
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          aria-label="IDE source"
                          value={shot.ideOrTool}
                          onChange={(e) =>
                            setScreenshots((prev) =>
                              prev.map((s, idx) =>
                                idx === i ? { ...s, ideOrTool: e.target.value } : s,
                              ),
                            )
                          }
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-code)] px-2 py-0.5 font-mono text-[10px]"
                        >
                          {IDE_SOURCES.map((ide) => (
                            <option key={ide} value={ide}>
                              {ide}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          aria-label={`Remove ${shot.filename}`}
                          onClick={() =>
                            setScreenshots((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="text-[var(--text-muted)] hover:text-[var(--accent-rose)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {shot.previewDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={shot.previewDataUrl}
                        alt={shot.filename}
                        className="max-h-32 rounded-lg border border-[var(--border-subtle)] object-contain"
                      />
                    ) : null}

                    <div>
                      <div className="font-mono text-[10px] text-[var(--text-muted)]">
                        Extracted Screenshot Text (OCR / Manual Annotation)
                      </div>
                      <textarea
                        rows={2}
                        value={shot.extractedText}
                        onChange={(e) =>
                          setScreenshots((prev) =>
                            prev.map((s, idx) =>
                              idx === i ? { ...s, extractedText: e.target.value } : s,
                            ),
                          )
                        }
                        placeholder="Extracted text appears automatically when GEMINI_API_KEY is configured, or paste/correct visible error text here..."
                        className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-2 font-mono text-[11px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        {/* CARD 4: 4. Error Logs */}
        <section className="surface-panel flex flex-col justify-between rounded-2xl p-5 sm:p-6">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-[var(--accent-rose)]">
                  <Terminal className="h-4 w-4" />
                  <span>INPUT 04</span>
                </div>
                <h3 className="mt-1 font-display text-lg font-semibold text-[var(--text-primary)]">
                  4. Error Logs
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Paste compiler errors, UART/I2C/SPI/CAN logs, panics, or stack traces.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => void handlePasteClipboardIntoLogs()}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--hero-btn-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--hero-btn-text)] cursor-pointer"
                >
                  <ClipboardPaste className="h-3 w-3" />
                  <span>Paste Logs</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setErrorLogs((prev) => [
                      ...prev,
                      {
                        id: `log-${Date.now()}`,
                        sourceLabel: "Additional Log Section",
                        timestamp: "",
                        content: "",
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-[10px] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Section</span>
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {errorLogs.map((log, i) => (
                <div
                  key={log.id}
                  className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      aria-label="Log section label"
                      value={log.sourceLabel}
                      onChange={(e) =>
                        setErrorLogs((prev) =>
                          prev.map((l, idx) =>
                            idx === i ? { ...l, sourceLabel: e.target.value } : l,
                          ),
                        )
                      }
                      className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] px-2.5 py-1 font-mono text-[11px]"
                    />
                    <input
                      aria-label="Log timestamp"
                      value={log.timestamp ?? ""}
                      onChange={(e) =>
                        setErrorLogs((prev) =>
                          prev.map((l, idx) =>
                            idx === i ? { ...l, timestamp: e.target.value } : l,
                          ),
                        )
                      }
                      placeholder="Timestamp (optional)"
                      className="w-32 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] px-2.5 py-1 font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (errorLogs.length === 1) {
                          setErrorLogs((prev) =>
                            prev.map((l, idx) => (idx === i ? { ...l, content: "" } : l)),
                          );
                        } else {
                          setErrorLogs((prev) => prev.filter((_, idx) => idx !== i));
                        }
                      }}
                      className="font-mono text-[11px] text-[var(--accent-rose)] cursor-pointer"
                    >
                      {errorLogs.length === 1 ? "Clear" : "Remove"}
                    </button>
                  </div>
                  <textarea
                    aria-label="Error log content"
                    rows={5}
                    value={log.content}
                    onChange={(e) =>
                      setErrorLogs((prev) =>
                        prev.map((l, idx) => (idx === i ? { ...l, content: e.target.value } : l)),
                      )
                    }
                    placeholder="Paste compiler errors, serial monitor output, ESP_ERR_TIMEOUT, SPI framing errors, or stack traces..."
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Full-Width Prominent Start Investigation Action Card */}
      <section className="surface-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Evidence Manifest &amp; Investigation Trigger
            </div>
            <div className="flex flex-wrap gap-2 font-mono text-[11px]">
              {[
                { label: "Firmware Code", active: hasFirmware },
                { label: "Circuit Schematic", active: hasSchematic },
                { label: "Error Screenshot", active: hasScreenshots },
                { label: "Error Logs", active: hasLogs },
              ].map((item) => (
                <span
                  key={item.label}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1",
                    item.active
                      ? "border-[var(--accent-emerald)]/45 bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]",
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      item.active ? "bg-[var(--accent-emerald)]" : "bg-[var(--text-muted)]",
                    )}
                  />
                  {item.label}: {item.active ? "Attached" : "Missing"}
                </span>
              ))}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Partial submissions are supported—missing inputs are flagged honestly with their
              impact on diagnostic certainty.
            </p>
          </div>

          <button
            type="button"
            disabled={!canStartInvestigation || running}
            onClick={() => void handleStartInvestigation()}
            className="inline-flex shrink-0 items-center justify-center gap-2.5 rounded-full bg-[var(--hero-btn-bg)] px-8 py-3.5 text-sm font-semibold text-[var(--hero-btn-text)] shadow-[0_0_28px_var(--hero-btn-shadow)] transition-transform hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Investigating ({PIPELINE_STAGES[activeStageIdx]})</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>Start Investigation</span>
              </>
            )}
          </button>
        </div>

        {/* Pipeline Stage Progress Bar */}
        {running || result ? (
          <div className="mt-5 grid gap-2 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3 lg:grid-cols-6">
            {PIPELINE_STAGES.map((stage, idx) => {
              const done = Boolean(result) || idx < activeStageIdx;
              const current = running && idx === activeStageIdx;
              return (
                <div
                  key={stage}
                  className={cn(
                    "rounded-xl border px-3 py-2 font-mono text-[10px]",
                    current
                      ? "border-[var(--accent-lavender)] bg-[var(--accent-lavender)]/15 text-[var(--accent-lavender)]"
                      : done
                        ? "border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald)]/10 text-[var(--accent-emerald)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]",
                  )}
                >
                  {stage}
                </div>
              );
            })}
          </div>
        ) : null}
      </section>

      {investigationError ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--accent-rose)]/50 bg-[var(--accent-rose)]/10 px-4 py-3 text-xs text-[var(--accent-rose)]"
        >
          {investigationError}
        </div>
      ) : null}

      {/* RESULTS DASHBOARD (Sections A–E) */}
      {result ? (
        <section className="surface-panel space-y-6 rounded-2xl p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-lavender)]">
                Diagnostic Investigation Results • {result.executionSource ?? result.mode}
              </div>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
                {result.problemSummary}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleExportReport("md")}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-1.5 font-mono text-xs cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Markdown</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportReport("json")}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-1.5 font-mono text-xs cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export JSON</span>
              </button>
            </div>
          </div>

          {/* Missing Evidence Banner */}
          {result.missingEvidenceAlerts.length > 0 ? (
            <div className="space-y-2">
              {result.missingEvidenceAlerts.map((m) => (
                <div
                  key={m.missingCategory}
                  className="flex items-start gap-3 rounded-xl border border-[var(--accent-amber)]/45 bg-[var(--accent-amber)]/10 p-4 text-xs"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-amber)]" />
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      Missing Evidence Detected: {m.missingCategory.toUpperCase()}
                    </div>
                    <p className="mt-0.5 text-[var(--text-secondary)]">{m.message}</p>
                    <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                      Limitation: {m.impactOnConclusion}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {/* Results Sub-Navigation Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-3">
            {[
              { id: "findings", label: `B. Findings (${result.findings.length})` },
              { id: "summary", label: "A. Summary" },
              { id: "comparison", label: "C. Evidence Comparison" },
              { id: "guided", label: "D. Guided Debugging" },
              { id: "report", label: "E. Diagnostic Report" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setResultTab(t.id as typeof resultTab)}
                className={cn(
                  "rounded-full px-4 py-1.5 font-mono text-xs transition-colors cursor-pointer",
                  resultTab === t.id
                    ? "bg-[var(--hero-btn-bg)] text-[var(--hero-btn-text)] font-semibold"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* A. Investigation Summary */}
          {resultTab === "summary" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="font-mono text-[10px] text-[var(--text-muted)]">SELECTED MCU</div>
                <div className="mt-1 font-display text-base font-semibold">
                  {result.hardware.exactModel}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {result.hardware.framework} • {result.adapterMaturity}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="font-mono text-[10px] text-[var(--text-muted)]">SUBMITTED INPUTS</div>
                <div className="mt-1 font-display text-base font-semibold">
                  {4 - result.missingEvidenceAlerts.length} / 4 Categories
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {result.extractedFirmware.pinAssignments.length} FW pins •{" "}
                  {result.extractedCircuit.length} PCB rows
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="font-mono text-[10px] text-[var(--text-muted)]">STATUS</div>
                <div className="mt-1 font-display text-base font-semibold">
                  {result.findings[0]?.status ?? "Completed"}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {result.errorClassification.join(", ")}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="font-mono text-[10px] text-[var(--text-muted)]">FINDINGS COUNT</div>
                <div className="mt-1 font-display text-2xl font-semibold">
                  {result.findings.length}
                </div>
              </div>
            </div>
          ) : null}

          {/* B. Findings */}
          {resultTab === "findings" ? (
            <div className="space-y-4">
              {result.findings.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 text-xs text-[var(--text-secondary)]">
                  No discrepancies were triggered from the supplied files. Review Missing Evidence
                  alerts or switch to Guided Debugging for physical bench checks.
                </div>
              ) : (
                result.findings.map((f) => (
                  <div
                    key={f.findingId}
                    className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[var(--accent-lavender)]">
                        {f.findingId} • Severity: {f.severity.toUpperCase()}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-3 py-0.5 font-mono text-[10px] font-semibold",
                          statusPillClass(f.status),
                        )}
                      >
                        {f.status}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      {f.title}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)]">{f.observation}</p>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">Reasoning:</strong> {f.reasoning}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3">
                        <div className="font-mono text-[10px] text-[var(--text-muted)]">
                          Supporting Evidence &amp; File/Schematic Refs
                        </div>
                        <ul className="mt-1.5 space-y-1 font-mono text-[11px]">
                          {f.exactSupportingEvidence.map((ev) => (
                            <li key={ev}>{ev}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-3">
                        <div className="font-mono text-[10px] text-[var(--text-muted)]">
                          Confidence Rationale &amp; Contradictions
                        </div>
                        <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                          {f.confidenceExplanation}
                        </p>
                        <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                          Other causes / contradictions: {f.contradictingEvidence}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : null}

          {/* C. Evidence Comparison */}
          {resultTab === "comparison" ? (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-elevated)] font-mono text-[10px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Firmware Configuration</th>
                    <th className="px-4 py-3">Physical Schematic Connection</th>
                    <th className="px-4 py-3">Observed Error / Log</th>
                    <th className="px-4 py-3">Applicable Documentation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono text-[11px]">
                  <tr>
                    <td className="px-4 py-3 align-top">
                      {result.extractedFirmware.pinAssignments.length > 0 ? (
                        <ul className="space-y-1">
                          {result.extractedFirmware.pinAssignments.map((p, i) => (
                            <li key={i}>
                              {p.signalRole}: {p.assignedPin} ({p.filePath}:{p.lineNumber})
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-[var(--text-muted)]">No pins extracted</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      {result.extractedCircuit.length > 0 ? (
                        <ul className="space-y-1">
                          {result.extractedCircuit.map((c) => (
                            <li key={c.id}>
                              {c.component}.{c.pin} → {c.mcuGpioOrPin} ({c.confidence})
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-[var(--accent-amber)]">Missing schematic</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      {result.extractedErrors.rawSnippets.length > 0 ? (
                        <ul className="space-y-1">
                          {result.extractedErrors.rawSnippets.map((s, i) => (
                            <li key={i} className="break-words">
                              [{s.source}] {s.text.slice(0, 140)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-[var(--text-muted)]">No logs provided</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      {result.documentationEvidence.map((d) => (
                        <div key={d.chunkId} className="mb-2">
                          <div className="text-[var(--accent-lavender)]">{d.sourceDocument}</div>
                          <div className="text-[var(--text-muted)]">{d.sectionRef}</div>
                        </div>
                      ))}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : null}

          {/* D. Guided Debugging */}
          {resultTab === "guided" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-display text-base font-semibold">
                  <ClipboardCheck className="h-4 w-4 text-[var(--accent-lavender)]" />
                  <span>Ordered Bench Debugging &amp; Verification Procedure</span>
                </h3>
                <button
                  type="button"
                  onClick={() => void handleStartInvestigation()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-1.5 font-mono text-xs cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Rerun Investigation</span>
                </button>
              </div>

              {guidedSteps.map((step) => (
                <div
                  key={step.stepNumber}
                  className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs"
                >
                  <label className="flex cursor-pointer items-center justify-between gap-2">
                    <span className="flex items-center gap-2.5 font-display text-sm font-semibold">
                      <input
                        type="checkbox"
                        checked={Boolean(step.completed)}
                        onChange={() =>
                          setGuidedSteps((prev) =>
                            prev.map((s) =>
                              s.stepNumber === step.stepNumber
                                ? { ...s, completed: !s.completed }
                                : s,
                            ),
                          )
                        }
                        className="h-4 w-4 accent-[var(--accent-lavender)]"
                      />
                      <span>
                        Step {step.stepNumber}: {step.title}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      {step.completed ? "Completed" : "Pending"}
                    </span>
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2 text-[11px] text-[var(--text-secondary)]">
                    <div>
                      <strong>1. What to inspect:</strong> {step.whatToInspect}
                    </div>
                    <div>
                      <strong>2. Why it matters:</strong> {step.whyItMatters}
                    </div>
                    <div>
                      <strong>3. How to test it:</strong> {step.nextAction}
                    </div>
                    <div>
                      <strong>4. Expected result:</strong> {step.expectedObservation}
                    </div>
                    <div className="sm:col-span-2">
                      <strong>5. What to do if it fails:</strong> {step.possibleFailureOutcome}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={step.engineerObservation ?? ""}
                    onChange={(e) =>
                      setGuidedSteps((prev) =>
                        prev.map((s) =>
                          s.stepNumber === step.stepNumber
                            ? { ...s, engineerObservation: e.target.value }
                            : s,
                        ),
                      )
                    }
                    placeholder="Record measured result (logic analyzer / oscilloscope / serial scan)..."
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] px-3 py-1.5 font-mono text-[11px]"
                  />
                </div>
              ))}

              <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4 text-xs">
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <ShieldAlert className="h-4 w-4 text-[var(--accent-lavender)]" />
                  <span>Physical Measurement Closure (Only mark resolved with evidence)</span>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={measuredNote}
                    onChange={(e) => setMeasuredNote(e.target.value)}
                    placeholder="e.g., Flashed GPIO21/22, logic analyzer confirmed 100kHz SCL + ACK on 0x76"
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={!measuredNote.trim()}
                    onClick={() => setResolvedWithProof(true)}
                    className="rounded-full bg-[var(--hero-btn-bg)] px-5 py-2 text-xs font-semibold text-[var(--hero-btn-text)] disabled:opacity-45 cursor-pointer"
                  >
                    Submit Measured Result
                  </button>
                </div>
                {resolvedWithProof ? (
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--accent-emerald)]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Verified resolved with measurement: &ldquo;{measuredNote}&rdquo;</span>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* E. Diagnostic Report */}
          {resultTab === "report" ? (
            <div className="space-y-4 text-xs">
              {result.recommendedPatch ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)] p-4">
                  <div className="font-mono text-[11px] text-[var(--accent-emerald)]">
                    Recommended Correction
                  </div>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    {result.recommendedPatch.summary}
                  </p>
                  <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-[var(--accent-emerald)]">
                    <code>{result.recommendedPatch.afterCode}</code>
                  </pre>
                </div>
              ) : null}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="font-mono text-[11px] uppercase text-[var(--text-muted)]">
                  Remaining Uncertainty
                </div>
                <ul className="mt-2 space-y-1 text-[var(--text-secondary)]">
                  {result.remainingUncertainty.map((u) => (
                    <li key={u}>• {u}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          {/* Expandable Advanced Technical Details (kept collapsed by default) */}
          <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs">
            <summary className="flex cursor-pointer items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-2">
                <Info className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
                Advanced Agent Trace &amp; Retrieved Documentation ({result.agentTrace.length} Agents)
              </span>
              <ChevronDown className="h-4 w-4" />
            </summary>
            <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3">
              {result.agentTrace.map((ev) => (
                <div
                  key={ev.agentId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] px-3 py-2 font-mono text-[11px]"
                >
                  <div>
                    <span className="text-[var(--accent-lavender)]">
                      0{ev.stage} {ev.agentId}
                    </span>
                    <span className="ml-2 text-[var(--text-secondary)]">{ev.summary}</span>
                  </div>
                  <span className="text-[var(--text-muted)]">{ev.confidenceQualifier}</span>
                </div>
              ))}
            </div>
          </details>
        </section>
      ) : null}
      </div>
    </ErrorBoundary>
  );
}
