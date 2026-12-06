/**
 * PeriScope AI — Universal Embedded Intelligence Contracts
 * Shared interfaces between Next.js frontend, deterministic TypeScript analyzers,
 * Drizzle/PostgreSQL persistence, and future FastAPI + LangGraph + Gemini + Qdrant services.
 */

export type SupportedMcuFamily =
  | "esp32"
  | "stm32"
  | "avr"
  | "rp2040"
  | "nxp"
  | "nordic"
  | "renesas"
  | "ti"
  | "infineon"
  | "additional";

export type HardwareMaturityLevel =
  | "DESIGNED"
  | "DOCUMENTATION-INTEGRATED"
  | "ANALYZER-IMPLEMENTED"
  | "EXPERIMENTALLY-VALIDATED";

export type BusProtocol = "UART" | "SPI" | "I2C" | "CAN";

export type EvidenceInputCategory =
  | "firmware"
  | "schematic"
  | "error_screenshot"
  | "error_log";

export type ArtifactKind = EvidenceInputCategory | "datasheet" | "bus_log";

export type AgentId =
  | "orchestrator"
  | "firmware_analysis"
  | "circuit_analysis"
  | "error_intelligence"
  | "datasheet"
  | "cross_layer_correlation"
  | "verification"
  | "diagnostic_report";

export type FindingStatus =
  | "CONFIRMED FROM PROVIDED EVIDENCE"
  | "LIKELY CAUSE"
  | "POSSIBLE CAUSE"
  | "INSUFFICIENT EVIDENCE";

export type FindingSeverity = "critical" | "high" | "medium" | "info";

export interface HardwareIdentification {
  manufacturer: string;
  mcuFamily: SupportedMcuFamily;
  exactModel: string;
  boardModel: string;
  cpuArchitecture: string;
  framework: string;
  toolchain: string;
  documentationVersion: string;
}

export interface HardwareKnowledgeAdapter {
  id: string;
  manufacturer: string;
  familyId: SupportedMcuFamily;
  familyName: string;
  variants: string[];
  cpuArchitecture: string;
  maturity: HardwareMaturityLevel;
  maturityNote: string;
  isPrimaryDemoPlatform: boolean;
  frameworks: string[];
  toolchains: string[];
  documentationVersion: string;
  documentationSources: Array<{
    title: string;
    version: string;
    sectionHighlight: string;
  }>;
  pinMultiplexingModel: string;
  clockModel: string;
  interruptModel: string;
  memoryMapNote: string;
  supportedProtocols: BusProtocol[];
  hardwareErrataHighlights: string[];
  gpioCapabilities: {
    totalPinsNote: string;
    inputOnlyPins?: string[];
    bootStrappingPins?: string[];
    defaultI2cPins?: { sda: string; scl: string; note: string };
  };
}

export interface FirmwareCodeInput {
  filename: string;
  language: "c" | "cpp" | "h" | "ino" | "asm" | "python" | "config";
  content: string;
}

export interface SchematicConnectionRow {
  id: string;
  component: string;
  pin: string;
  mcuGpioOrPin: string;
  evidence: string;
  confidence: "high" | "medium" | "ambiguous";
  userVerified?: boolean;
  notes?: string;
}

export interface CircuitSchematicInput {
  filename: string;
  fileType: "png" | "jpg" | "jpeg" | "pdf" | "json";
  previewDataUrl?: string;
  connections: SchematicConnectionRow[];
  ambiguousNotes?: string[];
}

export interface ErrorScreenshotInput {
  filename: string;
  ideOrTool: string;
  previewDataUrl?: string;
  extractedText: string;
}

export interface CopiedErrorLogInput {
  id: string;
  sourceLabel: string;
  content: string;
}

export interface ExtractedPinAssignment {
  signalRole: string; // e.g., I2C_SDA, I2C_SCL, SPI_MOSI, UART_TX
  busInstance: string;
  assignedPin: string;
  filePath: string;
  lineNumber: number;
  rawExpression: string;
}

export interface ExtractedFirmwareConfig {
  languageDetected: string;
  pinAssignments: ExtractedPinAssignment[];
  busConfigs: Array<{
    protocol: BusProtocol;
    instance: string;
    parameters: Record<string, string>;
    filePath: string;
    lineNumber: number;
  }>;
  suspiciousPatterns: Array<{
    summary: string;
    filePath: string;
    lineNumber: number;
  }>;
}

export interface ExtractedErrorIntelligence {
  errorTypes: string[];
  detectedProtocols: BusProtocol[];
  exceptionCodes: string[];
  fileLineReferences: Array<{ file: string; line: number; context: string }>;
  rawSnippets: Array<{ source: string; text: string }>;
}

export interface DiagnosticFinding {
  findingId: string;
  severity: FindingSeverity;
  status: FindingStatus;
  title: string;
  observation: string;
  evidenceSource: string[];
  exactSupportingEvidence: string[];
  filePathAndLine?: string;
  schematicReference?: string;
  documentationReference?: string;
  reasoning: string;
  contradictingEvidence: string;
  confidenceExplanation: string;
  recommendedVerification: string;
}

export interface GuidedDebuggingStep {
  stepNumber: number;
  title: string;
  whatToInspect: string;
  whyItMatters: string;
  expectedObservation: string;
  possibleFailureOutcome: string;
  nextAction: string;
  completed?: boolean;
  engineerObservation?: string;
}

export interface MissingEvidenceAlert {
  missingCategory: EvidenceInputCategory;
  severity: "warning" | "info";
  message: string;
  impactOnConclusion: string;
}

export interface QdrantEvidenceChunk {
  chunkId: string;
  sourceDocument: string;
  sectionRef: string;
  pageNumber?: number;
  excerpt: string;
  relevanceTag: string;
}

export interface AgentExecutionEvent {
  agentId: AgentId;
  stage: number;
  status: "pending" | "running" | "verified" | "flagged";
  inputs: string[];
  outputs: string[];
  evidenceRefs: string[];
  summary: string;
  confidenceQualifier: string;
}

export interface DiagnosticReportPayload {
  mode: "illustrative_simulation" | "live_backend";
  rootCauseTitle: string;
  observedEvidence: Array<{
    source: ArtifactKind | "cross_layer";
    location: string;
    observation: string;
  }>;
  inferredHypothesis: string;
  confidenceAndUncertainty: {
    assessment: string;
    uncertaintyNotes: string;
  };
  recommendedCorrection: {
    summary: string;
    beforeCode: string;
    afterCode: string;
    affectedPinsOrRegisters: string[];
  };
  verificationProcedure: string[];
  retrievedReferences: QdrantEvidenceChunk[];
}

export interface InvestigationRequestPayload {
  projectId?: string;
  hardware: HardwareIdentification;
  firmwareFiles: FirmwareCodeInput[];
  schematic?: CircuitSchematicInput;
  errorScreenshots: ErrorScreenshotInput[];
  errorLogs: CopiedErrorLogInput[];
}

export interface InvestigationResultPayload {
  investigationId: string;
  mode: "deterministic_local_adapter" | "live_backend";
  hardware: HardwareIdentification;
  adapterMaturity: HardwareMaturityLevel;
  problemSummary: string;
  errorClassification: string[];
  extractedFirmware: ExtractedFirmwareConfig;
  extractedCircuit: SchematicConnectionRow[];
  extractedErrors: ExtractedErrorIntelligence;
  missingEvidenceAlerts: MissingEvidenceAlert[];
  documentationEvidence: QdrantEvidenceChunk[];
  crossLayerInconsistencies: string[];
  findings: DiagnosticFinding[];
  guidedDebugging: GuidedDebuggingStep[];
  remainingUncertainty: string[];
  agentTrace: AgentExecutionEvent[];
  recommendedPatch?: {
    summary: string;
    beforeCode: string;
    afterCode: string;
  };
}
