"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme, warmThemeTransition } from "@/components/ThemeProvider";
import styles from "./DevilFruitThemeSwitch.module.css";

/** The knob and its margins, which the fruit cannot travel over. */
const KNOB_ROOM = 39;

/** The fruits from the Impel Down game, in the site's ink outline. */
const Fruit = ({ kind }: { kind: "gomu" | "yami" }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={`/images/fruit-${kind}.webp`} alt="" width={144} height={144} draggable={false} className={styles.fruit} />
);

/**
 * Light and dark switch: the Gomu Gomu fruit on a sun, or the Yami Yami fruit on a crescent
 * moon. A tap switches; so does dragging the fruit across.
 */
export const DevilFruitThemeSwitch = React.memo(function DevilFruitThemeSwitch({
  className = "",
}: {
  className?: string;
}) {
  const { theme, setTheme } = useTheme();
  // The page changes partway through the cinematic; the fruit goes at once
  const [heading, setHeading] = useState<boolean | null>(null);
  const isDark = heading ?? theme === "blackbeard";
  const drag = useRef<{ id: number; x: number; moved: boolean; p: number } | null>(null);
  const dragged = useRef(false);

  useEffect(() => setHeading(null), [theme]);

  const go = (dark: boolean) => {
    setHeading(dark);
    setTheme(dark ? "blackbeard" : "gear5");
  };

  const letGo = (button: HTMLButtonElement, settle: boolean) => {
    const held = drag.current;
    drag.current = null;
    if (!held?.moved) return;
    delete button.dataset.dragging;
    button.style.removeProperty("--df-p");
    // The click that ends a drag is not a tap
    dragged.current = true;
    window.setTimeout(() => (dragged.current = false), 0);
    if (settle && held.p > 0.5 !== isDark) go(!isDark);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark mode"
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => {
        if (!dragged.current) go(!isDark);
      }}
      onPointerEnter={warmThemeTransition}
      onFocus={warmThemeTransition}
      onPointerDown={(event) => {
        warmThemeTransition();
        if (event.button === 0) {
          drag.current = { id: event.pointerId, x: event.clientX, moved: false, p: isDark ? 1 : 0 };
        }
      }}
      onPointerMove={(event) => {
        const held = drag.current;
        const button = event.currentTarget;
        const travel = button.clientWidth - KNOB_ROOM;
        if (!held || held.id !== event.pointerId || travel < 20) return;
        const dx = event.clientX - held.x;
        if (!held.moved) {
          if (Math.abs(dx) < 5) return;
          held.moved = true;
          button.setPointerCapture(event.pointerId);
          button.dataset.dragging = "";
        }
        held.p = Math.min(1, Math.max(0, (isDark ? 1 : 0) + dx / travel));
        button.style.setProperty("--df-p", held.p.toFixed(3));
      }}
      onPointerUp={(event) => letGo(event.currentTarget, true)}
      onPointerCancel={(event) => letGo(event.currentTarget, false)}
      onPointerLeave={() => {
        if (!drag.current?.moved) drag.current = null;
      }}
      className={`df-switch ${styles.switch} ${className}`}
    >
      <span aria-hidden="true" className={styles.knob}>
        <span className={styles.moon}>
          <svg viewBox="0 0 44 44">
            <path d="M27 3.500C15.500 1.500 3.500 10 3.200 22.300 3 33.500 12.500 42 23.500 40.800c6.500-.7 12-4.600 14.800-9.800-9 3.500-19-1.500-20.500-10.500C16.500 13 20.500 6.500 27 3.500Z" />
          </svg>
          <Fruit kind="yami" />
        </span>
        <span className={styles.sun}>
          <svg viewBox="0 0 44 44">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
              <path key={turn} transform={`rotate(${turn} 22 22)`} d="M18 8.500 22 2l4 6.500Z" />
            ))}
            <circle cx="22" cy="22" r="15" />
          </svg>
          <Fruit kind="gomu" />
        </span>
      </span>
    </button>
  );
});
