import assert from "node:assert/strict";
import test from "node:test";
import { getBoardProfile } from "../src/lib/hardware-lab/pin-metadata";
import {
  evaluateHardwareConnections,
  LEARNING_MODULES as LAB_LESSONS,
  PROTOCOL_VISUALIZATIONS,
  type PinConnectionEdge,
} from "../src/lib/hardware-lab/connection-engine";

function makeEdge(
  id: string,
  boardPinId: string,
  peripheralPinId: string,
  signalCategory: PinConnectionEdge["signalCategory"],
  voltageDomain = "3.3V",
  overrides: Partial<PinConnectionEdge> = {},
): PinConnectionEdge {
  return {
    id,
    boardPinId,
    peripheralPinId,
    netName: `${id.toUpperCase()}`,
    signalCategory,
    direction:
      signalCategory === "power"
        ? "power"
        : signalCategory === "ground"
          ? "ground"
          : "bidirectional",
    voltageDomain,
    evidenceSource: "Schematic Netlist",
    confidence: "high",
    ...overrides,
  };
}

test("01. ESP32 DevKitC V4 board exposes all 38 physical header pins and 15+ components", () => {
  const esp32 = getBoardProfile("esp32-devkitc-v4");
  assert.equal(esp32.pins.length, 38);
  assert.ok(esp32.components.length >= 15);
  assert.equal(LAB_LESSONS.length, 15);
  assert.ok(PROTOCOL_VISUALIZATIONS.I2C.frames.length >= 5);
});

test("02. ESP32 aligned GPIO21/GPIO22 + 3V3 + GND + external pull-ups yields PASS", () => {
  const board = getBoardProfile("esp32-devkitc-v4");
  const summary = evaluateHardwareConnections({
    board,
    edges: [
      makeEdge("sda", "esp32-io21", "ext-sda", "i2c"),
      makeEdge("scl", "esp32-io22", "ext-scl", "i2c"),
      makeEdge("vcc", "esp32-3v3", "ext-vcc", "power"),
      makeEdge("gnd", "esp32-gnd-l", "ext-gnd", "ground", "0V"),
    ],
    firmwareCode: `
#define I2C_SDA GPIO_NUM_21
#define I2C_SCL GPIO_NUM_22
i2c_config_t conf = { .sda_io_num = I2C_SDA, .scl_io_num = I2C_SCL };
`,
    hasExternalI2cPullUps: true,
  });

  assert.equal(summary.overallStatus, "PASS");
  assert.equal(summary.errorOrConflictCount, 0);
  assert.ok(summary.matchedBoardPinIds.includes("esp32-io21"));
  assert.ok(summary.matchedBoardPinIds.includes("esp32-io22"));
});

test("03. ESP32 GPIO21/22 physical vs GPIO18/19 firmware produces CONFLICT and highlights both pairs", () => {
  const board = getBoardProfile("esp32-devkitc-v4");
  const summary = evaluateHardwareConnections({
    board,
    edges: [
      makeEdge("sda", "esp32-io21", "ext-sda", "i2c"),
      makeEdge("scl", "esp32-io22", "ext-scl", "i2c"),
      makeEdge("vcc", "esp32-3v3", "ext-vcc", "power"),
      makeEdge("gnd", "esp32-gnd-l", "ext-gnd", "ground", "0V"),
    ],
    firmwareCode: `
#define I2C_SDA_PIN GPIO_NUM_18
#define I2C_SCL_PIN GPIO_NUM_19
i2c_config_t conf = { .sda_io_num = I2C_SDA_PIN, .scl_io_num = I2C_SCL_PIN };
`,
    hasExternalI2cPullUps: true,
  });

  assert.equal(summary.overallStatus, "CONFLICT");
  assert.ok(summary.physicalConflictBoardPinIds.includes("esp32-io21"));
  assert.ok(summary.physicalConflictBoardPinIds.includes("esp32-io22"));
  assert.ok(summary.firmwareConflictBoardPinIds.includes("esp32-io18"));
  assert.ok(summary.firmwareConflictBoardPinIds.includes("esp32-io19"));
});

test("04. ESP32 input-only pin GPIO34 driving I2C SDA triggers ERROR", () => {
  const board = getBoardProfile("esp32-devkitc-v4");
  const summary = evaluateHardwareConnections({
    board,
    edges: [
      makeEdge("bad-sda", "esp32-io34", "ext-sda", "i2c"),
      makeEdge("vcc", "esp32-3v3", "ext-vcc", "power"),
      makeEdge("gnd", "esp32-gnd-l", "ext-gnd", "ground", "0V"),
    ],
    hasExternalI2cPullUps: true,
  });

  assert.equal(summary.overallStatus, "ERROR");
  assert.ok(summary.checks.some((c) => c.ruleId.startsWith("RULE-INPUT-ONLY")));
});

test("05. Wiring 5V rail directly to 3.3V sensor VCC triggers ERROR voltage mismatch", () => {
  const board = getBoardProfile("esp32-devkitc-v4");
  const summary = evaluateHardwareConnections({
    board,
    edges: [
      makeEdge("bad-vcc", "esp32-5v", "ext-vcc", "power", "5V"),
      makeEdge("gnd", "esp32-gnd-l", "ext-gnd", "ground", "0V"),
    ],
  });

  assert.equal(summary.overallStatus, "ERROR");
  assert.ok(summary.checks.some((c) => c.ruleId.startsWith("RULE-VOLT")));
});

test("06. Direct 3.3V-to-GND connection triggers short-circuit ERROR", () => {
  const board = getBoardProfile("esp32-devkitc-v4");
  const summary = evaluateHardwareConnections({
    board,
    edges: [makeEdge("short", "esp32-3v3", "ext-gnd", "ground", "3.3V")],
  });

  assert.equal(summary.overallStatus, "ERROR");
  assert.ok(summary.checks.some((c) => c.ruleId.startsWith("RULE-SHORT")));
});

test("07. ESP32 internal SPI flash pin GPIO6 (CLK) wired externally triggers ERROR", () => {
  const board = getBoardProfile("esp32-devkitc-v4");
  const summary = evaluateHardwareConnections({
    board,
    edges: [
      makeEdge("flash-clk", "esp32-clk", "spi-sck", "spi"),
      makeEdge("vcc", "esp32-3v3", "spi-vcc", "power"),
      makeEdge("gnd", "esp32-gnd-l", "spi-gnd", "ground", "0V"),
    ],
  });

  assert.equal(summary.overallStatus, "ERROR");
  assert.ok(summary.checks.some((c) => c.ruleId.startsWith("RULE-FLASH")));
});

test("08. Boot strapping pin GPIO12 triggers WARNING notice", () => {
  const board = getBoardProfile("esp32-devkitc-v4");
  const summary = evaluateHardwareConnections({
    board,
    edges: [
      makeEdge("strap", "esp32-io12", "led-anode", "digital"),
      makeEdge("vcc", "esp32-3v3", "ext-vcc", "power"),
      makeEdge("gnd", "esp32-gnd-l", "ext-gnd", "ground", "0V"),
    ],
  });

  assert.equal(summary.overallStatus, "WARNING");
  assert.ok(summary.checks.some((c) => c.ruleId.startsWith("RULE-STRAP")));
});

test("09. Missing GND return path and missing I2C pull-ups trigger WARNING checks", () => {
  const board = getBoardProfile("esp32-devkitc-v4");
  const summary = evaluateHardwareConnections({
    board,
    edges: [
      makeEdge("sda", "esp32-io21", "ext-sda", "i2c"),
      makeEdge("vcc", "esp32-3v3", "ext-vcc", "power"),
    ],
    hasExternalI2cPullUps: false,
  });

  assert.equal(summary.overallStatus, "WARNING");
  assert.ok(summary.checks.some((c) => c.ruleId === "RULE-PWR-GND"));
  assert.ok(summary.checks.some((c) => c.ruleId === "RULE-I2C-PULLUP"));
});

test("10. UART0 TXD0 wired directly to GPS TX (uncrossed) triggers UART crossing WARNING", () => {
  const board = getBoardProfile("esp32-devkitc-v4");
  const summary = evaluateHardwareConnections({
    board,
    edges: [
      makeEdge("uart-bad", "esp32-txd0", "uart-tx", "uart"),
      makeEdge("vcc", "esp32-3v3", "uart-vcc", "power"),
      makeEdge("gnd", "esp32-gnd-l", "uart-gnd", "ground", "0V"),
    ],
  });

  assert.equal(summary.overallStatus, "WARNING");
  assert.ok(summary.checks.some((c) => c.ruleId.startsWith("RULE-UART-CROSS")));
});

test("11. Uncertain schematic edge surfaces UNVERIFIED and never claims PASS", () => {
  const board = getBoardProfile("esp32-devkitc-v4");
  const summary = evaluateHardwareConnections({
    board,
    edges: [
      makeEdge("ambig", "esp32-io21", "ext-sda", "i2c", "3.3V", {
        evidenceSource: "Uncertain",
        confidence: "ambiguous",
      }),
      makeEdge("vcc", "esp32-3v3", "ext-vcc", "power"),
      makeEdge("gnd", "esp32-gnd-l", "ext-gnd", "ground", "0V"),
    ],
    hasExternalI2cPullUps: true,
  });

  assert.ok(summary.checks.some((c) => c.status === "UNVERIFIED"));
  assert.notEqual(summary.overallStatus, "PASS");
});

test("12. Multi-MCU STM32F4 I2C1 AF4 wiring passes cleanly & no-wires state returns UNVERIFIED", () => {
  const stm32 = getBoardProfile("stm32f4-disc1");
  const stmPass = evaluateHardwareConnections({
    board: stm32,
    edges: [
      makeEdge("stm-sda", "stm32-pb7", "ext-sda", "i2c"),
      makeEdge("stm-scl", "stm32-pb6", "ext-scl", "i2c"),
      makeEdge("stm-vcc", "stm32-3v3", "ext-vcc", "power"),
      makeEdge("stm-gnd", "stm32-gnd", "ext-gnd", "ground", "0V"),
    ],
    hasExternalI2cPullUps: true,
    firmwareCode: "GPIO_InitStruct.Alternate = GPIO_AF4_I2C1;",
  });
  assert.equal(stmPass.overallStatus, "PASS");

  const emptyEsp = evaluateHardwareConnections({
    board: getBoardProfile("esp32-devkitc-v4"),
    edges: [],
  });
  assert.equal(emptyEsp.overallStatus, "UNVERIFIED");
});
