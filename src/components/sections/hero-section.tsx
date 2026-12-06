"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Cpu, Layers, Radio } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { HeroHorizonCanvas } from "@/components/effects/hero-horizon-canvas";
import { PLATFORM_INDICATORS } from "@/data/periscope-data";

const FluidType = dynamic(
  () => import("@/components/effects/fluid-type").then((mod) => mod.FluidType),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto flex h-[145px] w-full max-w-5xl flex-col items-center justify-center px-2 text-center sm:h-[180px] md:h-[210px] lg:h-[235px]">
        <span className="block font-mono text-[clamp(1.5rem,4.4vw,3.5rem)] font-bold leading-[1.12] tracking-[0.04em] text-[var(--text-primary)]">
          See Beyond the Signal.
        </span>
        <span className="block font-mono text-[clamp(1.5rem,4.4vw,3.5rem)] font-bold leading-[1.12] tracking-[0.04em] text-[var(--accent-silver)]">
          Find the Root Cause.
        </span>
      </div>
    ),
  },
);

export function HeroSection() {
  return (
    <MotionConfig reducedMotion="user">
      <section className="relative flex min-h-[96vh] w-full flex-col justify-between overflow-hidden pt-28 pb-10 sm:pt-32 sm:pb-12">
        {/* Atmospheric background + liquid-metal wave horizon + telemetry matrix */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          className="absolute inset-0"
        >
          <HeroHorizonCanvas />
        </motion.div>

        {/* Subtle grain overlay */}
        <div aria-hidden="true" className="film-grain pointer-events-none absolute inset-0" />

        {/* Subtle SVG PCB / pin diagnostic reticle markings */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 700"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.08]"
          fill="none"
        >
          <path d="M90 180 H230 L270 220 H340" stroke="currentColor" strokeWidth="1" />
          <circle cx="90" cy="180" r="3" fill="currentColor" />
          <circle cx="340" cy="220" r="3" fill="currentColor" />
          <path d="M1110 210 H960 L920 250 H850" stroke="currentColor" strokeWidth="1" />
          <circle cx="1110" cy="210" r="3" fill="currentColor" />
          <circle cx="850" cy="250" r="3" fill="currentColor" />
        </svg>

        {/* Main Hero Centerpiece */}
        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 text-center sm:px-6">
          {/* Step 4: Brand & Signal Modality Pill */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.25 }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-[var(--bg-surface)]/85 p-1 pr-4 shadow-lg backdrop-blur-md"
          >
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--hero-btn-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--hero-btn-text)]">
              <Cpu className="h-3 w-3" />
              <Layers className="h-3 w-3" />
              <Radio className="h-3 w-3" />
            </span>
            <span className="font-mono text-[11px] tracking-wide text-[var(--text-primary)] sm:text-xs">
              PeriScope AI • Hardware, Firmware &amp; Signal Correlation
            </span>
          </motion.div>

          {/* Step 5: FluidType Liquid-Glass WebGL Display Headline */}
          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.35 }}
            className="w-full"
          >
            <FluidType
              lines={["See Beyond the Signal.", "Find the Root Cause."]}
              ariaLabel="See Beyond the Signal. Find the Root Cause."
            />
          </motion.div>

          {/* Step 6: Supporting Text */}
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.55 }}
            className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base md:text-lg"
          >
            PeriScope AI investigates embedded hardware and firmware failures by correlating source
            code, circuit schematics, vendor datasheets, IDE screenshots, and communication logs.
          </motion.p>

          {/* Step 7: Primary & Secondary CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.7 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3.5"
          >
            <Link
              href="/app"
              className="group inline-flex items-center gap-2 rounded-full bg-[var(--hero-btn-bg)] px-7 py-3 text-sm font-semibold text-[var(--hero-btn-text)] shadow-[0_0_32px_var(--hero-btn-shadow)] transition-all duration-200 hover:scale-[1.03]"
            >
              <span>Start Debugging</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="/platform"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-glass)] px-6 py-3 text-sm font-medium text-[var(--text-primary)] backdrop-blur-md transition-all duration-200 hover:border-[var(--accent-lavender)]"
            >
              <span>Explore the Platform</span>
            </Link>

            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 px-5 py-3 text-sm font-medium text-[var(--text-secondary)] backdrop-blur-md transition-all duration-200 hover:text-[var(--text-primary)]"
            >
              <span>See How It Works</span>
            </a>
          </motion.div>
        </div>

        {/* Step 8: Platform Indicators Row matching screenshot bottom architecture */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.88 }}
          className="relative z-10 mx-auto mt-14 w-full max-w-5xl px-4 sm:px-6"
        >
          <div className="grid grid-cols-2 gap-6 border-t border-[var(--border-subtle)] pt-8 sm:grid-cols-4">
            {PLATFORM_INDICATORS.map((item) => (
              <div key={item.value} className="flex flex-col items-center text-center">
                <span className="mb-2 font-mono text-xs tracking-widest text-[var(--accent-lavender)]">
                  {item.glyph}
                </span>
                <span className="font-display text-xl font-medium tracking-tight text-[var(--text-primary)] sm:text-2xl">
                  {item.value}
                </span>
                <span className="mt-1 text-xs text-[var(--text-muted)]">{item.label}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </section>
    </MotionConfig>
  );
}
