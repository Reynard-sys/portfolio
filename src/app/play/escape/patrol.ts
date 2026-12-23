import { cel, dot, joint, pose, sat, type Pen, type Motion } from "./cel";
import { getShieldGuardbox } from "./hitboxes";
import type { Enemy } from "./engine";

// Draw in local bone coordinates. Cloth has a broad light plane and a cool
// reflected edge. Polished surfaces have a much narrower break in value.
const materials = {
  wine: ["#311b35", "#aa4057", "#752337", "#411831", "#232038"],
  navy: ["#152337", "#456489", "#243758", "#12192c", "#243347"],
  leather: ["#1b1726", "#74473d", "#482429", "#1b151e", "#40303a"],
  iron: ["#263248", "#b2c8d0", "#50657d", "#243649", "#0e1525", "#65889e"],
  steel: ["#4b617c", "#fffcef", "#9aafc3", "#384561", "#18273e", "#8cbad0"],
  gold: ["#815135", "#fff1a1", "#e9a04a", "#9b5330", "#5a2d22", "#e6a859"],
  bone: ["#68596a", "#e9d4ae", "#fff2d6", "#bda896", "#746877"],
  fur: ["#1a3644", "#89afa2", "#4e807b", "#254154", "#142234"],
};
type Dye = keyof typeof materials;
const ramps = new Map<string, CanvasGradient>();
const forms = new Map<string, Path2D>();
const shade = "#0b1424";
const pearl = "#fff6dc";

function model(c: Pen, dye: Dye, d: string, x: number, y: number, w: number, h = 0) {
  const key = [dye, x, y, w, h].join();
  let ramp = ramps.get(key);
  if (!ramp) {
    ramp = c.createLinearGradient(x, y, x + w, y + h);
    const colors = materials[dye];
    const stops = colors.length === 6 ? [0, .27, .35, .55, .84, 1] : [0, .33, .54, .76, 1];
    colors.forEach((color, i) => ramp!.addColorStop(stops[i], color));
    ramps.set(key, ramp);
  }
  let form = forms.get(d);
  if (!form) forms.set(d, form = new Path2D(d));
  c.fillStyle = ramp;
  c.fill(form);
  c.strokeStyle = "#0c1328b0";
  c.lineWidth = .48;
  c.stroke(form);
}

function fleck(c: Pen, x: number, y: number, scale: number, color: string) {
  if (scale <= 0) return;
  joint(c, x, y);
  c.scale(scale, scale);
  cel(c, color, "M-12 0 Q-1 -1 0 -8 Q1 -1 12 0 Q1 1 0 8 Q-1 1 -12 0Z", 0);
  dot(c, 0, 0, 1.7, pearl);
  c.restore();
}

// Solve the elbow/knee from the actual grip or planted foot. A stretched
// pose lengthens the bones instead of disconnecting the wrist or ankle.
function bend(c: Pen, x: number, y: number, tx: number, ty: number,
  length: number, side: number, width: number, cloth: Dye, leg = false) {
  const dx = tx - x, dy = ty - y;
  const span = Math.max(.001, Math.hypot(dx, dy));
  const offset = .5 * side * Math.sqrt(Math.max(0, length ** 2 - span ** 2)) / span;
  const mx = x + dx / 2 - dy * offset, my = y + dy / 2 + dx * offset;
  joint(c, x, y, -Math.atan2(mx - x, my - y));
  c.scale(width, Math.hypot(mx - x, my - y) / 12);
  model(c, cloth, "M-3 0 Q-3 -4 2 -3 Q5 -2 3 5 L2 12 Q0 15 -2.5 12 L-3 8 -2.4 7 Q-4 4 -3 0Z", -4, 0, 8);
  cel(c, "#070e235e", "M-3 3 Q-2 6 2 7 L-2 7 L1 9 L-2.8 8Z", 0);
  c.restore();
  joint(c, mx, my, -Math.atan2(tx - mx, ty - my));
  c.scale(width, Math.hypot(tx - mx, ty - my) / 11);
  model(c, leg ? "leather" : "iron", "M-2.7 -1 Q0 -3 3 -1 C4 2 2.3 5 2 11 H-2 Q-2 8 -3 4Z", -4, 0, 8);
  model(c, "gold", "M-3 0 Q0 -1 3 0 V1 Q0 0 -3 1Z", -3, 0, 6);
  cel(c, "#92b9c280", "M-2 2 L-1 9 -1 3 1 2Z", 0);
  c.restore();
}

function helm(c: Pen, riot: boolean, sway: number) {
  joint(c, -3, -5, sway);
  model(c, riot ? "navy" : "wine", "M2 2 C-3 -9 -9 -1 -16 -5 L-13 -1 -16 -2 Q-13 2 -7 0 L-9 2 Q-4 -1 2 2Z", -12, -5, 2, 7);
  cel(c, riot ? "#8fd7e4" : "#fc874a", "M0 0 Q-4 -5 -13 -3 Q-5 -4 0 0", 0);
  c.restore();
  if (riot) {
    model(c, "steel", "M-8 4 Q-10 -7 -2 -8 Q7 -9 8 -1 L7 5 2 8 -6 6Z", -8, -8, 16, 6);
    cel(c, shade, "M-4 -2 Q2 -4 8 -2 L8 2 Q4 4 -4 2Z", 0);
    model(c, "gold", "M-4 -2 Q1 -5 9 -3 V-2 Q2 -3 -4 -1Z", -4, -4, 13);
    model(c, "iron", "M-4 1 L2 3 7 2 6 6 3 8 -2 6Z", -4, 0, 12);
    cel(c, "#b0dce2", "M0 3 L1 4 V6Z M2 4 H3 V7Z M4 4 H5 L4 6Z", 0);
    cel(c, "#69faff", "M-2 0 L4 .8 Q0 3 -2 0 M5 1 L8 -1 7 1Z", 0);
    dot(c, -6, 1, 1.5, "#efb15e");
  } else {
    cel(c, "#1b1428", "M-7 -4 L6 -3 6 5 -3 8 -10 5 -7 4 -10 3Z", 0);
    model(c, "bone", "M-5 -3 Q2 -6 7 -2 Q9 2 6 3 L6 6 3 7 0 6 -1 4 Q-6 4 -5 -3Z", -6, -3, 14, 4);
    cel(c, shade, "M-4 -2 L3 .5 Q2 4 -2 2Z M5 .5 L7 -1 Q7 2 5 2Z M3 4 L4 2 5 4Z M1 6 V4 L2 7 M3 7 V5 L4 7 M5 7 V4 L6 6", 0);
    cel(c, "#ff7a29", "M-3 -.4 L2 .8 Q1 3 -3 -.4 M5 1 L7 -.5 6 2Z", 0);
    model(c, "bone", "M-7 -1 Q-13 -7 -6 -9 C1 -11 8 -11 8 -6 L6 -3Z", -9, -9, 14, 5);
    model(c, "wine", "M-7 -4 Q1 -7 7 -6 V-3 L-7 -1Z", -7, 0, 14);
    model(c, "iron", "M-5 -2 Q4 -5 10 -3 Q11 -1 -5 -2Z", -5, -4, 16);
    cel(c, "", "M3 -9 V-5 M1 -7 Q3 -3 5 -7 M2 -8 H4", .9, "#c5833a");
    dot(c, -6, -2, 1.1, "#ffc668");
  }
}

function shield(c: Pen, blocked: boolean) {
  model(c, "steel", "M-10 -17 L0 -23 10 -18 Q12 12 0 22 Q-13 15 -10 -17Z", -11, -18, 23, 3);
  model(c, "navy", "M-8 -15 L0 -20 8 -16 Q9 9 0 19 Q-9 12 -8 -15Z", -10, -18, 21, 4);
  cel(c, "#142139", "M0 -19 L7 -15 Q9 9 0 18Z", 0);
  model(c, "gold", "M-1 -9 H1 V-6 H4 V-4 H1 V5 Q4 4 5 1 H3 L6 -2 V4 L5 3 Q3 6 0 8 Q-4 6 -5 3 L-6 4 V-2 L-3 1 H-5 Q-4 4 -1 5 V-4 H-4 V-6 H-1Z", -6, -8, 12, 8);
  dot(c, 0, -9, 2.3, "#ecba65");
  dot(c, 0, -9, 1.1, shade);
  cel(c, blocked ? "#86eaff" : "#4f6a83", "M-8 -15 L0 -20 8 -16 0 -17Z M-5 9 L0 13 5 9 0 17Z", 0);
  cel(c, "#dee8e1", "M-10 -16 L-9 -16 -10 1Z M5 10 L8 2 7 8Z M-6 -7 L-1 -13 -5 -7Z M2 11 L5 7 4 10Z", 0);
  for (const s of [-1,1]) for (const y of [-15,-5,5]) dot(c, s * (y === 5 ? 8 : 9), y, .7, "#f6d080");
  if (blocked) fleck(c, 7, -17, .66, "#a6f7ff");
}

function halberd(c: Pen, wind: number) {
  model(c, "leather", "M-1.4 20 V-22 H1.4 V20Z", -1.4, 0, 2.8);
  model(c, "steel", "M-2 -18 Q-2 -24 -6 -27 L-1.8 -26 0 -37 3 -26 8 -28 Q11 -19 5 -15 Q5 -19 2 -20 L2 -18Z", -5, -28, 16, 6);
  cel(c, pearl, "M0 -36 L2 -26 0 -22Z M8 -27 Q10 -21 6 -17 L7 -22Z", 0);
  model(c, "gold", "M-2 -21 H2 V-17 H-2Z M-2 17 H2 V20 H-2Z M-2 -12 H2 V-11 H-2Z", -2, 0, 4);
  fleck(c, 1, -32, wind ** 2, "#ffab55");
}

function officer(c: Pen, e: Enemy, t: number, m: Motion, wind: number) {
  const riot = e.kind === "shield";
  const coat = riot ? "navy" : "wine";
  // The blade must arrive on the first damaging frame. Only the follow-
  // through eases out with the torso, so a short lunge never looks idle.
  const thrust = e.lunge > 0 ? 1 : m.reach;
  const sway = Math.sin(t * 4);
  const hip = -24 + m.lift + sway * .6 - m.gait * Math.cos(2 * m.stride);
  const step = m.gait * Math.cos(m.stride);
  const sx = 17 * Math.sin(m.lean), sy = hip - 17 * Math.cos(m.lean);
  joint(c, sx - 4, sy, .08 * sway + .6 * thrust + .25 * m.gait);
  model(c, coat, "M4 0 Q-9 -7 -13 9 L-11 7 Q-13 14 -24 24 L-18 23 -22 28 -12 25 -13 28 Q0 26 5 14Z", -18, 6, 21, 9);
  cel(c, "#100e247a", "M0 1 Q-7 4 -16 21 L-9 17 -12 23 4 15Z", 0);
  cel(c, riot ? "#5b93bf" : "#d65051", "M-20 26 Q-10 19 -8 9 Q-8 18 -20 26Z", 0);
  c.restore();
  for (const s of [1,-1]) {
    const x = s * (8 * (1 - m.gait) + 11 * step + wind * 4 + thrust * 8);
    const y = -3 - Math.max(0, -s * Math.sin(m.stride)) * m.gait * 8 - (s < 0 ? 5 * thrust : 0);
    bend(c, s * 3, hip, x, y, 24, -.85, riot ? 1.28 : 1.06, "navy", true);
    joint(c, x, y, s < 0 ? thrust * .64 : 0);
    model(c, "leather", "M-3 -5 H2 Q2 -1 6 0 Q9 1 7 3 H-4Z", -4, -4, 12, 1);
    cel(c, shade, "M-4 2 H8 V3 H-4Z", 0);
    cel(c, "#94a8b2", "M3 0 Q6 -1 7 1Z", 0);
    c.restore();
  }
  const blocking = riot && !!getShieldGuardbox(e);
  const gripX = riot ? 20 + 3 * thrust : 11 - wind * 10 - thrust * 13;
  const gripY = riot ? -26 : Math.min(-21, sy + 15 - 4 * thrust);
  const angle = riot ? (blocking ? 0 : thrust * .13 - .71 * (1 - thrust)) :
    .32 + .06 * sway + .81 * wind + 1.16 * thrust;
  const rearX = riot ? sx + 11 : gripX + 12 * Math.sin(angle);
  const rearY = riot ? sy + 12 : gripY - 12 * Math.cos(angle);
  bend(c, sx + 6, sy, rearX, rearY, 18, 1, .94, coat);
  joint(c, 0, hip, m.lean);
  if (riot) c.scale(1.22, 1);
  model(c, coat, "M-7 0 Q-5 -5 -10 -15 Q-11 -21 -4 -21 H6 Q11 -21 9 -14 L7 -2 11 9 6 8 4 5 -1 10 -11 8Z", -10, -18, 20, 4);
  model(c, "bone", "M-6 -20 L4 -17 9 -20 4 -9Z", -6, -20, 15, 2);
  cel(c, shade, "M-4 -20 L4 -17 8 -19 4 -14Z M-6 -7 L5 -4 -6 -5Z", 0);
  model(c, "leather", "M-9 -16 L8 -9 7 -6 -8 -12Z M-7 -3 L7 -4 8 0 -8 1Z", -8, -10, 15, 3);
  model(c, "gold", "M1 -4 H6 V0 H1Z", 1, 0, 5);
  for (const y of [-10, -6]) dot(c, 5, y, .75, "#ffd583");
  joint(c, 2, -25, -.75 * m.lean + .1 * wind);
  helm(c, riot, .14 * sway + .43 * thrust);
  c.restore();
  c.restore();
  // In a thrust, both gauntlets ride on the shaft. Its point stops at
  // the end of the swept charge volume instead of crossing the target.
  bend(c, sx - 7, sy, riot ? gripX - 6 : gripX, gripY, 23, 1, riot ? 1.3 : 1, coat);
  joint(c, sx - 7, sy, .16 * m.lean);
  if (riot) c.scale(1.22, 1.2);
  model(c, "iron", "M-7 6 Q-7 -6 0 -6 Q6 -6 7 3 L1 2Z", -5, -6, 10, 8);
  model(c, coat, "M-6 3 Q-5 -5 0 -5 Q4 -5 6 1 L0 0Z", -6, -4, 13, 4);
  cel(c, "#e4b572", "M-7 5 L0 1 6 2 0 2 -7 6Z", 0);
  dot(c, -3, 0, .85, "#ffd480");
  c.restore();
  joint(c, gripX, gripY, angle);
  if (riot) shield(c, blocking);
  else {
    halberd(c, wind);
    for (const y of [0, -12]) {
      joint(c, 0, y);
      model(c, "leather", "M-4 1 Q-4 -3 0 -3 Q4 -4 3 2 L1 3 -3 3Z", -4, -3, 7, 4);
      cel(c, "#c69572", "M-2 -2 H2 V-1Z M-1 0 H2 V1Z", 0);
      c.restore();
    }
  }
  c.restore();
}

function mastiff(c: Pen, e: Enemy, t: number, m: Motion, wind: number) {
  const spit = e.lunge > 0 || e.windup > 0 ? 0 : sat(1 - e.charge / .34);
  const bite = Math.max(m.reach, spit);
  const y = -19 + m.lift * .65 + Math.sin(5 * t) - m.gait * 2 * Math.cos(m.stride * 2);
  joint(c, -14, y, .35 * Math.sin(6 * t) + .7 * wind - .3 * m.reach);
  model(c, "fur", "M3 3 Q-13 7 -24 -8 L-20 -7 -25 -15 Q-15 -17 -9 -8 L-11 -13 Q-3 -9 3 -3Z", -12, -15, -3, 19);
  cel(c, "#a6c4aa", "M-24 -15 Q-16 -16 -12 -11 L-17 -13 -16 -10Z", 0);
  c.restore();
  for (const side of [-1, 1]) {
    if (side === 1) {
      joint(c, 0, y, m.lean * .35);
      model(c, "fur", "M-21 3 C-24 -12 -11 -8 -4 -11 Q4 -17 14 -13 Q24 -8 19 6 Q14 15 1 9 Q-3 5 -11 9Z", -3, -14, 4, 24);
      cel(c, "#132839", "M-18 2 Q-9 -4 -3 3 L-6 0 Q7 8 16 6 Q11 13 2 8 Q-7 4 -16 8Z", 0);
      cel(c, "#a0c6b4", "M-20 -3 Q-16 -9 -8 -8 L-14 -6 -10 -6Z M-7 -8 Q0 -13 6 -13 L-4 -8 -2 -10Z", 0);
      model(c, "leather", "M-9 -9 L-4 -11 Q-1 0 -6 7 H-10 Q-5 -1 -9 -9Z", -9, 0, 6);
      dot(c, -6, -5, 1, "#f3c376");
      c.restore();
    }
    for (const pair of [-1, 1]) {
      const beat = pair * side;
      const x = 13 * pair;
      const px = x + side * 4 + 9 * Math.cos(m.stride) * m.gait * beat + pair * (wind * 4 + m.reach * 10);
      const py = -3 - Math.max(0, -beat * Math.sin(m.stride)) * m.gait * 7 - (pair > 0 ? m.reach * 6 : 0);
      bend(c, x, y, px, py, 20, pair, 1, side === 1 ? "fur" : "navy");
      joint(c, x, y, .4 * pair - .34 * m.gait * Math.sin(m.stride) * beat);
      model(c, side === 1 ? "fur" : "navy", "M-6 -2 Q-5 -10 2 -7 Q9 -6 6 2 L3 9 3 6 -2 10 -5 3 -6 5Z", -8, -5, 15, 5);
      c.restore();
      joint(c, px, py);
      model(c, side === 1 ? "fur" : "navy", "M-3 3 Q-5 -5 3 -3 Q8 -3 7 3Z", -4, -3, 11, 2);
      cel(c, pearl, "M2 0 L4 3 H2Z M5 0 L8 3 H6Z", 0);
      c.restore();
    }
  }
  joint(c, 11 + 8 * m.reach - wind * 3, y - 9 + 4 * wind - 6 * spit, .11 + m.lean * .4 - .3 * bite - .4 * spit);
  model(c, "fur", "M-14 8 L-22 8 -17 4 -25 3 -19 -1 -24 -5 -16 -5 -18 -11 -10 -9 -11 -13 Q5 -18 12 -6 L10 9 -3 17 -4 13 -10 17Z", -15, -11, 13, 22);
  cel(c, "#99bfb2", "M-23 -5 L-13 -4 -16 -8 -8 -6 -5 -11 -3 -6 -10 0 -9 -3 -15 0 -14 -2Z", 0);
  model(c, "leather", "M-9 -10 Q-8 6 4 12 L-2 16 Q-15 8 -14 -9Z", -12, -9, 4, 24);
  for (let i = 0; i < 4; i++) dot(c, -11 + i * i, -6 + 6 * i, 1.25, "#f4c270");
  model(c, "fur", "M-7 4 Q-16 -1 -9 -10 L-14 -16 Q-7 -18 -4 -13 L6 -13 13 -16 11 -8 14 -3 12 6 7 11 -4 8 -8 10Z", -9, -12, 15, 13);
  model(c, "iron", "M-10 -5 L-14 -13 -8 -10 -5 -17 -1 -10 5 -14 4 -10 11 -11 12 -7 Q1 -8 -10 -3Z", -12, -12, 25, 4);
  cel(c, pearl, "M-6 -12 L-5 -16 -4 -11Z M-10 -6 L0 -9 -6 -6Z", 0);
  cel(c, shade, "M-7 -5 L6 -3 12 -7 13 -3 9 2 3 2 -4 0Z", 0);
  cel(c, "#d6ff75", "M-3 -4 L5 -2 Q1 1 -3 -4 M8 -2 L12 -5 11 -2Z", 0);
  joint(c, 0, 4, .36 * bite);
  model(c, "iron", "M-3 0 L17 -1 16 6 9 9 1 8Z", 0, 2, 17, 4);
  cel(c, shade, "M0 0 L17 -3 V4 L4 6Z", 0);
  cel(c, pearl, "M4 5 L3 -1 7 4 12 3 16 -2 14 5Z", 0);
  c.restore();
  model(c, "bone", "M0 3 Q3 -3 10 0 Q19 -2 19 4 L14 6 8 4 4 7Z", 0, 0, 18, 4);
  cel(c, shade, "M8 0 Q14 -3 18 0 L15 3 12 3Z", 0);
  model(c, "iron", "M-4 0 L4 3 7 8 18 5 17 8 6 11 1 8Z", -3, 0, 22, 3);
  fleck(c, 14, 6, spit, "#c4ff66");
  c.restore();
}

function sentry(c: Pen, e: Enemy, t: number) {
  const charge = sat(1 - e.charge / .42);
  const phase = t * 15;
  for (const s of [-1, 1]) {
    joint(c, s * 11, -3);
    c.scale(s, 1);
    c.rotate(Math.sin(phase) * .56 - charge * .48);
    for (let i = 0; i < 5; i++) {
      joint(c, 3 + i, 5 - i * 1.8, .43 - .22 * i + .26 * Math.sin(phase - .3 * i));
      c.scale(1 - Math.abs(i - 3) * .1, 1);
      model(c, i < 2 ? "navy" : "steel", "M0 -3 Q15 -2 27 -8 Q20 2 12 3 L15 1 Q8 5 0 4Z", 10, -5, 1, 10);
      cel(c, i < 2 ? "#e34757" : "#d9eaf1", "M2 0 L23 -6 15 -2Z", 0);
      c.restore();
    }
    model(c, "iron", "M0 -5 Q9 -12 16 -7 L7 0 0 6Z", 0, -9, 5, 14);
    dot(c, 7, -4, 2, "#e4a15b");
    c.restore();
  }
  joint(c, -2, 12, .43 * Math.sin(t * 6));
  model(c, "navy", "M-5 0 H5 L9 12 1 8 -8 13Z", -6, 0, 13);
  model(c, "gold", "M-4 4 L1 6 5 4 1 12Z", -4, 0, 9);
  c.restore();
  joint(c, -3 * charge, 1.3 * Math.sin(phase), -.08);
  model(c, "steel", "M-16 1 C-17 -20 14 -21 17 -3 Q19 11 3 16 Q-13 16 -16 1Z", -16, -14, 25, 22);
  model(c, "iron", "M-16 -1 L-20 5 -13 4 -14 10 -9 8 Q-3 20 10 13 Q-6 8 -7 -4Z", -13, -6, 11, 22);
  model(c, "gold", "M-11 -8 Q-18 -11 -16 -22 Q-12 -14 -4 -14Z M8 -13 Q14 -16 15 -21 Q19 -12 14 -8Z", -6, -22, 0, 14);
  model(c, "gold", "M-5 -13 L3 -20 11 -13 4 -9Z", -5, -20, 16, 4);
  dot(c, 3, -14, 2, "#a8283c");
  model(c, "iron", "M-8 -1 Q-7 -11 8 -10 Q20 -10 17 1 Q14 12 3 12 Q-8 10 -8 -1Z", -4, -10, 8, 23);
  dot(c, 5, 0, 10, shade);
  joint(c, 5, 0, t * .7);
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    model(c, "steel", "M-3 -9 Q2 -10 5 -8 L-1 -6 -5 -2Z", -5, -9, 10, 2);
  }
  c.restore();
  dot(c, 5, 0, 6.5, "#991136");
  dot(c, 6, -1, 4.8 + charge, "#ff3551");
  cel(c, "#250e29", "M6 -6 L9 0 6 5 3 0Z", 0);
  dot(c, 8, -3, 1.6, pearl);
  fleck(c, 6, 0, charge * 2, "#ffe0cc");
  c.restore();
}

export function drawPatrol(c: Pen, e: Enemy, time: number, reduce: boolean) {
  const still = reduce || e.frozen > 0;
  const t = reduce ? 0 : time + e.frozen + e.baseY * .013;
  c.lineJoin = c.lineCap = "round";
  if (e.kind === "flyer") return sentry(c, e, t);
  const wind = e.windup > 0 ? sat(1 - e.windup / (e.kind === "shield" ? .38 : .33)) : 0;
  const drive = e.lunge > 0 ? 1 : 0;
  const stagger = e.stun > 0 || e.stagger > 0;
  const lean = stagger ? .53 : .08 - .33 * wind + .47 * drive - e.hit * 2;
  const stride = e.kind === "beast" ? 64 : 46;
  const m = pose(e, time, stride * (e.large ? 1.46 : 1), !stagger && !wind && !drive,
    lean, stagger ? 7 : 5 * wind + 3 * drive, drive, still);
  if (e.kind === "beast") mastiff(c, e, t, m, wind);
  else officer(c, e, t, m, wind);
}
