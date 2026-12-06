"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, mounted, toggleTheme } = useTheme();
  const isDark = !mounted || theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={cn(
        "inline-flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-200 cursor-pointer",
        "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]",
        "hover:border-[var(--border-strong)] hover:scale-[1.03]",
        className,
      )}
    >
      {isDark ? <Sun className="h-4 w-4 text-[var(--accent-silver)]" /> : <Moon className="h-4 w-4 text-[var(--accent-lavender)]" />}
    </button>
  );
}
