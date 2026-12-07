import assert from "node:assert/strict";
import test from "node:test";
import { runDeterministicInvestigation } from "../src/lib/diagnostic-engine/correlator";
import { runReproducibleBenchmarkSuite } from "../src/lib/benchmark-suite";
import { checkRateLimit } from "../src/lib/rate-limit";

const ESP32_HW = {
  manufacturer: "Espressif Systems",
  mcuFamily: "esp32" as const,
  exactModel: "ESP32",
  boardModel: "ESP32-DevKitC-V4",
  cpuArchitecture: "Xtensa LX6",
  framework: "ESP-IDF v5.x",
  toolchain: "xtensa-esp32-elf-gcc",
  documentationVersion: "ESP32 TRM v5.1",
};

test("ESP32 I2C mismatch detects GPIO18/19 vs GPIO21/22 as LIKELY CAUSE", () => {
  const res = runDeterministicInvestigation({
    hardware: ESP32_HW,
    firmwareFiles: [
      {
        filename: "i2c_driver_init.c",
        language: "c",
        content: `#define I2C_SDA_PIN GPIO_NUM_18
#define I2C_SCL_PIN GPIO_NUM_19
i2c_config_t conf = { .sda_io_num = I2C_SDA_PIN, .scl_io_num = I2C_SCL_PIN };`,
      },
    ],
    schematic: {
      filename: "netlist.json",
      fileType: "json",
      connections: [
        { id: "1", component: "BME280", pin: "SDA", mcuGpioOrPin: "GPIO21", evidence: "Net SDA", confidence: "high" },
        { id: "2", component: "BME280", pin: "SCL", mcuGpioOrPin: "GPIO22", evidence: "Net SCL", confidence: "high" },
      ],
    },
    errorScreenshots: [],
    errorLogs: [
      { id: "l1", sourceLabel: "UART0", content: "E (412) sensor_task: I2C communication timeout (ESP_ERR_TIMEOUT)" },
    ],
  });

  assert.equal(res.findings[0]?.status, "LIKELY CAUSE");
  assert.match(res.problemSummary, /I2C GPIO configuration mismatch/i);
  assert.match(res.recommendedPatch?.afterCode ?? "", /GPIO_NUM_21|GPIO21/);
  assert.notEqual(res.recommendedPatch?.afterCode, res.recommendedPatch?.beforeCode);
  assert.equal(res.agentTrace.length, 8);
  assert.ok(res.guidedDebugging.length >= 3);
});

test("Partial evidence (firmware + logs without schematic) flags missing schematic and INSUFFICIENT EVIDENCE", () => {
  const res = runDeterministicInvestigation({
    hardware: ESP32_HW,
    firmwareFiles: [
      {
        filename: "main.c",
        language: "c",
        content: "i2c_config_t conf = { .sda_io_num = GPIO_NUM_21, .scl_io_num = GPIO_NUM_22 };",
      },
    ],
    errorScreenshots: [],
    errorLogs: [
      { id: "l1", sourceLabel: "UART0", content: "I2C communication timeout (ESP_ERR_TIMEOUT)" },
    ],
  });

  assert.ok(res.missingEvidenceAlerts.some((a) => a.missingCategory === "schematic"));
  assert.equal(res.findings[0]?.status, "INSUFFICIENT EVIDENCE");
});

test("Logs-only partial submission works without crashing and classifies timeout", () => {
  const res = runDeterministicInvestigation({
    hardware: ESP32_HW,
    firmwareFiles: [],
    errorScreenshots: [],
    errorLogs: [
      { id: "l1", sourceLabel: "Serial", content: "E (412) i2c: I2C communication timeout" },
    ],
  });

  assert.ok(res.errorClassification.includes("Communication / Bus Timeout"));
  assert.ok(res.missingEvidenceAlerts.some((a) => a.missingCategory === "firmware"));
  assert.ok(res.missingEvidenceAlerts.some((a) => a.missingCategory === "schematic"));
});

test("ESP32 single-line struct catches input-only GPIO34 assignment", () => {
  const res = runDeterministicInvestigation({
    hardware: ESP32_HW,
    firmwareFiles: [
      {
        filename: "bus.c",
        language: "c",
        content: "i2c_config_t conf = { .sda_io_num = GPIO_NUM_34, .scl_io_num = GPIO_NUM_22 };",
      },
    ],
    schematic: {
      filename: "sch.json",
      fileType: "json",
      connections: [
        { id: "1", component: "Sensor", pin: "SDA", mcuGpioOrPin: "GPIO34", evidence: "Net", confidence: "high" },
        { id: "2", component: "Sensor", pin: "SCL", mcuGpioOrPin: "GPIO22", evidence: "Net", confidence: "high" },
      ],
    },
    errorScreenshots: [],
    errorLogs: [],
  });

  assert.equal(res.findings[0]?.status, "POSSIBLE CAUSE");
  assert.match(res.findings[0]?.observation ?? "", /input-only/i);
});

test("Reproducible benchmark suite passes 6/6 fixtures with zero false over-confirmations", () => {
  const suite = runReproducibleBenchmarkSuite();
  const periscope = suite.approaches[2];
  assert.equal(suite.totalFixtures, 6);
  assert.equal(periscope?.rootCauseAccuracyPct, 100);
  assert.equal(periscope?.falseOverconfirmationCount, 0);
  assert.equal(periscope?.evidenceTraceabilityPct, 100);
});

test("Rate limiter enforces sliding-window threshold", () => {
  const req = new Request("http://localhost/api/test", {
    headers: { "x-forwarded-for": "203.0.113.42" },
  });
  const first = checkRateLimit(req, "unit-test", 2, 60_000);
  const second = checkRateLimit(req, "unit-test", 2, 60_000);
  const third = checkRateLimit(req, "unit-test", 2, 60_000);

  assert.equal(first.allowed, true);
  assert.equal(second.allowed, true);
  assert.equal(third.allowed, false);
  assert.ok(third.retryAfterSec >= 1);
});
