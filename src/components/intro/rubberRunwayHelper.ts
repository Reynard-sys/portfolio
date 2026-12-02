"use client";

import { clamp, lerp } from "./toonHelpers";

export interface ProgressToRunwayOptions {
  viewportW: number;
  barCenterX: number;
  barCenterY: number;
  barW: number;
  barH: number;
  progressFill: number;
  /** 0 = normal 40px pill, 1 = flattened 11px pancake dough */
  squashFrac: number;
  /** Vertical dip during Luffy's impact squash */
  dipY: number;
  /** 0 = squashed flat bar, 1 = full-width 2.5D marathon running track */
  runwayFrac: number;
  /** Checkered START line X coordinate (placed right in front of Luffy's toes) */
  startLineX: number;
  /** X coordinate where Luffy's feet are churning the rubber track (defaults to startLineX) */
  footX?: number;
  /** Elapsed time in seconds for traveling leftward rubber waves */
  elapsedSec: number;
  /** Base amplitude (px) of leftward-rolling Gear 5 rubber waves (grows progressively bigger further left!) */
  waveAmp?: number;
  /** Speed (rad/s) of leftward-traveling rubber waves */
  waveSpeed?: number;
  /** Spatial frequency (rad/px) of rubber waves */
  waveFreq?: number;
  /** Horizontal rubber surface drag (px) pulling lane lines & START line leftward under Luffy's feet */
  dragPx?: number;
  /** 0..1 subtle volume-preserving taffy-stretch ahead of Luffy's feet */
  taffyStretch?: number;
  /** Twin scorched skid-track end X during Beat 4 Mach-5 dash */
  skidEndX?: number | null;
  /** Left clip X for Beat 4 wind-tunnel wipe so runway vanishes cleanly behind the cloud curtain */
  clipLeftX?: number | null;
  isDark?: boolean;
}

/**
 * Seamlessly morphs the loading progress bar pill -> flat squashed pancake dough ->
 * full-width 2.5D cel-shaded Awakened Rubber Marathon Running Track!
 *
 * When Luffy charges his sprint on Lane 2, his churning sandals drag the track surface
 * leftward and launch rolling Gear 5 rubber waves that GROW PROGRESSIVELY BIGGER the
 * farther left they travel (tight ripples at his heels -> towering rubber billows off the left edge),
 * lifting cleanly above the resting cel ground shadow.
 */
export function drawProgressToRunway(
  ctx: CanvasRenderingContext2D,
  opts: ProgressToRunwayOptions
) {
  const {
    viewportW,
    barCenterX,
    barCenterY,
    barW,
    barH,
    progressFill,
    squashFrac,
    dipY,
    runwayFrac,
    startLineX,
    footX = startLineX,
    elapsedSec,
    waveAmp = 0,
    waveSpeed = 20,
    waveFreq = 0.042,
    dragPx = 0,
    taffyStretch = 0,
    skidEndX = null,
    clipLeftX = null,
    isDark = false,
  } = opts;

  if (clipLeftX !== null && clipLeftX >= viewportW + 60) return;

  const ink = isDark ? "#A855F7" : "#1B1136";
  const darkInk = "#1B1136";
  const celShadow = isDark ? "#4C1D95" : "#C4B5FD";
  const trackWhite = isDark ? "#F5F2FF" : "#FFFFFF";
  const barProgFill = isDark ? "#F59E0B" : "#D91B7A";
  const barSheen = isDark ? "#A855F7" : "#FBBF24";

  // Marathon track two-tone cel palette (Dawn = Olympic terracotta-crimson, Eclipse = Abyssal plum + Gold)
  const laneTopCol = isDark ? "#26143B" : "#E0455A";
  const laneMidCol = isDark ? "#2F184A" : "#E85266";
  const laneBotCol = isDark ? "#1E0F30" : "#C93349";
  const curbLipCol = isDark ? "#3B1764" : "#881337";
  const laneLineCol = isDark ? "#F59E0B" : "#FFFFFF";
  const laneEdgeCol = isDark ? "#F5F2FF" : "#FFFFFF";

  ctx.save();
  if (clipLeftX !== null) {
    ctx.beginPath();
    ctx.rect(clipLeftX, 0, viewportW - clipLeftX + 140, 4000);
    ctx.clip();
  }

  // ── PHASE A: PROGRESS BAR PILL -> FLAT PANCAKE SQUASH ──
  if (runwayFrac <= 0.01) {
    const sq = clamp(squashFrac, 0, 1);
    const curW = lerp(barW, barW * 1.44, sq);
    const curH = lerp(barH, 11, sq);
    const rx = curH * 0.5;
    const x0 = barCenterX - curW * 0.5;
    const y0 = barCenterY + dipY - curH * 0.5;
    const shOff = lerp(6, 2, sq);

    ctx.beginPath();
    ctx.roundRect(x0 + shOff, y0 + shOff, curW, curH, rx);
    ctx.fillStyle = celShadow;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0, y0, curW, curH, rx);
    ctx.fillStyle = trackWhite;
    ctx.fill();
    ctx.clip();

    const fillW = curW * clamp(progressFill, 0.05, 1);
    ctx.fillStyle = barProgFill;
    ctx.fillRect(x0, y0, fillW, curH);

    const sheenH = Math.max(2.5, curH * 0.25);
    ctx.fillStyle = barSheen;
    ctx.fillRect(x0, y0, fillW, sheenH);

    ctx.strokeStyle = darkInk;
    ctx.lineWidth = Math.max(1.5, lerp(2.2, 1.2, sq));
    ctx.beginPath();
    ctx.moveTo(x0, y0 + sheenH);
    ctx.lineTo(x0 + fillW, y0 + sheenH);
    ctx.stroke();

    if (progressFill < 0.99) {
      ctx.strokeStyle = darkInk;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x0 + fillW, y0);
      ctx.lineTo(x0 + fillW, y0 + curH);
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.roundRect(x0, y0, curW, curH, rx);
    ctx.strokeStyle = darkInk;
    ctx.lineWidth = 4;
    ctx.stroke();

    if (sq > 0.35) {
      const strain = (sq - 0.35) / 0.65;
      ctx.strokeStyle = darkInk;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (const side of [-1, 1] as const) {
        const ex = side === -1 ? x0 - 6 : x0 + curW + 6;
        const cy = y0 + curH * 0.5;
        for (let i = -1; i <= 1; i++) {
          const ang = i * 0.42;
          const r0 = 4;
          const r1 = 4 + 14 * strain;
          ctx.beginPath();
          ctx.moveTo(ex + side * Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
          ctx.lineTo(ex + side * Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
    return;
  }

  // ── PHASE B: FLATTENED BAR -> FULL-WIDTH 2.5D AWAKENED RUBBER MARATHON RUNWAY ──
  const rf = clamp(runwayFrac, 0, 1);
  const widthT = clamp(rf * 1.22, 0, 1);
  const openT = clamp((rf - 0.12) / 0.88, 0, 1);

  const startW = barW * 1.44;
  const fullW = viewportW + 100;
  const curW = lerp(startW, fullW, widthT);
  const leftX = lerp(barCenterX - startW * 0.5, -50, widthT);
  const rightX = leftX + curW;

  const targetTrackH = viewportW < 500 ? 52 : 64;
  const baseTrackH = lerp(11, targetTrackH, openT);
  const baseRunwayCY = barCenterY + lerp(dipY, 10, rf);
  const lipH = lerp(2, 9.5, openT);
  const cornerR = lerp(5.5, 0, widthT);

  const waveOriginX = footX + 10;
  const leftSpan = Math.max(180, waveOriginX);

  /**
   * Computes leftward-growing wave amplification factor:
   * Small snappy ripples right behind Luffy's sandals -> progressively BIGGER towering
   * rubber billows as they roll farther toward the left edge of the screen!
   */
  const getLeftGrowth = (d: number) => {
    const rise = clamp(d / 28, 0, 1);
    const farLeftT = clamp(d / leftSpan, 0, 1);
    // Scales from 0.34x right behind his heels up to 1.95x at the far left edge!
    return rise * lerp(0.34, 1.95, Math.pow(farLeftT, 0.88));
  };

  // Continuous Gear 5 Rubber Track Vertical Displacement
  const sampleCenterY = (x: number): number => {
    let dy = 0;

    if (waveAmp > 0.4 && widthT > 0.8) {
      const d = waveOriginX - x;
      if (d > -42) {
        if (d < 0) {
          // Subtle sympathetic dip right under Luffy's planted hands
          const frontEnv = clamp(1 + d / 42);
          dy += frontEnv * waveAmp * 0.12 * Math.sin(elapsedSec * waveSpeed * 0.8);
        } else {
          const grow = getLeftGrowth(d);
          // Traveling leftward phase (crests propagate away from Luffy's sandals toward the left!)
          const p = d * waveFreq - elapsedSec * waveSpeed;
          // Asymmetric cartoon rubber wave crest (rounded billowing peaks, snappy troughs)
          const asymWave = Math.sin(p) + 0.28 * Math.sin(2 * p - 0.45);
          // Billows predominantly UPWARD off the ground, growing taller the farther left it goes!
          dy -= grow * waveAmp * (0.42 + 0.58 * asymWave);
        }
      }
    }

    if (taffyStretch > 0.02 && x > footX) {
      const u = clamp((x - footX) / Math.max(180, viewportW - footX));
      dy += Math.sin(u * Math.PI) * 5 * taffyStretch;
    }

    return baseRunwayCY + dy;
  };

  // Volume-preserving local track thickness (swells slightly on big far-left billows, thins ahead!)
  const sampleTrackH = (x: number): number => {
    let hMul = 1;
    if (taffyStretch > 0.01 && widthT > 0.8 && x > footX) {
      const u = clamp((x - footX) / Math.max(160, viewportW * 0.42));
      hMul *= lerp(1, 0.72, Math.sin(u * Math.PI * 0.85) * taffyStretch);
    }
    if (waveAmp > 1 && x < waveOriginX) {
      const d = waveOriginX - x;
      const p = d * waveFreq - elapsedSec * waveSpeed;
      const grow = getLeftGrowth(d);
      hMul *= 1 + Math.sin(p) * 0.075 * grow * clamp(waveAmp / 42);
    }
    return baseTrackH * hMul;
  };

  // Horizontal surface drag: shifts painted lane dashes & checkered START line leftward under Luffy's feet
  const mapPaintedX = (restX: number): number => {
    if (Math.abs(dragPx) < 0.25) return restX;
    const dist = restX - footX;
    if (dist <= 0) {
      const env = Math.exp(dist / Math.max(240, viewportW * 0.42));
      return restX - dragPx * env;
    }
    const env = Math.exp(-dist / Math.max(260, viewportW * 0.45));
    return restX - dragPx * env;
  };

  const sampleBandY = (x: number, laneFrac: number) => {
    const cy = sampleCenterY(x);
    const th = sampleTrackH(x);
    return cy - th * 0.5 + th * laneFrac;
  };

  // Pre-sample 80 horizontal vertices for ultra-smooth large rubber waves
  const N = 80;
  const xs = new Float32Array(N + 1);
  const topYs = new Float32Array(N + 1);
  const l1Ys = new Float32Array(N + 1);
  const l2Ys = new Float32Array(N + 1);
  const botYs = new Float32Array(N + 1);

  for (let i = 0; i <= N; i++) {
    const x = lerp(leftX, rightX, i / N);
    const cy = sampleCenterY(x);
    const th = sampleTrackH(x);
    xs[i] = x;
    topYs[i] = cy - th * 0.5;
    l1Ys[i] = cy - th * 0.5 + th * 0.28;
    l2Ys[i] = cy - th * 0.5 + th * 0.62;
    botYs[i] = cy + th * 0.5;
  }

  const traceBandPoly = (upper: Float32Array, lower: Float32Array, upperOff = 0, lowerOff = 0) => {
    ctx.beginPath();
    if (cornerR > 0.5 && waveAmp < 1) {
      ctx.roundRect(
        leftX,
        upper[0] + upperOff,
        curW,
        lower[0] + lowerOff - (upper[0] + upperOff),
        cornerR
      );
      return;
    }
    for (let i = 0; i <= N; i++) {
      if (i === 0) ctx.moveTo(xs[i], upper[i] + upperOff);
      else ctx.lineTo(xs[i], upper[i] + upperOff);
    }
    for (let i = N; i >= 0; i--) {
      ctx.lineTo(xs[i], lower[i] + lowerOff);
    }
    ctx.closePath();
  };

  // 1) 3D Floor-Separation Cel Shadow (stays anchored near the floor while huge left waves rise high!)
  if (openT > 0.05) {
    const restBotY = baseRunwayCY + baseTrackH * 0.5;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const liftAmt = Math.max(0, restBotY - botYs[i]);
      const shTop = restBotY + lipH - liftAmt * 0.1;
      if (i === 0) ctx.moveTo(xs[i], shTop);
      else ctx.lineTo(xs[i], shTop);
    }
    for (let i = N; i >= 0; i--) {
      const liftAmt = Math.max(0, restBotY - botYs[i]);
      const shThick = Math.max(2.2, lerp(2, 7.5, openT) * (1 - clamp(liftAmt / 120) * 0.52));
      const shBot = restBotY + lipH - liftAmt * 0.1 + shThick;
      ctx.lineTo(xs[i], shBot);
    }
    ctx.closePath();
    ctx.fillStyle = celShadow;
    ctx.fill();
  }

  // 2) 3D Cel Front Curb Lip following the growing rubber wave
  if (lipH > 1.5) {
    traceBandPoly(botYs, botYs, -1, lipH);
    ctx.fillStyle = curbLipCol;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  // 3) Main 3-Lane Marathon Track Surface
  ctx.save();
  traceBandPoly(topYs, botYs);
  ctx.fillStyle = laneMidCol;
  ctx.fill();
  ctx.clip();

  traceBandPoly(topYs, l1Ys, -6, 0);
  ctx.fillStyle = laneTopCol;
  ctx.fill();

  traceBandPoly(l2Ys, botYs, 0, 6);
  ctx.fillStyle = laneBotCol;
  ctx.fill();

  // Brief early morph-blend carryover of the original progress bar's white right section
  if (rf < 0.45) {
    const remFrac = 1 - rf / 0.45;
    const splitX = leftX + curW * lerp(progressFill, 1, rf / 0.45);
    ctx.fillStyle = trackWhite;
    ctx.fillRect(splitX, baseRunwayCY - targetTrackH * 2, rightX - splitX + 20, targetTrackH * 4);
    if (remFrac > 0.1) {
      ctx.strokeStyle = darkInk;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(splitX, sampleBandY(splitX, 0));
      ctx.lineTo(splitX, sampleBandY(splitX, 1));
      ctx.stroke();
    }
  }

  // 4) Painted Marathon Track Markings riding directly on the growing rubber waves & stretch UV
  const markT = clamp((rf - 0.22) / 0.62, 0, 1);
  if (markT > 0.04) {
    ctx.strokeStyle = laneEdgeCol;
    ctx.lineWidth = Math.max(2, baseTrackH * 0.055) * markT;
    ctx.lineJoin = "round";
    for (const frac of [0.08, 0.92]) {
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const y = lerp(topYs[i], botYs[i], frac);
        if (i === 0) ctx.moveTo(xs[i], y);
        else ctx.lineTo(xs[i], y);
      }
      ctx.stroke();
    }

    // Two painted dashed lane dividers plotted in rubber-UV space
    ctx.strokeStyle = laneLineCol;
    ctx.lineWidth = Math.max(2, baseTrackH * 0.05) * markT;
    ctx.lineCap = "round";
    const dashStep = 44;
    const dashLen = 26;
    const startRestX = leftX - 40;
    const endRestX = rightX + 120;
    for (const laneFrac of [0.28, 0.62]) {
      for (let rx = startRestX; rx < endRestX; rx += dashStep) {
        const xA = mapPaintedX(rx);
        const xB = mapPaintedX(rx + dashLen);
        if (xB < leftX - 10 || xA > rightX + 10) continue;
        const xMid = (xA + xB) * 0.5;
        ctx.beginPath();
        ctx.moveTo(xA, sampleBandY(xA, laneFrac));
        ctx.quadraticCurveTo(xMid, sampleBandY(xMid, laneFrac), xB, sampleBandY(xB, laneFrac));
        ctx.stroke();
      }
    }

    // Slanted 2.5D Checkered START Line (drags & bends with the rubber track!)
    const restLineX = startLineX + 28;
    const checkerCols = 2;
    const checkerRows = 6;
    const cellW = 7.5;

    for (let r = 0; r < checkerRows; r++) {
      const fA = r / checkerRows;
      const fB = (r + 1) / checkerRows;
      for (let c = 0; c < checkerCols; c++) {
        const slantA = fA * baseTrackH * 0.36;
        const slantB = fB * baseTrackH * 0.36;
        const xTL = mapPaintedX(restLineX + slantA + c * cellW);
        const xTR = mapPaintedX(restLineX + slantA + (c + 1) * cellW);
        const xBR = mapPaintedX(restLineX + slantB + (c + 1) * cellW);
        const xBL = mapPaintedX(restLineX + slantB + c * cellW);
        ctx.beginPath();
        ctx.moveTo(xTL, sampleBandY(xTL, fA));
        ctx.lineTo(xTR, sampleBandY(xTR, fA));
        ctx.lineTo(xBR, sampleBandY(xBR, fB));
        ctx.lineTo(xBL, sampleBandY(xBL, fB));
        ctx.closePath();
        ctx.fillStyle = (r + c) % 2 === 0 ? "#FFFFFF" : "#1B1136";
        ctx.fill();
      }
    }

    // Bold Painted Lane Numbers ("1", "2", "3") riding the wave right behind the START line
    if (markT > 0.35 && baseTrackH > 32) {
      const numScale = clamp((markT - 0.35) / 0.65);
      const lanes = [
        { label: "1", f: 0.14, xOff: -26, sz: baseTrackH * 0.19 },
        { label: "2", f: 0.45, xOff: -20, sz: baseTrackH * 0.22 },
        { label: "3", f: 0.8, xOff: -12, sz: baseTrackH * 0.24 },
      ];
      ctx.save();
      ctx.fillStyle = laneEdgeCol;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const l of lanes) {
        const px = mapPaintedX(restLineX + l.xOff);
        const py = sampleBandY(px, l.f) + 1;
        const slope = Math.atan2(sampleBandY(px + 8, l.f) - sampleBandY(px - 8, l.f), 16);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(slope);
        ctx.transform(1, 0, 0.34, numScale, 0, 0);
        ctx.font = `900 ${Math.round(l.sz)}px "JetBrains Mono", monospace`;
        ctx.fillText(l.label, 0, 0);
        ctx.restore();
      }

      // Forward marathon sprint chevrons (>>>) down Lane 2
      const chevSpacing = Math.max(92, viewportW * 0.12);
      ctx.strokeStyle = isDark ? "#F59E0B" : "rgba(255, 255, 255, 0.9)";
      ctx.lineWidth = 3.2 * numScale;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let restCx = restLineX + 68; restCx < rightX + 80; restCx += chevSpacing) {
        for (let c = 0; c < 2; c++) {
          const rx = restCx + c * 11;
          const xTip = mapPaintedX(rx + 3);
          const xTail = mapPaintedX(rx - 6);
          if (xTip < leftX || xTail > rightX + 10) continue;
          const yTip = sampleBandY(xTip, 0.45);
          const yTailTop = sampleBandY(xTail, 0.45) - 6 * numScale;
          const yTailBot = sampleBandY(xTail, 0.45) + 6 * numScale;
          ctx.beginPath();
          ctx.moveTo(xTail, yTailTop);
          ctx.lineTo(xTip, yTip);
          ctx.lineTo(xTail, yTailBot);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Cel rubber-fold tension crease arcs along each leftward-growing wave crest
    if (waveAmp > 4) {
      const wavelength = (Math.PI * 2) / waveFreq;
      const offsetShift = ((elapsedSec * waveSpeed) / waveFreq) % wavelength;
      ctx.strokeStyle = darkInk;
      ctx.lineCap = "round";
      for (let k = 0; k < 8; k++) {
        const crestX = footX - 18 - offsetShift - k * wavelength;
        if (crestX < leftX + 12 || crestX > footX - 4) continue;
        const d = waveOriginX - crestX;
        const grow = getLeftGrowth(d);
        ctx.lineWidth = clamp(2.0 + grow * 1.4, 2.0, 4.2);
        const bend = 8 + grow * 7;
        const yT = sampleBandY(crestX, 0.12);
        const yM = sampleBandY(crestX - bend * 0.6, 0.5);
        const yB = sampleBandY(crestX + 3, 0.88);
        ctx.beginPath();
        ctx.moveTo(crestX, yT);
        ctx.quadraticCurveTo(crestX - bend, yM, crestX + 3, yB);
        ctx.stroke();
      }
    }

    // Twin scorched Mach-5 marathon skid streaks riding right along Lane 2
    if (skidEndX !== null && skidEndX > startLineX - 10) {
      const s0 = Math.max(leftX, mapPaintedX(startLineX - 16));
      const s1 = Math.min(rightX, skidEndX);
      const skidSteps = 24;
      for (const laneF of [0.38, 0.52]) {
        ctx.beginPath();
        for (let i = 0; i <= skidSteps; i++) {
          const sx = lerp(s0, s1, i / skidSteps);
          const sy = sampleBandY(sx, laneF);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = darkInk;
        ctx.lineWidth = 6.5;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.strokeStyle = "#FBBF24";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }

  ctx.restore();

  // 5) Crisp outer top & bottom manga ink borders around the rubber runway
  traceBandPoly(topYs, botYs);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.restore();
}
