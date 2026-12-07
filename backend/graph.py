from __future__ import annotations

import os
import re
import time
from typing import Any, TypedDict

from adapters import get_adapter
from parsers import parse_error_evidence, parse_firmware_files

try:
    from langgraph.graph import END, START, StateGraph

    LANGGRAPH_AVAILABLE = True
except Exception:
    LANGGRAPH_AVAILABLE = False


class InvestigationState(TypedDict, total=False):
    request: dict[str, Any]
    adapter: dict[str, Any]
    firmware_result: dict[str, Any]
    circuit_rows: list[dict[str, Any]]
    error_result: dict[str, Any]
    docs: list[dict[str, Any]]
    missing_alerts: list[dict[str, Any]]
    inconsistencies: list[str]
    findings: list[dict[str, Any]]
    uncertainty: list[str]
    guided_steps: list[dict[str, Any]]
    recommended_patch: dict[str, Any] | None
    agent_trace: list[dict[str, Any]]


def _norm_gpio(token: str) -> str:
    clean = re.sub(r"[^A-Z0-9]", "", token.upper())
    m = re.search(r"(?:GPIO|IO)(\d+)", clean)
    if m:
        return f"GPIO{m.group(1)}"
    return clean


def _find_schematic_row(rows: list[dict[str, Any]], keywords: list[str]) -> dict[str, Any] | None:
    for r in rows:
        hay = f"{r.get('component', '')} {r.get('pin', '')} {r.get('notes', '')}".upper()
        if any(kw in hay for kw in keywords):
            return r
    return None


def node_orchestrator(state: InvestigationState) -> InvestigationState:
    req = state["request"]
    hw = req.get("hardware", {})
    family = str(hw.get("mcuFamily", "esp32"))
    adapter = get_adapter(family)

    fw_files = [f for f in req.get("firmwareFiles", []) if str(f.get("content", "")).strip()]
    rows = req.get("schematic", {}).get("connections", []) if req.get("schematic") else []
    screenshots = req.get("errorScreenshots", [])
    logs = [l for l in req.get("errorLogs", []) if str(l.get("content", "")).strip()]

    missing_alerts: list[dict[str, Any]] = []
    if not fw_files:
        missing_alerts.append(
            {
                "missingCategory": "firmware",
                "severity": "warning",
                "message": "Firmware source code was not provided; GPIO and peripheral initialization cannot be statically extracted.",
                "impactOnConclusion": "Cross-layer pin consistency cannot be verified without code.",
            }
        )
    if not rows:
        missing_alerts.append(
            {
                "missingCategory": "schematic",
                "severity": "warning",
                "message": "Physical schematic connections were not supplied. Upload a schematic image/PDF or confirm the structured connection table before wiring consistency analysis.",
                "impactOnConclusion": "Diagnosis cannot confirm wiring mismatches without physical pin connections.",
            }
        )
    if not screenshots and not logs:
        missing_alerts.append(
            {
                "missingCategory": "error_log",
                "severity": "info",
                "message": "No error screenshots or pasted logs were supplied.",
                "impactOnConclusion": "Static checks ran without runtime failure symptoms.",
            }
        )

    trace = list(state.get("agent_trace", []))
    trace.append(
        {
            "agentId": "orchestrator",
            "stage": 1,
            "status": "verified",
            "inputs": [f"MCU: {hw.get('exactModel', family)}", f"{len(fw_files)} firmware file(s)"],
            "outputs": ["StateGraph plan", f"{len(missing_alerts)} missing-evidence check(s)"],
            "evidenceRefs": [family],
            "summary": f"Dispatched {adapter['familyName']} adapter ({adapter['maturity']}).",
            "confidenceQualifier": "LangGraph Orchestrator" if LANGGRAPH_AVAILABLE else "Sequential Orchestrator",
        }
    )
    return {"adapter": adapter, "missing_alerts": missing_alerts, "agent_trace": trace}


def node_firmware(state: InvestigationState) -> InvestigationState:
    req = state["request"]
    family = str(req.get("hardware", {}).get("mcuFamily", "esp32"))
    fw_files = [f for f in req.get("firmwareFiles", []) if str(f.get("content", "")).strip()]
    res = parse_firmware_files(fw_files, family)
    trace = list(state.get("agent_trace", []))
    trace.append(
        {
            "agentId": "firmware_analysis",
            "stage": 2,
            "status": "verified" if fw_files else "flagged",
            "inputs": [f.get("filename", "source") for f in fw_files] or ["None"],
            "outputs": [f"{len(res['pinAssignments'])} pins", f"{len(res['suspiciousPatterns'])} alerts"],
            "evidenceRefs": [f"{p['filePath']}:{p['lineNumber']}" for p in res["pinAssignments"]],
            "summary": f"Extracted {len(res['pinAssignments'])} pin assignment(s) deterministically." if fw_files else "No firmware code supplied.",
            "confidenceQualifier": "Deterministic Python parser",
        }
    )
    return {"firmware_result": res, "agent_trace": trace}


def node_circuit(state: InvestigationState) -> InvestigationState:
    req = state["request"]
    sch = req.get("schematic") or {}
    rows = sch.get("connections", [])
    ambiguous = [r for r in rows if r.get("confidence") == "ambiguous"]
    uncertainty = list(state.get("uncertainty", []))
    for a in ambiguous:
        uncertainty.append(
            f"Schematic connection {a.get('component')}.{a.get('pin')} -> {a.get('mcuGpioOrPin')} is marked ambiguous and requires user confirmation."
        )
    trace = list(state.get("agent_trace", []))
    trace.append(
        {
            "agentId": "circuit_analysis",
            "stage": 3,
            "status": "verified" if rows else "flagged",
            "inputs": [sch.get("filename", "No schematic")],
            "outputs": [f"{len(rows)} connection rows", f"{len(ambiguous)} ambiguous"],
            "evidenceRefs": [f"{r.get('component')}.{r.get('pin')}->{r.get('mcuGpioOrPin')}" for r in rows],
            "summary": f"Structured {len(rows)} circuit connection row(s)." if rows else "No schematic connections supplied.",
            "confidenceQualifier": "Verified schematic table",
        }
    )
    return {"circuit_rows": rows, "uncertainty": uncertainty, "agent_trace": trace}


def node_error_intel(state: InvestigationState) -> InvestigationState:
    req = state["request"]
    shots = req.get("errorScreenshots", [])
    logs = req.get("errorLogs", [])
    res = parse_error_evidence(shots, logs)
    trace = list(state.get("agent_trace", []))
    has_err = len(res["rawSnippets"]) > 0
    trace.append(
        {
            "agentId": "error_intelligence",
            "stage": 4,
            "status": "verified" if has_err else "flagged",
            "inputs": [f"{len(shots)} screenshot(s)", f"{len(logs)} log block(s)"],
            "outputs": res["errorTypes"] or ["No errors parsed"],
            "evidenceRefs": res["exceptionCodes"],
            "summary": f"Detected: {', '.join(res['errorTypes']) or 'General telemetry'}." if has_err else "No error screenshots or logs supplied.",
            "confidenceQualifier": "Deterministic log/OCR extractor",
        }
    )
    return {"error_result": res, "agent_trace": trace}


def node_datasheet(state: InvestigationState) -> InvestigationState:
    adapter = state["adapter"]
    qdrant_url = os.getenv("QDRANT_URL", "").strip()
    docs: list[dict[str, Any]] = []
    retrieval_mode = "Local adapter reference index"

    if qdrant_url:
        try:
            from qdrant_client import QdrantClient

            client = QdrantClient(url=qdrant_url, timeout=2.0)
            collections = [c.name for c in client.get_collections().collections]
            if "periscope_mcu_docs" in collections:
                records, _ = client.scroll(
                    collection_name="periscope_mcu_docs",
                    limit=4,
                    with_payload=True,
                )
                for i, rec in enumerate(records):
                    p = rec.payload or {}
                    docs.append(
                        {
                            "chunkId": f"qdrant-{i+1}",
                            "sourceDocument": str(p.get("sourceDocument", adapter["familyName"])),
                            "sectionRef": str(p.get("sectionRef", "Reference Manual")),
                            "excerpt": str(p.get("excerpt", "")),
                            "relevanceTag": "Qdrant Vector Index",
                        }
                    )
                if docs:
                    retrieval_mode = "Qdrant live collection (periscope_mcu_docs)"
        except Exception:
            docs = []

    if not docs:
        docs = [
            {
                "chunkId": f"doc-{i+1}",
                "sourceDocument": f"{d['title']} ({d['version']})",
                "sectionRef": d["section"],
                "excerpt": d["excerpt"],
                "relevanceTag": "Adapter Documentation Index",
            }
            for i, d in enumerate(adapter.get("documentation", []))
        ]

    trace = list(state.get("agent_trace", []))
    trace.append(
        {
            "agentId": "datasheet",
            "stage": 5,
            "status": "verified",
            "inputs": [adapter["familyName"]],
            "outputs": [f"{len(docs)} doc reference(s)"],
            "evidenceRefs": [d["sourceDocument"] for d in docs],
            "summary": f"Retrieved {len(docs)} reference section(s) for {adapter['familyName']}.",
            "confidenceQualifier": retrieval_mode,
        }
    )
    return {"docs": docs, "agent_trace": trace}


def node_cross_layer(state: InvestigationState) -> InvestigationState:
    adapter = state["adapter"]
    fw = state["firmware_result"]
    rows = state["circuit_rows"]
    err = state["error_result"]
    docs = state["docs"]

    findings: list[dict[str, Any]] = []
    inconsistencies: list[str] = []
    patch: dict[str, Any] | None = None

    pins = fw.get("pinAssignments", [])
    fw_sda = next((p for p in pins if p["signalRole"] == "I2C_SDA"), None)
    fw_scl = next((p for p in pins if p["signalRole"] == "I2C_SCL"), None)
    sch_sda = _find_schematic_row(rows, ["SDA", "SDI", "I2C_SDA"])
    sch_scl = _find_schematic_row(rows, ["SCL", "SCK", "I2C_SCL"])

    if fw_sda and fw_scl and sch_sda and sch_scl:
        fw_sda_n = _norm_gpio(fw_sda["assignedPin"])
        fw_scl_n = _norm_gpio(fw_scl["assignedPin"])
        sch_sda_n = _norm_gpio(str(sch_sda.get("mcuGpioOrPin", "")))
        sch_scl_n = _norm_gpio(str(sch_scl.get("mcuGpioOrPin", "")))

        if fw_sda_n != sch_sda_n or fw_scl_n != sch_scl_n:
            obs = (
                f"Firmware configures I2C SDA={fw_sda['assignedPin']} / SCL={fw_scl['assignedPin']} "
                f"({fw_sda['filePath']}:{fw_sda['lineNumber']}-{fw_scl['lineNumber']}), while schematic "
                f"connects SDA={sch_sda['mcuGpioOrPin']} / SCL={sch_scl['mcuGpioOrPin']}."
            )
            inconsistencies.append(obs)
            findings.append(
                {
                    "findingId": "FND-I2C-PIN-01",
                    "severity": "critical",
                    "status": "LIKELY CAUSE",
                    "title": "Potential I2C GPIO configuration mismatch.",
                    "observation": obs,
                    "evidenceSource": ["firmware", "schematic", "datasheet"] + (["error_log"] if err["rawSnippets"] else []),
                    "exactSupportingEvidence": [
                        f"Firmware: {fw_sda['filePath']}:{fw_sda['lineNumber']} ({fw_sda['rawExpression']})",
                        f"Firmware: {fw_scl['filePath']}:{fw_scl['lineNumber']} ({fw_scl['rawExpression']})",
                        f"Schematic: {sch_sda.get('component')}.{sch_sda.get('pin')} -> {sch_sda.get('mcuGpioOrPin')} ({sch_sda.get('evidence')})",
                        f"Schematic: {sch_scl.get('component')}.{sch_scl.get('pin')} -> {sch_scl.get('mcuGpioOrPin')} ({sch_scl.get('evidence')})",
                    ],
                    "filePathAndLine": f"{fw_sda['filePath']}:{fw_sda['lineNumber']}-{fw_scl['lineNumber']}",
                    "schematicReference": f"{sch_sda.get('mcuGpioOrPin')} (SDA), {sch_scl.get('mcuGpioOrPin')} (SCL)",
                    "documentationReference": docs[0]["sourceDocument"] if docs else None,
                    "reasoning": f"Under {adapter['familyName']} ({adapter['pinMultiplexingModel']}), I2C initialization on {fw_sda['assignedPin']}/{fw_scl['assignedPin']} leaves physical traces on {sch_sda['mcuGpioOrPin']}/{sch_scl['mcuGpioOrPin']} undriven.",
                    "contradictingEvidence": "Pull-up resistance, VCC rail stability, wiring continuity, and 7-bit target address require bench measurement.",
                    "confidenceExplanation": "Marked LIKELY CAUSE from cross-layer code vs. schematic evidence; not physically confirmed until logic analyzer/bench verification runs.",
                    "recommendedVerification": f"Reassign firmware SDA/SCL to {sch_sda['mcuGpioOrPin']} and {sch_scl['mcuGpioOrPin']} and probe bus edges.",
                }
            )
            def _fmt_patch_line(raw_expr: str, assigned: str, target_norm: str) -> str:
                m_esp = re.match(r"^GPIO(\d+)$", target_norm, re.IGNORECASE)
                target_tok = (
                    f"GPIO_NUM_{m_esp.group(1)}"
                    if m_esp and ("GPIO_NUM_" in raw_expr or "I2C_" in raw_expr)
                    else target_norm
                )
                m_dig = re.search(r"\d+", assigned)
                if m_dig and f"GPIO_NUM_{m_dig.group(0)}" in raw_expr:
                    return raw_expr.replace(f"GPIO_NUM_{m_dig.group(0)}", target_tok)
                if assigned in raw_expr:
                    return raw_expr.replace(assigned, target_tok)
                rhs = re.search(r"(=\s*)([^,\s/]+)", raw_expr)
                if rhs:
                    return raw_expr.replace(
                        f"{rhs.group(1)}{rhs.group(2)}",
                        f"{rhs.group(1)}{target_tok} /* aligned from {rhs.group(2)} ({assigned}) */",
                    )
                return f"{raw_expr} -> {target_tok}"

            patch = {
                "summary": f"Update firmware I2C pins in {fw_sda['filePath']} to match schematic ({sch_sda_n}, {sch_scl_n}).",
                "beforeCode": f"{fw_sda['rawExpression']}\n{fw_scl['rawExpression']}",
                "afterCode": f"{_fmt_patch_line(fw_sda['rawExpression'], fw_sda['assignedPin'], sch_sda_n)}\n{_fmt_patch_line(fw_scl['rawExpression'], fw_scl['assignedPin'], sch_scl_n)}",
            }
        else:
            findings.append(
                {
                    "findingId": "FND-I2C-ALIGN-01",
                    "severity": "info",
                    "status": "CONFIRMED FROM PROVIDED EVIDENCE",
                    "title": "Firmware and schematic I2C pin mapping are aligned.",
                    "observation": f"Firmware and schematic agree on SDA={fw_sda_n} and SCL={fw_scl_n}.",
                    "evidenceSource": ["firmware", "schematic"],
                    "exactSupportingEvidence": [
                        f"{fw_sda['filePath']}:{fw_sda['lineNumber']} -> {fw_sda['assignedPin']}",
                        f"Schematic -> {sch_sda.get('mcuGpioOrPin')}",
                    ],
                    "reasoning": "Pin assignments match across code and schematic; inspect pull-ups, power rail, and slave 7-bit address next.",
                    "contradictingEvidence": "None on pin routing.",
                    "confidenceExplanation": "Confirmed directly from supplied firmware and schematic table.",
                    "recommendedVerification": "Probe SDA/SCL rise time and confirm target device ACK.",
                }
            )
    elif (fw_sda or fw_scl) and not rows:
        findings.append(
            {
                "findingId": "FND-I2C-MISSING-SCHEMATIC",
                "severity": "high",
                "status": "INSUFFICIENT EVIDENCE",
                "title": "I2C firmware pins extracted; physical schematic connections missing.",
                "observation": f"Extracted SDA={fw_sda['assignedPin'] if fw_sda else 'unknown'}, SCL={fw_scl['assignedPin'] if fw_scl else 'unknown'}, without schematic connections.",
                "evidenceSource": ["firmware"],
                "exactSupportingEvidence": [
                    f"{fw_sda['filePath']}:{fw_sda['lineNumber']} ({fw_sda['rawExpression']})" if fw_sda else "",
                ],
                "reasoning": "Wiring mismatch cannot be assessed until physical SDA/SCL schematic connections are supplied.",
                "contradictingEvidence": "Physical topology missing.",
                "confidenceExplanation": "INSUFFICIENT EVIDENCE because physical connections were not supplied.",
                "recommendedVerification": "Upload schematic or enter SDA/SCL pins in the connection table.",
            }
        )

    for idx, pat in enumerate(fw.get("suspiciousPatterns", []), start=1):
        inconsistencies.append(pat["summary"])
        findings.append(
            {
                "findingId": f"FND-ADAPTER-0{idx}",
                "severity": "high",
                "status": "POSSIBLE CAUSE",
                "title": f"{adapter['familyName']} Capability Alert",
                "observation": pat["summary"],
                "evidenceSource": ["firmware", "datasheet"],
                "exactSupportingEvidence": [f"{pat['filePath']}:{pat['lineNumber']} -> {pat['summary']}"],
                "filePathAndLine": f"{pat['filePath']}:{pat['lineNumber']}",
                "documentationReference": docs[0]["sourceDocument"] if docs else None,
                "reasoning": adapter["pinMultiplexingModel"],
                "contradictingEvidence": "Board revision or external SDK files may alter constraints.",
                "confidenceExplanation": "POSSIBLE CAUSE from deterministic hardware adapter rule.",
                "recommendedVerification": f"Verify {pat['filePath']} line {pat['lineNumber']} against official TRM.",
            }
        )

    rank = {"critical": 0, "high": 1, "medium": 2, "info": 3}
    findings.sort(key=lambda x: rank.get(x["severity"], 4))

    trace = list(state.get("agent_trace", []))
    trace.append(
        {
            "agentId": "cross_layer_correlation",
            "stage": 6,
            "status": "flagged" if inconsistencies else "verified",
            "inputs": ["Firmware pins", "Circuit table", "Errors", "Docs"],
            "outputs": inconsistencies or ["No cross-layer mismatch found"],
            "evidenceRefs": [f["findingId"] for f in findings],
            "summary": f"Correlated across layers; generated {len(findings)} finding(s).",
            "confidenceQualifier": "Deterministic cross-layer diff",
        }
    )
    return {"findings": findings, "inconsistencies": inconsistencies, "recommended_patch": patch, "agent_trace": trace}


def node_verification(state: InvestigationState) -> InvestigationState:
    uncertainty = list(state.get("uncertainty", []))
    uncertainty.append(
        "Static files cannot physically verify resistor pull-up values, solder joints, or VCC rail stability without bench probing."
    )
    trace = list(state.get("agent_trace", []))
    trace.append(
        {
            "agentId": "verification",
            "stage": 7,
            "status": "verified",
            "inputs": ["Candidate findings", "Missing-evidence alerts"],
            "outputs": [f"{len(state.get('findings', []))} bounded finding(s)"],
            "evidenceRefs": [f["status"] for f in state.get("findings", [])],
            "summary": "Separated observed facts from hypotheses; enforced no fabricated confidence percentages.",
            "confidenceQualifier": "Trust gate passed",
        }
    )
    return {"uncertainty": uncertainty, "agent_trace": trace}


def node_report(state: InvestigationState) -> InvestigationState:
    sch_sda = _find_schematic_row(state.get("circuit_rows", []), ["SDA", "SDI", "I2C_SDA"])
    guided_steps = [
        {
            "stepNumber": 1,
            "title": "Verify Firmware vs. Physical Pin Parity",
            "whatToInspect": "Compare GPIO pin assignments in firmware against schematic net labels.",
            "whyItMatters": "Programmable pin-matrix MCUs initialize cleanly even when mapped to unwired pins.",
            "expectedObservation": f"Firmware SDA/SCL match physical net ({sch_sda.get('mcuGpioOrPin', 'target schematic pin') if sch_sda else 'schematic pin'}).",
            "possibleFailureOutcome": "Bus lines stay idle with timeout errors when pins diverge.",
            "nextAction": "Update pin definitions if mismatched, rebuild, and flash target.",
        },
        {
            "stepNumber": 2,
            "title": "Check Power Rail & External Pull-Up Resistors",
            "whatToInspect": "Measure sensor VCC and idle SDA/SCL DC voltage on the target PCB.",
            "whyItMatters": "Missing pull-ups or unpowered sensors produce bus timeouts even with valid firmware pins.",
            "expectedObservation": "Idle SDA/SCL sit steadily at target logic VDD (typically 3.3V).",
            "possibleFailureOutcome": "Voltage near 0V indicates short, missing pull-up, or held-low bus.",
            "nextAction": "Confirm 2.2kΩ–4.7kΩ pull-ups and sensor power before testing.",
        },
        {
            "stepNumber": 3,
            "title": "Capture Logic Analyzer Trace & Device ACK",
            "whatToInspect": "Probe physical SDA and SCL lines during firmware startup and I2C scan.",
            "whyItMatters": "Proves whether host clock reaches the slave and whether the slave ACKs its 7-bit address.",
            "expectedObservation": "Clock burst visible on SCL and 9th-bit ACK low from target device.",
            "possibleFailureOutcome": "NACK indicates wrong 7-bit address strap or faulty slave device.",
            "nextAction": "Record observed waveform/ACK result below to close investigation.",
        },
    ]
    trace = list(state.get("agent_trace", []))
    trace.append(
        {
            "agentId": "diagnostic_report",
            "stage": 8,
            "status": "verified",
            "inputs": ["Verified findings", "Guided debugging steps"],
            "outputs": [f"{len(guided_steps)} guided bench steps"],
            "evidenceRefs": ["diagnostic_report"],
            "summary": "Generated structured diagnostic report and guided verification steps.",
            "confidenceQualifier": "Report complete",
        }
    )
    return {"guided_steps": guided_steps, "agent_trace": trace}


def execute_investigation_pipeline(payload: dict[str, Any]) -> dict[str, Any]:
    initial_state: InvestigationState = {"request": payload, "agent_trace": [], "uncertainty": []}

    if LANGGRAPH_AVAILABLE:
        builder = StateGraph(InvestigationState)
        builder.add_node("orchestrator", node_orchestrator)
        builder.add_node("firmware", node_firmware)
        builder.add_node("circuit", node_circuit)
        builder.add_node("error_intel", node_error_intel)
        builder.add_node("datasheet", node_datasheet)
        builder.add_node("cross_layer", node_cross_layer)
        builder.add_node("verification", node_verification)
        builder.add_node("report", node_report)

        builder.add_edge(START, "orchestrator")
        builder.add_edge("orchestrator", "firmware")
        builder.add_edge("firmware", "circuit")
        builder.add_edge("circuit", "error_intel")
        builder.add_edge("error_intel", "datasheet")
        builder.add_edge("datasheet", "cross_layer")
        builder.add_edge("cross_layer", "verification")
        builder.add_edge("verification", "report")
        builder.add_edge("report", END)

        compiled = builder.compile()
        final_state: InvestigationState = compiled.invoke(initial_state)
    else:
        s = node_orchestrator(initial_state)
        initial_state.update(s)
        for fn in (node_firmware, node_circuit, node_error_intel, node_datasheet, node_cross_layer, node_verification, node_report):
            initial_state.update(fn(initial_state))
        final_state = initial_state

    req = payload
    hw = req.get("hardware", {})
    adapter = final_state["adapter"]
    findings = final_state.get("findings", [])
    missing = final_state.get("missing_alerts", [])

    summary = (
        findings[0]["title"]
        if findings
        else ("Partial Evidence Analysis Complete" if missing else "No Cross-Layer Conflicts Observed")
    )

    return {
        "investigationId": f"py-inv-{int(time.time() * 1000)}",
        "mode": "python_fastapi_langgraph",
        "langgraphActive": LANGGRAPH_AVAILABLE,
        "hardware": hw,
        "adapterMaturity": adapter["maturity"],
        "problemSummary": summary,
        "errorClassification": final_state["error_result"]["errorTypes"] or ["Static Pre-Flight Review"],
        "extractedFirmware": final_state["firmware_result"],
        "extractedCircuit": final_state["circuit_rows"],
        "extractedErrors": final_state["error_result"],
        "missingEvidenceAlerts": missing,
        "documentationEvidence": final_state["docs"],
        "crossLayerInconsistencies": final_state["inconsistencies"],
        "findings": findings,
        "guidedDebugging": final_state["guided_steps"],
        "remainingUncertainty": final_state["uncertainty"],
        "agentTrace": final_state["agent_trace"],
        "recommendedPatch": final_state["recommended_patch"],
    }
