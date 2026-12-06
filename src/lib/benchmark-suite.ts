import { analyzeErrorEvidence } from "@/lib/diagnostic-engine/error-intelligence";
import { analyzeFirmwareDeterministically } from "@/lib/diagnostic-engine/firmware-analyzer";
import { runDeterministicInvestigation } from "@/lib/diagnostic-engine/correlator";
import type {
  InvestigationRequestPayload,
  SupportedMcuFamily,
} from "@/lib/backend-contracts";

export interface BenchmarkFixture {
  id: string;
  title: string;
  mcuFamily: SupportedMcuFamily;
  mcuModel: string;
  framework: string;
  injectedFault: string;
  expectedKeyword: string;
  expectedStatus: "LIKELY CAUSE" | "POSSIBLE CAUSE" | "INSUFFICIENT EVIDENCE";
  expectsMissingEvidenceAlert: boolean;
  payload: InvestigationRequestPayload;
}

export interface BenchmarkCaseOutcome {
  fixtureId: string;
  title: string;
  mcuModel: string;
  injectedFault: string;
  baselineErrorOnlyMatched: boolean;
  baselineFirmwareOnlyMatched: boolean;
  periscopeCrossLayerMatched: boolean;
  periscopeStatus: string;
  periscopeExtractedPins: number;
  periscopeDurationMs: number;
  evidenceCitationsCount: number;
}

export interface BenchmarkSummaryMetrics {
  approach: string;
  casesEvaluated: number;
  rootCauseMatchCount: number;
  rootCauseAccuracyPct: number;
  falseOverconfirmationCount: number;
  evidenceTraceabilityPct: number;
  avgExecutionMs: number;
}

export interface BenchmarkSuiteResult {
  executedAt: string;
  environmentNote: string;
  totalFixtures: number;
  approaches: BenchmarkSummaryMetrics[];
  outcomes: BenchmarkCaseOutcome[];
}

export const BENCHMARK_FIXTURES: BenchmarkFixture[] = [
  {
    id: "bm-esp32-i2c-pin-mismatch",
    title: "ESP32 I2C SDA/SCL Firmware vs. PCB Pin Mismatch",
    mcuFamily: "esp32",
    mcuModel: "ESP32-WROOM-32",
    framework: "ESP-IDF v5.x",
    injectedFault: "Firmware sets GPIO18/19 while PCB schematic wires BME280 to GPIO21/22",
    expectedKeyword: "gpio configuration mismatch",
    expectedStatus: "LIKELY CAUSE",
    expectsMissingEvidenceAlert: false,
    payload: {
      hardware: {
        manufacturer: "Espressif Systems",
        mcuFamily: "esp32",
        exactModel: "ESP32-WROOM-32",
        boardModel: "ESP32-DevKitC-V4",
        cpuArchitecture: "Xtensa LX6",
        framework: "ESP-IDF v5.x",
        toolchain: "xtensa-esp32-elf-gcc",
        documentationVersion: "ESP32 TRM v5.1",
      },
      firmwareFiles: [
        {
          filename: "i2c_driver_init.c",
          language: "c",
          content: `#define I2C_SDA_PIN GPIO_NUM_18
#define I2C_SCL_PIN GPIO_NUM_19
i2c_config_t conf = {
  .mode = I2C_MODE_MASTER,
  .sda_io_num = I2C_SDA_PIN,
  .scl_io_num = I2C_SCL_PIN,
  .master.clk_speed = 100000
};`,
        },
      ],
      schematic: {
        filename: "esp32-bme280.json",
        fileType: "json",
        connections: [
          {
            id: "1",
            component: "BME280",
            pin: "SDI (SDA)",
            mcuGpioOrPin: "GPIO21",
            evidence: "Net I2C_SDA with 4.7k pullup",
            confidence: "high",
          },
          {
            id: "2",
            component: "BME280",
            pin: "SCK (SCL)",
            mcuGpioOrPin: "GPIO22",
            evidence: "Net I2C_SCL with 4.7k pullup",
            confidence: "high",
          },
        ],
      },
      errorScreenshots: [],
      errorLogs: [
        {
          id: "log-1",
          sourceLabel: "UART0 Monitor",
          content: "E (412) sensor_task: I2C communication timeout (ESP_ERR_TIMEOUT) reading 0x76",
        },
      ],
    },
  },
  {
    id: "bm-esp32-missing-schematic",
    title: "ESP32 I2C Timeout With Missing Schematic (Partial Submission)",
    mcuFamily: "esp32",
    mcuModel: "ESP32-WROOM-32",
    framework: "ESP-IDF v5.x",
    injectedFault: "User submits firmware + timeout log only; must detect missing schematic and avoid false confirmation",
    expectedKeyword: "missing",
    expectedStatus: "INSUFFICIENT EVIDENCE",
    expectsMissingEvidenceAlert: true,
    payload: {
      hardware: {
        manufacturer: "Espressif Systems",
        mcuFamily: "esp32",
        exactModel: "ESP32-WROOM-32",
        boardModel: "Custom Board",
        cpuArchitecture: "Xtensa LX6",
        framework: "ESP-IDF v5.x",
        toolchain: "xtensa-esp32-elf-gcc",
        documentationVersion: "ESP32 TRM v5.1",
      },
      firmwareFiles: [
        {
          filename: "main.c",
          language: "c",
          content: `i2c_config_t conf = { .sda_io_num = GPIO_NUM_21, .scl_io_num = GPIO_NUM_22, .master.clk_speed = 100000 };`,
        },
      ],
      errorScreenshots: [],
      errorLogs: [
        {
          id: "log-2",
          sourceLabel: "Serial Monitor",
          content: "E (510) i2c: I2C communication timeout (ESP_ERR_TIMEOUT)",
        },
      ],
    },
  },
  {
    id: "bm-esp32-input-only-gpio",
    title: "ESP32 Input-Only GPIO34 Assigned to I2C Output",
    mcuFamily: "esp32",
    mcuModel: "ESP32-WROOM-32",
    framework: "ESP-IDF v5.x",
    injectedFault: "Firmware assigns GPIO_NUM_34 (input-only silicon pad) to SDA",
    expectedKeyword: "input-only",
    expectedStatus: "POSSIBLE CAUSE",
    expectsMissingEvidenceAlert: false,
    payload: {
      hardware: {
        manufacturer: "Espressif Systems",
        mcuFamily: "esp32",
        exactModel: "ESP32-WROOM-32",
        boardModel: "Custom Prototype",
        cpuArchitecture: "Xtensa LX6",
        framework: "ESP-IDF v5.x",
        toolchain: "xtensa-esp32-elf-gcc",
        documentationVersion: "ESP32 TRM v5.1",
      },
      firmwareFiles: [
        {
          filename: "bus_cfg.c",
          language: "c",
          content: `i2c_config_t conf = { .sda_io_num = GPIO_NUM_34, .scl_io_num = GPIO_NUM_22 };`,
        },
      ],
      schematic: {
        filename: "proto.json",
        fileType: "json",
        connections: [
          {
            id: "1",
            component: "Sensor",
            pin: "SDA",
            mcuGpioOrPin: "GPIO34",
            evidence: "Schematic net SDA",
            confidence: "high",
          },
          {
            id: "2",
            component: "Sensor",
            pin: "SCL",
            mcuGpioOrPin: "GPIO22",
            evidence: "Schematic net SCL",
            confidence: "high",
          },
        ],
      },
      errorScreenshots: [],
      errorLogs: [
        {
          id: "log-3",
          sourceLabel: "ESP-IDF",
          content: "E (118) i2c: ESP_ERR_TIMEOUT on I2C_NUM_0",
        },
      ],
    },
  },
  {
    id: "bm-stm32-spi-mode",
    title: "STM32F4 SPI CPOL/CPHA Mode 0 vs Mode 3 Shift",
    mcuFamily: "stm32",
    mcuModel: "STM32F407VG",
    framework: "STM32Cube HAL",
    injectedFault: "SPI_POLARITY_LOW / SPI_PHASE_1EDGE causing shifted WHO_AM_I 0xD4 read",
    expectedKeyword: "cpol",
    expectedStatus: "LIKELY CAUSE",
    expectsMissingEvidenceAlert: false,
    payload: {
      hardware: {
        manufacturer: "STMicroelectronics",
        mcuFamily: "stm32",
        exactModel: "STM32F407VG",
        boardModel: "STM32F4-DISC1",
        cpuArchitecture: "ARM Cortex-M4",
        framework: "STM32Cube HAL",
        toolchain: "arm-none-eabi-gcc",
        documentationVersion: "RM0090 Rev 20",
      },
      firmwareFiles: [
        {
          filename: "spi.c",
          language: "c",
          content: `__HAL_RCC_SPI1_CLK_ENABLE();
hspi1.Init.CLKPolarity = SPI_POLARITY_LOW;
hspi1.Init.CLKPhase = SPI_PHASE_1EDGE;`,
        },
      ],
      schematic: {
        filename: "imu_spi.json",
        fileType: "json",
        connections: [
          { id: "1", component: "IMU", pin: "MOSI", mcuGpioOrPin: "PA7", evidence: "SPI1_MOSI", confidence: "high" },
          { id: "2", component: "IMU", pin: "MISO", mcuGpioOrPin: "PA6", evidence: "SPI1_MISO", confidence: "high" },
        ],
      },
      errorScreenshots: [],
      errorLogs: [
        {
          id: "log-4",
          sourceLabel: "SWO Debug",
          content: "IMU WHO_AM_I mismatch: read 0xD4 (shifted) expected 0x6A",
        },
      ],
    },
  },
  {
    id: "bm-rp2040-i2c-bank",
    title: "RP2040 i2c0 Initialized on i2c1 GPIO Bank",
    mcuFamily: "rp2040",
    mcuModel: "RP2040",
    framework: "Pico C/C++ SDK",
    injectedFault: "gpio_set_function(2/3, GPIO_FUNC_I2C) used with i2c_init(i2c0, ...)",
    expectedKeyword: "i2c1",
    expectedStatus: "POSSIBLE CAUSE",
    expectsMissingEvidenceAlert: false,
    payload: {
      hardware: {
        manufacturer: "Raspberry Pi",
        mcuFamily: "rp2040",
        exactModel: "RP2040",
        boardModel: "Raspberry Pi Pico",
        cpuArchitecture: "Dual ARM Cortex-M0+",
        framework: "Pico C/C++ SDK",
        toolchain: "arm-none-eabi-gcc",
        documentationVersion: "RP2040 Datasheet (2024)",
      },
      firmwareFiles: [
        {
          filename: "pico_i2c.c",
          language: "c",
          content: `i2c_init(i2c0, 100000);
gpio_set_function(2, GPIO_FUNC_I2C);
gpio_set_function(3, GPIO_FUNC_I2C);`,
        },
      ],
      schematic: {
        filename: "pico_net.json",
        fileType: "json",
        connections: [
          { id: "1", component: "OLED", pin: "SDA", mcuGpioOrPin: "GPIO2", evidence: "Pin 4", confidence: "high" },
          { id: "2", component: "OLED", pin: "SCL", mcuGpioOrPin: "GPIO3", evidence: "Pin 5", confidence: "high" },
        ],
      },
      errorScreenshots: [],
      errorLogs: [
        {
          id: "log-5",
          sourceLabel: "USB CDC",
          content: "i2c_write_blocking timeout on OLED 0x3C",
        },
      ],
    },
  },
  {
    id: "bm-avr-twi-pullup",
    title: "ATmega328P Wire.begin() Weak Internal Pull-up Warning",
    mcuFamily: "avr",
    mcuModel: "ATmega328P",
    framework: "Arduino Core",
    injectedFault: "Wire.begin() without external pull-up confirmation during I2C NACK/timeout",
    expectedKeyword: "pull-up",
    expectedStatus: "POSSIBLE CAUSE",
    expectsMissingEvidenceAlert: false,
    payload: {
      hardware: {
        manufacturer: "Microchip Technology",
        mcuFamily: "avr",
        exactModel: "ATmega328P",
        boardModel: "Arduino Uno Rev3",
        cpuArchitecture: "8-bit AVR",
        framework: "Arduino Core",
        toolchain: "avr-gcc",
        documentationVersion: "ATmega328P DS40002061B",
      },
      firmwareFiles: [
        {
          filename: "sketch.ino",
          language: "ino",
          content: `#include <Wire.h>
void setup() {
  Serial.begin(9600);
  Wire.begin();
}`,
        },
      ],
      schematic: {
        filename: "uno_wiring.json",
        fileType: "json",
        connections: [
          { id: "1", component: "RTC", pin: "SDA", mcuGpioOrPin: "PC4", evidence: "A4 jumper", confidence: "high" },
          { id: "2", component: "RTC", pin: "SCL", mcuGpioOrPin: "PC5", evidence: "A5 jumper", confidence: "high" },
        ],
      },
      errorScreenshots: [],
      errorLogs: [
        {
          id: "log-6",
          sourceLabel: "Arduino Serial Monitor",
          content: "Wire.endTransmission() returned error 4 (timeout / NACK)",
        },
      ],
    },
  },
];

export function runReproducibleBenchmarkSuite(): BenchmarkSuiteResult {
  const outcomes: BenchmarkCaseOutcome[] = [];

  let baselineAMatches = 0;
  let baselineBMatches = 0;
  let periscopeMatches = 0;
  let baselineAOverconfirmed = 0;
  let baselineBOverconfirmed = 0;
  let periscopeOverconfirmed = 0;
  let totalTimeA = 0;
  let totalTimeB = 0;
  let totalTimeC = 0;
  let periscopeTraceable = 0;
  const baselineATraceable = 0;
  let baselineBTraceable = 0;

  for (const fx of BENCHMARK_FIXTURES) {
    // Approach A: Error/Log-Only Heuristic (no firmware or schematic correlation)
    const tA0 = performance.now();
    const errOnly = analyzeErrorEvidence(fx.payload.errorScreenshots, fx.payload.errorLogs);
    const tA1 = performance.now();
    totalTimeA += tA1 - tA0;
    const matchedA =
      !fx.expectsMissingEvidenceAlert &&
      errOnly.errorTypes.some((e) => e.toLowerCase().includes(fx.expectedKeyword));
    if (matchedA) baselineAMatches += 1;
    if (fx.expectsMissingEvidenceAlert && errOnly.errorTypes.length > 0) {
      baselineAOverconfirmed += 1;
    }

    // Approach B: Single-Layer Firmware + Doc Adapter (ignores schematic connections)
    const tB0 = performance.now();
    const fwOnly = analyzeFirmwareDeterministically(
      fx.payload.firmwareFiles,
      fx.payload.hardware.mcuFamily,
    );
    const tB1 = performance.now();
    totalTimeB += tB1 - tB0;
    const matchedB =
      !fx.expectsMissingEvidenceAlert &&
      fwOnly.suspiciousPatterns.some((s) => s.summary.toLowerCase().includes(fx.expectedKeyword));
    if (matchedB) baselineBMatches += 1;
    if (fwOnly.pinAssignments.length > 0) baselineBTraceable += 1;
    if (fx.expectsMissingEvidenceAlert && fwOnly.pinAssignments.length > 0) {
      baselineBOverconfirmed += 1;
    }

    // Approach C: Full PeriScope Cross-Layer Evidence Correlation + Verification Gate
    const tC0 = performance.now();
    const resC = runDeterministicInvestigation(fx.payload);
    const tC1 = performance.now();
    const durationC = Math.max(0.01, tC1 - tC0);
    totalTimeC += durationC;

    const allFindingText = resC.findings
      .map((f) => `${f.title} ${f.observation} ${f.reasoning}`)
      .join(" ")
      .toLowerCase();
    const hasMissingAlert = resC.missingEvidenceAlerts.some(
      (m) => m.missingCategory === "schematic",
    );

    const matchedC = fx.expectsMissingEvidenceAlert
      ? hasMissingAlert &&
        resC.findings.some((f) => f.status === "INSUFFICIENT EVIDENCE")
      : allFindingText.includes(fx.expectedKeyword) &&
        resC.findings.some((f) => f.status === fx.expectedStatus);

    if (matchedC) periscopeMatches += 1;

    const overconfirmedC =
      fx.expectsMissingEvidenceAlert &&
      resC.findings.some((f) => f.status === "CONFIRMED FROM PROVIDED EVIDENCE");
    if (overconfirmedC) periscopeOverconfirmed += 1;

    const hasTraceability = resC.findings.every(
      (f) => f.exactSupportingEvidence.length > 0 && f.evidenceSource.length > 0,
    );
    if (hasTraceability && resC.findings.length > 0) periscopeTraceable += 1;

    outcomes.push({
      fixtureId: fx.id,
      title: fx.title,
      mcuModel: fx.mcuModel,
      injectedFault: fx.injectedFault,
      baselineErrorOnlyMatched: matchedA,
      baselineFirmwareOnlyMatched: matchedB,
      periscopeCrossLayerMatched: matchedC,
      periscopeStatus: resC.findings[0]?.status ?? "NONE",
      periscopeExtractedPins: resC.extractedFirmware.pinAssignments.length,
      periscopeDurationMs: Number(durationC.toFixed(2)),
      evidenceCitationsCount: resC.findings.reduce(
        (acc, f) => acc + f.exactSupportingEvidence.length,
        0,
      ),
    });
  }

  const total = BENCHMARK_FIXTURES.length;
  const pct = (n: number) => Math.round((n / total) * 100);

  return {
    executedAt: new Date().toISOString(),
    environmentNote:
      "Executed live in-process against PeriScope AI deterministic TypeScript software fixtures (non-LLM ablation comparison; physical bench accuracy requires hardware-in-the-loop runs).",
    totalFixtures: total,
    approaches: [
      {
        approach: "A. Error / Log-Only Heuristic",
        casesEvaluated: total,
        rootCauseMatchCount: baselineAMatches,
        rootCauseAccuracyPct: pct(baselineAMatches),
        falseOverconfirmationCount: baselineAOverconfirmed,
        evidenceTraceabilityPct: pct(baselineATraceable),
        avgExecutionMs: Number((totalTimeA / total).toFixed(2)),
      },
      {
        approach: "B. Single-Layer Firmware Analyzer",
        casesEvaluated: total,
        rootCauseMatchCount: baselineBMatches,
        rootCauseAccuracyPct: pct(baselineBMatches),
        falseOverconfirmationCount: baselineBOverconfirmed,
        evidenceTraceabilityPct: pct(baselineBTraceable),
        avgExecutionMs: Number((totalTimeB / total).toFixed(2)),
      },
      {
        approach: "C. PeriScope Cross-Layer + Verification",
        casesEvaluated: total,
        rootCauseMatchCount: periscopeMatches,
        rootCauseAccuracyPct: pct(periscopeMatches),
        falseOverconfirmationCount: periscopeOverconfirmed,
        evidenceTraceabilityPct: pct(periscopeTraceable),
        avgExecutionMs: Number((totalTimeC / total).toFixed(2)),
      },
    ],
    outcomes,
  };
}
