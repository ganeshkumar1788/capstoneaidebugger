"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

const HORIZON_VERTEX = `
  attribute vec2 aPosition;
  varying vec2 vUv;
  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

/**
 * Procedural WebGL shader sculpting the organic liquid-metal wave horizon:
 * obsidian shadowed cavity, curved metallic rim reflections in silver, muted rose,
 * and lavender mist, plus subtle tactile film grain matching the reference design.
 */
const HORIZON_FRAGMENT = `
  precision highp float;
  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uIsLight;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);

    // Subtle pointer parallax
    vec2 pointerOffset = (uPointer - 0.5) * 0.06;
    p += pointerOffset;

    // Sculptural toroidal wave ridge curving across the horizon
    float waveWarp = fbm(vec2(p.x * 1.45 + uTime * 0.035, p.y * 1.2 - uTime * 0.02)) * 0.14;
    float upperRidgeY = 0.08 + cos(p.x * 2.05) * 0.105 + sin(p.x * 1.1 + uTime * 0.18) * 0.022 + waveWarp;
    float lowerLipY = -0.17 - cos(p.x * 1.55) * 0.095 + sin(p.x * 0.9 - uTime * 0.14) * 0.018;

    float dUpper = p.y - upperRidgeY;
    float dLower = p.y - lowerLipY;

    // Torus crater interior depression
    float cavityMask = smoothstep(-0.04, 0.08, dLower) * (1.0 - smoothstep(-0.06, 0.07, dUpper));
    float upperMist = smoothstep(-0.04, 0.42, dUpper);
    float lowerVoid = 1.0 - smoothstep(-0.24, 0.02, dLower);

    // Specular rim along upper crest and lower metallic fold
    float upperCrest = exp(-pow(dUpper * 8.5, 2.0));
    float lowerCrest = exp(-pow(dLower * 9.5, 2.0));

    // Dark theme obsidian-rose-lavender palette
    vec3 darkSkyTop = vec3(0.56, 0.55, 0.68);
    vec3 darkSkyHorizon = vec3(0.76, 0.57, 0.64);
    vec3 darkCavity = vec3(0.035, 0.032, 0.045);
    vec3 darkCrestRose = vec3(0.68, 0.43, 0.49);
    vec3 darkCrestLavender = vec3(0.52, 0.46, 0.72);
    vec3 darkVoid = vec3(0.02, 0.02, 0.03);

    // Light theme ivory-silver-lavender palette
    vec3 lightSkyTop = vec3(0.96, 0.95, 0.92);
    vec3 lightSkyHorizon = vec3(0.89, 0.85, 0.88);
    vec3 lightCavity = vec3(0.76, 0.75, 0.81);
    vec3 lightCrestRose = vec3(0.82, 0.68, 0.73);
    vec3 lightCrestLavender = vec3(0.74, 0.71, 0.86);
    vec3 lightVoid = vec3(0.95, 0.94, 0.91);

    vec3 skyTop = mix(darkSkyTop, lightSkyTop, uIsLight);
    vec3 skyHorizon = mix(darkSkyHorizon, lightSkyHorizon, uIsLight);
    vec3 cavityCol = mix(darkCavity, lightCavity, uIsLight);
    vec3 crestRose = mix(darkCrestRose, lightCrestRose, uIsLight);
    vec3 crestLavender = mix(darkCrestLavender, lightCrestLavender, uIsLight);
    vec3 voidCol = mix(darkVoid, lightVoid, uIsLight);

    // Horizontal iridescence sweep along the liquid-metal ridge
    float ridgeShift = smoothstep(-0.7, 0.7, p.x + sin(uTime * 0.15) * 0.18);
    vec3 skyColor = mix(skyTop, skyHorizon, smoothstep(0.45, 0.0, dUpper));
    vec3 crestColor = mix(crestLavender, crestRose, ridgeShift);

    vec3 col = voidCol;
    col = mix(col, cavityCol, cavityMask * 0.95);
    col = mix(col, skyColor, upperMist * 0.92);

    // Metallic velvet-rim reflections
    col += crestColor * upperCrest * mix(0.62, 0.34, uIsLight);
    col += mix(crestRose, vec3(0.86, 0.82, 0.92), 0.35) * lowerCrest * mix(0.52, 0.25, uIsLight);

    // Subtle organic surface micro-grain matching screenshot aesthetic
    float grain = (hash(gl_FragCoord.xy + fract(uTime * 0.5) * 40.0) - 0.5) * mix(0.065, 0.03, uIsLight);
    col = clamp(col + grain, 0.0, 1.0);

    // Vignette blend into page background at very bottom & top corners
    float bottomFade = smoothstep(0.0, 0.18, uv.y);
    col = mix(voidCol, col, bottomFade);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const TELEMETRY_TOKENS = [
  "0", "8", "1", "0x21", "I2C", "SDA", "SCL", "SPI", "CAN", "UART",
  "S", "#", "X", "0x18", "0x76", "IRQ", "ACK", "RX", "TX", "GPIO",
];

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, HORIZON_VERTEX);
  const fs = compile(gl.FRAGMENT_SHADER, HORIZON_FRAGMENT);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

export function HeroHorizonCanvas({ className }: { className?: string }) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const matrixCanvasRef = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);
  const themeRef = useRef(theme);
  const repaintStaticRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    themeRef.current = theme;
    repaintStaticRef.current?.();
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    const glCanvas = glCanvasRef.current;
    const matrixCanvas = matrixCanvasRef.current;
    if (!container || !glCanvas || !matrixCanvas) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = glCanvas.getContext("webgl", { alpha: false, antialias: false });

    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;

    if (gl) {
      program = createProgram(gl);
      buffer = gl.createBuffer();
      if (!program || !buffer) {
        if (program) gl.deleteProgram(program);
        if (buffer) gl.deleteBuffer(buffer);
        queueMicrotask(() => setFallback(true));
      } else {
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW,
        );
        const posLoc = gl.getAttribLocation(program, "aPosition");
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
      }
    } else {
      queueMicrotask(() => setFallback(true));
    }

    const matrixCtx = matrixCanvas.getContext("2d");
    let width = container.clientWidth || 1280;
    let height = container.clientHeight || 820;

    // Deterministic telemetry grid cells in upper atmospheric mist
    interface Cell {
      col: number;
      row: number;
      token: string;
      phase: number;
      speed: number;
      bright: number;
    }
    let cells: Cell[] = [];

    const rebuildTelemetryGrid = () => {
      width = Math.max(320, container.clientWidth);
      height = Math.max(480, container.clientHeight);

      // Keep shader at sensible internal resolution for silky 60fps & low GPU load
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      glCanvas.width = Math.floor(width * scale * 0.75);
      glCanvas.height = Math.floor(height * scale * 0.75);
      if (gl && program) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      matrixCanvas.width = Math.floor(width * dpr);
      matrixCanvas.height = Math.floor(height * dpr);
      if (matrixCtx) {
        matrixCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const cellW = width < 640 ? 34 : 38;
      const cellH = 22;
      const cols = Math.ceil(width / cellW);
      const rows = Math.ceil((height * 0.56) / cellH);
      cells = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const seed = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
          const rnd = seed - Math.floor(seed);
          if (rnd > 0.42) {
            const idx = Math.floor(rnd * TELEMETRY_TOKENS.length) % TELEMETRY_TOKENS.length;
            cells.push({
              col: c * cellW + 8,
              row: r * cellH + 18,
              token: TELEMETRY_TOKENS[idx] ?? "0",
              phase: rnd * Math.PI * 2,
              speed: 0.4 + (rnd * 0.7),
              bright: 0.16 + rnd * 0.34,
            });
          }
        }
      }
    };

    rebuildTelemetryGrid();

    let pointer = { x: 0.5, y: 0.5 };
    const pointerSmooth = { x: 0.5, y: 0.5 };
    let isVisible = true;
    let rafId = 0;
    const startTime = performance.now();

    const uResLoc = gl && program ? gl.getUniformLocation(program, "uResolution") : null;
    const uTimeLoc = gl && program ? gl.getUniformLocation(program, "uTime") : null;
    const uPointerLoc = gl && program ? gl.getUniformLocation(program, "uPointer") : null;
    const uIsLightLoc = gl && program ? gl.getUniformLocation(program, "uIsLight") : null;

    const renderFrame = (now: number) => {
      const t = (now - startTime) / 1000;
      const isLight = themeRef.current === "light";

      pointerSmooth.x += (pointer.x - pointerSmooth.x) * 0.06;
      pointerSmooth.y += (pointer.y - pointerSmooth.y) * 0.06;

      if (gl && program && buffer) {
        gl.useProgram(program);
        if (uResLoc) gl.uniform2f(uResLoc, glCanvas.width, glCanvas.height);
        if (uTimeLoc) gl.uniform1f(uTimeLoc, reducedMotion ? 1.2 : t);
        if (uPointerLoc) gl.uniform2f(uPointerLoc, pointerSmooth.x, pointerSmooth.y);
        if (uIsLightLoc) gl.uniform1f(uIsLightLoc, isLight ? 1 : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      if (matrixCtx) {
        matrixCtx.clearRect(0, 0, width, height);
        matrixCtx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';

        // Draw subtle ASCII/hex telemetry matrix in upper atmospheric horizon
        for (let i = 0; i < cells.length; i++) {
          const cell = cells[i]!;
          const verticalFade = Math.max(0, 1 - cell.row / (height * 0.52));
          const pulse = reducedMotion
            ? 0.7
            : 0.5 + 0.5 * Math.sin(t * cell.speed + cell.phase);
          const alpha = cell.bright * verticalFade * (0.45 + pulse * 0.55);
          if (alpha <= 0.02) continue;

          matrixCtx.fillStyle = isLight
            ? `rgba(42, 44, 58, ${alpha * 0.42})`
            : `rgba(245, 245, 252, ${alpha * 0.85})`;
          matrixCtx.fillText(cell.token, cell.col, cell.row);
        }

        // Draw delicate embedded oscilloscope trace along lower wave horizon
        const traceY = height * 0.72;
        matrixCtx.beginPath();
        matrixCtx.strokeStyle = isLight
          ? "rgba(102, 85, 157, 0.16)"
          : "rgba(186, 174, 232, 0.16)";
        matrixCtx.lineWidth = 1.15;
        for (let x = 0; x <= width; x += 6) {
          const normX = x / width;
          const phase = reducedMotion ? 0 : t * 1.1;
          const packet = Math.exp(-Math.pow((normX - 0.5) * 4.2, 2));
          const yOffset =
            Math.sin(normX * 28.0 - phase) * 7.0 * packet +
            Math.sin(normX * 72.0 + phase * 1.8) * 2.5 * packet;
          const y = traceY + yOffset;
          if (x === 0) matrixCtx.moveTo(x, y);
          else matrixCtx.lineTo(x, y);
        }
        matrixCtx.stroke();
      }
    };

    const tick = (now: number) => {
      if (!isVisible || document.visibilityState === "hidden") {
        rafId = 0;
        return;
      }
      renderFrame(now);
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (reducedMotion) {
      renderFrame(performance.now());
      repaintStaticRef.current = () => renderFrame(performance.now());
    } else {
      repaintStaticRef.current = null;
      rafId = window.requestAnimationFrame(tick);
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer = {
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
      };
    };

    const resizeObs = new ResizeObserver(() => {
      rebuildTelemetryGrid();
      if (reducedMotion) renderFrame(performance.now());
    });
    resizeObs.observe(container);

    const intObs = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible && !reducedMotion && !rafId) {
          rafId = window.requestAnimationFrame(tick);
        }
      },
      { threshold: 0.02 },
    );
    intObs.observe(container);

    const onVisibility = () => {
      if (document.visibilityState === "visible" && isVisible && !reducedMotion && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      repaintStaticRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      intObs.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
      if (gl && program && buffer) {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      {fallback ? (
        <div
          className={cn(
            "absolute inset-0",
            theme === "light"
              ? "bg-[radial-gradient(ellipse_at_50%_20%,rgba(225,217,232,0.78),rgba(247,245,240,0.96)_70%)]"
              : "bg-[radial-gradient(ellipse_at_50%_24%,rgba(196,144,164,0.34),rgba(116,108,160,0.22)_38%,rgba(5,5,7,0.98)_76%)]",
          )}
        />
      ) : (
        <canvas ref={glCanvasRef} className="absolute inset-0 h-full w-full block" />
      )}
      <canvas ref={matrixCanvasRef} className="absolute inset-0 h-full w-full block" />
      {/* Top & bottom gradient edge blend */}
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 h-32",
          theme === "light"
            ? "bg-gradient-to-t from-[#f7f5f0] to-transparent"
            : "bg-gradient-to-t from-[#050507] to-transparent",
        )}
      />
    </div>
  );
}
