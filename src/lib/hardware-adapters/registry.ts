import type {
  HardwareKnowledgeAdapter,
  HardwareMaturityLevel,
  SupportedMcuFamily,
} from "@/lib/backend-contracts";

export const MATURITY_DEFINITIONS: Record<
  HardwareMaturityLevel,
  { label: string; description: string }
> = {
  DESIGNED: {
    label: "DESIGNED",
    description: "Modular adapter interface and hardware profile defined for this MCU family.",
  },
  "DOCUMENTATION-INTEGRATED": {
    label: "DOCUMENTATION-INTEGRATED",
    description: "Vendor technical reference structure and pin/clock metadata integrated.",
  },
  "ANALYZER-IMPLEMENTED": {
    label: "ANALYZER-IMPLEMENTED",
    description: "Deterministic firmware/log extraction and cross-layer rules implemented.",
  },
  "EXPERIMENTALLY-VALIDATED": {
    label: "EXPERIMENTALLY-VALIDATED",
    description: "Verified with reproducible physical bench hardware tests.",
  },
};

export const HARDWARE_ADAPTER_REGISTRY: HardwareKnowledgeAdapter[] = [
  {
    id: "espressif-esp32",
    manufacturer: "Espressif Systems",
    familyId: "esp32",
    familyName: "Espressif ESP32 Family",
    variants: ["ESP32", "ESP32-S2", "ESP32-S3", "ESP32-C3", "ESP32-C6"],
    cpuArchitecture: "Xtensa LX6 / LX7 & 32-bit RISC-V (C3/C6)",
    maturity: "ANALYZER-IMPLEMENTED",
    maturityNote:
      "Primary physical demonstration target. Deterministic ESP-IDF/Arduino pin analyzer and software fault fixtures implemented; physical bench verification suite runs externally on hardware.",
    isPrimaryDemoPlatform: true,
    frameworks: ["ESP-IDF v5.x", "Arduino-ESP32", "MicroPython", "PlatformIO"],
    toolchains: ["xtensa-esp32-elf-gcc", "riscv32-esp-elf-gcc", "esptool.py"],
    documentationVersion: "ESP32 TRM v5.1 / ESP32-S3 TRM v1.4",
    documentationSources: [
      {
        title: "ESP32 Technical Reference Manual",
        version: "v5.1",
        sectionHighlight: "§4.2 Peripheral Signal List (GPIO Matrix) & §11 I2C Controller",
      },
      {
        title: "ESP32-WROOM-32 Datasheet",
        version: "v3.4",
        sectionHighlight: "§2.2 Pin Definitions & Strapping Pins (GPIO0, GPIO2, GPIO12, GPIO15)",
      },
      {
        title: "ESP32-S3 Technical Reference Manual",
        version: "v1.4",
        sectionHighlight: "§6 IO MUX & GPIO Matrix Routing",
      },
    ],
    pinMultiplexingModel:
      "Flexible GPIO Matrix maps internal peripheral signals (I2CEXT0/1, SPI, UART) to any output-capable pad; IO_MUX bypasses matrix for high-speed SPI.",
    clockModel: "APB_CLK (80 MHz nominal) feeding peripheral dividers & XTAL_CLK (40 MHz).",
    interruptModel: "Interrupt Matrix routing peripheral IRQs to Xtensa/RISC-V CPU interrupt lines.",
    memoryMapNote: "Harvard/Von Neumann IRAM, DRAM, Flash DROM/IROM mapped regions.",
    supportedProtocols: ["I2C", "SPI", "UART", "CAN"],
    hardwareErrataHighlights: [
      "GPIO34–GPIO39 on original ESP32 are input-only (cannot drive I2C SDA/SCL or SPI MOSI/SCK).",
      "GPIO6–GPIO11 on ESP32 are wired to internal SPI flash; reconfiguring causes crash/boot loop.",
      "Internal pull-ups (~45kΩ) are insufficient for 400kHz I2C; external 2.2kΩ–4.7kΩ pull-ups recommended.",
    ],
    gpioCapabilities: {
      totalPinsNote: "ESP32: GPIO0–39 (34–39 input-only); ESP32-S3: GPIO0–48 (USB-OTG on 19/20).",
      inputOnlyPins: ["GPIO34", "GPIO35", "GPIO36", "GPIO39"],
      bootStrappingPins: ["GPIO0", "GPIO2", "GPIO5", "GPIO12", "GPIO15"],
      defaultI2cPins: {
        sda: "GPIO21",
        scl: "GPIO22",
        note: "Common ESP32 DevKit reference default; GPIO Matrix allows remapping.",
      },
    },
  },
  {
    id: "stmicro-stm32",
    manufacturer: "STMicroelectronics",
    familyId: "stm32",
    familyName: "STMicroelectronics STM32",
    variants: ["STM32F0", "STM32F1", "STM32F4", "STM32G0", "STM32G4", "STM32H7", "STM32L4"],
    cpuArchitecture: "ARM Cortex-M0 / M3 / M4 / M7 / M33",
    maturity: "ANALYZER-IMPLEMENTED",
    maturityNote:
      "Deterministic STM32Cube/HAL pin, RCC clock enable, and SPI CPOL/CPHA parser implemented; hardware bench tests planned as next validation target.",
    isPrimaryDemoPlatform: false,
    frameworks: ["STM32Cube HAL / LL", "CMSIS", "Mbed / Zephyr", "PlatformIO"],
    toolchains: ["arm-none-eabi-gcc", "STM32CubeIDE", "Keil MDK", "IAR EWARM"],
    documentationVersion: "RM0090 Rev 20 (F4) / RM0433 (H7) / RM0440 (G4)",
    documentationSources: [
      {
        title: "STM32F407 Reference Manual (RM0090)",
        version: "Rev 20",
        sectionHighlight: "§8 GPIO Alternate Functions (AF0–AF15) & §27 I2C / §28 SPI",
      },
      {
        title: "STM32F103 Reference Manual (RM0008)",
        version: "Rev 21",
        sectionHighlight: "§9 AFIO_MAPR Remap Registers (distinct from F4 AFR)",
      },
    ],
    pinMultiplexingModel:
      "Fixed Alternate Function slots (AF0–AF15) via GPIOx_AFRL/AFRH (or AFIO_MAPR on F1); unlike ESP32, peripherals cannot route to arbitrary pins.",
    clockModel: "RCC clock tree (HSI/HSE -> PLL -> AHB/APB1/APB2); explicit peripheral clock gating required.",
    interruptModel: "ARM NVIC + EXTI line multiplexer (EXTICR1–4).",
    memoryMapNote: "0x08000000 Flash, 0x20000000 SRAM, 0x40000000 APB/AHB peripheral registers.",
    supportedProtocols: ["I2C", "SPI", "UART", "CAN"],
    hardwareErrataHighlights: [
      "Peripheral registers read/write silently fail if RCC_APBxENR clock bit is not enabled first.",
      "I2C pins require GPIO_MODE_AF_OD (Open-Drain); Push-Pull causes bus contention.",
      "STM32F1 I2C1 default PB6/PB7 vs remap PB8/PB9 uses AFIO_MAPR, not AFR.",
    ],
    gpioCapabilities: {
      totalPinsNote: "Ports GPIOA–GPIOI depending on package; 5V-tolerant (FT) pins marked per datasheet.",
      bootStrappingPins: ["BOOT0", "PB2 (BOOT1 on F1)"],
    },
  },
  {
    id: "microchip-avr-pic-sam",
    manufacturer: "Microchip Technology",
    familyId: "avr",
    familyName: "Microchip AVR / PIC / SAM",
    variants: ["AVR / ATmega", "ATtiny", "PIC16", "PIC18", "dsPIC", "SAMD21 / SAME54"],
    cpuArchitecture: "8-bit AVR / 8-bit & 16-bit PIC / ARM Cortex-M0+/M4/M7 (SAM)",
    maturity: "ANALYZER-IMPLEMENTED",
    maturityNote:
      "Arduino/AVR Wire (TWI), SPI, and Serial static rules implemented; PIC PPS & SAM SERCOM profiles defined.",
    isPrimaryDemoPlatform: false,
    frameworks: ["Arduino Core", "AVR-libc", "MPLAB Harmony / MCC", "ASF4"],
    toolchains: ["avr-gcc", "XC8 / XC16 / XC32", "MPLAB X", "Arduino IDE"],
    documentationVersion: "ATmega328P DS40002061B / SAMD21 DS40001882",
    documentationSources: [
      {
        title: "ATmega328P Complete Datasheet",
        version: "DS40002061B",
        sectionHighlight: "§22 2-wire Serial Interface (TWI) & §19 SPI",
      },
      {
        title: "PIC18 Peripheral Pin Select (PPS) Guide",
        version: "DS300101",
        sectionHighlight: "RPINR / RPOR unlock sequence & analog ANSEL default",
      },
    ],
    pinMultiplexingModel:
      "ATmega uses fixed TWI/SPI/USART pins; PIC16/18/dsPIC use Peripheral Pin Select (PPS) with ANSEL digital enable; SAM uses SERCOM pad mux.",
    clockModel: "Prescaled internal RC / external crystal; AVR fuses (CKDIV8) divide clock by 8.",
    interruptModel: "Fixed AVR vector table / PIC priority vectors / ARM NVIC on SAM.",
    memoryMapNote: "Harvard Flash/SRAM/EEPROM on AVR & PIC; unified ARM map on SAM.",
    supportedProtocols: ["I2C", "SPI", "UART"],
    hardwareErrataHighlights: [
      "ATmega328P Wire.begin() enables weak internal pull-ups (~20–50kΩ) unsuitable for multi-device 5V/3.3V mixed I2C.",
      "PIC pins default to analog input (ANSEL=1) at reset; digital reads return 0 until cleared.",
      "AVR SPI Master SS pin configured as floating input switches peripheral into Slave mode.",
    ],
    gpioCapabilities: {
      totalPinsNote: "PORTB/PORTC/PORTD (AVR); TRIS/LAT/PORT/ANSEL (PIC); SERCOM pads (SAM).",
      defaultI2cPins: {
        sda: "PC4 (A4 on Uno)",
        scl: "PC5 (A5 on Uno)",
        note: "ATmega328P hardware TWI fixed pins (cannot remap via software).",
      },
    },
  },
  {
    id: "raspberrypi-rp2040",
    manufacturer: "Raspberry Pi",
    familyId: "rp2040",
    familyName: "Raspberry Pi RP2040 / RP2350",
    variants: ["RP2040", "RP2350"],
    cpuArchitecture: "Dual ARM Cortex-M0+ (RP2040) / Dual Cortex-M33 & Hazard3 RISC-V (RP2350)",
    maturity: "ANALYZER-IMPLEMENTED",
    maturityNote:
      "Pico SDK gpio_set_function, i2c0/i2c1 bank rules, and uart_init analyzer implemented.",
    isPrimaryDemoPlatform: false,
    frameworks: ["Pico C/C++ SDK", "MicroPython", "Arduino-Pico", "Embassy Rust"],
    toolchains: ["arm-none-eabi-gcc", "CMake + Ninja", "picotool"],
    documentationVersion: "RP2040 Datasheet (2024) / RP2350 Datasheet",
    documentationSources: [
      {
        title: "RP2040 Datasheet",
        version: "Build 2024",
        sectionHighlight: "§2.19.2 GPIO Functions Table 279 (i2c0 vs i2c1 & uart0 vs uart1)",
      },
    ],
    pinMultiplexingModel:
      "IO_BANK0 FUNCSEL matrix maps specific GPIOs strictly to i2c0 vs i2c1 and uart0 vs uart1 (modulo-4 bank rules).",
    clockModel: "XOSC (12 MHz) -> PLL_SYS (125 MHz / 150 MHz) -> CLK_PERI.",
    interruptModel: "Dual-core NVIC with SIO FIFO inter-core IRQ and PIO IRQs.",
    memoryMapNote: "XIP external QSPI Flash at 0x10000000, striped SRAM at 0x20000000.",
    supportedProtocols: ["I2C", "SPI", "UART"],
    hardwareErrataHighlights: [
      "Assigning GPIO2/GPIO3 (which belong to i2c1) while initializing i2c0 silently produces no bus output.",
      "Omitting gpio_set_function(pin, GPIO_FUNC_I2C) leaves pins in high-impedance SIO mode.",
      "RP2040-E5 / E9 pad leakage errata affects high-impedance sensor pull-downs if misconfigured.",
    ],
    gpioCapabilities: {
      totalPinsNote: "GPIO0–GPIO29; every peripheral block binds to alternating pairs of GPIOs.",
      defaultI2cPins: {
        sda: "GPIO4 (i2c0 default)",
        scl: "GPIO5 (i2c0 default)",
        note: "i2c0 maps to GPIO 0/1, 4/5, 8/9, 12/13, 16/17, 20/21; i2c1 maps to 2/3, 6/7, 10/11, 14/15, 18/19, 26/27.",
      },
    },
  },
  {
    id: "nordic-nrf",
    manufacturer: "Nordic Semiconductor",
    familyId: "nordic",
    familyName: "Nordic nRF52 / nRF53 / nRF54",
    variants: ["nRF52", "nRF53", "nRF54"],
    cpuArchitecture: "ARM Cortex-M4F / Dual Cortex-M33 (nRF53 / nRF54L)",
    maturity: "DOCUMENTATION-INTEGRATED",
    maturityNote:
      "Zephyr devicetree pinctrl & TWIM/SPIM/UARTE register knowledge integrated; dedicated static C parser adapter planned.",
    isPrimaryDemoPlatform: false,
    frameworks: ["nRF Connect SDK (Zephyr RTOS)", "nRF5 SDK"],
    toolchains: ["west / Zephyr SDK", "SES / VS Code nRF Connect"],
    documentationVersion: "nRF52840 PS v1.8 / nRF5340 PS v1.3",
    documentationSources: [
      {
        title: "nRF52840 Product Specification",
        version: "v1.8",
        sectionHighlight: "§6.31 TWIM PSEL & EasyDMA RAM pointer constraints",
      },
    ],
    pinMultiplexingModel: "Any GPIO via PSEL.SDA/SCL registers (Zephyr pinctrl overlay); watch NFC pins P0.09/P0.10.",
    clockModel: "HFCLK (64 MHz) & LFCLK (32.768 kHz).",
    interruptModel: "ARM NVIC + PPI / DPPI hardware event interconnect.",
    memoryMapNote: "EasyDMA peripherals require TX/RX buffers in Data RAM, never Flash.",
    supportedProtocols: ["I2C", "SPI", "UART"],
    hardwareErrataHighlights: [
      "EasyDMA TWIM/SPIM triggers bus error if TX buffer resides in const Flash (.rodata).",
      "NFC pins P0.09/P0.10 require CONFIG_NFCT_PINS_AS_GPIOS=y in UICR before GPIO use.",
    ],
    gpioCapabilities: {
      totalPinsNote: "P0.00–P0.31 (+ P1.00–P1.15 on nRF52840/5340); low-frequency radio interference constraints near RF pins.",
    },
  },
  {
    id: "nxp-imx-lpc-kinetis",
    manufacturer: "NXP Semiconductors",
    familyId: "nxp",
    familyName: "NXP LPC / Kinetis / i.MX RT",
    variants: ["LPC", "Kinetis", "i.MX RT"],
    cpuArchitecture: "ARM Cortex-M0+ / M4F / M7 / M33",
    maturity: "DOCUMENTATION-INTEGRATED",
    maturityNote:
      "IOMUXC SION loopback bit, Flexcomm, and FlexCAN clock-tree documentation rules integrated.",
    isPrimaryDemoPlatform: false,
    frameworks: ["MCUXpresso SDK", "Zephyr RTOS"],
    toolchains: ["MCUXpresso IDE", "arm-none-eabi-gcc", "IAR"],
    documentationVersion: "IMXRT1060RM Rev 3 / LPC55S6x UM11126",
    documentationSources: [
      {
        title: "i.MX RT1060 Processor Reference Manual",
        version: "Rev 3",
        sectionHighlight: "§11 IOMUXC SION Bit & §47 LPI2C / §44 FlexCAN",
      },
    ],
    pinMultiplexingModel: "IOMUXC_SW_MUX_CTL_PAD (i.MX RT) / IOCON (LPC) / PORT_PCR (Kinetis).",
    clockModel: "CCM PLL & clock root dividers (OSC 24 MHz default).",
    interruptModel: "ARM NVIC with peripheral IRQ routing.",
    memoryMapNote: "FlexSPI XIP external flash + ITCM/DTCM/OCRAM.",
    supportedProtocols: ["I2C", "SPI", "UART", "CAN"],
    hardwareErrataHighlights: [
      "LPI2C on i.MX RT requires SION (Software Input On) bit enabled on SCL/SDA IOMUXC pads to sense bus arbitration.",
      "FlexCAN clock source selection in CCM_CSCMR2 often mismatches baud prescalers.",
    ],
    gpioCapabilities: {
      totalPinsNote: "Pad-specific drive strength, open-drain (ODE), and SION input loopback bits.",
    },
  },
  {
    id: "ti-msp-c2000",
    manufacturer: "Texas Instruments",
    familyId: "ti",
    familyName: "TI MSP430 / MSPM0 / C2000",
    variants: ["MSP430", "MSPM0", "C2000"],
    cpuArchitecture: "16-bit MSP430 RISC / ARM Cortex-M0+ (MSPM0) / 32-bit C28x DSP",
    maturity: "DESIGNED",
    maturityNote: "Hardware adapter specification defined (PM5CTL0 LOCKLPM5, EALLOW, eUSCI/IOMUX rules).",
    isPrimaryDemoPlatform: false,
    frameworks: ["TI DriverLib / SysConfig", "MSPM0 SDK", "C2000Ware"],
    toolchains: ["Code Composer Studio (CCS)", "tiarmclang", "msp430-gcc"],
    documentationVersion: "MSP430FR59xx SLAU367P / MSPM0G350x TRM",
    documentationSources: [
      {
        title: "MSP430FR5xx/6xx Family User's Guide",
        version: "SLAU367P",
        sectionHighlight: "§12 Digital I/O LOCKLPM5 & §32 eUSCI_B I2C",
      },
    ],
    pinMultiplexingModel: "PxSEL0/PxSEL1 (MSP430), IOMUX PINCM (MSPM0), GPxMUX1/2 (C2000).",
    clockModel: "CS / DCO / SysOsc; C2000 SYSPLL with EALLOW protected writes.",
    interruptModel: "Dedicated peripheral vectors / PIE vector table on C2000.",
    memoryMapNote: "FRAM unified memory (MSP430FR) / Flash+RAM (MSPM0/C2000).",
    supportedProtocols: ["I2C", "SPI", "UART", "CAN"],
    hardwareErrataHighlights: [
      "MSP430FR devices hold all GPIO pins in high-Z until PM5CTL0 &= ~LOCKLPM5 executes.",
      "C2000 mux registers silently ignore writes without EALLOW / EDIS guards.",
    ],
    gpioCapabilities: {
      totalPinsNote: "Architecture-specific PxSEL, PINCM, or EALLOW-protected GPxMUX.",
    },
  },
  {
    id: "renesas-ra-rx-rl78",
    manufacturer: "Renesas Electronics",
    familyId: "renesas",
    familyName: "Renesas RA / RX / RL78",
    variants: ["RA", "RX", "RL78"],
    cpuArchitecture: "ARM Cortex-M23/M33/M4 (RA) / RXv2/v3 / 16-bit RL78",
    maturity: "DESIGNED",
    maturityNote: "Adapter interface defined for FSP PFS pin configurator & PWPR protection registers.",
    isPrimaryDemoPlatform: false,
    frameworks: ["Renesas FSP (Flexible Software Package)", "Smart Configurator"],
    toolchains: ["e2 studio", "GCC ARM / CC-RX / LLVM RL78"],
    documentationVersion: "RA6M5 User's Manual R01UH0891",
    documentationSources: [
      {
        title: "RA6M5 Group User's Manual",
        version: "Rev 1.10",
        sectionHighlight: "§19 I/O Ports (PWPR & PmnPFS) & §31 RIIC",
      },
    ],
    pinMultiplexingModel: "PmnPFS Pin Function Select register unlocked via PWPR.B0WI / PFSWE.",
    clockModel: "MOSC / HOCO / PLL2 with Module Stop Control Registers (MSTPCR).",
    interruptModel: "ICU Event Link Controller (ELC) + NVIC.",
    memoryMapNote: "Code Flash + Data Flash + SRAM.",
    supportedProtocols: ["I2C", "SPI", "UART", "CAN"],
    hardwareErrataHighlights: [
      "PmnPFS writes are ignored unless PWPR write-protect bits are cleared in strict sequence.",
      "Modules remain held off after reset until MSTPCR bit is cleared.",
    ],
    gpioCapabilities: {
      totalPinsNote: "Port-bit PmnPFS registers with drive/pull-up/open-drain fields.",
    },
  },
  {
    id: "infineon-psoc-xmc-aurix",
    manufacturer: "Infineon Technologies",
    familyId: "infineon",
    familyName: "Infineon PSoC / XMC / AURIX",
    variants: ["PSoC", "XMC", "AURIX"],
    cpuArchitecture: "ARM Cortex-M0+/M4/M33 (PSoC/XMC) & TriCore (AURIX)",
    maturity: "DESIGNED",
    maturityNote: "Adapter interface defined for ModusToolbox HSIOM / TriCore port multiplexing.",
    isPrimaryDemoPlatform: false,
    frameworks: ["ModusToolbox PDL", "DAVE", "AURIX iLLD"],
    toolchains: ["arm-none-eabi-gcc", "TASKING TriCore", "ModusToolbox"],
    documentationVersion: "PSoC 6 Architecture TRM / AURIX TC3xx UM",
    documentationSources: [
      {
        title: "PSoC 6 Architecture TRM",
        version: "Rev *C",
        sectionHighlight: "HSIOM (High-Speed I/O Matrix) & SCB (Serial Comm Block)",
      },
    ],
    pinMultiplexingModel: "HSIOM_PRT_PORT_SEL (PSoC) / IOCR (XMC/AURIX) routing.",
    clockModel: "PeriClock dividers mapped per Serial Communication Block (SCB).",
    interruptModel: "System Interrupt Mux -> NVIC / TriCore IR.",
    memoryMapNote: "Dual-core CM0+/CM4 or TriCore MultiCAN+ memory partitions.",
    supportedProtocols: ["I2C", "SPI", "UART", "CAN"],
    hardwareErrataHighlights: [
      "PSoC SCB blocks fail silently if peripheral clock divider is left unassigned.",
    ],
    gpioCapabilities: {
      totalPinsNote: "Programmable drive modes (DM) paired with HSIOM routing.",
    },
  },
  {
    id: "additional-gd32-ch32-8051",
    manufacturer: "GigaDevice / WCH / MCS-51",
    familyId: "additional",
    familyName: "GD32 / CH32 / 8051-Based",
    variants: ["GD32", "CH32 (RISC-V)", "8051-Based"],
    cpuArchitecture: "ARM Cortex-M / QingKe RISC-V / 8051",
    maturity: "DESIGNED",
    maturityNote:
      "Adapter interface defined for documented GD32 RCU, WCH CH32V PFIC/GPIO, and 8051 SFR ports.",
    isPrimaryDemoPlatform: false,
    frameworks: ["GD32 Firmware Library", "WCH MounRiver SDK", "SDCC / Keil C51"],
    toolchains: ["arm-none-eabi-gcc", "riscv-none-embed-gcc", "SDCC"],
    documentationVersion: "GD32F10x/F4xx UM / CH32V307 RM / 8051 SFR Spec",
    documentationSources: [
      {
        title: "GD32 & CH32V Reference Manuals",
        version: "V1.x",
        sectionHighlight: "RCU Clock Gating & Alternate Pin Remap Differences vs STM32",
      },
    ],
    pinMultiplexingModel: "Vendor-specific AFIO/GPIO_CTL; never assume 1:1 errata or flash wait-state parity with STM32.",
    clockModel: "Vendor RCU / RCC PLL (wait states & HSI startup timings differ from STM32).",
    interruptModel: "NVIC / QingKe PFIC / 8051 IE SFR.",
    memoryMapNote: "Architecture-dependent Flash/SRAM/XDATA layout.",
    supportedProtocols: ["I2C", "SPI", "UART", "CAN"],
    hardwareErrataHighlights: [
      "Drop-in STM32 binaries may fail on GD32/CH32 due to PLL startup latency and flash wait-state differences.",
    ],
    gpioCapabilities: {
      totalPinsNote: "Requires exact vendor datasheet verification before register transfer.",
    },
  },
];

export function getHardwareAdapter(familyId: SupportedMcuFamily): HardwareKnowledgeAdapter {
  return (
    HARDWARE_ADAPTER_REGISTRY.find((adapter) => adapter.familyId === familyId) ??
    HARDWARE_ADAPTER_REGISTRY[0]!
  );
}
