"use client";

import React, { useEffect, useRef, useState } from "react";
import { DetachableStrawHat, ExactStrawHatLogo, SunnyShipWheel } from "./IntroAssets";
import {
  drawLuffySpriteFrame,
  loadLuffySpriteSheets,
  type LoadedLuffySheets,
  type LuffyFrameId,
} from "./luffySpriteAtlas";
import {
  clamp,
  drawCelCloudPuff,
  drawLuffyStretchArm,
  easeInCubic,
  easeInOutCubic,
  easeOutCubic,
  lerp,
} from "./toonHelpers";
import {
  Spring1D,
  drawLuffySmokeSilhouette,
  drawRoadrunnerWheelOverlay,
  drawSpeedLinesOverlay,
  drawWindTunnelWipe,
} from "./toonBatAndRunHelpers";
import { drawProgressToRunway } from "./rubberRunwayHelper";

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

const CLIMAX_TRIGGER_PROGRESS = 0.48;
const MAX_PRE_IMPACT_PROGRESS = 0.65;

/**
 * GEAR 5 MARATHON RUNWAY HAT-HEIST INTRO (Production)
 * ---------------------------------------------------
 * - Pre-load: Real asset preload drives the cel-shaded progress pill & spinning ship wheel.
 * - Beat 1: Helmetless Gear 5 Luffy sky-dives onto the bar, squashing it flat like rubber
 *   dough (BOING!!) and rebounding skyward as the flattened bar unrolls into a 3-lane
 *   2.5D Marathon Running Track Runway.
 * - Beat 2: Mid-air rubber arm YOINKs the Straw Hat off the Jolly Roger — the skull keeps
 *   its exact original black eyes with a clean elastic bald recoil — then Luffy finger-spins
 *   the hat and lands on Lane 2 behind the checkered START line (puff-morphing into his Red 56 helmet).
 * - Beat 3: Hands planted on Lane 2 (SHI SHI SHI!!), Luffy's kicking sandals drag the
 *   awakened rubber runway leftward, sending rolling rubber waves that grow progressively
 *   bigger the farther left they travel!
 * - Beat 4: Elastic snap-launch rockets Luffy down Lane 2 with scorched skid streaks,
 *   a Chuck Jones smoke silhouette, and a Horizontal Wind-Tunnel Cloud Wipe revealing the site.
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
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const actorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const emblemGroupRef = useRef<HTMLDivElement | null>(null);
  const wheelWrapRef = useRef<HTMLDivElement | null>(null);
  const barWrapRef = useRef<HTMLDivElement | null>(null);
  const barTrackRef = useRef<HTMLDivElement | null>(null);
  const barPctRef = useRef<HTMLSpanElement | null>(null);
  const flyingHatRef = useRef<HTMLDivElement | null>(null);
  const sfxRef = useRef<HTMLDivElement | null>(null);
  const hudSkipRef = useRef<HTMLButtonElement | null>(null);
  const sheetsRef = useRef<LoadedLuffySheets>({});

  const [sheetsReady, setSheetsReady] = useState(false);
  const [climaxStarted, setClimaxStarted] = useState(false);
  const [hatRemoved, setHatRemoved] = useState(false);
  const [sfxLabel, setSfxLabel] = useState("");

  const wheelAngleRef = useRef(0);
  const frozenProgressRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const visualProgress = reducedMotion
    ? progress
    : frozenProgressRef.current !== null
      ? frozenProgressRef.current
      : Math.min(progress, MAX_PRE_IMPACT_PROGRESS);
  const visualProgressRef = useRef(visualProgress);
  visualProgressRef.current = visualProgress;
  const reachedClimaxThreshold = progress >= CLIMAX_TRIGGER_PROGRESS;

  // Eagerly decode Luffy sprite sheets on mount for 0ms hitch when climax starts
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

  // Spin ship wheel smoothly during pre-load phase
  useEffect(() => {
    if (climaxStarted || reducedMotion) return;
    let raf = 0;
    let last = performance.now();
    const spin = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const degPerSec = 95 + Math.pow(visualProgressRef.current, 1.2) * 145;
      wheelAngleRef.current = (wheelAngleRef.current + degPerSec * dt) % 360;
      if (wheelWrapRef.current) {
        wheelWrapRef.current.style.transform = `rotate(${wheelAngleRef.current.toFixed(1)}deg)`;
      }
      raf = requestAnimationFrame(spin);
    };
    raf = requestAnimationFrame(spin);
    return () => cancelAnimationFrame(raf);
  }, [climaxStarted, reducedMotion]);

  // Trigger climax once preload reaches threshold & sprite sheets are decoded (or finish cleanly under reducedMotion)
  useEffect(() => {
    if (climaxStarted) return;

    if (reducedMotion) {
      if (!complete) return;
      const id = window.setTimeout(() => {
        if (!finishedRef.current) {
          finishedRef.current = true;
          onFinishRef.current();
        }
      }, 280);
      return () => window.clearTimeout(id);
    }

    if (!reachedClimaxThreshold || !sheetsReady) return;
    frozenProgressRef.current = Math.max(CLIMAX_TRIGGER_PROGRESS, visualProgressRef.current);
    setClimaxStarted(true);
  }, [complete, climaxStarted, reachedClimaxThreshold, reducedMotion, sheetsReady]);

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
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = isDark ? "#08050E" : "#FCFBF8";
      ctx.fillRect(0, 0, w, h);
    };
    paint();
    window.addEventListener("resize", paint, { passive: true });
    return () => window.removeEventListener("resize", paint);
  }, [climaxStarted, isDark]);

  // Main 60fps Climax Animation Loop (Mockup 1 — Rubber Wave Treadmill w/ leftward-growing waves)
  useEffect(() => {
    if (!climaxStarted) return;

    const fx = window.SakugaFX;
    const bgCanvas = bgCanvasRef.current;
    const bgCtx = bgCanvas?.getContext("2d");
    const fxCanvas = fxCanvasRef.current;
    const fxCtx = fxCanvas?.getContext("2d");
    const actorCanvas = actorCanvasRef.current;
    const actorCtx = actorCanvas?.getContext("2d");

    const CLIMAX_MS = 3180;
    const FROZEN_PROGRESS = frozenProgressRef.current ?? 0.65;

    let simElapsed = 0;
    let prevNow = performance.now();
    let wheelAngle = wheelAngleRef.current;
    let wheelVel = 175;
    let rafId = 0;
    let bgPaintedSolid = false;

    let firedBoing = false;
    let firedRunwayLock = false;
    let firedSnatch = false;
    let firedHelmetMorph = false;
    let firedScramble = false;
    let firedRev = false;
    let firedLaunch = false;
    let lastPuffMs = 0;
    let smokeOrigin: { x: number; y: number; startMs: number } | null = null;

    const puffs: CloudPuff[] = [];
    const skullBounceY = new Spring1D(0, 380, 15);
    const skullScaleY = new Spring1D(1, 420, 16);
    const skullTiltDeg = new Spring1D(0, 260, 13);
    const wheelBobSpring = new Spring1D(1, 340, 11);
    const sfxPopSpring = new Spring1D(0.85, 520, 16);

    // Seamless 0px handoff of the pill bar from DOM -> Canvas
    if (barTrackRef.current) {
      barTrackRef.current.style.visibility = "hidden";
    }

    const triggerSfx = (label: string) => {
      setSfxLabel(label);
      sfxPopSpring.snap(0.72);
      sfxPopSpring.to = 1;
      sfxPopSpring.impulse(5.5);
    };

    const spawnPuff = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      maxR: number,
      life = 0.34
    ) => {
      puffs.push({ x, y, vx, vy, maxR, age: 0, life });
    };

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const [c, ctx] of [
        [bgCanvas, bgCtx],
        [fxCanvas, fxCtx],
        [actorCanvas, actorCtx],
      ] as const) {
        if (c && ctx) {
          c.width = Math.max(1, Math.round(w * dpr));
          c.height = Math.max(1, Math.round(h * dpr));
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
      bgPaintedSolid = false;
      return { w, h };
    };

    let { w, h } = resize();
    const paintSolid = () => {
      if (!bgCtx || bgPaintedSolid) return;
      bgPaintedSolid = true;
      bgCtx.fillStyle = isDark ? "#08050E" : "#FCFBF8";
      bgCtx.fillRect(0, 0, w, h);
    };
    paintSolid();

    const onResize = () => {
      ({ w, h } = resize());
    };
    window.addEventListener("resize", onResize, { passive: true });

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      simElapsed += dt * 1000;

      if (fxCtx) fxCtx.clearRect(0, 0, w, h);
      if (actorCtx) actorCtx.clearRect(0, 0, w, h);

      const t = clamp(simElapsed / CLIMAX_MS);
      const cx = w * 0.5;
      const cy = h * 0.39;

      const trackRect = barTrackRef.current?.getBoundingClientRect();
      const barCenterX = trackRect ? trackRect.left + trackRect.width * 0.5 : cx;
      const barCenterY = trackRect ? trackRect.top + trackRect.height * 0.5 : h * 0.65;
      const barW = trackRect ? trackRect.width : Math.min(w * 0.86, 360);
      const barH = trackRect ? trackRect.height : 40;

      const emblemRect = emblemGroupRef.current?.getBoundingClientRect();
      const logoCenterX = emblemRect ? emblemRect.left + emblemRect.width * 0.5 : cx;
      const logoTopY = emblemRect ? emblemRect.top + emblemRect.height * 0.24 : cy - 55;
      const luffySize = w < 500 ? 190 : Math.min(Math.max(w * 0.23, 218), 286);

      const runwayCenterY = barCenterY + 10;
      // Ample left runway space behind Luffy so leftward waves grow progressively bigger off-screen!
      const runStartX = Math.max(luffySize * 0.72, cx - Math.min(w * 0.08, 72));
      const sideX = cx + Math.min(w * 0.24, 220);

      const BEAT1_END = 0.27;
      const BEAT2_END = 0.52;
      const BEAT3_END = 0.79;

      let curFrame: LuffyFrameId = "drop_plunge";
      let lx = cx;
      let ly = -160;
      let lFlipX = false;
      let lRotRad = 0;
      let lScaleX = 1;
      let lScaleY = 1;
      let shakeAmp = 0;

      let squashFrac = 0;
      let dipY = 0;
      let runwayFrac = 0;
      let waveAmp = 0;
      let waveSpeed = 18;
      let waveFreq = 0.042;
      let dragPx = 0;
      let taffyStretch = 0;
      let skidEndX: number | null = null;
      let clipLeftX: number | null = null;
      let speedLineIntensity = 0;
      let extraEmblemY = 0;

      let wheelOverlay: {
        x: number;
        y: number;
        rx: number;
        ry: number;
        intensity: number;
      } | null = null;
      let carriedHat: { x: number; y: number; rotDeg: number; scale: number } | null = null;

      // ── BEAT 1: SKY DIVE -> PANCAKE SQUASH -> MARATHON RUNWAY ROLL-OUT ──
      if (t < BEAT1_END) {
        paintSolid();
        const k = t / BEAT1_END;
        wheelVel = lerp(175, 200, k);
        wheelAngle = (wheelAngle + wheelVel * dt) % 360;
        if (wheelWrapRef.current) {
          wheelWrapRef.current.style.transform = `rotate(${wheelAngle.toFixed(1)}deg)`;
        }

        if (k < 0.28) {
          const dk = easeInCubic(k / 0.28);
          lx = lerp(barCenterX + 115, barCenterX, dk);
          ly = lerp(-luffySize * 0.45, barCenterY - barH * 0.5 - luffySize * 0.32, dk);
          curFrame = k < 0.12 ? "drop_kick" : "drop_plunge";
          lScaleX = lerp(0.96, 0.86, dk);
          lScaleY = 1 / lScaleX;
        } else if (k < 0.56) {
          const sqK = (k - 0.28) / 0.28;
          if (!firedBoing) {
            firedBoing = true;
            triggerSfx("BOING!!");
            fx?.ring?.(barCenterX, barCenterY + 6, { rx: 118, ry: 22, life: 0.36, w: 5.5 });
            spawnPuff(barCenterX - barW * 0.32, barCenterY + 6, -130, -34, 22, 0.34);
            spawnPuff(barCenterX + barW * 0.32, barCenterY + 6, 130, -34, 22, 0.34);
          }

          squashFrac = easeOutCubic(clamp(sqK / 0.65));
          dipY = easeOutCubic(clamp(sqK / 0.65)) * 10 + Math.sin(clamp(sqK) * Math.PI) * 5;

          if (barPctRef.current) {
            const popT = clamp(sqK / 0.55);
            const badgeScale =
              popT < 0.3 ? lerp(1, 1.18, popT / 0.3) : lerp(1.18, 0, (popT - 0.3) / 0.7);
            const badgeY = popT * 24;
            barPctRef.current.style.transform = `translate3d(0, ${badgeY.toFixed(1)}px, 0) scale(${Math.max(0, badgeScale).toFixed(3)}) skewX(-10deg)`;
            if (badgeScale <= 0.02) barPctRef.current.style.visibility = "hidden";
          }

          const curFlatH = lerp(barH, 11, squashFrac);
          const lSquash = Math.sin(clamp(sqK) * Math.PI);
          curFrame = "boing_squash";
          lx = barCenterX;
          ly = barCenterY + dipY - curFlatH * 0.5 - luffySize * 0.28;
          lScaleX = 1 + lSquash * 0.22;
          lScaleY = 1 / lScaleX;
          shakeAmp = (1 - sqK) * 6.5;
        } else {
          const airK = (k - 0.56) / 0.44;
          if (barPctRef.current) barPctRef.current.style.visibility = "hidden";

          squashFrac = 1;
          dipY = 10;
          runwayFrac = easeOutCubic(clamp(airK / 0.84));

          if (!firedRunwayLock && airK >= 0.58) {
            firedRunwayLock = true;
            spawnPuff(26, runwayCenterY, 95, -24, 20, 0.3);
            spawnPuff(w - 26, runwayCenterY, -95, -24, 20, 0.3);
          }

          lx = lerp(barCenterX, sideX, easeOutCubic(airK));
          const lift = Math.sin(airK * Math.PI * 0.9) * 165;
          ly = lerp(barCenterY - luffySize * 0.3, cy - 26, airK) - lift * 0.55;
          if (airK < 0.42) {
            curFrame = "boing_launch";
            lScaleX = 0.88;
            lScaleY = 1 / lScaleX;
          } else {
            curFrame = "air_tuck";
            lRotRad = ((airK - 0.42) / 0.58) * Math.PI * 2;
          }
        }
      }
      // ── BEAT 2: RUBBER-ARM HAT HEIST -> CLEAN BALD RECOIL -> LANE 2 TOUCHDOWN ──
      else if (t < BEAT2_END) {
        paintSolid();
        const k = (t - BEAT1_END) / (BEAT2_END - BEAT1_END);
        runwayFrac = 1;
        if (barPctRef.current) barPctRef.current.style.visibility = "hidden";

        wheelVel = lerp(wheelVel, firedSnatch ? 24 : 170, Math.min(1, dt * 6));
        wheelAngle = (wheelAngle + wheelVel * dt) % 360;
        if (wheelWrapRef.current) {
          wheelWrapRef.current.style.transform = `rotate(${wheelAngle.toFixed(1)}deg)`;
        }

        if (k < 0.46) {
          const reach = k < 0.24;
          const retract = k >= 0.24 && k < 0.4;
          const armK = easeOutCubic(clamp(k / 0.24));
          const retK = easeOutCubic(clamp((k - 0.24) / 0.16));

          lx = sideX + (reach ? lerp(0, -18, armK) : lerp(-18, 6, (k - 0.24) / 0.22));
          ly = lerp(cy - 26, cy + 4, k / 0.46);
          lFlipX = true;

          if (k >= 0.18 && k < 0.24) {
            const tug = (k - 0.18) / 0.06;
            skullBounceY.snap(-10 * tug);
            skullScaleY.snap(1 + 0.07 * tug);
          }

          if (reach || retract) {
            curFrame = "arm_reach";
            lRotRad = retract ? lerp(0, 0.12, retK) : 0;
            const rawDx = -luffySize * 0.223;
            const rawDy = -luffySize * 0.123;
            const cosR = Math.cos(lRotRad);
            const sinR = Math.sin(lRotRad);
            const cuffX = lx + rawDx * cosR - rawDy * sinR;
            const cuffY = ly + rawDx * sinR + rawDy * cosR;
            const tipX = reach
              ? lerp(cuffX - 10, logoCenterX + 8, armK)
              : lerp(logoCenterX + 8, cuffX - 10, retK);
            const tipY = reach
              ? lerp(cuffY, logoTopY, armK)
              : lerp(logoTopY, cuffY - 10, retK);

            if (fxCtx) {
              drawLuffyStretchArm(
                fxCtx,
                cuffX,
                cuffY,
                tipX,
                tipY,
                -22 * Math.sin(k * Math.PI * 3) * (retract ? 1 - retK : 1),
                Math.max(10, luffySize * 0.044)
              );
            }
          } else {
            curFrame = "arm_yoink";
          }

          if (!firedSnatch && k >= 0.24) {
            firedSnatch = true;
            setHatRemoved(true);
            triggerSfx("YOINK!!");
            skullBounceY.snap(-12);
            skullBounceY.to = 0;
            skullBounceY.impulse(190);
            skullScaleY.snap(1.09);
            skullScaleY.to = 1;
            skullScaleY.impulse(-2.6);
            skullTiltDeg.snap(-6.5);
            skullTiltDeg.to = 0;
            skullTiltDeg.impulse(42);
            wheelVel = -165;
            fx?.ticks?.(logoCenterX, logoTopY - 12, {
              dir: -Math.PI / 2,
              n: 5,
              r: 16,
              len: 22,
              life: 0.3,
            });
          }

          if (k >= 0.24) {
            const ht = clamp((k - 0.24) / 0.22);
            carriedHat = {
              x: lerp(logoCenterX, lx + luffySize * 0.27, ht),
              y: lerp(logoTopY, ly - luffySize * 0.36, ht) - Math.sin(ht * Math.PI) * 50,
              rotDeg: ht * 540,
              scale: lerp(0.95, 0.5, ht),
            };
          }
        } else if (k < 0.72) {
          const spK = (k - 0.46) / 0.26;
          curFrame = "hat_spin";
          lx = lerp(sideX + 6, runStartX, easeInOutCubic(spK));
          const arcLift = Math.sin(spK * Math.PI) * 44;
          ly = lerp(cy + 4, runwayCenterY - luffySize * 0.38, easeInCubic(spK)) - arcLift;
          lRotRad = Math.sin(spK * Math.PI * 2) * 0.06;
        } else {
          const landK = (k - 0.72) / 0.28;
          if (!firedHelmetMorph) {
            firedHelmetMorph = true;
            spawnPuff(runStartX - 18, runwayCenterY - luffySize * 0.62, -55, -45, 22, 0.28);
            spawnPuff(runStartX + 18, runwayCenterY - luffySize * 0.62, 55, -45, 22, 0.28);
            spawnPuff(runStartX - 28, runwayCenterY + 6, -90, -18, 16, 0.26);
            spawnPuff(runStartX + 28, runwayCenterY + 6, 90, -18, 16, 0.26);
          }
          const sq = Math.sin(clamp(landK / 0.6) * Math.PI) * 0.16;
          curFrame = "helmet_slam";
          lx = runStartX;
          ly = runwayCenterY - luffySize * 0.38 + sq * 18;
          lScaleX = 1 + sq;
          lScaleY = 1 / lScaleX;
        }
      }
      // ── BEAT 3: RUBBER WAVE TREADMILL (Waves grow progressively BIGGER further left!) ──
      else if (t < BEAT3_END) {
        paintSolid();
        const k = (t - BEAT2_END) / (BEAT3_END - BEAT2_END);
        runwayFrac = 1;
        if (barPctRef.current) barPctRef.current.style.visibility = "hidden";

        wheelVel = lerp(wheelVel, 18, Math.min(1, dt * 4));
        wheelAngle = (wheelAngle + wheelVel * dt) % 360;
        if (wheelWrapRef.current) {
          wheelWrapRef.current.style.transform = `rotate(${wheelAngle.toFixed(1)}deg)`;
        }

        if (k < 0.46) {
          const scK = k / 0.46;
          waveAmp = lerp(10, 32, easeOutCubic(scK));
          waveSpeed = lerp(15, 21, scK);
          waveFreq = 0.043;
          dragPx = lerp(12, 42, easeOutCubic(scK));
          taffyStretch = lerp(0.05, 0.22, scK);

          if (!firedScramble) {
            firedScramble = true;
            triggerSfx("SHI SHI SHI!!");
            spawnPuff(runStartX - 58, runwayCenterY + 4, -170, -30, 22, 0.34);
          }
          curFrame = Math.floor(simElapsed / 42) % 2 === 0 ? "run_scramble_a" : "run_scramble_b";
          lx = runStartX + Math.sin(simElapsed * 0.09) * 4;
          ly = runwayCenterY - luffySize * 0.29 - Math.abs(Math.sin(scK * Math.PI * 5)) * 7;
          lScaleX = 1.05 + Math.sin(simElapsed * 0.1) * 0.04;
          lScaleY = 1 / lScaleX;

          if (simElapsed - lastPuffMs > 44) {
            lastPuffMs = simElapsed;
            spawnPuff(
              lx - luffySize * 0.34,
              runwayCenterY - 8 - Math.random() * 14,
              -220 - Math.random() * 90,
              -34 - Math.random() * 38,
              20,
              0.32
            );
          }
        } else {
          const revK = (k - 0.46) / 0.54;
          waveAmp = lerp(32, 44, easeOutCubic(revK));
          waveSpeed = lerp(21, 27, revK);
          waveFreq = 0.043;
          dragPx = lerp(42, 60, easeOutCubic(revK));
          taffyStretch = lerp(0.22, 0.34, revK);
          extraEmblemY = Math.sin(simElapsed * 0.055) * 3.5 * revK;

          if (!firedRev) {
            firedRev = true;
            wheelBobSpring.snap(0.84);
            wheelBobSpring.to = 1;
            fx?.ring?.(runStartX, runwayCenterY + 6, { rx: 98, ry: 18, life: 0.34, w: 5 });
          }
          const bobS = wheelBobSpring.step(dt);
          curFrame = "run_wheel_a";
          lx = runStartX + Math.sin(simElapsed * 0.16) * (3.5 + revK * 5);
          ly = runwayCenterY - luffySize * 0.34 + Math.sin(simElapsed * 0.11) * 4;
          lScaleY = bobS * (1 + Math.sin(simElapsed * 0.12) * 0.04);
          lScaleX = 1 / lScaleY;
          lRotRad = lerp(0, 0.15, easeInCubic(revK));

          wheelOverlay = {
            x: lx + luffySize * 0.02,
            y: ly + luffySize * 0.22,
            rx: luffySize * 0.4,
            ry: luffySize * 0.22,
            intensity: 0.75 + revK * 0.25,
          };

          if (simElapsed - lastPuffMs > 36) {
            lastPuffMs = simElapsed;
            spawnPuff(
              lx - luffySize * 0.38,
              runwayCenterY - 12 - Math.random() * 20,
              -290 - Math.random() * 120,
              -45 - Math.random() * 48,
              24,
              0.34
            );
          }
        }
      }
      // ── BEAT 4: ELASTIC SNAP-LAUNCH + MACH-5 SPRINT + WIND-TUNNEL WIPE ──
      else {
        const pk = clamp((t - BEAT3_END) / (1 - BEAT3_END));
        runwayFrac = 1;
        if (barPctRef.current) barPctRef.current.style.visibility = "hidden";
        if (hudSkipRef.current) {
          hudSkipRef.current.style.opacity = `${Math.max(0, 1 - pk * 3).toFixed(2)}`;
        }

        if (!firedLaunch) {
          firedLaunch = true;
          smokeOrigin = {
            x: runStartX,
            y: runwayCenterY - luffySize * 0.34,
            startMs: simElapsed,
          };
          fx?.burst?.(runStartX - 24, runwayCenterY - 4, { r: 88, spikes: 14, life: 0.26 });
          fx?.lines?.(runStartX, runwayCenterY - 12, { n: 10, ang: 0, len: 210, life: 0.3 });
        }

        const snapDecay = Math.exp(-pk * 6.5);
        waveAmp = 44 * snapDecay;
        waveSpeed = 28;
        waveFreq = 0.043;
        dragPx = 60 * Math.cos(pk * Math.PI * 2.5) * snapDecay;
        taffyStretch = 0.34 * snapDecay;

        const dashK = easeInCubic(clamp(pk / 0.76));
        curFrame = pk < 0.14 ? "run_wheel_a" : "run_peelout";
        lx = lerp(runStartX, w + luffySize * 1.15, dashK);
        ly = runwayCenterY - luffySize * 0.36 - Math.sin(pk * Math.PI) * 10;
        lScaleX = lerp(1.18, 1.4, dashK);
        lScaleY = lerp(0.88, 0.78, dashK);
        lRotRad = 0.08;

        skidEndX = lx - luffySize * 0.14;
        speedLineIntensity = Math.sin(pk * Math.PI) * 0.88;

        const sweepX = Math.max(
          lerp(-40, w + 180, easeInOutCubic(clamp((pk - 0.04) / 0.92))),
          lx - luffySize * 0.56
        );
        clipLeftX = sweepX;

        if (bgCtx) {
          bgPaintedSolid = false;
          drawWindTunnelWipe(bgCtx, w, h, sweepX, isDark);
        }

        if (emblemGroupRef.current) {
          const gustK = easeInCubic(pk);
          emblemGroupRef.current.style.transform = `translate3d(${(gustK * w * 0.72).toFixed(1)}px, ${(-Math.sin(pk * Math.PI) * 22).toFixed(1)}px, 0) rotate(${(gustK * 18).toFixed(1)}deg) scale(${lerp(1, 0.88, gustK).toFixed(3)})`;
          emblemGroupRef.current.style.opacity = `${Math.max(0, 1 - pk * 1.45).toFixed(2)}`;
        }
      }

      // 1) Draw Awakened Rubber Marathon Track FIRST (ground layer on fxCanvas)
      if (fxCtx) {
        drawProgressToRunway(fxCtx, {
          viewportW: w,
          barCenterX,
          barCenterY,
          barW,
          barH,
          progressFill: FROZEN_PROGRESS,
          squashFrac,
          dipY,
          runwayFrac,
          startLineX: runStartX,
          footX: runStartX,
          elapsedSec: simElapsed * 0.001,
          waveAmp,
          waveSpeed,
          waveFreq,
          dragPx,
          taffyStretch,
          skidEndX,
          clipLeftX,
          isDark,
        });

        // 2) Speed lines & Chuck Jones smoke silhouette ON TOP of the runway
        if (speedLineIntensity > 0.04) {
          drawSpeedLinesOverlay(
            fxCtx,
            w,
            h,
            "horizontal",
            speedLineIntensity,
            simElapsed * 0.005,
            isDark
          );
        }
        if (smokeOrigin) {
          const silAge = clamp((simElapsed - smokeOrigin.startMs) / 310);
          drawLuffySmokeSilhouette(
            fxCtx,
            smokeOrigin.x,
            smokeOrigin.y,
            luffySize,
            false,
            silAge,
            isDark
          );
        }
      }

      // Clean elastic tug-and-settle recoil on the bald Jolly Roger (Beats 2–3)
      if (t >= BEAT1_END && t < BEAT3_END && emblemGroupRef.current) {
        const sy = skullBounceY.step(dt) + extraEmblemY;
        const scY = skullScaleY.step(dt);
        const scX = 1 / Math.max(0.7, scY);
        const tilt = skullTiltDeg.step(dt);
        emblemGroupRef.current.style.transform = `translate3d(0, ${sy.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg) scale(${scX.toFixed(3)}, ${scY.toFixed(3)})`;
      }

      // Spring pop animation on the One Piece Manga SFX lettering
      if (sfxRef.current) {
        const sfxScale = sfxPopSpring.step(dt);
        const exitScale =
          t >= BEAT3_END
            ? Math.max(
                0.02,
                1 - easeInCubic(clamp((t - BEAT3_END - 0.08) / (1 - BEAT3_END - 0.08)))
              )
            : 1;
        sfxRef.current.style.transform = `scale(${(sfxScale * exitScale).toFixed(3)}) rotate(-3.5deg)`;
      }

      // Flying Straw Hat during Beat 2 snatch arc
      if (flyingHatRef.current) {
        if (carriedHat) {
          flyingHatRef.current.style.opacity = "1";
          flyingHatRef.current.style.transform = `translate3d(${carriedHat.x.toFixed(1)}px, ${carriedHat.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${carriedHat.rotDeg.toFixed(0)}deg) scale(${carriedHat.scale.toFixed(3)})`;
        } else {
          flyingHatRef.current.style.opacity = "0";
        }
      }

      // 3) Render Luffy + Roadrunner wheel on actorCanvas (always crisp ON TOP!)
      if (actorCtx) {
        drawLuffySpriteFrame(actorCtx, sheetsRef.current, {
          frame: curFrame,
          x: lx,
          y: ly,
          size: luffySize,
          flipX: lFlipX,
          rotationRad: lRotRad,
          scaleX: lScaleX,
          scaleY: lScaleY,
        });
        if (wheelOverlay) {
          drawRoadrunnerWheelOverlay(
            actorCtx,
            wheelOverlay.x,
            wheelOverlay.y,
            wheelOverlay.rx,
            wheelOverlay.ry,
            simElapsed * 0.0034,
            wheelOverlay.intensity,
            isDark
          );
        }
      }

      // Camera micro-shake on impact only
      if (stageRef.current) {
        if (shakeAmp > 0.4) {
          stageRef.current.style.transform = `translate3d(${((Math.random() - 0.5) * 2 * shakeAmp).toFixed(1)}px, ${((Math.random() - 0.5) * 2 * shakeAmp).toFixed(1)}px, 0)`;
        } else {
          stageRef.current.style.transform = "";
        }
      }

      // Two-tone Hagoromo cloud puffs (shrink cleanly to 0, never fade)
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

      if (simElapsed < CLIMAX_MS) {
        rafId = requestAnimationFrame(step);
      } else if (!finishedRef.current) {
        finishedRef.current = true;
        onFinishRef.current();
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [climaxStarted, isDark]);

  const pct = Math.round(clamp(visualProgress) * 100);

  return (
    <div
      className="fixed inset-0 z-[900] flex flex-col items-center justify-center overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Loading Grand Line portfolio"
    >
      <canvas
        ref={bgCanvasRef}
        className="pointer-events-none fixed inset-0 z-[1] h-full w-full"
        aria-hidden="true"
      />

      {/* Top HUD — Brand tag during pre-load; Skip Intro stays clickable until Beat 4 wipe */}
      <div className="pointer-events-none fixed top-4 right-4 left-4 z-50 flex items-center justify-between gap-2 sm:top-5 sm:right-5 sm:left-5 sm:gap-3">
        {!climaxStarted ? (
          <span className="inline-flex min-w-0 items-center gap-2 rounded-xl border-[2.5px] border-border-ink bg-surface px-2.5 py-1.5 font-mono text-[11px] font-bold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] sm:px-3.5 sm:text-xs">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
            <span className="truncate">
              {isDark ? "REYNARD RABANAL · ECLIPSE" : "REYNARD RABANAL · SETTING SAIL"}
            </span>
          </span>
        ) : (
          <span />
        )}
        <button
          ref={hudSkipRef}
          type="button"
          onClick={onSkip}
          className="rubber-pill pointer-events-auto shrink-0 cursor-pointer rounded-xl border-[2.5px] border-border-ink bg-surface px-3 py-1.5 font-mono text-[11px] font-bold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] hover:bg-surface-alt sm:px-3.5 sm:text-xs"
        >
          Skip Intro →
        </button>
      </div>

      {/* Center Stage */}
      <div
        ref={stageRef}
        className="relative z-10 flex -translate-y-8 flex-col items-center justify-center will-change-transform"
      >
        <div
          ref={emblemGroupRef}
          className="relative grid h-[270px] w-[270px] place-items-center will-change-transform sm:h-[320px] sm:w-[320px]"
        >
          <div
            ref={wheelWrapRef}
            className="absolute inset-0 grid place-items-center will-change-transform"
          >
            <SunnyShipWheel
              className="h-[256px] w-[256px] sm:h-[310px] sm:w-[310px]"
              isDark={isDark}
            />
          </div>
          <div
            className="relative z-10"
            style={{ filter: "drop-shadow(0 6px 0 rgba(27, 17, 54, 0.22))" }}
          >
            <ExactStrawHatLogo
              className="h-[172px] w-[198px] sm:h-[208px] sm:w-[238px]"
              hatRemoved={hatRemoved}
            />
          </div>
        </div>

        <div
          ref={barWrapRef}
          className="relative z-20 mt-4 flex w-[min(86vw,360px)] flex-col items-center will-change-transform"
        >
          <div
            ref={barTrackRef}
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Loading portfolio assets"
            className="relative h-10 w-full overflow-hidden rounded-full border-4 border-[#1B1136]"
            style={{
              backgroundColor: isDark ? "#F5F2FF" : "#FFFFFF",
              boxShadow: isDark ? "6px 6px 0 #4C1D95" : "6px 6px 0 #C4B5FD",
            }}
          >
            <div
              className="relative h-full border-r-[3.5px] border-[#1B1136]"
              style={{
                width: `${(clamp(visualProgress) * 100).toFixed(1)}%`,
                backgroundColor: isDark ? "#F59E0B" : "#D91B7A",
              }}
            >
              <div
                className="h-2.5 w-full border-b-2 border-[#1B1136]"
                style={{ backgroundColor: isDark ? "#A855F7" : "#FBBF24" }}
              />
            </div>
          </div>
          <span
            ref={barPctRef}
            className="mt-3 inline-block -skew-x-10 rounded-lg border-[3px] border-[#1B1136] bg-white px-3.5 py-0.5 font-display text-base font-black text-[#1B1136] will-change-transform"
            style={{
              boxShadow: isDark ? "4px 4px 0 #4C1D95" : "4px 4px 0 #C4B5FD",
            }}
          >
            {pct}%
          </span>
          <p
            className={`mt-2.5 font-mono text-xs font-semibold tracking-wide text-muted ${
              climaxStarted ? "invisible" : ""
            }`}
          >
            {statusLabel}
          </p>
        </div>
      </div>

      {/* Awakened Rubber Runway, Rubber Arm, Cloud Puffs, Speed Lines & Smoke Silhouette Canvas */}
      <canvas
        ref={fxCanvasRef}
        className="pointer-events-none fixed inset-0 z-25 h-full w-full"
        aria-hidden="true"
      />

      {/* Dedicated 60fps Gear 5 Luffy + Roadrunner Wheel Canvas */}
      <canvas
        ref={actorCanvasRef}
        className="pointer-events-none fixed inset-0 z-30 h-full w-full"
        aria-hidden="true"
      />

      {/* Flying Straw Hat during Beat 2 snatch arc */}
      <div
        ref={flyingHatRef}
        className="pointer-events-none fixed top-0 left-0 z-35 opacity-0 will-change-transform"
      >
        <DetachableStrawHat className="h-20 w-44 sm:h-24 sm:w-52" />
      </div>

      {/* Authentic One Piece Manga SFX Stamp */}
      {sfxLabel && (
        <div
          ref={sfxRef}
          className="pointer-events-none fixed top-[5%] left-1/2 z-40 -translate-x-1/2 will-change-transform"
        >
          <span
            className="block whitespace-nowrap font-sfx text-[28px] tracking-wider uppercase sm:text-5xl"
            style={{
              color: "#F59E0B",
              textShadow:
                "5px 5px 0 #DC2626, -3px -3px 0 #1B1136, 3px -3px 0 #1B1136, -3px 3px 0 #1B1136, 3px 3px 0 #1B1136",
            }}
          >
            {sfxLabel}
          </span>
        </div>
      )}
    </div>
  );
}
