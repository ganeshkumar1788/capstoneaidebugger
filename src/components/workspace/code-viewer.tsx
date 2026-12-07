"use client";

import { useState, type ReactNode } from "react";
import { Code2, Edit3 } from "lucide-react";
import { cn } from "@/lib/utils";

interface CodeViewerProps {
  filename: string;
  content: string;
  highlightLines?: number[];
  onChange?: (nextContent: string) => void;
  className?: string;
}

const KEYWORD_PATTERN =
  /(\/\/.*$|\/\*[\s\S]*?\*\/|^\s*#[a-zA-Z_]+|"(?:\\.|[^"\\])*"|\b(?:void|int|uint8_t|uint16_t|uint32_t|esp_err_t|i2c_config_t|const|static|return|if|else|for|while|struct|enum|def|import|from|class|true|false|NULL)\b|\b(?:GPIO_NUM_\d+|GPIO_PIN_\d+|I2C_MODE_MASTER|GPIO_PULLUP_ENABLE|SPI_POLARITY_[A-Z]+|SPI_PHASE_[A-Z0-9_]+|0x[0-9a-fA-F]+)\b)/gm;

function highlightLineTokens(line: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  KEYWORD_PATTERN.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = KEYWORD_PATTERN.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    let tokenClass = "text-[var(--text-primary)]";
    if (token.startsWith("//") || token.startsWith("/*")) {
      tokenClass = "text-[var(--text-muted)] italic";
    } else if (token.trimStart().startsWith("#")) {
      tokenClass = "text-[var(--accent-rose)]";
    } else if (token.startsWith('"')) {
      tokenClass = "text-[var(--accent-emerald)]";
    } else if (/^(?:GPIO_|I2C_|SPI_|0x)/.test(token)) {
      tokenClass = "text-[var(--accent-amber)] font-semibold";
    } else {
      tokenClass = "text-[var(--accent-lavender)] font-medium";
    }
    nodes.push(
      <span key={`${match.index}-${token}`} className={tokenClass}>
        {token}
      </span>,
    );
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes.length > 0 ? nodes : [" "];
}

export function CodeViewer({
  filename,
  content,
  highlightLines = [],
  onChange,
  className,
}: CodeViewerProps) {
  const [editing, setEditing] = useState(false);
  const lines = content.split(/\r?\n/);
  const highlightedSet = new Set(highlightLines);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-code)]",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-[11px]">
        <span className="truncate text-[var(--text-secondary)]">
          {filename} • {lines.length} line(s)
        </span>
        {onChange ? (
          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] text-[var(--accent-lavender)] hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            {editing ? (
              <>
                <Code2 className="h-3 w-3" />
                <span>Syntax View</span>
              </>
            ) : (
              <>
                <Edit3 className="h-3 w-3" />
                <span>Edit Code</span>
              </>
            )}
          </button>
        ) : null}
      </div>

      {editing && onChange ? (
        <textarea
          aria-label={`Edit ${filename}`}
          rows={Math.min(14, Math.max(6, lines.length + 1))}
          value={content}
          onChange={(e) => onChange(e.target.value)}
          className="w-full resize-y bg-transparent p-3 font-mono text-[11px] leading-relaxed text-[var(--text-primary)] focus:outline-none"
        />
      ) : (
        <div className="max-h-52 overflow-auto py-2 font-mono text-[11px] leading-relaxed">
          {lines.map((line, index) => {
            const lineNum = index + 1;
            const isHighlighted = highlightedSet.has(lineNum);
            return (
              <div
                key={lineNum}
                className={cn(
                  "flex px-3",
                  isHighlighted && "bg-[var(--accent-rose)]/15",
                )}
              >
                <span className="mr-3 inline-block w-8 shrink-0 select-none text-right text-[var(--text-muted)]">
                  {lineNum}
                </span>
                <span className="whitespace-pre text-[var(--text-primary)]">
                  {highlightLineTokens(line)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
