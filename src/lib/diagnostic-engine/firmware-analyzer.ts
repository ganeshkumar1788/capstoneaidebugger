import type {
  BusProtocol,
  ExtractedFirmwareConfig,
  ExtractedPinAssignment,
  FirmwareCodeInput,
  SupportedMcuFamily,
} from "@/lib/backend-contracts";

function normalizePinToken(raw: string, macros: Record<string, string>): string {
  const trimmed = raw.trim().replace(/[;,)}]+$/g, "").trim();
  if (macros[trimmed]) {
    return normalizePinToken(macros[trimmed]!, {});
  }
  const gpioMatch = trimmed.match(/GPIO_NUM_(\d+)/i);
  if (gpioMatch?.[1]) return `GPIO${gpioMatch[1]}`;
  const pinNumMatch = trimmed.match(/^(\d{1,2})$/);
  if (pinNumMatch?.[1]) return `GPIO${pinNumMatch[1]}`;
  const stmPinMatch = trimmed.match(/GPIO_PIN_(\d+)/i);
  if (stmPinMatch?.[1]) return `PIN_${stmPinMatch[1]}`;
  return trimmed;
}

export function analyzeFirmwareDeterministically(
  files: FirmwareCodeInput[],
  mcuFamily: SupportedMcuFamily,
): ExtractedFirmwareConfig {
  const pinAssignments: ExtractedPinAssignment[] = [];
  const busConfigs: ExtractedFirmwareConfig["busConfigs"] = [];
  const suspiciousPatterns: ExtractedFirmwareConfig["suspiciousPatterns"] = [];

  if (files.length === 0) {
    return {
      languageDetected: "none",
      pinAssignments,
      busConfigs,
      suspiciousPatterns,
    };
  }

  const macroMap: Record<string, string> = {};

  // First pass: collect #define and const pin definitions across files
  for (const file of files) {
    const lines = file.content.split(/\r?\n/);
    for (const line of lines) {
      const defMatch = line.match(/^\s*#define\s+([A-Za-z_][A-Za-z0-9_]*)\s+([^\s/]+)/);
      if (defMatch?.[1] && defMatch[2]) {
        macroMap[defMatch[1]] = defMatch[2];
      }
      const constMatch = line.match(
        /^\s*(?:static\s+)?const\s+(?:int|uint8_t|gpio_num_t|uint)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^;]+);/,
      );
      if (constMatch?.[1] && constMatch[2]) {
        macroMap[constMatch[1]] = constMatch[2].trim();
      }
    }
  }

  for (const file of files) {
    const lines = file.content.split(/\r?\n/);
    const fullText = file.content;

    // Track line-by-line deterministic matches
    lines.forEach((line, idx) => {
      const lineNumber = idx + 1;

      // ESP32 / ESP-IDF I2C struct fields
      const sdaMatch = line.match(/\.sda_io_num\s*=\s*([^,}\n/]+)/);
      if (sdaMatch?.[1]) {
        const assignedPin = normalizePinToken(sdaMatch[1], macroMap);
        pinAssignments.push({
          signalRole: "I2C_SDA",
          busInstance: "I2C_NUM_0",
          assignedPin,
          filePath: file.filename,
          lineNumber,
          rawExpression: line.trim(),
        });
      }

      const sclMatch = line.match(/\.scl_io_num\s*=\s*([^,}\n/]+)/);
      if (sclMatch?.[1]) {
        const assignedPin = normalizePinToken(sclMatch[1], macroMap);
        pinAssignments.push({
          signalRole: "I2C_SCL",
          busInstance: "I2C_NUM_0",
          assignedPin,
          filePath: file.filename,
          lineNumber,
          rawExpression: line.trim(),
        });
      }

      // Wire.begin(sda, scl) in Arduino / ESP32 / RP2040
      const wireBeginMatch = line.match(/Wire\.begin\s*\(\s*([^,)]+)\s*,\s*([^)]+)\)/);
      if (wireBeginMatch?.[1] && wireBeginMatch[2]) {
        pinAssignments.push(
          {
            signalRole: "I2C_SDA",
            busInstance: "Wire",
            assignedPin: normalizePinToken(wireBeginMatch[1], macroMap),
            filePath: file.filename,
            lineNumber,
            rawExpression: line.trim(),
          },
          {
            signalRole: "I2C_SCL",
            busInstance: "Wire",
            assignedPin: normalizePinToken(wireBeginMatch[2], macroMap),
            filePath: file.filename,
            lineNumber,
            rawExpression: line.trim(),
          },
        );
      }

      // ESP32 SPI config
      const mosiMatch = line.match(/\.mosi_io_num\s*=\s*([^,\n/]+)/);
      if (mosiMatch?.[1]) {
        pinAssignments.push({
          signalRole: "SPI_MOSI",
          busInstance: "SPI_HOST",
          assignedPin: normalizePinToken(mosiMatch[1], macroMap),
          filePath: file.filename,
          lineNumber,
          rawExpression: line.trim(),
        });
      }
      const misoMatch = line.match(/\.miso_io_num\s*=\s*([^,\n/]+)/);
      if (misoMatch?.[1]) {
        pinAssignments.push({
          signalRole: "SPI_MISO",
          busInstance: "SPI_HOST",
          assignedPin: normalizePinToken(misoMatch[1], macroMap),
          filePath: file.filename,
          lineNumber,
          rawExpression: line.trim(),
        });
      }
      const sclkMatch = line.match(/\.sclk_io_num\s*=\s*([^,\n/]+)/);
      if (sclkMatch?.[1]) {
        pinAssignments.push({
          signalRole: "SPI_SCLK",
          busInstance: "SPI_HOST",
          assignedPin: normalizePinToken(sclkMatch[1], macroMap),
          filePath: file.filename,
          lineNumber,
          rawExpression: line.trim(),
        });
      }

      // RP2040 Pico SDK gpio_set_function(pin, GPIO_FUNC_I2C | UART | SPI)
      const rpFuncMatch = line.match(
        /gpio_set_function\s*\(\s*([^,]+)\s*,\s*(GPIO_FUNC_(?:I2C|UART|SPI))\s*\)/,
      );
      if (rpFuncMatch?.[1] && rpFuncMatch[2]) {
        const pinNum = normalizePinToken(rpFuncMatch[1], macroMap);
        const fn = rpFuncMatch[2];
        const protoRole =
          fn === "GPIO_FUNC_I2C"
            ? "I2C_PIN"
            : fn === "GPIO_FUNC_UART"
              ? "UART_PIN"
              : "SPI_PIN";
        pinAssignments.push({
          signalRole: protoRole,
          busInstance: mcuFamily === "rp2040" ? "IO_BANK0" : "GPIO_FUNC",
          assignedPin: pinNum,
          filePath: file.filename,
          lineNumber,
          rawExpression: line.trim(),
        });
      }

      // RP2040 i2c_init / uart_init detection
      const rpInitMatch = line.match(/(i2c_init|uart_init)\s*\(\s*(i2c0|i2c1|uart0|uart1)\s*,\s*([^)]+)\)/);
      if (rpInitMatch?.[1] && rpInitMatch[2] && rpInitMatch[3]) {
        const instance = rpInitMatch[2];
        const proto: BusProtocol = instance.startsWith("i2c") ? "I2C" : "UART";
        busConfigs.push({
          protocol: proto,
          instance,
          parameters: { rate: rpInitMatch[3].trim() },
          filePath: file.filename,
          lineNumber,
        });
      }

      // STM32 HAL SPI CPOL / CPHA
      const cpolMatch = line.match(/\.CLKPolarity\s*=\s*(SPI_POLARITY_[A-Z]+)/);
      if (cpolMatch?.[1]) {
        busConfigs.push({
          protocol: "SPI",
          instance: "STM32_SPI",
          parameters: { CLKPolarity: cpolMatch[1] },
          filePath: file.filename,
          lineNumber,
        });
      }
      const cphaMatch = line.match(/\.CLKPhase\s*=\s*(SPI_PHASE_[A-Z0-9_]+)/);
      if (cphaMatch?.[1]) {
        const existingSpi = busConfigs.find(
          (b) => b.protocol === "SPI" && b.filePath === file.filename,
        );
        if (existingSpi) {
          existingSpi.parameters.CLKPhase = cphaMatch[1];
        } else {
          busConfigs.push({
            protocol: "SPI",
            instance: "STM32_SPI",
            parameters: { CLKPhase: cphaMatch[1] },
            filePath: file.filename,
            lineNumber,
          });
        }
      }

      // Clock speed / baud extraction
      const clkMatch = line.match(/\.clk_speed\s*=\s*([0-9_]+|[A-Za-z0-9_]+)/);
      if (clkMatch?.[1]) {
        busConfigs.push({
          protocol: "I2C",
          instance: "I2C_MASTER",
          parameters: { clk_speed_hz: clkMatch[1] },
          filePath: file.filename,
          lineNumber,
        });
      }

      const serialBaud = line.match(/Serial\d*\.begin\s*\(\s*(\d+)\s*\)/);
      if (serialBaud?.[1]) {
        busConfigs.push({
          protocol: "UART",
          instance: "Serial",
          parameters: { baudRate: serialBaud[1] },
          filePath: file.filename,
          lineNumber,
        });
      }
    });

    // Family-specific structural checks across whole file
    if (mcuFamily === "esp32") {
      for (const pa of pinAssignments) {
        if (pa.filePath !== file.filename) continue;
        const pinDigits = pa.assignedPin.match(/GPIO(\d+)/)?.[1];
        const num = pinDigits ? Number(pinDigits) : -1;
        if (num >= 34 && num <= 39) {
          suspiciousPatterns.push({
            summary: `${pa.assignedPin} is input-only on original ESP32 silicon and cannot drive ${pa.signalRole} output/open-drain.`,
            filePath: file.filename,
            lineNumber: pa.lineNumber,
          });
        } else if (num >= 6 && num <= 11) {
          suspiciousPatterns.push({
            summary: `${pa.assignedPin} is typically connected to internal SPI flash on ESP32 modules.`,
            filePath: file.filename,
            lineNumber: pa.lineNumber,
          });
        }
      }
    }

    if (mcuFamily === "stm32" && /HAL_I2C_|HAL_SPI_/.test(fullText)) {
      const hasRccEnable = /__HAL_RCC_[A-Z0-9]+_CLK_ENABLE\s*\(/.test(fullText);
      if (!hasRccEnable) {
        suspiciousPatterns.push({
          summary:
            "STM32 HAL peripheral calls detected without an observed __HAL_RCC_*_CLK_ENABLE() macro in this source file (verify clock gating in MSP init).",
          filePath: file.filename,
          lineNumber: 1,
        });
      }
    }

    if (mcuFamily === "rp2040") {
      const usesI2c0 = /\bi2c0\b/.test(fullText);
      const usesI2c1 = /\bi2c1\b/.test(fullText);
      for (const pa of pinAssignments) {
        if (pa.filePath !== file.filename || pa.signalRole !== "I2C_PIN") continue;
        const gpioNum = Number(pa.assignedPin.replace("GPIO", ""));
        if (!Number.isNaN(gpioNum)) {
          const belongsToI2c0 = Math.floor(gpioNum / 2) % 2 === 0;
          if (usesI2c0 && !usesI2c1 && !belongsToI2c0) {
            suspiciousPatterns.push({
              summary: `RP2040 GPIO${gpioNum} maps to hardware block i2c1 per Table 279, while firmware initializes i2c0.`,
              filePath: file.filename,
              lineNumber: pa.lineNumber,
            });
          } else if (usesI2c1 && !usesI2c0 && belongsToI2c0) {
            suspiciousPatterns.push({
              summary: `RP2040 GPIO${gpioNum} maps to hardware block i2c0 per Table 279, while firmware initializes i2c1.`,
              filePath: file.filename,
              lineNumber: pa.lineNumber,
            });
          }
        }
      }
    }

    if (mcuFamily === "avr" && /Wire\.begin\s*\(\s*\)/.test(fullText)) {
      suspiciousPatterns.push({
        summary:
          "AVR Wire.begin() uses fixed hardware TWI pins (PC4/A4 SDA, PC5/A5 SCL on ATmega328P) and relies on weak internal pull-ups unless external 4.7kΩ resistors are populated.",
        filePath: file.filename,
        lineNumber: 1,
      });
    }
  }

  return {
    languageDetected: files[0]?.language ?? "c",
    pinAssignments,
    busConfigs,
    suspiciousPatterns,
  };
}
