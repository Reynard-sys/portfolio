// Local art space faces right with (0,0) planted on the floor. Only the hands,
// feet and head need world targets. All other parts follow their parent joint.
import { bossMovePose, type BossConfig, type Enemy, type Escape } from "./engine";

import { type Pen, ink, brass, paper, cel, dot, joint, limb, pose, sat, mix } from "./cel";
import { dangerTier, DANGER_COLORS, eyeGlint, type Glint } from "./bossEffects";
import { isAntiPogoMove } from "./bosses";
import { phaseColor } from "./tribunal";
import { animal, drone } from "./beasts";
export { drawRunner } from "./runner";

// The tip follows the shoulder with a delay. Both contours share the same
// wave so the scarf can fold back on itself without turning into a rod.
function ribbon(c: Pen, length: number, drop: number, phase: number, color: string) {
  const fold = Math.sin(phase) * 5;
  const end = drop + Math.sin(phase - 1.85) * 5;
  const x = -length;
  c.beginPath();
  c.moveTo(2, -4);
  c.bezierCurveTo(x * 0.46, -8 + fold, x * 0.54, end - 11, x, end);
  c.quadraticCurveTo(x + 6, end - 1, x + 9, end + 2);
  c.quadraticCurveTo(x + 6, end + 3, x + 3, end + 7);
  c.bezierCurveTo(x * 0.55, end - 1, x * 0.47, 6 + fold, 1, 4);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 1.6;
  c.stroke();
  c.beginPath();
  c.moveTo(-2, -2);
  c.bezierCurveTo(x * 0.44, -6 + fold, x * 0.58, end - 8, x + 7, end - 2);
  c.bezierCurveTo(x * 0.6, end - 6, x * 0.47, fold + 1, -2, -2);
  c.fillStyle = "#fff1ce66";
  c.fill();
}

function fist(c: Pen, color: string, size = 1) {
  c.scale(size, size);
  cel(c, color, "M-5 -2 Q-5 -5 -2 -5 Q0 -6 2 -5 Q6 -5 5 0 Q6 4 2 5 Q-5 6 -5 2 Q-7 0 -5 -2Z", 1.45);
  cel(c, "#180d3055", "M-5 0Q-1 4 5 1Q4 6 -2 4Q-5 4 -5 0", 0);
  cel(c, "", "M-5 -1Q0 -3 0 0Q0 1 -2 1 M2 2 V4", 0.8);
  cel(c, "#ffffefa8", "M-4 -3 Q0 -6 3 -3 Q0 -3 -4 -2Z", 0);
}

type Design = BossConfig["id"] | Exclude<Enemy["kind"], "boss">;

function face(c: Pen, id: Design, color: string, light: string, roar: boolean, demon = false, stage = 1, t = 0) {
  if (id === "guard") {
    // The mask hangs clear of the high collar. A slash of orange
    // inside each empty socket points in the direction of the spear.
    cel(c, "#221729", "M-16 -8 Q-13 5 -20 12 L-13 10 L-16 15 Q-7 15 -3 12 L-4 15 L11 9 L15 -7Z");
    cel(c, paper, "M-12 -7 Q-13 4 -5 7 L-4 13 L2 12 L4 15 L12 11 L12 7 Q18 4 14 -7Z", 1.9);
    cel(c, "#aba7c7", "M-11 -5 Q-12 3 -3 7 L-3 12 L1 9 L-2 3 L13 -2Z", 0);
    cel(c, ink, "M-6 -2 Q-1 -2 5 2 Q3 8 -3 5 Q-6 4 -6 -2 M9 2 L15 -2 Q15 8 9 2 M5 8 L7 5 L9 8Z M1 13 L1 9 L3 13 M5 14 L5 10 L6 13 M8 13 L9 9 L10 12", .5);
    cel(c, light, "M-3 1 L4 2 Q1 5 -3 1 M10 2 L14 0 Q13 4 10 2", 0);
    cel(c, "", "M-19 5 Q-15 2 -17 -4 M-15 6 Q-13 3 -14 -1", 1, "#5885a8");
    joint(c, -12, -8, roar ? -.48 : 0);
    cel(c, "#c73f4c", "M0 5 Q-6 -3 -18 0 L-13 -4 L-22 -8 Q-9 -12 -6 -7 L-7 -12 Q2 -7 0 5Z");
    cel(c, light, "M-17 -8 L-8 -7 L-2 -2Z", 0);
    c.restore();
    // An officer's soft peaked cap with a brass anchor.
    cel(c, "#eef3ff", "M-13 0 C-23 -6 -18 -16 -8 -16 C3 -23 16 -15 15 -6 Q5 -1 -13 0Z");
    cel(c, "#9c9fc0", "M-13 -1 Q-24 -9 -11 -15 Q-16 -8 -5 -6 L6 -7Z", 0);
    cel(c, color, "M-14 -4 Q-3 -10 14 -9 L14 -5 Q4 -6 -13 0Z", 1.2);
    cel(c, "#37334a", "M-7 -3 Q4 -7 16 -6 Q22 -6 19 -4 Q12 -1 -7 -3Z", 1.2);
    cel(c, "", "M4 -14 V-8 M0 -10 Q4 -5 8 -11 M2 -13 H6", 1.45, "#bd7438");
    cel(c, paper, "M-18 -7 Q-15 -15 -9 -15 L-11 -12Z M-5 -5 L12 -6 L-1 -4Z", 0);
    cel(c, "", "M-12 -4 Q-7 -2 0 -6", 1, brass);
    dot(c, -11, -2, 2.2, brass);
    cel(c, "#552033", "M-15 0 L-11 2 L-7 13 L-12 11 L-15 14Z");
    cel(c, light, "M-16 10 L-13 5 L-11 10 L-13 15Z", .8);
    return;
  }
  if (id === "shield") {
    cel(c, "#88a8cb", "M-16 3 Q-17 -15 0 -16 Q15 -17 16 3 L14 10 Q0 17 -15 10Z", 2);
    cel(c, "#46557c", "M-15 3 Q-14 -12 -3 -14 Q-11 -6 -6 5 Q4 11 15 4 L13 10 Q-1 15 -14 9Z", 0);
    cel(c, "#26223e", "M-7 -5 Q6 -9 16 -5 Q19 0 16 5 Q6 10 -6 6 Q-10 2 -7 -5Z", 1.5, brass);
    cel(c, light, "M-5 -2 Q3 -2 6 2 Q-3 5 -5 -2 M10 2 Q12 -1 15 -2 Q15 4 10 2", 0);
    cel(c, "", "M-11 -7 Q-6 -16 6 -13 M-7 9 Q1 13 8 10", 1.35, paper);
    cel(c, "#5377ad", "M-1 -16 C-6 -33 -15 -13 -27 -20 Q-25 -15 -21 -14 L-26 -13 Q-17 -9 -13 -14 L-14 -11 Q-8 -17 -5 -14Z");
    cel(c, "#90e7ff", "M-4 -18 Q-8 -22 -14 -18 Q-8 -25 -4 -18 M-24 -18 Q-21 -16 -15 -17 Q-21 -14 -24 -18", 0);
    cel(c, brass, "M-5 -15 L-7 -19 L-1 -20 L2 -16Z");
    cel(c, "#293153", "M-6 6 Q5 10 14 5 L10 13 L3 16 L-5 12Z", 1);
    cel(c, "", "M0 9 L1 12 M4 9 V13 M8 9 L7 12", 1.2, "#90dcf7");
    dot(c, -12, 2, 3.9, ink);
    dot(c, -12, 2, 2.4, brass);
    cel(c, "#b6d1ec", "M-9 -9 Q-5 -17 0 -17 L5 -15 L9 -8 L4 -6 L1 -12Z");
    cel(c, "#274772", "M-5 -12 L-1 -15 L1 -13 L-2 -10Z", 0);
    cel(c, light, "M-16 0 L-23 -6 L-16 -5 L-18 -10 L-12 -6Z", 1);
    return;
  }
  if (id === "blugori") {
    if (stage > 1) c.scale(1, 1.12);
    // Bone diving mask set into a fluted, shark-backed hood.
    cel(c, "#17314f", "M-12 11 Q-27 6 -29 -7 L-22 -5 L-30 -17 L-17 -13 L-20 -24 Q-8 -23 -2 -15 L9 -16 L18 1 L13 12Z", 2);
    cel(c, color, "M-22 2 Q-22 -18 -6 -19 Q11 -22 17 -9 L18 4 L8 15 L-11 14Z", 2);
    cel(c, "#6fc9ec", "M-27 -14 L-17 -11 L-19 -8Z M-16 -21 L-7 -17 L-13 -15Z M-19 -5 Q-12 -23 8 -16 Q-4 -16 -9 -10 L-8 -14Z", 0);
    cel(c, "#11213e", "M-14 3 Q-13 -14 4 -14 Q20 -13 17 5 L14 15 L-4 18 L-13 10Z");
    cel(c, paper, "M-10 2 L-8 -7 L1 -12 L12 -10 L17 -4 L15 4 L11 5 L10 9 L6 8 L4 11 L1 8 L-4 9 L-4 5Z", 1.3);
    cel(c, "#819bb7", "M-10 2 L-8 -7 L0 -11 L-4 -6 L1 -3 L-4 2 L-1 8 L-4 8 L-5 5Z M11 -10 L13 -4 L16 -3Z", 0);
    cel(c, ink, "M-6 -6 L6 -1 Q0 7 -6 -6 M9 -1 L15 -6 Q15 3 9 -1 M4 6 L7 2 L9 6Z", .7);
    cel(c, light, "M-2 -3 L5 -1 Q1 2 -2 -3 M10 -1 L14 -4 L13 -1Z", 0);
    joint(c, 1, 10 + (roar ? 4 : 0), roar ? .12 : 0);
    cel(c, "#4582ac", "M-13 -5 L-5 0 L12 -2 L16 -6 L14 4 Q5 12 -9 6Z");
    cel(c, paper, "M-9 2 L-11 -8 L-4 2 L11 1 L16 -9 L14 3 L9 6 L8 4 L5 6 L3 4 L1 6Z", 1);
    c.restore();
    cel(c, "#1a395d", "M-21 -6 L-15 -8 L-10 -3 L-12 6 L-20 5Z");
    cel(c, "", "M-18 -3 L-16 2 M-15 -4 L-13 1", 1.15, light);
    return;
  }
  if (id === "hannyabal") {
    // Striped nemes and a cobra crest frame the angled profile.
    cel(c, "#133348", "M-27 20 L-20 5 Q-25 -23 -6 -24 Q17 -26 18 -7 L15 11 L22 17 L4 15 L-2 10 L-11 20Z", 2);
    cel(c, "#239399", "M-23 17 L-16 -5 L-8 -8 L-13 16Z M10 -4 L16 -7 L14 7Z", 0);
    cel(c, "", "M-20 -6 L-7 -10 M-19 -1 L-9 -4 M-19 4 L-9 1 M-20 9 L-10 6 M-22 14 L-11 11 M-24 18 L-12 16", 2.3, brass);
    cel(c, stage === 3 ? "#ac203c" : "#f79254", "M-9 -7 L11 -9 L15 -2 L21 3 L14 4 Q13 11 6 12 L9 20 L-4 12 L-10 3Z");
    cel(c, stage === 3 ? "#ff533b" : "#ffce87", "M-5 -4 L12 -6 L13 -1 L18 2 L11 3 L10 8 L1 9Z", 0);
    cel(c, ink, "M-10 -5 Q0 -4 6 1 Q-3 6 -10 -5 M9 0 L14 -5 L14 -1 L11 2Z M-5 6 Q4 11 14 4 Q8 12 10 22 L0 14Z", .6);
    cel(c, light, "M-4 -2 L4 1 Q-1 3 -4 -2 M10 0 L13 -2 L12 1Z", 0);
    cel(c, paper, roar ? "M-2 4 Q5 6 14 3 Q8 16 -2 4Z" : "M-2 4 Q5 7 14 3 Q8 12 -2 4Z", .9);
    cel(c, brass, "M-20 -10 Q-5 -19 17 -13 L17 -8 Q-3 -12 -20 -5Z");
    cel(c, "#ffd365", "M4 -6 C-3 -16 -4 -25 7 -29 Q17 -26 12 -17 L8 -7Z", 1.4);
    cel(c, "#ad243f", "M5 -10 Q-1 -21 7 -25 Q13 -21 5 -10", .8);
    cel(c, paper, "M5 -17 L6 -23 L9 -21Z", 0);
    dot(c, -10, 4, 3, ink);
    dot(c, -10, 4, 1.9, brass);
    for (const s of [-1, 1]) {
      joint(c, s * 14, -10);
      c.scale(s, 1);
      cel(c, "#fff2bd", "M-4 3 Q8 -2 11 -17 Q14 -4 4 6Z");
      cel(c, "#cb7337", "M0 3 Q7 0 10 -8 Q7 2 4 5Z", 0);
      c.restore();
    }
    return;
  }
  if (id === "magellan") {
    for (const s of [-1, 1]) {
      joint(c, s * 13, -5);
      c.scale(s, 1);
      cel(c, "#272139", "M-5 2 Q6 -3 8 -10 L5 -13 L9 -13 L8 -27 Q22 -12 6 6Z", 2);
      cel(c, light, "M0 2 Q12 -5 10 -22 Q17 -8 4 3Z", 0);
      cel(c, "", "M6 -3 L11 -2 M8 -7 L13 -6 M10 -12 L14 -11", 1.6);
      c.restore();
    }
    cel(c, demon ? "#c01d48" : "#b98fac", "M-14 -7 L11 -9 L16 -2 L21 5 L15 5 L11 13 L-4 11 L-14 1Z");
    cel(c, demon ? "#651437" : "#775074", "M-12 -5 L11 -6 L8 -1 L4 4 L-1 3 L0 9 L-10 4Z", 0);
    cel(c, "#161328", "M-13 -4 L1 -1 L5 3 L-2 4 L-7 1 L-6 5 L2 7 L15 4 L14 13 L11 12 L11 17 L8 15 L6 21 L-3 16 L-7 17 L-14 9Z");
    cel(c, paper, "M-6 -1 L4 2 Q-3 4 -6 -1 M9 1 L14 -3 L14 0Z", .5);
    cel(c, light, "M-12 2 L-7 9 L-6 14 L-10 10Z M0 13 L6 17 L5 20Z", 0);
    cel(c, paper, roar || demon ? "M-4 6 L2 7 L4 12 L6 7 L15 5 L12 11 L11 8 L8 13 L-1 11Z" : "M-2 7 L13 6 L9 9 L2 9Z", .6);
    cel(c, "#282344", "M-15 -2 L-22 -15 L-5 -22 L12 -19 L19 -13 L13 -5Z", 2);
    cel(c, "#514170", "M-20 -14 L-6 -20 L10 -18 L-9 -16 L-15 -10Z", 0);
    cel(c, "#0d0c1c", "M-13 -6 Q1 -12 14 -8 L22 -4 L-10 -2Z");
    cel(c, "", "M-14 -6 Q-3 -12 15 -9", 1.2, brass);
    cel(c, demon ? light : brass, "M-8 -16 L1 -14 L4 -18 L6 -14 L14 -16 L9 -11 L4 -10 L-3 -11Z", 1);
    return;
  }
  if (id === "rhino") {
    cel(c, "#858aaa", "M-17 -5 L-23 -16 L-13 -13 L-6 -18 L10 -15 L17 -5 L21 4 L16 13 L-1 14 L-16 6Z", 2);
    cel(c, "#393551", "M-21 -14 L-15 -12 L-12 -7 L-16 -6Z M-14 -3 L7 -7 L14 4 L-7 9Z", 0);
    cel(c, ink, "M-9 -3 L8 -4 L3 2 L-5 1Z");
    cel(c, light, "M-5 -2 L5 -3 L2 0 L-2 0Z", 0);
    cel(c, "#4a4059", "M-17 -7 L-8 -19 L9 -17 L15 -8 L-3 -5 L-10 -7 L-17 1Z");
    cel(c, "#c7c9e0", "M-14 -9 L-8 -17 L9 -16 L-6 -14Z", 0);
    cel(c, light, "M-9 -9 L-5 -13 L-4 -10 L9 -12 L1 -9Z", 0);
    cel(c, "#fff5c9", "M2 -6 L10 -21 L12 -7 Q22 -11 27 -25 Q31 -6 15 5 L8 3Z", 1.9);
    cel(c, "#f59248", "M5 -6 L10 -17 L9 -5Z M12 -3 Q22 -5 26 -16 Q24 -3 16 3Z", 0);
    if (stage > 1) cel(c, paper, "M18 -7 L27 -25 Q29 -11 21 -5Z", 1, "#ffbe44");
    cel(c, "#716f8c", "M-6 6 L1 2 L16 0 L22 4 L20 11 L14 15 L1 14Z");
    cel(c, "#bdbbd1", "M-4 6 L4 3 L17 1 L20 4 L8 4Z", 0);
    cel(c, ink, "M11 7 Q8 1 14 5Z M17 6 L20 4 L19 7Z", .5);
    cel(c, paper, roar ? "M-2 7 L15 9 L10 14 L2 12Z" : "M0 8 L16 10 L5 11Z", .8);
    dot(c, -11, -5, 1.6, brass);
    return;
  }
  // The bull's heavy forelock hangs low over a single visible eye.
  for (const s of [-1, 1]) {
    joint(c, s * 11, -6);
    c.scale(s, 1);
    cel(c, "#ffeac1", "M-4 -4 Q13 0 21 -21 C22 -8 20 3 5 6 L-3 6Z");
    cel(c, "#c38b71", "M1 1 Q14 0 19 -13 Q15 1 5 5Z", 0);
    cel(c, "#615059", "M5 -2 L10 -4 L13 4 L7 6Z", 1);
    cel(c, light, "M7 -2 L9 -3 L11 4 L9 4Z", 0);
    c.restore();
  }
  cel(c, "#fff0da", "M-14 0 C-15 -16 13 -15 14 -3 Q18 14 3 14 Q-13 15 -14 0Z", 1.8);
  cel(c, "#362436", "M-14 2 Q-17 -12 -9 -13 Q-4 -19 2 -14 C11 -18 16 -11 15 -5 Q9 -8 8 0 Q6 -2 5 -5 Q3 2 -4 4 L-3 0 Q-9 6 -14 2Z");
  cel(c, "#84515b", "M-12 -5 Q-11 -16 1 -13 Q-6 -12 -7 -7 Q-10 -10 -12 -5", 0);
  cel(c, "#372031", "M-16 -3 Q-25 -10 -14 -16 L-18 -20 L-7 -18 L-5 -24 L2 -19 Q11 -23 17 -13 L12 -14 L19 -7 L9 -9 L5 -1 L2 -7 L-4 1 L-6 -5 L-13 4Z");
  cel(c, "#945150", "M-15 -9 Q-17 -14 -9 -15 L-11 -17 L-4 -15 L-4 -20 L2 -16 L11 -17 L3 -13 L-5 -10 L-4 -13Z", 0);
  cel(c, ink, "M5 1 L18 -7 L14 2Z");
  dot(c, 11, -1, 2.2, ink);
  dot(c, 11.7, -1.5, 1.65, light);
  cel(c, "#ffac96", "M-5 6 C-2 -2 21 -1 18 9 Q17 16 5 15 Q-8 14 -5 6Z");
  cel(c, "#be6265", "M-4 7 Q2 14 17 9 Q15 15 4 14 Q-4 13 -4 7", 0);
  if (stage > 1) for (const x of [4, 13]) {
    const p = (t / .9 + .17) % 1;
    joint(c, x + p * 14, 6 + p * 19, -.48);
    c.scale(1 - p, 1 - p);
    cel(c, "#fff3dabe", "M0 0 Q-8 9 -3 12 Q1 15 4 10 Q5 6 0 0", 0);
    c.restore();
  }
  dot(c, 4, 6, 1.65, ink);
  dot(c, 13, 5, 1.65, ink);
  cel(c, "", "M5 7 C-1 19 18 19 12 6", 3.7);
  cel(c, "", "M5 7 C-1 19 18 19 12 6", 2.2, brass);
}

function weapon(c: Pen, id: Design, light: string, guarding: boolean, stage = 1, t = 0) {
  if (id === "shield") {
    c.rotate(guarding ? 0 : -.82);
    c.scale(1.05, 1.04);
    cel(c, "#23324d", "M-12 -19 L-3 -18 L4 -27 L12 -19 L18 -21 L17 3 L15 2 L12 13 L5 23 L-8 15Z", 1.7);
    cel(c, guarding ? light : "#6a7892", "M-10 -17 L-6 -13 L-9 5Z M1 -21 L4 -25 L8 -20Z M14 -13 L17 -18 L16 -3Z", 0);
    cel(c, "#89abda", "M-8 -16 Q3 -26 15 -18 Q20 10 5 22 Q-9 16 -8 -16Z", 1.9);
    cel(c, "#2a3659", "M-5 -15 Q4 -22 12 -16 Q16 8 5 17 Q-5 12 -5 -15Z", 1.2);
    cel(c, "#4a5a84", "M-4 -14 Q0 -18 5 -17 V15 Q-4 9 -4 -14Z", 0);
    cel(c, "", "M4 -7 V7 M-1 1 Q4 12 10 1 M1 -4 H8", 2, brass);
    cel(c, "", "M-5 -17 Q5 -24 13 -17", 1.7, paper);
    cel(c, light, "M-4 -12 L4 -17 L13 -13 L4 -14Z M0 10 L5 14 L11 9 L5 17Z", 0);
    cel(c, paper, "M-8 -13 L-6 -14 L-6 -5Z M15 -8 L16 -3 L14 3Z", 0);
    dot(c, 4, -18, 1.5, brass);
    if (guarding) cel(c, paper, "M12 -22 L13 -17 L18 -16 L13 -15 L12 -9 L11 -15 L5 -16 L11 -17Z", 0);
    return;
  }
  if (id === "rhino") {
    cel(c, "#8394ab", "M-10 -8 Q2 -12 10 -7 Q15 -4 11 6 Q2 12 -9 8Z");
    cel(c, light, "M-6 -6 Q1 -9 7 -6 L10 -2 Q0 -5 -6 -2Z", 0);
    return;
  }

  cel(c, "#955333", "M-2 13 V-31 H2 V13Z");
  cel(c, brass, "M-3 -18 H3 V-23 H-3Z M-3 10 H3 V14 H-3Z", 1);
  switch (id) {
    case "blugori":
      if (stage > 1) for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + t * 5;
        dot(c, 11 + Math.cos(a) * 23, -28 + Math.sin(a) * 25, 1.6, "#8bffff");
      }
      cel(c, stage === 3 ? "#1a0d24" : "#285277", "M-12 -40 Q6 -31 18 -48 Q33 -36 26 -21 L23 -23 Q20 -12 9 -7 Q10 -21 -12 -20 L-6 -27Z", 2);
      cel(c, stage === 3 ? "#ff4668" : paper, "M18 -46 Q30 -36 25 -24 L22 -26 Q20 -15 12 -11 Q23 -30 18 -46Z", .95);
      cel(c, stage === 3 ? "#632744" : light, "M-8 -36 Q8 -30 16 -41 L17 -31 L11 -29 L17 -27 L13 -18 Q8 -25 -8 -23 L-2 -28Z", 0);
      cel(c, "#143655", "M-6 -35 L7 -32 L7 -25 L-3 -24 L0 -29Z", 1);
      dot(c, 1, -29, 3, brass);
      dot(c, 1, -29, 1.3, ink);
      break;
    case "minotaurus":
      cel(c, stage === 3 ? "#170d25" : "#464659", "M-8 -8 L-12 -37 L-9 -47 L9 -47 L12 -37 L8 -8Z", 2);
      cel(c, stage === 3 ? "#ff3856" : "#8891a5", "M-9 -40 L-6 -45 H6 L8 -40Z M-6 -36 L0 -38 L-3 -12Z", 0);
      cel(c, light, "M-9 -42 H9 V-39 H-9Z M-7 -13 H7 V-10 H-7Z", .9);
      cel(c, "#20182e", "M3 -36 L7 -31 L4 -25 L6 -21 L3 -15 L0 -22Z", .9);
      for (const side of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          joint(c, side * (11 - j), -38 + j * 8);
          c.scale(side, 1);
          cel(c, stage === 3 ? "#ff4760" : stage === 2 ? "#ffbf43" : paper, "M-2 -3 L7 -2 -1 3Z", 1);
          c.restore();
        }
      }
      break;
    case "hannyabal":
      for (let i = 0; i < 2; i++) {
        joint(c, 0, 0, i * Math.PI);
        if (stage > 1) {
          joint(c, 3, -21, .1 * Math.sin(t * 12 + i));
          c.scale(1, 1 + .14 * Math.sin(t * 14 + i));
          cel(c, "#ff5a36", "M0 4 Q-16 -7 -7 -22 L-6 -13 Q4 -23 -2 -38 Q7 -34 8 -22 L14 -28 Q21 -8 0 4Z", 1);
          cel(c, "#ffd866", "M1 1 L-5 -11 L0 -8 L3 -28 L7 -14 L12 -19 Q12 -7 1 1", 0);
          c.restore();
        }
        cel(c, brass, "M-2 0 V-30 H2 V0Z", 1);
        cel(c, light, "M-2 -18 Q21 -24 6 -47 L5 -37 L0 -41 Q5 -30 -3 -26Z", 1.8);
        cel(c, paper, "M2 -23 Q14 -31 7 -41 Q17 -32 2 -23Z", 0);
        cel(c, brass, "M-5 -24 L0 -28 L5 -24 L0 -18Z", 1);
        dot(c,0,-24,1.9,"#0e6978");
        c.restore();
      }
      break;
    case "magellan":
      cel(c, light, "M-3 -18 L-11 -27 -10 -39 -6 -30 -2 -28 0 -46 4 -28 8 -32 10 -39 10 -25 2 -18Z");
      cel(c, paper, "M0 -39 L2 -27 0 -23Z", 0);
      cel(c, brass, "M-6 -24 L0 -26 L7 -24 L2 -17 L-3 -17Z", 1);
      cel(c, ink, "M-3 -23 L0 -20 L3 -23Z", .6);
      break;
    default:
      cel(c, "#7085a7", "M-6 -22 Q-4 -30 -8 -34 L-3 -32 L1 -48 Q3 -33 10 -31 L8 -27 L12 -28 Q10 -18 4 -16 L5 -23 L1 -21Z", 1.7);
      cel(c, paper, "M1 -44 Q3 -33 9 -31 L6 -26 L1 -29 L0 -24Z M10 -26 L7 -21 L7 -25Z", 0);
      cel(c, brass, "M0 -30 L3 -26 L0 -23 L-2 -27Z", .9);
  }
}

function hydras(c: Pen, color: string, t: number, cast: number, demon: boolean, stage: number) {
  if (demon) {
    joint(c, 0, -42 - cast * 10, .06 * Math.sin(t * 4));
    cel(c, "#851731", "M-27 31 Q-36 22 -32 4 L-40 -18 L-24 -10 L-28 -29 L-7 -13 L1 -22 L9 -12 L31 -25 L26 -9 L38 -14 L29 7 Q35 24 26 35Z", 2);
    cel(c, "#f5274b", "M-26 21 L-30 -5 L-16 0 L-22 -20 L-6 -8 L1 -16 L10 -7 L25 -18 L18 2 L30 -6 L23 18 L5 10Z", 0);
    cel(c, "#33132e", "M-22 -4 L-2 4 L-14 10Z M6 3 L24 -4 L15 9Z", 0);
    cel(c, paper, "M-17 0 L-4 4 L-11 5Z M10 3 L20 -1 L14 5Z", 0);
    c.restore();
  }
  for (const s of [-1, 1]) {
    const x = s * (41 + Math.sin(t * 4 + s) * 4) + cast * (s > 0 ? 16 : 6);
    const y = -33 + Math.cos(t * 5 + s) * 5 - cast * (s < 0 ? 12 : -10);
    c.beginPath();
    c.moveTo(s * 11, 12);
    c.bezierCurveTo(s * 45, -4, x - 16, y + 7, x, y);
    c.lineWidth = 14;
    c.strokeStyle = ink;
    c.stroke();
    c.lineWidth = 7;
    c.strokeStyle = color;
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = "#ffe1ff";
    c.stroke();
    joint(c, x, y, Math.sin(t * 5 + s) * .23 + cast * .32);
    const headSize = stage > 1 ? 1.56 : 1.18;
    c.scale(headSize, headSize);
    cel(c, demon ? "#801230" : "#532081", "M-6 5 L-18 2 L-13 -2 L-22 -7 L-10 -6 L-15 -15 L-7 -11 L0 0Z");
    const drip = (t * 1.35 + .2 * s + 1) % 1;
    dot(c, 8, 8 + (stage > 1 ? 34 : 14) * drip, 2 * (1 - drip), color);
    cel(c, color, "M-7 4 Q-5 -2 -10 -13 Q-5 -11 -1 -7 Q7 -10 14 -3 Q15 0 4 0 Q5 5 13 4 Q10 9 1 7Z");
    cel(c, ink, "M-4 -6 L6 -3 L1 0Z", 0);
    cel(c, paper, "M-1 -4 L4 -3 L1 -2Z M6 0 H10 L8 4Z M1 6 L4 2 L4 6Z", 0);
    c.restore();
  }
}

function mantle(c: Pen, id: Design, color: string, light: string, t: number, reach: number, demon: boolean, stage: number) {
  if (id === "magellan" || id === "hannyabal") {
    const royal = id === "hannyabal";
    joint(c, -4, 0, Math.sin(t * 5) * 0.09 + reach * 0.57);
    cel(c, royal ? "#762143" : "#3b205e", "M-10 -6 Q-23 24 -42 24 Q-36 28 -28 27 L-34 32 Q-20 35 -12 30 L-15 35 Q4 35 14 21 L8 -5Z");
    cel(c, color, "M-10 -3 Q-19 21 -36 24 Q-19 26 -9 11 Q-11 23 -26 30 Q-11 30 -4 19 L-7 28 Q6 23 6 5Z", 0);
    c.restore();
    if (royal) {
      ribbon(c, 51 + 7 * reach, 19 - reach * 25, t * 6 - 1, "#1ab6b4");
      ribbon(c, 38 + 10 * reach, 11 - reach * 25, t * 6, brass);
    } else {
      for (const s of [1, -1]) {
        joint(c, 0, 0, s * (Math.sin(t * 6) * 0.18 - reach * 0.55));
        c.scale(-s, 1);
        cel(c, color, "M1 4 Q23 -36 44 -23 Q32 -16 40 7 Q28 -4 23 11 Q16 2 8 16Z");
        cel(c, "", "M4 2 Q18 -17 29 -19 Q28 -9 36 2 M29 -19 Q23 -11 23 6 M28 -18 Q14 -9 11 9", 1.5);
        cel(c, light, "M10 -5 Q26 -28 41 -23 Q28 -23 10 -5Z", 0);
        c.restore();
      }
      hydras(c, light, t, reach, demon, stage);
    }
  } else if (id === "guard" || id === "shield") {
    joint(c, 0, 0, -.09 + .12 * Math.sin(t * 5) + .55 * reach);
    cel(c, color, "M-6 -7 Q-22 -7 -29 14 L-23 11 L-34 25 L-25 22 L-28 29 L-9 22 L-2 26 L6 8Z");
    cel(c, "#180e2b99", "M-10 -4 L-24 12 L-16 8 L-30 23 L-18 17 L-23 25 L-7 20 L0 14Z", 0);
    cel(c, light, "M-26 10 Q-20 -3 -12 -4Z M-25 23 L-14 17 L-21 22Z", 0);
    c.restore();
  } else if (id === "rhino") {
    for (let i = 0; i < 3; i++) {
      joint(c, -26 + i * 5, -3 - i * 6, -.7 + i * .16);
      cel(c, "#392432", "M-5 6 V-13 H4 V7Z");
      cel(c, light, "M-6 -14 H5 V-10 H-6Z M-4 -7 H3 V-5 H-4Z", .8);
      const puff = (t * (stage > 1 ? 2.8 : 1.4) + i / 3) % 1;
      if (stage === 3) {
        joint(c, 0, -13);
        c.scale(1, 1.25 - .4 * puff);
        cel(c, "#ff4a24", "M-4 0 L-6 -16 L-3 -12 L1 -28 L3 -14 L6 -20 L4 0Z", 0);
        cel(c, "#fff5ad", "M-2 0 L0 -16 L3 0Z", 0);
        c.restore();
      } else if (stage === 2) {
        dot(c, -2, -15 - 22 * puff, 8 * (1 - puff), "#ffefe3bd");
      }
      c.translate(0,-13-puff*15);
      c.scale(1-puff,1-puff);
      cel(c, light, "M0 0 Q-7 -4 -4 -9 L-2 -6 L-2 -15 Q6 -9 0 0", 0);
      c.restore();
    }
    cel(c, "#596683", "M-8 -11 Q-28 -9 -27 8 Q-26 22 -11 24Z");
    cel(c, "#eee1d4", "M-23 0 Q-30 -1 -34 -8 Q-32 3 -25 7Z M-25 10 Q-31 12 -34 9 Q-31 17 -23 17Z");
  } else if (id === "blugori") {
    ribbon(c, 44 + reach * 11, 16 - reach * 23, t * 5, stage > 1 ? "#c82b50" : "#2879ab");
    ribbon(c, 40 + reach * 9, 7 - reach * 26, t * 5 + 2, light);
  } else if (id === "minotaurus") {
    joint(c, -12, 24, .18 * Math.sin(t * 5) + .6 * reach);
    cel(c, "", "M0 0 Q-24 11 -30 -10", 5);
    cel(c, "", "M0 0 Q-24 11 -30 -10", 2.7, paper);
    cel(c, "#78424b", "M-30 -6 Q-41 -11 -35 -22 L-32 -17 L-29 -25 Q-22 -16 -30 -6Z");
    c.restore();
  }
}

function pauldron(c: Pen, id: Design, color: string, light: string) {
  if (id === "rhino") {
    cel(c, "#3c354b", "M-14 10 Q-17 -13 -4 -14 Q9 -15 11 3 L7 9 L1 5 L-7 11Z", 2);
    cel(c, color, "M-14 1 L-11 -10 L-3 -15 L5 -11 L9 -4 L-4 -8Z");
    cel(c, "#d7d5ef", "M-12 -5 L-10 -10 L-3 -14 L3 -11 L-5 -11Z", 0);
    cel(c, light, "M-12 3 L-5 -4 L-3 -2 L-10 5Z M-6 5 L0 -2 L2 -1 L-2 5Z M1 3 L5 0 L7 4Z", 0);
    cel(c, paper, "M-10 -8 L-20 -17 L-14 -3Z M-13 0 L-23 -5 L-14 6Z");
  } else if (id === "minotaurus") {
    cel(c, color, "M-12 8 L-16 11 L-14 4 L-18 5 Q-15 -14 -3 -14 Q11 -13 11 5 L6 3 L8 9 L1 6 L-4 10 L-5 6Z", 1.8);
    cel(c, "#412634", "M-14 0 Q-10 -16 0 -12 Q8 -9 2 -4 Q-3 -5 -4 -1 Q-5 4 -11 1Z", 0);
    cel(c, "#a46f5d", "M-12 -3 Q-9 -12 -1 -11 L-8 -7Z", 0);
    cel(c, "#c69079", "M-11 4 L-4 5 L2 1 L1 4 L7 4 L-3 8Z", 0);
  } else if (id === "blugori") {
    cel(c, "#113358", "M-14 7 Q-18 -11 -3 -13 Q11 -12 12 4 L8 1 L7 8 L0 4 L-11 11Z", 2);
    cel(c, color, "M-13 3 Q-12 -13 0 -11 L8 -5 L-1 -5Z", 0);
    cel(c, light, "M-12 -3 Q-9 -11 -3 -10 L-7 -7 L0 -8Z M-10 6 L-2 -2 L3 -1Z M-3 6 L4 0 L6 2Z", 0);
    cel(c, paper, "M-12 -6 L-20 -11 L-14 -1Z M-5 -10 L-10 -17 L1 -12Z");
  } else if (id === "hannyabal" || id === "magellan") {
    const gold = id === "hannyabal" ? brass : "#e5ae67";
    cel(c, gold, "M-14 0 Q-6 -16 8 -6 L10 2 L5 3 L6 9 L2 6 L0 11 L-2 6 L-6 10 L-6 5 L-11 7 L-10 2Z");
    cel(c, color, "M-13 0 Q-7 -14 7 -6 L9 0 Q-2 -3 -13 0Z", 1.2);
    cel(c, paper, "M-10 -3 Q-6 -10 2 -7 L-5 -6Z M-7 2 L-1 1 L4 2Z", 0);
    cel(c, light, "M-4 -3 L0 -6 L4 -3 L0 0Z", .8);
  } else {
    cel(c, color, "M-11 4 Q-12 -11 -1 -10 Q8 -9 10 3 L6 6 L-2 3 L-11 8Z");
    cel(c, "#170f2f99", "M-10 6 L-7 -4 L-4 0 L6 -2 L9 4 L-3 2Z", 0);
    cel(c, light, "M-9 0 Q-6 -11 4 -7 L-3 -6Z M-10 5 L-3 1 L6 4 L-3 3Z", 0);
    dot(c,-5,-3,1.2,brass);
  }
}

// A mechanical cuff turns with the wrist, separate from the shoulder plate.
function gauntlet(c: Pen, id: Design, light: string, t: number) {
  cel(c, "#413553", "M-9 -11 L9 -11 L10 -3 L7 1 L-7 1 L-10 -3Z");
  cel(c, light, "M-9 -9 H9 V-7 H-9Z M-8 -4 H8 L6 -2 H-6Z", 0);
  if (id === "blugori") {
    dot(c, -1, -6, 5.5, ink);
    dot(c, -1, -6, 4, brass);
    cel(c, ink, "M-3 -7 L-1 -9 L1 -7 L0 -6 L1 -3 H-3 L-2 -6Z", 0);
  } else if (id === "minotaurus") {
    joint(c, -8, -7, .65 + .23 * Math.sin(t * 6));
    for (let i = 0; i < 3; i++) {
      cel(c, "", "M-2 2 Q-2 -2 2 0 V6 Q2 9 -2 7Z", 3.3);
      cel(c, "", "M-2 4 V1 Q0 -2 2 1 V5", 1.5, i === 2 ? light : "#a9a0a4");
      c.translate(0, 5);
      c.rotate(-.38);
    }
    c.restore();
  } else {
    cel(c, paper, "M-7 -9 L-13 -14 L-10 -6Z M-9 -4 L-16 -6 L-8 0Z", 1.2);
  }
}

function torso(c: Pen, id: Design, color: string, light: string) {
  const bull = id === "minotaurus", rhino = id === "rhino", ape = id === "blugori";
  const broad = bull || rhino || ape;
  const uniform = bull ? "#30243b" : rhino ? "#905040" : color;
  cel(c, uniform, broad ?
    "M-16 0 C-26 -12 -22 -29 -9 -29 L9 -29 C23 -29 25 -7 15 2 Q2 9 -16 0Z" :
    "M-14 2 Q-10 -6 -17 -18 Q-21 -30 -7 -29 L10 -28 Q19 -28 16 -17 Q12 -9 16 2 Q5 8 -14 2Z", 1.9);
  cel(c, "#130e3066", "M-13 -23 Q-8 -10 13 -8 Q1 -4 -1 -6 L4 2 L-11 1Z", 0);
  if (bull) {
    cel(c, "", "M-18 -19 Q0 -13 19 -19 M-18 -11 Q0 -5 19 -11 M-15 -3 Q0 2 15 -3", 3.55, "#ffedcf");
    cel(c, "#5a3241", "M-17 -23 L-11 -26 L13 -5 L9 0Z", 1);
    cel(c, light, "M-4 -13 L2 -17 L7 -12 L2 -7Z", 1.3);
  } else if (rhino) {
    cel(c, "#b1bad1", "M-18 -18 Q4 -27 20 -17 L19 -10 Q3 -18 -17 -9Z M-16 -8 Q3 -16 19 -9 L15 0 Q3 -7 -15 0Z");
    cel(c, "", "M-7 -13 Q5 -19 17 -13 M-9 -4 Q4 -10 15 -5", 1.25, paper);
    cel(c, ink, "M-4 -16 L5 -20 L15 -16 L12 -6 L4 -3 L-2 -6Z");
    cel(c, light, "M-2 -14 L2 -15 L4 -7 L1 -8Z M4 -16 L8 -16 L7 -6 L5 -7Z M10 -15 L13 -14 L10 -8Z", 0);
  } else if (ape) {
    cel(c, "#77b6d3", "M-13 -21 Q2 -28 15 -21 Q25 -5 10 0 Q-11 2 -13 -21Z", 1.1);
    cel(c, "", "M-17 -22 Q-4 -7 20 -18", 4, "#152a4a");
    cel(c, "", "M-15 -22 Q-4 -8 19 -18", 1.6, light);
    cel(c, "#16345a", "M-11 -16 L-5 -8 L-3 -12 L1 -6 L11 -8 L15 -14 L16 -6 L9 -3 L-5 -4Z", 0);
    cel(c, "", "M5 -15 V-5 M1 -12 H9 M-1 -10 Q4 -2 11 -10", 1.55, brass);
  } else if (id === "hannyabal") {
    cel(c, "#f0a469", "M-12 -23 Q1 -21 13 -23 Q20 -5 10 1 Q-8 3 -12 -23Z");
    cel(c, brass, "M-16 -25 L16 -25 Q11 -6 -16 -25Z");
    cel(c, "#136773", "M-12 -6 Q4 -1 12 -6 L17 6 L9 4 L5 14 L0 5 L-20 8Z");
    cel(c, brass, "M-14 1 L4 2 L12 0 L5 9 L4 4Z", 0);
    cel(c, "#ae4a3b", "M-7 -13 L-3 -10 L8 -10 L-1 -8Z", 0);
  } else if (id === "magellan") {
    cel(c, "#19152f", "M-18 10 L-12 -9 L-16 -30 H14 L12 -9 L21 8 L7 4 L4 11 L1 4Z");
    cel(c, color, "M-12 -19 L4 -12 L17 -22 L10 -5 L2 0Z", 1);
    cel(c, "", "M-10 -18 L3 -10 L13 -17 M-10 5 L0 -9 L8 4", 1.3, brass);
    for (const x of [-3, 7]) for (const y of [-10, -6, -2]) dot(c,x,y,1,brass);

  } else {
    cel(c, paper, "M-14 -24 Q3 -19 15 -24 L6 -10Z", 1);
    cel(c, "", "M-13 -23 Q-4 -12 5 -10 L14 -21", 1.6, brass);
    dot(c, 5, -7, 1.4, brass);
    cel(c, "#121329", "M-13 -16 L12 -8 L15 -12 L-12 -21Z", 1);
    cel(c, light, "M-6 -16 L-4 -17 L1 -13 L-2 -12Z", 0);
  }
  cel(c, ape ? "#f5b04d" : ink, broad ? "M-17 -4 Q0 1 17 -4 L15 2 Q0 7 -16 1Z" : "M-13 -5 Q0 -2 14 -6 L14 0 Q3 3 -13 0Z", 1.15);
  dot(c, 5, -1, 3.6, ink);
  dot(c, 5, -1, 2.4, broad ? brass : light);
}

export function drawJailer(c: Pen, e: Enemy, g: Escape, cfg: BossConfig | undefined, reduce: boolean) {
  const id: Design = e.kind === "boss" ? (cfg ?? g.activeBossConfig).id : e.kind;
  const move = cfg ? g.bossMove : "idle";
  const phase = g.bossSubPhase;
  const still = reduce || e.frozen > 0;
  const hurt = e.hit > 0.055 && !reduce;
  // While frozen the simulation still advances, but this actor's clock stops.
  const t = reduce ? 0 : (g.local + e.frozen) + e.baseY * 0.013;
  c.lineCap = c.lineJoin = "round";
  if (id === "flyer") {
    drone(c, e, t, hurt);
    return;
  }
  const stage = cfg ? g.bossLastPhase : 1;
  const demon = id === "magellan" && stage >= 3;
  const tempo = stage === 3 ? 1.75 : stage === 2 ? 1.35 : 1;
  const ape = id === "blugori", bull = id === "minotaurus", rhino = id === "rhino";
  const prince = id === "hannyabal", chief = id === "magellan";
  const sentinel = id === "shield";
  const color = hurt ? paper : demon ? "#8d1733" : stage === 3 && ape ? "#162d4d" : stage === 3 && prince ? "#b82039" : id === "minotaurus" ? "#efe1cc" :
    id === "rhino" ? "#78839e" : id === "blugori" ? "#397aab" : cfg?.primary ??
    (id === "beast" ? "#4b7752" : id === "guard" ? "#743154" : "#375280");
  const light = hurt ? paper : demon ? "#ff4566" : stage > 1 && (rhino || ape) ? phaseColor(g) : cfg?.accent ??
    (id === "beast" ? "#cdff82" : id === "guard" ? "#ff893a" : "#60dbff");
  const heavy = id === "blugori" || id === "rhino" || id === "minotaurus";
  const poseBucket = cfg ? bossMovePose(move) : "idle";
  const exposed = Boolean(cfg && g.bossExposed !== null);
  const counter = isAntiPogoMove(move);
  const rising = counter && phase === 1;
  const flight = poseBucket === "dive" && !counter;
  const dive = flight && phase === 2;
  const air =
    (flight && phase < 3) || (counter && phase < 3 && phase > 0 && (poseBucket === "dive" || prince)) ||
    ((move === "scorchingSpiral" || move === "verdictPillars") && phase < 2) ||
    move === "reposition";
  const sweep = (e.sweepActive ?? 0) > 0;
  const lunging = e.lunge > 0;
  const spinning = poseBucket === "spin" && lunging;
  const roar = move === "roar";
  const cast = poseBucket === "channel" && phase === 1;
  const lock = flight && phase === 1;
  const loading = lock || (e.windup > 0 && !cast);
  const progress = loading ? sat(1 - (lock ? g.bossTimer : e.windup) / (cfg ? g.bossWindupDuration : 0.4)) : 0;
  // Load the weight early, then hold a distinct silhouette before release.
  const u = sat(progress / .55) - 1;
  const wind = cfg ? 1 + 2.5 * u ** 3 + 1.5 * u ** 2 + Math.max(0, progress - .55) * .18 : progress;
  const tremor = !still && progress > .72 ? Math.sin(t * 75) * 1.8 : 0;
  const brace = poseBucket === "dash" || poseBucket === "spin" || !cfg ? wind : 0;
  const overhead = poseBucket === "cleave" || lock ? wind : 0;
  const channel = poseBucket === "channel" ? wind : 0;
  const landed = flight && phase === 3 ? sat(g.bossTimer / (cfg?.recovery ?? 0.4)) : 0;
  const guard = e.parryStance > 0;
  const stagger = e.stagger > 0 || e.stun > 0 || exposed;
  const strike = sweep || dive || lunging || rising;
  const tier = cfg && loading ? dangerTier(g, e, cfg) : null;
  const glint: Glint | null = cfg && !stagger && (stage > 1 || loading || strike) ? {
    progress: loading ? Math.max(.05, progress) : 0,
    color: tier?.color ?? light, core: tier?.core ?? paper, climax: tier === DANGER_COLORS.climax,
    trail: !still && (lunging || dive || rising), eye: stage === 3 && bull ? "#ff2349" : phaseColor(g),
  } : null;
  if (cfg && !still) {
    const vertical = dive || rising || (move === "volcanicUppercut" && sweep);
    const snap = vertical ? -.16 : strike ? .18 : 0;
    const impactAge = g.effects.find(f => f.kind === "slam" && f.age < .18 && Math.abs(f.x - e.x) < 75)?.age;
    const rebound = impactAge === undefined ? 0 : .22 * Math.exp(-impactAge * 16) * Math.cos(impactAge * 38);
    const sx = 1 + (strike ? snap : rebound || .14 * wind);
    c.scale(sx, 1 / sx);
  }
  const reach = strike ? 1 : cast ? sat(g.bossTimer * 4) : 0;
  // Each attack has a different centre of gravity. The furnace coils
  // around its horn, the club travels overhead, the chain fires waist high.
  const hammer = bull && (move === "awakenedFrenzy" || move === "tempoSmash");
  const coil = rhino && (move === "hornPlow" || move === "boilerRicochet" || move === "gauntletGeysers");
  const toss = ape && (move === "harpoonReel" || move === "anchorPendulum");
  const burst = prince && move === "scorchingSpiral" && cast && !still ? sat(g.bossTimer / .38) : 0;
  const flip = rhino && (sweep || move === "volcanicUppercut") ? sat((e.sweepActive ?? 0) / .24) : 0;
  const load = coil ? .87 : hammer ? -.58 : sentinel ? .42 : prince ? -.35 :
    chief ? -.23 : brace ? -.21 : -.38;
  const drive = chief ? .26 : prince ? .78 : rhino ? .61 : sentinel ? .32 : .52;
  const lean = stagger ? .63 : roar ? -.31 : (stage - 1) * .07 + load * wind + drive * reach +
    landed * .66 + (dive ? .32 : 0) - flip * .92 - e.hit * 2.6;
  const lift = stagger ? 8 : roar ? -3 : (coil ? 8 : hammer ? -5 : sentinel ? 8 : 4) * wind +
    (hammer || coil ? 7 * reach : 0) - overhead * 7 - channel * 3 + landed * 9 +
    (lunging ? 5 : 0) - burst * 7 - flip * 6;
  const walk = !still && !stagger && !air && !cfg?.flying && !e.windup && !strike && move === "idle";
  const m = pose(e, g.local, (rhino ? 43 : bull ? 74 : prince ? 80 : id === "beast" ? 66 : 58) * (cfg?.scale ?? (e.large ? 1.46 : 1)), walk, lean, lift, reach, still);
  const step = m.gait * Math.cos(m.stride);
  const bob = Math.sin(t * (heavy ? 3.5 : 4) * tempo) * (stage === 3 ? 2 : 1.25 * tempo) - Math.cos(2 * m.stride) * 2 * m.gait;
  if (id === "garmr" || id === "beast" || id === "manticore") {
    animal(c, id, t, m, wind, air, roar, hurt, light, move, cast,
      e.parryStance > 0, stage, e.charge, glint, tremor);
    return;
  }
  const hip = (prince ? -25 : chief ? -23 : bull ? -20 : sentinel ? -15 : -17) + m.lift + bob;
  const shoulderX = Math.sin(m.lean) * 20 + tremor, shoulderY = hip - Math.cos(m.lean) * 20;
  const size = bull ? 1.29 : ape ? 1.2 : rhino || chief ? 1.15 : sentinel ? 1.07 : .91;
  for (const s of [-1, 1]) {
    let x = s * ((stage - 1) * 3 + (heavy ? 10 : 8) * size * (1 - m.gait) + 12 * step + m.reach * 4 + brace * 7 + landed * 6);
    let y = (heavy ? -6 : -4.5) - Math.max(0, -s * Math.sin(m.stride)) * 8 * m.gait;
    if (air || cfg?.flying) {
      x = s * 8 - 5 + Math.sin(t * 7 + s) * 3 - (dive ? 13 : 0);
      y = -6 + s * 3;
    }
    limb(c, s * 5, hip, x, y, 18, -0.7, heavy ? 10 : 7, s > 0 ? "#514260" : "#29243e");
    joint(c, x, y + (heavy ? 2 : 0.5), air ? 0.67 : 0);
    if (heavy) c.scale(1.38, 1.15);
    if (prince) cel(c, "#166574", "M-5 -10 L4 -10 L3 0 L-4 2Z", 1.2);
    if (chief || sentinel) cel(c, "#35416b", "M-6 -9 L6 -11 L4 1 L-5 1Z", 1);
    cel(c, "#211e34", "M-5 -4 Q1 -5 3 -3 Q9 -2 8 2 Q4 4 -6 3Z");
    cel(c, light, "M-4 -3 Q1 -5 4 -1 L-4 0Z", 0);
    if (heavy) cel(c, "#41435b", "M-5 -6 L4 -6 L4 -3 L-5 -3Z M2 2 L3 -1 L5 2Z", .8);
    if (prince || chief || sentinel) cel(c, brass, "M-5 -8 L4 -9 L4 -7 L-5 -6Z", 0);
    c.restore();
  }
  joint(c, shoulderX, shoulderY, m.lean * 0.5);
  mantle(c, id, color, light, prince && stage > 1 ? t * 1.5 : t, m.reach, demon, stage);
  c.restore();

  // Heavy weapons sit on the far shoulder. Bring the free fist forward
  // as a counterweight, leaving the chest and the eyes clear on windup.
  const polearm = id === "hannyabal" || id === "magellan";
  const farGrip = heavy || polearm;
  const room = bull ? 36 : chief ? 37 : ape ? 30 : sentinel ? 23 : 25;
  const handX = shoulderX + (stagger ? 12 : room + m.reach * (sentinel ? 1 : 7) -
    step * 3 - brace * (sentinel ? 2 : 9) - overhead * 13 + channel * (toss ? -7 : 3));
  const hoist = (hammer ? 25 : prince ? 8 : 12) * channel + overhead * 25;
  const gripY = shoulderY + (stagger ? 12 : roar ? -10 : 10 - hoist - m.reach * 6 -
    (air ? 8 : 0) + brace * 4 + (coil ? 7 : 0) * wind - burst * 7);
  const arc = sweep ? sat(1 - (e.sweepActive ?? 0) / 0.22) : 0;
  const restingAngle = id === "minotaurus" ? 0.65 : id === "hannyabal" ? 0.97 : 0.43;
  let angle = guard ? -0.55 : restingAngle - wind * (cfg ? 1.15 : 0.6) + m.reach * 1.12 + Math.sin(t * 4) * 0.08;
  if (brace) angle = mix(restingAngle, sentinel ? 0 : id === "guard" ? .92 : 1.47, brace);
  if (channel) angle = mix(restingAngle, hammer ? -.67 : chief ? .18 : .33, channel);
  if (hammer && cast) angle = mix(restingAngle, 2.18, m.reach);
  if (chief && cast) angle = .67 + .18 * Math.cos(t * 5);
  if (toss && cast) angle = .26;
  if (id === "guard" && lunging) angle = 1.23;
  if (dive) angle = 1.95;
  if (landed) angle = mix(restingAngle, 1.95, sat(landed * 1.85));
  if (exposed && g.bossExposed === "wedged") angle = 2.18;
  if (sweep) angle = move === "volcanicUppercut" ? 1.8 - 2.35 * arc : 1.12 + 0.98 * (1 - (1 - arc) ** 3);
  if ((prince && (cast || lunging || move === "heliLancer") || spinning) && !still) angle = .26 + g.local * 19;
  if (rising && !prince) angle = -.26;
  if (bull && sweep && g.sweepStep === 1) angle = 2.12 - arc * 1.76;
  // Let the haft follow the shoulder through the release, then settle
  // more slowly. Store the angle per actor, like the rest of the pose.
  if (!still && id !== "hannyabal" && !spinning) {
    const dt = g.local - m.gripTime;
    if (dt >= 0 && dt < 0.12) angle = mix(m.angle, angle, 1 - Math.exp(-dt * (strike ? 58 : 19)));
  }
  m.angle = angle;
  m.gripTime = g.local;
  // Keep the axe edge above the deck as the knees compress.
  const clearance = ape ? 27 : bull ? 18 : 10;
  const handY = sentinel ? Math.min(-24, gripY + 6) : rhino ? Math.min(-11, gripY) :
    Math.min(gripY, -clearance * Math.abs(Math.sin(angle)) + 47 * Math.min(0, Math.cos(angle)));
  const blocking = !e.frozen && !e.stun && !lunging && e.recovery <= 0.45;
  const drawGrip = () => {
    joint(c, handX, handY, id === "shield" ? m.reach * 0.16 : angle);
    if (id === "hannyabal") {
      // Keep the lower blade above the arena floor throughout a spin.
      const length = Math.min(1, Math.abs(handY) / (46 * Math.abs(Math.cos(angle)) + 3));
      c.scale(1, length);
    }
    if ((prince && (cast || lunging || move === "heliLancer")) || spinning) {
      for (let i = 0; i < 2; i++) {
        c.rotate(Math.PI);
        cel(c, light, "M3 -46 Q-34 -43 -43 -3 Q-27 -32 3 -41Z", 0);
        cel(c, paper, "M4 -44 Q-17 -42 -30 -27 Q-11 -40 4 -42Z", 0);
      }
    }
    if (id !== "shield") {
      c.save();
      if (id === "guard") c.scale(1, 1 - .42 * m.reach);
      weapon(c, id, light, blocking, stage, t);
      c.restore();
    }
    if (glint && loading && !e.frozen) {
      // The anticipation flash follows the moving edge, even when mirrored.
      joint(c, id === "blugori" ? 18 : 3, id === "rhino" ? -5 : id === "blugori" ? -26 : -39, -angle);
      const size = still ? 1 : glint.climax ? 1 + 1.2 * Math.sin(Math.PI * e.windup / .15) : .38 + progress ** 2;
      c.scale(size, size);
      cel(c, glint.climax ? glint.core : glint.color, "M-21 0L-3 -2 0 -12 3 -2 21 0 3 2 0 12 -3 2Z", 0);
      cel(c, glint.climax ? paper : glint.core, "M-13 0L-2 -1 0 -9 2 -1 13 0 2 1 0 9 -2 1Z", 0);
      c.restore();
    }
    fist(c, heavy ? color : "#a59188", heavy ? 1.36 : 1);
    if (id === "shield") weapon(c, id, light, blocking, stage, t);
    c.restore();
  };
  const rearX = farGrip ? handX : shoulderX + 12 + 9 * step + 8 * m.reach;
  const rearY = farGrip ? handY : shoulderY + (roar ? -15 : 12 - m.reach * 6);
  limb(c, shoulderX + 8, shoulderY, rearX, rearY, 23, 1, heavy ? 10 : 7, color);
  if (farGrip) drawGrip();
  else {
    joint(c, rearX, rearY);
    fist(c, light);
    c.restore();
  }
  joint(c, 0, hip, m.lean);
  c.scale(size, 1);
  torso(c, id, color, light);
  if (rhino && stage === 3) cel(c, "", "M-15 -24 L-9 -18 L-12 -13 L-6 -8 M10 -20 L15 -18 L12 -12 L18 -9", 1.7, "#ff4a24");
  if (prince && stage === 3) cel(c, "#c12435", "M-10 -20 Q1 -14 12 -20 L10 -9 L-6 -10Z", 0);
  c.translate(rhino ? 9 : 2, (bull ? -37 : rhino ? -31 : -33) + 0.65 * Math.sin(t * 4 - 0.8) - 2 * wind + m.reach * 2);
  c.rotate(-m.lean * .46 + (roar ? -.32 : 0) - flip * .51 + (rhino ? .18 * wind : 0));
  const headScale = heavy ? .82 : chief ? .85 : .88;
  c.scale(headScale,headScale);
  face(c, id, color, light, roar || strike || cast || stage === 3, demon, stage, t);
  eyeGlint(c, bull ? 11.5 : chief ? 0 : prince ? 1 : 2, bull ? -1.5 : chief ? 0 : prince ? -1 : -2, glint, t, stage);
  c.restore();

  const throwChain = toss && cast;
  const freeX = throwChain ? 28 + 15 * m.reach : shoulderX - size * (heavy ? 19 : 14) -
    step * 7 + (prince ? -14 : chief ? -8 : 17) * m.reach - wind * 6 + brace * 22 + channel * (hammer ? 35 : 6);
  const freeY = throwChain ? -34 / (cfg?.scale ?? 1) : Math.min(-10,
    shoulderY + (ape ? 23 : 18) - wind * 9 - m.reach * (chief ? 24 : 10) +
    1.5 * Math.sin(t * 4 - 1) - (roar ? 29 : 0) - channel * (hammer ? 24 : 8));
  limb(c, shoulderX - (heavy ? 14 : 11) * size, shoulderY, farGrip ? freeX : handX,
    farGrip ? freeY : handY, farGrip ? 25 : 35, 0.85, heavy ? 11 : 8, color);
  joint(c, shoulderX - (heavy ? 14 : 11) * size, shoulderY, m.lean);
  if (heavy) c.scale(1.18, 1.15);
  pauldron(c, id, color, light);
  if (stage > 1) cel(c, "", "M-13 -5 Q-6 -15 3 -10", 1.5, phaseColor(g));
  if (stage > 1 && (bull || rhino)) cel(c, "", "M-10 -6 L-5 -3 L-6 1 L0 -2 L5 3", 1.5, bull ? "#9bf060" : light);
  c.restore();

  if (farGrip) {
    joint(c, freeX, freeY, throwChain ? -1.57 : -.22 + m.reach);
    if (heavy) gauntlet(c, id, bull && stage === 3 ? "#ff3045" : light, t);
    else cel(c, brass, "M-8 -9 Q0 -6 7 -9 L8 -4 Q0 -1 -8 -4Z", 1.2);
    fist(c, bull ? stage === 3 ? "#160d22" : "#513646" : color, id === "blugori" ? 2 : heavy ? 1.75 : 1.2);
    c.restore();
  } else drawGrip();
}

// Curl the plated back around the tucked head. The horn and eye stay
// visible between the hot outer plates throughout the rolling charge.
export function drawRoll(c: Pen, t: number, reduce: boolean, hurt: boolean) {
  c.lineJoin = c.lineCap = "round";
  joint(c, 0, -28);
  if (!reduce) {
    for (let i = 0; i < 3; i++) {
      joint(c, 0, 0, t * 9 + i * Math.PI * 2 / 3);
      cel(c, i === 1 ? paper : "#ff9942", "M-28 6 Q-37 -21 -6 -31 Q-32 -17 -28 6", 0);
      c.restore();
    }
  }
  c.rotate(reduce ? 0 : t * 14);
  dot(c, 0, 0, 25, ink);
  dot(c, 0, 0, 22, "#b45236");
  for (let i = 0; i < 6; i++) {
    c.rotate(Math.PI / 3);
    cel(c, hurt ? paper : "#8d99b9", "M-14 -20 Q1 -31 12 -21 L9 -14 Q-1 -21 -13 -12Z", 1.5);
    cel(c, "#d94416", "M-10 -16 L0 -22 L10 -19 L7 -15 L1 -17 L-5 -13Z", 0);
    cel(c, "#ffad53", "M-10 -18 Q-4 -25 8 -21 Q0 -22 -10 -18", 0);
    cel(c, paper, "M-4 -24 Q1 -25 6 -31 Q6 -25 3 -23Z", 1.2);
  }
  c.rotate(reduce ? 0 : -t * 14);
  c.scale(.68, .68);
  face(c, "rhino", "#78839e", "#ffbd65", false);
  c.restore();
}
