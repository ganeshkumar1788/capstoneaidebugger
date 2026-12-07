"use client";

import { useEffect, useRef, useState } from "react";
import { animate } from "animejs";
import { ChevronLeft, ChevronRight, Pause, Play, Radio } from "lucide-react";
import { PROTOCOL_VISUALIZATIONS } from "@/lib/hardware-lab/connection-engine";

type ProtocolKey = keyof typeof PROTOCOL_VISUALIZATIONS;

export function ProtocolLabPanel({ initialProtocol = "I2C" }: { initialProtocol?: ProtocolKey }) {
  const [protocol, setProtocol] = useState<ProtocolKey>(initialProtocol);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const spec = PROTOCOL_VISUALIZATIONS[protocol];
  const safeIdx = Math.min(stepIdx, spec.frames.length - 1);
  const currentFrame = spec.frames[safeIdx]!;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % spec.frames.length);
    }, 1150);
    return () => window.clearInterval(id);
  }, [playing, spec.frames.length]);

  // Subtle Anime.js step transition highlight (respects reduced motion)
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const anim = animate(el, {
      opacity: [0.65, 1],
      translateY: [4, 0],
      duration: 240,
      ease: "outQuad",
    });
    return () => {
      anim.pause();
    };
  }, [protocol, safeIdx]);

  const handleSelectProtocol = (next: ProtocolKey) => {
    setProtocol(next);
    setStepIdx(0);
    setPlaying(false);
  };

  // Build SVG polyline points for digital HIGH/LOW signal waveform
  const total = spec.frames.length;
  const stepWidth = 320 / Math.max(1, total);

  const buildWavePath = (selector: "sdaOrMosi" | "sclOrClk", yHigh: number, yLow: number) => {
    let d = "";
    spec.frames.forEach((f, idx) => {
      const x1 = idx * stepWidth;
      const x2 = (idx + 1) * stepWidth;
      const y = f[selector] === 1 ? yHigh : yLow;
      if (idx === 0) {
        d += `M ${x1} ${y} L ${x2} ${y}`;
      } else {
        d += ` L ${x1} ${y} L ${x2} ${y}`;
      }
    });
    return d;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(["I2C", "SPI", "UART", "CAN"] as ProtocolKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleSelectProtocol(key)}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                protocol === key
                  ? "border-[var(--accent-lavender)] bg-[var(--accent-lavender)]/20 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-graphite)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {key}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setStepIdx((prev) => (prev - 1 + total) % total)}
            aria-label="Previous protocol step"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-graphite)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause protocol playback" : "Play protocol playback"}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-graphite)] px-2.5 py-1 font-mono text-[10px] text-[var(--text-primary)]"
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {playing ? "Pause" : "Step Play"}
          </button>
          <button
            type="button"
            onClick={() => setStepIdx((prev) => (prev + 1) % total)}
            aria-label="Next protocol step"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-graphite)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-graphite)] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="font-mono text-xs font-semibold text-[var(--text-primary)]">
            {spec.title}
          </div>
          <span className="font-mono text-[10px] text-[var(--accent-lavender)]">
            Step {safeIdx + 1} / {total}
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          {spec.summary}
        </p>

        {/* Logic Timing Waveform Diagram */}
        <div className="mt-3 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[#0b0d12] p-2.5">
          <svg
            viewBox="0 0 320 92"
            className="h-24 w-full"
            role="img"
            aria-label={`${protocol} digital waveform diagram`}
          >
            {/* Active step highlight band */}
            <rect
              x={safeIdx * stepWidth}
              y={0}
              width={stepWidth}
              height={92}
              fill="rgba(184, 172, 227, 0.14)"
            />

            {/* Grid separators */}
            {spec.frames.map((frame, i) => (
              <g key={frame.step}>
                <line
                  x1={i * stepWidth}
                  y1={0}
                  x2={i * stepWidth}
                  y2={92}
                  stroke="rgba(255,255,255,0.08)"
                  strokeDasharray="2 2"
                />
                <text
                  x={i * stepWidth + stepWidth / 2}
                  y={12}
                  textAnchor="middle"
                  fill={i === safeIdx ? "#e4b87e" : "#8b92a3"}
                  fontSize="7.5"
                  fontFamily="monospace"
                >
                  {frame.label}
                </text>
              </g>
            ))}

            {/* Primary Signal (SDA / MOSI / TX / DIFF) */}
            <text x={3} y={32} fill="#f59e0b" fontSize="7" fontFamily="monospace">
              {protocol === "I2C"
                ? "SDA"
                : protocol === "SPI"
                  ? "CS/DO"
                  : protocol === "UART"
                    ? "TX"
                    : "CAN_H"}
            </text>
            <path
              d={buildWavePath("sdaOrMosi", 24, 46)}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2"
            />

            {/* Secondary Signal (SCL / SCLK / CLK / CAN_L) */}
            <text x={3} y={66} fill="#38bdf8" fontSize="7" fontFamily="monospace">
              {protocol === "I2C"
                ? "SCL"
                : protocol === "SPI"
                  ? "SCLK"
                  : protocol === "UART"
                    ? "CLK"
                    : "CAN_L"}
            </text>
            <path
              d={buildWavePath("sclOrClk", 58, 80)}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2"
            />
          </svg>
        </div>

        {/* Step Detail Explanation Card */}
        <div
          ref={cardRef}
          className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
        >
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[var(--accent-amber)]">
            <Radio className="h-3.5 w-3.5" />
            Phase {currentFrame.step}: {currentFrame.label}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            {currentFrame.detail}
          </p>
        </div>

        {/* Clickable phase pills */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {spec.frames.map((frame, i) => (
            <button
              key={frame.step}
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx(i);
              }}
              className={`rounded-md border px-2 py-0.5 font-mono text-[10px] transition ${
                i === safeIdx
                  ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/15 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {frame.step}. {frame.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
