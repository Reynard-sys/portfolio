"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  DetachableStrawHat,
  ExactStrawHatLogo,
  Red56HelmetProp,
  SunnyShipWheel,
} from "./IntroAssets";
import {
  drawLuffySpriteFrame,
  getLuffyHandWorldPos,
  loadLuffySpriteSheets,
  type LoadedLuffySheets,
  type LuffyFrameId,
} from "./luffySpriteAtlas";
import {
  clamp,
  drawCelCloudPuff,
  drawCartoonStarDing,
  drawLuffyStretchArm,
  drawLuffySwingSmear,
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  lerp,
} from "./toonHelpers";
import {
  Spring1D,
  drawAccordionSquishBar,
  drawLuffySmokeSilhouette,
  drawProgressBarBat,
  drawRoadrunnerWheelOverlay,
  drawSpeedLinesOverlay,
  drawWindTunnelWipe,
} from "./toonBatAndRunHelpers";
import type { SakugaProgressElement } from "@/types/sakuga";

export interface IntroStageProps {
  progress: number;
  statusLabel: string;
  complete: boolean;
  isDark: boolean;
  reducedMotion: boolean;
  onFinish: () => void;
  onSkip: () => void;
}

interface CloudPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  maxR: number;
  age: number;
  life: number;
}

interface AfterimageSample {
  frame: LuffyFrameId;
  x: number;
  y: number;
  size: number;
  flipX: boolean;
  rotationRad: number;
  scaleX: number;
  scaleY: number;
}

const CLIMAX_TRIGGER_PROGRESS = 0.52;
const MAX_PRE_IMPACT_PROGRESS = 0.7;

/**
 * GEAR 5 GRAND SLAM LOADING INTRO
 * -------------------------------
 * True frame-by-frame cel-animated Gear 5 Luffy rendered at 60fps on high-DPI Canvases:
 * - Beat 1: Sky Dive & Trampoline Boing (BOING!!)
 * - Beat 2: Mid-Air Rubber-Arm Straw Hat Snatch -> Finger Spin -> Red "56" Helmet
 * - Beat 3: Accordion-Squish Progress Bar into Legit Baseball Bat -> Wrist Twirl -> High Leg-Kick Wind-Up
 * - Beat 4: Locked-Grip Sakuga Swing Smear -> Grand Slam Manga Impact Hitstop -> Clean Follow-Through
 * - Beat 5: Gear 5 Victory Laugh -> Looney Tunes Multi-Leg Scramble -> Spinning Figure-8 Wheel -> Mach 5 Peel-Out!
 */
export function GrandSlamIntro({
  progress,
  statusLabel,
  complete,
  isDark,
  reducedMotion,
  onFinish,
  onSkip,
}: IntroStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const solidBackdropRef = useRef<HTMLDivElement | null>(null);
  const progressElRef = useRef<SakugaProgressElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const actorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const emblemGroupRef = useRef<HTMLDivElement | null>(null);
  const wheelWrapRef = useRef<HTMLDivElement | null>(null);
  const barWrapRef = useRef<HTMLDivElement | null>(null);
  const flyingHatRef = useRef<HTMLDivElement | null>(null);
  const morphHelmetRef = useRef<HTMLDivElement | null>(null);
  const sfxRef = useRef<HTMLDivElement | null>(null);
  const sheetsRef = useRef<LoadedLuffySheets>({});

  const [sheetsReady, setSheetsReady] = useState(false);
  const [climaxStarted, setClimaxStarted] = useState(false);
  const [barStopped, setBarStopped] = useState(false);
  const [barLifted, setBarLifted] = useState(false);
  const [hatRemoved, setHatRemoved] = useState(false);
  const [impactFlash, setImpactFlash] = useState(false);
  const [sfxLabel, setSfxLabel] = useState("");
  const wheelAngleRef = useRef(0);
  const stoppedProgressRef = useRef<number | null>(null);
  const finishedRef = useRef(false);

  const visualProgress = reducedMotion
    ? progress
    : stoppedProgressRef.current !== null
      ? stoppedProgressRef.current
      : Math.min(progress, MAX_PRE_IMPACT_PROGRESS);
  const visualProgressRef = useRef(visualProgress);
  visualProgressRef.current = visualProgress;
  const reachedClimaxThreshold = progress >= CLIMAX_TRIGGER_PROGRESS;

  // Eagerly decode all Luffy sprite sheets on mount so climax starts with 0ms frame hitch
  useEffect(() => {
    let alive = true;
    loadLuffySpriteSheets().then((loaded) => {
      if (alive) {
        sheetsRef.current = loaded;
        setSheetsReady(true);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (stoppedProgressRef.current !== null) return;
    const syncProgress = () => {
      if (stoppedProgressRef.current !== null) return;
      const el = progressElRef.current;
      if (el && typeof el.set === "function") {
        el.set(visualProgress);
      }
    };
    syncProgress();
    if (typeof customElements !== "undefined" && !customElements.get("sakuga-progress")) {
      let alive = true;
      customElements.whenDefined("sakuga-progress").then(() => {
        if (alive) syncProgress();
      });
      return () => {
        alive = false;
      };
    }
  }, [visualProgress]);

  useEffect(() => {
    if (barStopped || reducedMotion) return;
    let raf = 0;
    let last = performance.now();
    const spin = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const degPerSec = 52 + Math.pow(visualProgressRef.current, 1.3) * 230;
      wheelAngleRef.current = (wheelAngleRef.current + degPerSec * dt) % 360;
      if (wheelWrapRef.current) {
        wheelWrapRef.current.style.transform = `rotate(${wheelAngleRef.current.toFixed(1)}deg)`;
      }
      raf = requestAnimationFrame(spin);
    };
    raf = requestAnimationFrame(spin);
    return () => cancelAnimationFrame(raf);
  }, [barStopped, reducedMotion]);

  useEffect(() => {
    if (climaxStarted) return;

    if (reducedMotion) {
      if (!complete) return;
      const el = progressElRef.current;
      if (el && typeof el.set === "function") {
        el.set(1, true);
      }
      const id = window.setTimeout(() => {
        if (!finishedRef.current) {
          finishedRef.current = true;
          onFinish();
        }
      }, 280);
      return () => window.clearTimeout(id);
    }

    if (!reachedClimaxThreshold || !sheetsReady) return;
    setClimaxStarted(true);
  }, [complete, climaxStarted, reachedClimaxThreshold, reducedMotion, sheetsReady, onFinish]);

  // Paint solid Dawn/Eclipse backdrop on bgCanvas before climax
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas || climaxStarted) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const paint = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = isDark ? "#08050E" : "#FCFBF8";
      ctx.fillRect(0, 0, w, h);
    };
    paint();
    window.addEventListener("resize", paint);
    return () => window.removeEventListener("resize", paint);
  }, [climaxStarted, isDark]);

  useEffect(() => {
    if (!climaxStarted) return;

    loadLuffySpriteSheets().then((loaded) => {
      sheetsRef.current = loaded;
    });

    const fx = window.SakugaFX;
    const barEl = progressElRef.current;

    const innerBar = barEl?.shadowRoot?.querySelector(".bar");
    const measuredBarRect =
      innerBar?.getBoundingClientRect() ?? barWrapRef.current?.getBoundingClientRect();
    const exactBarY = measuredBarRect
      ? measuredBarRect.top + measuredBarRect.height * 0.5
      : window.innerHeight * 0.65;
    const exactBarW = measuredBarRect
      ? measuredBarRect.width
      : Math.min(window.innerWidth * 0.86, 360);
    const exactBarH = measuredBarRect ? measuredBarRect.height : 40;

    const emblemRect = emblemGroupRef.current?.getBoundingClientRect();
    const logoCenterX = emblemRect
      ? emblemRect.left + emblemRect.width * 0.5
      : window.innerWidth * 0.5;
    const logoTopY = emblemRect
      ? emblemRect.top + emblemRect.height * 0.25
      : window.innerHeight * 0.34;

    const bgCanvas = bgCanvasRef.current;
    const bgCtx = bgCanvas?.getContext("2d");
    const fxCanvas = fxCanvasRef.current;
    const fxCtx = fxCanvas?.getContext("2d");
    const actorCanvas = actorCanvasRef.current;
    const actorCtx = actorCanvas?.getContext("2d");

    const BEAT1_END = 0.165;
    const BEAT2_END = 0.355;
    const BEAT3_END = 0.565;
    const BEAT4_END = 0.685;
    const duration = 5350;

    const start = performance.now();
    let prevNow = start;

    let firedBoing = false;
    let firedLaunch = false;
    let firedSnatch = false;
    let firedSpinSparkle = false;
    let firedHelmet = false;
    let firedBeat3Start = false;
    let firedBatShrinkPop = false;
    let firedTwirlSparkle = false;
    let firedSwingSmear = false;
    let firedGrandSlam = false;
    let firedImpactOff = false;
    let firedLaugh = false;
    let firedDing = false;
    let firedScramble = false;
    let firedWheelRev = false;
    let firedPeelOut = false;
    let rafId = 0;

    const batRecoilSpring = new Spring1D(0, 520, 11);
    const wheelBobSpring = new Spring1D(1, 340, 10);

    const puffs: CloudPuff[] = [];
    const afterimages: AfterimageSample[] = [];
    let lastPuffTime = 0;
    let smokeSilhouetteOrigin: { x: number; y: number; startElapsed: number } | null = null;
    let tossedBat: { x: number; y: number; vx: number; vy: number; ang: number; vang: number } | null = null;

    const spawnPuff = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      maxR: number,
      life = 0.45
    ) => {
      puffs.push({ x, y, vx, vy, maxR, age: 0, life });
    };

    const isMobileLike =
      window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
    const maxDpr = isMobileLike ? 1.5 : 2;
    let bgPaintedSolid = false;

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      for (const [c, context] of [
        [bgCanvas, bgCtx],
        [fxCanvas, fxCtx],
        [actorCanvas, actorCtx],
      ] as const) {
        if (c && context) {
          c.width = Math.max(1, Math.round(w * dpr));
          c.height = Math.max(1, Math.round(h * dpr));
          context.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
      bgPaintedSolid = false;
      return { w, h };
    };

    let { w, h } = resize();

    const paintSolidBackdrop = () => {
      if (!bgCtx || bgPaintedSolid) return;
      bgPaintedSolid = true;
      bgCtx.fillStyle = isDark ? "#08050E" : "#FCFBF8";
      bgCtx.fillRect(0, 0, w, h);
    };

    // Paint an opaque frame onto bgCanvas synchronously BEFORE hiding the SSR solid backdrop,
    // guaranteeing zero 1-frame transparent flash when transitioning into the climax wipe.
    paintSolidBackdrop();
    if (solidBackdropRef.current) {
      solidBackdropRef.current.style.display = "none";
    }

    const onResize = () => {
      ({ w, h } = resize());
    };
    window.addEventListener("resize", onResize, { passive: true });

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      const elapsed = now - start;
      const t = clamp(elapsed / duration);

      if (fxCtx) fxCtx.clearRect(0, 0, w, h);
      if (actorCtx) actorCtx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.42;
      const luffySize = w < 500 ? 196 : Math.min(Math.max(w * 0.25, 224), 312);
      const batLegitLen = clamp(luffySize * 0.65, 148, 198);
      const batBarrelH = clamp(luffySize * 0.095, 22, 28);
      const batterX = cx + Math.min(w * 0.235, 224);
      const batterY = cy + 36;
      const frozenProg = stoppedProgressRef.current ?? 0.64;

      // Per-frame Luffy sprite render state
      let curFrame: LuffyFrameId = "drop_kick";
      let lx = cx + 80;
      let ly = -160;
      let lFlipX = false;
      let lRotRad = 0;
      let lScaleX = 1;
      let lScaleY = 1;
      let lAlpha = 1;
      let lTint: string | null = null;
      let recordAfterimage = false;
      let shakeAmp = 0;

      // Held Progress-Bar Bat render spec (welded 1:1 to Luffy's clasped fists on actorCanvas)
      let heldBat: {
        gripX: number;
        gripY: number;
        angleRad: number;
        length: number;
        rubberBend?: number;
        drawFingerWrap?: boolean;
      } | null = null;

      // Outer-perimeter 60fps spinning golden wheel streaks for the Roadrunner rev
      let wheelOverlay: {
        x: number;
        y: number;
        rx: number;
        ry: number;
        intensity: number;
      } | null = null;

      // ──────────────────────────────────────────────────────────────────
      // BEAT 1 (0.00 - 0.165): SKY DIVE & TRAMPOLINE BOING! (Helmetless!)
      // ──────────────────────────────────────────────────────────────────
      if (t < BEAT1_END) {
        const k = clamp(t / BEAT1_END);
        paintSolidBackdrop();

        if (k < 0.44) {
          const dropK = easeInCubic(k / 0.44);
          lx = lerp(cx + 125, cx + 24, dropK);
          ly = lerp(-luffySize * 0.48, exactBarY - luffySize * 0.34, dropK);
          curFrame = k < 0.2 ? "drop_kick" : "drop_plunge";
          lRotRad = k < 0.2 ? lerp(-0.22, 0.05, k / 0.2) : 0;
          lScaleX = k < 0.2 ? 1.0 : lerp(0.95, 0.88, (k - 0.2) / 0.24);
          lScaleY = 1 / lScaleX;

          if (elapsed - lastPuffTime > 55) {
            lastPuffTime = elapsed;
            spawnPuff(lx + (Math.random() - 0.5) * 26, ly - luffySize * 0.2, 0, -45, 16, 0.36);
          }
        } else if (k < 0.61) {
          // HITSTOP #1: TRAMPOLINE SQUASH IMPACT!!
          const sqK = (k - 0.44) / 0.17;
          if (!firedBoing) {
            firedBoing = true;
            const liveBarV = Number(
              barEl?.shadowRoot?.querySelector<HTMLElement>(".prog")?.style.getPropertyValue("--v")
            );
            const frozenProgress =
              Number.isFinite(liveBarV) && liveBarV > 0 ? clamp(liveBarV, 0.55, 0.7) : 0.64;
            stoppedProgressRef.current = frozenProgress;
            barEl?.set?.(frozenProgress, true);
            setBarStopped(true);
            setSfxLabel("BOING!!");
            fx?.ring?.(cx + 24, exactBarY, { rx: 105, ry: 30, life: 0.48, w: 6 });
            fx?.puff?.(cx - 56, exactBarY, { size: 16, n: 5, vx: -62, vy: -28, life: 0.65 });
            fx?.puff?.(cx + 104, exactBarY, { size: 16, n: 5, vx: 62, vy: -28, life: 0.65 });
            spawnPuff(cx - 40, exactBarY + 6, -90, -35, 22, 0.42);
            spawnPuff(cx + 88, exactBarY + 6, 90, -35, 22, 0.42);
          }
          const dip = Math.sin(sqK * Math.PI) * 38;
          if (barWrapRef.current) {
            barWrapRef.current.style.transform = `translate3d(0, ${dip.toFixed(1)}px, 0) scale(${(1 + dip * 0.0038).toFixed(3)}, ${(1 - dip * 0.0055).toFixed(3)})`;
          }
          curFrame = "boing_squash";
          lx = cx + 24;
          ly = exactBarY - luffySize * 0.24 + dip * 0.9;
          lScaleX = 1 + Math.sin(sqK * Math.PI) * 0.16;
          lScaleY = 1 / lScaleX;
          shakeAmp = (1 - sqK) * 6;
        } else {
          // ELASTIC LAUNCH -> MID-AIR SOMERSAULT TUCK -> UNCOIL TOWARD BATTER BOX!
          const airK = (k - 0.61) / 0.39;
          if (!firedLaunch) {
            firedLaunch = true;
            spawnPuff(cx + 24, exactBarY - 12, 0, -25, 26, 0.4);
          }

          const barVib = Math.sin(airK * Math.PI * 3) * Math.exp(-airK * 3.8) * -18;
          if (barWrapRef.current) {
            barWrapRef.current.style.transform = `translate3d(0, ${barVib.toFixed(1)}px, 0) scale(${(1 + Math.abs(barVib) * 0.003).toFixed(3)}, ${(1 - Math.abs(barVib) * 0.004).toFixed(3)})`;
          }

          lx = lerp(cx + 24, batterX, easeOutCubic(airK));
          const apexLift = Math.sin(airK * Math.PI * 0.85) * 185;
          ly = lerp(exactBarY - luffySize * 0.3, batterY - 110, airK) - apexLift * 0.65;

          if (airK < 0.42) {
            curFrame = "boing_launch";
            lScaleX = 0.92;
            lScaleY = 1.09;
            lRotRad = lerp(0, 0.16, airK / 0.42);
            recordAfterimage = true;
          } else if (airK < 0.84) {
            const tuckK = (airK - 0.42) / 0.42;
            curFrame = "air_tuck";
            lRotRad = tuckK * Math.PI * 2;
            recordAfterimage = true;
          } else {
            curFrame = "air_dash";
            lFlipX = true;
            lRotRad = -0.1;
          }
        }
      }
      // ──────────────────────────────────────────────────────────────────
      // BEAT 2 (0.165 - 0.355): MID-AIR HAT SNATCH -> FINGER SPIN -> 56 HELMET!
      // ──────────────────────────────────────────────────────────────────
      else if (t < BEAT2_END) {
        const k = clamp((t - BEAT1_END) / (BEAT2_END - BEAT1_END));
        paintSolidBackdrop();
        if (barWrapRef.current) barWrapRef.current.style.transform = "";

        if (k < 0.56) {
          const reachPhase = k < 0.28;
          const retractPhase = k >= 0.28 && k < 0.47;
          const armK = easeOutCubic(clamp(k / 0.28));
          const retK = easeOutCubic(clamp((k - 0.28) / 0.19));

          lx =
            batterX +
            (reachPhase ? lerp(0, -18, armK) : lerp(-18, 12, clamp((k - 0.28) / 0.28)));
          ly = lerp(batterY - 110, batterY - 72, k / 0.56);
          lFlipX = true;

          if (reachPhase || retractPhase) {
            curFrame = "arm_reach";
            lRotRad = retractPhase ? lerp(0, 0.13, retK) : 0;

            const rawDx = -luffySize * 0.223;
            const rawDy = -luffySize * 0.123;
            const cosR = Math.cos(lRotRad);
            const sinR = Math.sin(lRotRad);
            const cuffX = lx + rawDx * cosR - rawDy * sinR;
            const cuffY = ly + rawDx * sinR + rawDy * cosR;

            const tipX = reachPhase
              ? lerp(cuffX - 10, logoCenterX + 8, armK)
              : lerp(logoCenterX + 8, cuffX - 10, retK);
            const tipY = reachPhase
              ? lerp(cuffY, logoTopY, armK)
              : lerp(logoTopY, cuffY - 12, retK);

            if (fxCtx) {
              drawLuffyStretchArm(
                fxCtx,
                cuffX,
                cuffY,
                tipX,
                tipY,
                -24 * Math.sin(k * Math.PI * 2.5) * (retractPhase ? 1 - retK : 1),
                Math.max(9.5, luffySize * 0.042)
              );
            }
          } else {
            curFrame = "arm_yoink";
            lRotRad = 0;
          }

          if (!firedSnatch && k >= 0.26) {
            firedSnatch = true;
            setHatRemoved(true);
            setSfxLabel("YOINK!!");
            fx?.kira?.(logoCenterX + 26, logoTopY - 4, { r: 24, life: 0.72 });
            fx?.ticks?.(logoCenterX, logoTopY - 16, {
              dir: -Math.PI / 2,
              n: 5,
              r: 12,
              len: 26,
              life: 0.45,
            });
          }

          if (k >= 0.26 && flyingHatRef.current) {
            const ht = clamp((k - 0.26) / 0.3);
            const hx = lerp(logoCenterX, lx + luffySize * 0.12, ht);
            const hy =
              lerp(logoTopY, ly - luffySize * 0.34, ht) - Math.sin(ht * Math.PI) * 58;
            flyingHatRef.current.style.opacity = "1";
            flyingHatRef.current.style.transform = `translate3d(${hx.toFixed(1)}px, ${hy.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${(ht * 720).toFixed(0)}deg) scale(${lerp(1, 0.62, ht).toFixed(3)})`;
          }
        } else if (k < 0.76) {
          const spinK = (k - 0.56) / 0.2;
          if (flyingHatRef.current) flyingHatRef.current.style.opacity = "0";
          if (!firedSpinSparkle) {
            firedSpinSparkle = true;
            fx?.kira?.(batterX + luffySize * 0.12, batterY - luffySize * 0.38, {
              r: 22,
              life: 0.55,
            });
          }
          curFrame = "hat_spin";
          lx = batterX;
          ly = lerp(batterY - 72, batterY - 14, easeInCubic(spinK));
          lRotRad = Math.sin(spinK * Math.PI * 2) * 0.06;
        } else {
          const helmK = (k - 0.76) / 0.24;
          if (flyingHatRef.current) flyingHatRef.current.style.opacity = "0";
          if (!firedHelmet) {
            firedHelmet = true;
            setSfxLabel("56 · BATTER UP!!");
            fx?.burst?.(batterX, batterY - luffySize * 0.45, { r: 46, spikes: 12, life: 0.3 });
            fx?.puff?.(batterX - 38, batterY - luffySize * 0.36, {
              size: 13,
              n: 3,
              vx: -54,
              vy: -34,
              life: 0.5,
            });
            fx?.puff?.(batterX + 38, batterY - luffySize * 0.36, {
              size: 13,
              n: 3,
              vx: 54,
              vy: -34,
              life: 0.5,
            });
            spawnPuff(batterX - 34, batterY - luffySize * 0.32, -68, -32, 18, 0.38);
            spawnPuff(batterX + 34, batterY - luffySize * 0.32, 68, -32, 18, 0.38);
          }

          if (morphHelmetRef.current) {
            const vis = helmK < 0.26 ? 1 - helmK / 0.26 : 0;
            morphHelmetRef.current.style.opacity = String(vis);
            morphHelmetRef.current.style.transform = `translate3d(${batterX}px, ${batterY - luffySize * 0.3}px, 0) translate(-50%, -50%) scale(${(1.24 - helmK * 0.6).toFixed(3)})`;
          }

          lx = batterX;
          const landBounce = easeOutBack(clamp(helmK * 2.2));
          lScaleY = lerp(0.84, 1.02, landBounce);
          lScaleX = 1 / lScaleY;
          ly = batterY + (1 - lScaleY) * 28;

          if (helmK < 0.42) curFrame = "helmet_slam";
          else if (helmK < 0.78) curFrame = "helmet_tip";
          else curFrame = "batter_grin";
        }
      }
      // ──────────────────────────────────────────────────────────────────
      // BEAT 3 (0.355 - 0.565): ACCORDION-SQUISH PROGRESS BAR INTO LEGIT BAT!
      // ──────────────────────────────────────────────────────────────────
      else if (t < BEAT3_END) {
        const k = clamp((t - BEAT2_END) / (BEAT3_END - BEAT2_END));
        paintSolidBackdrop();
        if (morphHelmetRef.current) morphHelmetRef.current.style.opacity = "0";

        if (!firedBeat3Start) {
          firedBeat3Start = true;
          barEl?.setDetached?.(true);
          setBarLifted(true);
        }
        if (barWrapRef.current) {
          barWrapRef.current.style.opacity = "0";
        }

        if (k < 0.36) {
          // Hop right behind the bar and CLAP both palms inward to accordion-squish it into bat length!
          const sqK = clamp(k / 0.36);
          const approachK = easeOutCubic(clamp(sqK / 0.32));
          const pressK = easeInOutCubic(clamp((sqK - 0.25) / 0.65));

          curFrame = "bat_squish";
          lx = lerp(batterX, cx, approachK);
          ly = lerp(batterY, exactBarY - luffySize * 0.01, approachK);
          const clapPulse = Math.sin(pressK * Math.PI);
          lScaleX = 1 - clapPulse * 0.14;
          lScaleY = 1 + clapPulse * 0.12;

          const curBarW = lerp(exactBarW, batLegitLen * 0.78, pressK);
          const curBarH = lerp(exactBarH, batBarrelH * 1.15, clapPulse);
          if (fxCtx) {
            drawAccordionSquishBar(
              fxCtx,
              cx,
              exactBarY,
              curBarW,
              curBarH,
              frozenProg,
              clapPulse,
              isDark
            );
          }

          if (!firedBatShrinkPop && sqK >= 0.45) {
            firedBatShrinkPop = true;
            setSfxLabel("SQUISH-POP!!");
            fx?.ticks?.(cx - curBarW * 0.5, exactBarY, {
              dir: Math.PI,
              n: 4,
              r: 10,
              len: 22,
              life: 0.32,
            });
            fx?.ticks?.(cx + curBarW * 0.5, exactBarY, {
              dir: 0,
              n: 4,
              r: 10,
              len: 22,
              life: 0.32,
            });
            spawnPuff(cx - 60, exactBarY, -85, -35, 18, 0.35);
            spawnPuff(cx + 60, exactBarY, 85, -35, 18, 0.35);
          }
        } else if (k < 0.6) {
          // Spring back to batter box while doing a crisp 360° wrist twirl of the legit Progress-Bar Bat!
          const twirlK = clamp((k - 0.36) / 0.24);
          if (!firedTwirlSparkle) {
            firedTwirlSparkle = true;
            fx?.kira?.(cx, exactBarY, { r: 26, life: 0.45 });
            spawnPuff(cx, exactBarY + 12, 0, 28, 22, 0.36);
          }
          curFrame = "bat_ready";
          lx = lerp(cx, batterX, easeOutBack(twirlK));
          ly =
            lerp(exactBarY - luffySize * 0.01, batterY, easeOutCubic(twirlK)) -
            Math.sin(twirlK * Math.PI) * 58;
          const grip = getLuffyHandWorldPos({ frame: curFrame, x: lx, y: ly, size: luffySize });
          const twirlAng = lerp(
            -Math.PI * 0.5,
            -Math.PI * 0.5 + Math.PI * 2 - 0.58,
            easeOutCubic(twirlK)
          );
          heldBat = {
            gripX: grip.x,
            gripY: grip.y,
            angleRad: twirlAng,
            length: batLegitLen,
            drawFingerWrap: true,
          };
        } else {
          // High leg-kick baseball slugger wind-up with bat strictly locked to Luffy's clasped fists!
          const kickK = clamp((k - 0.6) / 0.4);
          curFrame = kickK < 0.45 ? "windup_kick_a" : "windup_kick_b";
          const tensionJitter = kickK > 0.55 ? Math.sin(elapsed * 0.14) * 3 : 0;
          lx = batterX + tensionJitter;
          ly = batterY;
          const grip = getLuffyHandWorldPos({ frame: curFrame, x: lx, y: ly, size: luffySize });
          heldBat = {
            gripX: grip.x,
            gripY: grip.y,
            angleRad: lerp(-0.92, -1.16, kickK),
            length: batLegitLen,
            drawFingerWrap: true,
          };
          if (kickK > 0.15 && kickK < 0.22) {
            setSfxLabel("GOMU GOMU NO...");
          }
        }

        // Self-pitch: Bald Jolly Roger + Sunny Wheel arc cleanly below the top SFX stamp!
        const pitchStart = 0.36;
        if (k >= pitchStart) {
          const pk = clamp((k - pitchStart) / (1 - pitchStart));
          const pitchArc = Math.sin(pk * Math.PI) * 68;
          if (emblemGroupRef.current) {
            emblemGroupRef.current.style.transform = `translate3d(0, ${(-pitchArc).toFixed(1)}px, 0) rotate(${(pk * 360).toFixed(0)}deg) scale(${(1 - Math.sin(pk * Math.PI) * 0.08).toFixed(3)})`;
          }
          wheelAngleRef.current = (wheelAngleRef.current + 16) % 360;
          if (wheelWrapRef.current) {
            wheelWrapRef.current.style.transform = `rotate(${wheelAngleRef.current.toFixed(1)}deg)`;
          }
        }
      }
      // ──────────────────────────────────────────────────────────────────
      // BEAT 4 (0.565 - 0.685): CLEAN HELD-BAT SAKUGA SWING & GRAND SLAM!
      // ──────────────────────────────────────────────────────────────────
      else if (t < BEAT4_END) {
        const k = clamp((t - BEAT3_END) / (BEAT4_END - BEAT3_END));
        paintSolidBackdrop();

        // Position Luffy on contact so the barrel sweet spot physically smacks (cx, cy)!
        const contactLuffyX = cx + luffySize * 0.34 + batLegitLen * 0.52;
        const contactLuffyY = cy + luffySize * 0.22;

        if (k < 0.22) {
          const uK = easeInCubic(k / 0.22);
          curFrame = "bat_ready";
          lx = lerp(batterX, contactLuffyX + 26, uK);
          ly = lerp(batterY, contactLuffyY + 6, uK);
          lRotRad = lerp(0.08, -0.06, uK);
          recordAfterimage = true;
          const grip = getLuffyHandWorldPos({
            frame: curFrame,
            x: lx,
            y: ly,
            size: luffySize,
            rotationRad: lRotRad,
          });
          heldBat = {
            gripX: grip.x,
            gripY: grip.y,
            angleRad: lerp(-1.18, -2.28, uK),
            length: batLegitLen,
            rubberBend: 0.16 * uK,
            drawFingerWrap: true,
          };
        } else if (k < 0.46) {
          // SAKUGA SWING SMEAR leading right into contact!
          const smK = (k - 0.22) / 0.24;
          if (!firedSwingSmear) {
            firedSwingSmear = true;
            fx?.slash?.(cx, cy, { len: 310, ang: -0.35, life: 0.42, thick: 32, col: "#FBBF24" });
          }
          curFrame = "bat_contact";
          lFlipX = true;
          lx = lerp(contactLuffyX + 22, contactLuffyX, easeOutCubic(smK));
          ly = contactLuffyY;
          lScaleX = 1.08;
          lScaleY = 0.94;
          recordAfterimage = true;

          const grip = getLuffyHandWorldPos({
            frame: curFrame,
            x: lx,
            y: ly,
            size: luffySize,
            flipX: lFlipX,
            scaleX: lScaleX,
            scaleY: lScaleY,
          });
          heldBat = {
            gripX: grip.x,
            gripY: grip.y,
            angleRad: lerp(-2.45, Math.PI, easeOutCubic(smK)),
            length: batLegitLen * 1.06,
            rubberBend: lerp(0.22, 0, smK),
            drawFingerWrap: true,
          };

          if (fxCtx) {
            drawLuffySwingSmear(fxCtx, cx + 48, cy + 16, Math.min(w * 0.27, 235), smK, isDark);
          }
        } else if (k < 0.78) {
          // HITSTOP #2: GRAND SLAM MANGA IMPACT FRAME!!
          const hitK = (k - 0.46) / 0.32;
          const isMangaFlash = hitK < 0.4;

          if (!firedGrandSlam) {
            firedGrandSlam = true;
            setImpactFlash(true);
            setSfxLabel("GRAND SLAM!!");
            batRecoilSpring.snap(0);
            batRecoilSpring.impulse(14);
            fx?.burst?.(cx, cy, { r: 160, spikes: 20, life: 0.34 });
            fx?.shards?.(cx, cy, {
              n: 18,
              speed: 420,
              size: 10,
              life: 0.75,
              arc: 6.28,
              grav: 210,
            });
            fx?.donut?.(cx - 24, cy - 28, { r: 44, vx: -72, vy: -78, life: 0.85 });
            spawnPuff(cx + 24, cy + 28, 70, -40, 26, 0.45);
            spawnPuff(cx - 32, cy - 18, -85, -55, 22, 0.45);
          }
          if (!isMangaFlash && !firedImpactOff) {
            firedImpactOff = true;
            setImpactFlash(false);
          }

          curFrame = "bat_contact";
          lFlipX = true;
          lx = contactLuffyX - 6;
          ly = contactLuffyY - 2;
          lScaleX = 1.06;
          lScaleY = 0.95;
          lTint = isMangaFlash ? "#FBBF24" : null;
          shakeAmp = (1 - hitK) * 13;

          const grip = getLuffyHandWorldPos({
            frame: curFrame,
            x: lx,
            y: ly,
            size: luffySize,
            flipX: lFlipX,
            scaleX: lScaleX,
            scaleY: lScaleY,
          });
          heldBat = {
            gripX: grip.x,
            gripY: grip.y,
            angleRad: Math.PI + lerp(0.06, -0.14, hitK),
            length: batLegitLen * 1.04,
            drawFingerWrap: true,
          };

          if (fxCtx) {
            drawLuffySwingSmear(
              fxCtx,
              cx + 48,
              cy + 16,
              Math.min(w * 0.28, 245),
              0.55 + hitK * 0.45,
              isDark
            );
          }
          if (emblemGroupRef.current) {
            emblemGroupRef.current.style.transform = `scale(${lerp(1.48, 1.3, hitK).toFixed(3)}, ${lerp(0.62, 0.76, hitK).toFixed(3)})`;
          }
        } else {
          // Clean follow-through with Progress-Bar Bat still gripped & vibrating with spring recoil!
          const ftK = (k - 0.78) / 0.22;
          if (!firedImpactOff) {
            firedImpactOff = true;
            setImpactFlash(false);
          }
          const recoilOsc = batRecoilSpring.step(dt);
          curFrame = "bat_followthrough";
          lx = lerp(contactLuffyX - 6, batterX - 18, easeOutCubic(ftK));
          ly = lerp(contactLuffyY, batterY - 12, easeOutCubic(ftK));
          lRotRad = lerp(-0.1, 0.05, ftK);

          const grip = getLuffyHandWorldPos({
            frame: curFrame,
            x: lx,
            y: ly,
            size: luffySize,
            rotationRad: lRotRad,
          });
          heldBat = {
            gripX: grip.x,
            gripY: grip.y,
            angleRad: lerp(-2.45, -1.92, easeOutBack(ftK)) + recoilOsc * 0.08,
            length: batLegitLen,
            rubberBend: recoilOsc * 0.04,
            drawFingerWrap: true,
          };
        }
      }
      // ──────────────────────────────────────────────────────────────────
      // BEAT 5 (0.685 - 1.00): VICTORY LAUGH -> LOONEY TUNES ROADRUNNER OUTRO!
      // ──────────────────────────────────────────────────────────────────
      else {
        const k = clamp((t - BEAT4_END) / (1 - BEAT4_END));
        if (!firedImpactOff) {
          firedImpactOff = true;
          setImpactFlash(false);
        }

        // Bald Jolly Roger rockets to upper-left & twinkles into a 4-point *DING!* star!
        const starX = w * 0.14;
        const starY = h * 0.16;
        const launchK = easeOutCubic(clamp(k / 0.26));
        if (emblemGroupRef.current) {
          if (k < 0.26) {
            const ex = lerp(0, starX - cx, launchK);
            const ey = lerp(0, starY - cy, launchK);
            const esc = lerp(1.06, 0.04, launchK);
            emblemGroupRef.current.style.transform = `translate3d(${ex.toFixed(1)}px, ${ey.toFixed(1)}px, 0) rotate(${(launchK * 1080).toFixed(0)}deg) scale(${esc.toFixed(3)})`;
          } else {
            emblemGroupRef.current.style.opacity = "0";
          }
        }
        if (k >= 0.22 && k <= 0.52 && fxCtx) {
          if (!firedDing) {
            firedDing = true;
            fx?.kira?.(starX, starY, { r: 32, life: 0.65 });
          }
          const dk = (k - 0.22) / 0.3;
          drawCartoonStarDing(fxCtx, starX, starY, Math.sin(dk * Math.PI) * 62, dk * Math.PI * 0.7);
        }

        // Toss the mini progress-bar bat briskly up & off-screen right during the laugh!
        if (!firedLaugh) {
          firedLaugh = true;
          setSfxLabel("AHAHAHA!!");
          tossedBat = {
            x: batterX - 24,
            y: batterY - 75,
            vx: 640,
            vy: -760,
            ang: -2.0,
            vang: 15,
          };
          spawnPuff(batterX, batterY, -45, -45, 22, 0.48);
          spawnPuff(batterX + 36, batterY - 12, 55, -55, 22, 0.48);
        }

        if (tossedBat && fxCtx) {
          tossedBat.vy += 1280 * dt;
          tossedBat.x += tossedBat.vx * dt;
          tossedBat.y += tossedBat.vy * dt;
          tossedBat.ang += tossedBat.vang * dt;
          if (
            tossedBat.y < h + 160 &&
            tossedBat.y > -220 &&
            tossedBat.x < w + 240 &&
            tossedBat.x > -240
          ) {
            drawProgressBarBat(fxCtx, {
              gripX: tossedBat.x,
              gripY: tossedBat.y,
              angleRad: tossedBat.ang,
              length: batLegitLen * 0.92,
              barrelHeight: batBarrelH,
              progressFill: frozenProg,
              isDark,
              drawFingerWrap: false,
            });
          } else {
            tossedBat = null;
          }
        }

        const runGroundY = cy + 68;
        const runStartX = cx - Math.min(w * 0.04, 36);

        if (k < 0.26) {
          // Sub-beat 5A: Classic Gear 5 belly-slap victory laugh!
          paintSolidBackdrop();
          const lk = k / 0.26;
          const laughFrames: LuffyFrameId[] = [
            "laugh_hop",
            "laugh_kick_a",
            "laugh_kick_b",
            "laugh_float",
          ];
          curFrame =
            laughFrames[Math.min(laughFrames.length - 1, Math.floor(lk * laughFrames.length))];
          lx = lerp(batterX - 18, runStartX, easeInOutCubic(lk));
          ly = batterY - 26 - Math.sin(lk * Math.PI * 2) * 28;
          lRotRad = Math.sin(lk * Math.PI * 4) * 0.08;
        } else if (k < 0.5) {
          // Sub-beat 5B: Hand-braced horizontal multi-leg Looney Tunes scramble!
          paintSolidBackdrop();
          const scK = (k - 0.26) / 0.24;
          if (!firedScramble) {
            firedScramble = true;
            setSfxLabel("PATTER-PATTER!!");
            spawnPuff(runStartX - 65, runGroundY + 34, -120, -30, 24, 0.42);
          }
          curFrame = Math.floor(elapsed / 55) % 2 === 0 ? "run_scramble_a" : "run_scramble_b";
          lx = runStartX + Math.sin(elapsed * 0.07) * 5;
          ly = runGroundY - Math.abs(Math.sin(scK * Math.PI * 6)) * 10;
          lScaleX = 1.04 + Math.sin(elapsed * 0.09) * 0.04;
          lScaleY = 1 / lScaleX;
          if (elapsed - lastPuffTime > 65) {
            lastPuffTime = elapsed;
            spawnPuff(
              lx - luffySize * 0.34,
              ly + luffySize * 0.24,
              -165 - Math.random() * 80,
              -35 - Math.random() * 45,
              20,
              0.38
            );
          }
        } else if (k < 0.74) {
          // Sub-beat 5C: Upright grin + pumping fists + giant spinning figure-8 wheel-of-feet rev!
          paintSolidBackdrop();
          const revK = (k - 0.5) / 0.24;
          if (!firedWheelRev) {
            firedWheelRev = true;
            setSfxLabel("REV-REV-REV!!");
            wheelBobSpring.snap(0.84);
            wheelBobSpring.to = 1.0;
            fx?.ring?.(runStartX, runGroundY + luffySize * 0.3, {
              rx: 95,
              ry: 22,
              life: 0.42,
              w: 5,
            });
          }
          const bobS = wheelBobSpring.step(dt);
          curFrame = "run_wheel_a";
          lx = runStartX + Math.sin(elapsed * 0.14) * (4 + revK * 4);
          ly = runGroundY - 6 + Math.sin(elapsed * 0.08) * 5;
          lScaleY = bobS * (1 + Math.sin(elapsed * 0.1) * 0.045);
          lScaleX = 1 / lScaleY;
          lRotRad = lerp(0, 0.12, easeInCubic(revK));

          wheelOverlay = {
            x: lx + luffySize * 0.02,
            y: ly + luffySize * 0.22,
            rx: luffySize * 0.4,
            ry: luffySize * 0.24,
            intensity: 0.7 + revK * 0.3,
          };

          if (elapsed - lastPuffTime > 52) {
            lastPuffTime = elapsed;
            spawnPuff(
              lx - luffySize * 0.38,
              ly + luffySize * 0.3,
              -240 - Math.random() * 110,
              -45 - Math.random() * 55,
              24,
              0.42
            );
          }
        } else {
          // Sub-beat 5D: MACH 5 PEEL-OUT + LUFFY SMOKE SILHOUETTE + WIND-TUNNEL CLOUD WIPE!
          const peelK = clamp((k - 0.74) / 0.26);
          if (!firedPeelOut) {
            firedPeelOut = true;
            setSfxLabel("MEEP-ZOOOM!!");
            smokeSilhouetteOrigin = { x: runStartX, y: runGroundY - 6, startElapsed: elapsed };
            fx?.burst?.(runStartX - 30, runGroundY + 12, { r: 90, spikes: 14, life: 0.32 });
            fx?.lines?.(runStartX, runGroundY, { n: 10, ang: 0, len: 180, life: 0.38 });
          }

          const dashK = easeInCubic(clamp(peelK / 0.78));
          curFrame = peelK < 0.18 ? "run_wheel_a" : "run_peelout";
          lx = lerp(runStartX, w + luffySize * 1.15, dashK);
          ly = runGroundY - 12 - Math.sin(peelK * Math.PI) * 18;
          lScaleX = lerp(1.18, 1.38, dashK);
          lScaleY = lerp(0.88, 0.8, dashK);
          lRotRad = 0.08;
          recordAfterimage = true;

          const sweepX = Math.max(
            lerp(-40, w + 180, easeInOutCubic(clamp((peelK - 0.04) / 0.92))),
            lx - luffySize * 0.55
          );
          if (bgCtx) {
            bgPaintedSolid = false;
            drawWindTunnelWipe(bgCtx, w, h, sweepX, isDark);
          }
          if (fxCtx) {
            drawSpeedLinesOverlay(
              fxCtx,
              w,
              h,
              "horizontal",
              Math.sin(peelK * Math.PI) * 0.9,
              elapsed * 0.004,
              isDark
            );
            if (smokeSilhouetteOrigin) {
              const silAge = clamp((elapsed - smokeSilhouetteOrigin.startElapsed) / 520);
              drawLuffySmokeSilhouette(
                fxCtx,
                smokeSilhouetteOrigin.x,
                smokeSilhouetteOrigin.y,
                luffySize,
                false,
                silAge,
                isDark
              );
            }
          }
          if (elapsed - lastPuffTime > 38 && lx < w + 80) {
            lastPuffTime = elapsed;
            spawnPuff(
              lx - luffySize * 0.32,
              ly + luffySize * 0.2,
              -160,
              (Math.random() - 0.5) * 60,
              26,
              0.38
            );
          }
          if (sfxRef.current) {
            sfxRef.current.style.transform = `scale(${Math.max(0.05, 1.12 * (1 - peelK)).toFixed(3)}) rotate(-4deg)`;
          }
        }
      }

      // Apply crisp camera micro-shake on impact beats
      if (stageRef.current) {
        if (shakeAmp > 0.4) {
          const sx = (Math.random() - 0.5) * 2 * shakeAmp;
          const sy = (Math.random() - 0.5) * 2 * shakeAmp;
          stageRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        } else {
          stageRef.current.style.transform = "";
        }
      }

      // Update & draw cel-shaded Hagoromo cloud trail puffs (leaving by shrinking radius -> 0)
      if (fxCtx) {
        for (let i = puffs.length - 1; i >= 0; i--) {
          const p = puffs[i];
          p.age += dt;
          if (p.age >= p.life) {
            puffs.splice(i, 1);
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
          const frac = p.age / p.life;
          const rad =
            frac < 0.2 ? lerp(4, p.maxR, frac / 0.2) : lerp(p.maxR, 0, (frac - 0.2) / 0.8);
          drawCelCloudPuff(fxCtx, p.x, p.y, rad, isDark);
        }
      }

      // Render Luffy + Afterimages + Physically Welded Progress-Bar Bat + Wheel Overlay!
      if (actorCtx) {
        const sheets = sheetsRef.current;

        if (recordAfterimage) {
          afterimages.push({
            frame: curFrame,
            x: lx,
            y: ly,
            size: luffySize,
            flipX: lFlipX,
            rotationRad: lRotRad,
            scaleX: lScaleX,
            scaleY: lScaleY,
          });
          if (afterimages.length > 3) afterimages.shift();
        } else if (afterimages.length > 0) {
          afterimages.shift();
        }

        for (let i = 0; i < Math.min(2, afterimages.length - (recordAfterimage ? 1 : 0)); i++) {
          const g = afterimages[i];
          drawLuffySpriteFrame(actorCtx, sheets, {
            frame: g.frame,
            x: g.x,
            y: g.y,
            size: g.size,
            flipX: g.flipX,
            rotationRad: g.rotationRad,
            scaleX: g.scaleX,
            scaleY: g.scaleY,
            alpha: i === 0 ? 0.16 : 0.26,
            tintColor: isDark ? "#A855F7" : "#D91B7A",
            dropShadow: false,
          });
        }

        // Primary hand-drawn Gear 5 Luffy cel frame
        drawLuffySpriteFrame(actorCtx, sheets, {
          frame: curFrame,
          x: lx,
          y: ly,
          size: luffySize,
          flipX: lFlipX,
          rotationRad: lRotRad,
          scaleX: lScaleX,
          scaleY: lScaleY,
          alpha: lAlpha,
          tintColor: lTint,
          dropShadow: !lTint && !isMobileLike,
        });

        // Progress-Bar Bat strictly anchored at Luffy's fists with wrapped cel fingers on top!
        if (heldBat) {
          drawProgressBarBat(actorCtx, {
            gripX: heldBat.gripX,
            gripY: heldBat.gripY,
            angleRad: heldBat.angleRad,
            length: heldBat.length,
            barrelHeight: batBarrelH,
            progressFill: frozenProg,
            rubberBend: heldBat.rubberBend ?? 0,
            isDark,
            drawFingerWrap: heldBat.drawFingerWrap !== false,
            handScale: clamp(luffySize / 255, 0.78, 1.15),
          });
        }

        // 60fps outer-perimeter spinning golden wheel streaks & friction sparks
        if (wheelOverlay) {
          drawRoadrunnerWheelOverlay(
            actorCtx,
            wheelOverlay.x,
            wheelOverlay.y,
            wheelOverlay.rx,
            wheelOverlay.ry,
            elapsed * 0.0032,
            wheelOverlay.intensity,
            isDark
          );
        }
      }

      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else if (!finishedRef.current) {
        finishedRef.current = true;
        onFinish();
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [climaxStarted, isDark, onFinish]);

  return (
    <div
      className="fixed inset-0 z-[950] flex flex-col items-center justify-center overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Loading Reynard John Rabanal portfolio"
    >
      {/* SSR-opaque backdrop so the underlying portfolio NEVER flashes before JS hydration */}
      <div
        ref={solidBackdropRef}
        className="pointer-events-none fixed inset-0 z-0 bg-canvas"
        style={{ backgroundColor: "var(--color-bg-canvas, #fcfbf8)" }}
        aria-hidden="true"
      />

      {/* Wind-Tunnel Cloud Wipe Backdrop Canvas */}
      <canvas
        ref={bgCanvasRef}
        className="pointer-events-none fixed inset-0 z-[1] h-full w-full"
        aria-hidden="true"
      />

      {/* High-Contrast Manga Impact Frame Flash Overlay */}
      {impactFlash && (
        <div
          className={`pointer-events-none fixed inset-0 z-5 ${
            isDark ? "bg-[#F5F2FF] invert" : "bg-[#1B1136]"
          }`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="h-full w-full">
            {Array.from({ length: 28 }).map((_, i) => {
              const a = (i / 28) * Math.PI * 2;
              return (
                <polygon
                  key={i}
                  points={`500,500 ${500 + Math.cos(a - 0.03) * 800},${500 + Math.sin(a - 0.03) * 800} ${500 + Math.cos(a + 0.03) * 800},${500 + Math.sin(a + 0.03) * 800}`}
                  fill={i % 2 === 0 ? "#FFFFFF" : "#D91B7A"}
                />
              );
            })}
          </svg>
        </div>
      )}

      {/* Top HUD */}
      {!barStopped && (
        <div className="pointer-events-auto absolute top-4 right-4 left-4 z-20 flex items-center justify-between gap-2 sm:top-5 sm:right-5 sm:left-5 sm:gap-3">
          <span className="inline-flex min-w-0 items-center gap-2 rounded-xl border-[2.5px] border-border-ink bg-surface px-2.5 py-1.5 font-mono text-[11px] font-bold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] sm:px-3.5 sm:text-xs">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
            <span className="truncate">
              {isDark ? "REYNARD RABANAL · ECLIPSE" : "REYNARD RABANAL · SETTING SAIL"}
            </span>
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="rubber-pill shrink-0 cursor-pointer rounded-xl border-[2.5px] border-border-ink bg-surface px-3 py-1.5 font-mono text-[11px] font-bold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] hover:bg-surface-alt sm:px-3.5 sm:text-xs"
          >
            Skip Intro →
          </button>
        </div>
      )}

      {/* Center Stage (shakes dynamically on Boing & Grand Slam hits!) */}
      <div
        ref={stageRef}
        className="relative z-10 flex -translate-y-8 flex-col items-center justify-center will-change-transform"
      >
        <div
          ref={emblemGroupRef}
          className="relative grid h-[270px] w-[270px] place-items-center will-change-transform sm:h-[336px] sm:w-[336px]"
        >
          <div
            ref={wheelWrapRef}
            className="absolute inset-0 grid place-items-center will-change-transform"
          >
            <SunnyShipWheel
              className="h-[260px] w-[260px] sm:h-[326px] sm:w-[326px]"
              isDark={isDark}
            />
          </div>

          <div
            className="relative z-10"
            style={{ filter: "drop-shadow(0 6px 0 rgba(27, 17, 54, 0.22))" }}
          >
            <ExactStrawHatLogo
              className="h-[172px] w-[198px] sm:h-[212px] sm:w-[244px]"
              hatRemoved={hatRemoved}
            />
          </div>
        </div>

        <div
          ref={barWrapRef}
          className="relative z-20 -mt-4 flex min-h-[62px] w-[min(86vw,380px)] flex-col items-center will-change-transform"
          style={
            {
              "--sk-progress-width": "360px",
              "--sk-prog-fill": isDark ? "#F59E0B" : "#D91B7A",
              "--sk-prog-sheen": isDark ? "#A855F7" : "#FBBF24",
              "--sk-prog-badge-sh": isDark ? "#A855F7" : "#6D28D9",
            } as React.CSSProperties
          }
        >
          <sakuga-progress
            ref={progressElRef}
            label="Loading Grand Line portfolio assets"
            done-label="100% · BOING!"
            no-check="true"
            hide-pct={barLifted ? "true" : undefined}
          />
          <p
            className={`mt-3 font-mono text-xs font-semibold tracking-wide text-muted ${
              barStopped ? "invisible" : ""
            }`}
          >
            {statusLabel}
          </p>
        </div>
      </div>

      {/* Foreground FX Canvas (Rubber Arm, Accordion Bar, Swing Smears, Cloud Puffs, Smoke Silhouette, *DING!*) */}
      <canvas
        ref={fxCanvasRef}
        className="pointer-events-none fixed inset-0 z-25 h-full w-full"
        aria-hidden="true"
      />

      {/* Dedicated 60fps Frame-by-Frame Gear 5 Luffy + Held Bat + Roadrunner Wheel Canvas */}
      <canvas
        ref={actorCanvasRef}
        className="pointer-events-none fixed inset-0 z-30 h-full w-full"
        aria-hidden="true"
      />

      {/* Flying Straw Hat & Red 56 Helmet Morph Prop */}
      <div
        ref={flyingHatRef}
        className="pointer-events-none fixed top-0 left-0 z-35 opacity-0 will-change-transform"
      >
        <DetachableStrawHat className="h-20 w-44 sm:h-24 sm:w-52" />
      </div>
      <div
        ref={morphHelmetRef}
        className="pointer-events-none fixed top-0 left-0 z-36 opacity-0 will-change-transform"
      >
        <Red56HelmetProp className="h-24 w-28 sm:h-28 sm:w-32" />
      </div>

      {/* Manga SFX Stamp */}
      {sfxLabel && (
        <div
          ref={sfxRef}
          className="pointer-events-none fixed top-[4%] left-1/2 z-40 -translate-x-1/2 will-change-transform"
        >
          <span
            className="block whitespace-nowrap font-sfx text-[26px] tracking-wider uppercase sm:text-6xl"
            style={{
              color: "#FBBF24",
              textShadow:
                "5px 5px 0 #6D28D9, -3px -3px 0 #1B1136, 3px -3px 0 #1B1136, -3px 3px 0 #1B1136, 3px 3px 0 #1B1136",
            }}
          >
            {sfxLabel}
          </span>
        </div>
      )}
    </div>
  );
}
