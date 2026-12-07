import { analyzeFirmwareDeterministically } from "@/lib/diagnostic-engine/firmware-analyzer";
import type { ExtractedPinAssignment } from "@/lib/backend-contracts";
import {
  EXTERNAL_PERIPHERALS,
  type BoardPinSpec,
  type DevelopmentBoardProfile,
  type PeripheralModulePin,
  type SignalCategory,
} from "@/lib/hardware-lab/pin-metadata";

export type ElectricalStatus =
  | "PASS"
  | "WARNING"
  | "ERROR"
  | "UNVERIFIED"
  | "CONFLICT"
  | "NOT APPLICABLE";

export interface PinConnectionEdge {
  id: string;
  boardPinId: string;
  peripheralPinId: string;
  netName: string;
  signalCategory: SignalCategory;
  direction: "bidirectional" | "mcu_to_peripheral" | "peripheral_to_mcu" | "power" | "ground" | "unknown";
  voltageDomain: string;
  evidenceSource: "3D Interactive Wiring" | "Schematic Netlist" | "User Confirmed" | "Uncertain";
  confidence: "high" | "medium" | "ambiguous";
}

export interface ElectricalCheckResult {
  ruleId: string;
  title: string;
  status: ElectricalStatus;
  explanationBeginner: string;
  explanationEngineering: string;
  affectedPinIds: string[];
  codeReference?: string;
  documentationRef?: string;
  recommendedAction: string;
}

export interface ConnectionAnalysisSummary {
  overallStatus: ElectricalStatus;
  checks: ElectricalCheckResult[];
  firmwarePins: ExtractedPinAssignment[];
  physicalConflictBoardPinIds: string[];
  firmwareConflictBoardPinIds: string[];
  matchedBoardPinIds: string[];
  passCount: number;
  warningCount: number;
  errorOrConflictCount: number;
  unverifiedCount: number;
}

function normalizeGpioToken(raw: string): string {
  const upper = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = upper.match(/(?:GPIO|IO)(\d+)/);
  if (m?.[1]) return `GPIO${m[1]}`;
  return upper;
}

function findPeripheralPin(peripheralPinId: string): PeripheralModulePin | undefined {
  for (const preset of EXTERNAL_PERIPHERALS) {
    const found = preset.pins.find((p) => p.id === peripheralPinId);
    if (found) return found;
  }
  return undefined;
}

export function evaluateHardwareConnections(params: {
  board: DevelopmentBoardProfile;
  edges: PinConnectionEdge[];
  firmwareCode?: string;
  firmwareFilename?: string;
  hasExternalI2cPullUps?: boolean;
}): ConnectionAnalysisSummary {
  const {
    board,
    edges,
    firmwareCode = "",
    firmwareFilename = "main.c",
    hasExternalI2cPullUps = false,
  } = params;

  const checks: ElectricalCheckResult[] = [];
  const physicalConflictBoardPinIds = new Set<string>();
  const firmwareConflictBoardPinIds = new Set<string>();
  const matchedBoardPinIds = new Set<string>();

  const pinById = new Map<string, BoardPinSpec>();
  for (const p of board.pins) {
    pinById.set(p.id, p);
  }

  // Extract firmware configuration deterministically if code provided
  const fwExtracted = firmwareCode.trim()
    ? analyzeFirmwareDeterministically(
        [{ filename: firmwareFilename, language: "c", content: firmwareCode }],
        board.mcuFamily,
      )
    : { languageDetected: "none", pinAssignments: [], busConfigs: [], suspiciousPatterns: [] };

  if (edges.length === 0) {
    checks.push({
      ruleId: "RULE-NO-WIRES",
      title: "No Physical Connections Defined",
      status: "UNVERIFIED",
      explanationBeginner:
        "Connect two pins (for example, GPIO21 to Sensor SDA) or load a circuit preset to check wiring.",
      explanationEngineering:
        "Connection graph contains 0 edges. Missing wiring cannot be treated as PASS.",
      affectedPinIds: [],
      recommendedAction: "Select Connection Mode and connect MCU pins to a peripheral module.",
    });
  }

  // Track power/ground presence and duplicate pin assignments
  const usedBoardPinCounts = new Map<string, number>();
  let hasPowerEdge = false;
  let hasGroundEdge = false;
  let hasI2cEdge = false;

  for (const edge of edges) {
    const boardPin = pinById.get(edge.boardPinId);
    const periphPin = findPeripheralPin(edge.peripheralPinId);
    if (!boardPin || !periphPin) continue;

    usedBoardPinCounts.set(boardPin.id, (usedBoardPinCounts.get(boardPin.id) ?? 0) + 1);

    if (edge.signalCategory === "power" || periphPin.signalCategory === "power") {
      hasPowerEdge = true;
    }
    if (edge.signalCategory === "ground" || periphPin.signalCategory === "ground") {
      hasGroundEdge = true;
    }
    if (edge.signalCategory === "i2c" || periphPin.signalCategory === "i2c") {
      hasI2cEdge = true;
    }

    // Rule 1: Direct Short Circuit (Power <-> Ground)
    if (
      (boardPin.pinType === "power" && periphPin.signalCategory === "ground") ||
      (boardPin.pinType === "ground" && periphPin.signalCategory === "power")
    ) {
      physicalConflictBoardPinIds.add(boardPin.id);
      checks.push({
        ruleId: `RULE-SHORT-${edge.id}`,
        title: `Short Circuit Risk on ${boardPin.gpioId} ↔ ${periphPin.pinLabel}`,
        status: "ERROR",
        explanationBeginner: `Connecting power (${boardPin.voltageDomain}) directly to ground will short out the power supply.`,
        explanationEngineering: `${boardPin.gpioId} (${boardPin.pinType}) wired directly to ${periphPin.componentName}.${periphPin.pinLabel} (${periphPin.signalCategory}).`,
        affectedPinIds: [boardPin.id],
        documentationRef: boardPin.documentationRef,
        recommendedAction: "Disconnect immediately and wire VCC to 3.3V and GND to GND.",
      });
      continue;
    }

    // Rule 2: Voltage Domain Mismatch (5V -> 3.3V)
    if (
      (boardPin.voltageDomain === "5V" && periphPin.voltageDomain === "3.3V") ||
      (boardPin.voltageDomain === "3.3V" && periphPin.voltageDomain === "5V" && boardPin.pinType !== "power")
    ) {
      physicalConflictBoardPinIds.add(boardPin.id);
      checks.push({
        ruleId: `RULE-VOLT-${edge.id}`,
        title: `Voltage Domain Mismatch (${boardPin.voltageDomain} ↔ ${periphPin.voltageDomain})`,
        status: "ERROR",
        explanationBeginner: `${boardPin.gpioId} operates at ${boardPin.voltageDomain}, which does not safely match ${periphPin.componentName} ${periphPin.pinLabel} (${periphPin.voltageDomain}).`,
        explanationEngineering: `${boardPin.gpioId} (${boardPin.voltageDomain}) violates voltage domain bounds for ${periphPin.componentName}.${periphPin.pinLabel} (${periphPin.voltageDomain}).`,
        affectedPinIds: [boardPin.id],
        documentationRef: boardPin.documentationRef,
        recommendedAction: "Use a matching 3.3V supply rail or a bidirectional logic level shifter.",
      });
    }

    // Rule 3: ESP32 / MCU Input-Only Pad Violation
    if (
      boardPin.directionCapability === "input_only" &&
      (periphPin.signalCategory === "i2c" ||
        periphPin.signalCategory === "spi" ||
        periphPin.direction === "input")
    ) {
      physicalConflictBoardPinIds.add(boardPin.id);
      checks.push({
        ruleId: `RULE-INPUT-ONLY-${edge.id}`,
        title: `Input-Only Pin Restriction on ${boardPin.gpioId}`,
        status: "ERROR",
        explanationBeginner: `${boardPin.gpioId} can only read signals — it cannot send clock/data signals to ${periphPin.componentName}.`,
        explanationEngineering: `${boardPin.gpioId} (${boardPin.mcuPackagePin}) lacks an output driver and internal pull-up/down resistors, violating ${periphPin.pinLabel} bidirectional/output requirements.`,
        affectedPinIds: [boardPin.id],
        documentationRef: boardPin.documentationRef,
        recommendedAction: "Move this signal to a bidirectional GPIO such as GPIO21, GPIO22, or GPIO32.",
      });
    }

    // Rule 4: Internal SPI Flash Reserved Pins
    if (boardPin.pinType === "flash_reserved") {
      physicalConflictBoardPinIds.add(boardPin.id);
      checks.push({
        ruleId: `RULE-FLASH-${edge.id}`,
        title: `Reserved Internal Flash Pin (${boardPin.gpioId})`,
        status: "ERROR",
        explanationBeginner: `${boardPin.gpioId} is already used internally by the board's flash memory chip. Connecting a sensor here crashes the board.`,
        explanationEngineering: `${boardPin.gpioId} (${boardPin.mcuPackagePin}) shares the QSPI flash bus on ${board.moduleName}.`,
        affectedPinIds: [boardPin.id],
        documentationRef: boardPin.documentationRef,
        recommendedAction: "Select an unreserved general-purpose GPIO pin.",
      });
    }

    // Rule 5: Boot / Strapping Pin Warning
    if (boardPin.bootStrappingRestriction) {
      checks.push({
        ruleId: `RULE-STRAP-${edge.id}`,
        title: `Boot Strapping Pin Caution on ${boardPin.gpioId}`,
        status: "WARNING",
        explanationBeginner: `${boardPin.gpioId} controls how the board boots up when powered on. External sensors attached here might prevent booting.`,
        explanationEngineering: boardPin.bootStrappingRestriction,
        affectedPinIds: [boardPin.id],
        documentationRef: boardPin.documentationRef,
        recommendedAction: "Verify sensor idle state does not pull this strapping pin against boot requirements.",
      });
    }

    // Rule 6: UART TX-to-TX / RX-to-RX check
    if (periphPin.signalCategory === "uart") {
      const periphUpper = periphPin.pinLabel.toUpperCase();
      const mcuUpper = boardPin.gpioId.toUpperCase() + " " + boardPin.peripheralFunctions.join(" ").toUpperCase();
      if (
        (periphUpper.includes("TX") && mcuUpper.includes("UART0_TX")) ||
        (periphUpper.includes("RX") && mcuUpper.includes("UART0_RX"))
      ) {
        physicalConflictBoardPinIds.add(boardPin.id);
        checks.push({
          ruleId: `RULE-UART-CROSS-${edge.id}`,
          title: `UART TX/RX Crossing Check on ${boardPin.gpioId}`,
          status: "WARNING",
          explanationBeginner: `UART wires usually need to cross: Sensor TX connects to MCU RX, and Sensor RX connects to MCU TX.`,
          explanationEngineering: `${periphPin.componentName}.${periphPin.pinLabel} connected to ${boardPin.gpioId} (${boardPin.peripheralFunctions.join(", ")}), which also bridges to USB-UART.`,
          affectedPinIds: [boardPin.id],
          documentationRef: boardPin.documentationRef,
          recommendedAction: "Swap TX/RX or move external UART peripheral to UART2 (e.g., GPIO16/17).",
        });
      }
    }

    // Rule 7: Uncertain / Ambiguous Schematic Edge
    if (edge.confidence === "ambiguous" || edge.evidenceSource === "Uncertain") {
      checks.push({
        ruleId: `RULE-AMBIG-${edge.id}`,
        title: `Uncertain Connection (${boardPin.gpioId} ↔ ${periphPin.pinLabel})`,
        status: "UNVERIFIED",
        explanationBeginner: "This wire was marked uncertain. Please inspect the schematic or board and confirm.",
        explanationEngineering: `Connection edge ${edge.netName} has ambiguous provenance and cannot pass automated verification.`,
        affectedPinIds: [boardPin.id],
        recommendedAction: "Confirm the trace in schematic or Continuity test with a multimeter.",
      });
    }
  }

  // Rule 8: Duplicate GPIO collision
  for (const [pinId, count] of usedBoardPinCounts.entries()) {
    const p = pinById.get(pinId);
    if (p && count > 1 && p.pinType !== "power" && p.pinType !== "ground") {
      physicalConflictBoardPinIds.add(pinId);
      checks.push({
        ruleId: `RULE-DUP-${pinId}`,
        title: `Duplicate Assignment on ${p.gpioId}`,
        status: "CONFLICT",
        explanationBeginner: `Multiple sensor signals are connected to ${p.gpioId} at the same time.`,
        explanationEngineering: `${count} distinct edges terminate on non-bus-shared pin ${p.gpioId}.`,
        affectedPinIds: [pinId],
        recommendedAction: "Assign each signal to its own dedicated GPIO pin (unless sharing I2C SDA/SCL bus).",
      });
    }
  }

  // Rule 9: Power / Ground Completeness
  if (edges.length > 0 && (!hasPowerEdge || !hasGroundEdge)) {
    checks.push({
      ruleId: "RULE-PWR-GND",
      title: "Incomplete Power / Ground Reference",
      status: "WARNING",
      explanationBeginner: "External modules need both a matching Power (3.3V) and Ground (GND) wire to work reliably.",
      explanationEngineering: `Power edge present: ${hasPowerEdge}; Ground edge present: ${hasGroundEdge}. Missing common ground breaks signal reference.`,
      affectedPinIds: [],
      recommendedAction: "Wire sensor VCC to 3V3 and sensor GND to board GND.",
    });
  }

  // Rule 10: I2C Pull-up Check
  if (hasI2cEdge && !hasExternalI2cPullUps) {
    checks.push({
      ruleId: "RULE-I2C-PULLUP",
      title: "I2C Pull-Up Resistors Unconfirmed",
      status: "WARNING",
      explanationBeginner: "I2C lines (SDA & SCL) need pull-up resistors to 3.3V so signals return HIGH cleanly.",
      explanationEngineering: `Open-drain I2C requires external 2.2kΩ–4.7kΩ pull-ups to 3.3V; internal MCU pull-ups (~45kΩ) cause slow edges or timeouts at 100–400 kHz.`,
      affectedPinIds: [],
      documentationRef: "ESP32 TRM §11 / I2C Specification UM10204",
      recommendedAction: "Verify breakout board includes on-board pull-ups or add 4.7kΩ resistors to 3V3.",
    });
  }

  // Rule 11: Firmware-to-Hardware Correlation (Core PeriScope Check!)
  if (firmwareCode.trim()) {
    const fwSda = fwExtracted.pinAssignments.find((p) => p.signalRole === "I2C_SDA");
    const fwScl = fwExtracted.pinAssignments.find((p) => p.signalRole === "I2C_SCL");
    const physSdaEdge = edges.find((e) => {
      const pp = findPeripheralPin(e.peripheralPinId);
      return pp?.pinLabel.toUpperCase().includes("SDA");
    });
    const physSclEdge = edges.find((e) => {
      const pp = findPeripheralPin(e.peripheralPinId);
      return pp?.pinLabel.toUpperCase().includes("SCL");
    });

    if (fwSda && physSdaEdge) {
      const physPin = pinById.get(physSdaEdge.boardPinId);
      const fwNorm = normalizeGpioToken(fwSda.assignedPin);
      const physNorm = physPin ? normalizeGpioToken(physPin.gpioId) : "";
      const fwBoardPin = board.pins.find((p) => normalizeGpioToken(p.gpioId) === fwNorm);

      if (physPin && fwNorm !== physNorm) {
        physicalConflictBoardPinIds.add(physPin.id);
        if (fwBoardPin) firmwareConflictBoardPinIds.add(fwBoardPin.id);

        checks.push({
          ruleId: "RULE-FW-SCH-SDA",
          title: `Firmware vs. Physical I2C SDA Mismatch (${fwNorm} ≠ ${physNorm})`,
          status: "CONFLICT",
          explanationBeginner: `Your sensor SDA wire is plugged into ${physNorm}, but your code tells the microcontroller to use ${fwNorm}. Because they don't match, communication times out.`,
          explanationEngineering: `${fwSda.filePath}:${fwSda.lineNumber} sets ${fwSda.rawExpression} (${fwNorm}), while physical wiring connects Sensor SDA to ${physPin.gpioId} (${physPin.mcuPackagePin}, header ${physPin.silkscreen}).`,
          affectedPinIds: [physPin.id, ...(fwBoardPin ? [fwBoardPin.id] : [])],
          codeReference: `${fwSda.filePath}:${fwSda.lineNumber}`,
          documentationRef: physPin.documentationRef,
          recommendedAction: `Either update firmware SDA to ${physNorm} or physically move the SDA jumper wire to ${fwNorm}. Verify with a logic analyzer.`,
        });
      } else if (physPin) {
        matchedBoardPinIds.add(physPin.id);
        checks.push({
          ruleId: "RULE-FW-SCH-SDA-OK",
          title: `Firmware & Physical SDA Aligned (${physNorm})`,
          status: "PASS",
          explanationBeginner: `Both firmware and wiring agree on ${physNorm} for I2C SDA.`,
          explanationEngineering: `${fwSda.filePath}:${fwSda.lineNumber} matches physical header pin ${physPin.silkscreen} (${physPin.gpioId}).`,
          affectedPinIds: [physPin.id],
          codeReference: `${fwSda.filePath}:${fwSda.lineNumber}`,
          recommendedAction: "Confirm physical ACK on logic analyzer.",
        });
      }
    }

    if (fwScl && physSclEdge) {
      const physPin = pinById.get(physSclEdge.boardPinId);
      const fwNorm = normalizeGpioToken(fwScl.assignedPin);
      const physNorm = physPin ? normalizeGpioToken(physPin.gpioId) : "";
      const fwBoardPin = board.pins.find((p) => normalizeGpioToken(p.gpioId) === fwNorm);

      if (physPin && fwNorm !== physNorm) {
        physicalConflictBoardPinIds.add(physPin.id);
        if (fwBoardPin) firmwareConflictBoardPinIds.add(fwBoardPin.id);

        checks.push({
          ruleId: "RULE-FW-SCH-SCL",
          title: `Firmware vs. Physical I2C SCL Mismatch (${fwNorm} ≠ ${physNorm})`,
          status: "CONFLICT",
          explanationBeginner: `Your sensor SCL clock wire is plugged into ${physNorm}, while your code initializes ${fwNorm}. No clock signal reaches the sensor.`,
          explanationEngineering: `${fwScl.filePath}:${fwScl.lineNumber} sets ${fwScl.rawExpression} (${fwNorm}), while physical wiring connects Sensor SCL to ${physPin.gpioId} (${physPin.mcuPackagePin}).`,
          affectedPinIds: [physPin.id, ...(fwBoardPin ? [fwBoardPin.id] : [])],
          codeReference: `${fwScl.filePath}:${fwScl.lineNumber}`,
          documentationRef: physPin.documentationRef,
          recommendedAction: `Either update firmware SCL to ${physNorm} or move the SCL wire to ${fwNorm}.`,
        });
      } else if (physPin) {
        matchedBoardPinIds.add(physPin.id);
        checks.push({
          ruleId: "RULE-FW-SCH-SCL-OK",
          title: `Firmware & Physical SCL Aligned (${physNorm})`,
          status: "PASS",
          explanationBeginner: `Both firmware and wiring agree on ${physNorm} for I2C SCL.`,
          explanationEngineering: `${fwScl.filePath}:${fwScl.lineNumber} matches physical header pin ${physPin.silkscreen} (${physPin.gpioId}).`,
          affectedPinIds: [physPin.id],
          codeReference: `${fwScl.filePath}:${fwScl.lineNumber}`,
          recommendedAction: "Confirm clock pulses with logic probe.",
        });
      }
    }

    // Adapter-specific patterns from firmware analyzer
    for (const pat of fwExtracted.suspiciousPatterns) {
      checks.push({
        ruleId: `RULE-FW-ADAPTER-${pat.lineNumber}`,
        title: `${board.manufacturer} Adapter Rule Alert`,
        status: "ERROR",
        explanationBeginner: pat.summary,
        explanationEngineering: `${pat.filePath}:${pat.lineNumber} — ${pat.summary}`,
        affectedPinIds: [],
        codeReference: `${pat.filePath}:${pat.lineNumber}`,
        recommendedAction: `Inspect ${pat.filePath} line ${pat.lineNumber} against ${board.exactMcu} documentation.`,
      });
    }
  } else if (edges.length > 0) {
    checks.push({
      ruleId: "RULE-FW-UNVERIFIED",
      title: "Firmware Configuration Not Provided",
      status: "UNVERIFIED",
      explanationBeginner: "Paste or load firmware code to compare your code's pin numbers against the physical wires.",
      explanationEngineering: "Physical connections exist without firmware source; firmware-to-hardware alignment remains UNVERIFIED.",
      affectedPinIds: [],
      recommendedAction: "Load or paste firmware in the Firmware Correlation panel.",
    });
  }

  const hasAmbiguousEdge = checks.some((c) => c.ruleId.startsWith("RULE-AMBIG-"));

  // If valid edges exist with no errors/conflicts/warnings and no ambiguous wiring
  if (
    edges.length > 0 &&
    !hasAmbiguousEdge &&
    checks.every((c) => c.status === "PASS" || c.status === "UNVERIFIED")
  ) {
    if (hasPowerEdge && hasGroundEdge) {
      checks.push({
        ruleId: "RULE-NET-BASIC",
        title: "Basic Electrical Continuity Rules Satisfied",
        status: "PASS",
        explanationBeginner: "Voltage levels, power, ground, and pin capabilities look compatible in this virtual model.",
        explanationEngineering: "Deterministic static rules passed; physical continuity and signal integrity still require bench measurement.",
        affectedPinIds: [],
        recommendedAction: "Verify solder/jumper continuity and probe live bus signals.",
      });
    }
  }

  const errorOrConflictCount = checks.filter(
    (c) => c.status === "ERROR" || c.status === "CONFLICT",
  ).length;
  const warningCount = checks.filter((c) => c.status === "WARNING").length;
  const unverifiedCount = checks.filter((c) => c.status === "UNVERIFIED").length;
  const passCount = checks.filter((c) => c.status === "PASS").length;

  const overallStatus: ElectricalStatus =
    checks.some((c) => c.status === "ERROR")
      ? "ERROR"
      : checks.some((c) => c.status === "CONFLICT")
        ? "CONFLICT"
        : warningCount > 0
          ? "WARNING"
          : hasAmbiguousEdge || (unverifiedCount > 0 && passCount === 0)
            ? "UNVERIFIED"
            : "PASS";

  return {
    overallStatus,
    checks,
    firmwarePins: fwExtracted.pinAssignments,
    physicalConflictBoardPinIds: Array.from(physicalConflictBoardPinIds),
    firmwareConflictBoardPinIds: Array.from(firmwareConflictBoardPinIds),
    matchedBoardPinIds: Array.from(matchedBoardPinIds),
    passCount,
    warningCount,
    errorOrConflictCount,
    unverifiedCount,
  };
}

export interface LearningModuleLesson {
  id: string;
  number: number;
  title: string;
  targetComponentId: string;
  targetPinId?: string;
  beginnerSummary: string;
  codeSnippet: string;
  expectedResult: string;
  reference: string;
}

export const LEARNING_MODULES: LearningModuleLesson[] = [
  {
    id: "mcu",
    number: 1,
    title: "What is a Microcontroller?",
    targetComponentId: "esp32-module",
    beginnerSummary: "A microcontroller is a compact computer on a chip containing CPU, memory, and I/O controllers that directly read sensors and drive electronics.",
    codeSnippet: "// Runs directly on bare metal or RTOS without a desktop OS\nvoid app_main(void) { /* main loop */ }",
    expectedResult: "Executes deterministic hardware control loops.",
    reference: "ESP32 Datasheet §1",
  },
  {
    id: "gpio",
    number: 2,
    title: "What is a GPIO?",
    targetComponentId: "headers",
    targetPinId: "esp32-io21",
    beginnerSummary: "General-Purpose Input/Output (GPIO) pins are programmable metal legs you configure in software to read 0V/3.3V inputs or drive output voltages.",
    codeSnippet: "gpio_set_direction(GPIO_NUM_21, GPIO_MODE_OUTPUT);",
    expectedResult: "Pin switches cleanly between 0V (LOW) and 3.3V (HIGH).",
    reference: "ESP32 TRM §4",
  },
  {
    id: "physical-pins",
    number: 3,
    title: "How Physical Pins Work",
    targetComponentId: "headers",
    targetPinId: "esp32-io34",
    beginnerSummary: "Not every pin on a board header is identical: some are 3.3V bidirectional, some are input-only (GPIO34–39), and some connect to internal flash memory.",
    codeSnippet: "// GPIO34 can read digital/analog signals but CANNOT output HIGH/LOW",
    expectedResult: "Attempting output on input-only GPIO fails silently.",
    reference: "ESP32 Datasheet §2.2",
  },
  {
    id: "input-output",
    number: 4,
    title: "Digital Input & Output",
    targetComponentId: "btn-boot",
    targetPinId: "esp32-io0",
    beginnerSummary: "Inputs sense switches/buttons; outputs drive LEDs or control signals. Always check direction capability before wiring.",
    codeSnippet: "int level = gpio_get_level(GPIO_NUM_0);",
    expectedResult: "Reads 1 when idle (pulled up) and 0 when button pressed.",
    reference: "ESP-IDF GPIO API",
  },
  {
    id: "power-ground",
    number: 5,
    title: "Power & Ground (Common Reference)",
    targetComponentId: "vreg",
    targetPinId: "esp32-gnd-l",
    beginnerSummary: "Every signal needs a shared GND return wire so both the MCU and sensor agree on what 0V means.",
    codeSnippet: "// Hardware requirement: connect Sensor GND -> Board GND",
    expectedResult: "Stable 3.3V measured between 3V3 and GND pins.",
    reference: "DevKitC V4 Schematic",
  },
  {
    id: "voltage-levels",
    number: 6,
    title: "Voltage Levels (3.3V vs 5V)",
    targetComponentId: "vreg",
    targetPinId: "esp32-3v3",
    beginnerSummary: "ESP32, STM32, and RP2040 GPIOs use 3.3V logic, whereas Arduino Uno uses 5V. Feeding 5V directly into a 3.3V GPIO risks silicon damage.",
    codeSnippet: "// Always power 3.3V sensors from 3V3, never 5V VBUS",
    expectedResult: "Logic signals stay inside 0V–3.3V.",
    reference: "ESP32 Datasheet §5.1",
  },
  {
    id: "pull-resistors",
    number: 7,
    title: "Pull-Up & Pull-Down Resistors",
    targetComponentId: "resistors",
    targetPinId: "esp32-io21",
    beginnerSummary: "Resistors gently hold a wire HIGH (pull-up to 3.3V) or LOW (pull-down to GND) when nothing is actively driving it, preventing floating noise.",
    codeSnippet: "gpio_pullup_en(GPIO_NUM_21); // + external 4.7kΩ for fast I2C",
    expectedResult: "Clean idle HIGH state without random glitches.",
    reference: "I2C UM10204",
  },
  {
    id: "i2c-lesson",
    number: 8,
    title: "I2C Two-Wire Bus",
    targetComponentId: "esp32-module",
    targetPinId: "esp32-io21",
    beginnerSummary: "I2C shares two open-drain wires: SDA (data) and SCL (clock). Both wires must match the physical GPIO pins configured in firmware.",
    codeSnippet: "conf.sda_io_num = GPIO_NUM_21; conf.scl_io_num = GPIO_NUM_22;",
    expectedResult: "Sensor responds with ACK on its 7-bit address (e.g. 0x76).",
    reference: "ESP32 TRM §11",
  },
  {
    id: "spi-lesson",
    number: 9,
    title: "SPI High-Speed Bus",
    targetComponentId: "esp32-module",
    targetPinId: "esp32-io23",
    beginnerSummary: "SPI uses 4 directional wires (MOSI, MISO, SCK, CS) for fast displays and IMUs, requiring matching clock polarity/phase (CPOL/CPHA).",
    codeSnippet: "buscfg.mosi_io_num = 23; buscfg.miso_io_num = 19; buscfg.sclk_io_num = 18;",
    expectedResult: "Full-duplex clocked register transfer.",
    reference: "ESP32 TRM §7",
  },
  {
    id: "uart-lesson",
    number: 10,
    title: "UART Serial Communication",
    targetComponentId: "usb-uart",
    targetPinId: "esp32-txd0",
    beginnerSummary: "UART sends asynchronous bytes at an agreed baud rate (like 115200 bps) with TX crossing to RX on the opposite device.",
    codeSnippet: "uart_set_pin(UART_NUM_2, GPIO_NUM_17, GPIO_NUM_16, -1, -1);",
    expectedResult: "Readable telemetry frames without framing errors.",
    reference: "ESP32 TRM §14",
  },
  {
    id: "adc-dac",
    number: 11,
    title: "ADC & DAC Analog Pins",
    targetComponentId: "esp32-module",
    targetPinId: "esp32-io25",
    beginnerSummary: "ADC reads varying analog voltages (like potentiometers); DAC outputs smooth analog voltages. On ESP32, ADC2 shares hardware with Wi-Fi.",
    codeSnippet: "int raw = adc1_get_raw(ADC1_CHANNEL_6); // GPIO34",
    expectedResult: "12-bit sample 0–4095 proportional to input voltage.",
    reference: "ESP-IDF ADC Driver",
  },
  {
    id: "interrupts",
    number: 12,
    title: "Hardware Interrupts (IRQ)",
    targetComponentId: "esp32-module",
    targetPinId: "esp32-io4",
    beginnerSummary: "Interrupts let a pin voltage edge immediately wake firmware without polling in a busy loop.",
    codeSnippet: "gpio_set_intr_type(GPIO_NUM_4, GPIO_INTR_POSEDGE);",
    expectedResult: "ISR executes microseconds after rising signal edge.",
    reference: "ESP32 TRM §3",
  },
  {
    id: "timers",
    number: 13,
    title: "Hardware Timers & PWM",
    targetComponentId: "crystal",
    targetPinId: "esp32-io32",
    beginnerSummary: "Derived from the 40 MHz crystal clock, hardware timers schedule exact microsecond delays and LEDC PWM duty cycles.",
    codeSnippet: "ledc_set_duty(LEDC_LOW_SPEED_MODE, LEDC_CHANNEL_0, 512);",
    expectedResult: "Steady square wave on output GPIO.",
    reference: "ESP32 TRM §12",
  },
  {
    id: "first-led",
    number: 14,
    title: "First LED + Resistor Circuit",
    targetComponentId: "headers",
    targetPinId: "esp32-io32",
    beginnerSummary: "Connect a bidirectional output GPIO through a 330Ω resistor to the LED anode (+), and return cathode (-) to GND.",
    codeSnippet: "gpio_set_level(GPIO_NUM_32, 1);",
    expectedResult: "LED illuminates safely at ~5 mA.",
    reference: "GPIO Electrical Spec",
  },
  {
    id: "first-sensor",
    number: 15,
    title: "Connecting & Verifying a Real Sensor",
    targetComponentId: "esp32-module",
    targetPinId: "esp32-io21",
    beginnerSummary: "Wire VCC->3V3, GND->GND, SDA->GPIO21, SCL->GPIO22, confirm firmware pins match, and verify ACK on 0x76.",
    codeSnippet: "#define I2C_SDA_PIN GPIO_NUM_21\n#define I2C_SCL_PIN GPIO_NUM_22",
    expectedResult: "Sensor chip ID read succeeds with zero timeouts.",
    reference: "ESP32 I2C Reference Demo",
  },
];

export interface ProtocolStepFrame {
  step: number;
  label: string;
  sdaOrMosi: number; // 0 or 1
  sclOrClk: number; // 0 or 1
  detail: string;
}

export const PROTOCOL_VISUALIZATIONS: Record<
  "I2C" | "SPI" | "UART" | "CAN",
  { title: string; summary: string; frames: ProtocolStepFrame[] }
> = {
  I2C: {
    title: "I2C Transaction Sequence (Write Address 0x76)",
    summary: "Open-drain SDA transitions occur while SCL is LOW, except START and STOP conditions.",
    frames: [
      { step: 1, label: "IDLE", sdaOrMosi: 1, sclOrClk: 1, detail: "Pull-ups hold both SDA and SCL HIGH (3.3V)." },
      { step: 2, label: "START", sdaOrMosi: 0, sclOrClk: 1, detail: "Master pulls SDA LOW while SCL remains HIGH." },
      { step: 3, label: "ADDR[6..0]", sdaOrMosi: 1, sclOrClk: 1, detail: "7 address bits (0x76 = 1110110) sampled on SCL rising edge." },
      { step: 4, label: "R/W=0", sdaOrMosi: 0, sclOrClk: 1, detail: "8th bit LOW signals Write operation." },
      { step: 5, label: "ACK", sdaOrMosi: 0, sclOrClk: 1, detail: "9th clock pulse: slave pulls SDA LOW if present (else NACK=HIGH)." },
      { step: 6, label: "STOP", sdaOrMosi: 1, sclOrClk: 1, detail: "Master releases SDA LOW->HIGH while SCL is HIGH." },
    ],
  },
  SPI: {
    title: "SPI Full-Duplex Frame (Mode 0: CPOL=0, CPHA=0)",
    summary: "Dedicated CS (Active LOW), SCLK, MOSI (Master->Slave), and MISO (Slave->Master).",
    frames: [
      { step: 1, label: "CS LOW", sdaOrMosi: 0, sclOrClk: 0, detail: "Master asserts Chip Select LOW; SCLK idles LOW (CPOL=0)." },
      { step: 2, label: "BIT 7", sdaOrMosi: 1, sclOrClk: 1, detail: "MOSI/MISO sampled on first rising edge (CPHA=0)." },
      { step: 3, label: "SHIFT", sdaOrMosi: 0, sclOrClk: 0, detail: "Next bit shifted onto wire on falling edge." },
      { step: 4, label: "CS HIGH", sdaOrMosi: 1, sclOrClk: 0, detail: "CS returns HIGH after 8/16 clock cycles." },
    ],
  },
  UART: {
    title: "UART Asynchronous Frame (8N1 @ 115200 baud)",
    summary: "No shared clock wire; TX/RX must cross and both sides must match baud rate within ±2%.",
    frames: [
      { step: 1, label: "IDLE", sdaOrMosi: 1, sclOrClk: 1, detail: "TX line idles HIGH (Mark state)." },
      { step: 2, label: "START", sdaOrMosi: 0, sclOrClk: 0, detail: "1 bit period LOW signals frame start." },
      { step: 3, label: "D0..D7", sdaOrMosi: 1, sclOrClk: 0, detail: "8 data bits transmitted LSB-first at configured baud timing." },
      { step: 4, label: "STOP", sdaOrMosi: 1, sclOrClk: 1, detail: "Line returns HIGH for >= 1 bit period." },
    ],
  },
  CAN: {
    title: "CAN 2.0 Differential Frame (CAN_H / CAN_L)",
    summary: "Requires an external CAN transceiver & 120Ω bus termination; Recessive=0V diff, Dominant=2V diff.",
    frames: [
      { step: 1, label: "RECESSIVE", sdaOrMosi: 1, sclOrClk: 1, detail: "CAN_H and CAN_L both ~2.5V (Bus idle = logic 1)." },
      { step: 2, label: "SOF", sdaOrMosi: 0, sclOrClk: 0, detail: "Dominant Start-of-Frame synchronizes all nodes." },
      { step: 3, label: "ARB ID", sdaOrMosi: 0, sclOrClk: 1, detail: "11-bit ID arbitration: dominant 0 wins over recessive 1." },
      { step: 4, label: "CRC/ACK", sdaOrMosi: 0, sclOrClk: 1, detail: "Receivers drive ACK dominant if CRC passes." },
    ],
  },
};

