"use client";

import React, { useRef } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme, warmThemeTransition } from "@/components/ThemeProvider";

/**
 * Standard light / dark mode sliding toggle switch.
 */
export const DevilFruitThemeSwitch = React.memo(function DevilFruitThemeSwitch({
  className = "",
}: {
  className?: string;
}) {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "blackbeard";
  const tooltipRef = useRef<(HTMLElement & { show?: (on?: boolean) => void }) | null>(null);

  const handleToggle = () => {
    tooltipRef.current?.show?.(false);
    setTheme(isDark ? "gear5" : "blackbeard");
  };

  return (
    <sakuga-tooltip
      ref={tooltipRef}
      wrap="true"
      placement="bottom"
      text={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className="inline-flex shrink-0"
    >
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={isDark ? "Dark mode active — switch to light mode" : "Light mode active — switch to dark mode"}
        onClick={handleToggle}
        onPointerEnter={warmThemeTransition}
        onPointerDown={warmThemeTransition}
        onFocus={warmThemeTransition}
        className={`group relative inline-flex h-[40px] w-[72px] shrink-0 cursor-pointer items-center rounded-full border-2 border-border-ink p-1 transition-colors duration-200 select-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent ${
          isDark ? "bg-[#251842]" : "bg-[#f3eeff]"
        } ${className}`}
      >
        {/* Background track icons */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-between px-2"
        >
          <Sun
            className={`size-4 transition-opacity duration-200 ${
              isDark ? "text-[#b4a7d6]/65 opacity-100" : "opacity-0"
            }`}
          />
          <Moon
            className={`size-4 transition-opacity duration-200 ${
              isDark ? "opacity-0" : "text-[#594a82]/65 opacity-100"
            }`}
          />
        </span>

        {/* Sliding circular thumb */}
        <span
          aria-hidden="true"
          className={`relative z-10 grid size-[28px] place-items-center rounded-full border-2 border-border-ink shadow-xs transition-transform duration-200 ease-[var(--ease-out)] ${
            isDark
              ? "translate-x-[32px] bg-[#a855f7] text-[#08050e]"
              : "translate-x-0 bg-[#ffffff] text-[#d97706]"
          }`}
        >
          {isDark ? <Moon className="size-4 fill-current" /> : <Sun className="size-4" />}
        </span>
      </button>
    </sakuga-tooltip>
  );
});
