import type { Metadata } from "next";
import Link from "next/link";
import { Cpu, Mail, Terminal } from "lucide-react";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { ContactForm } from "@/components/sections/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Connect with PeriScope AI regarding embedded debugging workflows and architecture previews.",
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-6xl px-4 pt-32 pb-24 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--accent-lavender)]">
              Contact PeriScope AI
            </span>
            <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Discuss your embedded hardware &amp; firmware debugging stack.
            </h1>
            <p className="text-base leading-relaxed text-[var(--text-secondary)]">
              Share your target silicon families, serial/bus capture workflows, or questions about
              integrating FastAPI, LangGraph, Gemini, and Qdrant behind PeriScope AI.
            </p>

            <div className="space-y-4 pt-2">
              <div className="surface-panel flex items-start gap-3.5 rounded-2xl p-5">
                <Cpu className="mt-0.5 h-5 w-5 text-[var(--accent-lavender)]" />
                <div>
                  <div className="font-display text-sm font-semibold">Primary Reference Target</div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    ESP32 / ESP32-S3 with ESP-IDF, schematic netlists, and I2C/SPI/UART/CAN logs,
                    plus architecture profiles across 7 additional MCU families.
                  </p>
                </div>
              </div>

              <div className="surface-panel flex items-start gap-3.5 rounded-2xl p-5">
                <Mail className="mt-0.5 h-5 w-5 text-[var(--accent-rose)]" />
                <div>
                  <div className="font-display text-sm font-semibold">PostgreSQL Persistence Ready</div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Submissions validate through <code>/api/inquiries</code> and persist via Drizzle
                    ORM whenever <code>DATABASE_URL</code> is configured.
                  </p>
                </div>
              </div>

              <Link
                href="/app"
                className="inline-flex items-center gap-2 font-mono text-xs text-[var(--accent-lavender)] hover:underline"
              >
                <Terminal className="h-4 w-4" />
                <span>Or jump directly into the Workspace Preview →</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ContactForm />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
