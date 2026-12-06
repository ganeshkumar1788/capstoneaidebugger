import type {
  BusProtocol,
  CopiedErrorLogInput,
  ErrorScreenshotInput,
  ExtractedErrorIntelligence,
} from "@/lib/backend-contracts";

export function analyzeErrorEvidence(
  screenshots: ErrorScreenshotInput[],
  logs: CopiedErrorLogInput[],
): ExtractedErrorIntelligence {
  const rawSnippets: ExtractedErrorIntelligence["rawSnippets"] = [];
  const errorTypes = new Set<string>();
  const detectedProtocols = new Set<BusProtocol>();
  const exceptionCodes = new Set<string>();
  const fileLineReferences: ExtractedErrorIntelligence["fileLineReferences"] = [];

  for (const shot of screenshots) {
    if (shot.extractedText.trim()) {
      rawSnippets.push({
        source: `Screenshot (${shot.ideOrTool}: ${shot.filename})`,
        text: shot.extractedText,
      });
    }
  }

  for (const log of logs) {
    if (log.content.trim()) {
      rawSnippets.push({
        source: log.sourceLabel || "Copied Error Log",
        text: log.content,
      });
    }
  }

  for (const snippet of rawSnippets) {
    const text = snippet.text;

    if (/i2c|twi|sda|scl|0x76|0x77|0x3c/i.test(text)) detectedProtocols.add("I2C");
    if (/spi|mosi|miso|sclk|cpol|cpha|who_am_i/i.test(text)) detectedProtocols.add("SPI");
    if (/uart|serial|baud|rx|tx|framing/i.test(text)) detectedProtocols.add("UART");
    if (/can|twai|flexcan|busoff|bus-off/i.test(text)) detectedProtocols.add("CAN");

    if (/timeout|ESP_ERR_TIMEOUT|HAL_TIMEOUT/i.test(text)) {
      errorTypes.add("Communication / Bus Timeout");
    }
    if (/nack|nak|no ack/i.test(text)) {
      errorTypes.add("Target NACK / Missing Acknowledge");
    }
    if (/mismatch|0xD4|shifted|garbled|corrupt/i.test(text)) {
      errorTypes.add("Protocol Framing / Bit-Shift Anomaly");
    }
    if (/guru meditation|hardfault|panic|backtrace|segfault|abort/i.test(text)) {
      errorTypes.add("Runtime Exception / Hardware Fault");
    }
    if (/error:|undefined reference|undeclared|compile/i.test(text)) {
      errorTypes.add("Compiler / Linker Build Failure");
    }

    const codeMatches = text.match(/\b(ESP_ERR_[A-Z0-9_]+|HAL_[A-Z0-9_]+|CAN_ERR_[A-Z0-9_]+|0x[0-9A-Fa-f]{2,8})\b/g);
    if (codeMatches) {
      for (const code of codeMatches) {
        exceptionCodes.add(code);
      }
    }

    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      const refMatch = line.match(/([A-Za-z0-9_./\\-]+\.(?:c|cpp|h|hpp|ino|py)):(\d+)/);
      if (refMatch?.[1] && refMatch[2]) {
        fileLineReferences.push({
          file: refMatch[1],
          line: Number(refMatch[2]),
          context: line.trim(),
        });
      }
    }
  }

  return {
    errorTypes: Array.from(errorTypes),
    detectedProtocols: Array.from(detectedProtocols),
    exceptionCodes: Array.from(exceptionCodes),
    fileLineReferences,
    rawSnippets,
  };
}
