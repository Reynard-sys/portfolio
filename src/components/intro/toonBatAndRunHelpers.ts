"use client";

import { clamp, lerp } from "./toonHelpers";

/**
 * Lightweight damped spring for liquid-smooth cartoon squash/stretch,
 * bat impact recoil wobble, and Roadrunner wheel bounce.
 */
export class Spring1D {
  x: number;
  v: number;
  to: number;
  stiffness: number;
  damping: number;

  constructor(initial = 0, stiffness = 360, damping = 18) {
    this.x = initial;
    this.v = 0;
    this.to = initial;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  impulse(dv: number) {
    this.v += dv;
  }

  snap(val: number) {
    this.x = val;
    this.to = val;
    this.v = 0;
  }

  step(dt: number): number {
    const h = Math.min(dt, 0.033);
    const a = (this.to - this.x) * this.stiffness - this.v * this.damping;
    this.v += a * h;
    this.x += this.v * h;
    return this.x;
  }
}

export interface ProgressBarBatOptions {
  /** World-space pixel pivot right inside Luffy's stacked fists */
  gripX: number;
  gripY: number;
  /** Direction the bat barrel points (radians, 0 = right, -PI/2 = up, PI = left) */
  angleRad: number;
  /** Total legit baseball bat length in px (typically 0.62 - 0.70 * luffySize) */
  length: number;
  /** Barrel thickness at sweet spot in px (typically ~26px) */
  barrelHeight?: number;
  /** Frozen progress fill ratio (0..1) so it stays unmistakably the loading bar */
  progressFill?: number;
  /** Cartoon rubber whip bend (-1..1, positive curves counter-clockwise) */
  rubberBend?: number;
  /** Dark/Eclipse vs Dawn palette */
  isDark?: boolean;
  /** Draws Luffy's curled anime fingers & knuckles ON TOP of the grip handle */
  drawFingerWrap?: boolean;
  /** Scale multiplier for Luffy's wrapped hand size (tied to luffySize) */
  handScale?: number;
  /** Opacity (defaults to 1) */
  alpha?: number;
}

/**
 * Draws the shrunk, legit-length <sakuga-progress> bar morphed into a real baseball bat,
 * strictly pivoted at (gripX, gripY) inside Luffy's fists, with optional cartoon rubber bend
 * and cel-shaded wrapped fingers drawn OVER the handle so Luffy genuinely holds it!
 */
export function drawProgressBarBat(
  ctx: CanvasRenderingContext2D,
  opts: ProgressBarBatOptions
) {
  const {
    gripX,
    gripY,
    angleRad,
    length,
    barrelHeight = Math.max(22, length * 0.145),
    progressFill = 0.64,
    rubberBend = 0,
    isDark = false,
    drawFingerWrap = true,
    handScale = 1,
    alpha = 1,
  } = opts;

  if (length < 16 || alpha <= 0.01) return;

  const ink = "#1B1136";
  const trackFill = isDark ? "#F5F2FF" : "#FFFFFF";
  const progFill = isDark ? "#F59E0B" : "#D91B7A";
  const sheenCol = isDark ? "#A855F7" : "#FBBF24";
  const handleBase = "#E6B472";
  const handleShade = "#BA8446";
  const tapeCol = isDark ? "#A855F7" : "#6D28D9";

  const knobX = -length * 0.17;
  const handleEndX = length * 0.2;
  const barrelStartX = length * 0.19;
  const tipX = length * 0.86;
  const handleHalfH = barrelHeight * 0.25;
  const barrelHalfH = barrelHeight * 0.5;
  const bendOffset = rubberBend * length * 0.22;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(gripX, gripY);
  ctx.rotate(angleRad);

  ctx.shadowColor = "rgba(27, 17, 54, 0.22)";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 4;

  // 1) Bat Knob & Tapered Handle
  ctx.beginPath();
  ctx.moveTo(knobX + 6, -handleHalfH * 1.15);
  ctx.lineTo(handleEndX + 8, -handleHalfH * 1.25);
  ctx.lineTo(handleEndX + 8, handleHalfH * 1.25);
  ctx.lineTo(knobX + 6, handleHalfH * 1.15);
  ctx.closePath();
  ctx.fillStyle = handleBase;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.lineJoin = "round";
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = "transparent";
  ctx.fillStyle = handleShade;
  ctx.fillRect(knobX + 7, 1, handleEndX - knobX, handleHalfH * 0.82);

  // Grip tape stripes
  ctx.strokeStyle = tapeCol;
  ctx.lineWidth = 3.2;
  for (let gx = knobX + 14; gx < handleEndX - 4; gx += 10) {
    ctx.beginPath();
    ctx.moveTo(gx, -handleHalfH * 0.9);
    ctx.lineTo(gx + 5, handleHalfH * 0.9);
    ctx.stroke();
  }

  // Round Bat Knob Pommel
  ctx.beginPath();
  ctx.ellipse(knobX + 4, 0, 6.5, handleHalfH * 1.55, 0, 0, Math.PI * 2);
  ctx.fillStyle = handleBase;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.fill();
  ctx.stroke();

  // 2) Legit Progress-Bar Barrel
  const midX = (barrelStartX + tipX) * 0.5;
  const barrelLen = tipX - barrelStartX;
  const neckHalfH = barrelHalfH * 0.62;

  const traceBarrelPath = () => {
    ctx.beginPath();
    ctx.moveTo(barrelStartX, -neckHalfH);
    ctx.quadraticCurveTo(
      midX,
      -barrelHalfH + bendOffset * 0.65,
      tipX - barrelHalfH,
      -barrelHalfH + bendOffset
    );
    ctx.arc(tipX - barrelHalfH, bendOffset, barrelHalfH, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(midX, barrelHalfH + bendOffset * 0.65, barrelStartX, neckHalfH);
    ctx.closePath();
  };

  ctx.save();
  traceBarrelPath();
  ctx.fillStyle = trackFill;
  ctx.fill();
  ctx.clip();

  const fillEndX = barrelStartX + barrelLen * clamp(progressFill, 0.25, 1);

  ctx.fillStyle = progFill;
  ctx.fillRect(
    barrelStartX - 6,
    -barrelHalfH - Math.abs(bendOffset) - 6,
    fillEndX - barrelStartX + 6,
    barrelHeight + Math.abs(bendOffset) * 2 + 12
  );

  // Two-tone cel top sheen band matching <sakuga-progress>
  ctx.fillStyle = sheenCol;
  ctx.beginPath();
  ctx.moveTo(barrelStartX - 4, -barrelHalfH - 4);
  ctx.lineTo(fillEndX, -barrelHalfH - 4);
  ctx.lineTo(fillEndX, -barrelHalfH + barrelHeight * 0.3 + bendOffset * 0.45);
  ctx.lineTo(barrelStartX - 4, -barrelHalfH + barrelHeight * 0.28);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(barrelStartX - 4, -barrelHalfH + barrelHeight * 0.28);
  ctx.quadraticCurveTo(
    (barrelStartX + fillEndX) * 0.5,
    -barrelHalfH + barrelHeight * 0.3 + bendOffset * 0.3,
    fillEndX,
    -barrelHalfH + barrelHeight * 0.3 + bendOffset * 0.55
  );
  ctx.stroke();

  // Diagonal white anime glint bars
  ctx.fillStyle = "#FFFFFF";
  const glintY = -barrelHalfH + barrelHeight * 0.42 + bendOffset * 0.22;
  for (let g = 0; g < 2; g++) {
    const gx = barrelStartX + 16 + g * 24;
    if (gx + 14 < fillEndX) {
      ctx.beginPath();
      ctx.moveTo(gx, glintY);
      ctx.lineTo(gx + 14, glintY);
      ctx.lineTo(gx + 9, glintY + barrelHeight * 0.24);
      ctx.lineTo(gx - 5, glintY + barrelHeight * 0.24);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (progressFill < 0.99) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(fillEndX, -barrelHalfH - Math.abs(bendOffset) - 4);
    ctx.lineTo(fillEndX, barrelHalfH + Math.abs(bendOffset) + 4);
    ctx.stroke();
  }

  ctx.restore();

  // Outer thick anime ink outline around barrel
  traceBarrelPath();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.stroke();

  // Collar ring connecting handle to barrel
  ctx.beginPath();
  ctx.roundRect(barrelStartX - 5, -neckHalfH - 1, 8, neckHalfH * 2 + 2, 3);
  ctx.fillStyle = sheenCol;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.stroke();

  // 3) Wrapped Luffy Anime Fingers & Knuckles OVER the handle
  if (drawFingerWrap) {
    const hs = Math.max(0.75, handScale);
    ctx.save();
    ctx.scale(hs, hs);

    const drawWrappedFist = (fx: number, fy: number, wF: number, hF: number) => {
      ctx.fillStyle = "#F1B789";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(fx - wF * 0.5, fy - hF * 0.5, wF, hF, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#CF875B";
      ctx.beginPath();
      ctx.roundRect(fx - wF * 0.4, fy + hF * 0.08, wF * 0.8, hF * 0.34, 3);
      ctx.fill();

      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        const lx = fx + i * (wF * 0.23);
        ctx.beginPath();
        ctx.moveTo(lx, fy - hF * 0.44);
        ctx.lineTo(lx, fy + hF * 0.44);
        ctx.stroke();
      }
    };

    drawWrappedFist(-6, 0, 15, 16);
    drawWrappedFist(9, -0.5, 16, 17);

    ctx.fillStyle = "#F1B789";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-2, -11, 14, 7, 3.5);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws the progress bar physically accordion-squishing from full width (360px)
 * down into legit baseball-bat length (~175px) as Luffy claps both palms inward.
 */
export function drawAccordionSquishBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  progressFill: number,
  squeezeIntensity: number,
  isDark = false
) {
  const ink = "#1B1136";
  const trackFill = isDark ? "#F5F2FF" : "#FFFFFF";
  const progFill = isDark ? "#F59E0B" : "#D91B7A";
  const sheenCol = isDark ? "#A855F7" : "#FBBF24";

  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const pleats = 6;
  const rippleAmp = squeezeIntensity * 7.5;

  ctx.save();
  ctx.translate(cx, cy);

  const traceWavyBar = () => {
    ctx.beginPath();
    ctx.moveTo(-halfW + halfH, -halfH);
    const segs = pleats * 2;
    const innerSpan = Math.max(8, width - height);
    for (let i = 1; i <= segs; i++) {
      const u = i / segs;
      const x = -innerSpan * 0.5 + u * innerSpan;
      const wave = i % 2 === 1 ? -rippleAmp : rippleAmp * 0.55;
      ctx.lineTo(x, -halfH + wave);
    }
    ctx.arc(halfW - halfH, 0, halfH, -Math.PI / 2, Math.PI / 2);
    for (let i = segs - 1; i >= 0; i--) {
      const u = i / segs;
      const x = -innerSpan * 0.5 + u * innerSpan;
      const wave = i % 2 === 1 ? rippleAmp : -rippleAmp * 0.55;
      ctx.lineTo(x, halfH + wave);
    }
    ctx.arc(-halfW + halfH, 0, halfH, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
  };

  ctx.save();
  traceWavyBar();
  ctx.fillStyle = trackFill;
  ctx.fill();
  ctx.clip();

  const fillW = width * clamp(progressFill, 0.25, 1);
  ctx.fillStyle = progFill;
  ctx.fillRect(-halfW - 4, -halfH - 12, fillW + 4, height + 24);

  ctx.fillStyle = sheenCol;
  ctx.fillRect(-halfW - 4, -halfH - 12, fillW + 4, height * 0.34 + 12);

  if (squeezeIntensity > 0.08) {
    ctx.strokeStyle = `rgba(27, 17, 54, ${(squeezeIntensity * 0.45).toFixed(2)})`;
    ctx.lineWidth = 2.5;
    for (let i = 1; i < pleats; i++) {
      const fx = lerp(-halfW + 18, halfW - 18, i / pleats);
      ctx.beginPath();
      ctx.moveTo(fx, -halfH - 6);
      ctx.lineTo(fx, halfH + 6);
      ctx.stroke();
    }
  }

  ctx.restore();

  traceWavyBar();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws outer-perimeter 60fps spinning golden figure-8 wheel speed arcs
 * and ground friction sparks around Luffy's Roadrunner feet.
 */
export function drawRoadrunnerWheelOverlay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  phase: number,
  intensity = 1,
  isDark = false
) {
  if (intensity <= 0.05 || rx < 8) return;
  const ink = isDark ? "#A855F7" : "#1B1136";

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = clamp(intensity);
  ctx.lineCap = "round";

  for (let side = 0; side < 2; side++) {
    const ox = side === 0 ? -rx * 0.44 : rx * 0.44;
    const dir = side === 0 ? 1 : -1;
    for (let ring = 0; ring < 3; ring++) {
      const a0 = phase * 22 * dir + ring * 2.15 + side * 1.1;
      const arcLen = 1.25 + (ring % 2) * 0.4;
      const rLoopX = rx * (0.64 + ring * 0.055);
      const rLoopY = ry * (1.02 + ring * 0.06);

      ctx.beginPath();
      ctx.ellipse(ox, 0, rLoopX, rLoopY, dir * 0.14, a0, a0 + arcLen);
      ctx.strokeStyle = ring === 0 ? "#FBBF24" : ring === 1 ? "#FFFFFF" : ink;
      ctx.lineWidth = ring === 2 ? 3 : 4.2;
      ctx.stroke();
    }
  }

  ctx.beginPath();
  ctx.moveTo(-rx * 0.95, ry * 0.92);
  ctx.lineTo(rx * 0.72, ry * 0.92);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  for (let s = 0; s < 6; s++) {
    const sp = (phase * 8.5 + s * 0.29) % 1;
    const sx = -rx * 0.48 - sp * rx * 1.45;
    const sy = ry * 0.84 - Math.sin(sp * Math.PI) * (20 + (s % 3) * 10);
    const len = (1 - sp) * 24;
    if (len < 3) continue;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - len, sy - len * 0.22);
    ctx.strokeStyle = s % 2 === 0 ? "#FBBF24" : isDark ? "#E9D5FF" : "#FFFFFF";
    ctx.lineWidth = (1 - sp) * 4.5 + 1.5;
    ctx.stroke();
  }

  ctx.restore();
}

const SMOKE_PUFF_LAYOUT: ReadonlyArray<readonly [number, number, number]> = [
  [0, -0.72, 0.36],
  [-0.28, -0.45, 0.26],
  [0.28, -0.45, 0.26],
  [0, -0.15, 0.34],
  [-0.34, 0.38, 0.42],
  [0.34, 0.38, 0.42],
  [0, 0.34, 0.32],
];

/**
 * Classic Chuck Jones Looney Tunes Luffy-shaped white dust silhouette
 * left hovering in place briefly after he rockets off at Mach 5.
 */
export function drawLuffySmokeSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  flipX: boolean,
  ageFrac: number,
  isDark = false
) {
  if (ageFrac <= 0 || ageFrac >= 1) return;
  const shrink = ageFrac < 0.55 ? 1 + ageFrac * 0.12 : Math.max(0.02, 1 - (ageFrac - 0.55) / 0.45);
  const ink = isDark ? "#A855F7" : "#1B1136";
  const fill = isDark ? "#EDE9FE" : "#FFFFFF";
  const shade = isDark ? "#C4B5FD" : "#E5DEFA";

  ctx.save();
  ctx.translate(x, y - ageFrac * 18);
  ctx.scale((flipX ? -1 : 1) * shrink, shrink);

  const s = size * 0.44;

  ctx.beginPath();
  for (let i = 0; i < SMOKE_PUFF_LAYOUT.length; i++) {
    const [fx, fy, fr] = SMOKE_PUFF_LAYOUT[i];
    const px = fx * s;
    const py = fy * s;
    const pr = fr * s;
    ctx.moveTo(px + pr + 4, py);
    ctx.arc(px, py, pr + 4, 0, Math.PI * 2);
  }
  ctx.fillStyle = ink;
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < SMOKE_PUFF_LAYOUT.length; i++) {
    const [fx, fy, fr] = SMOKE_PUFF_LAYOUT[i];
    const px = fx * s;
    const py = fy * s;
    const pr = fr * s;
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, Math.PI * 2);
  }
  ctx.fillStyle = shade;
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < SMOKE_PUFF_LAYOUT.length; i++) {
    const [fx, fy, fr] = SMOKE_PUFF_LAYOUT[i];
    const px = fx * s;
    const py = fy * s;
    const r2 = Math.max(2, fr * s - 5);
    ctx.moveTo(px + r2, py - 4);
    ctx.arc(px, py - 4, r2, 0, Math.PI * 2);
  }
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.restore();
}

/**
 * Draws crisp horizontal anime cel speed lines across the viewport.
 */
export function drawSpeedLinesOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: "horizontal" | "radial",
  intensity: number,
  phase: number,
  isDark = false,
  isCompact = false
) {
  if (intensity <= 0.04) return;
  ctx.save();
  ctx.globalAlpha = clamp(intensity);
  ctx.lineCap = "round";

  if (mode === "horizontal") {
    const count = isCompact ? 12 : 18;
    for (let i = 0; i < count; i++) {
      const y = ((i + 0.5) / count) * h + Math.sin(i * 3.1 + phase * 10) * 14;
      const segLen = lerp(120, 380, ((i * 37) % 10) / 10) * intensity;
      const xStart = ((phase * 2600 + i * 313) % (w + segLen * 2)) - segLen;
      ctx.beginPath();
      ctx.moveTo(xStart, y);
      ctx.lineTo(xStart + segLen, y);
      ctx.strokeStyle = i % 3 === 0 ? "#FBBF24" : isDark ? "#A855F7" : "#1B1136";
      ctx.lineWidth = i % 3 === 0 ? 5 : 3;
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Traces the puffy vertical cloud-wall boundary from (sweepX, -20) to (sweepX, h + 20),
 * closing around the right side of the viewport so both bgCanvas wipe and fxCanvas runway clip
 * share the exact same scalloped cloud contour.
 */
export function traceWindTunnelCloudEdge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sweepX: number,
  isCompact = false,
  padRight = 20
): void {
  const lobes = isCompact ? 7 : 10;
  const stepY = h / lobes;
  ctx.moveTo(w + padRight, -20);
  ctx.lineTo(sweepX, -20);
  for (let i = 0; i <= lobes; i++) {
    const y = i * stepY;
    const bulge = Math.sin(i * 1.7 + sweepX * 0.015) * 28 - 22;
    ctx.quadraticCurveTo(sweepX + bulge, y + stepY * 0.5, sweepX, y + stepY);
  }
  ctx.lineTo(w + padRight, h + 20);
  ctx.closePath();
}

/**
 * Puffy vertical cloud-wall wind-tunnel sweep following Luffy's horizontal peel-out.
 */
export function drawWindTunnelWipe(
  bgCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sweepX: number,
  isDark: boolean,
  isCompact = false
) {
  const bgCol = isDark ? "#08050E" : "#FCFBF8";
  const shade = isDark ? "#4C1D95" : "#D8CCF8";
  const ink = isDark ? "#A855F7" : "#1B1136";

  bgCtx.clearRect(0, 0, w, h);
  if (sweepX >= w + 140) return;

  const lobes = isCompact ? 7 : 10;
  const stepY = h / lobes;

  bgCtx.save();
  bgCtx.beginPath();
  traceWindTunnelCloudEdge(bgCtx, w, h, sweepX, isCompact, 20);
  bgCtx.fillStyle = bgCol;
  bgCtx.fill();

  bgCtx.beginPath();
  bgCtx.moveTo(sweepX, -20);
  for (let i = 0; i <= lobes; i++) {
    const y = i * stepY;
    const bulge = Math.sin(i * 1.7 + sweepX * 0.015) * 28 - 22;
    bgCtx.quadraticCurveTo(sweepX + bulge, y + stepY * 0.5, sweepX, y + stepY);
  }
  bgCtx.strokeStyle = shade;
  bgCtx.lineWidth = 26;
  bgCtx.stroke();
  bgCtx.strokeStyle = ink;
  bgCtx.lineWidth = 7;
  bgCtx.stroke();
  bgCtx.restore();
}
