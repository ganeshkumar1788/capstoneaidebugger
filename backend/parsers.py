from __future__ import annotations

import re
from typing import Any


def normalize_pin_token(raw: str, macros: dict[str, str]) -> str:
    cleaned = raw.strip().rstrip(";,)")
    if cleaned in macros:
        return normalize_pin_token(macros[cleaned], {})
    m = re.search(r"GPIO_NUM_(\d+)", cleaned, re.IGNORECASE)
    if m:
        return f"GPIO{m.group(1)}"
    if re.fullmatch(r"\d{1,2}", cleaned):
        return f"GPIO{cleaned}"
    stm = re.search(r"GPIO_PIN_(\d+)", cleaned, re.IGNORECASE)
    if stm:
        return f"PIN_{stm.group(1)}"
    return cleaned


def parse_firmware_files(files: list[dict[str, Any]], mcu_family: str) -> dict[str, Any]:
    pin_assignments: list[dict[str, Any]] = []
    bus_configs: list[dict[str, Any]] = []
    suspicious_patterns: list[dict[str, Any]] = []
    macros: dict[str, str] = {}

    for f in files:
        content = str(f.get("content", ""))
        for line in content.splitlines():
            dm = re.match(r"^\s*#define\s+([A-Za-z_][A-Za-z0-9_]*)\s+([^\s/]+)", line)
            if dm:
                macros[dm.group(1)] = dm.group(2)
            cm = re.match(
                r"^\s*(?:static\s+)?const\s+(?:int|uint8_t|gpio_num_t|uint)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^;]+);",
                line,
            )
            if cm:
                macros[cm.group(1)] = cm.group(2).strip()

    for f in files:
        filename = str(f.get("filename", "firmware.c"))
        content = str(f.get("content", ""))
        lines = content.splitlines()

        for idx, line in enumerate(lines, start=1):
            sda = re.search(r"\.sda_io_num\s*=\s*([^,\n/]+)", line)
            if sda:
                pin_assignments.append(
                    {
                        "signalRole": "I2C_SDA",
                        "busInstance": "I2C_NUM_0",
                        "assignedPin": normalize_pin_token(sda.group(1), macros),
                        "filePath": filename,
                        "lineNumber": idx,
                        "rawExpression": line.strip(),
                    }
                )
            scl = re.search(r"\.scl_io_num\s*=\s*([^,\n/]+)", line)
            if scl:
                pin_assignments.append(
                    {
                        "signalRole": "I2C_SCL",
                        "busInstance": "I2C_NUM_0",
                        "assignedPin": normalize_pin_token(scl.group(1), macros),
                        "filePath": filename,
                        "lineNumber": idx,
                        "rawExpression": line.strip(),
                    }
                )
            wire = re.search(r"Wire\.begin\s*\(\s*([^,)]+)\s*,\s*([^)]+)\)", line)
            if wire:
                pin_assignments.append(
                    {
                        "signalRole": "I2C_SDA",
                        "busInstance": "Wire",
                        "assignedPin": normalize_pin_token(wire.group(1), macros),
                        "filePath": filename,
                        "lineNumber": idx,
                        "rawExpression": line.strip(),
                    }
                )
                pin_assignments.append(
                    {
                        "signalRole": "I2C_SCL",
                        "busInstance": "Wire",
                        "assignedPin": normalize_pin_token(wire.group(2), macros),
                        "filePath": filename,
                        "lineNumber": idx,
                        "rawExpression": line.strip(),
                    }
                )
            rp = re.search(
                r"gpio_set_function\s*\(\s*([^,]+)\s*,\s*(GPIO_FUNC_(?:I2C|UART|SPI))\s*\)",
                line,
            )
            if rp:
                fn = rp.group(2)
                role = "I2C_PIN" if "I2C" in fn else ("UART_PIN" if "UART" in fn else "SPI_PIN")
                pin_assignments.append(
                    {
                        "signalRole": role,
                        "busInstance": "IO_BANK0" if mcu_family == "rp2040" else "GPIO_FUNC",
                        "assignedPin": normalize_pin_token(rp.group(1), macros),
                        "filePath": filename,
                        "lineNumber": idx,
                        "rawExpression": line.strip(),
                    }
                )
            cpol = re.search(r"\.CLKPolarity\s*=\s*(SPI_POLARITY_[A-Z]+)", line)
            if cpol:
                bus_configs.append(
                    {
                        "protocol": "SPI",
                        "instance": "STM32_SPI",
                        "parameters": {"CLKPolarity": cpol.group(1)},
                        "filePath": filename,
                        "lineNumber": idx,
                    }
                )

        if mcu_family == "esp32":
            for pa in pin_assignments:
                if pa["filePath"] != filename:
                    continue
                m = re.search(r"GPIO(\d+)", pa["assignedPin"])
                if m:
                    num = int(m.group(1))
                    if 34 <= num <= 39:
                        suspicious_patterns.append(
                            {
                                "summary": f"{pa['assignedPin']} is input-only on original ESP32 silicon and cannot drive {pa['signalRole']}.",
                                "filePath": filename,
                                "lineNumber": pa["lineNumber"],
                            }
                        )
                    elif 6 <= num <= 11:
                        suspicious_patterns.append(
                            {
                                "summary": f"{pa['assignedPin']} is wired to internal SPI flash on ESP32 modules.",
                                "filePath": filename,
                                "lineNumber": pa["lineNumber"],
                            }
                        )

        if mcu_family == "rp2040":
            uses_i2c0 = bool(re.search(r"\bi2c0\b", content))
            uses_i2c1 = bool(re.search(r"\bi2c1\b", content))
            for pa in pin_assignments:
                if pa["filePath"] == filename and pa["signalRole"] == "I2C_PIN":
                    m = re.search(r"GPIO(\d+)", pa["assignedPin"])
                    if m:
                        gnum = int(m.group(1))
                        belongs_0 = (gnum // 2) % 2 == 0
                        if uses_i2c0 and not uses_i2c1 and not belongs_0:
                            suspicious_patterns.append(
                                {
                                    "summary": f"RP2040 GPIO{gnum} maps to hardware block i2c1 per Table 279, while firmware initializes i2c0.",
                                    "filePath": filename,
                                    "lineNumber": pa["lineNumber"],
                                }
                            )

    return {
        "languageDetected": str(files[0].get("language", "c")) if files else "none",
        "pinAssignments": pin_assignments,
        "busConfigs": bus_configs,
        "suspiciousPatterns": suspicious_patterns,
    }


def parse_error_evidence(screenshots: list[dict[str, Any]], logs: list[dict[str, Any]]) -> dict[str, Any]:
    raw_snippets: list[dict[str, str]] = []
    error_types: set[str] = set()
    detected_protocols: set[str] = set()
    exception_codes: set[str] = set()
    file_line_refs: list[dict[str, Any]] = []

    for s in screenshots:
        txt = str(s.get("extractedText", "")).strip()
        if txt:
            raw_snippets.append({"source": f"Screenshot ({s.get('ideOrTool', 'IDE')})", "text": txt})
    for l in logs:
        txt = str(l.get("content", "")).strip()
        if txt:
            raw_snippets.append({"source": str(l.get("sourceLabel", "Log")), "text": txt})

    for sn in raw_snippets:
        t = sn["text"]
        if re.search(r"i2c|twi|sda|scl|0x76|0x77", t, re.IGNORECASE):
            detected_protocols.add("I2C")
        if re.search(r"spi|mosi|miso|sclk|cpol|cpha|who_am_i", t, re.IGNORECASE):
            detected_protocols.add("SPI")
        if re.search(r"uart|serial|baud|rx|tx|framing", t, re.IGNORECASE):
            detected_protocols.add("UART")
        if re.search(r"can|twai|flexcan|busoff|bus-off", t, re.IGNORECASE):
            detected_protocols.add("CAN")

        if re.search(r"timeout|ESP_ERR_TIMEOUT|HAL_TIMEOUT", t, re.IGNORECASE):
            error_types.add("Communication / Bus Timeout")
        if re.search(r"nack|nak|no ack", t, re.IGNORECASE):
            error_types.add("Target NACK / Missing Acknowledge")
        if re.search(r"mismatch|0xD4|shifted|garbled", t, re.IGNORECASE):
            error_types.add("Protocol Framing / Bit-Shift Anomaly")
        if re.search(r"guru meditation|hardfault|panic|backtrace", t, re.IGNORECASE):
            error_types.add("Runtime Exception / Hardware Fault")
        if re.search(r"error:|undefined reference|undeclared", t, re.IGNORECASE):
            error_types.add("Compiler / Linker Build Failure")

        for code in re.findall(r"\b(?:ESP_ERR_[A-Z0-9_]+|HAL_[A-Z0-9_]+|CAN_ERR_[A-Z0-9_]+|0x[0-9A-Fa-f]{2,8})\b", t):
            exception_codes.add(code)

        for line in t.splitlines():
            ref = re.search(r"([A-Za-z0-9_./\\-]+\.(?:c|cpp|h|hpp|ino|py)):(\d+)", line)
            if ref:
                file_line_refs.append({"file": ref.group(1), "line": int(ref.group(2)), "context": line.strip()})

    return {
        "errorTypes": sorted(error_types),
        "detectedProtocols": sorted(detected_protocols),
        "exceptionCodes": sorted(exception_codes),
        "fileLineReferences": file_line_refs,
        "rawSnippets": raw_snippets,
    }
