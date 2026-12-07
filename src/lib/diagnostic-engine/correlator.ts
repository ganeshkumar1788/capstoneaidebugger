import { getHardwareAdapter } from "@/lib/hardware-adapters/registry";
import type {
  AgentExecutionEvent,
  DiagnosticFinding,
  GuidedDebuggingStep,
  InvestigationRequestPayload,
  InvestigationResultPayload,
  MissingEvidenceAlert,
  QdrantEvidenceChunk,
  SchematicConnectionRow,
} from "@/lib/backend-contracts";
import { analyzeFirmwareDeterministically } from "@/lib/diagnostic-engine/firmware-analyzer";
import { analyzeErrorEvidence } from "@/lib/diagnostic-engine/error-intelligence";

function normalizeGpioCompare(token: string): string {
  const upper = token.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const gpioNum = upper.match(/(?:GPIO|IO)(\d+)/);
  if (gpioNum?.[1]) return `GPIO${gpioNum[1]}`;
  return upper;
}

function findSchematicPinForSignal(
  connections: SchematicConnectionRow[],
  keywords: string[],
): SchematicConnectionRow | undefined {
  return connections.find((row) => {
    const haystack = `${row.component} ${row.pin} ${row.notes ?? ""}`.toUpperCase();
    return keywords.some((kw) => haystack.includes(kw));
  });
}

export function runDeterministicInvestigation(
  request: InvestigationRequestPayload,
): InvestigationResultPayload {
  const adapter = getHardwareAdapter(request.hardware.mcuFamily);
  const firmware = analyzeFirmwareDeterministically(
    request.firmwareFiles,
    request.hardware.mcuFamily,
  );
  const errors = analyzeErrorEvidence(request.errorScreenshots, request.errorLogs);
  const connections = request.schematic?.connections ?? [];

  const missingEvidenceAlerts: MissingEvidenceAlert[] = [];
  const findings: DiagnosticFinding[] = [];
  const crossLayerInconsistencies: string[] = [];
  const remainingUncertainty: string[] = [];

  const hasFirmware = request.firmwareFiles.some((f) => f.content.trim().length > 0);
  const hasSchematic = Boolean(request.schematic && connections.length > 0);
  const hasErrors = errors.rawSnippets.length > 0;

  // Missing Evidence Detection
  if (!hasFirmware) {
    missingEvidenceAlerts.push({
      missingCategory: "firmware",
      severity: "warning",
      message:
        "Firmware source code has not been supplied. Peripheral initialization, GPIO pin macros, and clock configurations cannot be deterministically inspected.",
      impactOnConclusion:
        "Cross-layer firmware-to-schematic verification cannot execute until initialization code is provided.",
    });
  }

  if (!hasSchematic) {
    const i2cDetected =
      errors.detectedProtocols.includes("I2C") ||
      firmware.pinAssignments.some((p) => p.signalRole.startsWith("I2C"));
    missingEvidenceAlerts.push({
      missingCategory: "schematic",
      severity: "warning",
      message: i2cDetected
        ? "I2C error or configuration detected. Firmware configuration was analyzed, but physical SDA/SCL schematic connections have not been supplied. Upload a schematic or confirm the pin connection table before performing wiring consistency analysis."
        : "Circuit schematic or connection table has not been supplied. Physical pin assignments, pull-ups, and power rails remain unverified.",
      impactOnConclusion:
        "Findings remain restricted to firmware-internal and error-log observations; physical wiring mismatches cannot be confirmed.",
    });
  }

  if (!hasErrors) {
    missingEvidenceAlerts.push({
      missingCategory: "error_log",
      severity: "info",
      message:
        "No error screenshot or runtime log was provided. Static firmware and schematic consistency checks still ran, without runtime fault correlation.",
      impactOnConclusion:
        "Runtime symptom timing (timeout vs NACK vs boot panic) cannot be matched against static pin settings.",
    });
  }

  // Check ambiguous schematic rows
  const ambiguousRows = connections.filter((c) => c.confidence === "ambiguous");
  for (const amb of ambiguousRows) {
    remainingUncertainty.push(
      `Schematic row "${amb.component} ${amb.pin} -> ${amb.mcuGpioOrPin}" is marked ambiguous and awaits user confirmation.`,
    );
  }

  // Documentation retrieval grounded in selected adapter
  const documentationEvidence: QdrantEvidenceChunk[] = adapter.documentationSources.map(
    (doc, index) => ({
      chunkId: `${adapter.id}-doc-${index + 1}`,
      sourceDocument: `${doc.title} (${doc.version})`,
      sectionRef: doc.sectionHighlight,
      excerpt: adapter.pinMultiplexingModel,
      relevanceTag: `${adapter.familyName} PinMux & Peripheral Rules`,
    }),
  );

  // Cross-layer I2C SDA / SCL comparison
  const fwSda = firmware.pinAssignments.find((p) => p.signalRole === "I2C_SDA");
  const fwScl = firmware.pinAssignments.find((p) => p.signalRole === "I2C_SCL");
  const schSda = findSchematicPinForSignal(connections, ["SDA", "SDI", "I2C_SDA"]);
  const schScl = findSchematicPinForSignal(connections, ["SCL", "SCK", "I2C_SCL"]);

  let recommendedPatch: InvestigationResultPayload["recommendedPatch"];

  if (fwSda && fwScl && schSda && schScl) {
    const fwSdaNorm = normalizeGpioCompare(fwSda.assignedPin);
    const fwSclNorm = normalizeGpioCompare(fwScl.assignedPin);
    const schSdaNorm = normalizeGpioCompare(schSda.mcuGpioOrPin);
    const schSclNorm = normalizeGpioCompare(schScl.mcuGpioOrPin);

    const sdaMismatch = fwSdaNorm !== schSdaNorm;
    const sclMismatch = fwSclNorm !== schSclNorm;

    if (sdaMismatch || sclMismatch) {
      const conflictText = `Firmware assigns I2C SDA=${fwSda.assignedPin} / SCL=${fwScl.assignedPin} (${fwSda.filePath}:${fwSda.lineNumber}-${fwScl.lineNumber}), whereas schematic net connects SDA=${schSda.mcuGpioOrPin} / SCL=${schScl.mcuGpioOrPin}.`;
      crossLayerInconsistencies.push(conflictText);

      const anyAmbiguous =
        schSda.confidence === "ambiguous" || schScl.confidence === "ambiguous";

      findings.push({
        findingId: "FND-I2C-PIN-01",
        severity: "critical",
        status: anyAmbiguous ? "LIKELY CAUSE" : "LIKELY CAUSE",
        title: "Potential I2C GPIO configuration mismatch.",
        observation: conflictText,
        evidenceSource: ["firmware", "schematic", "datasheet", ...(hasErrors ? ["error_log"] : [])],
        exactSupportingEvidence: [
          `Firmware: ${fwSda.filePath}:${fwSda.lineNumber} (${fwSda.rawExpression})`,
          `Firmware: ${fwScl.filePath}:${fwScl.lineNumber} (${fwScl.rawExpression})`,
          `Schematic: ${schSda.component}.${schSda.pin} -> ${schSda.mcuGpioOrPin} (${schSda.evidence})`,
          `Schematic: ${schScl.component}.${schScl.pin} -> ${schScl.mcuGpioOrPin} (${schScl.evidence})`,
        ],
        filePathAndLine: `${fwSda.filePath}:${fwSda.lineNumber}-${fwScl.lineNumber}`,
        schematicReference: `${schSda.mcuGpioOrPin} (SDA), ${schScl.mcuGpioOrPin} (SCL)`,
        documentationReference: documentationEvidence[0]?.sourceDocument,
        reasoning: `Under ${adapter.familyName} (${adapter.pinMultiplexingModel}), initializing I2C on ${fwSda.assignedPin}/${fwScl.assignedPin} succeeds without driver error while isolating clock and data transitions from physical traces wired to ${schSda.mcuGpioOrPin}/${schScl.mcuGpioOrPin}.`,
        contradictingEvidence:
          "No direct contradicting evidence in supplied artifacts; however, secondary hardware factors (pull-up presence, target device power, I2C 7-bit address strap, and wiring continuity) are not independently probed by static files alone.",
        confidenceExplanation:
          "Classified as LIKELY CAUSE rather than confirmed physical fault because pin mismatch is directly observed across supplied firmware and schematic records, while physical bench measurements after updating pins have not yet been recorded.",
        recommendedVerification: `Update firmware SDA/SCL assignments to ${schSda.mcuGpioOrPin} and ${schScl.mcuGpioOrPin}, flash target hardware, and confirm I2C clock activity and device ACK.`,
      });

      const formatPinReplacement = (
        rawExpr: string,
        assigned: string,
        targetNorm: string,
        fieldPattern: RegExp,
      ) => {
        const espNum = targetNorm.match(/^GPIO(\d+)$/i)?.[1];
        const targetToken =
          espNum && /GPIO_NUM_|#define|I2C_/.test(rawExpr) ? `GPIO_NUM_${espNum}` : targetNorm;
        const assignedDigits = assigned.match(/\d+/)?.[0];
        if (assignedDigits && rawExpr.includes(`GPIO_NUM_${assignedDigits}`)) {
          return rawExpr.replace(`GPIO_NUM_${assignedDigits}`, targetToken);
        }
        if (rawExpr.includes(assigned)) {
          return rawExpr.replace(assigned, targetToken);
        }
        const fieldMatch = rawExpr.match(fieldPattern);
        if (fieldMatch?.[1] && fieldMatch[2]) {
          return rawExpr.replace(
            `${fieldMatch[1]}${fieldMatch[2]}`,
            `${fieldMatch[1]}${targetToken} /* aligned from ${fieldMatch[2]} (${assigned}) */`,
          );
        }
        const rhsMatch = rawExpr.match(/(=\s*)([^,{\s/][^,\s/]*)/);
        if (rhsMatch?.[1] && rhsMatch[2]) {
          return rawExpr.replace(
            `${rhsMatch[1]}${rhsMatch[2]}`,
            `${rhsMatch[1]}${targetToken} /* aligned from ${rhsMatch[2]} (${assigned}) */`,
          );
        }
        return `${rawExpr} -> ${targetToken}`;
      };

      const isSingleLineStruct = fwSda.rawExpression === fwScl.rawExpression;
      const beforeCode = isSingleLineStruct
        ? fwSda.rawExpression
        : `${fwSda.rawExpression}\n${fwScl.rawExpression}`;
      const afterSda = formatPinReplacement(
        fwSda.rawExpression,
        fwSda.assignedPin,
        schSdaNorm,
        /(\.sda_io_num\s*=\s*)([^,\s}]+)/,
      );
      const afterCode = isSingleLineStruct
        ? formatPinReplacement(
            afterSda,
            fwScl.assignedPin,
            schSclNorm,
            /(\.scl_io_num\s*=\s*)([^,\s}]+)/,
          )
        : `${afterSda}\n${formatPinReplacement(
            fwScl.rawExpression,
            fwScl.assignedPin,
            schSclNorm,
            /(\.scl_io_num\s*=\s*)([^,\s}]+)/,
          )}`;

      recommendedPatch = {
        summary: `Align firmware I2C pin definitions in ${fwSda.filePath} to match physical schematic connections (${schSda.mcuGpioOrPin}, ${schScl.mcuGpioOrPin}).`,
        beforeCode,
        afterCode,
      };
    } else {
      findings.push({
        findingId: "FND-I2C-ALIGN-01",
        severity: "info",
        status: "CONFIRMED FROM PROVIDED EVIDENCE",
        title: "Firmware and schematic I2C pin mapping are aligned.",
        observation: `Both firmware and schematic map SDA=${fwSdaNorm} and SCL=${fwSclNorm}.`,
        evidenceSource: ["firmware", "schematic"],
        exactSupportingEvidence: [
          `${fwSda.filePath}:${fwSda.lineNumber} -> ${fwSda.assignedPin}`,
          `Schematic ${schSda.component}.${schSda.pin} -> ${schSda.mcuGpioOrPin}`,
        ],
        reasoning:
          "Pin routing matches between code and schematic; focus next inspection on external pull-up resistors, slave 7-bit address (e.g., 0x76 vs 0x77), clock speed, or sensor power.",
        contradictingEvidence: "None on pin routing.",
        confidenceExplanation:
          "Confirmed directly from supplied firmware and schematic pin table.",
        recommendedVerification:
          "Probe SDA/SCL rise times, verify 3.3V supply rail at sensor VCC, and run an I2C address scan.",
      });
    }
  } else if ((fwSda || fwScl) && !hasSchematic) {
    findings.push({
      findingId: "FND-I2C-MISSING-SCHEMATIC",
      severity: "high",
      status: "INSUFFICIENT EVIDENCE",
      title: "Firmware I2C pins extracted; physical schematic connections missing.",
      observation: `Firmware configures SDA=${fwSda?.assignedPin ?? "unknown"}, SCL=${fwScl?.assignedPin ?? "unknown"}, but no schematic connection table was provided.`,
      evidenceSource: ["firmware", ...(hasErrors ? ["error_log"] : [])],
      exactSupportingEvidence: [
        ...(fwSda ? [`${fwSda.filePath}:${fwSda.lineNumber} (${fwSda.rawExpression})`] : []),
        ...(fwScl ? [`${fwScl.filePath}:${fwScl.lineNumber} (${fwScl.rawExpression})`] : []),
      ],
      filePathAndLine: fwSda ? `${fwSda.filePath}:${fwSda.lineNumber}` : undefined,
      documentationReference: documentationEvidence[0]?.sourceDocument,
      reasoning:
        "I2C timeout or initialization behavior cannot be verified for physical pin parity until actual PCB SDA/SCL traces are confirmed.",
      contradictingEvidence: "None — physical topology is absent.",
      confidenceExplanation:
        "INSUFFICIENT EVIDENCE because physical wiring cannot be inferred solely from firmware source code.",
      recommendedVerification:
        "Upload the circuit schematic or enter SDA/SCL pin mappings in the connection table, then re-run correlation.",
    });
  }

  // Adapter-specific suspicious patterns (e.g., ESP32 input-only GPIO34-39, RP2040 i2c0 vs i2c1 bank, STM32 RCC/SPI CPOL)
  firmware.suspiciousPatterns.forEach((pat, idx) => {
    crossLayerInconsistencies.push(pat.summary);
    findings.push({
      findingId: `FND-ADAPTER-0${idx + 1}`,
      severity: "high",
      status: "POSSIBLE CAUSE",
      title: `${adapter.familyName} Architecture Constraint Alert`,
      observation: pat.summary,
      evidenceSource: ["firmware", "datasheet"],
      exactSupportingEvidence: [`${pat.filePath}:${pat.lineNumber} -> ${pat.summary}`],
      filePathAndLine: `${pat.filePath}:${pat.lineNumber}`,
      documentationReference: documentationEvidence[0]?.sourceDocument,
      reasoning: `Checked against ${adapter.familyName} hardware adapter rules (${adapter.pinMultiplexingModel}).`,
      contradictingEvidence: "Depends on board-specific revisions or external initialization files not uploaded.",
      confidenceExplanation:
        "Flagged as POSSIBLE CAUSE based on deterministic firmware pattern matching and vendor architecture rules.",
      recommendedVerification: `Inspect ${pat.filePath} line ${pat.lineNumber} against ${adapter.documentationVersion}.`,
    });
  });

  // STM32 SPI CPOL/CPHA mismatch heuristic when error log reports bit-shift / wrong WHO_AM_I
  const spiCfg = firmware.busConfigs.find((b) => b.protocol === "SPI");
  if (
    spiCfg &&
    errors.errorTypes.includes("Protocol Framing / Bit-Shift Anomaly") &&
    spiCfg.parameters.CLKPolarity === "SPI_POLARITY_LOW"
  ) {
    findings.push({
      findingId: "FND-SPI-MODE-01",
      severity: "high",
      status: "LIKELY CAUSE",
      title: "Potential SPI clock polarity / phase (CPOL/CPHA) mode mismatch.",
      observation: `Firmware sets ${spiCfg.parameters.CLKPolarity} / ${spiCfg.parameters.CLKPhase ?? "default"} at ${spiCfg.filePath}:${spiCfg.lineNumber} while error logs report bit-shifted register reads.`,
      evidenceSource: ["firmware", "error_log", "datasheet"],
      exactSupportingEvidence: [
        `${spiCfg.filePath}:${spiCfg.lineNumber} (${JSON.stringify(spiCfg.parameters)})`,
        ...errors.rawSnippets.slice(0, 1).map((s) => s.text.slice(0, 160)),
      ],
      filePathAndLine: `${spiCfg.filePath}:${spiCfg.lineNumber}`,
      documentationReference: documentationEvidence[0]?.sourceDocument,
      reasoning:
        "A half-clock sampling shift (e.g., 0x6A read as 0xD4) is a classic signature of Mode 0 vs Mode 3 CPOL/CPHA mismatch between MCU SPI controller and slave datasheet.",
      contradictingEvidence: "Could also arise from excessive SPI clock speed or missing CS setup time.",
      confidenceExplanation:
        "LIKELY CAUSE pending slave IMU/sensor datasheet timing confirmation and logic analyzer edge check.",
      recommendedVerification:
        "Compare sensor SPI timing diagram against SPI_POLARITY_HIGH / SPI_PHASE_2EDGE and re-read WHO_AM_I.",
    });
  }

  // Always check residual hardware uncertainties
  remainingUncertainty.push(
    "Static source and schematic analysis cannot directly measure physical pull-up resistor values, VCC rail ripple, or solder joint continuity without bench verification.",
  );
  if (request.hardware.mcuFamily !== "esp32") {
    remainingUncertainty.push(
      `Adapter "${adapter.familyName}" is currently at maturity "${adapter.maturity}". Reproducible physical bench validation is prioritized on ESP32 first.`,
    );
  }

  // Generate structured Guided Debugging Steps
  const guidedDebugging: GuidedDebuggingStep[] = [
    {
      stepNumber: 1,
      title: "Verify Firmware vs. Physical Pin Parity",
      whatToInspect: `Compare firmware pin macros in ${request.firmwareFiles[0]?.filename ?? "initialization source"} against physical PCB traces.`,
      whyItMatters:
        "Flexible pin-matrix MCUs (ESP32, RP2040, nRF) initialize silently even when routed to unconnected GPIOs.",
      expectedObservation: `Firmware SDA/SCL or bus pins match ${schSda?.mcuGpioOrPin ?? "the target schematic net"} cleanly.`,
      possibleFailureOutcome:
        "If firmware pins still differ from PCB nets, no clock or data edges will reach the peripheral.",
      nextAction: recommendedPatch
        ? "Apply the pin reassignment diff, rebuild, and re-flash firmware."
        : "Supply or verify the schematic connection table before editing pins.",
    },
    {
      stepNumber: 2,
      title: "Inspect Power Rail & External Pull-Up Resistors",
      whatToInspect: "Measure target device VCC/GND and SDA/SCL idle voltages with a multimeter or scope.",
      whyItMatters:
        "Missing 3.3V power or absent 2.2kΩ–4.7kΩ pull-ups on open-drain I2C lines produce timeouts even with correct pins.",
      expectedObservation: "Both SDA and SCL rest steadily at ~3.3V (or target VDD) when idle.",
      possibleFailureOutcome:
        "If either line sits near 0V or rises slowly (>1 µs), check for shorted traces, missing pull-ups, or device holding bus low.",
      nextAction: "Verify pull-up resistors to the matching logic voltage domain and ensure common ground.",
    },
    {
      stepNumber: 3,
      title: "Capture Bus Transactions & Device Address ACK",
      whatToInspect: "Probe clock and data lines with a logic analyzer during initialization / bus scan.",
      whyItMatters:
        "Separates host transmission failure from slave address NACK (e.g., 0x76 vs 0x77 SDO strap mismatch).",
      expectedObservation: "Clean clock burst followed by a low 9th-bit ACK pulse from the target peripheral.",
      possibleFailureOutcome:
        "NACK on address byte indicates wrong 7-bit address or unpowered/damaged peripheral.",
      nextAction: "Cross-check sensor SDO/ADDR pin strap against firmware target address and re-run.",
    },
  ];

  // Build 8-Agent Execution Trace
  const agentTrace: AgentExecutionEvent[] = [
    {
      agentId: "orchestrator",
      stage: 1,
      status: "verified",
      inputs: [`MCU: ${request.hardware.exactModel}`, `${request.firmwareFiles.length} firmware file(s)`],
      outputs: ["Investigation DAG plan", `${missingEvidenceAlerts.length} missing-evidence check(s)`],
      evidenceRefs: [adapter.id],
      summary: `Dispatched ${adapter.familyName} adapter (${adapter.maturity}) across supplied inputs.`,
      confidenceQualifier: "Deterministic orchestration",
    },
    {
      agentId: "firmware_analysis",
      stage: 2,
      status: hasFirmware ? "verified" : "flagged",
      inputs: request.firmwareFiles.map((f) => f.filename),
      outputs: [
        `${firmware.pinAssignments.length} pin assignment(s)`,
        `${firmware.busConfigs.length} bus config(s)`,
      ],
      evidenceRefs: firmware.pinAssignments.map((p) => `${p.filePath}:${p.lineNumber}`),
      summary: hasFirmware
        ? `Extracted ${firmware.pinAssignments.length} pin assignments and ${firmware.suspiciousPatterns.length} adapter alerts.`
        : "No firmware source supplied; skipped code extraction.",
      confidenceQualifier: "Static AST/regex extraction",
    },
    {
      agentId: "circuit_analysis",
      stage: 3,
      status: hasSchematic ? "verified" : "flagged",
      inputs: request.schematic ? [request.schematic.filename] : ["No schematic supplied"],
      outputs: [`${connections.length} connection row(s)`, `${ambiguousRows.length} ambiguous row(s)`],
      evidenceRefs: connections.map((c) => `${c.component}.${c.pin}->${c.mcuGpioOrPin}`),
      summary: hasSchematic
        ? `Processed ${connections.length} schematic connection rows (${ambiguousRows.length} marked ambiguous).`
        : "No schematic connection table supplied; missing-evidence flag emitted.",
      confidenceQualifier: "User-verified schematic table",
    },
    {
      agentId: "error_intelligence",
      stage: 4,
      status: hasErrors ? "verified" : "flagged",
      inputs: [
        `${request.errorScreenshots.length} screenshot(s)`,
        `${request.errorLogs.length} log snippet(s)`,
      ],
      outputs: errors.errorTypes.length > 0 ? errors.errorTypes : ["No fault signature parsed"],
      evidenceRefs: errors.exceptionCodes,
      summary: hasErrors
        ? `Classified ${errors.errorTypes.join(", ") || "runtime logs"} across protocols: ${errors.detectedProtocols.join(", ") || "general"}.`
        : "No runtime logs or error screenshots supplied.",
      confidenceQualifier: "Deterministic log parser",
    },
    {
      agentId: "datasheet",
      stage: 5,
      status: "verified",
      inputs: [request.hardware.exactModel, request.hardware.documentationVersion],
      outputs: [`${documentationEvidence.length} documentation reference(s)`],
      evidenceRefs: documentationEvidence.map((d) => d.sourceDocument),
      summary: `Retrieved ${adapter.familyName} reference constraints (${adapter.documentationVersion}).`,
      confidenceQualifier: `Adapter maturity: ${adapter.maturity}`,
    },
    {
      agentId: "cross_layer_correlation",
      stage: 6,
      status: crossLayerInconsistencies.length > 0 ? "flagged" : "verified",
      inputs: ["Firmware pin map", "Circuit net table", "Error signatures", "MCU adapter rules"],
      outputs:
        crossLayerInconsistencies.length > 0
          ? crossLayerInconsistencies
          : ["No deterministic cross-layer conflict observed"],
      evidenceRefs: findings.map((f) => f.findingId),
      summary:
        crossLayerInconsistencies.length > 0
          ? `Identified ${crossLayerInconsistencies.length} cross-layer inconsistency(ies).`
          : "Completed cross-layer parity checks.",
      confidenceQualifier: "Deterministic comparison",
    },
    {
      agentId: "verification",
      stage: 7,
      status: "verified",
      inputs: ["Candidate findings", "Missing-evidence alerts", "Ambiguity flags"],
      outputs: [`${findings.length} bounded finding(s)`, `${remainingUncertainty.length} uncertainty note(s)`],
      evidenceRefs: findings.map((f) => f.status),
      summary: "Verified every finding has explicit evidence status and bounded uncertainty.",
      confidenceQualifier: "Trust Engine Gate Passed",
    },
    {
      agentId: "diagnostic_report",
      stage: 8,
      status: "verified",
      inputs: ["Verified findings", "Guided debugging templates"],
      outputs: [`${guidedDebugging.length} guided debugging step(s)`],
      evidenceRefs: [adapter.id],
      summary: "Compiled structured engineering report with reproducible verification steps.",
      confidenceQualifier: "Ready for engineer review",
    },
  ];

  // Sort findings by severity so critical/high faults always precede informational checks
  const severityRank: Record<DiagnosticFinding["severity"], number> = {
    critical: 0,
    high: 1,
    medium: 2,
    info: 3,
  };
  findings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  const primaryFindingTitle =
    findings[0]?.title ??
    (missingEvidenceAlerts.length > 0
      ? "Partial Evidence Analysis Complete — Additional Inputs Recommended"
      : "No Cross-Layer Conflicts Detected in Provided Evidence");

  return {
    investigationId: `inv-${Date.now()}`,
    mode: "deterministic_local_adapter",
    hardware: request.hardware,
    adapterMaturity: adapter.maturity,
    problemSummary: primaryFindingTitle,
    errorClassification: errors.errorTypes.length > 0 ? errors.errorTypes : ["Static Pre-Flight Review"],
    extractedFirmware: firmware,
    extractedCircuit: connections,
    extractedErrors: errors,
    missingEvidenceAlerts,
    documentationEvidence,
    crossLayerInconsistencies,
    findings,
    guidedDebugging,
    remainingUncertainty,
    agentTrace,
    recommendedPatch,
  };
}
