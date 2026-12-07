"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Cable,
  CheckCircle2,
  Code2,
  Compass,
  Cpu,
  ExternalLink,
  Hand,
  HelpCircle,
  Layers,
  Minus,
  MousePointerClick,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Trash2,
  Box,
  XCircle,
} from "lucide-react";
import {
  BOARD_PROFILES,
  EXTERNAL_PERIPHERALS,
  getBoardProfile,
  type BoardComponentSpec,
  type BoardPinSpec,
} from "@/lib/hardware-lab/pin-metadata";
import {
  evaluateHardwareConnections,
  LEARNING_MODULES,
  type ElectricalStatus,
  type PinConnectionEdge,
} from "@/lib/hardware-lab/connection-engine";
import {
  ThreeBoardCanvas,
  type CameraPreset,
  type LabInteractionMode,
} from "@/components/hardware/three-board-canvas";
import { ProtocolLabPanel } from "@/components/hardware/protocol-lab-panel";

export const HARDWARE_LAB_HANDOFF_KEY = "periscope:hardware-lab-handoff";

const DEFAULT_ESP32_MISMATCH_FIRMWARE = `#include "driver/i2c.h"
// Firmware assigns I2C signals to GPIO18 & GPIO19,
// while the physical schematic wires BME280 to GPIO21 & GPIO22!
#define I2C_MASTER_SDA_IO GPIO_NUM_18
#define I2C_MASTER_SCL_IO GPIO_NUM_19

void init_sensor_i2c(void) {
    i2c_config_t conf = {
        .mode = I2C_MODE_MASTER,
        .sda_io_num = I2C_MASTER_SDA_IO,
        .scl_io_num = I2C_MASTER_SCL_IO,
        .sda_pullup_en = GPIO_PULLUP_ENABLE,
        .scl_pullup_en = GPIO_PULLUP_ENABLE,
        .master.clk_speed = 400000
    };
    i2c_param_config(I2C_NUM_0, &conf);
    i2c_driver_install(I2C_NUM_0, conf.mode, 0, 0, 0);
}`;

const INITIAL_ESP32_EDGES: PinConnectionEdge[] = [
  {
    id: "edge-sda",
    boardPinId: "esp32-io21",
    peripheralPinId: "ext-sda",
    netName: "I2C_SDA",
    signalCategory: "i2c",
    direction: "bidirectional",
    voltageDomain: "3.3V",
    evidenceSource: "Schematic Netlist",
    confidence: "high",
  },
  {
    id: "edge-scl",
    boardPinId: "esp32-io22",
    peripheralPinId: "ext-scl",
    netName: "I2C_SCL",
    signalCategory: "i2c",
    direction: "mcu_to_peripheral",
    voltageDomain: "3.3V",
    evidenceSource: "Schematic Netlist",
    confidence: "high",
  },
  {
    id: "edge-vcc",
    boardPinId: "esp32-3v3",
    peripheralPinId: "ext-vcc",
    netName: "VCC_3V3",
    signalCategory: "power",
    direction: "power",
    voltageDomain: "3.3V",
    evidenceSource: "Schematic Netlist",
    confidence: "high",
  },
  {
    id: "edge-gnd",
    boardPinId: "esp32-gnd-l",
    peripheralPinId: "ext-gnd",
    netName: "GND",
    signalCategory: "ground",
    direction: "ground",
    voltageDomain: "0V",
    evidenceSource: "Schematic Netlist",
    confidence: "high",
  },
];

function statusBadgeStyle(status: ElectricalStatus): string {
  switch (status) {
    case "PASS":
      return "border-[var(--accent-emerald)]/45 bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)]";
    case "WARNING":
      return "border-[var(--accent-amber)]/45 bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]";
    case "ERROR":
    case "CONFLICT":
      return "border-[var(--accent-rose)]/45 bg-[var(--accent-rose)]/15 text-[var(--accent-rose)]";
    case "UNVERIFIED":
      return "border-[var(--accent-lavender)]/45 bg-[var(--accent-lavender)]/15 text-[var(--accent-lavender)]";
    default:
      return "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]";
  }
}

function StatusIcon({ status }: { status: ElectricalStatus }) {
  switch (status) {
    case "PASS":
      return <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" />;
    case "WARNING":
      return <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--accent-amber)]" />;
    case "ERROR":
    case "CONFLICT":
      return <XCircle className="h-4 w-4 shrink-0 text-[var(--accent-rose)]" />;
    default:
      return <HelpCircle className="h-4 w-4 shrink-0 text-[var(--accent-lavender)]" />;
  }
}

export function HardwareLab3D() {
  const router = useRouter();

  const [boardId, setBoardId] = useState<string>("esp32-devkitc-v4");
  const board = useMemo(() => getBoardProfile(boardId), [boardId]);

  const [peripheralId, setPeripheralId] = useState<string>("i2c-bme280-sensor");
  const activePeripheral = useMemo(
    () => EXTERNAL_PERIPHERALS.find((p) => p.id === peripheralId) ?? EXTERNAL_PERIPHERALS[0]!,
    [peripheralId],
  );

  const [viewMode, setViewMode] = useState<"beginner" | "engineering">("engineering");
  const [leftTab, setLeftTab] = useState<"pins" | "components" | "learn">("pins");
  const [rightTab, setRightTab] = useState<
    "inspector" | "connections" | "correlation" | "protocol"
  >("correlation");

  const [pinQuery, setPinQuery] = useState<string>("");
  const [selectedPinId, setSelectedPinId] = useState<string | null>("esp32-io21");
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>("esp32-module");
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string>(LEARNING_MODULES[7]!.id);

  // 3D viewport controls state
  const [interactionMode, setInteractionMode] = useState<LabInteractionMode>("pin");
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("iso");
  const [cameraSeq, setCameraSeq] = useState<number>(0);
  const [exploded, setExploded] = useState<boolean>(false);
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [isolateSelected, setIsolateSelected] = useState<boolean>(false);
  const [zoomCommand, setZoomCommand] = useState<{ seq: number; factor: number } | null>(null);
  const [focusTarget, setFocusTarget] = useState<{
    type: "pin" | "component";
    id: string;
    seq: number;
  } | null>(null);

  // Wiring + Firmware Correlation state
  const [edges, setEdges] = useState<PinConnectionEdge[]>(INITIAL_ESP32_EDGES);
  const [pendingSourcePinId, setPendingSourcePinId] = useState<string | null>(null);
  const [manualPeriphPinId, setManualPeriphPinId] = useState<string>("ext-sda");
  const [hasExternalPullUps, setHasExternalPullUps] = useState<boolean>(true);
  const [firmwareCode, setFirmwareCode] = useState<string>(DEFAULT_ESP32_MISMATCH_FIRMWARE);

  const analysis = useMemo(
    () =>
      evaluateHardwareConnections({
        board,
        edges,
        firmwareCode,
        firmwareFilename: board.mcuFamily === "rp2040" ? "main.c" : "sensor_init.c",
        hasExternalI2cPullUps: hasExternalPullUps,
      }),
    [board, edges, firmwareCode, hasExternalPullUps],
  );

  const selectedPin: BoardPinSpec | null = useMemo(
    () => board.pins.find((p) => p.id === selectedPinId) ?? null,
    [board.pins, selectedPinId],
  );
  const selectedComponent: BoardComponentSpec | null = useMemo(
    () => board.components.find((c) => c.id === selectedComponentId) ?? null,
    [board.components, selectedComponentId],
  );

  const filteredPins = useMemo(() => {
    const q = pinQuery.trim().toLowerCase();
    if (!q) return board.pins;
    return board.pins.filter(
      (p) =>
        p.gpioId.toLowerCase().includes(q) ||
        p.silkscreen.toLowerCase().includes(q) ||
        p.peripheralFunctions.some((fn) => fn.toLowerCase().includes(q)),
    );
  }, [board.pins, pinQuery]);

  const handleSelectBoard = (nextBoardId: string) => {
    const nextBoard = getBoardProfile(nextBoardId);
    setBoardId(nextBoardId);
    setSelectedPinId(nextBoard.pins[0]?.id ?? null);
    setSelectedComponentId(nextBoard.components[0]?.id ?? null);
    setSelectedWireId(null);
    setPendingSourcePinId(null);

    if (nextBoardId === "esp32-devkitc-v4") {
      setPeripheralId("i2c-bme280-sensor");
      setEdges(INITIAL_ESP32_EDGES);
      setFirmwareCode(DEFAULT_ESP32_MISMATCH_FIRMWARE);
    } else if (nextBoardId === "stm32f4-disc1") {
      setPeripheralId("i2c-bme280-sensor");
      setEdges([
        {
          id: "stm-sda",
          boardPinId: "stm32-pb7",
          peripheralPinId: "ext-sda",
          netName: "I2C1_SDA",
          signalCategory: "i2c",
          direction: "bidirectional",
          voltageDomain: "3.3V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
        {
          id: "stm-scl",
          boardPinId: "stm32-pb6",
          peripheralPinId: "ext-scl",
          netName: "I2C1_SCL",
          signalCategory: "i2c",
          direction: "mcu_to_peripheral",
          voltageDomain: "3.3V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
        {
          id: "stm-vcc",
          boardPinId: "stm32-3v3",
          peripheralPinId: "ext-vcc",
          netName: "VCC_3V3",
          signalCategory: "power",
          direction: "power",
          voltageDomain: "3.3V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
        {
          id: "stm-gnd",
          boardPinId: "stm32-gnd",
          peripheralPinId: "ext-gnd",
          netName: "GND",
          signalCategory: "ground",
          direction: "ground",
          voltageDomain: "0V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
      ]);
      setFirmwareCode(`// STM32F4 I2C1 Alternate Function Initialization (AF4)\nGPIO_InitStruct.Pin = GPIO_PIN_6 | GPIO_PIN_7;\nGPIO_InitStruct.Alternate = GPIO_AF4_I2C1;\n__HAL_RCC_I2C1_CLK_ENABLE();`);
    } else if (nextBoardId === "rpi-pico-rp2040") {
      setPeripheralId("i2c-bme280-sensor");
      setEdges([
        {
          id: "rp-sda",
          boardPinId: "rp-gp4",
          peripheralPinId: "ext-sda",
          netName: "I2C0_SDA",
          signalCategory: "i2c",
          direction: "bidirectional",
          voltageDomain: "3.3V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
        {
          id: "rp-scl",
          boardPinId: "rp-gp5",
          peripheralPinId: "ext-scl",
          netName: "I2C0_SCL",
          signalCategory: "i2c",
          direction: "mcu_to_peripheral",
          voltageDomain: "3.3V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
        {
          id: "rp-vcc",
          boardPinId: "rp-3v3",
          peripheralPinId: "ext-vcc",
          netName: "VCC_3V3",
          signalCategory: "power",
          direction: "power",
          voltageDomain: "3.3V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
        {
          id: "rp-gnd",
          boardPinId: "rp-gnd",
          peripheralPinId: "ext-gnd",
          netName: "GND",
          signalCategory: "ground",
          direction: "ground",
          voltageDomain: "0V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
      ]);
      setFirmwareCode(`// Pico SDK I2C0 on GP4/GP5\ni2c_init(i2c0, 400 * 1000);\ngpio_set_function(4, GPIO_FUNC_I2C);\ngpio_set_function(5, GPIO_FUNC_I2C);`);
    } else {
      setPeripheralId("i2c-bme280-sensor");
      setEdges([
        {
          id: "uno-5v-err",
          boardPinId: "avr-5v",
          peripheralPinId: "ext-vcc",
          netName: "VBUS_5V_TO_3V3_SENSOR",
          signalCategory: "power",
          direction: "power",
          voltageDomain: "5V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
        {
          id: "uno-sda",
          boardPinId: "avr-a4",
          peripheralPinId: "ext-sda",
          netName: "TWI_SDA",
          signalCategory: "i2c",
          direction: "bidirectional",
          voltageDomain: "5V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
        {
          id: "uno-scl",
          boardPinId: "avr-a5",
          peripheralPinId: "ext-scl",
          netName: "TWI_SCL",
          signalCategory: "i2c",
          direction: "mcu_to_peripheral",
          voltageDomain: "5V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
        {
          id: "uno-gnd",
          boardPinId: "avr-gnd",
          peripheralPinId: "ext-gnd",
          netName: "GND",
          signalCategory: "ground",
          direction: "ground",
          voltageDomain: "0V",
          evidenceSource: "3D Interactive Wiring",
          confidence: "high",
        },
      ]);
      setFirmwareCode(`// Arduino Uno Wire library (fixed PC4=A4 / PC5=A5)\nWire.begin();`);
    }
  };

  const handleSelectPeripheral = (nextPeripId: string) => {
    setPeripheralId(nextPeripId);
    const preset = EXTERNAL_PERIPHERALS.find((p) => p.id === nextPeripId);
    if (preset?.pins[0]) {
      setManualPeriphPinId(preset.pins[0].id);
    }
    setPendingSourcePinId(null);
  };

  const addConnectionEdge = (boardPinId: string, periphPinId: string) => {
    const bPin = board.pins.find((p) => p.id === boardPinId);
    const pPin = activePeripheral.pins.find((p) => p.id === periphPinId);
    if (!bPin || !pPin) return;

    setEdges((prev) => {
      const nextEdge: PinConnectionEdge = {
        id: `edge-${bPin.id}-${pPin.id}-${prev.length + 1}`,
        boardPinId: bPin.id,
        peripheralPinId: pPin.id,
        netName: `${pPin.pinLabel}_${bPin.gpioId}`,
        signalCategory: pPin.signalCategory,
        direction:
          pPin.signalCategory === "power"
            ? "power"
            : pPin.signalCategory === "ground"
              ? "ground"
              : pPin.direction === "bidirectional"
                ? "bidirectional"
                : "mcu_to_peripheral",
        voltageDomain: bPin.voltageDomain,
        evidenceSource: "3D Interactive Wiring",
        confidence: "high",
      };
      return [
        ...prev.filter((e) => !(e.boardPinId === bPin.id && e.peripheralPinId === pPin.id)),
        nextEdge,
      ];
    });
    setPendingSourcePinId(null);
    setRightTab("connections");
  };

  const handleCanvasSelectPin = (pinId: string) => {
    setSelectedPinId(pinId);
    if (interactionMode === "connection") {
      setPendingSourcePinId(pinId);
      setRightTab("connections");
    } else {
      setRightTab("inspector");
    }
  };

  const handleCanvasSelectPeripheralPin = (periphPinId: string) => {
    setManualPeriphPinId(periphPinId);
    if (pendingSourcePinId) {
      addConnectionEdge(pendingSourcePinId, periphPinId);
    } else if (selectedPinId && interactionMode === "connection") {
      addConnectionEdge(selectedPinId, periphPinId);
    }
  };

  const handleCanvasSelectComponent = (compId: string) => {
    setSelectedComponentId(compId);
    setRightTab("inspector");
  };

  const handleSelectLesson = (lessonId: string) => {
    const lesson = LEARNING_MODULES.find((l) => l.id === lessonId);
    if (!lesson) return;
    setActiveLessonId(lesson.id);
    setInteractionMode("learning");
    if (lesson.targetPinId) {
      const pinId = lesson.targetPinId;
      setSelectedPinId(pinId);
      setFocusTarget((prev) => ({ type: "pin", id: pinId, seq: (prev?.seq ?? 0) + 1 }));
    } else if (lesson.targetComponentId) {
      const compId = lesson.targetComponentId;
      setSelectedComponentId(compId);
      setFocusTarget((prev) => ({ type: "component", id: compId, seq: (prev?.seq ?? 0) + 1 }));
    }
  };

  const handleOpenInWorkspace = () => {
    if (typeof window !== "undefined") {
      const mappedConnections = edges.map((edge) => {
        const bPin = board.pins.find((p) => p.id === edge.boardPinId);
        const pPin =
          EXTERNAL_PERIPHERALS.flatMap((p) => p.pins).find(
            (p) => p.id === edge.peripheralPinId,
          ) ?? null;
        return {
          id: edge.id,
          component: pPin?.componentName ?? activePeripheral.name,
          pin: pPin?.pinLabel ?? edge.netName,
          mcuGpioOrPin: bPin?.gpioId ?? edge.boardPinId,
          evidence: `3D Hardware Lab (${edge.evidenceSource})`,
          confidence: edge.confidence === "ambiguous" ? "uncertain" : "high",
          userVerified: true,
        };
      });

      window.sessionStorage.setItem(
        HARDWARE_LAB_HANDOFF_KEY,
        JSON.stringify({
          mcuFamily: board.mcuFamily,
          exactModel: board.exactMcu,
          boardModel: board.name,
          firmwareFilename: "hardware_lab_session.c",
          firmwareCode,
          connections: mappedConnections,
          symptomSummary:
            analysis.errorOrConflictCount > 0
              ? `3D Lab flagged ${analysis.errorOrConflictCount} cross-layer conflict(s) on ${board.name}.`
              : `Hardware wiring inspection exported from ${board.name} 3D Lab.`,
        }),
      );
    }
    router.push("/app?from=hardware-lab");
  };

  return (
    <section
      aria-label="PeriScope AI 3D Hardware Intelligence Lab"
      className="space-y-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6"
    >
      {/* Top Scenario & Mode Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-emerald)]/40 bg-[var(--accent-emerald)]/15 px-3 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--accent-emerald)]">
              <Cpu className="h-3 w-3" /> Interactive 3D Hardware Intelligence Lab
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${statusBadgeStyle(
                analysis.overallStatus,
              )}`}
            >
              <StatusIcon status={analysis.overallStatus} />
              Rule Engine: {analysis.overallStatus}
            </span>
          </div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {board.name} — Pin-to-Pin Correlation & Electrical Rule Lab
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Beginner vs Engineering View Toggle */}
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-graphite)] p-1">
            <button
              type="button"
              onClick={() => setViewMode("beginner")}
              className={`rounded-lg px-3 py-1 font-mono text-[11px] transition ${
                viewMode === "beginner"
                  ? "bg-[var(--hero-btn-bg)] font-semibold text-[var(--hero-btn-text)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Beginner
            </button>
            <button
              type="button"
              onClick={() => setViewMode("engineering")}
              className={`rounded-lg px-3 py-1 font-mono text-[11px] transition ${
                viewMode === "engineering"
                  ? "bg-[var(--hero-btn-bg)] font-semibold text-[var(--hero-btn-text)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Engineering
            </button>
          </div>

          <button
            type="button"
            onClick={handleOpenInWorkspace}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--hero-btn-bg)] px-4 py-2 font-mono text-xs font-semibold text-[var(--hero-btn-text)] shadow-sm transition hover:opacity-90"
          >
            Open in Diagnostic Workspace <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Verification Scenario Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-graphite)] px-4 py-2.5 text-xs">
        <span className="font-mono text-[11px] text-[var(--text-secondary)]">
          Quick Hardware Test Scenarios:
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              handleSelectBoard("esp32-devkitc-v4");
              setRightTab("correlation");
            }}
            className="rounded-lg border border-[var(--accent-rose)]/45 bg-[var(--accent-rose)]/15 px-3 py-1 font-mono text-[11px] text-[var(--accent-rose)] transition hover:bg-[var(--accent-rose)]/25"
          >
            Demo: GPIO21/22 Physical vs GPIO18/19 Firmware Conflict
          </button>
          <button
            type="button"
            onClick={() => {
              handleSelectBoard("esp32-devkitc-v4");
              setFirmwareCode(`#include "driver/i2c.h"\n#define I2C_MASTER_SDA_IO GPIO_NUM_21\n#define I2C_MASTER_SCL_IO GPIO_NUM_22\ni2c_config_t conf = { .sda_io_num = I2C_MASTER_SDA_IO, .scl_io_num = I2C_MASTER_SCL_IO, .master.clk_speed = 400000 };`);
              setHasExternalPullUps(true);
              setRightTab("correlation");
            }}
            className="rounded-lg border border-[var(--accent-emerald)]/45 bg-[var(--accent-emerald)]/15 px-3 py-1 font-mono text-[11px] text-[var(--accent-emerald)] transition hover:bg-[var(--accent-emerald)]/25"
          >
            Demo: Aligned GPIO21/22 PASS
          </button>
          <button
            type="button"
            onClick={() => setEdges([])}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Clear Wires
          </button>
        </div>
      </div>

      {/* 3-Column Hardware Lab Grid */}
      <div className="grid gap-5 xl:grid-cols-[270px_minmax(0,1fr)_345px]">
        {/* LEFT PANEL: Board, Peripheral, Pin Explorer & 15 Learning Modules */}
        <aside className="flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-graphite)] p-4">
          <div className="space-y-2.5">
            <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              1. Target Development Board
            </label>
            <select
              aria-label="Target development board"
              value={boardId}
              onChange={(e) => handleSelectBoard(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-lavender)]"
            >
              {BOARD_PROFILES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.manufacturer.split(" ")[0]} — {b.name}
                </option>
              ))}
            </select>

            <label className="mt-2 block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              2. Virtual External Peripheral
            </label>
            <select
              aria-label="External peripheral module"
              value={peripheralId}
              onChange={(e) => handleSelectPeripheral(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-lavender)]"
            >
              {EXTERNAL_PERIPHERALS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            {activePeripheral.protocol === "I2C" && (
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={hasExternalPullUps}
                  onChange={(e) => setHasExternalPullUps(e.target.checked)}
                  className="accent-[var(--accent-emerald)]"
                />
                External 4.7kΩ I2C pull-up resistors installed
              </label>
            )}
          </div>

          {/* Left Navigation Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setLeftTab("pins")}
              className={`rounded-lg py-1.5 font-mono text-[11px] transition ${
                leftTab === "pins"
                  ? "bg-[var(--bg-graphite)] font-semibold text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              Pins ({board.pins.length})
            </button>
            <button
              type="button"
              onClick={() => setLeftTab("components")}
              className={`rounded-lg py-1.5 font-mono text-[11px] transition ${
                leftTab === "components"
                  ? "bg-[var(--bg-graphite)] font-semibold text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              Parts ({board.components.length})
            </button>
            <button
              type="button"
              onClick={() => setLeftTab("learn")}
              className={`rounded-lg py-1.5 font-mono text-[11px] transition ${
                leftTab === "learn"
                  ? "bg-[var(--bg-graphite)] font-semibold text-[var(--text-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              Learn (15)
            </button>
          </div>

          {/* Left Tab Content */}
          <div className="flex-1 overflow-y-auto pr-1" style={{ maxHeight: "420px" }}>
            {leftTab === "pins" && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={pinQuery}
                    onChange={(e) => setPinQuery(e.target.value)}
                    placeholder="Filter GPIO21, I2C, UART..."
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pr-2.5 pl-8 font-mono text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-lavender)]"
                  />
                </div>
                <div className="space-y-1">
                  {filteredPins.map((pin) => {
                    const isSel = selectedPinId === pin.id;
                    const isFw = analysis.firmwareConflictBoardPinIds.includes(pin.id);
                    const isPhys = analysis.physicalConflictBoardPinIds.includes(pin.id);
                    return (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={() => {
                          setSelectedPinId(pin.id);
                          setFocusTarget((prev) => ({
                            type: "pin",
                            id: pin.id,
                            seq: (prev?.seq ?? 0) + 1,
                          }));
                          setRightTab(interactionMode === "connection" ? "connections" : "inspector");
                        }}
                        className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                          isSel
                            ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/15"
                            : isFw
                              ? "border-[var(--accent-rose)]/60 bg-[var(--accent-rose)]/10"
                              : isPhys
                                ? "border-amber-400/60 bg-amber-500/10"
                                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-white/25"
                        }`}
                      >
                        <div>
                          <div className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                            {pin.gpioId}{" "}
                            <span className="text-[10px] font-normal text-[var(--text-muted)]">
                              ({pin.silkscreen})
                            </span>
                          </div>
                          <div className="truncate text-[10px] text-[var(--text-secondary)]">
                            {pin.peripheralFunctions[0] ?? pin.pinType}
                          </div>
                        </div>
                        <span className="font-mono text-[9px] uppercase text-[var(--text-muted)]">
                          {pin.headerSide === "left" ? `L${pin.headerIndex}` : `R${pin.headerIndex}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {leftTab === "components" && (
              <div className="space-y-1.5">
                {board.components.map((comp) => (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => {
                      setSelectedComponentId(comp.id);
                      setFocusTarget((prev) => ({
                        type: "component",
                        id: comp.id,
                        seq: (prev?.seq ?? 0) + 1,
                      }));
                      setRightTab("inspector");
                    }}
                    className={`w-full rounded-lg border p-2.5 text-left transition ${
                      selectedComponentId === comp.id
                        ? "border-[var(--accent-lavender)] bg-[var(--accent-lavender)]/15"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                        {comp.name}
                      </span>
                      {comp.isConceptual && (
                        <span className="rounded border border-white/15 px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
                          Conceptual
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[10px] text-[var(--text-secondary)]">
                      {viewMode === "beginner" ? comp.roleBeginner : comp.roleEngineering}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {leftTab === "learn" && (
              <div className="space-y-1.5">
                {LEARNING_MODULES.map((lesson) => {
                  const active = activeLessonId === lesson.id;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => handleSelectLesson(lesson.id)}
                      className={`w-full rounded-lg border p-2.5 text-left transition ${
                        active
                          ? "border-[var(--accent-emerald)] bg-[var(--accent-emerald)]/12"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                        <BookOpen className="h-3 w-3 text-[var(--accent-emerald)]" />
                        {lesson.number}. {lesson.title}
                      </div>
                      {active && (
                        <div className="mt-2 space-y-2 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-secondary)]">
                          <p>{lesson.beginnerSummary}</p>
                          <pre className="overflow-x-auto rounded bg-black/50 p-2 font-mono text-[10px] text-[var(--accent-amber)]">
                            {lesson.codeSnippet}
                          </pre>
                          <div className="text-[10px] text-[var(--accent-emerald)]">
                            Expected: {lesson.expectedResult} ({lesson.reference})
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER COLUMN: Three.js Interactive Canvas + Docked Toolbar */}
        <div className="flex flex-col gap-3">
          <ThreeBoardCanvas
            board={board}
            activePeripheral={activePeripheral}
            edges={edges}
            selectedPinId={selectedPinId}
            pendingSourcePinId={pendingSourcePinId}
            selectedComponentId={selectedComponentId}
            selectedWireId={selectedWireId}
            firmwareConflictPinIds={analysis.firmwareConflictBoardPinIds}
            physicalConflictPinIds={analysis.physicalConflictBoardPinIds}
            matchedPinIds={analysis.matchedBoardPinIds}
            cameraPreset={cameraPreset}
            cameraSeq={cameraSeq}
            interactionMode={interactionMode}
            exploded={exploded}
            wireframe={wireframe}
            isolateSelected={isolateSelected}
            zoomCommand={zoomCommand}
            focusTarget={focusTarget}
            onSelectPin={(id) => {
              setSelectedWireId(null);
              handleCanvasSelectPin(id);
            }}
            onHoverPin={() => {}}
            onSelectComponent={(id) => {
              setSelectedWireId(null);
              handleCanvasSelectComponent(id);
            }}
            onSelectPeripheralPin={handleCanvasSelectPeripheralPin}
            onSelectWire={(wireId) => {
              setSelectedWireId(wireId);
              setRightTab("connections");
            }}
          />

          {/* Bottom Docked 3D Lab Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-graphite)] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "rotate", label: "Rotate", Icon: RotateCw },
                  { id: "pan", label: "Pan", Icon: Hand },
                  { id: "pin", label: "Pin Inspect", Icon: MousePointerClick },
                  { id: "connection", label: "Wire Mode", Icon: Cable },
                  { id: "analysis", label: "Analysis", Icon: Activity },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setInteractionMode(id);
                    if (id === "connection") setRightTab("connections");
                    if (id === "analysis") setRightTab("correlation");
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[10px] transition ${
                    interactionMode === id
                      ? "border-[var(--accent-lavender)] bg-[var(--accent-lavender)]/20 text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-3 w-3" /> {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["front", "back", "top", "reset"] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setCameraPreset(preset);
                    setCameraSeq((s) => s + 1);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[10px] capitalize text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {preset === "reset" ? (
                    <RotateCcw className="h-3 w-3" />
                  ) : (
                    <Compass className="h-3 w-3" />
                  )}
                  {preset}
                </button>
              ))}
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() =>
                  setZoomCommand((prev) => ({ seq: (prev?.seq ?? 0) + 1, factor: 0.78 }))
                }
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() =>
                  setZoomCommand((prev) => ({ seq: (prev?.seq ?? 0) + 1, factor: 1.25 }))
                }
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExploded((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[10px] transition ${
                  exploded
                    ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/20 text-[var(--accent-amber)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                <Layers className="h-3 w-3" /> Explode
              </button>
              <button
                type="button"
                onClick={() => setWireframe((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[10px] transition ${
                  wireframe
                    ? "border-[var(--accent-lavender)] bg-[var(--accent-lavender)]/20 text-[var(--accent-lavender)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                <Box className="h-3 w-3" /> Mesh
              </button>
              <button
                type="button"
                onClick={() => setIsolateSelected((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[10px] transition ${
                  isolateSelected
                    ? "border-[var(--accent-emerald)] bg-[var(--accent-emerald)]/20 text-[var(--accent-emerald)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                <Cpu className="h-3 w-3" /> Isolate
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: Inspector, Connection Rules, Firmware Correlation, Protocol Lab */}
        <aside className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-graphite)] p-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 sm:grid-cols-4 xl:grid-cols-2">
            {(
              [
                { id: "correlation", label: "FW ↔ 3D", Icon: Code2 },
                { id: "connections", label: "Rules & Wires", Icon: Cable },
                { id: "inspector", label: "Pin / Part", Icon: Cpu },
                { id: "protocol", label: "Protocol Lab", Icon: Activity },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setRightTab(id)}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 font-mono text-[10px] transition ${
                  rightTab === id
                    ? "bg-[var(--bg-graphite)] font-semibold text-[var(--text-primary)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3 w-3" /> {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto pr-1" style={{ maxHeight: "485px" }}>
            {rightTab === "inspector" && (
              <div className="space-y-4">
                {selectedPin ? (
                  <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-lavender)]">
                          Selected Board Pin
                        </span>
                        <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                          {selectedPin.gpioId} ({selectedPin.silkscreen})
                        </h3>
                      </div>
                      <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-graphite)] px-2 py-0.5 font-mono text-[10px] text-[var(--accent-amber)]">
                        {selectedPin.voltageDomain}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="rounded-lg bg-[var(--bg-graphite)] p-2">
                        <div className="font-mono text-[9px] text-[var(--text-muted)]">
                          MCU PACKAGE PIN
                        </div>
                        <div className="mt-0.5 font-mono text-[var(--text-primary)]">
                          {selectedPin.mcuPackagePin}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[var(--bg-graphite)] p-2">
                        <div className="font-mono text-[9px] text-[var(--text-muted)]">
                          BOARD HEADER SLOT
                        </div>
                        <div className="mt-0.5 font-mono capitalize text-[var(--text-primary)]">
                          {selectedPin.headerSide} #{selectedPin.headerIndex}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[var(--bg-graphite)] p-2">
                        <div className="font-mono text-[9px] text-[var(--text-muted)]">
                          DIRECTION
                        </div>
                        <div className="mt-0.5 font-mono text-[var(--text-primary)]">
                          {selectedPin.directionCapability.replace("_", " ")}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[var(--bg-graphite)] p-2">
                        <div className="font-mono text-[9px] text-[var(--text-muted)]">
                          PULL / INTERRUPT
                        </div>
                        <div className="mt-0.5 font-mono text-[var(--text-primary)]">
                          {selectedPin.interruptCapable ? "IRQ Yes" : "No IRQ"} •{" "}
                          {selectedPin.pullSupport}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Peripheral Functions
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {selectedPin.peripheralFunctions.map((fn) => (
                          <span
                            key={fn}
                            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-graphite)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
                          >
                            {fn}
                          </span>
                        ))}
                      </div>
                    </div>

                    {selectedPin.bootStrappingRestriction && (
                      <div className="rounded-lg border border-[var(--accent-amber)]/40 bg-[var(--accent-amber)]/10 p-2.5 text-[11px] text-[var(--accent-amber)]">
                        <strong>Boot Strapping Note:</strong>{" "}
                        {selectedPin.bootStrappingRestriction}
                      </div>
                    )}

                    {selectedPin.specialLimitation && (
                      <div className="rounded-lg border border-[var(--accent-rose)]/45 bg-[var(--accent-rose)]/10 p-2.5 text-[11px] text-[var(--accent-rose)]">
                        <strong>Hardware Limitation:</strong> {selectedPin.specialLimitation}
                      </div>
                    )}

                    <div className="font-mono text-[10px] text-[var(--text-muted)]">
                      Source: {selectedPin.documentationRef}
                    </div>
                  </div>
                ) : null}

                {selectedComponent && (
                  <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-emerald)]">
                      Selected Board Component
                    </span>
                    <h4 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                      {selectedComponent.name}
                    </h4>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {viewMode === "beginner"
                        ? selectedComponent.roleBeginner
                        : selectedComponent.roleEngineering}
                    </p>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      <strong>Electrical role:</strong> {selectedComponent.electricalRole}
                    </div>
                    <div className="font-mono text-[10px] text-[var(--text-muted)]">
                      Ref: {selectedComponent.documentationRef}
                    </div>
                  </div>
                )}
              </div>
            )}

            {rightTab === "connections" && (
              <div className="space-y-3.5">
                {/* Accessible Direct Wire Builder */}
                <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-lavender)]">
                    Pin-to-Pin Connection Builder
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Board source pin"
                      value={selectedPinId ?? board.pins[0]?.id ?? ""}
                      onChange={(e) => setSelectedPinId(e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-graphite)] px-2 py-1.5 font-mono text-[11px] text-[var(--text-primary)]"
                    >
                      {board.pins.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.gpioId} ({p.silkscreen})
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Peripheral target pin"
                      value={manualPeriphPinId}
                      onChange={(e) => setManualPeriphPinId(e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-graphite)] px-2 py-1.5 font-mono text-[11px] text-[var(--text-primary)]"
                    >
                      {activePeripheral.pins.map((pp) => (
                        <option key={pp.id} value={pp.id}>
                          {pp.componentName}: {pp.pinLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const src = selectedPinId ?? board.pins[0]?.id;
                      if (src && manualPeriphPinId) addConnectionEdge(src, manualPeriphPinId);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--hero-btn-bg)] py-1.5 font-mono text-[11px] font-semibold text-[var(--hero-btn-text)] transition hover:opacity-90"
                  >
                    Connect Selected Pins in 3D <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                {/* Active Edges List */}
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Active Connections ({edges.length}) — click to inspect wire
                  </div>
                  {edges.map((edge) => {
                    const bPin = board.pins.find((p) => p.id === edge.boardPinId);
                    const pPin = EXTERNAL_PERIPHERALS.flatMap((p) => p.pins).find(
                      (p) => p.id === edge.peripheralPinId,
                    );
                    const isSelWire = selectedWireId === edge.id;
                    return (
                      <div
                        key={edge.id}
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition ${
                          isSelWire
                            ? "border-cyan-400/60 bg-cyan-950/30"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedWireId(edge.id)}
                          className="min-w-0 flex-1 truncate text-left"
                        >
                          <span className="font-semibold text-[var(--text-primary)]">
                            {bPin?.gpioId ?? edge.boardPinId}
                          </span>{" "}
                          <span className="text-[var(--text-muted)]">↔</span>{" "}
                          <span className="text-[var(--accent-amber)]">
                            {pPin?.componentName}.{pPin?.pinLabel}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${edge.netName}`}
                          onClick={() => {
                            if (selectedWireId === edge.id) setSelectedWireId(null);
                            setEdges((prev) => prev.filter((item) => item.id !== edge.id));
                          }}
                          className="ml-2 text-[var(--text-muted)] hover:text-[var(--accent-rose)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Selected Jumper Wire Inspector Card */}
                {selectedWireId &&
                  (() => {
                    const wire = edges.find((e) => e.id === selectedWireId);
                    if (!wire) return null;
                    const bPin = board.pins.find((p) => p.id === wire.boardPinId);
                    const pPin = EXTERNAL_PERIPHERALS.flatMap((p) => p.pins).find(
                      (p) => p.id === wire.peripheralPinId,
                    );
                    const relatedCheck = analysis.checks.find((c) =>
                      c.affectedPinIds.includes(wire.boardPinId),
                    );
                    return (
                      <div className="space-y-1.5 rounded-xl border border-cyan-400/35 bg-cyan-950/20 p-3 text-[11px]">
                        <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                          <span>Selected 3D Jumper Wire</span>
                          <span>{wire.signalCategory.toUpperCase()}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                          <div>
                            <span className="text-[var(--text-muted)]">Source: </span>
                            <span className="text-[var(--text-primary)]">
                              {bPin?.gpioId ?? wire.boardPinId} ({bPin?.silkscreen})
                            </span>
                          </div>
                          <div>
                            <span className="text-[var(--text-muted)]">Target: </span>
                            <span className="text-[var(--accent-amber)]">
                              {pPin?.componentName}.{pPin?.pinLabel}
                            </span>
                          </div>
                          <div>
                            <span className="text-[var(--text-muted)]">Net: </span>
                            <span className="text-[var(--text-primary)]">{wire.netName}</span>
                          </div>
                          <div>
                            <span className="text-[var(--text-muted)]">Source: </span>
                            <span className="text-[var(--text-primary)]">
                              {wire.evidenceSource}
                            </span>
                          </div>
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          Validation:{" "}
                          <strong className="text-[var(--text-primary)]">
                            {relatedCheck ? relatedCheck.status : analysis.overallStatus}
                          </strong>{" "}
                          {relatedCheck ? `— ${relatedCheck.title}` : ""}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEdges((prev) =>
                              prev.map((item) =>
                                item.id === wire.id
                                  ? {
                                      ...item,
                                      evidenceSource:
                                        item.evidenceSource === "Uncertain"
                                          ? "User Confirmed"
                                          : "Uncertain",
                                      confidence:
                                        item.confidence === "ambiguous" ? "high" : "ambiguous",
                                    }
                                  : item,
                              ),
                            )
                          }
                          className="mt-1 rounded-md border border-white/15 bg-white/5 px-2 py-1 font-mono text-[10px] text-white/85 hover:bg-white/10"
                        >
                          {wire.confidence === "ambiguous"
                            ? "Confirm Physical Wire"
                            : "Mark Wire Uncertain"}
                        </button>
                      </div>
                    );
                  })()}

                {/* Deterministic Electrical Rule Check Results */}
                <div className="space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Electrical Rule Checks ({analysis.checks.length})
                  </div>
                  {analysis.checks.map((chk) => (
                    <div
                      key={chk.ruleId}
                      className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                          <StatusIcon status={chk.status} />
                          {chk.title}
                        </div>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${statusBadgeStyle(
                            chk.status,
                          )}`}
                        >
                          {chk.status}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {viewMode === "beginner"
                          ? chk.explanationBeginner
                          : chk.explanationEngineering}
                      </p>
                      <div className="font-mono text-[10px] text-[var(--accent-emerald)]">
                        Next: {chk.recommendedAction}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {rightTab === "correlation" && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="lab-firmware-editor"
                      className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]"
                    >
                      Firmware Config Correlated to 3D Pins
                    </label>
                    <span className="font-mono text-[10px] text-[var(--accent-lavender)]">
                      {analysis.firmwarePins.length} pin(s) parsed
                    </span>
                  </div>
                  <textarea
                    id="lab-firmware-editor"
                    value={firmwareCode}
                    onChange={(e) => setFirmwareCode(e.target.value)}
                    rows={8}
                    spellCheck={false}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[#0b0d12] p-3 font-mono text-[11px] leading-relaxed text-zinc-100 outline-none focus:border-[var(--accent-lavender)]"
                  />
                </div>

                {/* Physical vs Firmware Conflict Cards */}
                <div className="space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Cross-Layer Verification Outcome
                  </div>
                  {analysis.checks.map((chk) => (
                    <div
                      key={chk.ruleId}
                      className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                          <StatusIcon status={chk.status} />
                          {chk.title}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${statusBadgeStyle(
                            chk.status,
                          )}`}
                        >
                          {chk.status}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {viewMode === "beginner"
                          ? chk.explanationBeginner
                          : chk.explanationEngineering}
                      </p>
                      {chk.codeReference && (
                        <div className="rounded bg-black/40 px-2 py-1 font-mono text-[10px] text-[var(--accent-rose)]">
                          {chk.codeReference}
                        </div>
                      )}
                      <div className="font-mono text-[10px] text-[var(--accent-emerald)]">
                        Action: {chk.recommendedAction}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {rightTab === "protocol" && <ProtocolLabPanel />}
          </div>
        </aside>
      </div>
    </section>
  );
}
