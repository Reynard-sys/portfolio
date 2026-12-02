"use client";

export function clamp(v: number, a = 0, b = 1) {
  return Math.min(b, Math.max(a, v));
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

export function easeInCubic(t: number) {
  return t * t * t;
}

export function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutBack(t: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Draws Luffy's stretchy anime tan rubber arm (matching our Gear 5 sprites:
 * warm #F1B789 skin, #CF875B cel shadow, crisp #1B1136 anime ink outline, and a
 * proportional cartoon grabbing hand with thumb + fingers) with a wavy rubber-hose bend.
 */
export function drawLuffyStretchArm(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  bendY: number,
  thickness = 14
) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (dist < 6) return;

  const mx = (x0 + x1) * 0.5;
  const my = (y0 + y1) * 0.5 + bendY;
  const outline = Math.max(4.5, thickness * 0.36);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Outer crisp anime ink border
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx, my, x1, y1);
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = thickness + outline;
  ctx.stroke();

  // Warm tan cel shadow underside
  ctx.strokeStyle = "#CF875B";
  ctx.lineWidth = thickness;
  ctx.stroke();

  // Bright warm anime skin core shifted slightly upward
  ctx.beginPath();
  ctx.moveTo(x0, y0 - 1.5);
  ctx.quadraticCurveTo(mx, my - 2, x1, y1 - 1.5);
  ctx.strokeStyle = "#F1B789";
  ctx.lineWidth = thickness * 0.68;
  ctx.stroke();

  // Proportional anime grabbing hand at tip (palm + curled fingers + thumb)
  const ang = Math.atan2(y1 - my, x1 - mx);
  const s = thickness / 14;
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  ctx.scale(s, s);

  ctx.fillStyle = "#F1B789";
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = 3.2;

  // Thumb sticking up-forward
  ctx.beginPath();
  ctx.roundRect(-2, -16, 13, 8, 4);
  ctx.fill();
  ctx.stroke();

  // Compact rounded palm/fist grabbing tip
  ctx.beginPath();
  ctx.roundRect(-9, -11, 24, 22, 9);
  ctx.fill();
  ctx.stroke();

  // Cel shadow along lower edge of palm
  ctx.fillStyle = "#CF875B";
  ctx.beginPath();
  ctx.roundRect(-6, 3, 18, 6, 3);
  ctx.fill();

  // Crisp finger crease lines
  ctx.beginPath();
  ctx.moveTo(4, -6);
  ctx.lineTo(13, -6);
  ctx.moveTo(5, 0);
  ctx.lineTo(14, 0);
  ctx.moveTo(4, 6);
  ctx.lineTo(13, 6);
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws Luffy's stretchy rubber arm tube from a sleeve cuff out to an endcap wrist
 * (part 1 of the end-to-end bar squish depth sandwich, drawn behind the bar).
 */
export function drawLuffySquishArmTube(
  ctx: CanvasRenderingContext2D,
  cuffX: number,
  cuffY: number,
  wristX: number,
  wristY: number,
  side: -1 | 1,
  archDropY: number,
  thickness = 12
) {
  const dist = Math.hypot(wristX - cuffX, wristY - cuffY);
  if (dist < 4) return;

  const ctrlX = (cuffX + wristX) * 0.5 + side * 10;
  const ctrlY = Math.max(cuffY, wristY) + archDropY;
  const outline = Math.max(4.4, thickness * 0.44);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Crisp anime ink outline
  ctx.beginPath();
  ctx.moveTo(cuffX, cuffY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, wristX, wristY);
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = thickness + outline;
  ctx.stroke();

  // Warm tan cel shadow underside
  ctx.strokeStyle = "#CF875B";
  ctx.lineWidth = thickness;
  ctx.stroke();

  // Warm anime skin highlight core shifted slightly upward
  ctx.beginPath();
  ctx.moveTo(cuffX, cuffY - 1.4);
  ctx.quadraticCurveTo(ctrlX, ctrlY - 1.8, wristX, wristY - 1.4);
  ctx.strokeStyle = "#F1B789";
  ctx.lineWidth = thickness * 0.66;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws Luffy's open clamping palm + curled fingers gripping a progress-bar endcap
 * (`side = -1` for the left end pushing right, `side = 1` for the right end pushing left).
 * Drawn ON TOP of the accordion progress bar so his fingers visibly wrap around both ends!
 */
export function drawLuffySquishPalm(
  ctx: CanvasRenderingContext2D,
  endX: number,
  endY: number,
  side: -1 | 1,
  barHeight: number,
  scale = 1,
  squeezeIntensity = 0
) {
  const s = Math.max(0.75, scale);
  const palmH = Math.max(barHeight * 1.06, 42 * s);
  const halfH = palmH * 0.5;
  const palmW = 19 * s;

  ctx.save();
  ctx.translate(endX, endY);
  // Local coordinates: +X always points INWARD toward bar center, -X points OUTWARD toward wrist
  ctx.scale(side === -1 ? 1 : -1, 1);
  // Subtle inward compression tilt as Luffy pushes harder
  ctx.rotate(squeezeIntensity * 0.07);

  const ink = "#1B1136";
  const skin = "#F1B789";
  const shade = "#CF875B";

  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // 1) Outer palm heel bracing flush against the outer endcap curve
  ctx.beginPath();
  ctx.roundRect(-palmW * 0.9, -halfH * 0.98, palmW * 1.12, palmH * 0.98, 7.5 * s);
  ctx.fillStyle = skin;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3 * s;
  ctx.fill();
  ctx.stroke();

  // Cel shadow along lower outer palm heel
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.roundRect(-palmW * 0.76, halfH * 0.16, palmW * 0.84, halfH * 0.64, 3.5 * s);
  ctx.fill();

  // 2) Curled thumb hooking cleanly over the top shoulder of the bar endcap
  ctx.beginPath();
  ctx.roundRect(-4 * s, -halfH * 1.14, 15.5 * s, 9.5 * s, 4.8 * s);
  ctx.fillStyle = skin;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6 * s;
  ctx.fill();
  ctx.stroke();

  // 3) Four gripping fingertips wrapping over the front of the rounded bar endcap
  const fingerCount = 4;
  const fingerSpan = palmH * 0.8;
  const fingerStep = fingerSpan / fingerCount;
  const fingerH = fingerStep * 0.94;
  const startY = -fingerSpan * 0.5 + fingerStep * 0.5 + 2.5 * s;
  for (let i = 0; i < fingerCount; i++) {
    const fy = startY + i * fingerStep;
    const tipReach = (i === 1 || i === 2 ? 12.5 : i === 0 ? 11 : 10) * s;
    ctx.beginPath();
    ctx.roundRect(-4 * s, fy - fingerH * 0.48, tipReach + 4 * s, fingerH * 0.96, fingerH * 0.45);
    ctx.fillStyle = i === 3 ? shade : skin;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4 * s;
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws a spinning Looney Tunes Roadrunner figure-8 / tornado wheel of feet
 * underneath Luffy during excessive high-speed skids and dashes!
 */
export function drawRoadrunnerDustWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  phase: number,
  alpha = 1
) {
  if (radius < 4 || alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);

  for (let i = 0; i < 4; i++) {
    const a = phase + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.ellipse(
      Math.cos(a) * radius * 0.16,
      Math.sin(a) * radius * 0.1,
      radius * (0.92 - i * 0.14),
      radius * (0.58 - i * 0.08),
      a * 0.5,
      0,
      Math.PI * 1.45
    );
    ctx.strokeStyle = i % 2 === 0 ? "#1B1136" : "#F6BE95";
    ctx.lineWidth = i % 2 === 0 ? 5.5 : 8;
    ctx.lineCap = "round";
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a crisp two-tone anime bat swing smear arc (pure cel shading, zero blur).
 */
export function drawBatSwingSmear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAng: number,
  endAng: number,
  width: number,
  accentColor = "#FBBF24"
) {
  if (width <= 1) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAng, endAng);
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = width + 14;
  ctx.stroke();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = width * 0.34;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a cel-shaded classic cartoon 4-point *DING!* star twinkle (for deep-space home run!).
 */
export function drawCartoonStarDing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number
) {
  if (size < 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const q = size * 0.18;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(q, -q, size, 0);
  ctx.quadraticCurveTo(q, q, 0, size);
  ctx.quadraticCurveTo(-q, q, -size, 0);
  ctx.quadraticCurveTo(-q, -q, 0, -size);
  ctx.closePath();
  ctx.fillStyle = "#FBBF24";
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = 4;
  ctx.fill();
  ctx.stroke();

  // Inner bright white sparkle core
  const s2 = size * 0.52;
  const q2 = s2 * 0.18;
  ctx.beginPath();
  ctx.moveTo(0, -s2);
  ctx.quadraticCurveTo(q2, -q2, s2, 0);
  ctx.quadraticCurveTo(q2, q2, 0, s2);
  ctx.quadraticCurveTo(-q2, q2, -s2, 0);
  ctx.quadraticCurveTo(-q2, -q2, 0, -s2);
  ctx.closePath();
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a crisp two-tone anime cel-shaded Gear 5 Sakuga Swing Smear (multi-arm tan rubber
 * motion arcs + bold #1B1136 ink speed streaks + white/crimson-gold swing energy) right
 * across Luffy's swing plane during high-velocity contact frames.
 */
export function drawLuffySwingSmear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  progress: number,
  isDark = false
) {
  const intensity = Math.sin(clamp(progress) * Math.PI);
  if (intensity <= 0.05) return;

  ctx.save();
  ctx.lineCap = "round";

  const startA = -Math.PI * 0.98;
  const endA = -Math.PI * 0.08;

  // Outer sweeping crimson-magenta & gold sakuga smear ribbon
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.06, startA, endA);
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = (44 * intensity) + 12;
  ctx.stroke();

  ctx.strokeStyle = isDark ? "#F59E0B" : "#D91B7A";
  ctx.lineWidth = 44 * intensity;
  ctx.stroke();

  ctx.strokeStyle = "#FBBF24";
  ctx.lineWidth = 22 * intensity;
  ctx.stroke();

  // Inner tan rubber-arm smear arc (reads as Luffy's elastic arms whipping through space!)
  ctx.beginPath();
  ctx.arc(cx + 12, cy + 8, radius * 0.62, startA + 0.14, endA - 0.08);
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = (24 * intensity) + 9;
  ctx.stroke();

  ctx.strokeStyle = "#F6BE95";
  ctx.lineWidth = 24 * intensity;
  ctx.stroke();

  // Crisp white anime highlight flash arc
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.02, startA + 0.25, endA - 0.04);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 9 * intensity;
  ctx.stroke();

  // Sharp anime ink speed needles radiating along the swing tangent
  for (let i = 0; i < 6; i++) {
    const a = lerp(startA + 0.18, endA - 0.1, i / 5);
    const rIn = radius * (0.72 + (i % 2) * 0.16);
    const rOut = radius * (1.26 + (i % 3) * 0.08);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.lineTo(cx + Math.cos(a - 0.08) * rOut, cy + Math.sin(a - 0.08) * rOut);
    ctx.strokeStyle = i % 2 === 0 ? "#1B1136" : "#FFFFFF";
    ctx.lineWidth = 4.5 * intensity;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws a cel-shaded Gear 5 Hagoromo smoke puff (two flat tones + crisp ink outline).
 * Leaves cleanly by shrinking radius to 0 rather than fading opacity.
 */
export function drawCelCloudPuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  isDark = false
) {
  if (radius < 2.5) return;
  ctx.save();
  ctx.translate(x, y);
  const ink = isDark ? "#A855F7" : "#1B1136";
  const fill = "#FFFFFF";
  const shade = isDark ? "#DDD6FE" : "#E5DEFA";

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.arc(-radius * 0.58, radius * 0.16, radius * 0.68, 0, Math.PI * 2);
  ctx.arc(radius * 0.58, radius * 0.14, radius * 0.64, 0, Math.PI * 2);
  ctx.fillStyle = ink;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, radius - 3.5), 0, Math.PI * 2);
  ctx.arc(-radius * 0.58, radius * 0.16, Math.max(1, radius * 0.68 - 3.5), 0, Math.PI * 2);
  ctx.arc(radius * 0.58, radius * 0.14, Math.max(1, radius * 0.64 - 3.5), 0, Math.PI * 2);
  ctx.fillStyle = shade;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, -radius * 0.1, Math.max(1, radius - 6), 0, Math.PI * 2);
  ctx.arc(-radius * 0.54, radius * 0.06, Math.max(1, radius * 0.6 - 5), 0, Math.PI * 2);
  ctx.arc(radius * 0.54, radius * 0.04, Math.max(1, radius * 0.56 - 5), 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.restore();
}
