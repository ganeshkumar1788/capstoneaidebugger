"use client";

import React, { Component, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Unexpected component rendering error.",
    };
  }

  componentDidCatch() {
    // Client-side error boundary isolates component faults without leaking stack details
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="surface-panel rounded-2xl border border-[var(--accent-rose)]/45 p-6 text-xs"
        >
          <div className="flex items-center gap-2 font-display text-base font-semibold text-[var(--accent-rose)]">
            <AlertTriangle className="h-4 w-4" />
            <span>{this.props.fallbackTitle ?? "Workspace Component Recovery"}</span>
          </div>
          <p className="mt-2 text-[var(--text-secondary)]">{this.state.errorMessage}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: "" })}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-1.5 font-mono text-xs cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset View</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
