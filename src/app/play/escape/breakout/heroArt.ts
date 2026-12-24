import { pool, sailor, type PrisonArt } from "../prisonArt";
import { paintCel } from "../gearFive";
import { heroCels } from "../heroCels";
import { dot, type Pen } from "../cel";
import { drawGlint } from "./atmosphere";
import { world } from "./world";
import { clamp, SPARK, type Run } from "./run";

const gold = "#ffdc87",
  mint = "#89ffdc";

function line(c: Pen, x: number, y: number, x2: number, y2: number, color: string, w = 2) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.stroke();
}
export function drawSparks(c: Pen, g: Run) {
  for (const s of g.sparks) {
    const u = s.life / SPARK;
    const reach = (46 + (1 - u) * 58) * s.size;
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.angle + Math.PI / 2);
    c.globalCompositeOperation = "lighter";
    pool(c, 0, 0, 62 * s.size, 62 * s.size, s.color + "66");
    for (const [turn, long, thick, tint] of [
      [0, 1, 9, s.color], [0, 0.8, 4, "#ffffff"], [Math.PI / 2, 0.42, 7, s.color],
      [0.6, 0.55, 4, s.color], [-0.6, 0.55, 4, s.color],
    ] as const) {
      c.save();
      c.rotate(turn);
      c.fillStyle = tint;
      c.beginPath();
      c.moveTo(-reach * long, 0);
      c.lineTo(0, -thick * u);
      c.lineTo(reach * long, 0);
      c.lineTo(0, thick * u);
      c.fill();
      c.restore();
    }
    c.restore();
  }
}

function drawSoarChargeAura(c: Pen, g: Run, t: number, reduce: boolean) {
  const u = clamp(g.soarCharge / 0.22, 0, 1);
  const reach = 140 + u * 290;
  c.save();

  // Rising golden charge glow centered on boots
  c.save();
  c.globalAlpha = 0.28 + u * 0.44;
  pool(c, 0, -6, 62 + u * 24, 34 + u * 16, "#ffe080ff");
  c.globalAlpha = 0.18 + u * 0.26;
  pool(c, 0, -34, 48 + u * 28, 86 + u * 44, "#ffeeb2ff");
  c.restore();

  // Taut, shimmering golden-white silk threads streaming vertically UPWARD toward the ceiling
  const strands = [-22, -11, -3, 5, 13, 22];
  for (let i = 0; i < strands.length; i++) {
    const sx = strands[i] * (1 - u * 0.34);
    const vib = reduce ? 0 : Math.sin(t * 62 + i * 1.9) * (1.2 + u * 2.2);
    const topY = -reach * (0.72 + (i % 3) * 0.14);
    const sg = c.createLinearGradient(0, -4, 0, topY);
    sg.addColorStop(0, `rgba(255, 250, 224, ${(0.65 + u * 0.35).toFixed(2)})`);
    sg.addColorStop(0.55, `rgba(255, 218, 112, ${(0.45 + u * 0.35).toFixed(2)})`);
    sg.addColorStop(1, "rgba(255, 240, 180, 0)");

    c.strokeStyle = sg;
    c.lineWidth = (i === 2 || i === 3 ? 2.6 : 1.7) * (0.75 + u * 0.45);
    c.beginPath();
    c.moveTo(sx, -4);
    c.quadraticCurveTo(sx + vib, topY * 0.48, sx * 0.55, topY);
    c.stroke();

    // Bright white silk core on center strands
    if (i === 1 || i === 2 || i === 3 || i === 4) {
      c.strokeStyle = `rgba(255, 255, 244, ${(0.42 + u * 0.45).toFixed(2)})`;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(sx, -6);
      c.lineTo(sx * 0.55 + vib * 0.3, topY * 0.8);
      c.stroke();
    }
  }

  // Ascending luminous sparks racing up the taut silk threads
  if (!reduce) {
    for (let i = 0; i < 6; i++) {
      const f = (t * 4.6 + i * 0.17) % 1;
      const sx = strands[i] * (1 - u * 0.34) * (1 - f * 0.38);
      const sy = -10 - f * reach * 0.72;
      dot(c, sx, sy, 1.8 + u * 1.1, i % 2 === 0 ? "#fffbe6" : "#ffd86b");
    }
  }

  // Contracting golden energy ring tightening around the hero's boots (radius 76 -> 20)
  const ringR = 76 - u * 56;
  c.save();
  c.translate(0, -4);
  c.scale(1, 0.3);
  c.strokeStyle = `rgba(255, 224, 128, ${(0.45 + u * 0.52).toFixed(2)})`;
  c.lineWidth = 4 + u * 5;
  c.beginPath();
  c.arc(0, 0, ringR, 0, Math.PI * 2);
  c.stroke();

  c.strokeStyle = "#fffdf0";
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(0, 0, ringR * 0.78, 0, Math.PI * 2);
  c.stroke();
  c.restore();

  c.restore();
}

function drawSoarAura(c: Pen, g: Run, t: number, reduce: boolean) {
  c.save();
  // Vertical spear-tip light trail slicing upward
  const sg = c.createLinearGradient(0, -130, 0, 110);
  sg.addColorStop(0, "rgba(255, 252, 224, 0)");
  sg.addColorStop(0.28, "rgba(255, 246, 188, 0.56)");
  sg.addColorStop(0.68, "rgba(255, 206, 86, 0.28)");
  sg.addColorStop(1, "rgba(255, 190, 68, 0)");
  c.fillStyle = sg;
  c.beginPath();
  c.moveTo(0, -128);
  c.quadraticCurveTo(38, -58, 30, 108);
  c.lineTo(-30, 108);
  c.quadraticCurveTo(-38, -58, 0, -128);
  c.closePath();
  c.fill();

  pool(c, 0, -34, 96, 128, "#ffe88e66");

  // Outer golden needle-cone aura
  c.strokeStyle = "#fff8d6";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-28, -4);
  c.quadraticCurveTo(-18, -74, 0, -104);
  c.quadraticCurveTo(18, -74, 28, -4);
  c.stroke();

  // Ascending spiraling golden-white silk ribbons trailing behind the rocket ascent
  for (let r = 0; r < 3; r++) {
    const phase = (r * Math.PI * 2) / 3;
    c.strokeStyle = r === 0 ? "#fffbe6" : "#ffda74";
    c.lineWidth = r === 0 ? 3 : 2.1;
    c.beginPath();
    for (let y = -58; y <= 116; y += 10) {
      const u = (y + 58) / 174;
      const rx = Math.sin(y * 0.065 + (reduce ? 0 : t * 18) + phase) * (16 + u * 26);
      if (y === -58) c.moveTo(rx, y);
      else c.lineTo(rx, y);
    }
    c.stroke();
  }
  c.restore();
}

export function drawHero(c: Pen, g: Run, a: PrisonArt, t: number, reduce: boolean) {
  c.save();
  const leap = g.ending ? clamp((2.9 - g.ending) / 1.7, 0, 1) : 0;
  if (g.ending && g.trueEnding) {
    const m = world.metrics;
    for (let j = 0; j < 6; j++)
      sailor(c, a, j, clamp(g.x - 210 + j * 85, m.gatesPierX1 + j * 72, m.gatesPierX2), m.gatesFloorY, 69);
  }
  c.translate(g.x + leap * 250, g.y + (reduce ? 0 : g.climb) - Math.sin(leap * Math.PI) * 245 - leap * 75);
  if (leap >= 1) c.globalAlpha = 0;
  if (g.dash)
    for (let j = 0; j < 8; j++)
      line(
        c,
        -g.dashDir * 16,
        -j * 7,
        -g.dashDir * (86 + (j % 3) * 31),
        -j * 7,
        g.fruit.color + "bd",
        2,
      );
  if (g.crest === "Gear 5")
    for (let j = 0; j < 6; j++)
      dot(c, Math.sin(j * 7 + t * 3) * 40, -36 + Math.cos(j * 7 + t * 3) * 42, 3, "#fff6dd");
  if (g.onGround) pool(c, 0, -2, 50, 10, "#000013dd");
  if (g.focus || g.charge > 0.54 || g.crest === "Gear 5")
    pool(c, 0, -37, 83, 97, g.focus ? "#67ffcebd" : g.fruit.color + "a4");
  if (g.soarCharge > 0 && g.soar <= 0) drawSoarChargeAura(c, g, t, reduce);
  if (g.soar > 0) drawSoarAura(c, g, t, reduce);
  if (g.invuln && g.hurt) c.globalAlpha = 0.6;

  // Visual-only Motion Lean + Squash & Stretch keeping feet strictly anchored at (0, 0)!
  const dir = g.swing ? g.strike : g.claw ? g.claw.dir : g.face;
  if (!reduce) {
    c.rotate(g.tilt);
    c.scale(g.scaleX, g.scaleY);
  }
  c.scale(dir, 1);

  let sheet: keyof typeof heroCels = "ready",
    i = Math.floor(t * 9) % 12,
    h = 77,
    lift = 0,
    shift = 0;
  if (g.hurt) {
    sheet = "guard";
    i = 6;
  } else if (g.parry) {
    sheet = "guard";
    i = 1;
  } else if (leap > 0) {
    sheet = "jump";
    i = 4;
  } else if (g.soar > 0) {
    sheet = "jump";
    i = 2;
    h = 84;
  } else if (g.claw) {
    sheet = "dash";
    i = 2;
    h = 52;
  } else if (g.climb > 4) {
    sheet = "jump";
    i = 10;
    h = 56;
  } else if (g.dash || g.dive) {
    sheet = "dash";
    i = g.dive ? 10 : 2;
    h = g.dive ? 83 : 50;
  } else if (g.swing) {
    sheet = g.aim ? "vertical" : g.onGround && g.vx && !g.strong ? "rush" : "reach";
    const follow = !reduce && g.swing < 0.12 ? 1 : 0;
    if (sheet === "rush") i = Math.floor(g.stride / 180 * 8);
    else if (sheet === "vertical") i = (g.aim > 0 ? 4 : 0) + (g.strong ? 2 : 0) + follow;
    else i = (g.strong ? 4 : 0) + (g.onGround ? 0 : 2) + follow;
    h = 67;
  } else if (!g.onGround && g.wallDir === g.face && g.has("Climb") && g.vy > 0 && g.vy <= 112) {
    sheet = "dash";
    i = 5;
    h = 62;
    shift = -15;
  } else if (!g.onGround) {
    sheet = "jump";
    i = g.vy < -560 ? 2 : g.vy < -290 ? 3 : g.vy < -75 ? 4 : g.vy < 60 ? 5 : g.vy < 200 ? 6 : g.vy < 455 ? 7 : 8;
    h = [84, 72, 66, 60, 72, 69, 74][i - 2];
    if (i === 5) lift = 6;
  } else if (!reduce && g.time - g.landedAt < (Math.abs(g.vx) > 20 ? 0.04 : 0.1)) {
    sheet = "jump";
    i = g.time - g.landedAt < 0.035 ? 9 : g.time - g.landedAt < 0.07 ? 10 : 11;
    h = [66, 56, 65][i - 9];
  } else if (Math.abs(g.vx) > 20) {
    sheet = "run";
    i = Math.floor(g.stride / 15);
    h = [58, 68, 62, 63, 66, 68][i % 6];
    lift = [10, 0, 0, 0, 0, 2][i % 6];
  } else if (g.charge > 0.5 || g.focus) {
    sheet = "power";
    i = Math.floor(t * 10) % 4;
  }
  const image = a.hero[Object.keys(heroCels).indexOf(sheet)];
  if (image.naturalWidth)
    paintCel(c, image, 1, { sheet, index: i, height: h, lift, shift, angle: 0, dir }, g.reach);

  if (g.swing) {
    c.translate(0, -32);
    c.rotate((g.aim * Math.PI) / 2);
    c.beginPath();
    c.arc(g.reach * 0.56, 0, g.reach * 0.46, -0.88, 0.88);
    c.strokeStyle = g.fruit.color;
    c.lineWidth = g.strong ? 9 : 4;
    c.stroke();
  }
  if (g.parry) {
    c.strokeStyle = mint;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, -34, 54, -1.4, 1.4);
    c.stroke();
  }
  c.restore();
}

/** Rings that open where a blow or a landing sends its force. */
export function drawRings(c: Pen, g: Run) {
  for (const f of g.fx) {
    const u = 1 - f.life / 0.34;
    c.save();
    c.globalAlpha = 1 - u;
    c.strokeStyle = f.color;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(f.x, f.y, f.radius * u, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
}
