import Link from "next/link";
import { BrandMark } from "@/components/layout/navbar";
import { HARDWARE_ADAPTER_REGISTRY } from "@/lib/hardware-adapters/registry";

export function Footer() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-graphite)]">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="space-y-4 md:col-span-5">
            <Link href="/" className="inline-flex items-center gap-2.5 text-[var(--text-primary)]">
              <BrandMark className="h-6 w-6" />
              <span className="font-display text-lg font-semibold tracking-tight">PeriScope AI</span>
            </Link>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-lavender)]">
              See Beyond the Signal. Find the Root Cause.
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
              Universal Embedded Intelligence &amp; Root Cause Analysis Platform correlating
              firmware source code, circuit schematics, datasheets, IDE screenshots, and bus logs.
            </p>
            <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
              Progressive validation model: ESP32 is our primary physical demonstration platform.
              Additional MCU adapters carry explicit maturity indicators without untested hardware
              claims.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div className="space-y-3">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Routes
              </h3>
              <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                <li>
                  <Link href="/" className="hover:text-[var(--text-primary)] transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/platform" className="hover:text-[var(--text-primary)] transition-colors">
                    Platform
                  </Link>
                </li>
                <li>
                  <Link href="/technology" className="hover:text-[var(--text-primary)] transition-colors">
                    Technology
                  </Link>
                </li>
                <li>
                  <Link href="/hardware" className="hover:text-[var(--text-primary)] transition-colors">
                    Hardware Registry
                  </Link>
                </li>
                <li>
                  <Link href="/case-studies" className="hover:text-[var(--text-primary)] transition-colors">
                    Case Studies
                  </Link>
                </li>
                <li>
                  <Link href="/benchmarks" className="hover:text-[var(--text-primary)] transition-colors">
                    Benchmarks
                  </Link>
                </li>
                <li>
                  <Link href="/app" className="hover:text-[var(--text-primary)] transition-colors">
                    Workspace
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-[var(--text-primary)] transition-colors">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Four Input Modalities
              </h3>
              <ul className="space-y-2 font-mono text-xs text-[var(--text-secondary)]">
                <li>Firmware Source Code</li>
                <li>Circuit Schematics</li>
                <li>IDE Error Screenshots</li>
                <li>Copied Error Logs</li>
                <li>Versioned Datasheets</li>
                <li>Guided Verification</li>
              </ul>
            </div>

            <div className="col-span-2 space-y-3 sm:col-span-1">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Adapter Registry
              </h3>
              <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                {HARDWARE_ADAPTER_REGISTRY.map((hw) => (
                  <li key={hw.id} className="flex items-center gap-2">
                    <span
                      className={
                        hw.isPrimaryDemoPlatform
                          ? "h-1.5 w-1.5 rounded-full bg-[var(--accent-rose)]"
                          : "h-1 w-1 rounded-full bg-[var(--text-muted)]"
                      }
                    />
                    <span>{hw.familyName}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} PeriScope AI. Universal embedded hardware &amp; firmware intelligence.</p>
          <p className="font-mono">ESP32 Primary Demo • Hardware-Aware Adapters</p>
        </div>
      </div>
    </footer>
  );
}
