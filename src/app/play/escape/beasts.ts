import { type Pen, type Motion, ink, paper, brass, dot, joint } from "./cel";
import { part as cel, limb, surface } from "./figure";
import { eyeGlint, type Glint } from "./bossEffects";
import type { BossMove } from "./bosses";

export function animal(c: Pen, id: "garmr" | "manticore", t: number, m: Motion,
  wind: number, air: boolean, roar: boolean, hurt: boolean, light: string, move: BossMove,
  cast: boolean, parry: boolean, phase: number, glint: Glint | null, tremor: number) {
  const lion = id === "manticore", wolf = id === "garmr";
  const coat = hurt ? paper : lion ? "#ed903f" : phase === 3 ? "#1c3c6e" : "#bcf2ff";
  const dark = lion ? "#943137" : "#345488";
  const r = m.reach;
  const howl =
    wolf &&
    (roar || move === "glacialBreath" || move === "rimeCaltrops" || move === "phantomPack");
  const bite = roar || cast || phase === 3 ? 1 : r;
  const beat = Math.sin(t * (phase === 3 ? 10 : phase === 2 ? 8.5 : 7));
  const float = lion || air;
  const crouch = howl ? 0 : wind;
  const tempo = phase === 3 ? 1.75 : phase === 2 ? 1.35 : 1;
  const y = (wolf ? -28 : -24) + m.lift * .52 + Math.sin(t * 4 * tempo) * tempo -
    Math.cos(m.stride * 2) * m.gait * 2 + (lion ? beat * 2 : 4 * crouch);
  if (lion) {
    if (phase === 3) for (const side of [-1, 1]) {
      joint(c, side * 24, y - 26, side * t * .8);
      c.strokeStyle = brass;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(0, 0, 30, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 8; i++) {
        c.rotate(Math.PI / 4);
        cel(c, paper, "M0 -35 L3 -30 L0 -25 L-3 -30Z", 1, "#e58125");
      }
      c.restore();
    }
    // Stinger and vanes have separate joints. The wings fan around
    // the mask during the spiral and fold back during the low swoop.
    joint(c, -15, y + 1, .12 * beat + .5 * wind - .32 * r);
    cel(c, "", "M0 0 C-47 -3 -51 -54 -24 -48", 7);
    cel(c, "", "M0 0 C-47 -3 -51 -54 -24 -48", 3.4, brass);
    if (phase > 1) {
      const drop = (t * 1.9 + .35) % 1;
      dot(c, -10, -33 + drop * 35, 3 * (1 - drop), brass);
    }
    cel(c, surface(c, "steel", "#752335", -42, -50, 18, 5), "M-36 -40 L-44 -48 L-37 -47 L-34 -54 L-26 -52 L-23 -41Z");
    cel(c, surface(c, "steel", "#eb5234", -24, -55, 13, 16), "M-32 -52 Q-10 -59 -10 -33 Q-16 -44 -29 -43Z", 1.6);
    cel(c, paper, "M-31 -51 Q-17 -54 -13 -44 L-22 -49Z", 0);
    c.restore();
    for (const side of [1, -1]) {
      joint(c, -4, y - 10);
      // The far wing folds first. Keep both roots behind the mane.
      c.scale(side, 1);
      c.rotate(-.22 + .44 * beat - .36 * wind + .4 * r + side * .09);
      c.scale(1.08, 1 - .12 * Math.cos(t * 7 + side * .4));
      if (side === 1) c.scale(.78, .95);
      const wing = "M0 3 Q2 -21 27 -31 L44 -55 L43 -36 L51 -40 Q49 -24 33 -17 L44 -19 Q39 -7 24 -6 L30 -3 Q19 6 0 8Z";
      if (phase > 1) {
        joint(c, 7 + 3 * beat, -6);
        cel(c, "#ffdc664a", wing, 1, brass);
        c.restore();
      }
      cel(c, surface(c, "cloth", "#781933", 17, -44, 16, 41), wing, 2);
      cel(c, surface(c, "hide", "#ef5825", 21, -45, 11, 38), "M2 -2 Q6 -21 28 -29 L42 -49 L39 -32 L48 -36 L32 -20 L38 -18 L23 -10 L25 -6 L6 4Z", 0);
      for (let i = 0; i < 3; i++) {
        joint(c, 8, -5, i * .34 + .1 * Math.sin(t * 7 - i));
        cel(c, surface(c, "steel", brass, 12, -27, 12, 14), "M0 0 Q4 -16 23 -25 L32 -38 Q29 -17 0 0Z", 1.1);
        cel(c, paper, "M7 -8 L27 -29 L21 -18Z", 0);
        c.restore();
      }
      dot(c, 11, -12, 6, ink);
      dot(c, 11, -12, 4.8, brass);
      dot(c, 11, -12, 2.5, "#ad2046");
      c.restore();
    }
  } else {
    joint(c, -18, y, .14 + Math.sin(t * 6) * .24 + .6 * wind - .42 * r);
    c.scale(.94, .8);
    cel(c, surface(c, "hide", coat, -27, -23, 3, 30), "M3 0 C-18 -5 -14 -28 -46 -25 L-39 -17 L-50 -19 L-42 -9 L-48 -9 C-36 7 -20 13 2 6Z");
    cel(c, surface(c, "hide", dark, -30, -20, 7, 27), "M1 4 Q-25 11 -43 -6 L-30 -3 L-38 -13 L-24 -7 L-25 -13 Q-17 -3 1 4", 0);
    cel(c, paper, "M-41 -24 Q-28 -24 -18 -12 L-33 -19Z", 0);
    c.restore();
  }
  // Diagonal paws plant together. In a pounce the front pair reach past
  // the chest and the hind pair tuck under the haunches.
  for (const side of [-1, 1]) {
    if (side === 1) {
      joint(c, 0, y, m.lean * .35);
      c.scale(wolf ? 1.19 : 1.09, wolf ? .91 : 1.08);
      cel(c, surface(c, "hide", coat, -5, -12, 7, 24), "M-23 3 C-26 -16 -8 -8 3 -15 Q22 -23 21 0 Q19 16 -4 10 Q-23 16 -23 3Z", 1.9);
      cel(c, dark, "M-22 2 Q-19 -7 -9 -5 Q-16 1 -9 5 Q0 9 15 5 Q8 13 -4 9 Q-22 15 -22 2", 0);
      c.restore();
    }
    for (const pair of [-1, 1]) {
      const footfall = side * pair;
      const x = pair * (wolf ? 18 : 15);
      const step = Math.cos(m.stride) * m.gait * footfall;
      const footX = x + 5 * side + 10 * step + (pair === 1 ? 16 : -10) * r + pair * (5 * crouch + 3 * (phase - 1));
      const footY = float ? y + 16 + 3 * Math.sin(t * 7 + footfall) - pair * 7 * r :
        -4 - Math.max(0, -footfall * Math.sin(m.stride)) * m.gait * 9 - 9 * r * (pair === 1 ? 1 : 0);
      const fill = side === 1 ? coat : dark;
      // Hind legs fold forward at the stifle, then back at the hock.
      const hockX = footX - (pair < 0 ? 5 : 1) - step * 2;
      const hockY = footY - (float ? 6 : 8 - 2 * r);
      limb(c, x, y, hockX, hockY, wolf ? 21 : 18, pair * .87, pair === 1 ? 9 : 11, fill, "hide");
      limb(c, hockX, hockY, footX, footY, 0, 0, 5.8, fill, "hide");
      joint(c, footX, footY, float ? 0.42 - r : 0);
      c.scale(.85, .95);
      cel(c, surface(c, "hide", fill, -5, -4, 12, 4), "M-5 2 Q-6 -5 0 -5 Q8 -5 8 2 Q5 4 -5 3Z", 1.4);
      cel(c, "", "M2 3 L2 0 M5 3 L5 1", 1);
      if (wolf && phase === 3 && pair === 1) {
        cel(c, surface(c, "steel", "#87eaff", -6, -7, 12, 5), "M-6 -5 L-8 -17 L-3 -13 L1 -20 L6 -14 L5 -4Z", 1.2);
        cel(c, paper, "M-3 -11 L1 -18 L3 -14 L-1 -7Z", 0);
      }
      cel(c, surface(c, "steel", wolf ? "#295d96" : brass, -6, -6, 11), "M-6 -8 L5 -7 L5 -4 L-6 -4Z", 1);
      cel(c, surface(c, "bone", paper, 0, 0, 8, 3), "M1 0 L5 3 L2 3Z M5 -1 L10 3 L7 3Z", .8);
      c.restore();
    }
  }
  const headTilt = howl ? -.75 * (roar || cast ? 1 : wind) : m.lean * .32 - Number(roar) * .52;
  joint(c, (wolf ? 21 : 14) + r * 10 - wind * 5 + tremor, y - 12 - Number(roar) * 6 + crouch * 4, headTilt);
  if (wolf) c.scale(.83, .83);
  else c.scale(.92, .92);
  if (lion) {
    joint(c, 0, -2, Math.sin(t * 6) * 0.09);
    if (phase === 3) cel(c, surface(c, "hide", "#f82937", -38, -25, 65, 33), "M-22 14 L-42 10 L-33 4 L-47 -19 L-32 -12 L-36 -32 L-18 -21 L-17 -36 L1 -23 L23 -32 L20 -14 L32 -12 L19 5 L28 16 L4 26Z", 1.5);
    cel(c, surface(c, "hide", phase === 3 ? "#da2631" : "#bf4c2b", -25, -22, 31, 40), "M-18 12 Q-24 15 -33 9 Q-27 9 -25 5 Q-36 2 -36 -9 Q-30 -4 -25 -7 Q-30 -12 -27 -22 Q-22 -16 -16 -18 Q-12 -28 1 -26 Q-4 -23 -2 -20 Q14 -27 21 -11 Q27 0 18 9 Q22 11 24 10 Q20 19 11 17 Q10 22 2 24 Q2 20 -3 18 Q-14 21 -23 15Z", 2);
    cel(c, surface(c, "hide", "#ffab37", -14, -21, 23, 38), "M-20 7 Q-15 7 -14 5 Q-24 5 -26 -2 Q-18 0 -17 -5 Q-23 -9 -21 -15 Q-17 -11 -11 -14 Q-10 -20 -4 -22 L-6 -17 Q13 -25 20 -9 Q25 2 13 10 Q12 15 3 19 Q4 14 -3 14 Q-12 17 -20 7", 0);
    cel(c, "#ffe384", "M-14 -7 Q-10 -17 1 -16 Q14 -22 18 -9 Q11 -16 4 -12 Q-6 -14 -14 -7", 0);
    c.restore();
    for (const s of [-1, 1]) {
      joint(c, 5 + s * 14, -9, s * (.18 + .08 * beat));
      c.scale(s, 1);
      cel(c, surface(c, "hide", "#be2b34", 0, -6, 12, 7), "M-3 6 Q1 -11 13 -12 L9 -6 L14 -6 L9 2 L12 7 L6 11 L8 17 L0 21 L-3 16Z");
      cel(c, surface(c, "steel", brass, 2, -4, 8, 10), "M0 5 L8 -6 L6 2 L9 4 L2 10Z", 0);
      cel(c, paper, "M2 12 L6 13 L3 17Z", .7);
      c.restore();
    }
    cel(c, surface(c, "bone", "#fff1ce", -9, -10, 25, 9), "M-9 -5 Q-8 -14 4 -11 Q18 -15 17 -4 Q18 13 6 14 Q-8 11 -9 -5Z", 1.5);
    cel(c, "#dd9670", "M-8 -6 Q-6 -10 -2 -10 Q-5 3 5 13 Q-7 9 -8 -6", 0);
    cel(c, surface(c, "cloth", "#921934", -14, -20, 35, 12), "M-9 -7 L-15 -19 L-6 -14 L-5 -22 L3 -17 L7 -30 L10 -18 L18 -23 L16 -13 L22 -17 L17 -6 L8 -2Z");
    cel(c, surface(c, "steel", brass, -9, -16, 24, 7), "M-8 -8 L-9 -14 L3 -10 L7 -25 L10 -11 L16 -15 L15 -8 L7 -4Z", .8);
    cel(c, surface(c, "lacquer", "#bc1743", 4, -12, 7, 3), "M4 -11 L7 -17 L10 -11 L7 -6Z", .9);
    cel(c, ink, "M-8 -4 Q-1 -2 5 0 Q-1 8 -8 -4 M9 0 L17 -5 Q15 6 9 0Z", .7);
    cel(c, "#ff6236", "M-2 -1 L4 0 L0 2Z M10 0 L15 -3 L13 1Z", 0);
    cel(c, "", "M-7 2 L-4 4 L-5 6 L-2 8 M15 2 L14 4 L15 5", 1, "#c54231");
    if (parry) cel(c, light, "M-16 -3 L7 -2 L26 -6 L6 2Z", 0);
    cel(c, ink, bite > .5 ? "M-2 5 Q6 9 14 4 Q7 21 -2 5" : "M-2 5 Q6 9 14 4 Q7 17 -2 5", .6);
    cel(c, paper, "M1 6L4 7L3 10Z M10 7L13 5L11 9Z", 0);
  } else {
    joint(c, -7, -3, .07 * Math.sin(t * 6) - .23 * r);
    cel(c, surface(c, "hide", "#4374b3", -28, -22, 14, 38), "M3 13 L-11 19 L-8 13 L-25 17 L-20 10 L-36 5 L-24 1 L-42 -12 L-22 -11 L-35 -26 L-14 -20 L-17 -28 L2 -16Z", 2);
    cel(c, surface(c, "hide", "#98e8ff", -23, -17, 13, 27), "M-2 -6 L-30 -23 L-18 -9 L-36 -11 L-18 0 L-29 5 L-13 6 L-20 12 L-7 9Z", 0);
    cel(c, paper, "M-29 -22 L-17 -18 L-8 -11Z M-35 -10 L-22 -8 L-18 -3Z", 0);
    if (phase > 1) for (let i = 0; i < 3; i++) {
      joint(c, -24 + i * 10, -13, -.8 + i * .33);
      cel(c, surface(c, "steel", "#69dfff", -5, -12, 10, 2), "M-6 -1 L0 -25 L6 -2 L2 3Z", 1.3);
      cel(c, paper, "M-4 -3 L0 -22 L0 -6 L3 1Z", 0);
      c.restore();
    }
    c.restore();
    cel(c, surface(c, "hide", coat, -15, -16, 16, 32), "M-15 -4 Q-21 -12 -16 -24 Q-10 -21 -5 -14 L6 -14 Q8 -20 14 -22 L13 -10 Q18 -5 16 0 Q19 12 7 16 L2 20 L-1 17 Q-10 21 -18 17 L-14 13 Q-23 12 -27 6 Q-21 7 -18 3 Q-25 1 -26 -5 Q-21 -2 -15 -4Z", 1.9);
    cel(c, dark, "M-14 -19 Q-10 -16 -9 -11 L-13 -9Z M-19 1 Q-14 0 -11 -7 Q-5 -15 11 -10 L15 -4 L6 -2 Q-2 5 -10 3 L-6 8 Q-14 8 -19 1", 0);
    cel(c, paper, "M-16 10 Q-10 13 -7 9 Q-5 14 5 11 L2 16 L-1 14 Q-8 17 -16 10", 0);
    cel(c, ink, "M-7 -7 Q1 -4 10 -5 Q2 5 -7 -7", 0.9);
    cel(c, light, "M0 -4L7 -4Q3 0 0 -4", 0);
    cel(c, "#2062a9", "M-2 -10 L6 -17 L4 -10 L12 -11 L7 -7Z", 0);
    cel(c, paper, "M-15 -22 L-9 -15 L-14 -16Z M-14 -7 L-8 -12 L-3 -10Z M0 1 L7 -1 L3 3Z", 0);
    cel(c, "#368cce", "M-9 2 L-6 1 L-12 9Z M-4 3 L-9 13 L-2 8Z", 0);
    if (phase > 1) for (let i = 0; i < 3; i++) {
      const puff = (t * 1.6 + i / 3) % 1;
      dot(c, 21 + puff * 26, 5 - puff * 10, 6 * (1 - puff), "#c2f8ffad");
    }
    joint(c, 2, 3, -0.08);
    joint(c, 0, 0, 0.33 * bite);
    cel(c, ink, "M-3 0L21 -1Q18 9 7 8Z");
    cel(c, "#dc5567", "M5 3 Q12 3 15 5 L8 7Z", 0);
    c.restore();
    cel(c, surface(c, "bone", "#fff6da", 0, -6, 4, 12), "M-2 -1 Q4 -6 20 -6 Q25 -5 21 1 L18 2 L16 6 L14 2 L7 1 L6 7 L3 1Z", 1.1);
    cel(c, ink, "M17 -6 Q23 -9 24 -5 Q23 -2 20 -1Z", 0.6);
    c.restore();
    cel(c, surface(c, "cloth", "#b9364a", -18, 14, 27, 6), "M-21 9Q-6 20 10 14L7 20Q-9 24 -21 14Z");
    cel(c, surface(c, "steel", brass, -2, 15, 9, 8), "M-4 17 L3 15 L8 18 L3 25 L-3 22Z", 1.3);
    dot(c, 2, 19, 2.3, ink);
    dot(c, 2, 19, 1.3, light);
    if (wolf) {
      cel(c, surface(c, "steel", "#a1ecff", -20, 16, 10, 10), "M-15 16 Q-17 24 -27 26 Q-22 17 -24 12Z M-8 19 Q-8 26 -14 29 L-16 17Z");
      cel(c, paper, "M-16 17 L-24 24 L-21 16Z M-9 20 L-13 26 L-13 19Z", 0);
    }
  }
  eyeGlint(c, wolf ? 4 : 2, wolf ? -3 : 0, glint, t, phase);
  c.restore();
}

