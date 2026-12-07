"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 text-center text-[var(--text-primary)]">
      <div className="surface-panel max-w-md space-y-4 rounded-2xl p-8">
        <AlertTriangle className="mx-auto h-8 w-8 text-[var(--accent-rose)]" />
        <h1 className="font-display text-2xl font-semibold">Application Recovery</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {error.message || "An unexpected error occurred while rendering PeriScope AI."}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--hero-btn-bg)] px-5 py-2.5 text-xs font-semibold text-[var(--hero-btn-text)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="rounded-full border border-[var(--border-strong)] px-5 py-2.5 text-xs font-medium"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
