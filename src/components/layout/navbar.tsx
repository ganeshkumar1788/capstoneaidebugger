"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Terminal, X } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/platform", label: "Platform" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/hardware", label: "Hardware" },
  { href: "/case-studies", label: "Case Studies" },
] as const;

const MOBILE_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/platform", label: "Platform" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/hardware", label: "Hardware" },
  { href: "/case-studies", label: "Case Studies" },
  { href: "/benchmarks", label: "Benchmarks" },
  { href: "/technology", label: "Technology" },
  { href: "/contact", label: "Contact" },
] as const;

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("h-5 w-5", className)}>
      <rect x="2.5" y="2.5" width="27" height="27" rx="7.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M7.5 17.5C10.2 11.2 13.6 11.2 16 16C18.4 20.8 21.8 20.8 24.5 14.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const mobileOpen = openForPath === pathname;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenForPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6 sm:pt-5">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        {/* Left floating brand emblem */}
        <Link
          href="/"
          aria-label="PeriScope AI Home"
          className={cn(
            "pointer-events-auto inline-flex items-center gap-2 rounded-full px-3 py-2 shadow-lg backdrop-blur-md transition-transform duration-200 hover:scale-[1.02]",
            "bg-[var(--nav-pill-bg)] text-[var(--nav-pill-text)] border border-white/15",
          )}
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md">
            <BrandMark className="h-5 w-5" />
          </span>
          <span className="hidden font-display text-sm font-semibold tracking-tight lg:inline">
            PeriScope
          </span>
        </Link>

        {/* Centered floating pill */}
        <nav
          aria-label="Primary navigation"
          className={cn(
            "pointer-events-auto hidden md:flex items-center gap-0.5 rounded-full px-2.5 py-1.5 shadow-xl backdrop-blur-md",
            "bg-[var(--nav-pill-bg)] text-[var(--nav-pill-text)] border border-white/15",
          )}
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : item.href.startsWith("/#")
                  ? false
                  : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 lg:px-3.5",
                  isActive
                    ? "text-[var(--nav-pill-text)]"
                    : "text-[var(--nav-pill-muted)] hover:text-[var(--nav-pill-text)]",
                )}
              >
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 flex items-center gap-[3px] transition-opacity duration-200",
                    isActive ? "opacity-100" : "opacity-0",
                  )}
                >
                  <span className="h-[2.5px] w-[2.5px] rounded-full bg-current" />
                  <span className="h-[2.5px] w-[2.5px] rounded-full bg-current" />
                  <span className="h-[2.5px] w-[2.5px] rounded-full bg-current" />
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Right actions: Theme Toggle + Prominent Workspace CTA */}
        <div className="pointer-events-auto flex items-center gap-2">
          <ThemeToggle className="shadow-md backdrop-blur-md" />

          <Link
            href="/app"
            aria-label="Open Workspace — Start Debugging"
            className={cn(
              "hidden sm:inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold shadow-lg transition-all duration-200 hover:scale-[1.02]",
              pathname.startsWith("/app")
                ? "bg-[var(--accent-lavender)] text-[#090a0f] border border-[var(--accent-lavender)]"
                : "bg-[var(--hero-btn-bg)] text-[var(--hero-btn-text)] border border-[var(--border-strong)]",
            )}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>Workspace</span>
          </Link>

          <button
            type="button"
            onClick={() => setOpenForPath((prev) => (prev === pathname ? null : pathname))}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className={cn(
              "inline-flex h-10 w-10 items-center justify-center rounded-full border shadow-md backdrop-blur-md md:hidden cursor-pointer",
              "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]",
            )}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen ? (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-label="Mobile navigation"
          className="pointer-events-auto mx-auto mt-3 max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 p-4 shadow-2xl backdrop-blur-xl md:hidden"
        >
          <div className="flex flex-col gap-1">
            {MOBILE_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : item.href.startsWith("/#")
                    ? false
                    : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpenForPath(null)}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
                  )}
                >
                  <span>{item.label}</span>
                  {isActive ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-lavender)]" />
                  ) : null}
                </Link>
              );
            })}
            <div className="mt-2 border-t border-[var(--border-subtle)] pt-3">
              <Link
                href="/app"
                onClick={() => setOpenForPath(null)}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--hero-btn-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--hero-btn-text)]"
              >
                <Terminal className="h-4 w-4" />
                <span>Workspace — Start Debugging</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
