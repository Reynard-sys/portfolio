import type { Escape, Fruit } from "./engine";
import { type Pen, ink, paper, brass, dot, joint, pose, sat, mix } from "./cel";
import { part as cel, limb, surface } from "./figure";

const day = {
  skin: "#e3a476", shade: "#c35c43", light: "#ffdea1", hair: "#100f20", sheen: "#374066",
  straw: "#e7b257", weave: "#b45b26", rim: "#fff5bc", coat: "#c92d3c", fold: "#890e35",
  lining: "#420d2c", piping: "#ea885a", shorts: "#335278", cuff: "#ffefcd",
};
const night = {
  skin: "#7bc9ed", shade: "#38519a", light: "#b2ffff", hair: "#081636", sheen: "#2169ac",
  straw: "#6bffff", weave: "#2971bd", rim: "#ebffff", coat: "#1eb9fb", fold: "#2544a7",
  lining: "#111c5d", piping: "#92ffff", shorts: "#182b62", cuff: "#78faff",
};
type Dye = typeof day;

// The crown and brim tilt together. Keep the rear lip behind the ears so
// the black locks stay legible even at the lowest angle of the brim.
function hat(c: Pen, p: Dye, pitch: number, rear: boolean) {
  joint(c, 0, -6, pitch);
  if (rear) {
    cel(c, surface(c, "cloth", p.weave, 0, -3, 1, 11), "M-29 3 C-28 -7 24 -8 28 1 Q28 5 7 7 Q-22 10 -29 3Z", 2);
    cel(c, p.lining, "M-26 3 Q-2 -8 27 1 Q5 7 -26 3", 0);
    c.restore();
    return;
  }
  cel(c, surface(c, "bone", p.straw, -17, -18, 31, 10), "M-18 0 C-17 -14 -12 -18 -2 -18 C8 -19 15 -14 16 -2Z", 1.9);
  cel(c, p.weave, "M-17 -2 Q-16 -13 -10 -15 L-12 -10 L-9 -12 L-10 -8 Q-2 -10 15 -7 L15 -2Z", 0);
  cel(c, p.rim, "M-15 -10 Q-9 -21 6 -16 Q-2 -16 -5 -14 L-5 -15 Q-11 -14 -15 -10 M8 -15 Q13 -13 14 -8Z", 0);
  cel(c, "", "M-9 -11l1 -1.6 M-6 -12l1 -1.6 M-4 -11l1 -1.6 M3 -15l.8 1 M5 -14l.8 1 M8 -11l1 1 M11 -10l1 1", .66, p.weave);
  cel(c, surface(c, "cloth", p.coat, -17, -8, 32, 4), "M-17 -7 Q-3 -12 15 -7 L17 -1 Q-1 -5 -18 0Z", 1.2);
  cel(c, p.fold, "M-17 -6 L-10 -8 L-13 -6 L-3 -7 L-9 -5 Q2 -6 16 -3 L-17 -1Z", 0);
  cel(c, p.piping, "M-3 -8 Q8 -9 14 -6 Q7 -7 -3 -8", 0);
  cel(c, surface(c, "bone", p.straw, -29, -4, 58, 5), "M-29 3 Q-28 0 -21 -2 L-21 -1 L-18 -3 Q-2 -7 13 -4 Q26 -3 29 1 C29 3 26 2 20 1 Q3 -1 -16 3 L-19 2 L-20 4 Q-30 6 -29 3Z", 1.75);
  cel(c, p.weave, "M-28 3 Q-21 0 -12 -1 L-17 1 Q0 -3 21 0 Q0 -1 -16 2.3 L-19 1 L-21 3Z", 0);
  cel(c, p.rim, "M-18 -2 Q-6 -6 11 -3 Q-1 -4 -18 -2 M14 -3 Q25 -2 28 1 Q20 -1 14 -3", 0);
  cel(c, "", "M-11 -2l-1 1 M-8 -2.6l-1 1 M-5 -3l-1 1 M3 -2.5l.5 .8 M6 -2.5l.5 .8 M19 -1l1 1 M22 -.7l1 1", .65, p.weave);
  c.restore();
}

function head(c: Pen, p: Dye, pitch: number, blink: boolean, fierce: boolean, hurt: boolean) {
  hat(c, p, pitch, true);
  cel(c, surface(c, "hide", p.hair, -21, -4, 31, 16), "M-16 -7 Q-16 -3 -21 0 L-17 0 Q-18 4 -23 5 Q-19 7 -15 5 L-18 10 L-12 8 L-13 13 L-6 10 L-5 14 L2 9 L14 -3 L17 -1 L15 -9Z", 1.5);
  cel(c, p.sheen, "M-21 5 L-14 1 L-16 4 L-12 3 L-15 8 L-14 5Z M-12 11 L-9 6 L-9 10Z", 0);
  cel(c, surface(c, "skin", p.skin, 12, -9, -8, 22), "M-10 -5 Q2 -12 14 -6 Q16 -4 15 1 L17 4 L15 5 Q15 11 7 13 Q1 14 -7 8 C-16 11 -17 -3 -10 1Z", 1.85);
  cel(c, surface(c, "skin", p.shade, 0, -7, -5, 17), "M-13 2 Q-10 0 -8 5 L-11 4 L-10 6 Q-13 6 -13 2 M-10 -6 L15 -6 L15 1 L10 0 L8 3 L-2 0 Q-4 8 6 12 Q0 12 -7 7Z", 0);
  cel(c, surface(c, "skin", p.light, 5, 1, 5, 13), "M-2 4 Q0 3 7 4 L9 2 L12 5 L15 5 L13 9 L7 12Z M-14 2 Q-13 -1 -10 2Z", 0);
  if (blink) {
    cel(c, "", "M-3 3Q1 1 5 3 M10 3Q13 1 15 2", 1.25);
  } else {
    cel(c, "#fffdf4", fierce
      ? "M-4 -1 L6 2 Q2 10 -4 -1 M10 2 L15 -2 Q15 6 10 2Z"
      : "M-4 1 Q-2 -5 5 -1 Q9 5 2 5 Q-3 5 -4 1 M10 1 Q12 -4 15 -2 Q16 5 12 4 Q10 4 10 1", .9);
    dot(c, 3.1, 1.9, 1.38, ink);
    dot(c, 13.4, 1.3, 1.12, ink);
    cel(c, ink, fierce
      ? "M-6 -4 Q-2 -3 7 2 Q-2 1 -6 -4 M9 2 Q13 0 16 -5 L15 -1Z"
      : "M-5 -3 Q1 -4 7 1 L0 -1Z M9 1 Q12 -3 16 -4 L13 -1Z", .35);
  }
  cel(c, ink, "M8 2.5 L10 4 L8 4.6Z", 0);
  cel(c, "", "M-5 5l3 2 M-4.7 6.4l1 -1 M-3.2 7.3l1 -1", .62);
  if (hurt) cel(c, "", "M3 9 Q7 6 12 8", 1.2);
  else {
    cel(c, "#fffef3", fierce
      ? "M1 9 Q6 6 13 6 L11 9 Q7 11 1 9Z"
      : "M-1 6 Q7 8 14 5 C11 13 4 14 -1 6Z", .95);
    cel(c, "", fierce ? "M4 9 L11 7.5" : "M1 8 Q7 10 13 6.5 M4 7l.3 1 M10 8l.2 1", .45);
  }
  cel(c, surface(c, "hide", p.hair, -6, -7, 0, 12), "M-16 -6 L-11 2 L-9 1 L-7 5 L-5 -2 L-3 1 L-2 -4 Q4 -2 5 1 L4 -4 L8 -1 L9 -5 L13 -2 L12 -5 L17 -3 L14 -9Z", 1);
  cel(c, p.sheen, "M-15 -3 L-9 -4 L-10 -2 L-7 -3 L-8 0 L-10 -1 L-11 0Z", 0);
  cel(c, p.shade, "M-3 4.7 L-1 5 L-2 5.5Z", 0);
  cel(c, p.light, "M-7 7 L-3 10 L-5 9.8Z", 0);
  hat(c, p, pitch, false);
}

// The hem trails the shoulders. Lift the outer point first on the way
// down, and open the lining between the two folds during a dash.
function coat(c: Pen, p: Dye, wind: number, lift: number, wave: number) {
  const flutter = Math.sin(wave);
  const x = -37 - 21 * wind + 3 * flutter;
  const y = 14 - 22 * wind - 22 * lift + 4 * Math.sin(wave - 1.3);
  const fold = 6 * flutter - 6 * wind;
  c.beginPath();
  c.moveTo(4, -3);
  c.bezierCurveTo(-15, -12, x + 17, y - 15 + fold, x - 4, y);
  c.quadraticCurveTo(x + 6, y - 2, x + 10, y + 3);
  c.lineTo(x + 4, y + 6);
  c.lineTo(x + 13, y + 6);
  c.quadraticCurveTo(x + 11, y + 9, x + 6, y + 11);
  c.bezierCurveTo(x + 26, y + 12, -8, 8, 3, 20);
  c.closePath();
  c.fillStyle = surface(c, "cloth", p.fold, -24, -13, 7, 37);
  c.fill();
  c.strokeStyle = "#181026c7";
  c.lineWidth = .9;
  c.stroke();
  c.beginPath();
  c.moveTo(-2, -3);
  c.bezierCurveTo(-17, -9, x + 16, y - 13 + fold, x, y - 1);
  c.bezierCurveTo(x + 18, y - 6, -25, 8 + fold, -11, 3);
  c.quadraticCurveTo(-16, 11, x + 11, y + 5);
  c.quadraticCurveTo(-13, 12, -2, 6);
  c.fillStyle = surface(c, "cloth", p.coat, -39, -10, 36, 13);
  c.fill();
  c.beginPath();
  c.moveTo(-7, -3);
  c.bezierCurveTo(-20, -7, x + 15, y - 13 + fold, x + 2, y - 3);
  c.quadraticCurveTo(x + 12, y - 8 + fold, -7, -3);
  c.fillStyle = p.piping;
  c.fill();
  c.beginPath();
  c.moveTo(-2, 7);
  c.bezierCurveTo(-18, 16, x + 21, y + 6, x + 11, y + 10);
  c.quadraticCurveTo(-7, 10, 3, 19);
  c.fillStyle = p.lining;
  c.fill();
}

function leg(c: Pen, p: Dye, side: number, hip: number, x: number, y: number, toe: number) {
  const dx = x - side * 4, dy = y - hip;
  const span = Math.max(1, Math.hypot(dx, dy));
  const bend = Math.sqrt(Math.max(0, 28 ** 2 - span ** 2)) * .42 / span;
  const kneeX = side * 4 + dx * .53 + dy * bend;
  const kneeY = hip + dy * .53 - dx * bend;
  limb(c, kneeX, kneeY, x, y, 0, 0, 5.1, side > 0 ? p.skin : p.shade, "skin");
  joint(c, x, y, toe);
  cel(c, surface(c, "cloth", p.weave, -5, -1, 13, 1), "M-4 -1 Q0 -3 8 0 L8 2 Q3 3 -4 2Z", 1.3);
  cel(c, surface(c, "skin", p.skin, -4, -3, 11, 1), "M-3 -3 L1 -4 L3 -2 Q8 -2 8 0 Q2 1 -3 0Z", .85);
  cel(c, ink, "M-2 0 L0 -3 L3 -2 L5 0 L3 0 L1 -1Z", .5);
  c.restore();
  joint(c, side * 4, hip, Math.atan2(-kneeX + side * 4, kneeY - hip));
  c.scale(.84, Math.max(.58, Math.hypot(kneeX - side * 4, kneeY - hip) / 11));
  cel(c, surface(c, "cloth", side > 0 ? p.shorts : p.sheen, -7, 0, 14, 3), "M-5 -3 Q-3 -5 5 -3 L6 9 L-6 10 L-5 6 L-7 7Z", 1.5);
  cel(c, "#0e0e2e99", "M-5 -2 L4 -2 L-2 4 L3 3 L-4 9 L-6 9 L-4 5Z", 0);
  cel(c, surface(c, "bone", p.cuff, -7, 8, 14, 1), "M-6 8 Q0 9 6 7 L6 11 L4 11 L3 12 L-5 12 L-5 11 L-7 11Z", 1.1);
  c.restore();
}

function jacket(c: Pen, p: Dye) {
  cel(c, surface(c, "cloth", p.coat, -17, -19, 31, 8), "M-15 -21 Q-6 -19 0 -15 L12 -20 Q9 -9 14 3 L8 2 L10 5 L-4 3 L-16 6 L-12 1 L-18 3 Q-9 -6 -15 -21Z", 1.7);
  cel(c, p.fold, "M-12 -17 Q-2 -9 -5 -4 L-12 2 L-8 -6Z M8 -15 L11 -4 L5 -6Z", 0);
  cel(c, surface(c, "skin", p.skin, -4, -18, 14, 8), "M-5 -20 Q-1 -10 0 -3 L8 -4 L10 -19 Q4 -16 -5 -20Z", 1.15);
  cel(c, p.shade, "M-4 -19 Q2 -15 9 -18 L7 -14 L4 -12 L1 -13 L2 -4 L0 -3Z", 0);
  cel(c, "", "M1 -11 L7 -7 M2 -7 L7 -12", .72, p.shade);
  cel(c, p.piping, "M-12 -19 L-4 -16 L-2 -7Z M10 -15 L12 -18 L11 -11Z", 0);
  for (let i = 0; i < 3; i++) dot(c, -3 + i * .45, -11 + i * 2.8, .96, p.straw);
  cel(c, surface(c, "cloth", p.straw, -10, -5, 21, 2), "M-10 -5 Q0 -2 10 -6 L11 -1 Q0 2 -11 -1Z", 1.1);
  cel(c, p.weave, "M-9 -4 Q-1 -1 8 -4 L2 -2 L8 -2 Q-3 0 -9 -2Z", 0);
  cel(c, p.rim, "M1 -3 L9 -5 L9 -4Z", 0);
}

// The wrist enters from the left. The thumb overlaps the rolled fingers.
function knuckles(c: Pen, p: Dye, charged: boolean, color: string) {
  const base = surface(c, charged ? "lacquer" : "skin", charged ? "#43304d" : p.skin, -6, -5, 9, 8);
  const shadow = charged ? "#120e23" : p.shade;
  const light = charged ? color : p.light;
  cel(c, base, "M-5 -2 Q-5 -5 -2 -5 Q0 -7 2 -5 Q5 -6 6 -3 Q8 -2 6 1 Q7 3 4 4 Q3 6 -1 5 L-5 4 Q-8 2 -5 -2Z", 1.35);
  cel(c, shadow, "M-6 0 Q-3 1 -2 3 Q2 4 5 2 Q4 5 1 5 L-5 4Z", 0);
  cel(c, base, "M-5 3 Q-8 2 -6 -1 L-3 -3 Q0 -4 1 -1 Q1 1 -2 1 L-1 2", .95);
  cel(c, "", "M-2 -5 L-1 -4 M2 -5 L3 -3 M6 -3 L5 -2 M6 1 L4 1 M4 4 L2 3", .7);
  cel(c, light, "M-5 -2 Q-4 -5 -2 -4 L-1 -5 Q1 -6 2 -4 Q5 -5 5 -3 L3 -4 L2 -3 L0 -4Z M-6 0 L-3 -2 L-1 -1Z", 0);
  if (charged) {
    cel(c, "", "M-5 -2 Q-4 -5 -2 -5 Q0 -7 2 -5 Q5 -6 6 -3 Q8 -2 6 1 Q7 3 4 4 Q3 6 -1 5", .68, color);
    cel(c, "#a87eae", "M-4 -1 Q-2 -3 0 -1 L-2 -1 L-3 0Z M3 -2 L5 -3 L4 0Z M3 1 L5 0 L4 2Z", 0);
    cel(c, color, "M-16 -4 Q-7 -2 -4 -5 L-4 -2Z M-12 4 L-5 2 L-2 5Z M6 -2 L6 0 L4 1Z", 0);
    cel(c, paper, "M2 -6 L2.6 -4 L5 -4 L3 -3.5 L2 -1 L1.6 -3.5 L-1 -4 L1.5 -4Z", 0);
  }
}

function blade(c: Pen, fruit: Fruit, color: string, bright: string, reach: number) {
  c.scale(reach / 57, 1);
  cel(c, color, fruit === "Ice"
    ? "M4 -3 L24 -6 L21 -2 L42 -7 L39 -4 L57 -10 L48 -1 L29 2 L32 0 L4 4Z"
    : fruit === "Lightning"
      ? "M4 -3 L32 -6 L29 -2 L57 -8 L24 4 L26 0 L4 4Z"
      : "M4 -4 Q21 -1 32 -6 L27 -2 Q48 -4 57 -13 Q50 4 4 4Z", 1.6);
  cel(c, bright, "M4 1 Q35 1 55 -8 Q41 1 4 4Z", 0);
  cel(c, paper, "M5 3 Q29 1 46 -4 Q34 2 5 4Z", 0);
  cel(c, day.straw, "M4 -9 L8 -6 L7 6 L4 9 L3 1Z", 1.25);
}

export function drawRunner(c: Pen, g: Escape, reduce: boolean, landing: number, shade: boolean) {
  c.lineCap = c.lineJoin = "round";
  const p = shade ? night : day;
  const t = reduce ? 0 : g.local;
  const guard = g.parryTimer > 0;
  const charging = !guard && (g.chargeReady || g.chargeTime > .12);
  const dash = g.dash > 0, wall = g.wallSlide !== 0, dive = g.diveActive;
  const air = !g.ground && !wall;
  const rise = sat((280 - g.vy) / 620);
  const speed = sat(Math.abs(g.vx) / 330);
  const focus = sat(g.focus * 8);
  const hurt = g.hurtLock > 0 ? Math.max(sat(g.hurtLock * 6), sat((g.invincible - .92) * 7)) : g.hazardGrace > 0 ? sat((g.invincible - .92) * 7) : 0;
  const recoilLean = g.recoilLock > 0 ? sat(g.recoilLock * 10) * 0.28 : 0;
  const cast = sat(g.glow / .2);
  const age = g.swingDuration - g.swing;
  const { contact, reach, color, accent } = g.spec;
  const attack = guard || dash || dive || !g.showingStrike ? 0 : sat(1 - (age - contact) / (g.campaign ? .06 : g.swingDuration * .48));
  const pull = attack * attack * (3 - 2 * attack);
  const punch = g.fruit === "Rubber";
  const lean = guard ? -.18 : dash ? 1.03 : wall ? -.32 : dive ? .68 : focus * .46 - hurt * .68 - recoilLean +
    speed * (.48 - attack * .32) + attack * (.30 + g.aim * .42) - cast * .24;
  const m = pose(g.player, g.local, 94, !air && !wall && !dash, lean, air ? rise : 0, air ? 1 : 0, reduce);
  const run = guard ? 0 : m.gait, step = Math.cos(m.stride) * run;
  const squash = reduce ? 0 : landing;
  const breath = Math.sin(t * 3.7);
  const bob = breath * (1 - run) + 2.4 * run * Math.cos(m.stride * 2);
  const squashScale = attack ? 1 : 1 + .09 * squash;
  const dynSx = reduce ? 1 : g.squashX;
  const dynSy = reduce ? 1 : g.squashY;
  c.scale(squashScale * dynSx, (1 / squashScale) * dynSy);
  const hip = -27 + (guard ? 3 : 0) + bob * (1 - .72 * attack) + 3 * squash + 5 * focus + (dash ? 8 : 0);
  const tilt = guard || dash ? lean : m.lean;
  const shoulderX = 17 * Math.sin(tilt), shoulderY = hip - 17 * Math.cos(tilt);
  const wave = t * 6 + m.stride * .36;

  joint(c, shoulderX - 3, shoulderY);
  c.scale(.75 + .15 * speed, .89);
  coat(c, p, dash ? 1 : speed * .7 + .22 * attack, dive ? 1 : air ? (1 - rise) * .82 : 0, wave);
  c.restore();

  for (const side of [-1, 1]) {
    const swing = side * step;
    const heel = Math.max(0, -side * Math.sin(m.stride)) * run;
    // Linear travel on the planted half of the stride. On the return,
    // tuck the heel behind the knee before extending it for contact.
    const phase = (m.stride / (Math.PI * 2) + (side < 0 ? .5 : 0)) % 1;
    const strideX = phase < .5 ? 22 - 88 * phase : 22 * Math.cos(phase * Math.PI * 2);
    let x = side * (9 + 4 * pull) * (1 - run) + strideX * run - 7 * heel;
    let y = -3 - heel * 10;
    let toe = Math.max(0, -swing) * .7 + heel * .72;
    y -= 7.5 * Math.sin(toe);
    if (air) {
      x = mix(x, side * 12 - 6 * speed, m.reach);
      y = mix(y, side > 0 ? -5 - 10 * m.lift : -15 + 5 * m.lift, m.reach);
      toe = side < 0 ? 1.1 : .3;
    }
    if (wall) { x = side > 0 ? -9 : -12; y = side > 0 ? -16 : -3; toe = -.85; }
    if (dash) { x = side > 0 ? -8 : -25; y = side > 0 ? -9 : -16; toe = 1.05; }
    if (dive) { x = side * 6; y = side > 0 ? -9 : -14; toe = 1.15; }
    if (guard && !air) { x = side * 14 + 2; y = -3; toe = 0; }
    leg(c, p, side, hip, x, y, toe);
  }

  joint(c, -6, hip - 2, .16 + .52 * speed + .15 * Math.sin(wave - 1));
  c.scale(.8 + speed * .46, .83);
  cel(c, surface(c, "cloth", p.straw, -26, 5, 24, 6), "M1 -2 C-11 -6 -10 9 -25 6 Q-21 11 -14 10 Q-21 14 -29 12 Q-10 22 -6 5 L1 2Z", 1.35);
  cel(c, p.weave, "M-2 0 Q-8 0 -11 10 L-8 7 Q-12 16 -23 14 Q-11 18 -6 5Z", 0);
  cel(c, p.rim, "M-4 -2 Q-9 0 -10 4 L-9 1Z M-12 5 Q-17 10 -23 7Z", 0);
  c.restore();

  if (!guard) {
    const backX = wall ? -11 : shoulderX + 16 + step * 10 - attack * 26 - (dash ? 34 : 0);
    const backY = wall ? -37 : shoulderY + 7 - 7 * run - attack * 4 - m.lift * 13;
    limb(c, shoulderX + 4, shoulderY, backX, backY, 23, .82, 5.5, p.shade, "skin");
    joint(c, backX, backY, -.72);
    c.scale(.78, .78);
    knuckles(c, p, false, color);
    c.restore();
  }

  // Upward swings pass behind the brim. Downward attacks and horizontal
  // punches cross the chest, with the leading knuckles at the damage edge.
  const angle = g.aim * Math.PI / 2 + (punch ? 0 : g.combo * (sat(age / contact) - .5) * .84);
  const behind = attack > 0 && angle < -.14;
  if (behind) strikingArm();

  joint(c, 0, hip, tilt);
  c.save();
  limb(c, 1, -26, 2, -15, 0, 0, 6.2, p.shade, "skin");
  c.scale(.76, 1.09);
  jacket(c, p);
  c.restore();
  c.translate(1, -28 + breath * .48 + run * Math.sin(2 * m.stride) * .85);
  c.rotate(-tilt * .78 + g.aim * attack * .25 + (air ? (.5 - rise) * .36 : 0));
  c.scale(.56, .57);
  head(c, p, -.12 + .032 * breath + .065 * run * Math.sin(m.stride * 2 - 1) + .16 * squash + .19 * focus,
    !guard && ((!reduce && t % 3.7 > 3.59) || focus > 0 || hurt > 0), !!(guard || charging || attack || dash || dive || cast), !!hurt);
  if (guard) dot(c, 3.6, 2, .8, paper);
  c.restore();

  if (guard) {
    // Two bent elbows stay low. Cross the lacquered forearms below the eyes.
    joint(c, shoulderX + 1, shoulderY + 2);
    c.scale(.85, .85);
    for (const side of [-1, 1]) {
      const x = side < 0 ? 18 : 1;
      const edge = side < 0 ? "#ff5c8a" : brass;
      limb(c, -side * 6, 1, x, 10, 17, .8, 7, p.coat);
      joint(c, x, 10, side < 0 ? -2.48 : -.66);
      cel(c, surface(c, "lacquer", "#43304d", 0, -5, 1, 10), "M-3 -3 Q2 -6 15 -4 L18 4 L2 5 L-3 3Z", 1.5);
      cel(c, "#120e23", "M-2 1 Q8 3 17 0 L17 4 L1 4Z", 0);
      cel(c, edge, "M0 -3 L14 -4 L8 -2Z", 0);
      c.translate(18, 0);
      knuckles(c, p, true, edge);
      c.restore();
    }
    c.restore();
  } else if (!behind) strikingArm();

  function strikingArm() {
    const extension = punch ? reach - 12 : 25;
    const idleX = wall ? -12 : dash ? -12 : focus ? 6 : shoulderX - 8 - step * 18 + cast * 32 - m.reach * 11;
    const idleY = wall ? -25 : dash ? -19 : shoulderY + 17 - run * 9 - focus * 10 - cast * 23 - m.reach * 8;
    const hx = mix(idleX, Math.cos(angle) * extension + (g.aim < 0 ? 12 : 0), pull);
    const hy = mix(idleY, -28 + Math.sin(angle) * extension, pull);
    const sx = shoulderX - 6, sy = shoulderY + 1;
    const direction = Math.atan2(hy - sy, hx - sx);
    limb(c, sx, sy, hx, hy, 24, .94, 5.8 - pull * .65, p.skin, "skin");
    joint(c, sx, sy, direction - 1.57 + .35 * (1 - pull));
    c.scale(.72, .44);
    cel(c, surface(c, "cloth", p.coat, -6, -4, 12, 4), "M-6 9 Q-8 -5 -1 -5 Q7 -6 5 9 L2 8 L-1 10Z", 1.55);
    cel(c, p.fold, "M-5 8 L-6 2 L-3 5 L1 2 L-1 6 L4 5 L-1 9Z", 0);
    cel(c, p.piping, "M-5 2 Q-4 -6 3 -3 L-2 -1Z", 0);
    c.restore();
    joint(c, hx, hy, mix(direction - .5, angle, pull));
    if (!punch && attack > 0) blade(c, g.fruit, color, accent, (reach - extension) * pull);
    const size = .81 + (punch ? 1.25 : .25) * pull + .22 * cast;
    c.scale(size, size);
    if (charging) {
      joint(c, 0, 0, t * 6);
      const radius = g.chargeReady ? 1.35 + .09 * Math.sin(t * 16) : .6 + sat((g.chargeTime - .12) / .3) * .5;
      c.scale(radius, radius);
      dot(c, 0, 0, 13, g.chargeReady ? "#ffd15b55" : "#ff487644");
      for (let i = 0; i < 2; i++) {
        c.rotate(Math.PI);
        cel(c, g.chargeReady ? brass : "#ff4876", "M-12 2 Q-15 -12 7 -11 Q-9 -7 -12 2Z", 1);
        if (g.chargeReady) cel(c, paper, "M-8 -7 L-16 -15 L-5 -10 L-2 -17 L-1 -8Z", 0);
      }
      c.restore();
    }
    knuckles(c, p, charging || (punch && attack > .25) || cast > .2, charging ? g.chargeReady ? brass : "#ff5c8a" : color);
    c.restore();
  }
}

// A foreshortened cover pose for the fruit picker. The same head, jacket
// and hand drawings are used at both scales, with a separate action line.
export function drawCover(c: Pen, fruit: Fruit, color: string, light: string) {
  c.save();
  c.lineJoin = c.lineCap = "round";
  c.translate(320, 320);
  c.scale(-4.65, 4.65);
  const halo = c.createRadialGradient(5, -3, 0, 5, -3, 59);
  halo.addColorStop(0, "#cdfaff");
  halo.addColorStop(.5, "#46d4ff77");
  halo.addColorStop(1, "#0092ff00");
  c.fillStyle = halo;
  c.fillRect(-60, -63, 125, 125);

  // Broken arcs of spray and flecks, behind the coat.
  cel(c, "#aceeff", "M-56 -9 C-43 -64 26 -63 44 -27 C21 -55 -32 -50 -46 -20 L-41 -24Z M-59 -7 Q-53 -32 -29 -43 Q-51 -31 -59 -7 M-47 22 Q-36 43 4 50 Q-30 52 -47 22", 0);
  cel(c, paper, "M-35 -41 Q3 -65 36 -38 L24 -44 Q39 -35 43 -25 Q20 -55 -26 -43 L-15 -48Z M-53 -10 L-43 -24 L-47 -13Z", 0);
  for (let i = 0; i < 50; i++) {
    joint(c, 0, 0, i * 2.4);
    c.translate(46 + 13 * Math.sin(i * 23), 0);
    const r = .25 + .8 * Math.cos(i * 8) ** 4;
    c.scale(r, r);
    cel(c, i % 3 ? light : color, "M0 0 Q-2 -1 0 -7 Q2 0 0 0", 0);
    c.restore();
  }

  // Rear leg kicks back. The opposite knee comes toward the viewer.
  cel(c, surface(c, "skin", day.skin, -41, 9, 1, 10), "M-23 19 L-48 17 L-48 9 L-39 11 L-26 9 L-19 14Z", 2);
  cel(c, day.shade, "M-45 14 L-25 12 L-24 18Z", 0);
  joint(c, -48, 13, -1.03);
  cel(c, surface(c, "cloth", day.weave, -6, -3, 16, 3), "M-6 -3 Q-6 -6 -2 -5 Q3 -6 9 -3 L10 2 Q3 5 -7 2Z");
  cel(c, surface(c, "skin", day.skin, -5, -4, 14, 2), "M-4 -1 Q-4 -5 -1 -5 L7 -4 Q10 -3 9 0 L-4 1Z", 1);
  cel(c, ink, "M-3 1 L1 -4 L5 -4 L7 0 L4 -2 L2 1Z", .4);
  c.restore();
  cel(c, surface(c, "cloth", "#183356", -27, 8, 13, 21), "M-9 9 L-28 6 L-34 21 L-20 30 L-9 25Z", 2);
  cel(c, surface(c, "bone", day.cuff, -33, 8, 9, 11), "M-28 5 Q-34 10 -35 20 L-31 24 L-30 21 L-28 23 Q-29 14 -24 8Z");
  cel(c, surface(c, "cloth", day.coat, -40, -19, 7, 27), "M-6 -10 C-27 -11 -33 -24 -60 -15 Q-49 -14 -43 -7 L-50 -9 Q-44 1 -31 4 L-42 4 Q-22 12 -15 9Z", 2);
  cel(c, day.fold, "M-49 -15 Q-37 -16 -24 -8 L-36 -10 Q-29 -5 -14 -3 L-15 8 Q-29 10 -40 -4 Q-32 1 -24 1 Q-40 -4 -49 -15", 0);
  cel(c, day.piping, "M-55 -16 Q-45 -21 -28 -14 Q-47 -18 -55 -16", 0);
  cel(c, surface(c, "cloth", day.straw, -41, 5, 15, 19), "M-9 11 C-24 5 -29 15 -58 -1 Q-48 11 -31 15 Q-48 21 -53 33 Q-39 22 -19 22Z");
  cel(c, day.weave, "M-11 14 Q-19 18 -36 12 L-29 16 L-41 23 L-19 21Z", 0);
  cel(c, surface(c, "cloth", day.coat, 20, -8, 8, 13), "M4 -1 Q19 -4 33 -14 L39 -8 Q22 9 11 9Z", 2);
  joint(c, 37, -13, -.8);
  knuckles(c, day, false, color);
  c.restore();
  joint(c, -10, 16, .57);
  c.scale(1.34, 1.4);
  jacket(c, day);
  c.restore();
  cel(c, surface(c, "cloth", day.shorts, -18, 12, 22, 16), "M-19 17 L-2 14 Q13 13 8 24 L4 33 L-14 36 L-21 26 L-18 26Z", 2);
  cel(c, "#153157", "M-18 20 L-13 24 L-12 20 L-2 17 L-9 27 L4 26 L-9 33 L-15 31Z", 0);
  cel(c, surface(c, "skin", day.skin, -13, 32, 13, 2), "M-10 32 L1 30 L-4 43 L-4 48 L-14 46Z");
  cel(c, day.shade, "M-10 34 L-1 33 L-8 38 L-11 45 L-13 45Z", 0);
  cel(c, surface(c, "bone", day.cuff, -15, 31, 21, 2), "M-15 31 L-7 29 L-9 27 L5 26 L6 32 L2 32 L3 34 L-14 37Z");
  cel(c, surface(c, "cloth", day.weave, -13, 43, 20, 3), "M-15 44 L-1 43 Q9 45 7 50 L-15 51Z");
  cel(c, surface(c, "skin", day.skin, -13, 42, 21, 2), "M-13 45 L-11 42 L-5 42 L4 44 Q8 45 5 47 L-13 48Z", 1.2);
  cel(c, ink, "M-12 47 L-6 42 L0 43 L3 47 L-4 45 L-7 48Z", .4);
  joint(c, 10, -19, .16);
  c.scale(1.18, 1.18);
  head(c, day, -.15, false, false, false);
  c.restore();

  joint(c, 27, 21, .31);
  cel(c, color, "M-52 -15 C-21 -10 19 -32 23 -7 L31 -14 Q26 5 20 8 L27 6 Q10 32 -42 18 L-23 15 L-58 7 Q-22 10 1 4 L-14 -10Z", 0);
  cel(c, surface(c, "cloth", day.coat, -39, -14, 25, 11), "M-33 7 C-50 -4 -38 -23 -23 -13 L-13 -12 L-20 -8 L-14 -5 L-19 5Z", 2);
  cel(c, day.fold, "M-38 -8 L-33 -6 L-32 -11 L-26 -10 L-31 -6 L-24 -7 L-28 5 Q-38 6 -38 -8Z", 0);
  cel(c, surface(c, "skin", day.skin, -20, -9, 2, 20), "M-32 -6 Q-23 -11 -6 -8 L-3 14 Q-34 9 -32 -6Z", 1.8);
  cel(c, day.shade, "M-31 -5 Q-19 3 -5 1 L-6 12 Q-32 7 -31 -5", 0);
  c.save();
  c.scale(3.1, 3.1);
  knuckles(c, day, true, color);
  c.restore();
  if (fruit === "Flame") {
    cel(c, light, "M-49 9 Q-35 9 -22 14 L-27 8 Q-6 24 20 10 Q10 20 -3 20 L2 23 Q-23 24 -49 9 M16 -16 Q23 -13 24 -4 Q22 -10 9 -14Z", 0);
  } else if (fruit === "Lightning") {
    cel(c, light, "M-57 3 L-27 12 L-34 4 L-6 16 L-13 7 L18 15 L24 -11 L23 19 L-6 12 L1 21 L-25 10 L-21 17Z", 0);
  } else if (fruit === "Ice") {
    cel(c, light, "M-43 4 L-15 14 L-21 5 L-2 17 L14 14 L26 -8 L20 13 L27 8 L17 20 L-8 23 L-4 20Z", 0);
  } else {
    cel(c, light, "M-43 1 Q-13 22 21 10 Q-1 23 -43 1 M-23 -13 Q10 -28 25 -9 Q12 -24 -23 -13", 0);
  }
  cel(c, paper, "M-49 3 Q-13 23 22 13 Q-10 26 -49 3 M-7 19 L1 19 L-3 20Z M20 -14 L21 -9 L27 -8 L21 -7 L20 0 L19 -7 L15 -8 L19 -9Z", 0);
  c.restore();
  c.restore();
}
