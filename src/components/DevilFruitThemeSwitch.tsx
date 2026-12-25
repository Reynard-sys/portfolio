"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme, warmThemeTransition } from "@/components/ThemeProvider";

/**
 * Custom Gomu Gomu no Mi SVG — modeled after the attached reference:
 * Plump lavender-violet sphere covered in interlocking S-swirl Devil Fruit spirals,
 * topped with the iconic golden-olive T-stem curling into a tight right-hand spiral.
 */
function GomuGomuFruitIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 54"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Golden-olive T-stem with curled spiral right tip */}
      <path
        d="M24 16 C24 12.5, 24 11, 23.5 9.5 C19.5 10.2, 15 10.6, 12.5 8.8 C11.2 7.8, 12.6 5.6, 14.2 6.8 C16.6 8.3, 21.5 8, 26.8 6.4 C31.8 4.9, 36.2 3.2, 39.2 5.4 C41.9 7.4, 41.6 11.7, 38.6 13.1 C35.9 14.3, 33 12.3, 33.6 9.8 C34.1 8, 36.4 7.7, 37.3 9.1 C37.9 10, 36.9 11.2, 36 10.7"
        stroke="#1B1136"
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M24 16 C24 12.5, 24 11, 23.5 9.5 C19.5 10.2, 15 10.6, 12.5 8.8 C11.2 7.8, 12.6 5.6, 14.2 6.8 C16.6 8.3, 21.5 8, 26.8 6.4 C31.8 4.9, 36.2 3.2, 39.2 5.4 C41.9 7.4, 41.6 11.7, 38.6 13.1 C35.9 14.3, 33 12.3, 33.6 9.8 C34.1 8, 36.4 7.7, 37.3 9.1"
        stroke="#D4BE5E"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Plump berry-melon fruit body */}
      <circle
        cx="24"
        cy="32"
        r="19"
        fill="#9B8FD2"
        stroke="#1B1136"
        strokeWidth="2.8"
      />

      {/* Cel-shaded lower-right violet crescent shadow */}
      <path
        d="M11 45 C17 50.5, 31 51.5, 38.5 43.5 C43.5 38, 44.2 28.5, 40.5 22.5 C40.5 33, 32.5 43.5, 19.5 44.5 C15.8 44.8, 13.2 44.2, 11 45 Z"
        fill="#7664B8"
      />

      {/* Soft top-left lavender highlight */}
      <ellipse
        cx="16.5"
        cy="22.5"
        rx="5.5"
        ry="3.2"
        transform="rotate(-24 16.5 22.5)"
        fill="#C8BFF2"
        opacity="0.72"
      />

      {/* Iconic Gomu Gomu interlocking spiral swirls */}
      {/* Top-left swirl */}
      <path
        d="M10.5 25 C12.5 18.5, 20.5 18, 21.5 23.5 C22 26.8, 18.4 29, 15.8 27.4 C13.9 26.2, 14.5 23.4, 16.7 23.3"
        stroke="#1B1136"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Top-right swirl */}
      <path
        d="M27.5 18 C33.8 18, 38 23.5, 35.8 28.8 C34.2 32.5, 29.2 32.2, 28.2 28.8 C27.5 26.4, 29.9 24.4, 32 25.6"
        stroke="#1B1136"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Center-bottom swirl */}
      <path
        d="M19.5 31.5 C24.5 30, 29.2 34.5, 27.6 39.5 C26.4 43, 21.6 43.4, 20 40.4 C18.8 38.2, 20.8 35.8, 23 36.8"
        stroke="#1B1136"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Lower-left swirl */}
      <path
        d="M8 34.5 C11.5 32.2, 16.5 34.8, 15.8 39.4 C15.2 42.6, 11.4 43.6, 9.6 41.2"
        stroke="#1B1136"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Lower-right swirl */}
      <path
        d="M32 36.8 C36.2 34.8, 40.2 37.8, 38.6 42.2 C37.4 45.2, 33.4 46, 31.6 43.5"
        stroke="#1B1136"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Stem socket dimple */}
      <circle cx="24" cy="16.5" r="2" fill="#1B1136" />
      <circle cx="24" cy="16.2" r="0.9" fill="#D4BE5E" />
    </svg>
  );
}

/**
 * Custom Yami Yami no Mi (Dark-Dark Fruit) SVG — modeled after the attached reference:
 * Compact flame-lobed dark-violet pineapple-like fruit with recessed deep indigo crevices,
 * pointed lavender spiral scales, and a spiky curved green leaf crown on top.
 */
function YamiYamiFruitIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 54"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Iconic Spiky Curved Green Leaf Crown */}
      <path
        d="M23.5 16 C20.5 11.5, 13.5 9.5, 6.5 14 C10.8 8.2, 17 7.2, 22.5 11.2 C19.5 7.2, 14.5 5.2, 9.8 6.4 C15.8 3.2, 22.2 5.4, 24.5 11.5 C26.6 5.2, 33.2 3.2, 41.2 6.8 C36 6.8, 31.8 8.4, 29 11.2 C33.8 9.2, 38.8 10.6, 41.8 14.6 C35.5 11.4, 29.8 12.2, 26.5 16 Z"
        fill="#3F8E1E"
        stroke="#0B0612"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Bright leaf highlight veins */}
      <path
        d="M11 10.5 C15.5 8.5, 19.8 9.5, 22.5 12.5 M36.8 6.8 C32.5 6.8, 28.5 8.6, 26.2 12.2"
        stroke="#6CD13A"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Deep indigo under-body with subtle flame-tipped silhouette (reshaped to fit slider smoothly!) */}
      <path
        d="M24 14.5 C31.5 14.5, 38.2 18.2, 41.8 24.2 C43.8 25, 44.5 27.6, 42.6 30.2 C44.2 33.5, 43.2 37.8, 39.8 40.5 C38.8 45.2, 32.8 49.5, 24.5 50.2 C16.2 50.5, 10.4 46.2, 8.8 41.2 C5.2 38.8, 4.4 34.4, 6.4 30.6 C4.4 27.8, 5.4 24.5, 8.2 23.2 C11.4 17.8, 17.2 14.5, 24 14.5 Z"
        fill="#3B128E"
        stroke="#0B0612"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Overlapping Flame-Tipped Lavender Spiral Scales/Lobes */}
      {/* Top-left flame lobe */}
      <path
        d="M9.5 23.8 C12.5 17.8, 19.5 16.6, 22.6 21.8 C20.4 26.8, 13.8 29.2, 9.5 23.8 Z"
        fill="#B0A3E8"
        stroke="#0B0612"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M13 22.4 C15 19.8, 18.8 20.8, 18 23.6 C17.5 25.2, 15.2 25.2, 15.4 23.6"
        stroke="#0B0612"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Top-right flame lobe */}
      <path
        d="M24.2 21.2 C27.2 16.2, 35.6 16.8, 39.5 23.4 C35.5 28.4, 27.4 27.4, 24.2 21.2 Z"
        fill="#B0A3E8"
        stroke="#0B0612"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M28.6 22.2 C30.6 19.5, 34.6 20.5, 33.8 23.3 C33.2 24.9, 31 24.8, 31.3 23.2"
        stroke="#0B0612"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Center-left pointed flame lobe */}
      <path
        d="M6.4 31.2 C9.8 26.6, 17.6 26.8, 21 32.8 C18.8 38.4, 10.6 39.2, 6.4 31.2 Z"
        fill="#A495E2"
        stroke="#0B0612"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M10.8 32.4 C12.8 29.8, 16.8 30.8, 16 33.8 C15.4 35.4, 13.2 35.4, 13.5 33.6"
        stroke="#0B0612"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Center-right prominent flame-tip lobe */}
      <path
        d="M22.4 31.4 C26.2 25.8, 36.2 26.2, 41.8 31.8 C38.2 38.8, 27.8 39.6, 22.4 31.4 Z"
        fill="#B4A8EC"
        stroke="#0B0612"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M28.2 32.4 C30.4 29.6, 34.8 30.8, 34 34 C33.3 35.8, 30.8 35.6, 31.2 33.8"
        stroke="#0B0612"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Bottom-left lobe */}
      <path
        d="M11 41.6 C14.6 37.8, 21.8 38.4, 24 44.2 C20.4 48.2, 13.8 47.4, 11 41.6 Z"
        fill="#9685D8"
        stroke="#0B0612"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M15.4 42.8 C17 40.8, 20.2 41.6, 19.5 43.8"
        stroke="#0B0612"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Bottom-right lobe */}
      <path
        d="M24.8 43.4 C27.8 38.2, 35.2 38.2, 38.2 42.2 C35.6 47.6, 28.4 48.8, 24.8 43.4 Z"
        fill="#9685D8"
        stroke="#0B0612"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M29.4 43.4 C31 41.4, 34 42, 33.4 44.2"
        stroke="#0B0612"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Remodeled Devil Fruit Dark / Light Mode Slider Switch:
 * - Light Mode (left): Gomu Gomu no Mi (Hito Hito no Mi, Model: Nika) + Luffy rubber stretch & Gear 5 Hagoromo clouds inside the pill
 * - Dark Mode (right): Yami Yami no Mi (Dark-Dark Fruit) + Blackbeard's Yami vortex smoke & Gura Gura air-crack inside the pill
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
            ? "bg-gradient-to-r from-[#090412] via-[#1D0B38] to-[#3B0F6E]"
            : "bg-gradient-to-r from-[#EDE9FE] via-[#FFF7ED] to-[#FEF3C7]"
        } ${className}`}
      >
      {/* CLIPPED INTERIOR PILL STAGE: Ambient Character Details + Luffy/Blackbeard Switch Micro-Animations */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
      >
        {/* AMBIENT LIGHT MODE (Luffy Gear 5 Dawn Clouds & Sunburst Glints on Right Half) */}
        <span
          className={`absolute inset-0 transition-opacity duration-300 ${
            isDark ? "opacity-0" : "opacity-100"
          }`}
        >
          {/* Soft golden sun glow on right */}
          <span
            className="absolute top-1/2 right-2.5 h-6 w-6 -translate-y-1/2 rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(251,191,36,0.55) 0%, rgba(251,191,36,0) 72%)",
            }}
          />
          {/* Tiny cel-shaded Hagoromo cloud puffs + Luffy crimson star spark */}
          <svg
            viewBox="0 0 88 42"
            fill="none"
            className="h-full w-full"
          >
            {/* Floating Gear 5 Hagoromo cloud puff right */}
            <path
              d="M52 29 C49.5 29, 48.5 25.8, 51 24.6 C51.6 21.5, 55.5 20.6, 57.8 22.8 C59.8 20.4, 64.5 20.8, 65.8 24 C68.4 24.4, 69 28.8, 65.8 29 Z"
              fill="#FFFFFF"
              stroke="#6D28D9"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Secondary tiny cloud wisp */}
            <path
              d="M66 17 C64.4 17, 64 14.8, 65.6 14.2 C66.2 12.2, 69.2 12, 70.4 13.8 C72 13.9, 72.4 16.8, 70.4 17 Z"
              fill="#FFFFFF"
              stroke="#C4B5FD"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Sun God Nika golden 4-point spark */}
            <path
              d="M75 14 L76.1 16.6 L78.8 17.6 L76.1 18.6 L75 21.2 L73.9 18.6 L71.2 17.6 L73.9 16.6 Z"
              fill="#F59E0B"
            />
            <circle cx="57" cy="13.5" r="1.4" fill="#D91B7A" opacity="0.75" />
          </svg>
        </span>

        {/* AMBIENT DARK MODE (Blackbeard Yami Vortex Smoke & Gura Tremor Cracks on Left Half) */}
        <span
          className={`absolute inset-0 transition-opacity duration-300 ${
            isDark ? "opacity-100" : "opacity-0"
          }`}
        >
          {/* Abyssal violet vortex glow on left */}
          <span
            className="absolute top-1/2 left-2.5 h-7 w-7 -translate-y-1/2 rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(168,85,247,0.5) 0%, rgba(76,29,149,0) 74%)",
            }}
          />
          <svg
            viewBox="0 0 88 42"
            fill="none"
            className="h-full w-full"
          >
            {/* Swirling Yami Yami darkness tendrils */}
            <path
              d="M11 27 C14 21, 21 20, 25 24.5 C28.5 28.2, 34 26.8, 37.5 22"
              stroke="#A855F7"
              strokeWidth="1.7"
              strokeLinecap="round"
              opacity="0.85"
            />
            <path
              d="M13 15 C17 17.5, 22 16.8, 26.5 13.5 C30 11, 34.5 12.2, 37 15.5"
              stroke="#6D28D9"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.8"
            />
            {/* Tiny Gura Gura air-quake fracture lines */}
            <path
              d="M22 21 L17 15.5 M22 21 L27 16.5 M22 21 L16 26 M22 21 L28 27.5"
              stroke="#E0F2FE"
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.6"
            />
            {/* Blackbeard gold sparks */}
            <circle cx="15" cy="21" r="1.4" fill="#F59E0B" />
            <circle cx="31" cy="29.5" r="1.2" fill="#FCD34D" opacity="0.85" />
          </svg>
        </span>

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

      {/* SLIDING DEVIL FRUIT KNOB (Overflow visible so the golden spiral stem & green leaf crown peek proudly!) */}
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
        {/* Gomu Gomu no Mi (Light Mode) */}
        <span
          className={`absolute -top-[7px] left-1/2 flex h-[42px] w-[38px] -translate-x-1/2 items-center justify-center transition-[transform,opacity] duration-300 ease-[var(--ease-out)] ${
            isDark
              ? "scale-75 rotate-45 opacity-0"
              : "scale-100 rotate-0 opacity-100"
          }`}
        >
          <GomuGomuFruitIcon className="h-[42px] w-[38px] drop-shadow-[0_2px_0_rgba(27,17,54,0.38)]" />
        </span>

        {/* Yami Yami no Mi (Dark Mode) */}
        <span
          className={`absolute -top-[7px] left-1/2 flex h-[42px] w-[38px] -translate-x-1/2 items-center justify-center transition-[transform,opacity] duration-300 ease-[var(--ease-out)] ${
            isDark
              ? "scale-100 rotate-0 opacity-100"
              : "scale-75 -rotate-45 opacity-0"
          }`}
        >
          <YamiYamiFruitIcon className="h-[42px] w-[38px] drop-shadow-[0_2px_0_rgba(8,5,14,0.6)]" />
        </span>
      </span>
      </button>
    </sakuga-tooltip>
  );
});
