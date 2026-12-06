"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { HARDWARE_ADAPTER_REGISTRY } from "@/lib/hardware-adapters/registry";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [mcuFocus, setMcuFocus] = useState("esp32");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ mode: string; message: string; inquiryId: string | null } | null>(
    null,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, organization, mcuFocus, message }),
      });

      const payload = (await response.json()) as {
        error?: string;
        mode?: string;
        message?: string;
        inquiryId?: string | null;
      };

      if (!response.ok) {
        setError(payload.error ?? "Unable to submit inquiry.");
      } else {
        setResult({
          mode: payload.mode ?? "preview",
          message: payload.message ?? "Inquiry received.",
          inquiryId: payload.inquiryId ?? null,
        });
        setName("");
        setEmail("");
        setOrganization("");
        setMessage("");
      }
    } catch {
      setError("Network error while submitting form.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="surface-panel space-y-5 rounded-2xl p-6 sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="block font-mono text-xs text-[var(--text-secondary)]">
            Full Name *
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ada Lovelace"
            className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-lavender)] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="contact-email" className="block font-mono text-xs text-[var(--text-secondary)]">
            Work or Lab Email *
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="engineer@hardwarelab.org"
            className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-lavender)] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-org" className="block font-mono text-xs text-[var(--text-secondary)]">
            Team / Lab / Organization
          </label>
          <input
            id="contact-org"
            type="text"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            placeholder="Embedded Systems Lab"
            className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-lavender)] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="contact-mcu" className="block font-mono text-xs text-[var(--text-secondary)]">
            Primary MCU Architecture
          </label>
          <select
            id="contact-mcu"
            value={mcuFocus}
            onChange={(e) => setMcuFocus(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-lavender)] focus:outline-none"
          >
            {HARDWARE_ADAPTER_REGISTRY.map((mcu) => (
              <option key={mcu.familyId} value={mcu.familyId}>
                {mcu.familyName}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="contact-message" className="block font-mono text-xs text-[var(--text-secondary)]">
          Debugging Workflow or Integration Details *
        </label>
        <textarea
          id="contact-message"
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your target microcontroller, peripheral buses (UART/SPI/I2C/CAN), and diagnostic requirements..."
          className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-lavender)] focus:outline-none"
        />
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--accent-rose)]/45 bg-[var(--accent-rose)]/10 px-4 py-3 text-xs text-[var(--accent-rose)]"
        >
          {error}
        </div>
      ) : null}

      {result ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--accent-emerald)]/45 bg-[var(--accent-emerald)]/10 px-4 py-3 text-xs text-[var(--text-primary)]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" />
          <div>
            <div className="font-semibold">{result.message}</div>
            {result.inquiryId ? (
              <div className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                Ref: {result.inquiryId} • Storage mode: {result.mode}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 rounded-full bg-[var(--hero-btn-bg)] px-6 py-3 text-sm font-semibold text-[var(--hero-btn-text)] transition-transform hover:scale-[1.02] disabled:opacity-60 cursor-pointer"
      >
        <Send className="h-4 w-4" />
        <span>{submitting ? "Submitting..." : "Send Engineering Inquiry"}</span>
      </button>
    </form>
  );
}
