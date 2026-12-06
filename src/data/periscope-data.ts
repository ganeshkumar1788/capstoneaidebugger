import type {
  AgentId,
  BusProtocol,
  DiagnosticReportPayload,
  SupportedMcuFamily,
} from "@/lib/backend-contracts";

export interface McuProfile {
  id: SupportedMcuFamily;
  name: string;
  parts: string[];
  coreArchitecture: string;
  tierLabel: "Primary Physical Demo Platform" | "Supported Architecture Profile";
  protocols: BusProtocol[];
  debugInterfaces: string[];
  pinMuxMechanism: string;
  typicalFailureVectors: string[];
  registerHighlights: string[];
}

export interface AgentNodeSpec {
  id: AgentId;
  name: string;
  shortName: string;
  stageOrder: number;
  role: string;
  consumes: string[];
  produces: string[];
  collaboratesWith: AgentId[];
  verificationGate: string;
  esp32OutputSample: string;
}

export interface InvestigationStageStep {
  id: string;
  stepNumber: number;
  title: string;
  agentId: AgentId;
  agentLabel: string;
  summary: string;
  artifactTab: "logs" | "firmware" | "circuit" | "datasheet" | "verification" | "report";
  observedData: string[];
  findingBadge: string;
}

export interface CaseStudyScenario {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  mcuFamily: SupportedMcuFamily;
  mcuPart: string;
  protocol: BusProtocol;
  isPrimaryDemo: boolean;
  disclaimer: string;
  symptomError: string;
  physicalWiring: Record<string, string>;
  firmwareConfig: Record<string, string>;
  firmwareSnippet: string;
  fixedFirmwareSnippet: string;
  busLogSnippet: string;
  schematicNets: Array<{
    netName: string;
    mcuPin: string;
    targetDevice: string;
    electricalNotes: string;
    mismatch: boolean;
  }>;
  datasheetReference: {
    documentTitle: string;
    section: string;
    excerpt: string;
    constraintNote: string;
  };
  stages: InvestigationStageStep[];
  report: DiagnosticReportPayload;
}

export const PLATFORM_INDICATORS = [
  {
    glyph: "<>",
    value: "4 Modalities",
    label: "Firmware, Circuit, Docs, Logs",
  },
  {
    glyph: "::",
    value: "8 Agents",
    label: "Coordinated Evidence Graph",
  },
  {
    glyph: "0x",
    value: "8 Silicon Families",
    label: "ESP32 Primary Demo + Multi-MCU",
  },
  {
    glyph: "//",
    value: "Cited Diffs",
    label: "Observed vs. Inferred Separation",
  },
] as const;

export const MCU_PROFILES: McuProfile[] = [
  {
    id: "esp32",
    name: "ESP32 / ESP32-S3",
    parts: ["ESP32-WROOM-32", "ESP32-S3-WROOM-1", "ESP32-C3 / C6"],
    coreArchitecture: "Xtensa LX6 / LX7 & RISC-V",
    tierLabel: "Primary Physical Demo Platform",
    protocols: ["I2C", "SPI", "UART", "CAN"],
    debugInterfaces: ["JTAG / USB-JTAG", "UART0 Monitor", "TWAI / Logic Trace"],
    pinMuxMechanism: "GPIO Matrix & IO_MUX peripheral signal routing",
    typicalFailureVectors: [
      "GPIO Matrix routing mismatch vs PCB netlist",
      "Strapping pins (GPIO0, GPIO2, GPIO12, GPIO15) pulled during boot",
      "Internal pull-up (~45kΩ) insufficiency on high-speed I2C",
    ],
    registerHighlights: ["GPIO_FUNCn_OUT_SEL_CFG", "I2C_CTR_REG", "IO_MUX_GPIOx_REG"],
  },
  {
    id: "stm32",
    name: "STM32",
    parts: ["STM32F407VG", "STM32H743ZI", "STM32G474RE"],
    coreArchitecture: "ARM Cortex-M0 / M4 / M7 / M33",
    tierLabel: "Supported Architecture Profile",
    protocols: ["I2C", "SPI", "UART", "CAN"],
    debugInterfaces: ["SWD / ST-Link", "ITM / SWO", "FDCAN / Logic Capture"],
    pinMuxMechanism: "GPIOx_AFR[0..1] Alternate Function AF0–AF15 mapping",
    typicalFailureVectors: [
      "Missing RCC peripheral clock enable (AHB1ENR / APB1ENR)",
      "Alternate function index mismatch on remapped I2C/SPI pins",
      "SPI CPOL/CPHA mismatch vs slave datasheet timing diagram",
    ],
    registerHighlights: ["RCC_APB1ENR", "GPIOx_AFRL/AFRH", "I2C_TIMINGR", "SPI_CR1"],
  },
  {
    id: "avr",
    name: "AVR / Arduino",
    parts: ["ATmega328P", "ATmega2560", "AVR128DA48"],
    coreArchitecture: "8-bit Harvard AVR RISC",
    tierLabel: "Supported Architecture Profile",
    protocols: ["I2C", "SPI", "UART"],
    debugInterfaces: ["ISP / UPDI", "Hardware UART", "Logic Analyzer Capture"],
    pinMuxMechanism: "Fixed peripheral pin assignments & PORT/DDR/PIN registers",
    typicalFailureVectors: [
      "TWI (Wire) missing external pull-ups on SDA/SCL (PC4/PC5)",
      "SS pin left floating as input forcing SPI Master into Slave mode",
      "5V vs 3.3V logic-level threshold mismatch on I2C sensors",
    ],
    registerHighlights: ["TWCR / TWSR", "SPCR / SPSR", "DDRC / PORTC", "UBRR0H/L"],
  },
  {
    id: "rp2040",
    name: "RP2040",
    parts: ["RP2040", "Raspberry Pi Pico", "RP2350"],
    coreArchitecture: "Dual ARM Cortex-M0+ & PIO",
    tierLabel: "Supported Architecture Profile",
    protocols: ["I2C", "SPI", "UART"],
    debugInterfaces: ["SWD (Picoprobe)", "USB CDC", "PIO State Trace"],
    pinMuxMechanism: "IO_BANK0 GPIO_CTRL FUNCSEL & PADS_BANK0 pad control",
    typicalFailureVectors: [
      "Assigning pins to wrong hardware block (i2c0 vs i2c1 bank constraint)",
      "Unconfigured FUNCSEL leaving pin in SIO/high-Z state",
      "PIO clock divider skew during custom serial emulation",
    ],
    registerHighlights: ["IO_BANK0_GPIOx_CTRL", "PADS_BANK0_GPIOx", "I2C_IC_CON"],
  },
  {
    id: "nxp",
    name: "NXP",
    parts: ["i.MX RT1062", "LPC55S69", "S32K144"],
    coreArchitecture: "ARM Cortex-M4F / M7 / M33",
    tierLabel: "Supported Architecture Profile",
    protocols: ["I2C", "SPI", "UART", "CAN"],
    debugInterfaces: ["SWD / JTAG", "MCU-Link", "FlexCAN Frame Trace"],
    pinMuxMechanism: "IOMUXC_SW_MUX_CTL_PAD & SION (Software Input On) bits",
    typicalFailureVectors: [
      "Missing SION loopback bit on LPI2C SCL/SDA IOMUXC pad register",
      "FlexCAN bit-timing TQ mismatch across oscillator clock domains",
      "Flexcomm peripheral mode collision (UART vs SPI vs I2C)",
    ],
    registerHighlights: ["IOMUXC_SW_MUX_CTL", "LPI2C_MCR", "FLEXCAN_CTRL1"],
  },
  {
    id: "nordic",
    name: "Nordic",
    parts: ["nRF52840", "nRF5340", "nRF9160"],
    coreArchitecture: "ARM Cortex-M4F / M33 (Zephyr RTOS)",
    tierLabel: "Supported Architecture Profile",
    protocols: ["I2C", "SPI", "UART"],
    debugInterfaces: ["SWD / J-Link", "RTT Logs", "Power Profiler / Logic"],
    pinMuxMechanism: "Zephyr Devicetree (.dts/.overlay) & PSEL.SCL / PSEL.SDA registers",
    typicalFailureVectors: [
      "Devicetree pinctrl overlay conflict with NFC/QSPI default pins",
      "TWIM EasyDMA RX buffer residing in flash instead of RAM",
      "Shared peripheral ID collision (e.g., SPIM0 vs TWIM0 base address)",
    ],
    registerHighlights: ["TWIM_PSEL_SCL", "TWIM_PSEL_SDA", "GPIO_PIN_CNF[n]"],
  },
  {
    id: "renesas",
    name: "Renesas",
    parts: ["RA4M1", "RA6M5", "RX65N"],
    coreArchitecture: "ARM Cortex-M4 / M33 & RXv3",
    tierLabel: "Supported Architecture Profile",
    protocols: ["I2C", "SPI", "UART", "CAN"],
    debugInterfaces: ["SWD / E2 Lite", "SCI Monitor", "CANFD Trace"],
    pinMuxMechanism: "PFS (Pin Function Select) PmnPFS register & PWPR write-protect",
    typicalFailureVectors: [
      "Writing PmnPFS without clearing PWPR.B0WI / setting PFSWE",
      "FSP pin configurator mismatch against custom PCB harness",
      "RIIC slave address format or timeout register misconfiguration",
    ],
    registerHighlights: ["PWPR", "PmnPFS.PSEL", "ICCR1 / ICSR2"],
  },
  {
    id: "ti",
    name: "Texas Instruments",
    parts: ["MSP430FR5994", "TM4C1294", "TMS320F28379D"],
    coreArchitecture: "MSP430 / Cortex-M4F / C28x DSP",
    tierLabel: "Supported Architecture Profile",
    protocols: ["I2C", "SPI", "UART", "CAN"],
    debugInterfaces: ["XDS110 JTAG/cJTAG", "SCI/UART", "DCAN / MCAN Trace"],
    pinMuxMechanism: "PxSEL0 / PxSEL1 / GPIO_PCTL port control bitfields",
    typicalFailureVectors: [
      "Forgetting PM5CTL0 &= ~LOCKLPM5 after MSP430 power-up leaving GPIO locked",
      "eUSCI_B I2C stuck waiting for UCTXSTT clear on missing pull-ups",
      "C2000 EALLOW protection blocking GPIO_MUX register writes",
    ],
    registerHighlights: ["PM5CTL0", "UCBxCTLW0", "GPIO_PCTL"],
  },
];

export const MULTI_AGENT_SPECS: AgentNodeSpec[] = [
  {
    id: "orchestrator",
    name: "Orchestrator Agent",
    shortName: "Orchestrator",
    stageOrder: 1,
    role: "Controls the investigation DAG, inspects which of the 4 evidence inputs exist, triggers missing-evidence checks, and dispatches hardware-adapter slices.",
    consumes: ["Hardware identification", "4-input evidence manifest", "Investigation state"],
    produces: ["Adapter dispatch plan", "Missing-evidence alerts", "Execution order"],
    collaboratesWith: [
      "firmware_analysis",
      "circuit_analysis",
      "error_intelligence",
      "datasheet",
      "cross_layer_correlation",
      "verification",
    ],
    verificationGate: "Never assumes absent schematic or log files; explicitly propagates missing-evidence flags.",
    esp32OutputSample: "Selected Espressif ESP32 adapter (TRM v5.1); dispatched Firmware, Circuit, Error Intelligence, and Datasheet agents.",
  },
  {
    id: "firmware_analysis",
    name: "Firmware Analysis Agent",
    shortName: "Firmware",
    stageOrder: 2,
    role: "Deterministically parses C/C++/Arduino/MicroPython source files and build configs to extract GPIO assignments, bus structs, clocks, and exact line numbers.",
    consumes: ["Firmware (.c/.cpp/.h/.ino/.py)", "Platform/SDK configs"],
    produces: ["Pin assignment AST map", "Bus configs & clocks", "Adapter pattern alerts"],
    collaboratesWith: ["orchestrator", "cross_layer_correlation", "datasheet", "verification"],
    verificationGate: "Cites exact file path and line number; never invents pin numbers from missing files.",
    esp32OutputSample: "Extracted .sda_io_num = GPIO18 (line 11), .scl_io_num = GPIO19 (line 12) in i2c_driver_init.c.",
  },
  {
    id: "circuit_analysis",
    name: "Circuit Analysis Agent",
    shortName: "Circuit",
    stageOrder: 3,
    role: "Extracts structured Component | Pin | MCU GPIO/Pin | Evidence | Confidence connection tables from schematics/netlists and flags ambiguous wires.",
    consumes: ["Schematics (PNG/JPG/PDF)", "Netlist tables"],
    produces: ["Structured connection table", "Pull-up / power checks", "Ambiguity flags"],
    collaboratesWith: ["orchestrator", "cross_layer_correlation", "verification"],
    verificationGate: "Marks unreadable regions as ambiguous and invites engineer correction rather than guessing.",
    esp32OutputSample: "Connection row: BME280.SDI -> GPIO21 (I2C_SDA, 4.7kΩ pull-up); BME280.SCK -> GPIO22 (I2C_SCL).",
  },
  {
    id: "error_intelligence",
    name: "Error Intelligence Agent",
    shortName: "Error Intel",
    stageOrder: 4,
    role: "Extracts diagnostics from IDE/serial screenshots and pasted error logs—preserving original text, exception codes, and file:line stack traces.",
    consumes: ["IDE/monitor screenshots", "Compiler & serial logs"],
    produces: ["Classified error signatures", "Protocol clues", "Stack trace refs"],
    collaboratesWith: ["orchestrator", "firmware_analysis", "cross_layer_correlation"],
    verificationGate: "Preserves original image/text alongside extracted tokens without altering log evidence.",
    esp32OutputSample: "Detected Communication / Bus Timeout (ESP_ERR_TIMEOUT) referencing I2C device 0x76.",
  },
  {
    id: "datasheet",
    name: "Datasheet Intelligence Agent",
    shortName: "Datasheet RAG",
    stageOrder: 5,
    role: "Queries vendor-specific hardware adapters and versioned documentation (TRM, datasheets, errata) for pin capabilities, clock trees, and register rules.",
    consumes: ["Exact MCU model & SDK version", "Vendor TRM / datasheet corpus"],
    produces: ["Versioned doc citations", "PinMux & electrical limits", "Silicon errata notes"],
    collaboratesWith: ["orchestrator", "firmware_analysis", "cross_layer_correlation", "verification"],
    verificationGate: "Never transfers register addresses or pin mux rules across different MCU families.",
    esp32OutputSample: "ESP32 TRM v5.1 §4.2: GPIO Matrix maps I2CEXT0 dynamically; GPIO18/19 initializes cleanly without driving IO21/22.",
  },
  {
    id: "cross_layer_correlation",
    name: "Cross-Layer Correlation Agent",
    shortName: "Cross-Layer",
    stageOrder: 6,
    role: "Compares extracted firmware pin/peripheral settings against schematic connection tables, MCU adapter capabilities, documentation, and error symptoms.",
    consumes: ["Firmware pin map", "Circuit connection table", "Error signatures", "MCU adapter"],
    produces: ["Pin/clock/protocol conflict findings", "Missing-evidence impacts", "Candidate patch diffs"],
    collaboratesWith: ["firmware_analysis", "circuit_analysis", "error_intelligence", "datasheet", "verification"],
    verificationGate: "Uses deterministic equality checks for structured pin/clock tables before reasoning over ambiguity.",
    esp32OutputSample: "Detected direct mismatch: Firmware SDA=GPIO18 / SCL=GPIO19 vs. Schematic SDA=GPIO21 / SCL=GPIO22.",
  },
  {
    id: "verification",
    name: "Verification Agent",
    shortName: "Verification",
    stageOrder: 7,
    role: "Audits every candidate finding via the Trust Engine—separating observations from hypotheses, evaluating missing evidence, and banning fabricated percentages.",
    consumes: ["Cross-layer findings", "Raw evidence citations", "Ambiguity flags"],
    produces: ["Trust status labels", "Contradiction & uncertainty bounds", "Validation checks"],
    collaboratesWith: ["orchestrator", "diagnostic_report"],
    verificationGate: "Assigns CONFIRMED / LIKELY / POSSIBLE / INSUFFICIENT EVIDENCE strictly from supplied proof.",
    esp32OutputSample: "Classified finding FND-I2C-PIN-01 as LIKELY CAUSE; noted unprobed pull-ups & sensor VCC as remaining uncertainty.",
  },
  {
    id: "diagnostic_report",
    name: "Diagnostic Report Agent",
    shortName: "Report",
    stageOrder: 8,
    role: "Assembles the final audit-ready report plus an ordered Guided Debugging Procedure where engineers inspect, check off steps, and attach verification results.",
    consumes: ["Verified findings", "Doc citations", "Missing-evidence alerts"],
    produces: ["Structured engineering report", "Ordered 5-field guided debugging steps", "Patch diff"],
    collaboratesWith: ["orchestrator", "verification"],
    verificationGate: "Only marks a hardware fault resolved when engineer verification observations are supplied.",
    esp32OutputSample: "Published report with 'Potential I2C GPIO configuration mismatch' + 3-step bench verification procedure.",
  },
];

export const ESP32_PRIMARY_CASE_STUDY: CaseStudyScenario = {
  id: "esp32-i2c-timeout",
  slug: "esp32-i2c-pin-mismatch",
  title: "ESP32 I2C Communication Timeout",
  subtitle: "Cross-layer firmware vs. PCB netlist pin routing mismatch on ESP32-WROOM-32",
  mcuFamily: "esp32",
  mcuPart: "ESP32-WROOM-32 (ESP-IDF v5.x)",
  protocol: "I2C",
  isPrimaryDemo: true,
  disclaimer:
    "Illustrative reference scenario (simulated investigation trace). Not executed against live physical hardware.",
  symptomError: "E (412) sensor_task: I2C communication timeout (ESP_ERR_TIMEOUT) reading device 0x76",
  physicalWiring: {
    SDA: "GPIO 21 (Net: I2C_SDA -> Sensor SDI, 4.7kΩ pull-up to 3V3)",
    SCL: "GPIO 22 (Net: I2C_SCL -> Sensor SCK, 4.7kΩ pull-up to 3V3)",
  },
  firmwareConfig: {
    SDA: "GPIO_NUM_18 (configured in i2c_driver_init.c)",
    SCL: "GPIO_NUM_19 (configured in i2c_driver_init.c)",
  },
  firmwareSnippet: `// src/drivers/i2c_driver_init.c (Lines 14-29)
#include "driver/i2c.h"

#define I2C_PORT_NUM       I2C_NUM_0
#define I2C_SDA_PIN        GPIO_NUM_18   // <-- Configured SDA
#define I2C_SCL_PIN        GPIO_NUM_19   // <-- Configured SCL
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
    ESP_ERROR_CHECK(i2c_param_config(I2C_PORT_NUM, &conf));
    return i2c_driver_install(I2C_PORT_NUM, conf.mode, 0, 0, 0);
}`,
  fixedFirmwareSnippet: `// src/drivers/i2c_driver_init.c (Recommended Correction)
#include "driver/i2c.h"

#define I2C_PORT_NUM       I2C_NUM_0
#define I2C_SDA_PIN        GPIO_NUM_21   // Aligned to PCB Net I2C_SDA (IO21)
#define I2C_SCL_PIN        GPIO_NUM_22   // Aligned to PCB Net I2C_SCL (IO22)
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
    ESP_ERROR_CHECK(i2c_param_config(I2C_PORT_NUM, &conf));
    return i2c_driver_install(I2C_PORT_NUM, conf.mode, 0, 0, 0);
}`,
  busLogSnippet: `[00:00:00.388] I (388) boot: ESP-IDF v5.2.1 2nd stage bootloader
[00:00:00.401] I (401) sensor_task: Initializing I2C_NUM_0 @ 100000 Hz
[00:00:00.404] D (404) i2c: i2c_param_config() -> sda=18, scl=19
[00:00:00.412] W (412) i2c: master tx timeout waiting for command done
[00:00:00.412] E (412) sensor_task: I2C communication timeout (ESP_ERR_TIMEOUT) reading 0x76
--- Bus Capture (Probe on Physical Net I2C_SDA / I2C_SCL @ IO21 / IO22) ---
t=404.0ms | CH0 (IO21 SDA): HIGH (3.30V) | CH1 (IO22 SCL): HIGH (3.30V)
t=408.0ms | CH0 (IO21 SDA): HIGH (3.30V) | CH1 (IO22 SCL): HIGH (3.30V) -> 0 transitions
t=412.0ms | CH0 (IO21 SDA): HIGH (3.30V) | CH1 (IO22 SCL): HIGH (3.30V) -> Host Timeout`,
  schematicNets: [
    {
      netName: "I2C_SDA",
      mcuPin: "IO21 (Pin 33)",
      targetDevice: "BME280.SDI (0x76)",
      electricalNotes: "4.7kΩ pull-up to +3V3 rail present",
      mismatch: true,
    },
    {
      netName: "I2C_SCL",
      mcuPin: "IO22 (Pin 36)",
      targetDevice: "BME280.SCK (0x76)",
      electricalNotes: "4.7kΩ pull-up to +3V3 rail present",
      mismatch: true,
    },
    {
      netName: "NC_IO18",
      mcuPin: "IO18 (Pin 30)",
      targetDevice: "Unconnected test pad TP14",
      electricalNotes: "Firmware currently drives I2CEXT0_SDA_OUT here",
      mismatch: true,
    },
    {
      netName: "NC_IO19",
      mcuPin: "IO19 (Pin 31)",
      targetDevice: "Unconnected test pad TP15",
      electricalNotes: "Firmware currently drives I2CEXT0_SCL_OUT here",
      mismatch: true,
    },
  ],
  datasheetReference: {
    documentTitle: "ESP32 Technical Reference Manual (v5.1)",
    section: "Section 4.2 Peripheral Signal List & Section 11.2 I2C Architecture",
    excerpt:
      "I2C0 internal signals (I2CEXT0_SCL_IN/OUT, I2CEXT0_SDA_IN/OUT) are routed through the GPIO Matrix and can be mapped to any GPIO pad supporting input/output. Default ESP-IDF reference examples commonly use GPIO21 (SDA) and GPIO22 (SCL), though firmware configuration overrides hardware defaults.",
    constraintNote:
      "Because the GPIO Matrix routes I2C dynamically, firmware compiled for GPIO18/19 succeeds at initialization without compile or driver-install errors, silently isolating the bus from physical traces on GPIO21/22.",
  },
  stages: [
    {
      id: "stage-1-logs",
      stepNumber: 1,
      title: "Log & Signal Analysis",
      agentId: "error_intelligence",
      agentLabel: "Error Intelligence Agent",
      summary:
        "Parsed UART boot telemetry and physical bus probe timestamps. Isolated ESP_ERR_TIMEOUT on I2C_NUM_0 with zero clock transitions on the target sensor net.",
      artifactTab: "logs",
      observedData: [
        "UART log reports i2c_param_config() -> sda=18, scl=19 at t=404ms.",
        "i2c_master_cmd_begin() returned ESP_ERR_TIMEOUT at t=412ms.",
        "Physical lines IO21/IO22 remained static HIGH (3.30V) with 0 clock edges.",
      ],
      findingBadge: "No bus activity on physical target net",
    },
    {
      id: "stage-2-firmware",
      stepNumber: 2,
      title: "Firmware Configuration Inspection",
      agentId: "firmware_analysis",
      agentLabel: "Firmware Analysis Agent",
      summary:
        "Analyzed i2c_driver_init.c AST and macro expansion. Extracted active pin configuration assigned to I2C_NUM_0 master driver.",
      artifactTab: "firmware",
      observedData: [
        "I2C_SDA_PIN expands to GPIO_NUM_18 (line 5).",
        "I2C_SCL_PIN expands to GPIO_NUM_19 (line 6).",
        "Clock speed set to 100 kHz standard mode with internal pull-ups enabled.",
      ],
      findingBadge: "Firmware drives GPIO 18 / 19",
    },
    {
      id: "stage-3-circuit",
      stepNumber: 3,
      title: "Circuit Connection Analysis",
      agentId: "circuit_analysis",
      agentLabel: "Circuit Analysis Agent",
      summary:
        "Parsed PCB netlist and schematic mapping between ESP32-WROOM-32 module pins and the BME280 target sensor.",
      artifactTab: "circuit",
      observedData: [
        "Net I2C_SDA terminates on ESP32 IO21 (Pin 33) with 4.7kΩ pull-up to 3V3.",
        "Net I2C_SCL terminates on ESP32 IO22 (Pin 36) with 4.7kΩ pull-up to 3V3.",
        "ESP32 IO18 and IO19 route only to unpopulated test pads TP14 and TP15.",
      ],
      findingBadge: "Physical sensor wired to GPIO 21 / 22",
    },
    {
      id: "stage-4-datasheet",
      stepNumber: 4,
      title: "Datasheet & TRM Retrieval",
      agentId: "datasheet",
      agentLabel: "Datasheet Agent",
      summary:
        "Retrieved ESP32 Technical Reference Manual GPIO Matrix behavior to confirm whether GPIO 18/19 and GPIO 21/22 are both electrically valid for I2C.",
      artifactTab: "datasheet",
      observedData: [
        "ESP32 TRM §4.2: Both GPIO18/19 and GPIO21/22 support bidirectional I2C routing via GPIO Matrix.",
        "No compile-time or runtime error is raised by ESP-IDF when routing I2C to unconnected GPIOs.",
        "Because IO18/19 lack external pull-ups on this PCB, weak internal pull-ups (~45kΩ) or floating states can also trigger bus state timeout.",
      ],
      findingBadge: "TRM explains silent initialization",
    },
    {
      id: "stage-5-verification",
      stepNumber: 5,
      title: "Cross-Evidence Verification",
      agentId: "verification",
      agentLabel: "Cross-Layer Correlation + Verification Agents",
      summary:
        "Cross-checked firmware AST, netlist map, and bus trace. Confirmed pin routing conflict and documented residual physical unknowns.",
      artifactTab: "verification",
      observedData: [
        "Direct contradiction: Firmware SDA=GPIO18, SCL=GPIO19 vs. Circuit SDA=GPIO21, SCL=GPIO22.",
        "Explains both observations: valid driver init + zero signal transitions on IO21/IO22.",
        "Uncertainty boundary: Sensor solder joint, 3V3 power rail stability, and address strap (0x76 vs 0x77) cannot be verified until IO21/22 firmware fix runs.",
      ],
      findingBadge: "Conflict verified • Uncertainty bounded",
    },
    {
      id: "stage-6-report",
      stepNumber: 6,
      title: "Diagnostic Report Generation",
      agentId: "diagnostic_report",
      agentLabel: "Diagnostic Report Agent",
      summary:
        "Compiled final evidence-linked diagnostic report with recommended firmware patch and bench verification steps.",
      artifactTab: "report",
      observedData: [
        "Primary Finding: Potential I2C pin configuration mismatch (GPIO 18/19 vs GPIO 21/22).",
        "Patch Ready: Update I2C_SDA_PIN -> GPIO_NUM_21 and I2C_SCL_PIN -> GPIO_NUM_22.",
        "Verification Checklist: Re-flash, probe IO21/22 with logic analyzer, verify 0x76 ACK.",
      ],
      findingBadge: "Report & verification steps ready",
    },
  ],
  report: {
    mode: "illustrative_simulation",
    rootCauseTitle: "Potential I2C Pin Configuration Mismatch (GPIO 18/19 vs. GPIO 21/22)",
    observedEvidence: [
      {
        source: "bus_log",
        location: "UART Log t=404–412ms",
        observation:
          "Firmware logged sda=18, scl=19 during i2c_param_config() and immediately hit ESP_ERR_TIMEOUT on transaction.",
      },
      {
        source: "firmware",
        location: "src/drivers/i2c_driver_init.c:5-6",
        observation: "I2C_SDA_PIN is defined as GPIO_NUM_18 and I2C_SCL_PIN as GPIO_NUM_19.",
      },
      {
        source: "schematic",
        location: "Netlist I2C_SDA / I2C_SCL",
        observation:
          "Physical BME280 SDI/SCK lines are wired to ESP32 IO21 (Pin 33) and IO22 (Pin 36) with 4.7kΩ pull-ups; IO18/19 route only to test pads.",
      },
      {
        source: "datasheet",
        location: "ESP32 TRM §4.2 & §11.2",
        observation:
          "ESP32 GPIO Matrix dynamically maps I2CEXT0 signals to GPIO18/19 without error, leaving physical traces on GPIO21/22 undriven.",
      },
    ],
    inferredHypothesis:
      "The I2C master peripheral is initializing and attempting transactions on GPIO 18 and GPIO 19, while the target I2C sensor and external pull-up resistors are physically wired to GPIO 21 and GPIO 22. Consequently, no clock or start condition reaches the sensor, causing i2c_master_cmd_begin() to time out.",
    confidenceAndUncertainty: {
      assessment:
        "High cross-evidence alignment across firmware macros, schematic netlist, and boot telemetry.",
      uncertaintyNotes:
        "This assessment is derived from static artifacts and simulated bus logs. Secondary hardware issues (such as sensor VCC rail ripple, incorrect SDO address strapping between 0x76 and 0x77, or cold solder joints) remain unverified until firmware is flashed with GPIO 21/22 and observed on physical hardware.",
    },
    recommendedCorrection: {
      summary:
        "Reassign I2C_SDA_PIN to GPIO_NUM_21 and I2C_SCL_PIN to GPIO_NUM_22 in src/drivers/i2c_driver_init.c (or sdkconfig menuconfig) to match the physical PCB netlist.",
      beforeCode: `#define I2C_SDA_PIN GPIO_NUM_18\n#define I2C_SCL_PIN GPIO_NUM_19`,
      afterCode: `#define I2C_SDA_PIN GPIO_NUM_21\n#define I2C_SCL_PIN GPIO_NUM_22`,
      affectedPinsOrRegisters: ["GPIO_NUM_21 (SDA)", "GPIO_NUM_22 (SCL)", "I2CEXT0_SDA/SCL Matrix"],
    },
    verificationProcedure: [
      "Update I2C_SDA_PIN to GPIO_NUM_21 and I2C_SCL_PIN to GPIO_NUM_22, rebuild, and flash firmware.",
      "Attach a logic analyzer or oscilloscope to IO21 (SDA) and IO22 (SCL) and confirm crisp 100 kHz clock edges with rise time < 300 ns.",
      "Run an I2C bus scan (0x08–0x77) and verify an ACK bit on address 0x76 (or 0x77 depending on SDO strapping).",
      "Confirm sensor chip ID register read succeeds without ESP_ERR_TIMEOUT in UART logs.",
    ],
    retrievedReferences: [
      {
        chunkId: "esp32-trm-4-2",
        sourceDocument: "ESP32 Technical Reference Manual",
        sectionRef: "§4.2 Peripheral Signal List",
        excerpt: "I2CEXT0_SCL_OUT and I2CEXT0_SDA_OUT map via GPIO Matrix to arbitrary output-capable GPIOs.",
        relevanceTag: "Pin Matrix Routing",
      },
      {
        chunkId: "esp32-ds-pinout",
        sourceDocument: "ESP32-WROOM-32 Datasheet",
        sectionRef: "§2.2 Pin Definitions",
        excerpt: "IO21 (Pin 33) and IO22 (Pin 36) are general-purpose bidirectional I/O pads without boot-strapping restrictions.",
        relevanceTag: "Pad Suitability",
      },
    ],
  },
};

export const SECONDARY_CASE_STUDIES: Array<{
  id: string;
  title: string;
  mcu: string;
  protocol: BusProtocol;
  symptom: string;
  rootCause: string;
  layersCorrelated: string[];
  resolutionSummary: string;
}> = [
  {
    id: "stm32-spi-mode",
    title: "STM32F4 SPI IMU ID Register Bit-Shift",
    mcu: "STM32F407VG",
    protocol: "SPI",
    symptom: "WHO_AM_I register intermittently reads 0xD4 instead of expected 0x6A.",
    rootCause: "Illustrative mismatch: Firmware configures SPI_CR1 CPOL=0 / CPHA=0 (Mode 0), while IMU datasheet specifies Mode 3 (CPOL=1, CPHA=1) sampling on rising edge.",
    layersCorrelated: ["SPI_CR1 register bits", "IMU Datasheet §6.2 Timing", "Logic capture MISO shift"],
    resolutionSummary: "Set SPI_POLARITY_HIGH and SPI_PHASE_2EDGE in MX_SPI1_Init() and verify 0x6A response across 1 MHz–10 MHz sweeps.",
  },
  {
    id: "rp2040-uart-mux",
    title: "RP2040 UART1 Silent TX After Board Revision",
    mcu: "RP2040",
    protocol: "UART",
    symptom: "GPS NMEA parser receives zero bytes while TX FIFO appears to drain cleanly.",
    rootCause: "Illustrative mismatch: Firmware assigns gpio_set_function(6, GPIO_FUNC_UART) expecting UART1, but RP2040 Table 279 maps GPIO6 to UART1 RTS rather than UART1 TX (GPIO4 or GPIO8).",
    layersCorrelated: ["RP2040 Datasheet §2.19.2 GPIO Functions", "Board Rev B Schematic", "UART1 init call"],
    resolutionSummary: "Route UART1 TX/RX to GPIO4/GPIO5 or relocate trace on Rev C; validate with loopback and 9600-baud frame capture.",
  },
  {
    id: "nxp-can-timing",
    title: "NXP FlexCAN Bus-Off on High-Load Telemetry Frame",
    mcu: "NXP i.MX RT1062",
    protocol: "CAN",
    symptom: "Node enters CAN_ERR_BUSOFF within 200ms when joining 500 kbps vehicle bus.",
    rootCause: "Illustrative mismatch: FlexCAN clock source derived from 24 MHz oscillator vs 80 MHz PLL assumption yields 480 kbps actual bitrate (+4% drift beyond ISO 11898-2 tolerance).",
    layersCorrelated: ["CCM_CSCMR2 clock tree", "FLEXCAN_CTRL1 PRESDIV/PROPSEG", "CAN frame bit-width trace"],
    resolutionSummary: "Recompute PRESDIV and time quanta from verified 24 MHz root clock; confirm bit period of 2.00 µs on differential CANH/CANL.",
  },
];

export const ARCHITECTURE_LAYERS = [
  {
    layer: "01",
    title: "Multi-Modal Ingestion & Static Parsers",
    implemented: "Interactive Workspace Preview UI + Typed Schemas",
    futureService: "FastAPI Ingestion Workers",
    details:
      "Normalizes C/C++ firmware headers, linker/pin maps, KiCad/JSON schematic netlists, PDF datasheets, and UART/SPI/I2C/CAN signal logs into structured spans.",
  },
  {
    layer: "02",
    title: "Technical Knowledge & Evidence Retrieval",
    implemented: "Structured Reference Chunks & Schema Contracts",
    futureService: "Qdrant Vector Index + Hybrid BM25 Retrieval",
    details:
      "Indexes MCU reference manuals, errata sheets, and register tables by part number and peripheral domain to ground every agent claim in cited pages.",
  },
  {
    layer: "03",
    title: "Stateful Multi-Agent Correlation Graph",
    implemented: "Interactive 8-Agent Flow Simulation & State Types",
    futureService: "LangGraph + Gemini Reasoning Orchestration",
    details:
      "Coordinates specialized firmware, circuit, protocol, log, and datasheet agents with an explicit Verification Agent gate before report synthesis.",
  },
  {
    layer: "04",
    title: "Persistence & Traceable Diagnostics",
    implemented: "PostgreSQL + Drizzle ORM Schema + Optional DB APIs",
    futureService: "Full Multi-Tenant Investigation History",
    details:
      "Stores projects, uploaded artifact manifests, agent execution traces, and confidence-bounded diagnostic reports with reproducible verification steps.",
  },
];
