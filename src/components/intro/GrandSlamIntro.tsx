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
  easeOutBack,
  easeOutCubic,
  lerp,
} from "./toonHelpers";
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
 * True frame-by-frame cel-animated Gear 5 Luffy (24 hand-drawn anime poses across
 * 4 chroma-keyed transparent WebP sprite sheets) rendered at 60fps on a high-DPI Canvas.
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

  // Eagerly decode all 4 Luffy sprite sheets on mount so climax starts with 0ms frame hitch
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

    // Ensure sheets are loaded if climax triggered immediately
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

    const duration = 3900;
    const start = performance.now();
    let prevNow = start;

    let firedBoing = false;
    let firedLaunch = false;
    let firedSnatch = false;
    let firedSpinSparkle = false;
    let firedHelmet = false;
    let firedTornado = false;
    let firedLegKick = false;
    let firedSwingSmear = false;
    let firedGrandSlam = false;
    let firedImpactOff = false;
    let firedLaugh = false;
    let firedDing = false;
    let rafId = 0;

    const puffs: CloudPuff[] = [];
    const afterimages: AfterimageSample[] = [];
    let lastPuffTime = 0;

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

    // Expanding puffy Hagoromo Cloud Shockwave iris wiping the loading screen open
    const drawCloudShockwaveBackdrop = (holeCx: number, holeCy: number, holeR: number) => {
      if (!bgCtx) return;
      const bgCol = isDark ? "#08050E" : "#FCFBF8";
      const shade = isDark ? "#4C1D95" : "#D8CCF8";
      const ink = isDark ? "#A855F7" : "#1B1136";

      if (holeR <= 1) {
        // Avoid repainting full-viewport solid backdrop 180 times during Beats 1–4!
        if (bgPaintedSolid) return;
        bgPaintedSolid = true;
        bgCtx.fillStyle = bgCol;
        bgCtx.fillRect(0, 0, w, h);
        return;
      }

      bgPaintedSolid = false;
      bgCtx.clearRect(0, 0, w, h);

      const traceCloudIris = (rBase: number, ccw: boolean) => {
        const lobes = 14;
        const segs = 112;
        const dir = ccw ? -1 : 1;
        for (let i = 0; i <= segs; i++) {
          const a = dir * (i / segs) * Math.PI * 2;
          const puff = 1 + 0.13 * Math.abs(Math.sin(a * lobes * 0.5));
          const r = rBase * puff;
          const px = holeCx + Math.cos(a) * r;
          const py = holeCy + Math.sin(a) * r;
          if (i === 0) bgCtx.moveTo(px, py);
          else bgCtx.lineTo(px, py);
        }
        bgCtx.closePath();
      };

      bgCtx.save();
      bgCtx.beginPath();
      bgCtx.rect(0, 0, w, h);
      traceCloudIris(holeR, true);
      bgCtx.fillStyle = bgCol;
      bgCtx.fill("evenodd");

      if (holeR < Math.hypot(w, h) * 0.96) {
        bgCtx.beginPath();
        traceCloudIris(holeR + 12, false);
        bgCtx.strokeStyle = shade;
        bgCtx.lineWidth = 22;
        bgCtx.stroke();

        bgCtx.beginPath();
        traceCloudIris(holeR, false);
        bgCtx.strokeStyle = ink;
        bgCtx.lineWidth = 7;
        bgCtx.stroke();
      }
      bgCtx.restore();
    };

    // Paint an opaque frame onto bgCanvas synchronously BEFORE hiding the SSR solid backdrop,
    // guaranteeing zero 1-frame transparent flash when transitioning into the climax wipe.
    drawCloudShockwaveBackdrop(w * 0.5, h * 0.42, 0);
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
      const luffySize = w < 500 ? 196 : Math.min(Math.max(w * 0.25, 224), 316);
      const batterX = cx + Math.min(w * 0.24, 232);
      const batterY = cy + 36;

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

      // ──────────────────────────────────────────────────────────────────
      // BEAT 1 (0.00 - 0.21): SKY DIVE & TRAMPOLINE BOING! (Helmetless!)
      // ──────────────────────────────────────────────────────────────────
      if (t < 0.21) {
        const k = clamp(t / 0.21);
        drawCloudShockwaveBackdrop(cx, cy, 0);

        if (k < 0.44) {
          // Plunging excitedly down from the sky onto the loading bar!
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
              Number.isFinite(liveBarV) && liveBarV > 0 ? clamp(liveBarV, 0.55, 0.7) : 0.63;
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

          // Trampoline bar vibrates back to rest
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
      // BEAT 2 (0.21 - 0.45): MID-AIR HAT SNATCH -> FINGER SPIN -> 56 HELMET!
      // ──────────────────────────────────────────────────────────────────
      else if (t < 0.45) {
        const k = clamp((t - 0.21) / 0.24);
        drawCloudShockwaveBackdrop(cx, cy, 0);
        if (barWrapRef.current) barWrapRef.current.style.transform = "";

        if (k < 0.56) {
          // Reach out & YOINK the Straw Hat off the Jolly Roger!
          // Keep arm_reach (whose static forearm was trimmed cleanly at the white sleeve cuff)
          // for the ENTIRE stretch + retract so Luffy ALWAYS has strictly 2 arms!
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

            // Compute rotated white sleeve cuff socket so the single rubber arm emerges
            // seamlessly from INSIDE Luffy's sleeve cuff (actorCanvas z-30 over fxCanvas z-25)!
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
            // Rubber arm has fully snapped back into his sleeve -> switch to real 2-arm tug pose!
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

          // Detached flying Straw Hat stays locked to Luffy's retracting hand, then pops up to his finger!
          if (k >= 0.26 && flyingHatRef.current) {
            const ht = clamp((k - 0.26) / 0.3);
            const hx = lerp(logoCenterX, lx + luffySize * 0.12, ht);
            const hy =
              lerp(logoTopY, ly - luffySize * 0.34, ht) - Math.sin(ht * Math.PI) * 58;
            flyingHatRef.current.style.opacity = "1";
            flyingHatRef.current.style.transform = `translate3d(${hx.toFixed(1)}px, ${hy.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${(ht * 720).toFixed(0)}deg) scale(${lerp(1, 0.62, ht).toFixed(3)})`;
          }
        } else if (k < 0.76) {
          // MID-AIR STRAW HAT FINGER SPIN! (Drawn right inside hat_spin frame!)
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
          // POOF -> SLAMMING RED "56" BATTING HELMET ON -> VISOR TIP -> BATTER GRIN!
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

          if (helmK < 0.42) {
            curFrame = "helmet_slam";
          } else if (helmK < 0.78) {
            curFrame = "helmet_tip";
          } else {
            curFrame = "batter_grin";
          }
        }
      }
      // ──────────────────────────────────────────────────────────────────
      // BEAT 3 (0.45 - 0.67): REAL 360° RUBBER TORNADO WIND-UP + SELF-PITCH!
      // ──────────────────────────────────────────────────────────────────
      else if (t < 0.67) {
        const k = clamp((t - 0.45) / 0.22);
        drawCloudShockwaveBackdrop(cx, cy, 0);
        if (morphHelmetRef.current) morphHelmetRef.current.style.opacity = "0";

        if (!firedTornado) {
          firedTornado = true;
          const barBox = barEl?.shadowRoot?.querySelector(".bar")?.getBoundingClientRect();
          if (barBox) {
            const leadX =
              barBox.left + 4 + (barBox.width - 8) * (stoppedProgressRef.current ?? 0.63);
            fx?.puff?.(leadX, barBox.top + barBox.height * 0.3, {
              size: 15,
              n: 5,
              vx: 18,
              vy: -36,
              life: 0.6,
            });
          }
          barEl?.setDetached?.(true);
          setBarLifted(true);
          setSfxLabel("GOMU GOMU NO...");
          fx?.donut?.(batterX, batterY - 26, { r: 34, vx: 10, vy: -52, life: 0.9 });
          fx?.ticks?.(cx, cy - 115, { dir: -Math.PI / 2, n: 5, r: 12, len: 24, life: 0.45 });
        }

        // Authentic multi-angle 360° Looney Tunes tornado progression (ZERO cardboard scaleX flip!)
        let barBehind = false;
        let barRot = -45;
        let barOffsetX = 48;
        let barOffsetY = -44;

        if (k < 0.14) {
          curFrame = "coil_stance";
          barRot = -42;
          barOffsetX = 44;
          barOffsetY = -42;
        } else if (k < 0.28) {
          curFrame = "tornado_back";
          barBehind = true;
          barRot = 18;
          barOffsetX = 0;
          barOffsetY = -36;
          recordAfterimage = true;
        } else if (k < 0.44) {
          curFrame = "tornado_vortex";
          barRot = -68;
          barOffsetX = 56;
          barOffsetY = -30;
          recordAfterimage = true;
        } else if (k < 0.56) {
          curFrame = "tornado_back";
          lFlipX = true;
          barBehind = true;
          barRot = -22;
          barOffsetX = -20;
          barOffsetY = -38;
          recordAfterimage = true;
        } else if (k < 0.7) {
          curFrame = "tornado_vortex";
          lFlipX = true;
          barRot = 52;
          barOffsetX = -46;
          barOffsetY = -28;
          recordAfterimage = true;
        } else if (k < 0.86) {
          // Iconic high leg-kick baseball slugger wind-up!
          if (!firedLegKick) {
            firedLegKick = true;
            fx?.ticks?.(batterX + 54, batterY - 72, {
              dir: -0.4,
              n: 4,
              r: 14,
              len: 26,
              life: 0.35,
            });
          }
          curFrame = "windup_kick_a";
          barRot = -56;
          barOffsetX = 76;
          barOffsetY = -62;
        } else {
          // Maximum coiled rubber anticipation with subtle high-tension anime vibration!
          curFrame = "windup_kick_b";
          barRot = -66;
          barOffsetX = 84;
          barOffsetY = -66;
        }

        const hop = k < 0.7 ? -Math.abs(Math.sin(k * Math.PI * 5)) * 18 : 0;
        const tensionJitter = k >= 0.86 ? Math.sin(elapsed * 0.14) * 3.5 : 0;
        lx = batterX + tensionJitter;
        ly = batterY + hop;

        if (k < 0.7 && elapsed - lastPuffTime > 75) {
          lastPuffTime = elapsed;
          spawnPuff(
            batterX + (Math.random() - 0.5) * 60,
            batterY + luffySize * 0.32,
            (Math.random() - 0.5) * 90,
            -40,
            18,
            0.38
          );
        }

        // Swirling Looney Tunes tornado ribbons around Luffy during spin phase
        if (fxCtx && k < 0.74) {
          const ribbonAlpha = k < 0.62 ? 1 : 1 - (k - 0.62) / 0.12;
          fxCtx.save();
          fxCtx.globalAlpha = ribbonAlpha;
          for (let r = 0; r < 3; r++) {
            fxCtx.beginPath();
            fxCtx.ellipse(
              batterX,
              batterY - 26 + r * 44,
              90 - r * 14,
              22,
              0,
              elapsed * 0.032 + r * 1.4,
              elapsed * 0.032 + r * 1.4 + Math.PI * 1.25
            );
            fxCtx.strokeStyle = r === 1 ? "#FBBF24" : isDark ? "#A855F7" : "#6D28D9";
            fxCtx.lineWidth = 6;
            fxCtx.lineCap = "round";
            fxCtx.stroke();
          }
          fxCtx.restore();
        }

        // Live <sakuga-progress> bar locks onto Luffy's swinging grip!
        if (barWrapRef.current) {
          const liftK = easeOutBack(clamp(k / 0.22));
          const bx = lerp(0, batterX - cx + barOffsetX, liftK);
          const by = lerp(0, batterY - exactBarY + barOffsetY, liftK);
          barWrapRef.current.style.zIndex = barBehind ? "18" : "32";
          barWrapRef.current.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0) rotate(${(barRot * liftK).toFixed(1)}deg) scale(${(1 + 0.08 * liftK).toFixed(3)}, 0.92)`;
        }

        // Self-pitch! Bald Jolly Roger + Sunny Wheel arc cleanly below SFX stamp and drop into strike zone!
        const pitchArc = Math.sin(k * Math.PI) * 102;
        if (emblemGroupRef.current) {
          emblemGroupRef.current.style.transform = `translate3d(0, ${(-pitchArc).toFixed(1)}px, 0) rotate(${(k * 360).toFixed(0)}deg) scale(${(1 - Math.sin(k * Math.PI) * 0.09).toFixed(3)})`;
        }
        wheelAngleRef.current = (wheelAngleRef.current + 16) % 360;
        if (wheelWrapRef.current) {
          wheelWrapRef.current.style.transform = `rotate(${wheelAngleRef.current.toFixed(1)}deg)`;
        }
      }
      // ──────────────────────────────────────────────────────────────────
      // BEAT 4 (0.67 - 0.78): SAKUGA SWING SMEAR & MANGA IMPACT HITSTOP!
      // ──────────────────────────────────────────────────────────────────
      else if (t < 0.78) {
        const k = clamp((t - 0.67) / 0.11);
        drawCloudShockwaveBackdrop(cx, cy, 0);

        if (k < 0.24) {
          // Explosive stomp & hip uncoil launching into the strike!
          const launchK = easeInCubic(k / 0.24);
          curFrame = "coil_stance";
          lx = lerp(batterX, batterX - 36, launchK);
          ly = lerp(batterY, batterY - 12, launchK);
          lRotRad = lerp(0.12, -0.14, launchK);
          recordAfterimage = true;
          if (barWrapRef.current) {
            barWrapRef.current.style.zIndex = "32";
            barWrapRef.current.style.transform = `translate3d(${lerp(batterX - cx + 84, batterX - cx - 24, launchK).toFixed(1)}px, ${(batterY - exactBarY - 48).toFixed(1)}px, 0) rotate(${lerp(-66, -124, launchK).toFixed(1)}deg) scale(1.18, 0.82)`;
          }
        } else if (k < 0.44) {
          // SAKUGA SMEAR FRAME! Extreme rubber-arm + crimson/gold swing arc!
          const smearK = (k - 0.24) / 0.2;
          if (!firedSwingSmear) {
            firedSwingSmear = true;
            fx?.slash?.(cx, cy, { len: 300, ang: -0.45, life: 0.42, thick: 32, col: "#FBBF24" });
          }
          curFrame = "coil_stance";
          lFlipX = true;
          lx = batterX - 44;
          ly = batterY - 18;
          lScaleX = 1.12;
          lScaleY = 0.9;
          lRotRad = -0.16;
          recordAfterimage = true;

          if (fxCtx) {
            drawLuffySwingSmear(
              fxCtx,
              cx + (batterX - cx) * 0.48,
              cy + 26,
              Math.min(w * 0.28, 245),
              smearK,
              isDark
            );
          }
          if (barWrapRef.current) {
            barWrapRef.current.style.zIndex = "32";
            barWrapRef.current.style.transform = `translate3d(${lerp(batterX - cx - 24, -180, smearK).toFixed(1)}px, ${(cy - exactBarY - 22).toFixed(1)}px, 0) rotate(${lerp(-124, -174, smearK).toFixed(1)}deg) scale(1.32, 0.72)`;
          }
        } else if (k < 0.8) {
          // HITSTOP #2: GRAND SLAM MANGA IMPACT FRAME!!
          const hitK = (k - 0.44) / 0.36;
          const isMangaFlash = hitK < 0.42;

          if (!firedGrandSlam) {
            firedGrandSlam = true;
            setImpactFlash(true);
            setSfxLabel("GRAND SLAM!!");
            fx?.burst?.(cx, cy, { r: 155, spikes: 20, life: 0.34 });
            fx?.shards?.(cx, cy, {
              n: 18,
              speed: 410,
              size: 10,
              life: 0.75,
              arc: 6.28,
              grav: 210,
            });
            fx?.donut?.(cx - 24, cy - 28, { r: 42, vx: -72, vy: -78, life: 0.85 });
            spawnPuff(cx + 24, cy + 28, 70, -40, 26, 0.45);
            spawnPuff(cx - 32, cy - 18, -85, -55, 22, 0.45);
          }
          if (!isMangaFlash && !firedImpactOff) {
            firedImpactOff = true;
            setImpactFlash(false);
          }

          // Frozen high-impact follow-through pose!
          curFrame = "coil_stance";
          lFlipX = true;
          lx = batterX - 52;
          ly = batterY - 22;
          lScaleX = 1.08;
          lScaleY = 0.94;
          lRotRad = -0.2;
          lTint = isMangaFlash ? "#FBBF24" : null;
          shakeAmp = (1 - hitK) * 12;

          if (fxCtx) {
            drawLuffySwingSmear(
              fxCtx,
              cx + (batterX - cx) * 0.48,
              cy + 26,
              Math.min(w * 0.29, 255),
              0.55 + hitK * 0.45,
              isDark
            );
          }
          if (barWrapRef.current) {
            barWrapRef.current.style.transform = `translate3d(-225px, ${(cy - exactBarY - 26).toFixed(1)}px, 0) rotate(-178deg) scale(1.26, 0.76)`;
          }
          if (emblemGroupRef.current) {
            emblemGroupRef.current.style.transform = `scale(${lerp(1.48, 1.32, hitK).toFixed(3)}, ${lerp(0.62, 0.74, hitK).toFixed(3)})`;
          }
        } else {
          // Comedic rubber follow-through over-twist spin-out!
          const spinOutK = (k - 0.8) / 0.2;
          if (!firedImpactOff) {
            firedImpactOff = true;
            setImpactFlash(false);
          }
          curFrame = "tornado_vortex";
          lx = lerp(batterX - 52, batterX - 16, spinOutK);
          ly = lerp(batterY - 22, batterY - 38, spinOutK);
          lRotRad = lerp(-0.18, 0.14, spinOutK);
          recordAfterimage = true;
          if (barWrapRef.current) {
            barWrapRef.current.style.transform = `translate3d(${lerp(-225, -310, spinOutK).toFixed(1)}px, ${(cy - exactBarY - 40).toFixed(1)}px, 0) rotate(${lerp(-178, -245, spinOutK).toFixed(0)}deg)`;
          }
        }
      }
      // ──────────────────────────────────────────────────────────────────
      // BEAT 5 (0.78 - 1.00): 6-FRAME VICTORY LAUGH, *DING!* & CLOUD WIPE!
      // ──────────────────────────────────────────────────────────────────
      else {
        const k = clamp((t - 0.78) / 0.22);
        if (!firedImpactOff) {
          firedImpactOff = true;
          setImpactFlash(false);
        }
        if (!firedLaugh) {
          firedLaugh = true;
          setSfxLabel("AHAHAHA!!");
          spawnPuff(batterX, batterY, -45, -45, 22, 0.5);
          spawnPuff(batterX + 36, batterY - 12, 55, -55, 22, 0.5);
        }

        // Bald Jolly Roger + Wheel rocket diagonally into deep space!
        const launchK = easeOutCubic(clamp(k / 0.46));
        const starX = w * 0.15;
        const starY = h * 0.16;

        if (emblemGroupRef.current) {
          if (k < 0.46) {
            const ex = lerp(0, starX - cx, launchK);
            const ey = lerp(0, starY - cy, launchK);
            const esc = lerp(1.06, 0.04, launchK);
            emblemGroupRef.current.style.transform = `translate3d(${ex.toFixed(1)}px, ${ey.toFixed(1)}px, 0) rotate(${(launchK * 1080).toFixed(0)}deg) scale(${esc.toFixed(3)})`;
          } else {
            emblemGroupRef.current.style.opacity = "0";
          }
        }

        // Classic Looney Tunes *DING!* 4-point cartoon star twinkle!
        if (k >= 0.4 && k <= 0.92 && fxCtx) {
          if (!firedDing) {
            firedDing = true;
            fx?.kira?.(starX, starY, { r: 30, life: 0.65 });
          }
          const dk = (k - 0.4) / 0.52;
          const starSize = Math.sin(dk * Math.PI) * 60;
          drawCartoonStarDing(fxCtx, starX, starY, starSize, dk * Math.PI * 0.65);
        }

        // Radial Hagoromo Cloud Shockwave expands from center to unveil the live portfolio!
        const wipeK = easeInCubic(clamp((k - 0.18) / 0.82));
        const holeR = lerp(0, Math.hypot(w, h) * 1.08, wipeK);
        drawCloudShockwaveBackdrop(cx, cy, holeR);

        // Bar spins cleanly off-screen left
        const barFade = Math.max(0, 1 - k * 2.2);
        if (barWrapRef.current) {
          barWrapRef.current.style.transform = `translate3d(${(-310 - k * 380).toFixed(1)}px, ${(cy - exactBarY - 68).toFixed(1)}px, 0) rotate(${(-245 - k * 240).toFixed(0)}deg)`;
          barWrapRef.current.style.opacity = String(barFade);
        }

        // LIVING 6-FRAME GEAR 5 VICTORY LAUGH DANCE!
        const laughFrames: LuffyFrameId[] = [
          "laugh_hop",
          "laugh_kick_a",
          "laugh_kick_b",
          "laugh_float",
          "laugh_wave",
          "laugh_exit",
        ];
        const laughIdx = Math.min(laughFrames.length - 1, Math.floor(k * laughFrames.length));
        curFrame = laughFrames[laughIdx];

        const floatBounce = Math.sin(k * Math.PI * 3.5) * 20;
        lx = lerp(batterX - 10, batterX + Math.min(w * 0.24, 240), easeInCubic(clamp((k - 0.35) / 0.65)));
        ly = batterY - 46 - k * 64 + floatBounce;
        lRotRad = Math.sin(k * Math.PI * 4) * 0.08;

        // Exit cleanly by shrinking/leaping away (Sakuga rule: leave via shrink, not mushy fade!)
        const exitShrink = k > 0.78 ? 1 - easeInCubic((k - 0.78) / 0.22) : 1;
        lScaleX = Math.max(0.05, exitShrink);
        lScaleY = Math.max(0.05, exitShrink);
        lAlpha = k > 0.94 ? Math.max(0, 1 - (k - 0.94) / 0.06) : 1;

        if (elapsed - lastPuffTime > 95 && k < 0.85) {
          lastPuffTime = elapsed;
          spawnPuff(lx - 20, ly + luffySize * 0.22, -35, 18, 18, 0.42);
        }

        if (sfxRef.current) {
          sfxRef.current.style.transform = `scale(${Math.max(0.05, 1.14 * (1 - wipeK)).toFixed(3)}) rotate(-5deg)`;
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
          const rad = frac < 0.2 ? lerp(4, p.maxR, frac / 0.2) : lerp(p.maxR, 0, (frac - 0.2) / 0.8);
          drawCelCloudPuff(fxCtx, p.x, p.y, rad, isDark);
        }
      }

      // Render Luffy + optional Sakuga afterimage ghosts onto the dedicated actor canvas!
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

        // Draw up to 2 crisp cel-tinted sakuga afterimage echoes behind Luffy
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

        // Draw primary hand-drawn Gear 5 Luffy cel frame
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

      {/* Expanding Hagoromo Cloud Shockwave Backdrop Canvas */}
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

      {/* Foreground FX Canvas (Rubber Arm, Tornado Ribbons, Swing Smears, Cloud Puffs, *DING!*) */}
      <canvas
        ref={fxCanvasRef}
        className="pointer-events-none fixed inset-0 z-25 h-full w-full"
        aria-hidden="true"
      />

      {/* Dedicated 60fps Frame-by-Frame Gear 5 Luffy Anime Actor Canvas */}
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
          className="pointer-events-none fixed top-[7%] left-1/2 z-40 -translate-x-1/2 will-change-transform"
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
