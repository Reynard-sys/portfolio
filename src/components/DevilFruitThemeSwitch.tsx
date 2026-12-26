"use client";

import React, { useEffect, useRef, useState } from "react";
import { MoonMark, SunMark } from "@/components/site/SiteMarks";
import { useTheme, warmThemeTransition } from "@/components/ThemeProvider";

/** The fruits from the Impel Down game, in the site's ink outline. */
const Fruit = ({ kind, className }: { kind: "gomu" | "yami"; className: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={`/images/fruit-${kind}.webp`} alt="" width={144} height={144} draggable={false} className={className} />
);

/**
 * Day and night switch. The knob is Luffy's Gomu Gomu fruit by day and Blackbeard's Yami
 * Yami fruit by night, and the far end of the track shows where a tap leads: moon by day, sun by night. Switching plays
 * Luffy's rubber snap or Blackbeard's quake inside the pill.
 */
export const DevilFruitThemeSwitch = React.memo(function DevilFruitThemeSwitch({
  className = "",
}: {
  className?: string;
}) {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "blackbeard";

  // Tracks the latest switch burst so switching plays a snappy character animation inside the pill
  const [burst, setBurst] = useState<{
    dir: "to-dark" | "to-light" | null;
    tick: number;
  }>({ dir: null, tick: 0 });
  const timerRef = useRef<number | null>(null);
  const tooltipRef = useRef<(HTMLElement & { show?: (on?: boolean) => void }) | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleToggle = () => {
    // Close any open tooltip before the full-screen transition starts so it
    // doesn't trigger getBoundingClientRect() forced reflows when `text` flips.
    tooltipRef.current?.show?.(false);

    const nextDark = !isDark;
    const nextTheme = nextDark ? "blackbeard" : "gear5";

    setBurst((prev) => ({
      dir: nextDark ? "to-dark" : "to-light",
      tick: prev.tick + 1,
    }));

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setBurst((prev) => ({ ...prev, dir: null }));
    }, 980);

    setTheme(nextTheme);
  };

  return (
    <sakuga-tooltip
      ref={tooltipRef}
      wrap="true"
      placement="bottom"
      text={isDark ? "Gomu Light Mode" : "Yami Dark Mode"}
      className="inline-flex shrink-0"
    >
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={
          isDark
            ? "Yami Yami Dark Mode active — switch to Gomu Gomu Light Mode"
            : "Gomu Gomu Light Mode active — switch to Yami Yami Dark Mode"
        }
        onClick={handleToggle}
        onPointerEnter={warmThemeTransition}
        onPointerDown={warmThemeTransition}
        onFocus={warmThemeTransition}
        className={`df-switch group relative inline-flex h-[42px] w-[88px] shrink-0 cursor-pointer items-center rounded-full border-[2.5px] border-border-ink p-1 select-none shadow-[3px_3px_0_var(--color-shadow-cel)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-punch ${
          isDark
            ? "bg-[#a78bfa]"
            : "bg-[#ffe08a]"
        } ${className}`}
      >
      {/* CLIPPED INTERIOR PILL STAGE: Ambient Character Details + Luffy/Blackbeard Switch Micro-Animations */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
      >
        <SunMark
          className={`absolute top-1/2 left-[9px] size-[24px] -translate-y-1/2 transition-opacity duration-300 ${isDark ? "opacity-100" : "opacity-0"}`}
        />
        <MoonMark
          className={`absolute top-1/2 right-[9px] size-[24px] -translate-y-1/2 transition-opacity duration-300 ${isDark ? "opacity-0" : "opacity-100"}`}
        />

        {/* === SWITCH BURST ANIMATION: TO DARK (BLACKBEARD YAMI VORTEX + GURA QUAKE CRACK!) === */}
        {burst.dir === "to-dark" && (
          <span key={`dark-fx-${burst.tick}`} className="absolute inset-0">
            {/* Swirling Blackbeard Yami vortex wave pulling across the pill */}
            <span className="df-yami-vortex-wave absolute -top-3 -left-3 h-12 w-12 rounded-full border-[3px] border-[#A855F7] bg-[#090412]/90 shadow-[0_0_12px_#A855F7]" />
            {/* Gura Gura no Mi shockwave crack flashing across the left track */}
            <svg
              viewBox="0 0 88 42"
              fill="none"
              className="df-gura-crack-flash absolute inset-0 h-full w-full"
            >
              <path
                d="M26 21 L11 11 M26 21 L39 10 M26 21 L10 29 M26 21 L36 33 M26 21 L22 7 M26 21 L24 36"
                stroke="#A855F7"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M26 21 L11 11 M26 21 L39 10 M26 21 L10 29 M26 21 L36 33 M26 21 L22 7 M26 21 L24 36"
                stroke="#F0F9FF"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <circle cx="26" cy="21" r="4" fill="#F59E0B" />
            </svg>
            {/* Dark smoke tendrils swirling inward */}
            <span className="df-yami-smoke-1 absolute top-2 left-4 h-4 w-4 rounded-full bg-[#4C1D95]/85" />
            <span className="df-yami-smoke-2 absolute bottom-2 left-8 h-3.5 w-3.5 rounded-full bg-[#A855F7]/75" />
          </span>
        )}

        {/* === SWITCH BURST ANIMATION: TO LIGHT (LUFFY RUBBER STRETCH + GEAR 5 CLOUDS & SUNBURST!) === */}
        {burst.dir === "to-light" && (
          <span key={`light-fx-${burst.tick}`} className="absolute inset-0">
            {/* Luffy Gomu Gomu elastic rubber snap-back streak! */}
            <span className="df-luffy-rubber-streak absolute top-1/2 left-5 h-3 w-14 -translate-y-1/2 rounded-full bg-gradient-to-r from-[#D91B7A] via-[#FBBF24] to-[#FFFFFF]" />
            {/* Gear 5 Sun God Nika starburst + billowing Hagoromo cloud burst on right */}
            <svg
              viewBox="0 0 88 42"
              fill="none"
              className="df-nika-burst-flash absolute inset-0 h-full w-full"
            >
              {/* Sunburst rays */}
              <path
                d="M61 21 L77 12 M61 21 L79 21 M61 21 L76 31 M61 21 L61 6 M61 21 L61 36 M61 21 L47 13 M61 21 L47 29"
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {/* Puffy Gear 5 liberation cloud ring */}
              <circle cx="57" cy="18" r="5" fill="#FFFFFF" stroke="#1B1136" strokeWidth="1.4" />
              <circle cx="65" cy="17" r="4.5" fill="#FFFFFF" stroke="#1B1136" strokeWidth="1.4" />
              <circle cx="62" cy="24" r="5" fill="#FFFFFF" stroke="#1B1136" strokeWidth="1.4" />
              <circle cx="55" cy="24" r="4" fill="#FFFFFF" stroke="#1B1136" strokeWidth="1.4" />
            </svg>
          </span>
        )}
      </span>

      <span
        aria-hidden="true"
        className={`df-fruit-thumb relative z-10 flex h-[34px] w-[34px] items-center justify-center rounded-full ${
          isDark ? "df-thumb-dark" : "df-thumb-light"
        } ${
          burst.dir === "to-dark"
            ? "df-thumb-slam-dark"
            : burst.dir === "to-light"
            ? "df-thumb-boing-light"
            : ""
        }`}
      >
        <Fruit
          kind="gomu"
          className={`absolute inset-0 m-auto size-[37px] transition-[transform,opacity] duration-300 ease-[var(--ease-out)] ${
            isDark ? "scale-75 rotate-45 opacity-0" : "opacity-100"
          }`}
        />
        <Fruit
          kind="yami"
          className={`absolute inset-0 m-auto size-[37px] transition-[transform,opacity] duration-300 ease-[var(--ease-out)] ${
            isDark ? "opacity-100" : "scale-75 -rotate-45 opacity-0"
          }`}
        />
      </span>
      </button>
    </sakuga-tooltip>
  );
});
