"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Compass,
  Eye,
  Flame,
  Shield,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { MOCKUP_GEARS, type GearLevel, type HakiKind } from "./portfolioData";
import { scrollToSection } from "./sakugaHelpers";

const SCROLL_OP_CALLOUTS = [
  "GOMU GOMU NO!",
  "SANTORYU!!",
  "SHI SHI SHI!",
  "SUUUUPER!!",
  "COUP DE BURST!",
];

/**
 * Global GPU-composited Gear 5 Scroll Stage + Unified Middle-Right Voyage Map Dock
 * (includes docked Gear Shifter Base/G2–G5 + Exclusive Haki Radio Switcher so
 * visitors can switch Gears or Haki from ANYWHERE on the site!).
 */
export function Gear5ScrollStage({
  children,
  gearMode = 0,
  onSelectGear,
  activeHaki = null,
  onSelectHaki,
  drumSound = false,
  onToggleDrumSound,
  chapters = [],
}: {
  children: React.ReactNode;
  gearMode?: GearLevel;
  onSelectGear?: (next: GearLevel, el: Element | null) => void;
  activeHaki?: HakiKind | null;
  onSelectHaki?: (next: HakiKind | null, el: Element | null) => void;
  drumSound?: boolean;
  onToggleDrumSound?: () => void;
  variant?: "clouds" | "manga" | "spine";
  chapters?: Array<{ id: string; label: string; short?: string; gearTag?: string }>;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [fastScroll, setFastScroll] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const [bounceHint, setBounceHint] = useState<string | null>(null);
  const [mobileDockOpen, setMobileDockOpen] = useState(false);

  const isGear5 = gearMode === 5;
  const isGear2 = gearMode === 2;
  const activeGearSpec =
    MOCKUP_GEARS.find((g) => g.level === gearMode) ?? MOCKUP_GEARS[0];

  useEffect(() => {
    if (!mobileDockOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileDockOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileDockOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let lastY = window.scrollY;
    let velocity = 0;
    let springSkew = 0;
    let springVel = 0;
    let rafId = 0;
    let hintTimer: number | undefined;

    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      velocity = Math.max(-55, Math.min(55, dy));

      const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollPct(Math.max(0, Math.min(100, (y / docH) * 100)));

      // Base mode (0) stays completely plain: no speedlines, no floating SFX pops!
      if (!reduced && gearMode !== 0 && Math.abs(dy) > (gearMode === 2 ? 4 : 24)) {
        setFastScroll(true);
      }

      if (chapters.length > 0) {
        const probe = y + window.innerHeight * 0.35;
        let current = 0;
        chapters.forEach((ch, idx) => {
          const el = document.getElementById(ch.id);
          if (el && el.offsetTop <= probe) {
            current = idx;
          }
        });
        setActiveChapter((prev) => {
          if (prev !== current && !reduced && gearMode !== 0 && y > 120) {
            setBounceHint(SCROLL_OP_CALLOUTS[current % SCROLL_OP_CALLOUTS.length]);
            window.clearTimeout(hintTimer);
            hintTimer = window.setTimeout(() => setBounceHint(null), 600);
          }
          return current;
        });
      }
    };

    const tick = () => {
      if (!reduced && rootRef.current) {
        // Base (0): subtle, gentle scroll bounce (no speedlines or SFX pops);
        // Gear 4 Boundman: heavy coiled spring rebound; Gear 2: snappy; Gear 5: playful rubber
        const mult =
          gearMode === 0
            ? 0.042
            : gearMode === 4
            ? 0.24
            : gearMode === 5
            ? 0.14
            : gearMode === 2
            ? 0.12
            : 0.08;
        const stiffness =
          gearMode === 0 ? 0.15 : gearMode === 2 ? 0.34 : gearMode === 4 ? 0.13 : 0.16;
        const damping =
          gearMode === 0 ? 0.68 : gearMode === 4 ? 0.84 : gearMode === 2 ? 0.58 : 0.72;

        const target = velocity * mult;
        const force = (target - springSkew) * stiffness;
        springVel = (springVel + force) * damping;
        springSkew += springVel;
        velocity *= 0.82;

        if (gearMode === 0 || Math.abs(velocity) < (gearMode === 2 ? 1.5 : 3)) {
          setFastScroll(false);
        }

        const maxClamp = gearMode === 0 ? 1.6 : gearMode === 4 ? 7.5 : 5;
        const clampedSkew = Math.max(-maxClamp, Math.min(maxClamp, springSkew));
        const stretchFactor = gearMode === 0 ? 0.006 : gearMode === 4 ? 0.017 : 0.011;
        const maxStretch = gearMode === 0 ? 0.018 : gearMode === 4 ? 0.11 : 0.06;
        const stretchY = 1 + Math.min(maxStretch, Math.abs(clampedSkew) * stretchFactor);
        const squashX = 1 / Math.sqrt(stretchY);

        rootRef.current.style.setProperty("--g5-skew", `${clampedSkew.toFixed(3)}deg`);
        rootRef.current.style.setProperty("--g5-sy", `${stretchY.toFixed(4)}`);
        rootRef.current.style.setProperty("--g5-sx", `${squashX.toFixed(4)}`);
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(rafId);
      window.clearTimeout(hintTimer);
    };
  }, [chapters, gearMode]);

  return (
    <div
      ref={rootRef}
      data-drums={isGear5 ? "on" : "off"}
      data-gear={gearMode}
      data-haki={activeHaki ?? "none"}
      className="g5-scroll-stage relative min-h-screen"
    >
      {/* Top Elastic Rubber Scroll Progress Ribbon */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1.5 bg-surface-alt/70"
      >
        <div
          className={`h-full origin-left transition-transform ${
            isGear2
              ? "bg-gradient-to-r from-[#E11D48] via-[#FDA4AF] to-[#E11D48] duration-75"
              : "bg-gradient-to-r from-accent via-punch to-accent duration-100"
          }`}
          style={{ width: `${scrollPct}%` }}
        />
      </div>

      {/* Fast-Scroll Anime Speed-Lines along viewport edges (Crimson-hot in Gear 2!) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-30 transition-opacity duration-200 ${
          fastScroll ? "opacity-100" : "opacity-0"
        }`}
      >
        <div className="g5-edge-speedlines-left absolute inset-y-0 left-0 w-10 sm:w-16" />
        <div className="g5-edge-speedlines-right absolute inset-y-0 right-0 w-10 sm:w-16" />
      </div>

      {/* Gear 2 Ambient Rising Pink-Crimson Steam Puffs along bottom viewport edges */}
      {isGear2 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-between px-4 pb-6"
        >
          <div className="flex gap-3">
            <span className="g2-steam-wisp h-8 w-8 rounded-full border-2 border-[#E11D48]/50 bg-[#FFE4E6]/80" />
            <span
              className="g2-steam-wisp h-6 w-6 rounded-full border-2 border-[#E11D48]/45 bg-[#FECDD3]/75"
              style={{ animationDelay: "0.55s" }}
            />
          </div>
          <div className="flex gap-3">
            <span
              className="g2-steam-wisp h-6 w-6 rounded-full border-2 border-[#E11D48]/45 bg-[#FECDD3]/75"
              style={{ animationDelay: "0.3s" }}
            />
            <span
              className="g2-steam-wisp h-8 w-8 rounded-full border-2 border-[#E11D48]/50 bg-[#FFE4E6]/80"
              style={{ animationDelay: "0.9s" }}
            />
          </div>
        </div>
      )}

      {/* Floating Authentic One Piece Chapter-Landing Callout on Scroll! */}
      {bounceHint && (
        <div
          aria-hidden="true"
          className="animate-g5-boing op-sfx-stamp pointer-events-none fixed top-24 right-6 z-40 rounded-2xl border-[2.5px] border-border-ink bg-surface/95 px-3.5 py-1 text-base shadow-[4px_4px_0_var(--color-shadow-cel)] -rotate-6 sm:right-10 sm:text-xl"
        >
          {bounceHint}
        </div>
      )}

      {/* Side Voyage Map + Docked Gear Shifter + Exclusive Haki Radio Rail (Desktop) */}
      {chapters.length > 0 && (
        <aside
          aria-label="Voyage map, Gear shifter, and Haki radio dock"
          className="fixed top-1/2 right-3.5 z-40 hidden -translate-y-1/2 xl:block"
        >
          <div className="relative w-[196px] rounded-2xl border-[2.5px] border-border-ink bg-surface/95 p-2.5 shadow-[5px_6px_0_var(--color-shadow-cel)] backdrop-blur-sm">
            {/* Header strip */}
            <div className="mb-1.5 flex items-center justify-between border-b border-border-subtle px-1.5 pb-1.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-muted">
              <span className="inline-flex items-center gap-1">
                VOYAGE MAP
                {isGear2 && (
                  <span className="rounded bg-[#E11D48] px-1 py-0.5 text-[8px] text-white">
                    5× JET
                  </span>
                )}
              </span>
              <span className="text-accent tabular-nums">{Math.round(scrollPct)}%</span>
            </div>

            {/* Perfectly vertical spine track passing straight through every dot center */}
            <div className="relative flex flex-col gap-1">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-3.5 right-[18px] bottom-3.5 w-[2px] rounded-full bg-border-subtle"
              >
                <div
                  className="w-full rounded-full bg-accent transition-all duration-150"
                  style={{ height: `${scrollPct}%` }}
                />
              </div>

              {chapters.map((ch, idx) => {
                const isCurrent = activeChapter === idx;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => scrollToSection(ch.id, gearMode)}
                    className={`group relative z-10 grid w-full grid-cols-[1fr_20px] items-center gap-1.5 rounded-xl px-2 py-1.5 text-left font-mono text-[10px] font-extrabold transition-colors ${
                      isCurrent
                        ? "bg-accent text-on-accent shadow-[2px_2px_0_var(--color-stroke-ink)]"
                        : "text-muted hover:bg-surface-alt hover:text-ink"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-1 truncate">
                      <span className="truncate">{ch.short ?? ch.label}</span>
                      {ch.gearTag && (
                        <span
                          className={`shrink-0 rounded px-1 py-0.5 text-[8px] leading-none ${
                            isCurrent
                              ? "bg-on-accent/20 text-on-accent"
                              : "bg-surface-alt text-punch"
                          }`}
                        >
                          {ch.gearTag}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center justify-center">
                      <span
                        className={`h-2.5 w-2.5 rounded-full border-2 transition-transform ${
                          isCurrent
                            ? "scale-125 border-on-accent bg-punch"
                            : "border-border-ink bg-surface group-hover:border-accent"
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Docked Global Gear Shifter right below Voyage Map! */}
            {onSelectGear && (
              <div className="mt-2.5 border-t border-border-subtle pt-2">
                <div className="mb-1.5 flex items-center justify-between px-1 font-mono text-[9px] font-extrabold uppercase tracking-wider text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="h-3 w-3 text-punch" />
                    GEARS
                  </span>
                  {isGear5 && onToggleDrumSound && (
                    <sakuga-tooltip
                      wrap="true"
                      placement="top"
                      text={drumSound ? "Mute Drums" : "Play Drums"}
                      className="inline-flex"
                    >
                      <button
                        type="button"
                        onClick={onToggleDrumSound}
                        aria-label={drumSound ? "Mute Gear 5 drums audio" : "Play Gear 5 drums audio"}
                        className="inline-flex items-center gap-0.5 rounded bg-surface-alt px-1.5 py-0.5 text-[8px] font-extrabold text-accent hover:bg-accent hover:text-on-accent"
                      >
                        {drumSound ? <Volume2 className="h-2.5 w-2.5" /> : <VolumeX className="h-2.5 w-2.5" />}
                        {drumSound ? "SFX" : "MUTE"}
                      </button>
                    </sakuga-tooltip>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {MOCKUP_GEARS.map((g) => {
                    const active = g.level === gearMode;
                    return (
                      <sakuga-tooltip
                        key={g.level}
                        wrap="true"
                        placement="top"
                        text={g.shortTip}
                        className="block w-full"
                      >
                        <button
                          type="button"
                          onClick={(e) => onSelectGear(g.level, e.currentTarget)}
                          className={`w-full rounded-lg border px-1 py-1 text-center font-mono text-[9px] font-extrabold transition-all ${
                            active
                              ? "border-border-ink text-white shadow-[2px_2px_0_var(--color-stroke-ink)]"
                              : "border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                          }`}
                          style={active ? { backgroundColor: g.accentHex } : undefined}
                        >
                          {g.level === 0 ? "B" : g.shortCode}
                        </button>
                      </sakuga-tooltip>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Docked Exclusive Haki Radio Switcher right below Gears! */}
            {onSelectHaki && (
              <div className="mt-2.5 border-t border-border-subtle pt-2">
                <div className="mb-1.5 flex items-center justify-between px-1 font-mono text-[9px] font-extrabold uppercase tracking-wider text-muted">
                  <span>HAKI RADIO</span>
                  {activeHaki && (
                    <button
                      type="button"
                      onClick={(e) => onSelectHaki(null, e.currentTarget)}
                      className="text-[8px] font-extrabold text-punch hover:underline"
                    >
                      OFF
                    </button>
                  )}
                </div>
                <div
                  role="radiogroup"
                  aria-label="Global Haki mode"
                  className="grid grid-cols-3 gap-1"
                >
                  {(
                    [
                      {
                        id: "observation",
                        label: "Obs",
                        tip: "X-Ray Cursor",
                        icon: Eye,
                        activeClass: "border-[#D91B7A] bg-[#D91B7A] text-white",
                      },
                      {
                        id: "armament",
                        label: "Arm",
                        tip: "Armament Hardened Specs",
                        icon: Shield,
                        activeClass: "border-[#FBBF24] bg-[#07050C] text-[#FDE047]",
                      },
                      {
                        id: "conqueror",
                        label: "Conq",
                        tip: "Flagship Spotlight",
                        icon: Zap,
                        activeClass: "border-[#DC2626] bg-[#DC2626] text-white",
                      },
                    ] as const
                  ).map((h) => {
                    const checked = activeHaki === h.id;
                    const Icon = h.icon;
                    return (
                      <sakuga-tooltip
                        key={h.id}
                        wrap="true"
                        placement="top"
                        text={h.tip}
                        className="block w-full"
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          onClick={(e) =>
                            onSelectHaki(checked ? null : h.id, e.currentTarget)
                          }
                          className={`flex w-full flex-col items-center justify-center gap-0.5 rounded-lg border py-1.5 font-mono text-[8.5px] font-extrabold transition-colors ${
                            checked
                              ? `${h.activeClass} shadow-[2px_2px_0_var(--color-stroke-ink)]`
                              : "border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{h.label}</span>
                        </button>
                      </sakuga-tooltip>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Mobile & Tablet Floating Voyage Dock Trigger + Bottom Sheet (hidden on xl desktop) */}
      {(chapters.length > 0 || onSelectGear || onSelectHaki) && (
        <>
          <button
            type="button"
            aria-expanded={mobileDockOpen}
            aria-controls="mobile-voyage-dock"
            aria-label={
              mobileDockOpen
                ? "Close Voyage Map, Gears, and Haki dock"
                : "Open Voyage Map, Gears, and Haki dock"
            }
            onClick={() => setMobileDockOpen((prev) => !prev)}
            style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }}
            className="rubber-pill fixed right-4 z-40 inline-flex min-h-[46px] items-center gap-2 rounded-full border-[2.5px] border-border-ink bg-surface/95 px-3.5 py-2 font-mono text-[11px] font-extrabold tracking-wider text-ink uppercase shadow-[4px_5px_0_var(--color-shadow-cel)] backdrop-blur-sm xl:hidden"
          >
            {mobileDockOpen ? (
              <X className="h-4 w-4 text-punch" />
            ) : (
              <Compass className="h-4 w-4 text-accent" />
            )}
            <span>VOYAGE</span>

            {gearMode !== 0 && (
              <span
                className="rounded-md px-1.5 py-0.5 text-[10px] leading-none font-extrabold text-white"
                style={{ backgroundColor: activeGearSpec.accentHex }}
              >
                {activeGearSpec.shortCode}
              </span>
            )}

            {activeHaki && (
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-md border ${
                  activeHaki === "observation"
                    ? "border-[#D91B7A] bg-[#D91B7A] text-white"
                    : activeHaki === "armament"
                    ? "border-[#FBBF24] bg-[#07050C] text-[#FDE047]"
                    : "border-[#DC2626] bg-[#DC2626] text-white"
                }`}
              >
                {activeHaki === "observation" ? (
                  <Eye className="h-3 w-3" />
                ) : activeHaki === "armament" ? (
                  <Shield className="h-3 w-3" />
                ) : (
                  <Zap className="h-3 w-3" />
                )}
              </span>
            )}

            <span className="text-accent tabular-nums">{Math.round(scrollPct)}%</span>
          </button>

          {mobileDockOpen && (
            <>
              <div
                aria-hidden="true"
                onClick={() => setMobileDockOpen(false)}
                className="fixed inset-0 z-[70] bg-[var(--color-scrim)] backdrop-blur-[2px] xl:hidden"
              />

              <div
                id="mobile-voyage-dock"
                role="dialog"
                aria-modal="true"
                aria-label="Voyage Map, Gear Shifter, and Haki Radio"
                style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
                className="fixed inset-x-3 z-[75] mx-auto max-h-[82dvh] max-w-md overflow-y-auto rounded-2xl border-[3px] border-border-ink bg-surface p-3.5 shadow-[6px_7px_0_var(--color-shadow-cel)] xl:hidden"
              >
                {/* Sheet Header */}
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
                  <div className="flex items-center gap-2 font-mono text-xs font-extrabold tracking-wider text-ink uppercase">
                    <Compass className="h-4 w-4 text-accent" />
                    <span>VOYAGE DOCK</span>
                    {isGear2 && (
                      <span className="rounded bg-[#E11D48] px-1.5 py-0.5 text-[9px] text-white">
                        5× JET
                      </span>
                    )}
                    <span className="text-accent tabular-nums">{Math.round(scrollPct)}%</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileDockOpen(false)}
                    aria-label="Close Voyage Dock"
                    className="grid h-9 w-9 place-items-center rounded-xl border-2 border-border-ink bg-surface-alt text-ink active:scale-95"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* 1. Voyage Map Chapters */}
                {chapters.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-extrabold tracking-wider text-muted uppercase">
                      <span>VOYAGE MAP</span>
                      <span className="text-[10px] text-ink">
                        {chapters[activeChapter]?.short ?? chapters[activeChapter]?.label}
                      </span>
                    </div>
                    <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-alt">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-150"
                        style={{ width: `${scrollPct}%` }}
                      />
                    </div>
                    <nav aria-label="Mobile voyage map sections" className="grid grid-cols-2 gap-1.5">
                      {chapters.map((ch, idx) => {
                        const isCurrent = activeChapter === idx;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => {
                              setMobileDockOpen(false);
                              scrollToSection(ch.id, gearMode);
                            }}
                            className={`flex min-h-[38px] items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left font-mono text-[11px] font-extrabold transition-colors active:scale-[0.98] ${
                              isCurrent
                                ? "border-border-ink bg-accent text-on-accent shadow-[2px_2px_0_var(--color-stroke-ink)]"
                                : "border-border-subtle bg-surface-alt text-ink"
                            }`}
                          >
                            <span className="truncate">{ch.short ?? ch.label}</span>
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full border ${
                                isCurrent
                                  ? "border-on-accent bg-punch"
                                  : "border-border-ink bg-surface"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </nav>
                  </div>
                )}

                {/* 2. Global Gear Shifter */}
                {onSelectGear && (
                  <div className="mt-3 border-t border-border-subtle pt-3">
                    <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[10px] font-extrabold tracking-wider text-muted uppercase">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="h-3.5 w-3.5 text-punch" />
                        GEARS
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isGear5 && onToggleDrumSound && (
                          <button
                            type="button"
                            onClick={onToggleDrumSound}
                            aria-label={
                              drumSound
                                ? "Mute Gear 5 drums audio"
                                : "Play Gear 5 drums audio"
                            }
                            className="inline-flex min-h-[26px] items-center gap-1 rounded-lg border border-border-ink bg-surface-alt px-2 py-0.5 text-[10px] font-extrabold text-accent active:scale-95"
                          >
                            {drumSound ? (
                              <Volume2 className="h-3 w-3" />
                            ) : (
                              <VolumeX className="h-3 w-3" />
                            )}
                            {drumSound ? "SFX ON" : "MUTED"}
                          </button>
                        )}
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold text-white"
                          style={{ backgroundColor: activeGearSpec.accentHex }}
                        >
                          {activeGearSpec.code}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {MOCKUP_GEARS.map((g) => {
                        const active = g.level === gearMode;
                        return (
                          <button
                            key={g.level}
                            type="button"
                            onClick={(e) => onSelectGear(g.level, e.currentTarget)}
                            className={`flex min-h-[42px] items-center justify-center rounded-xl border-2 px-1 py-1.5 font-mono text-xs font-extrabold transition-all active:scale-95 ${
                              active
                                ? "border-border-ink text-white shadow-[2px_2px_0_var(--color-stroke-ink)]"
                                : "border-border-subtle bg-surface-alt text-ink"
                            }`}
                            style={active ? { backgroundColor: g.accentHex } : undefined}
                          >
                            {g.level === 0 ? "Base" : g.shortCode}
                          </button>
                        );
                      })}
                    </div>

                    <p className="mt-2 font-mono text-[10px] font-semibold text-muted">
                      {activeGearSpec.shortTip}
                    </p>
                  </div>
                )}

                {/* 3. Exclusive Haki Radio Switcher */}
                {onSelectHaki && (
                  <div className="mt-3 border-t border-border-subtle pt-3">
                    <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-extrabold tracking-wider text-muted uppercase">
                      <span>HAKI RADIO</span>
                      {activeHaki && (
                        <button
                          type="button"
                          onClick={(e) => onSelectHaki(null, e.currentTarget)}
                          className="rounded-md border border-punch/40 bg-surface-alt px-2 py-0.5 text-[10px] font-extrabold text-punch active:scale-95"
                        >
                          TURN OFF
                        </button>
                      )}
                    </div>
                    <div
                      role="radiogroup"
                      aria-label="Mobile global Haki mode"
                      className="grid grid-cols-3 gap-1.5"
                    >
                      {(
                        [
                          {
                            id: "observation",
                            label: "Observation",
                            sub: "X-Ray Specs",
                            icon: Eye,
                            activeClass: "border-[#D91B7A] bg-[#D91B7A] text-white",
                          },
                          {
                            id: "armament",
                            label: "Armament",
                            sub: "Hardened",
                            icon: Shield,
                            activeClass: "border-[#FBBF24] bg-[#07050C] text-[#FDE047]",
                          },
                          {
                            id: "conqueror",
                            label: "Conqueror",
                            sub: "Spotlight",
                            icon: Zap,
                            activeClass: "border-[#DC2626] bg-[#DC2626] text-white",
                          },
                        ] as const
                      ).map((h) => {
                        const checked = activeHaki === h.id;
                        const Icon = h.icon;
                        return (
                          <button
                            key={h.id}
                            type="button"
                            role="radio"
                            aria-checked={checked}
                            onClick={(e) =>
                              onSelectHaki(checked ? null : h.id, e.currentTarget)
                            }
                            className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-1.5 py-2 font-mono transition-all active:scale-95 ${
                              checked
                                ? `${h.activeClass} shadow-[2px_2px_0_var(--color-stroke-ink)]`
                                : "border-border-subtle bg-surface-alt text-ink"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span className="text-[10px] leading-tight font-extrabold">
                              {h.label}
                            </span>
                            <span
                              className={`text-[9px] leading-tight font-semibold ${
                                checked ? "opacity-90" : "text-muted"
                              }`}
                            >
                              {h.sub}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {children}
    </div>
  );
}

/**
 * Bouncy Gear 5 Scroll-Reveal Wrapper.
 */
export function RubberScrollReveal({
  children,
  className = "",
  delayMs = 0,
  direction = "up",
  elastic = true,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  direction?: "up" | "left" | "right" | "pop";
  elastic?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShown(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -36px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const dirClass =
    direction === "left"
      ? "g5-reveal-left"
      : direction === "right"
      ? "g5-reveal-right"
      : direction === "pop"
      ? "g5-reveal-pop"
      : "g5-reveal-up";

  return (
    <div className={`${elastic ? "g5-scroll-elastic" : ""} ${className}`}>
      <div
        ref={ref}
        style={{ animationDelay: `${delayMs}ms` }}
        className={shown ? `${dirClass} opacity-100` : "opacity-0 translate-y-6"}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Gear 5 Elastic Hover Headline Words!
 */
export function ElasticHeroWords({
  words,
  highlightWords = [],
  onHighlightPop,
  className = "",
  highlightClassName = "rounded-2xl border-[3px] border-border-ink bg-surface px-3 py-0.5 text-accent shadow-[6px_7px_0_var(--color-shadow-cel)]",
}: {
  words: string[];
  highlightWords?: string[];
  onHighlightPop?: (el: Element | null) => void;
  className?: string;
  highlightClassName?: string;
}) {
  const [hoveredWord, setHoveredWord] = useState<number | null>(null);
  const [bounceKeys, setBounceKeys] = useState<Record<number, number>>({});

  return (
    <h1 className={className}>
      {words.map((word, idx) => {
        const isHighlight = highlightWords.includes(word);
        const isBouncing = hoveredWord === idx;
        return (
          <span
            key={`${word}-${idx}-${bounceKeys[idx] ?? 0}`}
            onMouseEnter={(e) => {
              setHoveredWord(idx);
              setBounceKeys((prev) => ({ ...prev, [idx]: (prev[idx] ?? 0) + 1 }));
              if (isHighlight) {
                onHighlightPop?.(e.currentTarget);
              }
            }}
            onMouseLeave={() => setHoveredWord((cur) => (cur === idx ? null : cur))}
            className={`inline-block cursor-pointer select-none transition-colors ${
              isBouncing ? "animate-g5-boing text-accent" : ""
            } ${isHighlight ? highlightClassName : ""}`}
          >
            {word}
          </span>
        );
      })}
    </h1>
  );
}

/**
 * Fun Bouncy Section Jumper with authentic One Piece Callout + Gear-aware scroll speed!
 */
export function RubberBounceDivider({
  targetId,
  label,
  sfx = "GOMU GOMU NO!",
  gearMode = 0,
  onBounce,
}: {
  targetId: string;
  label: string;
  sfx?: string;
  gearMode?: GearLevel;
  onBounce?: (el: Element | null) => void;
}) {
  return (
    <div className="relative z-20 -my-5 flex justify-center">
      <button
        type="button"
        onClick={(e) => {
          onBounce?.(e.currentTarget);
          scrollToSection(targetId, gearMode);
        }}
        className="rubber-pill group inline-flex items-center gap-2.5 rounded-full border-[3px] border-border-ink bg-surface px-5 py-2 font-mono text-xs font-extrabold text-ink shadow-[5px_5px_0_var(--color-shadow-cel)] hover:bg-accent hover:text-on-accent"
      >
        <span className="op-sfx-stamp text-xs sm:text-sm">{sfx}</span>
        <span>{label}</span>
        <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-1" />
      </button>
    </div>
  );
}
