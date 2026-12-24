"use client";

import React, { useEffect, useRef, useState } from "react";
import { Compass } from "lucide-react";

interface ViewportStageGuardProps {
  children: React.ReactNode;
  isDark: boolean;
  label: string;
  sublabel?: string;
  heightClassName?: string;
  accentHex?: string;
  rootMargin?: string;
}

/**
 * Viewport-gated lazy mount wrapper for heavy Three.js WebGL sections on the homepage.
 * Keeps at most 1-2 WebGL contexts active at any scroll position (zero browser context
 * eviction alongside V6SeaChartSection) while preserving an exact fixed height (0 CLS).
 */
export const ViewportStageGuard = React.memo(function ViewportStageGuard({
  children,
  isDark,
  label,
  sublabel = "Preparing 3D Grand Line stage...",
  heightClassName = "h-[630px] sm:h-[690px] lg:h-[730px]",
  accentHex = "#6D28D9",
  rootMargin = "420px 0px",
}: ViewportStageGuardProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      setMounted(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        setMounted(entry.isIntersecting);
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <div ref={hostRef} className={`relative w-full ${heightClassName}`}>
      {mounted ? (
        children
      ) : (
        <div
          aria-busy="true"
          className={`flex h-full w-full flex-col items-center justify-center rounded-[24px] border-[3px] border-border-ink p-6 text-center shadow-[6px_7px_0_var(--color-shadow-cel)] ${
            isDark
              ? "bg-gradient-to-b from-[#160D2A] via-[#120A22] to-[#090512] text-[#F5F2FF]"
              : "bg-gradient-to-b from-[#182952] via-[#1D163A] to-[#110B22] text-white"
          }`}
        >
          <span
            className="grid h-14 w-14 place-items-center rounded-2xl border-[2.5px] border-white/25 shadow-lg"
            style={{ backgroundColor: accentHex }}
          >
            <Compass className="h-7 w-7 text-white" />
          </span>
          <p className="mt-4 font-display text-lg font-extrabold tracking-tight">
            {label}
          </p>
          <p className="mt-1 font-mono text-xs font-semibold text-slate-300">
            {sublabel}
          </p>
        </div>
      )}
    </div>
  );
});
