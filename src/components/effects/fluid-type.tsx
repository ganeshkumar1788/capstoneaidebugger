"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTheme } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

interface FluidTypeProps {
  lines?: string[];
  className?: string;
  forceFallback?: boolean;
  ariaLabel?: string;
}

/**
 * 5x7 crisp pixel-lattice glyph definitions for hero display typography.
 * Gives modular pixel-matrix geometry reminiscent of precision hardware displays,
 * while remaining crisp at arbitrary DPI inside the WebGL liquid-glass shader.
 */
const PIXEL_FONT_5X7: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  b: ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  c: ["00000", "00000", "01111", "10000", "10000", "10000", "01111"],
  d: ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01111"],
  f: ["00110", "01001", "01000", "11100", "01000", "01000", "01000"],
  g: ["00000", "01111", "10001", "10001", "01111", "00001", "01110"],
  h: ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10001", "10001"],
  n: ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "11110", "10001", "10001", "11110", "10000", "10000"],
  q: ["00000", "01111", "10001", "10001", "01111", "00001", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11110", "01000", "01000", "01001", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10001", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "10001", "10001", "01111", "00001", "10001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  ".": ["000", "000", "000", "000", "000", "011", "011"],
  " ": ["000", "000", "000", "000", "000", "000", "000"],
};

const VERTEX_SHADER = `
  attribute vec2 aPosition;
  varying vec2 vUv;
  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uTextMap;
  uniform vec2 uResolution;
  uniform vec2 uTexelSize;
  uniform vec2 uPointer;
  uniform float uHover;
  uniform float uTime;
  uniform float uReveal;
  uniform float uIsLight;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    // Cursor-driven fluid ripple and refraction field
    vec2 pointerDelta = (uv - uPointer) * vec2(aspect, 1.0);
    float dist = length(pointerDelta);
    float influence = exp(-dist * 4.2) * uHover;

    float waveA = sin(dist * 26.0 - uTime * 3.8);
    float waveB = cos((uv.x * 11.0 + uv.y * 7.0) + uTime * 1.4);
    vec2 rippleDir = dist > 0.001 ? normalize(pointerDelta) : vec2(0.0);

    // Subtle organic liquid drift + cursor displacement
    vec2 ambientRefract = vec2(
      sin(uv.y * 18.0 + uTime * 1.1) * 0.0009,
      cos(uv.x * 14.0 - uTime * 0.9) * 0.0008
    ) * uReveal;

    vec2 cursorRefract = rippleDir * (waveA * 0.011 + waveB * 0.003) * influence;
    vec2 sampleUv = clamp(uv + ambientRefract + cursorRefract, 0.001, 0.999);

    // Opening reveal sweep from left-center outward
    float revealEdge = smoothstep(
      uv.x - 0.18,
      uv.x + 0.08,
      uReveal * 1.25
    );

    // Sample base mask and chromatic channels for liquid-glass dispersion
    vec2 chromaShift = cursorRefract * 0.65 + vec2(0.0012 * (1.0 - uReveal + influence * 1.4), 0.0);
    float alphaR = texture2D(uTextMap, clamp(sampleUv + chromaShift, 0.0, 1.0)).a;
    float alphaG = texture2D(uTextMap, sampleUv).a;
    float alphaB = texture2D(uTextMap, clamp(sampleUv - chromaShift, 0.0, 1.0)).a;

    float mask = alphaG * revealEdge;
    if (mask < 0.015 && alphaR * revealEdge < 0.015 && alphaB * revealEdge < 0.015) {
      discard;
    }

    // Surface normal estimation from neighboring texels for specular chrome bevel
    float dx = texture2D(uTextMap, sampleUv + vec2(uTexelSize.x * 2.2, 0.0)).a
             - texture2D(uTextMap, sampleUv - vec2(uTexelSize.x * 2.2, 0.0)).a;
    float dy = texture2D(uTextMap, sampleUv + vec2(0.0, uTexelSize.y * 2.2)).a
             - texture2D(uTextMap, sampleUv - vec2(0.0, uTexelSize.y * 2.2)).a;

    vec3 normal = normalize(vec3(-dx * 2.4, -dy * 2.4, 0.42));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);

    // Dynamic diagonal light sweep across typography
    float sweepPos = mod(uTime * 0.24, 2.2) - 0.55;
    float sweepBand = exp(-pow((uv.x * 0.85 + uv.y * 0.35 - sweepPos) * 5.2, 2.0));

    vec3 lightPrimary = normalize(vec3(
      mix(-0.4, 0.6, uPointer.x) + sin(uTime * 0.45) * 0.2,
      0.55 - (uPointer.y - 0.5) * 0.6,
      0.78
    ));
    vec3 halfVec = normalize(lightPrimary + viewDir);
    float specular = pow(max(dot(normal, halfVec), 0.0), 22.0);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.4);

    // Silver, rose, and lavender metallic reflection palette
    vec3 darkSilver = vec3(0.92, 0.93, 0.96);
    vec3 darkRose = vec3(0.84, 0.55, 0.63);
    vec3 darkLavender = vec3(0.68, 0.62, 0.89);

    vec3 lightCharcoal = vec3(0.11, 0.12, 0.16);
    vec3 lightRose = vec3(0.62, 0.33, 0.42);
    vec3 lightLavender = vec3(0.41, 0.34, 0.65);

    vec3 baseTone = mix(darkSilver, lightCharcoal, uIsLight);
    vec3 roseTone = mix(darkRose, lightRose, uIsLight);
    vec3 lavenderTone = mix(darkLavender, lightLavender, uIsLight);

    float iridescencePhase = sin(uv.x * 7.5 - uv.y * 4.2 + uTime * 0.8 + influence * 4.0) * 0.5 + 0.5;
    vec3 tintBand = mix(lavenderTone, roseTone, iridescencePhase);

    vec3 color = mix(baseTone, tintBand, 0.24 + fresnel * 0.38);
    color += vec3(1.0, 0.97, 0.99) * (specular * 0.42 + sweepBand * (0.28 + influence * 0.25));

    // Subtle chromatic edge shimmer on displacement
    color.r += (alphaR - alphaG) * 0.55 * (0.35 + influence);
    color.b += (alphaB - alphaG) * 0.65 * (0.35 + influence);

    // Fine metallic micro-grain
    float grain = (hash(gl_FragCoord.xy + fract(uTime) * 60.0) - 0.5) * 0.035;
    color = clamp(color + grain, 0.0, 1.0);

    float finalAlpha = clamp(max(mask, max(alphaR, alphaB) * 0.55 * revealEdge), 0.0, 1.0);
    gl_FragColor = vec4(color * finalAlpha, finalAlpha);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function measurePixelLineWidth(line: string, cell: number, gap: number, letterSpacing: number): number {
  let width = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i] ?? " ";
    const glyph = PIXEL_FONT_5X7[ch] ?? PIXEL_FONT_5X7[" "]!;
    const cols = glyph[0]?.length ?? 3;
    width += cols * (cell + gap) - gap;
    if (i < line.length - 1) {
      width += letterSpacing;
    }
  }
  return width;
}

function drawPixelTypographyMask(
  canvas: HTMLCanvasElement,
  lines: string[],
  widthPx: number,
  heightPx: number,
  dpr: number,
) {
  canvas.width = Math.max(2, Math.floor(widthPx * dpr));
  canvas.height = Math.max(2, Math.floor(heightPx * dpr));

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Determine ideal cell size so longest line fits cleanly with margin
  const maxContentW = canvas.width * 0.94;
  const maxContentH = canvas.height * 0.86;

  let cell = Math.max(2, Math.floor(canvas.width / 138));
  const computeMetrics = (c: number) => {
    const gap = Math.max(1, Math.round(c * 0.22));
    const letterSpacing = Math.max(2, Math.round(c * 1.45));
    const lineHeight = 7 * (c + gap) - gap;
    const lineGap = Math.max(6, Math.round(c * 3.1));
    const maxW = Math.max(...lines.map((l) => measurePixelLineWidth(l, c, gap, letterSpacing)));
    const totalH = lines.length * lineHeight + Math.max(0, lines.length - 1) * lineGap;
    return { gap, letterSpacing, lineHeight, lineGap, maxW, totalH };
  };

  let metrics = computeMetrics(cell);
  while (cell > 2 && (metrics.maxW > maxContentW || metrics.totalH > maxContentH)) {
    cell -= 0.5;
    metrics = computeMetrics(cell);
  }

  const startY = Math.round((canvas.height - metrics.totalH) / 2);

  // Crisp luminous pixel blocks with subtle soft halo for liquid bevel sampling
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(255, 255, 255, 0.35)";
  ctx.shadowBlur = Math.max(2, cell * 0.45);

  lines.forEach((line, lineIdx) => {
    const lineW = measurePixelLineWidth(line, cell, metrics.gap, metrics.letterSpacing);
    let cursorX = Math.round((canvas.width - lineW) / 2);
    const cursorY = startY + lineIdx * (metrics.lineHeight + metrics.lineGap);

    for (let i = 0; i < line.length; i++) {
      const ch = line[i] ?? " ";
      const glyph = PIXEL_FONT_5X7[ch] ?? PIXEL_FONT_5X7[" "]!;
      const cols = glyph[0]?.length ?? 3;

      for (let r = 0; r < glyph.length; r++) {
        const row = glyph[r] ?? "";
        for (let c = 0; c < row.length; c++) {
          if (row[c] === "1") {
            const x = cursorX + c * (cell + metrics.gap);
            const y = cursorY + r * (cell + metrics.gap);
            const radius = Math.max(0.5, cell * 0.14);
            ctx.beginPath();
            ctx.roundRect(x, y, cell, cell, radius);
            ctx.fill();
          }
        }
      }

      cursorX += cols * (cell + metrics.gap) - metrics.gap + metrics.letterSpacing;
    }
  });
}

function subscribeReducedMotion(callback: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function FluidType({
  lines = ["See Beyond the Signal.", "Find the Root Cause."],
  className,
  forceFallback = false,
  ariaLabel,
}: FluidTypeProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
  const themeRef = useRef(theme);
  const repaintStaticRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    themeRef.current = theme;
    repaintStaticRef.current?.();
  }, [theme]);

  const useFallback = forceFallback || webglFailed;
  const fullText = ariaLabel ?? lines.join(" ");

  useEffect(() => {
    if (forceFallback) {
      return;
    }

    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const reportFailure = () => {
      queueMicrotask(() => setWebglFailed(true));
    };

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      gl = null;
    }

    if (!gl) {
      reportFailure();
      return;
    }

    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vertexShader || !fragmentShader) {
      if (vertexShader) gl.deleteShader(vertexShader);
      if (fragmentShader) gl.deleteShader(fragmentShader);
      reportFailure();
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      reportFailure();
      return;
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      reportFailure();
      return;
    }

    const positionBuffer = gl.createBuffer();
    const texture = gl.createTexture();
    if (!positionBuffer || !texture) {
      if (positionBuffer) gl.deleteBuffer(positionBuffer);
      if (texture) gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      reportFailure();
      return;
    }

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const aPos = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTextMap = gl.getUniformLocation(program, "uTextMap");
    const uResolution = gl.getUniformLocation(program, "uResolution");
    const uTexelSize = gl.getUniformLocation(program, "uTexelSize");
    const uPointer = gl.getUniformLocation(program, "uPointer");
    const uHover = gl.getUniformLocation(program, "uHover");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uReveal = gl.getUniformLocation(program, "uReveal");
    const uIsLight = gl.getUniformLocation(program, "uIsLight");

    const offscreen = document.createElement("canvas");
    let width = container.clientWidth || 960;
    let height = container.clientHeight || 220;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const syncTextureAndSize = () => {
      if (!gl) return;
      width = Math.max(280, container.clientWidth);
      height = Math.max(120, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);

      drawPixelTypographyMask(offscreen, lines, width, height, dpr);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, offscreen);

      gl.uniform1i(uTextMap, 0);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform2f(uTexelSize, 1 / Math.max(1, offscreen.width), 1 / Math.max(1, offscreen.height));
    };

    syncTextureAndSize();

    let pointerTarget = { x: 0.5, y: 0.5 };
    const pointerCurrent = { x: 0.5, y: 0.5 };
    let hoverTarget = 0;
    let hoverCurrent = 0;
    let isVisible = true;
    let isContextLost = false;
    let rafId = 0;
    const startTs = performance.now();

    const drawFrame = (now: number) => {
      if (!gl || isContextLost) return;
      const elapsed = (now - startTs) / 1000;
      const reveal = reducedMotion ? 1 : Math.min(1, Math.max(0, (elapsed - 0.15) / 1.15));

      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.12;
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.12;
      hoverCurrent += (hoverTarget - hoverCurrent) * 0.1;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uPointer, pointerCurrent.x, pointerCurrent.y);
      gl.uniform1f(uHover, reducedMotion ? 0 : hoverCurrent);
      gl.uniform1f(uTime, reducedMotion ? 0.85 : elapsed);
      gl.uniform1f(uReveal, reveal);
      gl.uniform1f(uIsLight, themeRef.current === "light" ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const tick = (now: number) => {
      if (!isVisible || document.visibilityState === "hidden" || isContextLost) {
        rafId = 0;
        return;
      }
      drawFrame(now);
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (reducedMotion) {
      drawFrame(performance.now());
      repaintStaticRef.current = () => drawFrame(performance.now());
    } else {
      repaintStaticRef.current = null;
      rafId = window.requestAnimationFrame(tick);
    }

    const handlePointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerTarget = {
        x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
        y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
      };
      hoverTarget = 1;
    };

    const handlePointerLeave = () => {
      hoverTarget = 0;
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && isVisible && !reducedMotion && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
      setWebglFailed(true);
    };

    const resizeObserver = new ResizeObserver(() => {
      syncTextureAndSize();
      if (reducedMotion) {
        drawFrame(performance.now());
      }
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible && !reducedMotion && !rafId && !isContextLost) {
          rafId = window.requestAnimationFrame(tick);
        }
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(container);

    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerleave", handlePointerLeave);
    canvas.addEventListener("webglcontextlost", handleContextLost);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      repaintStaticRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      document.removeEventListener("visibilitychange", handleVisibility);

      if (gl && !isContextLost) {
        gl.deleteTexture(texture);
        gl.deleteBuffer(positionBuffer);
        gl.deleteProgram(program);
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
      }
    };
  }, [forceFallback, lines, reducedMotion]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative mx-auto w-full max-w-5xl select-none",
        "h-[145px] sm:h-[180px] md:h-[210px] lg:h-[235px]",
        className,
      )}
    >
      {/* Semantic accessible headline always available to assistive tech & SEO */}
      <h1 className="sr-only">{fullText}</h1>

      {useFallback ? (
        <div
          aria-hidden="true"
          className="flex h-full w-full flex-col items-center justify-center text-center px-2"
        >
          {lines.map((line) => (
            <span
              key={line}
              className={cn(
                "block font-mono font-bold tracking-[0.04em] leading-[1.12]",
                "text-[clamp(1.5rem,4.4vw,3.5rem)]",
                theme === "light"
                  ? "bg-gradient-to-b from-[#171822] via-[#4a4269] to-[#874d5f] bg-clip-text text-transparent"
                  : "bg-gradient-to-b from-[#ffffff] via-[#e1ddf2] to-[#c78899] bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(180,165,230,0.22)]",
              )}
            >
              {line}
            </span>
          ))}
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="h-full w-full block cursor-default"
        />
      )}
    </div>
  );
}
