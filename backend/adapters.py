from __future__ import annotations

from typing import TypedDict

HARDWARE_ADAPTERS: dict[str, dict] = {
    "esp32": {
        "manufacturer": "Espressif Systems",
        "familyName": "Espressif ESP32 Family",
        "maturity": "ANALYZER-IMPLEMENTED",
        "pinMultiplexingModel": "Flexible GPIO Matrix maps I2C/SPI/UART signals to arbitrary output-capable GPIOs; GPIO34-39 are input-only; GPIO6-11 wire to internal SPI flash.",
        "documentation": [
            {
                "title": "ESP32 Technical Reference Manual",
                "version": "v5.1",
                "section": "§4.2 Peripheral Signal List & §11.2 I2C Controller",
                "excerpt": "I2C0 internal signals (I2CEXT0_SDA_OUT/IN, I2CEXT0_SCL_OUT/IN) route through the GPIO Matrix. Initialization succeeds silently even if mapped pins differ from PCB sensor traces.",
            },
            {
                "title": "ESP32-WROOM-32 Datasheet",
                "version": "v3.4",
                "section": "§2.2 Pin Definitions & Strapping Pins",
                "excerpt": "IO21 (Pin 33) and IO22 (Pin 36) are standard bidirectional GPIOs commonly wired as I2C SDA/SCL; GPIO34-39 are input-only pads.",
            },
        ],
    },
    "stm32": {
        "manufacturer": "STMicroelectronics",
        "familyName": "STMicroelectronics STM32",
        "maturity": "ANALYZER-IMPLEMENTED",
        "pinMultiplexingModel": "Fixed Alternate Function slots (AF0-AF15) via GPIOx_AFRL/AFRH (or AFIO_MAPR on F1) with explicit RCC_APBxENR clock gating.",
        "documentation": [
            {
                "title": "STM32F407 Reference Manual (RM0090)",
                "version": "Rev 20",
                "section": "§8 GPIO Alternate Functions & §28 SPI Control Register 1",
                "excerpt": "Alternate functions are fixed per pin; SPI CPOL/CPHA mismatch shifts data sampling by half a clock cycle.",
            }
        ],
    },
    "avr": {
        "manufacturer": "Microchip Technology",
        "familyName": "Microchip AVR / PIC / SAM",
        "maturity": "ANALYZER-IMPLEMENTED",
        "pinMultiplexingModel": "Fixed hardware TWI/SPI/USART pins on ATmega; Peripheral Pin Select (PPS) with ANSEL digital enable on PIC16/18.",
        "documentation": [
            {
                "title": "ATmega328P Datasheet",
                "version": "DS40002061B",
                "section": "§22 2-wire Serial Interface (TWI)",
                "excerpt": "Hardware TWI pins on ATmega328P are fixed at PC4 (SDA) and PC5 (SCL) and require external pull-up resistors for reliable bus rise times.",
            }
        ],
    },
    "rp2040": {
        "manufacturer": "Raspberry Pi",
        "familyName": "Raspberry Pi RP2040 / RP2350",
        "maturity": "ANALYZER-IMPLEMENTED",
        "pinMultiplexingModel": "IO_BANK0 FUNCSEL binds alternating pin pairs strictly to i2c0 vs i2c1 and uart0 vs uart1 (Datasheet Table 279).",
        "documentation": [
            {
                "title": "RP2040 Datasheet",
                "version": "2024",
                "section": "§2.19.2 GPIO Functions Table 279",
                "excerpt": "Each GPIO maps to a fixed peripheral instance (i2c0 vs i2c1); mismatched instance selection produces silent bus lines.",
            }
        ],
    },
}


def get_adapter(family: str) -> dict:
    if family in HARDWARE_ADAPTERS:
        return HARDWARE_ADAPTERS[family]
    return {
        "manufacturer": "Multi-Vendor Adapter",
        "familyName": family.upper(),
        "maturity": "DOCUMENTATION-INTEGRATED" if family in {"nordic", "nxp"} else "DESIGNED",
        "pinMultiplexingModel": f"Vendor-specific pin multiplexing adapter for {family.upper()}; consult vendor reference manual before register comparison.",
        "documentation": [
            {
                "title": f"{family.upper()} Vendor Reference Profile",
                "version": "Adapter Interface",
                "section": "PinMux & Peripheral Configuration",
                "excerpt": "Adapter interface defined; upload official datasheet PDF or vector index for full register citations.",
            }
        ],
    }
