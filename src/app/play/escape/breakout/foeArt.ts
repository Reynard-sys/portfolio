import { cel, cloud, crescent, lick, murk, paint, path, poly, rnd, rubble, smooth, stamp as stampCel, star, swirl, TAU, type Tongue, type V } from "./shotArt";
import { roomOf, type Room } from "./ink";
import { drawBeast } from "./sphinxArt";
import type { Pen } from "../cel";
import { BIOME_THEME } from "./architecture";
import { bodies, canParry, glintAt, moveOf, windPace, type Clip, type Foe, type Head } from "./foes";
import { drawGiant, drawGiantFront } from "./giantArt";
import { jointOf, noteJoints, type Spot } from "./joints";
import { bendCast, bringSheet, puppetVisible, putPuppet, REST, Springs, type Bend, type Puppet, type Wash } from "./puppet";
import { rigs } from "./rigs";
import { SURGE, surgeHeight, type Run, type Surge } from "./run";
import { celOf, keepSheet, reelName, reelOf, selfDrawn, sheetOf, showCel, sizeOf, stamp, stepped, tumbles, wardrobe } from "./frameArt";
import { isKeeper, roster, type Kind, world } from "./world";

/**
 * Brings the keepers to life. Each has four drawings; everything between them is motion:
 * a coil before the blow, a smear through it, a slump after, and cloth and tails that arrive late.
 */

const STAND = 0;
const STRIDE = 1;
const COIL = 2;
const STRIKE = 3;

type Pose = { cel: number; goal: Partial<Bend>; stiff?: number; loose?: number };
type Actor = {
  springs: Springs;
  cel: number;
  act: string;
  beat: string;
  hitAt: number;
  last: number;
  puppet: Puppet;
  /** Where a slide or lunge began, for the trail behind it. */
  fromX: number;
  y: number;
  /** Where the weapon hung at the end of the wind-up. The swing's trail starts there. */
  coiled: [number, number];
  /** Spits and dragon bites already answered with a jolt of the body. */
  spat: number;
  turn: number;
  face: number;
};
const cast = new WeakMap<object, Actor>();
const S = Math.sin;
const PI = Math.PI;
const ease = (u: number) => 1 - (1 - u) ** 3;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const beasts = new Set<Kind>(["wolf", "white", "sphinx"]);
const isBeast = (k: Kind) => beasts.has(k);

/** Feet that match the floor. `far` is how long one full step is. */
function gait(stride: number, far: number, reach: number, lift: number): Partial<Bend> {
  const p = (stride / far) * PI * 2;
  return {
    stepA: Math.cos(p) * reach, stepB: -Math.cos(p) * reach,
    liftA: Math.max(0, -S(p)) * lift, liftB: Math.max(0, S(p)) * lift,
    y: -Math.abs(S(p)) * lift * 0.42, rot: S(p) * 0.028,
  };
}

function idle(e: Foe, t: number): Pose {
  const rate = e.awake ? 3.1 : 1.9;
  const b = S(t * rate + e.seed);
  return {
    cel: STAND,
    goal: {
      chest: 0.028 + b * 0.034, sy: 1 + b * 0.01, sx: 1 - b * 0.006, arm: b * 0.045, off: -b * 0.04,
      head: S(t * rate * 0.5 + e.seed) * 0.05 + (e.awake ? 0 : S(t * 0.7 + e.seed) * 0.09),
      tail: S(t * 2.3 + e.seed) * 0.3, wing: S(t * 1.7 + e.seed) * 0.09, hem: S(t * 1.4 + e.seed) * 5,
    },
    stiff: 160,
  };
}

function walking(e: Foe, t: number): Pose {
  const speed = Math.abs(e.vx);
  if (speed < 14) return idle(e, t);
  const back = e.vx * e.face < 0;
  if (isBeast(e.kind)) {
    if (speed > 190) return gallop(e, 0.7);
    const g = gait(e.stride * (back ? -1 : 1), 84, 17, 16);
    return { cel: STAND, goal: { ...g, tail: S(t * 7) * 0.24, head: S(e.stride / 26) * 0.05, lean: 0.05 }, stiff: 520 };
  }
  const big = e.boss ? 1.5 : 1;
  const g = gait(e.stride * (back ? -1 : 1), 74 * big, 21, 19);
  const sway = S((e.stride / (74 * big)) * PI * 2);
  return {
    cel: STAND,
    goal: { ...g, lean: back ? -0.05 : 0.07, arm: sway * 0.07, off: -sway * 0.12, head: -sway * 0.03, hem: -e.vx * e.face * 0.05 + sway * 6, wing: sway * 0.12, chest: 0.02 },
    stiff: 480,
  };
}

/** Full-tilt run on the stride cel. The body rocks; the feet scissor. */
function gallop(e: Foe, force = 1): Pose {
  const p = (e.stride / (isBeast(e.kind) ? 150 : 128)) * PI * 2;
  return {
    cel: STRIDE,
    goal: {
      rot: S(p) * 0.085 * force, y: -Math.abs(Math.cos(p)) * 13 * force, stepA: Math.cos(p) * 27, stepB: -Math.cos(p) * 27,
      sx: 1.04 + S(p * 2) * 0.05, sy: 0.97 - S(p * 2) * 0.045, lean: 0.11, head: -S(p) * 0.09, arm: S(p) * 0.13, off: -S(p) * 0.25,
      tail: S(p - 1) * 0.4, wing: S(p * 2) * 0.22, hem: -22 + S(p) * 9, jaw: 5,
    },
    stiff: 700, loose: 0.6,
  };
}

/** Coil, hold, tremble. `u` is how far through the wind-up. */
function coil(clip: Clip, u: number, t: number): Pose {
  const settle = ease(clamp01(u / 0.45));
  const shiver = u > 0.5 ? S(t * 92) * 0.011 * (u - 0.4) : 0;
  const last = clamp01((u - 0.84) / 0.16);
  const base: Partial<Bend> = { rot: shiver, tail: -0.3 * settle };
  const raise = (arm: number, lean: number, squash: number): Pose => ({
    cel: u < 0.14 ? STAND : COIL,
    goal: { ...base, arm: (u < 0.14 ? 0.2 : -arm * settle) + last * 0.12, lean: u < 0.14 ? 0.1 : -lean * settle, sy: 1 - squash * settle + last * 0.05, sx: 1 + squash * 0.7 * settle, head: -0.08 * settle, chest: 0.09 * settle, off: -0.12 * settle, hem: 8, wing: 0.3 * settle, jaw: 4 * settle },
    stiff: 330, loose: 0.5,
  });
  switch (clip) {
    case "overhead": case "drum": return raise(0.24, 0.16, -0.05);
    // Down and wound back, so a low cut never looks like a blow from above
    case "sweep":
      return { cel: STAND, goal: { ...base, lean: -0.3 * settle + last * 0.12, x: -20 * settle, arm: 0.42 * settle, off: 0.3 * settle, sy: 1 - 0.14 * settle, sx: 1 + 0.09 * settle, head: 0.12 * settle, stepA: 16 * settle, stepB: -15 * settle, hem: 13 * settle, tail: 0.3 * settle }, stiff: 340, loose: 0.5 };
    case "command": return raise(0.3, 0.12, -0.08);
    // Low and loaded, club dragging in front, ready to come up through you
    case "rise":
      return { cel: u < 0.2 ? STAND : STRIKE, goal: { ...base, sy: 1 - 0.13 * settle, sx: 1 + 0.08 * settle, lean: 0.17 * settle, arm: 0.2 * settle - last * 0.1, head: 0.05, x: -9 * settle, hem: 9 }, stiff: 380 };
    case "thrust": case "bash":
      return { cel: u < 0.16 ? STAND : COIL, goal: { ...base, lean: -0.36 * settle + last * 0.16, x: -32 * settle, arm: -0.3 * settle, off: 0.3 * settle, sx: 1 + 0.08 * settle, sy: 1 - 0.15 * settle, head: 0.1, stepA: 15 * settle, stepB: -21 * settle, hem: 14 }, stiff: 340, loose: 0.5 };
    case "charge": {
      // Paw the ground, head down
      const paw = S(t * 21) * (1 - last);
      return { cel: u < 0.75 ? STAND : STRIDE, goal: { ...base, lean: 0.16 * settle, x: -13 * settle, stepB: paw * 17, liftB: Math.max(0, paw) * 14, sy: 1 - 0.08 * settle, sx: 1.05, head: 0.16 * settle, jaw: 5, hem: 7, wing: 0.25 }, stiff: 420 };
    }
    case "leap": case "plunge": case "pounce":
      return { cel: clip === "pounce" ? COIL : u < 0.2 ? STAND : COIL, goal: { ...base, sy: 1 - 0.23 * settle, sx: 1 + 0.17 * settle, lean: 0.1 * settle, x: -9 * settle, tail: -0.5, head: 0.12, wing: -0.4 * settle, arm: -0.12 * settle }, stiff: 380, loose: 0.55 };
    case "spin": return { cel: COIL, goal: { ...base, arm: S(t * (13 + u * 22)) * 0.34, off: S(t * (13 + u * 22) + 1) * 0.3, lean: -0.07, sy: 1.03, hem: S(t * 14) * 11, wing: S(t * 16) * 0.2 }, stiff: 700 };
    case "roar": case "howl":
      return { cel: COIL, goal: { ...base, lean: -0.13 * settle, sy: 1 - 0.1 * settle, sx: 1.06, head: -0.14 * settle, chest: 0.19 * settle, wing: 0.35, tail: 0.3 }, stiff: 280 };
    case "cast": return { cel: COIL, goal: { ...base, sy: 1 - 0.07 * settle, chest: 0.12 * settle, head: -0.1 * settle, wing: 0.4 * settle, hem: S(t * 9) * 12, off: -0.12 }, stiff: 300 };
    case "exhale": return { cel: STAND, goal: { ...base, lean: -0.24 * settle, chest: 0.27 * settle, head: -0.2 * settle, sy: 1 + 0.05 * settle, wing: 0.22, hem: 7 }, stiff: 230 };
    case "swell": return { cel: COIL, goal: { ...base, chest: 0.42 * settle, sx: 1 + 0.14 * settle, sy: 1 + 0.03 * settle, head: -0.12, off: -0.2, wing: 0.25 }, stiff: 240, loose: 0.34 };
    case "slide": return { cel: COIL, goal: { ...base, sy: 1 - 0.3 * settle, sx: 1 + 0.2 * settle, lean: 0.16 * settle, hem: 16 }, stiff: 260 };
    case "shoot": return { cel: COIL, goal: { ...base, sx: 1 - 0.13 * settle, sy: 1 + 0.12 * settle, wing: 0.4 * settle + S(t * 40) * 0.07 }, stiff: 340 };
    case "swoop": return { cel: COIL, goal: { ...base, rot: -0.42 * settle, wing: 0.6 * settle, y: -13 * settle }, stiff: 320 };
    case "bite": return { cel: COIL, goal: { ...base, x: -13 * settle, sx: 0.93, head: -0.24 * settle, jaw: 13 * settle, tail: 0.3 }, stiff: 520 };
  }
}

/** The blow itself. The first frames are smeared along its path. */
function blow(clip: Clip, e: Foe, u: number, t: number): Pose {
  const smear = 1 - clamp01(u / 0.4);
  const through: Partial<Bend> = { tail: 0.4, hem: -26, wing: -0.35, jaw: 6 };
  switch (clip) {
    case "overhead": case "command":
      return { cel: STRIKE, goal: { ...through, arm: 0.17, lean: 0.24 + smear * 0.12, rot: 0.03, sx: 1.05 + smear * 0.13, sy: 0.92 - smear * 0.08, head: 0.12, x: 7 }, stiff: 1500, loose: 0.62 };
    case "drum": {
      const k = S(u * PI * 6);
      return { cel: k > -0.55 ? STRIKE : COIL, goal: { ...through, rot: Math.cos(u * PI * 6) * 0.07, arm: k * 0.36, off: -k * 0.42, lean: 0.13 + k * 0.08, sy: 0.97 - Math.abs(k) * 0.05, sx: 1.03, ...gait(e.stride, 80, 16, 12) }, stiff: 1100, loose: 0.6 };
    }
    case "rise":
      return { cel: COIL, goal: { ...through, arm: -0.1, lean: -0.12, sy: 1.16 + smear * 0.12, sx: 0.92 - smear * 0.06, y: -10, head: -0.2, hem: 24, stepA: 8, stepB: -9 }, stiff: 1400, loose: 0.58 };
    case "sweep":
      return { cel: STRIKE, goal: { ...through, arm: 0.22, lean: 0.18 + smear * 0.1, sx: 1.1 + smear * 0.18, sy: 0.93 - smear * 0.04, x: 10, head: 0.06, stepA: 13, stepB: -9 }, stiff: 1500, loose: 0.6 };
    case "thrust": case "bash":
      return { cel: STRIKE, goal: { ...through, arm: 0.03, lean: 0.24, x: 13, sx: 1.13 + smear * 0.17, sy: 0.92 - smear * 0.05, stepA: 14, stepB: -13 }, stiff: 1700, loose: 0.64 };
    case "charge": return gallop(e, 1.25);
    case "leap": case "pounce": {
      const rise = e.vy < 0;
      return { cel: rise ? STRIDE : STRIKE, goal: { rot: rise ? -0.24 : 0.2, sy: rise ? 1.09 : 1.02, sx: rise ? 0.95 : 1.06, arm: rise ? -0.32 : 0.14, tail: rise ? -0.4 : 0.5, hem: rise ? -14 : 24, wing: rise ? 0.4 : -0.4, stepA: 11, stepB: -14, jaw: 8, head: rise ? -0.12 : 0.1 }, stiff: 620, loose: 0.7 };
    }
    case "plunge": {
      const rise = e.vy < 60;
      return rise
        ? { cel: COIL, goal: { sy: 1.13, sx: 0.92, wing: S(t * 30) * 0.55, hem: 19, arm: -0.16, stepA: 9, stepB: -9 }, stiff: 520 }
        : { cel: STRIKE, goal: { rot: 1.02, sx: 1.2, sy: 0.9, wing: 0.55, hem: -24, y: -26 }, stiff: 1500, loose: 0.8 };
    }
    case "spin":
      if (e.kind === "hanny") return { cel: STRIKE, goal: { arm: S(t * 34) * 0.2, off: S(t * 34 + 2) * 0.16, lean: 0.12 + S(t * 17) * 0.07, sx: 1 + S(t * 17) * 0.09, head: 0.06, hem: S(t * 30) * 15, wing: S(t * 26) * 0.35, ...gait(e.stride, 90, 16, 12) }, stiff: 1300 };
      return { cel: Math.floor(t * 17) % 2 ? STRIKE : COIL, goal: { arm: S(t * 38) * 0.45, off: S(t * 38 + 2) * 0.4, lean: 0.15, sx: 1.04 + S(t * 38) * 0.06, sy: 0.98, hem: S(t * 30) * 19, wing: S(t * 26) * 0.35, ...gait(e.stride, 90, 16, 12) }, stiff: 1500 };
    case "roar": case "howl":
      return { cel: COIL, goal: { lean: 0.17, head: 0.12 + S(t * 47) * 0.03, jaw: 15 + S(t * 60) * 3, sx: 1.05 + S(t * 54) * 0.012, sy: 1.03, chest: -0.05, wing: 0.55 + S(t * 24) * 0.1, tail: S(t * 30) * 0.2, hem: S(t * 22) * 12 }, stiff: 900, loose: 0.6 };
    case "cast":
      // The Warden braces low and lets the necks do the reaching
      return { cel: isWarden(e) ? COIL : STRIKE, goal: { arm: S(t * 5) * 0.07, lean: 0.13, chest: 0.05 + S(t * 11) * 0.03, wing: 0.34 + S(t * 9) * 0.1, hem: S(t * 8) * 15, sy: 1 + S(t * 11) * 0.012 }, stiff: 420 };
    case "exhale":
      // It leaves his mouth, so his feet stay put: the chest empties and the head goes out after it
      if (isWarden(e)) return { cel: STAND, goal: { lean: 0.27, chest: -0.2, head: 0.3, jaw: 13, sx: 1.08, sy: 0.92, hem: -14, wing: -0.34, arm: -0.16, off: 0.14, stepA: 9, stepB: -7 }, stiff: 1100, loose: 0.5 };
      return { cel: STRIKE, goal: { lean: 0.3, chest: -0.13, head: 0.2, jaw: 9, sx: 1.07, sy: 0.95, hem: -12, wing: -0.2 }, stiff: 900 };
    case "swell":
      return { cel: COIL, goal: { chest: 0.4 + S(t * 26) * 0.09, sx: 1.14 + S(t * 26) * 0.045, sy: 1.02 - S(t * 26) * 0.035, head: 0.1, jaw: 10, off: -0.2 }, stiff: 700, loose: 0.36 };
    case "slide":
      return { cel: STRIKE, goal: { rot: 0.12, sx: 1.26, sy: 0.76, hem: -34, wing: -0.5 }, stiff: 900 };
    case "shoot": return { cel: STRIKE, goal: { sx: 1.24, sy: 0.82, x: -15, wing: -0.5 }, stiff: 1500 };
    case "swoop": return { cel: STRIKE, goal: { rot: 0.42 * Math.cos(u * PI), sx: 1.12, sy: 0.92, wing: 0.25 + S(t * 9) * 0.08 }, stiff: 520 };
    case "bite": return { cel: STRIKE, goal: { x: 13, sx: 1.15, sy: 0.93, head: 0.17, jaw: -4, tail: 0.5, lean: 0.12 }, stiff: 1500, loose: 0.6 };
  }
}

/** Spent. It heaves for breath, then pulls itself together. */
function slump(clip: Clip, u: number, t: number, coat = false): Pose {
  const up = clamp01((u - 0.62) / 0.38);
  const heave = S(t * 7.5) * 0.045;
  if (up > 0.35) return { cel: STAND, goal: { lean: 0.09 * (1 - up), chest: heave, sy: 0.96 + 0.04 * up, head: 0.09 * (1 - up), arm: 0.1 * (1 - up) }, stiff: 190, loose: 0.42 };
  // Magellan is too heavy to fold. He stoops, and the venom goes on dripping.
  if (coat) return { cel: clip === "swell" && u < 0.3 ? COIL : u < 0.22 && !["exhale", "cast", "swell"].includes(clip) ? STRIKE : STAND, goal: { lean: 0.1, chest: heave * 1.4, sy: 0.95 + heave * 0.4, sx: 1.03, head: 0.1, arm: 0.04, off: 0.06, hem: S(t * 3) * 9, wing: -0.2, jaw: 5 + heave * 60 }, stiff: 170, loose: 0.5 };
  const low = clip === "thrust" || clip === "bash" || clip === "sweep" ? 0.04 : 0.09;
  return { cel: clip === "cast" || clip === "roar" || clip === "howl" ? STAND : STRIKE, goal: { lean: 0.13, sy: 1 - low + heave * 0.5, sx: 1 + low * 0.7, chest: heave, head: 0.15, arm: 0.09, off: 0.1, hem: S(t * 3) * 4, wing: -0.16, jaw: 5 + heave * 60, tail: -0.25 }, stiff: 150, loose: 0.38 };
}

/** Knees first, then over on its back with its whole weight, and a bounce. */
function fall(e: Foe, u: number, t: number): Pose {
  if (u < 0.2) return { cel: STAND, goal: { sy: 0.74, sx: 1.12, lean: -0.12, head: 0.3, arm: 0.3, off: 0.2, stepA: 14, stepB: -14, jaw: 7 }, stiff: 300, loose: 0.6 };
  const bounce = Math.abs(S(clamp01((u - 0.36) / 0.3) * PI)) * (u < 0.66 ? 1 : 0);
  const breath = e.act === "down" ? S(t * 5) * 0.035 : 0;
  return { cel: STAND, goal: { rot: -1.42, x: 30, y: -13 * bounce, sy: 0.97, sx: 0.96, arm: 0.34, off: 0.3, head: -0.14, chest: breath, wing: -0.5, tail: -0.4, stepA: 8, stepB: -8, jaw: 6 }, stiff: 330, loose: 0.6 };
}

/** How each keeper walks on. Then they all roar, because this is Impel Down. */
function entrance(e: Foe, u: number, t: number): Pose {
  if (u >= 0.86) return idle(e, t);
  if (u >= 0.5) return blow("roar", e, u, t);
  switch (e.kind) {
    case "alpha":
      if (u < LANDS) return { cel: STRIDE, goal: { sy: 1.1, sx: 0.93, arm: -0.4, stepA: 10, stepB: -10, hem: 20 }, stiff: 700 };
      return { cel: STRIKE, goal: { sy: 0.7 + 0.2 * ((u - LANDS) / 0.26), sx: 1.2, lean: 0.2, head: 0.2, arm: 0.12 }, stiff: 900, loose: 0.42 };
    case "bull": case "rhino":
      if (u < 0.36) return gallop({ ...e, stride: u * 1700 }, 1.2);
      return { cel: STAND, goal: { lean: -0.32, sx: 1.06, sy: 0.94, stepA: 20, stepB: -6, head: 0.2, arm: -0.1 }, stiff: 420, loose: 0.42 };
    case "hanny": {
      // He has practised this in a mirror
      const beat = Math.floor(u / 0.125);
      const snap = 1 - clamp01((u % 0.125) / 0.05);
      return [
        { cel: STAND, goal: { chest: 0.22, lean: -0.16, head: -0.2, sy: 1.06 + snap * 0.12, sx: 0.96 }, stiff: 700, loose: 0.4 },
        { cel: STRIKE, goal: { lean: 0.12, sx: 1.08 + snap * 0.14, sy: 0.95, stepA: 14, stepB: -10 }, stiff: 700, loose: 0.4 },
        { cel: COIL, goal: { lean: -0.2, sy: 1.08 + snap * 0.12, sx: 0.95, arm: -0.2, head: -0.16 }, stiff: 700, loose: 0.4 },
        { cel: STAND, goal: { chest: 0.3, lean: -0.24, head: -0.28, sy: 1.04, sx: 1 + snap * 0.1, off: 0.3 }, stiff: 700, loose: 0.4 },
      ][Math.min(3, beat)];
    }
    default: {
      // The Warden comes up out of a pool of himself
      const up = ease(clamp01(u / 0.42));
      return { cel: STAND, goal: { sy: 0.06 + 0.94 * up, sx: 1.7 - 0.7 * up, hem: S(t * 9) * 16 * (1 - up * 0.6), wing: -0.7 * (1 - up), head: 0.3 * (1 - up), lean: 0.1 * (1 - up) }, stiff: 520, loose: 0.7 };
    }
  }
}
const LANDS = 0.24;
/** Where an entrance has got to, away from the spot it ends on. */
function offstage(e: Foe): [number, number] {
  if (e.act !== "intro") return [0, 0];
  const u = e.clock / e.span;
  if (e.kind === "alpha" && u < LANDS) return [0, -620 * (1 - (u / LANDS) ** 2)];
  if ((e.kind === "bull" || e.kind === "rhino") && u < 0.36) return [-230 * e.face * (1 - u / 0.36), 0];
  return [0, 0];
}

export function poseOf(e: Foe, t: number): Pose {
  const u = e.span ? clamp01(e.clock / e.span) : 0;
  const m = moveOf(e);
  if (m) {
    return e.beat === "wind" ? coil(m.clip, u, t) : e.beat === "live" ? blow(m.clip, e, u, t) : slump(m.clip, u, t, e.kind === "venom" || e.kind === "demon");
  }
  switch (e.act) {
    case "notice":
      // A start, up on the toes, before it comes for you
      return { cel: isBeast(e.kind) ? COIL : STAND, goal: { y: -S(Math.min(1, u * 1.7) * PI) * 17, sy: u < 0.25 ? 0.88 : 1.07, sx: u < 0.25 ? 1.1 : 0.96, lean: -0.11, head: -0.13, jaw: 7, arm: -0.12, wing: 0.5, tail: -0.4 }, stiff: 620, loose: 0.4 };
    case "turn": return { cel: STAND, goal: { sx: 1 - 0.55 * S(u * PI), lean: 0.05, sy: 1.02 }, stiff: 900, loose: 0.8 };
    case "intro": return entrance(e, u, t);
    case "stun": case "stagger": {
      const sway = S(t * 4.2);
      // Knees gone, arms hanging, head rolling. Nothing about it looks like a blow.
      return { cel: STAND, goal: { rot: sway * 0.055, lean: 0.17 + sway * 0.09, sy: 0.82 + S(t * 8.4) * 0.018, sx: 1.08, head: 0.36 + sway * 0.16, arm: 0.34 + sway * 0.08, off: 0.24 - sway * 0.08, jaw: 9, tail: -0.5, wing: -0.45, hem: sway * 10, stepA: 13, stepB: -13 }, stiff: 130, loose: 0.36 };
    }
    case "down": return fall(e, u, t);
    case "rise": {
      const up = ease(clamp01((u - 0.12) / 0.6));
      return { cel: u < 0.78 ? STAND : COIL, goal: { rot: -1.42 * (1 - up), x: 30 * (1 - up), lean: 0.3 * up * (1 - u), sy: 0.86 + 0.14 * u, head: 0.24 * (1 - u), arm: 0.3 * (1 - up), chest: 0.12 * u + S(t * 9) * 0.03, stepA: 12 * up, stepB: -12 * up, jaw: 9 }, stiff: 260, loose: 0.6 };
    }
    case "dying": {
      if (u < 0.26) {
        const k = S(t * 71) * 0.03 * (0.4 + u * 2);
        return { cel: COIL, goal: { rot: -0.12 + k, lean: -0.17 + k * 2, sy: 1.04 + k, head: -0.32, jaw: 15, chest: 0.13 + S(t * 44) * 0.07, arm: S(t * 33) * 0.17, off: S(t * 37) * 0.17, wing: 0.6, hem: S(t * 30) * 17 }, stiff: 520, loose: 0.42 };
      }
      const v = (u - 0.26) / 0.74;
      // The Warden goes over on his back, and his own venom takes him from there.
      if (e.kind === "venom" || e.kind === "demon") {
        // Slowly enough to see him go. `drawFoes` hides what is under the floor.
        const sink = ease(clamp01((v - 0.46) / 0.54));
        const reach = S(clamp01((v - 0.2) / 0.6) * PI);
        return { cel: COIL, goal: { y: sink * roster[e.kind][2] * (e.kind === "venom" ? 1.5 : 1.3), sy: 0.97, lean: 0.1 + 0.08 * reach, rot: S(t * 3.4) * 0.03 * (1 - sink), head: 0.3 - 0.5 * reach, arm: 0.2 - 0.7 * reach, off: 0.14, wing: -0.5 * sink, hem: S(t * 5) * 14, chest: S(t * 6) * 0.05, jaw: 4 + 8 * reach }, stiff: 240, loose: 0.8 };
      }
      return fall(e, v, t);
    }
  }
  return walking(e, t);
}

const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const rims = new Map<string, [number, number, number]>();
const rimOf = (g: Run) => {
  const { biome } = g.zone;
  let r = rims.get(biome);
  if (!r) rims.set(biome, (r = hex(BIOME_THEME[biome].rim.slice(0, 7))));
  return r;
};

function rowOf(e: Foe) {
  if (e.kind === "venom") return e.phase > 1 ? 7 : 6;
  if (e.kind === "demon") return e.phase > 2 ? 8 : 7;
  return roster[e.kind][0];
}

function actorFor(key: object, face: number, now: number): Actor {
  let a = cast.get(key);
  if (!a) {
    a = {
      springs: new Springs(), cel: 0, act: "", beat: "", hitAt: -9, last: now, fromX: 0, y: 0, turn: 0, face,
      puppet: { sheet: null!, sx: 0, sy: 0, size: 288, rig: rigs[0][0], bend: REST, wash: { flash: 0, tint: [0, 0, 0], amount: 0, rim: [1, 1, 1], burn: 0, shade: 1 }, height: 80, tip: [0, -40] },
      coiled: [0, -60], spat: 0,
    };
    cast.set(key, a);
  }
  return a;
}

function play(a: Actor, pose: Pose, now: number, reduce: boolean) {
  const dt = Math.max(0, Math.min(0.05, now - a.last));
  a.last = now;
  a.cel = pose.cel;
  // Reduced motion keeps every pose and drops the overshoot and the trembling
  if (dt) a.springs.chase(pose.goal, dt, pose.stiff ?? 420, reduce ? 1 : (pose.loose ?? 0.52));
}

function stageFoe(e: Foe, g: Run, sheet: HTMLImageElement, t: number, reduce: boolean, burn = 0, flashScale = 1): Puppet {
  const a = actorFor(e, e.face, g.time);
  const m = moveOf(e);
  const s = a.springs;
  if (a.act !== e.act || a.beat !== e.beat) {
    if (m && e.beat === "live" && !reduce) {
      // Throw the limbs from the coil so the first frame is already mid-swing
      const heavy = m.clip === "overhead" || m.clip === "command";
      const wide = m.clip === "sweep";
      if (heavy) s.snap({ arm: -1.05, lean: -0.1, rot: -0.1, sy: 1.1 });
      else if (wide) s.snap({ arm: -0.8, lean: -0.12, sx: 0.96 });
      else if (m.clip === "thrust" || m.clip === "bash") s.snap({ x: -26, sx: 0.9, lean: 0.02 });
      a.fromX = e.x;
      a.coiled = [...a.puppet.tip];
    }
    if (e.act === "stagger" || e.act === "stun") s.kick({ rot: -2.6, sy: -3, sx: 2.4, head: -7 });
    if (e.beat === "rest" && m && (m.clip === "leap" || m.clip === "pounce" || m.clip === "plunge")) s.kick({ sy: -7.5, sx: 6, hem: 200, wing: 6 });
    // The Warden starts as a puddle, not as a man who shrinks into one
    if (e.act === "intro" && (e.kind === "venom" || e.kind === "demon")) s.snap({ sy: 0.06, sx: 1.7 });
    a.act = e.act;
    a.beat = e.beat;
  }
  if (e.hitAt !== a.hitAt && e.hitAt > 0) {
    a.hitAt = e.hitAt;
    // The blow travels through the body like a wave through rubber
    const way = e.hitDir * e.face;
    const k = e.boss ? 0.55 : 1;
    if (!reduce) s.kick({ lean: way * 4.6 * k, head: way * 8 * k, sx: -2.4 * k, sy: 2.1 * k, arm: -way * 3 * k, off: way * 5 * k, tail: way * 7 * k, wing: 5 * k, hem: -way * 260 * k, x: way * 170 * k });
  }
  // Every spit and every bite is thrown by the whole body: back for the breath, then forward with it
  if (isWarden(e)) {
    const bites = e.heads.filter((h) => h.age > h.rear).length;
    const n = e.act === "fugu" && e.beat === "live" ? e.count + 1 : bites;
    if (n > a.spat && !reduce) s.kick(e.act === "fugu" ? { head: 7, lean: 4.2, jaw: 260, sx: 1.6, sy: -1.8, chest: -3.4, hem: -180 } : { lean: 3.6, head: 3, x: 150, arm: 1.6, wing: -5, hem: -240, sy: -1.2 });
    a.spat = n;
  }
  const name = reelName(e), reel = reelOf(name);
  const pose = poseOf(e, t);
  if (!reel) play(a, pose, g.time, reduce);
  const row = rowOf(e);
  const rig = rigs[row]?.[a.cel] ?? rigs[0][0];
  const [, , size] = roster[e.kind];
  const wash: Wash = a.puppet.wash;
  // Two ticks pale chalk, then three ticks dark ink, matching the hero's hit flash.
  const hitAge = e.flash > 0 ? Math.max(0, 0.13 - e.flash) : 9;
  wash.flash = (hitAge < 0.034 ? (reduce ? 0.45 : 0.96) : hitAge < 0.084 ? (reduce ? -0.4 : -0.92) : 0) * flashScale;
  wash.rim = rimOf(g);
  wash.room = roomOf(g.zone.biome);
  wash.shade = e.kind === "teach" ? 1.02 : e.boss ? 0.98 : 1.04;
  wash.burn = burn || (e.act === "dying" && e.kind !== "venom" && e.kind !== "demon" ? clamp01((e.clock / e.span - 0.78) / 0.22) * 0.9 : 0);
  if (e.act === "dying" && !reduce) {
    const u = e.span ? clamp01(e.clock / e.span) : 0;
    const f = Math.floor(e.clock * 12);
    if (u < 0.78 && (f === 1 || f === 5 || f === 8)) wash.flash = (f === 5 ? 0.85 : -0.82) * flashScale;
  }
  if (e.slow > 0) {
    wash.tint = [0.55, 0.9, 1.15];
    wash.amount = 0.5 * Math.min(1, e.slow * 2);
  } else if (e.burn > 0) {
    wash.tint = [1.3, 0.62, 0.3];
    wash.amount = 0.32;
  } else if (e.haste > 0) {
    wash.tint = [1.2, 0.5, 0.5];
    wash.amount = 0.26;
  } else wash.amount = 0;
  const p = a.puppet;
  p.face = e.face;
  if (reel) {
    a.last = g.time;
    a.coiled = e.beat === "wind" ? [...p.tip] : a.coiled;
    showCel(p, name, reel, celOf(reel, e, m?.clip, t, e.boss ? 9 : g.time - e.hitAt), sizeOf(e.kind));
    p.height = size * 1.12;
    // He goes down into the pool, or comes up out of it, without changing shape
    p.sunk = isWarden(e) && e.act === "dying" ? (pose.goal.y ?? 0) : isWarden(e) && e.act === "intro" ? p.height * (1 - ease(clamp01(e.clock / e.span / 0.42))) : 0;
    return p;
  }
  p.sheet = sheet;
  p.sx = a.cel * 288;
  p.sy = row * 288;
  p.rig = rig;
  p.bend = s.now;
  p.lies = e.act === "down" || e.act === "rise" || (e.act === "dying" && e.kind !== "venom" && e.kind !== "demon");
  // Cels were not all drawn to one scale. Even them out so nobody shrinks as they swing.
  p.height = size * 1.12 * (rig.scale ** 0.8);
  return p;
}

let onStage: Foe[] = [];

/** Bends everyone in view in one pass, before the scene is painted. */
export function stageFoes(c: Pen, g: Run, sheet: HTMLImageElement, view: readonly [number, number, number, number], t: number, reduce: boolean, flashScale = 1) {
  const [x1, y1, x2, y2] = view;
  const crowd: Puppet[] = [];
  onStage = [];
  if (!sheet.naturalWidth) return;
  bringFoes(g);
  for (const e of g.enemies) {
    if (e.x < x1 - 80 || e.x > x2 + 80 || e.y < y1 - 60 || e.y > y2 + 200 || (e.act === "dying" && e.beat === "rest")) continue;
    onStage.push(e);
    crowd.push(stageFoe(e, g, sheet, t, reduce, 0, flashScale));
  }
  for (const k of g.corpses) {
    const copy = { ...k.foe, act: "corpse", clock: tumbled(k.life), span: 1, flash: 0 } as Foe;
    const p = stageFoe(copy, g, sheet, t, reduce, clamp01((0.38 - k.life) / 0.38), flashScale);
    p.face = tumbles(reelOf(k.foe.kind)) ? -Math.sign(k.vx || -k.foe.face) : k.foe.face;
    crowd.push(p);
  }
  // Corpses are fresh copies each frame, so remember their puppets by body
  for (let i = 0; i < g.corpses.length; i++) dead.set(g.corpses[i], crowd[crowd.length - g.corpses.length + i]);
  hunt = { g, reduce };
  bendCast(crowd, c.getTransform().a);
}
const dead = new WeakMap<object, Puppet>();

function bringFoes(g: Run) {
  for (const kind of coming(g)) for (const name of wardrobe(kind)) if (reelOf(name)) kind === "sphinx" ? keepSheet(name) : bringSheet(sheetOf(name));
  // A keeper speaks before he fights, and a conversation draws him straight onto the page
  for (const kind of coming(g)) if (isKeeper(kind)) keepSheet(wardrobe(kind)[0]);
}
/** A scene hides the room. Use the time to finish loading whoever steps out of it. */
export function awaitFoes(c: Pen, g: Run) {
  bringFoes(g);
  bendCast([], c.getTransform().a);
}

/** Who is near enough to need their drawings soon, and whoever waits in the next arena. */
function coming(g: Run) {
  const near = new Set<Kind>();
  for (const e of g.enemies) if (Math.abs(e.x - g.x) < 1700 && Math.abs(e.y - g.y) < 1100) near.add(e.kind);
  for (const a of world.arenas)
    if (!g.has("clear:" + a.id) && g.x > a.x - 900 && g.x < a.x + a.w + 900 && g.y > a.y - 700 && g.y < a.y + a.h + 700) for (const wave of a.waves) for (const kind of wave) near.add(kind);
  return near;
}

let hunt: { g: Run; reduce: boolean } | undefined;
export function drawSphinx(c: Pen, x: number, y: number) {
  if (hunt) drawBeast(c, hunt.g, x, y, hunt.reduce);
}

/** Tinted room ink as a CSS colour, never pure black. */
const inkCss = (r: Room) => `rgb(${Math.round(r.ink[0] * 255)},${Math.round(r.ink[1] * 255)},${Math.round(r.ink[2] * 255)})`;

/** Deep room-tinted ink for contact shadows, matching the hero's grounded darkness. */
const shadowCss = (r: Room) =>
  `rgb(${Math.round(Math.min(18, r.ink[0] * 140 + 4))},${Math.round(Math.min(14, r.ink[1] * 120 + 2))},${Math.round(Math.min(26, r.ink[2] * 165 + 8))})`;

/** Single-pass crisp contact shadow matching the hero's weight, clamped to walkable floor edges. */
function contactShadow(
  c: Pen, x: number, y: number, rx: number, ry: number, lift: number, fill: string, alpha = 1,
  lo = -Infinity, hi = Infinity,
) {
  const drop = Math.max(0.28, 1 - Math.min(0.72, lift / 260));
  const w = rx * drop, h = ry * (0.78 + 0.22 * drop);
  const l = Math.max(lo - x, -w), r = Math.min(hi - x, w);
  if (r - l < 5 || alpha <= 0.02) return;
  c.save();
  c.fillStyle = fill;
  c.globalAlpha = 0.62 * drop * alpha;
  c.beginPath();
  c.ellipse(x + (l + r) / 2, y - 1, (r - l) / 2, h, 0, 0, TAU);
  c.fill();
  c.restore();
}

/** A blade's path through the air: thin at the start, full at the edge, gone in a blink. */
function trail(c: Pen, x: number, y: number, r1: number, from: number, to: number, u: number, core: string, edge: string, r0 = r1) {
  const su = Math.floor(u * 5) / 5;
  const span = to - from || 1;
  // Weapons do not swing on a compass: the path runs from where it hung to where it is
  const far = (a: number) => r0 + (r1 - r0) * clamp01((a - from) / span);
  // The whole crescent is there at once, then its tail runs after the weapon
  const head = from + (to - from) * ease(clamp01(0.55 + su * 3));
  const tail = from + (to - from) * clamp01((su - 0.16) / 0.84) ** 1.5;
  if (Math.abs(head - tail) < 0.02) return;
  c.save();
  c.translate(x, y);
  // One solid blade of air with a hard leading edge, and two slivers torn off its tail
  c.globalAlpha *= 1 - clamp01((su - 0.55) / 0.45);
  const blade = (from: number, to: number, out: number, fat: number, color: string) => {
    const n = 22;
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = tail + (head - tail) * (from + ((to - from) * i) / n);
      c.lineTo(Math.cos(a) * far(a) * out, S(a) * far(a) * out);
    }
    for (let i = n; i >= 0; i--) {
      const q = i / n, a = tail + (head - tail) * (from + (to - from) * q), k = far(a) * out * (1 - fat * (1 - su * 0.7) * S(q ** 1.7 * PI * 0.94));
      c.lineTo(Math.cos(a) * k, S(a) * k);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  blade(0, 0.5, 0.86, 0.05, edge);
  blade(0.12, 0.66, 0.74, 0.04, edge);
  blade(0.06, 1, 1, 0.36, edge);
  blade(0.2, 1, 1, 0.23, core);
  c.restore();
}

const isWarden = (e: Foe) => e.kind === "venom" || e.kind === "demon";
/** Out of the shadow and into the body: a spot to fall back on before the first bend has been measured. */
const spotOf = (e: Foe, part: "jaw" | "hand" | "back" | "chest" | "crown"): Spot =>
  jointOf(e, part) ?? [e.x + e.face * (part === "jaw" ? 30 : part === "hand" ? 60 : part === "back" ? -26 : 0), e.y - (part === "hand" ? 60 : 110)];

/**
 * A rope of venom through `pts`: fat at the root, thin at the tip, edged in ink, with a wet light along its back.
 * Everything that grows out of the Warden is one of these, so it all reads as one substance leaving one body.
 */
function rope(c: Pen, goo: Goo, at: (k: number) => Spot, w0: number, w1: number, t: number, pointed = false) {
  const st = Math.floor(t * 15) / 15;
  const n = 20;
  const edge = (grow: number, from: number, to: number, shift = 0) => {
    const left: Spot[] = [], right: Spot[] = [];
    for (let i = 0; i <= n; i++) {
      const k = from + ((to - from) * i) / n;
      const [px, py] = at(k), [qx, qy] = at(Math.min(1, k + 0.02)), [ox, oy] = at(Math.max(0, k - 0.02));
      const len = Math.hypot(qx - ox, qy - oy) || 1, nx = -(qy - oy) / len, ny = (qx - ox) / len;
      const bulge = 1 + 0.1 * S(k * 17 - st * 10);
      const w = Math.max(0.4, (w0 + (w1 - w0) * k) * bulge * (pointed ? Math.min(1, (1 - k) * 3.4) : Math.sqrt(Math.min(1, 0.04 + k * 5))) + grow);
      const up = ny > 0 ? -1 : 1;
      left.push([px + nx * w + nx * up * shift, py + ny * w + ny * up * shift]);
      right.push([px - nx * w + nx * up * shift, py - ny * w + ny * up * shift]);
    }
    c.beginPath();
    for (const [x, y] of left) c.lineTo(x, y);
    for (let i = n; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
    c.closePath();
  };
  c.fillStyle = goo.dark;
  edge(2.4, 0, 1);
  c.fill();
  c.fillStyle = goo.mid;
  edge(0, 0, 1);
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = goo.deep;
  edge(-w0 * 0.35, 0, 1, -w0 * 0.62);
  c.fill();
  c.fillStyle = goo.lit;
  // A thin wet line that breaks up as it runs, stepped at 15 fps
  for (let i = 0; i < 4; i++) {
    const from = ((i / 4 + st * 0.09) % 1) * 0.9 + 0.02;
    edge(-w0 * 0.87, from, Math.min(0.97, from + 0.15), w0 * 0.56);
    c.fill();
  }
  c.restore();
  // Stepped cel teardrop drips hanging cleanly from horizontal undersides, never pasted onto vertical necks
  for (let i = 1; i < 4; i++) {
    const k = i / 4, [px, py] = at(k), [qx, qy] = at(Math.min(1, k + 0.04)), [ox, oy] = at(Math.max(0, k - 0.04));
    const dx = Math.abs(qx - ox), dy = Math.abs(qy - oy);
    if (dy > dx * 1.15) continue;
    const fall = (st * 1.15 + i * 0.37) % 1;
    const len = 7 + fall * 7, wid = Math.max(1.3, 2.7 * (1 - fall * 0.45));
    paint(c, path((p) => lick(p, px, py + w0 * 1.05 + fall * fall * 34, -PI / 2, len, wid, 0, 0.32)), goo.mid, 1.3, "", goo.dark);
  }
}
const curve = (a: Spot, m: Spot, b: Spot) => (k: number): Spot => [(1 - k) ** 2 * a[0] + 2 * (1 - k) * k * m[0] + k * k * b[0], (1 - k) ** 2 * a[1] + 2 * (1 - k) * k * m[1] + k * k * b[1]];

/** Where a rope leaves him: a welt of venom soaking through the coat, running down it in threads. */
function welt(c: Pen, goo: Goo, x: number, y: number, r: number, t: number, runs = true) {
  if (r < 1) return;
  const st = Math.floor(t * 12) / 12, rx = r * (1 + 0.05 * S(st * 7)), ry = r * 0.66 * (1 - 0.05 * S(st * 7));
  const body = path((p) => {
    smooth(p, [[x - rx, y], [x - rx * 0.5, y - ry], [x + rx * 0.45, y - ry * 0.9], [x + rx, y + 0.5], [x + rx * 0.5, y + ry], [x - rx * 0.55, y + ry * 0.9]]);
    if (runs)
      for (const [k, long, fat] of [[-0.55, 0.9, 0.2], [-0.05, 1.7, 0.26], [0.5, 1.15, 0.18]] as const)
        lick(p, x + r * k, y + ry * 0.4, PI / 2, r * long * (0.85 + 0.15 * S(st * 3 + k * 9)), r * fat * 0.7, 0, 0.35);
  });
  paint(c, body, goo.mid, 2, "", goo.dark);
  c.fillStyle = goo.lit;
  c.fill(path((p) => lick(p, x - r * 0.52, y - r * 0.26, -0.2, r * 0.68, r * 0.14, 0, 0.3)));
}

/** A tongue of liquid thrown from the origin along +x. */
function lash(c: CanvasPath, long: number, fat: number, bend: number) {
  c.moveTo(-3, -fat);
  c.quadraticCurveTo(long * 0.5, -fat * 1.2 + bend * 0.3, long, bend);
  c.quadraticCurveTo(long * 0.5, fat * 1.2 + bend * 0.3, -3, fat);
  c.closePath();
}

/** What gathers in his mouth before he lets it go, the spray as it leaves, and the thread it leaves behind. */
function spitting(c: Pen, e: Foe, t: number) {
  const m = moveOf(e);
  if (!m || (m.clip !== "exhale" && m.clip !== "swell") || selfDrawn(e, m.clip)) return;
  const u = clamp01(e.clock / (e.span || 1)), [x, y] = spotOf(e, "jaw");
  const goo = e.act === "chloro" ? CHLORO : e.kind === "demon" && e.phase > 2 ? CRIMSON : VENOM;
  const st = Math.floor(t * 15) / 15;
  if (e.beat === "wind") {
    const r = 2 + 8 * ease(clamp01((u - 0.2) / 0.7)) * (1 + 0.08 * S(st * 34));
    if (u < 0.2) return;
    // Drawn in from the air around him, stepped at 15 fps
    paint(c, path((p) => {
      for (let i = 0; i < 6; i++) {
        const k = (st * 2.2 + i / 6) % 1, a = i * 1.05 + 0.4, d = 58 * (1 - k) + 10;
        lick(p, x + e.face * 8 + Math.cos(a) * d, y + S(a) * d * 0.7, a + PI, 16 * k + 4, 1.8 * k + 0.6, 0, 0.25);
      }
    }), goo.lit, 1, "", goo.dark);
    welt(c, goo, x + e.face * (3 + r * 0.4), y + 2, r, st, false);
    return;
  }
  const since = e.beat === "live" ? (e.act === "fugu" ? (u * 5) % 1 : u) : 1 + u;
  if (since < 1) {
    const ss = Math.floor(since * 6) / 6, k = 1 - ss;
    const up = e.act === "fugu" ? -0.9 : 0.05;
    c.save();
    c.translate(x + e.face * 6, y);
    c.scale(e.face, 1);
    c.rotate(up);
    const far = 14 + 52 * S(clamp01(ss * 1.5 + 0.12) * PI * 0.5) * k;
    const spray = path((p) => {
      const a0 = new Path2D();
      lash(a0, far, 6 * k, 0);
      lash(a0, far * 0.74, 3.6 * k, -13 * (1 - k * 0.4));
      lash(a0, far * 0.68, 3.4 * k, 14 * (1 - k * 0.4));
      p.addPath(a0);
      for (let i = 0; i < 5; i++) {
        const dx = far * (0.75 + ((i * 0.37) % 0.6)) + ss * (18 + i * 7);
        const dy = ((i * 23) % 31 - 14) * (0.35 + ss) + ss * ss * 26;
        lick(p, dx, dy, PI + (i - 2) * 0.14, Math.max(3, (7 - (i % 3)) * k), Math.max(1.2, (3.2 - (i % 3) * 0.8) * k), 0, 0.3);
      }
    });
    paint(c, spray, goo.mid, 2, "", goo.dark);
    c.fillStyle = goo.lit;
    c.beginPath();
    lash(c, far * 0.6, 1.8 * k, -2);
    c.fill();
    c.restore();
  } else if (u < 0.5) {
    // The last of it hangs off his chin and lets go
    const k = u / 0.5;
    rope(c, goo, curve([x, y + 2], [x + e.face * 3, y + 14], [x + e.face * 5, y + 16 + 34 * k]), 4.5 * (1 - k * 0.6), 1.6, t, true);
  }
}

/** Horns off his shoulders. They are grown in the wind-up, thrown in the blow and melt on him afterwards. */
function lances(c: Pen, e: Foe, t: number, side: "back" | "front") {
  if ((e.act !== "horns" && e.act !== "stab") || selfDrawn(e, moveOf(e)?.clip)) return;
  const goo = e.kind === "demon" && e.phase > 2 ? CRIMSON : VENOM;
  const u = clamp01(e.clock / (e.span || 1)), high = e.act === "stab";
  const [sx, sy] = spotOf(e, "back"), [cx, cy] = spotOf(e, "chest");
  const count = high ? 1 : 2;
  for (let i = 0; i < count; i++) {
    if ((i === 0) !== (side === "front")) continue;
    const root: Spot = i ? [sx, sy] : [(sx + cx * 2) / 3, (sy + cy * 2) / 3 - 14];
    // Coiled up behind the head like a tail about to sting
    const held: Spot = high ? [root[0] - e.face * 20, root[1] - 96] : [root[0] - e.face * (46 - i * 14), root[1] - 40 - i * 26];
    const out: Spot = high ? [e.x + e.face * 88, e.base.y - 8] : [e.x + e.face * (118 - i * 12), e.y - 62 - i * 34];
    let tip: Spot, arch: Spot, fat = high ? 17 : 13;
    if (e.beat === "wind") {
      const grow = ease(clamp01(u / 0.6)), shake = u > 0.6 ? S(t * 80) * 2 : 0;
      tip = [root[0] + (held[0] - root[0]) * grow + shake, root[1] + (held[1] - root[1]) * grow];
      arch = [root[0] - e.face * 44 * grow, root[1] - 20 * grow];
      fat *= 0.35 + 0.65 * grow;
    } else if (e.beat === "live") {
      const k = ease(clamp01(u * 2.4));
      tip = [held[0] + (out[0] - held[0]) * k, held[1] + (out[1] - held[1]) * k - (high ? S(k * PI) * 46 : 0)];
      arch = [(root[0] + tip[0]) / 2, Math.min(root[1], tip[1]) - (high ? 70 : 16)];
    } else {
      const k = ease(clamp01(u / 0.5));
      if (k >= 1) continue;
      tip = [out[0] + (root[0] - out[0]) * k, out[1] + (root[1] - out[1]) * k + S(k * PI) * 26];
      arch = [(root[0] + tip[0]) / 2, (root[1] + tip[1]) / 2 - (high ? 70 : 16) * (1 - k) + 18 * k];
      fat *= 1 - k * 0.7;
    }
    rope(c, goo, curve(root, arch, tip), fat, fat * 0.7, t, true);
    if (side === "front") welt(c, goo, root[0], root[1], fat * 0.72, t);
  }
}

// Read off the drawings, so what the code pours is the same venom he is wearing
const VENOM = { dark: "#170822", deep: "#7e3190", mid: "#b656cf", lit: "#d98cec", eye: "#ffd54a" };
const CRIMSON = { dark: "#190710", deep: "#6d1b2c", mid: "#b93849", lit: "#de6b78", eye: "#ffd54a" };
const CHLORO = { dark: "#0a1d38", deep: "#2a69ad", mid: "#5aa9ee", lit: "#d3eeff", eye: "#ffffff" };
type Goo = typeof VENOM;

/** A dragon of liquid: thick at the shoulder, dripping, with a jaw that means it. */
function neck(c: Pen, h: Head, goo: Goo, face: number, t: number, root: Spot = [h.fromX, h.fromY]) {
  if (h.age < 0) return;
  const [rx, ry] = root;
  const grow = clamp01(h.age / 0.26);
  const strike = h.age - h.rear;
  // Back into him at the end, not off into the air
  const home = clamp01((strike - h.lunge - h.hold) / 0.34) ** 2;
  const x = rx + (h.x - rx) * grow * (1 - home);
  const y = ry + (h.y - ry) * grow * (1 - home);
  const arch = strike < 0 ? 46 : 22;
  const mx = (rx + x) / 2 - face * (strike < 0 ? 52 : 0);
  const my = Math.min(ry, y) - arch + S(t * 6 + h.i * 2) * 6;
  const at = (k: number): [number, number] => [
    (1 - k) ** 2 * rx + 2 * (1 - k) * k * mx + k * k * x,
    (1 - k) ** 2 * ry + 2 * (1 - k) * k * my + k * k * y + S(k * 9 - t * 11 + h.i) * 4 * k,
  ];
  rope(c, goo, at, 20 * (0.5 + grow * 0.5), 13, t);
  const name = goo === CRIMSON ? "fx-demon" : "fx-hydra", drawn = reelOf(name)?.clips;
  if (drawn) {
    const f = home > 0 ? stepped(drawn.melt!.f!, home) : strike < 0 ? stepped(drawn.open!.f!, clamp01(h.age / h.rear)) : strike < h.lunge ? stepped(drawn.strike!.f!, strike / h.lunge) : stepped(drawn.shut!.f!, clamp01((strike - h.lunge) / h.hold));
    c.save();
    c.translate(x, y);
    c.scale(face, 1);
    c.rotate(strike < 0 ? 0.12 : strike < h.lunge + h.hold ? Math.atan2(h.toY - h.fromY, Math.abs(h.toX - h.fromX)) * 0.8 : 0.05);
    c.translate(-20 * grow, 0);
    const shown = stamp(c, name, f, 1.12 * Math.max(0.05, grow));
    c.restore();
    // Never a neck without a head: the one below stands in until the drawing arrives
    if (shown) return;
  }
  // Head
  const open = strike < 0 ? 0.2 + 0.55 * clamp01(h.age / h.rear) : strike < h.lunge ? 0.78 : 0.12;
  const aim = strike >= 0 && strike < h.lunge + h.hold ? Math.atan2(h.toY - h.fromY, Math.abs(h.toX - h.fromX)) * 0.8 : strike < 0 ? 0.12 : 0.05;
  const up = -open * 0.5, down = open * 0.62, blink = S(t * 1.7 + h.i * 2.3) > 0.97 ? 0.15 : 1;
  c.save();
  c.translate(x, y);
  c.scale(face, 1);
  c.rotate(aim);
  const k = 1.12 * grow * (1 - 0.6 * home);
  c.scale(k, k);
  c.lineJoin = c.lineCap = "round";
  const inked = (fill: string, wide = 2.4) => {
    c.strokeStyle = goo.dark;
    c.lineWidth = wide * 2;
    c.stroke();
    c.fillStyle = fill;
    c.fill();
  };
  const fangs = (list: readonly (readonly [number, number, number])[]) => {
    for (const [q, v, long] of list) {
      c.beginPath();
      c.moveTo(q - 3, v);
      c.quadraticCurveTo(q - 1.5, v + long * 0.6, q - 4, v + long);
      c.quadraticCurveTo(q + 3, v + long * 0.5, q + 3.4, v);
      c.closePath();
      inked("#fbeeff", 1.1);
    }
  };
  // Frill of ooze that streams off the back of the skull
  for (let i = 0; i < 4; i++) {
    const a = -2.75 + i * 0.36 + up * 0.5, long = 30 + (i % 2) * 11 + S(t * 6 + i * 1.8 + h.i) * 4, wag = S(t * 5 + i + h.i) * 7;
    const ex = -13 + Math.cos(a) * long, ey = -8 + S(a) * long * 0.8 + wag * 0.5;
    c.beginPath();
    c.moveTo(-19, -13 + i * 4);
    c.quadraticCurveTo(-22 + Math.cos(a) * long * 0.4, -16 + S(a) * long * 0.7, ex - 7, ey);
    c.quadraticCurveTo(-13 + Math.cos(a) * long * 0.3, S(a) * long * 0.3, -5, -5 + i * 3);
    c.closePath();
    inked(goo.mid, 1.8);
  }
  // Lower jaw, then the throat, then the skull over both
  c.save();
  c.rotate(down);
  fangs([[31, 1, -11], [21, 2, -8], [12, 3, -7]]);
  c.beginPath();
  c.moveTo(-24, -5);
  c.bezierCurveTo(-23, 14, -4, 19, 10, 15);
  c.bezierCurveTo(24, 13, 37, 9, 37, 2);
  c.bezierCurveTo(30, -2, 24, 4, 14, 3);
  c.bezierCurveTo(4, 3, -4, 0, -12, -6);
  c.closePath();
  inked(goo.mid);
  c.fillStyle = goo.deep;
  c.fill(path((p) => smooth(p, [[-20, 6], [6, 15], [32, 8], [16, 10], [-10, 10]])));
  c.fillStyle = goo.mid;
  for (const [q, long] of [[-10, 17], [3, 27], [16, 14]]) {
    const hang = long * (0.75 + 0.3 * S(t * 4 + q + h.i));
    c.beginPath();
    c.moveTo(q - 5, 12);
    c.quadraticCurveTo(q - 1, 15 + hang * 0.4, q - 2, 13 + hang);
    c.quadraticCurveTo(q + 1, 17 + hang, q + 2, 13 + hang);
    c.quadraticCurveTo(q + 1, 15 + hang * 0.4, q + 6, 11);
    c.fill();
  }
  c.restore();
  if (open > 0.25) {
    c.beginPath();
    c.moveTo(-16, -3);
    c.quadraticCurveTo(12, -2 + up * 9, 27, up * 26);
    c.quadraticCurveTo(14, 4, 27, down * 24);
    c.quadraticCurveTo(8, 5 + down * 6, -16, 4);
    c.closePath();
    c.fillStyle = "#17041f";
    c.fill();
    c.strokeStyle = goo.lit;
    c.lineWidth = 1.5;
    c.beginPath();
    for (const q of [6, 15, 24]) (c.moveTo(q, up * q * 0.8), c.quadraticCurveTo(q - 4 + S(t * 8 + q) * 2, 2, q - 1, down * q * 0.8 + 2));
    c.stroke();
  }
  c.rotate(up);
  fangs([[36, -3, 15], [26, -1, 9], [17, 0, 10], [8, 1, 7]]);
  c.beginPath();
  c.moveTo(-25, 2);
  c.bezierCurveTo(-33, -16, -21, -28, -5, -27);
  c.bezierCurveTo(5, -27, 9, -21, 18, -19);
  c.bezierCurveTo(28, -18, 34, -21, 41, -14);
  c.bezierCurveTo(47, -8, 44, 0, 37, 0);
  c.bezierCurveTo(27, 2, 22, -2, 12, 1);
  c.bezierCurveTo(2, 5, -8, 0, -25, 2);
  c.closePath();
  inked(goo.mid);
  c.fillStyle = goo.lit;
  c.fill(path((p) => smooth(p, [[-26, -15], [-10, -25], [14, -20], [34, -15], [14, -14], [-10, -18]])));
  // Heavy brow, slit eye, nostril, and the light sliding over a wet skull
  c.fillStyle = goo.deep;
  c.beginPath();
  c.moveTo(-9, -18);
  c.quadraticCurveTo(5, -22, 17, -12);
  c.quadraticCurveTo(6, -6, -5, -9);
  c.closePath();
  c.fill();
  c.fillStyle = goo.eye;
  c.beginPath();
  c.ellipse(4, -12.5, 6.6, 3.3 * blink, 0.34, 0, PI * 2);
  c.fill();
  c.fillStyle = goo.dark;
  c.beginPath();
  c.ellipse(5, -12.3, 1.3, 3.1 * blink, 0.2, 0, PI * 2);
  c.ellipse(38, -10, 2.4, 1.3, 0.7, 0, PI * 2);
  c.fill();
  c.strokeStyle = goo.dark;
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(-9, -19);
  c.quadraticCurveTo(5, -21, 15, -12);
  c.stroke();
  c.strokeStyle = "#ffffffb8";
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-19, -20);
  c.quadraticCurveTo(-13, -25, -5, -24.5);
  c.moveTo(21, -16.5);
  c.quadraticCurveTo(30, -17, 36, -14.5);
  c.stroke();
  c.restore();
}

const VOID = { dark: "#050108", deep: "#12041d", mid: "#2a0b3d", lit: "#ff7a3c", eye: "#ffb45c" };
/** What is rising reaches for him: a dragon's head out of the venom, a tendril out of the Abyss. */
export function drawSurge(c: Pen, q: Surge, surface: number, time: number, dark: boolean) {
  const goo = dark ? VOID : VENOM, u = time - q.at, tall = surgeHeight(q, time);
  const boil = clamp01(u / SURGE.warn) * (1 - clamp01((u - SURGE.warn) * 4));
  const st = Math.floor(time * 15) / 15;
  if (boil > 0) {
    // Stepped hand-cut swell and splatters where the surge will emerge
    const rx = 46 + boil * 14, ry = 8 + boil * 24;
    paint(c, path((p) => smooth(p, [[-rx + q.x, surface + 6], [q.x - rx * 0.5, surface - ry * 0.8], [q.x + rx * 0.1, surface - ry], [q.x + rx * 0.6, surface - ry * 0.7], [q.x + rx, surface + 6], [q.x, surface + 10]])), dark ? goo.deep : goo.mid, 2.4, "", goo.dark);
    paint(c, path((p) => {
      for (let i = 0; i < 5; i++) {
        const k = (Math.floor(u * 12) / 12 * 2.3 + i * 0.21) % 1, s = (3.5 + (i % 3) * 2.4) * (1 - k * 0.45);
        lick(p, q.x + (i - 2) * 17, surface - 6 - k * (24 + boil * 50), -PI / 2 + (i - 2) * 0.16, s * 2.6, s * 0.85, 0, 0.28);
      }
    }), goo.lit, 1.3, "", goo.dark);
  }
  if (tall < 6) return;
  const tip = surface - tall, foot = surface + 60;
  if (dark) {
    const lash = S(st * 9 + q.x) * 26 * (tall / q.room);
    rope(c, goo, (k) => [q.x + S(k * 5 + st * 7 + q.x) * 13 * k * (1 - k) * 4 + lash * k * k * 0.5, foot + (tip - foot) * k], 30, 9, st, true);
    return;
  }
  const strike = u - SURGE.warn;
  neck(c, { i: 0, lane: "high", age: SURGE.warn + strike, rear: SURGE.warn, lunge: SURGE.up, hold: 9, x: q.x, y: tip, fromX: q.x - 4, fromY: foot, toX: q.x, toY: tip } as Head, goo, Math.sin(q.x) > 0 ? 1 : -1, time);
}

/** The warning, the crack and the splash, over everything the giant's hand comes down on. */
export function drawJudgment(c: Pen, g: Run, t: number, reduce: boolean) {
  for (const e of onStage) if (e.kind === "demon") drawGiantFront(c, g, e, t, reduce);
}

/** The ring of fire his turning blades draw round him. One half passes behind his back and one in front of his belly. */
function fireHoop(c: Pen, e: Foe, a: Actor, front: boolean, ink: string) {
  const st = Math.floor(e.clock * 18) / 18;
  const heat = Math.min(1, e.clock * 5) * Math.min(1, (e.span - e.clock) * 6), turn = st * 17;
  const y = e.y - a.puppet.height * 0.33, rx = 108 * (0.6 + 0.4 * heat), ry = 30;
  c.save();
  c.beginPath();
  c.rect(e.x - 220, front ? y : y - 220, 440, 220);
  c.clip();
  c.translate(e.x, y);
  c.scale(e.face, 1);
  c.globalAlpha = 0.96 * heat;
  // Two blades, each dragging half a ring of flat inked cel flame
  for (const half of [0, PI])
    for (const [idx, [long, wide, color]] of ([[2.9, 25, "#c92a12"], [2.4, 17, "#ff7a1f"], [1.9, 10, "#ffd25a"], [1.1, 4.5, "#fff4d2"]] as const).entries()) {
      const out: Spot[] = [], inn: Spot[] = [], n = 22;
      for (let i = 0; i <= n; i++) {
        const k = i / n, q = turn + half - long * (1 - k), body = k ** 0.8;
        const lickH = i % 2 ? 1.5 + 0.35 * S(i * 5.1 + st * 31) : 0.7;
        const w = wide * body * lickH * (0.75 + 0.35 * S(q));
        out.push([Math.cos(q) * rx, S(q) * ry - w * 1.15]);
        inn.push([Math.cos(q) * rx, S(q) * ry + wide * body * 0.42]);
      }
      const flame = path((p) => poly(p, [...out, ...inn.reverse()]));
      if (idx === 0) paint(c, flame, color, 2.2, "", ink);
      else { c.fillStyle = color; c.fill(flame); }
    }
  // The steel itself leads the flame
  for (const half of [0, PI]) {
    const q = turn + half, x = Math.cos(q) * rx, v = S(q) * ry;
    c.fillStyle = "#fff6e2";
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x * 0.74, v * 0.74 - 4);
    c.quadraticCurveTo(x * 0.95, v - 15, x * 1.13, v - 3);
    c.quadraticCurveTo(x * 0.96, v + 1, x * 0.74, v * 0.74 + 4);
    c.closePath();
    c.fill();
    c.stroke();
  }
  c.restore();
}

/** Swings leave a path. `reach` comes from the same box that hurts. */
function blowTrail(c: Pen, e: Foe, a: Actor) {
  const m = moveOf(e);
  if (!m || e.beat !== "live" || !m.boxes || selfDrawn(e, m.clip)) return;
  if (m.clip === "drum") {
    // The club never stops turning. It burns bright on the half of the turn that hurts.
    const turn = clamp01(e.clock / (e.span || 1)) * PI * 6;
    const hot = S(turn) > -0.2;
    c.save();
    c.translate(e.x + e.face * 34, e.y - 62);
    c.scale(e.face, 1);
    c.globalAlpha = hot ? 1 : 0.45;
    trail(c, 0, 0, 74, turn - PI / 2 - 2.6, turn - PI / 2, 0.12, "#ffffff", hot ? "#d5dbe8" : "#a89aa8");
    c.globalAlpha *= 0.45;
    trail(c, 0, 0, 50, turn + PI / 2 - 1.8, turn + PI / 2, 0.3, "#ffffff", "#a89aa8");
    c.restore();
    return;
  }
  const u = clamp01(e.clock / Math.min(0.2, e.span || 0.2));
  const boxes = m.boxes(e, Math.max(0.05, clamp01(e.clock / (e.span || 1))));
  if (!boxes.length) return;
  const [x0, y0, x1, y1] = boxes[0];
  const venom = e.kind === "venom" || e.kind === "demon";
  const core = venom ? "#f4e6ff" : e.kind === "hanny" && e.phase > 1 ? "#fff0b8" : "#ffffff";
  const edge = venom ? "#c08cf0" : e.kind === "hanny" && e.phase > 1 ? "#ffb04a" : "#d5dbe8";
  if (m.clip === "sweep" && x1 <= 0) {
    // The rear blade comes round behind him
    c.save();
    c.translate(e.x, e.y + (y0 + y1) / 2);
    c.scale(-e.face, 0.5);
    trail(c, 0, 0, -x0, -2.1, 0.6, u, core, edge);
    c.restore();
  } else if (m.clip === "overhead" || m.clip === "sweep" || m.clip === "rise") {
    // From where the weapon hung to where it is now, round the shoulder that swung it
    const [ax, ay] = a.coiled;
    const [bx, by] = a.puppet.tip;
    const cy = -a.puppet.height * 0.42;
    let from = Math.atan2(ay - cy, ax);
    let to = Math.atan2(by - cy, bx);
    if (m.clip === "rise") {
      if (from < to) from += PI * 2;
    } else if (from > to) from -= PI * 2;
    if (Math.abs(to - from) > 4.4) from = to - Math.sign(to - from) * 4.4;
    c.save();
    c.translate(e.x, e.y + cy);
    c.scale(e.face, 1);
    trail(c, 0, 0, Math.hypot(bx, by - cy), from, to, Math.min(1, u * 1.35), core, edge, Math.hypot(ax, ay - cy));
    c.restore();
  } else if (m.clip === "thrust" || m.clip === "bash" || m.clip === "bite") {
    if (u >= 1) return;
    c.save();
    // Thrown along the weapon itself, from the hands to as far as the blow really carries
    const bite = m.clip === "bite", [tx, ty] = a.puppet.tip, from = tx * (bite ? 0.5 : 0.3), to = Math.max(tx + 6, x1), long = to - from;
    c.translate(e.x + e.face * from, e.y + ty);
    c.scale(e.face, 1);
    c.globalAlpha *= 1 - clamp01((u - 0.6) / 0.4);
    const fat = Math.min(m.clip === "bash" ? 26 : 9, long / 7) * (1 - u * 0.75);
    for (const [dy, near, far, w, color] of [[-fat * 1.5, 0.1, 0.62, fat * 0.24, edge], [fat * 1.6, 0.2, 0.74, fat * 0.2, edge], [0, u * 0.5, 1, fat, edge], [-fat * 0.15, 0.2 + u * 0.5, 1, fat * 0.58, core]] as const) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(long * near, dy);
      c.quadraticCurveTo(long * (near + far) * 0.62, dy - w * 1.3, long * far, dy * 0.3);
      c.quadraticCurveTo(long * (near + far) * 0.62, dy + w * 1.3, long * near, dy);
      c.closePath();
      c.fill();
    }
    c.restore();
  } else if (m.clip === "spin") {
    if (e.kind === "hanny") return;
    c.save();
    c.translate(e.x, e.y + (y0 + y1) / 2);
    c.scale(1, 0.36);
    for (let i = 0; i < 2; i++) {
      const a = e.clock * 27 * e.face + i * PI;
      trail(c, 0, 0, x1, a - 2.4 * e.face, a, 0.16, "#ffffff", "#b7c6e0");
    }
    c.restore();
  }
}

/** The venom that takes the Warden back: half of it behind him, half in front. */
function bog(c: Pen, e: Foe, t: number, side: "back" | "front", ink: string) {
  const st = Math.floor(t * 12) / 12;
  const u = clamp01(e.clock / e.span);
  const grow = ease(clamp01(u / 0.4)) * (1 - 0.55 * ease(clamp01((u - 0.86) / 0.14)));
  const wide = 40 + 116 * grow;
  const { dark, mid, lit } = e.kind === "demon" && e.phase > 2 ? { dark: "#5c0e22", mid: "#b8243c", lit: "#eb6c78" } : { dark: "#4c1a6e", mid: "#8d38bd", lit: "#d28ae8" };
  const y = e.base.y;
  c.save();
  if (side === "back") {
    const rim = path((p) => smooth(p, [[e.x - wide, y], [e.x - wide * 0.55, y - 5 - 11 * grow], [e.x, y - 7 - 13 * grow], [e.x + wide * 0.55, y - 5 - 11 * grow], [e.x + wide, y], [e.x, y + 3]]));
    paint(c, rim, dark, 2.2, "", ink);
  } else {
    const pts: V[] = [[e.x - wide, y + 5]];
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      pts.push([e.x - wide + wide * 2 * k, y - S(k * PI) * (3 + 11 * grow) * (0.72 + 0.28 * S(st * 7 + i * 1.9))]);
    }
    pts.push([e.x + wide, y + 5]);
    const poolPath = path((p) => poly(p, pts));
    paint(c, poolPath, mid, 2.2, "", ink);
    c.save();
    c.clip(poolPath);
    c.fillStyle = dark;
    c.fillRect(e.x - wide, y + 0.5, wide * 2, 7);
    c.fillStyle = lit;
    c.fill(path((p) => { lick(p, e.x - wide * 0.52, y - 3.5 * grow, 0, wide * 0.46, 1.8, 0.5); lick(p, e.x + wide * 0.12, y - 4.2 * grow, 0, wide * 0.34, 1.5, -0.4); }));
    c.restore();
    // Stepped hand-cut droplets instead of floating smooth circles
    paint(c, path((p) => {
      for (let i = 0; i < 6; i++) {
        const life = (st * 1.3 + i * 0.37) % 1;
        if (life > 0.85) continue;
        const sz = (3.2 + (i % 3) * 1.5) * (1 - life * 0.6);
        lick(p, e.x + S(i * 2.4) * wide * 0.7, y - 5 - life * 32, -PI / 2, sz * 2.4, sz * 0.8, 0, 0.32);
      }
    }), lit, 1.4, "", ink);
  }
  c.restore();
}

/** Held fast. Flat cel ice facets with crisp dark ink outline. */
function iceBlock(c: Pen, e: Foe, t: number, ink: string) {
  const { w: half, h } = bodies[e.kind];
  const w = half * 1.5 + 8;
  const st = Math.floor(t * 18) / 18;
  const shake = e.frozen < 0.4 ? S(st * 80) * 2.2 : 0;
  const pts: V[] = [[-w, 0], [-w * 1.1, -h * 0.5], [-w * 0.7, -h * 0.95], [-w * 0.1, -h * 1.16], [w * 0.55, -h * 1.02], [w * 1.06, -h * 0.62], [w * 0.98, 0]];
  c.save();
  c.translate(e.x + shake, e.y);
  const block = path((p) => poly(p, pts));
  paint(c, block, "#7fd4f570", 2.2, "", ink);
  c.save();
  c.clip(block);
  c.fillStyle = "#e6fcff58";
  c.fill(path((p) => poly(p, [pts[0], pts[1], pts[2], pts[3], [0, -h * 0.52], [-w * 0.35, 0]])));
  c.fillStyle = "#2b6ca852";
  c.fill(path((p) => poly(p, [[0, -h * 0.52], pts[4], pts[5], pts[6], [-w * 0.2, 0]])));
  c.restore();
  c.beginPath();
  c.moveTo(-w * 0.7, -h * 0.95);
  c.lineTo(-w * 0.3, -h * 0.3);
  c.lineTo(-w * 0.45, 0);
  c.moveTo(w * 0.55, -h * 1.02);
  c.lineTo(w * 0.2, -h * 0.55);
  if (e.frozen < 0.4) {
    c.lineTo(w * 0.5, -h * 0.3);
    c.lineTo(0, -h * 0.12);
  }
  c.strokeStyle = "#e8fbffbb";
  c.lineWidth = 1.6;
  c.stroke();
  c.restore();
}

/** Local to the planted feet. The near end follows the palm on each drawing. */
function drawDarkness(c: Pen, e: Foe, [x, y]: Spot, t: number, ink: string) {
  if (!e.span || e.beat === "rest") return;
  const st = Math.floor(t * 15) / 15;
  const u = clamp01(e.clock / e.span), winding = e.beat === "wind";
  if (e.act === "blackHole") {
    const target = (e.mark - e.x) * e.face, floor = e.base.y - e.y;
    if (winding) {
      // Dark-inked floor cracks with inner lilac seam mark the reach immediately.
      const cracks = path((p) => {
        for (const side of [-1, 1]) {
          p.moveTo(target + side * 112, floor - 12);
          p.lineTo(target + side * 105, floor - 3);
          p.lineTo(target + side * 57, floor - 1);
          p.lineTo(target + side * 38, floor - 5);
          p.lineTo(target, floor - 2);
        }
      });
      c.lineJoin = "round";
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.stroke(cracks);
      c.strokeStyle = "#b882de";
      c.lineWidth = 1.5;
      c.stroke(cracks);
      if (u < 6 / 13) return;
    }
    const spread = winding ? clamp01((u - 6 / 13) * 2.7) : 1;
    const end = x + (target - x) * spread;
    const start = winding ? x : x + (target - x) * u ** 2;
    const waves: Tongue[] = [];
    const n = Math.ceil(Math.abs(end - start) / 22);
    for (let j = 0; j <= n; j++) {
      const d = j / Math.max(1, n), at = start + d * (end - start);
      const h = 1 + 0.35 * S(at * 0.07 - st * 16);
      waves.push([at, floor + 2, -1.9, (13 + 19 * d) * h, 10, 3 + S(st * 7 + j)]);
    }
    c.globalAlpha *= winding ? 1 : 1 - u;
    c.fillStyle = ink;
    c.beginPath();
    c.moveTo(start, winding ? y : floor - 6);
    c.lineTo(end, floor - 9);
    c.lineTo(end, floor + 1);
    c.lineTo(start, floor + 1);
    c.fill();
    murk(c, waves, 1.4);
    c.translate(end, floor - 3);
    swirl(c, 12 + 80 * clamp01((spread - 0.57) / 0.43), 0.16, -st * 5);
    return;
  }
  if (!winding) return;
  if (e.act === "pullSlam" && u > 0.22) {
    // Grit pulls in off the floor, then knots into a dark fist charge before the slam.
    if (u < 0.78) {
      const pull = S(PI * clamp01((u - 0.22) / 0.56));
      for (let j = 0; j < 11; j++) {
        const d = 1 - (st * 2.55 + j * 0.618) % 1;
        const px = x + d * (320 + 40 * S(j * 8)), py = y * (1 - d) ** 2 - 5 - S(d * PI) * (36 + 44 * S(j * 3.7));
        const size = pull * S(d * PI);
        if (size < 0.12) continue;
        paint(c, path((p) => lick(p, px + 50 * size, py + 8 * size, PI - 0.14, 52 * size, 2.2 * size, -8 * size, 0.3)), j % 3 ? "#9b6bc7" : "#d8b4f2", 1, "", ink);
        if (j % 2) rubble(c, px, py, 5.5 * size, j, "#847698");
      }
    }
    if (u > 0.58) {
      const ch = clamp01((u - 0.58) / 0.42);
      c.save();
      c.translate(x, y);
      murk(c, [-1, 0, 1].map((n) => [0, n * 4, PI + n * 0.6, (20 + 26 * ch), 9 * ch + 2, n * 2.5]), 1.4);
      c.restore();
    }
  } else if (e.act === "darkShot" && u > 0.14) {
    const grow = clamp01((u - 0.14) * 1.25);
    c.translate(x, y);
    murk(c, [-1, 0, 1].map(n => [0, n * 5, PI + n * 0.55, grow * (52 + S(st * 15 + n) * 12), grow * 12, n * 3]), 1.3);
    swirl(c, 22 * grow, 1, -st * 6);
  } else if (e.act === "liberation" && u > 0.2) {
    for (let j = 0; j < 3; j++) {
      const d = clamp01((u - 0.2 - j * 0.09) * 1.6);
      if (!d) continue;
      const px = x + 38 * S(PI * d) - j * 7, py = y * d - 16;
      rubble(c, px, py, d * (14 - j), j * 11, "#958097");
    }
  }
}

/** Sharp inked 4-point cel glint with zero glow halo. */
function celGlint(c: Pen, x: number, y: number, size: number, color: string, ink: string) {
  if (size < 2) return;
  const r = Math.round(size);
  c.save();
  c.translate(x, y);
  stampCel(c, cel(`glint-${r}-${color}-${ink}`, [-r - 6, -r - 6, r + 6, r + 6], (g) => {
    const outer = path((p) => {
      star(p, r, r, 4, 0.22, 2);
      lick(p, 0, 0, 0, r * 1.15, Math.max(1.6, r * 0.14), 0, 0.12);
      lick(p, 0, 0, PI, r * 1.15, Math.max(1.6, r * 0.14), 0, 0.12);
      lick(p, 0, 0, -PI / 2, r * 1.15, Math.max(1.6, r * 0.14), 0, 0.12);
      lick(p, 0, 0, PI / 2, r * 1.15, Math.max(1.6, r * 0.14), 0, 0.12);
    });
    paint(g, outer, color, 1.8, "", ink);
    g.fillStyle = "#fff6e2";
    g.fill(path((p) => star(p, r * 0.58, r * 0.58, 4, 0.24, 2)));
  }));
  c.restore();
}

/** Stepped hand-cut ink shards & parchment wisps for dispersing mobs and fallen bosses. */
function deathSmoke(c: Pen, x: number, y: number, w: number, h: number, u: number, ink: string, mist: string, seed: number) {
  const f = Math.min(5, Math.floor(clamp01(u) * 6));
  if (f >= 6) return;
  const s = (f + 1) / 6, fade = 1 - s * 0.82, spread = 0.25 + s * 1.05;
  c.save();
  c.translate(x, y - h * 0.3);
  // Torn ink splinters and angular pieces in large/medium/small rhythm
  paint(c, path((p) => {
    for (let i = 0; i < 7; i++) {
      const a = -PI * 0.94 + (i / 6) * PI * 0.88 + (rnd(seed + i * 5) - 0.5) * 0.35;
      const d = (w * 0.24 + rnd(seed + i * 11) * w * 0.72) * spread;
      const px = Math.cos(a) * d, py = Math.sin(a) * d * 0.65 - s * h * 0.28;
      const sz = (i % 3 === 0 ? 11 : i % 3 === 1 ? 7 : 4.2) * (0.65 + (w / 34) * 0.35) * fade;
      if (sz < 1.5) continue;
      const ang = a + (rnd(seed + i) - 0.5) * 0.8;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const pts: V[] = [
        [px + ca * sz * 1.45, py + sa * sz * 1.45],
        [px - sa * sz * 0.52, py + ca * sz * 0.52],
        [px - ca * sz * 1.15 - sa * sz * 0.25, py - sa * sz * 1.15 + ca * sz * 0.25],
        [px + sa * sz * 0.45, py - ca * sz * 0.45],
      ];
      poly(p, pts);
    }
  }), ink, 1.4, "", mist);
  // Crisp pale-chalk impact wisps tearing outward
  paint(c, path((p) => {
    for (let i = 0; i < 4; i++) {
      const a = -PI * 0.86 + (i / 3) * PI * 0.72 + (rnd(seed + i * 3) - 0.5) * 0.24;
      const d = (w * 0.3 + rnd(seed + i * 7) * w * 0.35) * spread;
      lick(p, Math.cos(a) * d, Math.sin(a) * d * 0.55 - s * h * 0.22, a, (15 + rnd(i + seed) * 14) * fade, 2.8 * fade + 0.7, (i % 2 ? 1 : -1) * 6, 0.22);
    }
  }), "#efe5d2", 1.2, "", ink);
  c.restore();
}

/** Unparryable danger cue: diagonal crossed fangs + jagged warning chevron so it reads apart from the upright + parry glint without colour. */
function dangerGlint(c: Pen, x: number, y: number, size: number, color: string, ink: string) {
  if (size < 2) return;
  const r = Math.round(size);
  c.save();
  c.translate(x, y);
  stampCel(c, cel(`dglint-${r}-${color}-${ink}`, [-r - 8, -r - 8, r + 8, r + 8], (g) => {
    const cross = path((p) => {
      const a = r * 0.92, t = Math.max(2.4, r * 0.22);
      poly(p, [[-a, -a + t], [-a + t, -a], [a, a - t], [a - t, a]]);
      poly(p, [[a - t, -a], [a, -a + t], [-a + t, a], [-a, a - t]]);
    });
    paint(g, cross, color, 2.0, "", ink);
    const tri = path((p) => poly(p, [[0, -r * 0.98], [r * 0.56, -r * 0.32], [-r * 0.56, -r * 0.32]]));
    paint(g, tri, "#fff3dc", 1.5, "", ink);
  }));
  c.restore();
}

/** A cel glint at the tip as the extreme coil locks, plus early anticipation ticks. */
function tell(c: Pen, e: Foe, a: Actor, ink: string, reduce: boolean, dangerCues = true, flashScale = 1) {
  const m = moveOf(e);
  const u = e.span ? clamp01(e.clock / e.span) : 0;
  if (!m || e.beat !== "wind" || m.clip === "roar" || m.clip === "howl") return;
  const lock = glintAt(e);
  if (lock === Infinity) return;
  const rate = windPace(e);
  const frame = Math.floor(e.clock / rate * 12);
  if (e.act === "blackHole" && u < 0.84) {
    const f = u < 0.15 ? 0 : reduce ? 2 : Math.min(5, frame);
    const seam = cel(`hole-${f}`, [-118, -40, 118, 6], (g) => {
      paint(g, path(p => {
        for (const d of [-1, 1]) {
          poly(p, [[0,0],[38*d,-3],[57*d,1],[106*d,-1],[113*d,-14],[103*d,-6],[58*d,-4],[38*d,-8],[0,-5]]);
          if (f) for (const x of [38, 94]) lick(p, d*x, -5, -1.65, (x === 38 ? 5 : 3)*f, 4, d*6);
        }
      }), "#e5d5ff", 2, "", "#2b1b40");
    });
    if (seam) c.drawImage(seam.el, e.mark - 118, e.base.y - 40, 236, 46);
  }
  const spot = m.clip === "exhale" || m.clip === "swell" || m.clip === "command"
    ? (a.puppet.at?.jaw ?? a.puppet.at?.crown ?? a.puppet.tip)
    : a.puppet.tip;
  const tx = e.x + e.face * spot[0], ty = e.y + spot[1];
  const gold = m.parryShot || canParry(e, m);
  const col = gold ? "#ffd466" : "#e84842";
  const alpha = 0.42 + 0.58 * clamp01(flashScale);
  if (e.act === "sigh") {
    const r = reduce ? 13 : Math.min(18, 6 + frame * 3);
    welt(c, e.phase > 2 ? CRIMSON : VENOM, tx, ty, r, 0, false);
  } else if (!reduce && u >= 0.2 && e.clock < lock && e.act !== "blackHole") {
    const outward = dangerCues && !gold, k = Math.min(4, frame);
    const ticks = cel(`coil-${e.boss}-${outward}-${k}-${col}-${ink}`, [-56, -56, 56, 56], (g) => {
      const r = (e.boss ? 36 : 28) - 3 * k;
      paint(g, path(p => {
        for (let i = 0; i < 3; i++) {
          const ang = -PI * 0.85 + i * 0.95;
          lick(p, Math.cos(ang) * r, S(ang) * r, outward ? ang : ang + PI, (e.boss ? 11 : 6) + k, 2.4, 0, 0.22);
        }
      }), col, 1.4, "", ink);
    });
    if (ticks) {
      c.save();
      c.globalAlpha = alpha;
      c.drawImage(ticks.el, tx - 56, ty - 56, 112, 112);
      c.restore();
    }
  }
  if (e.clock < lock) return;
  const stepS = reduce ? 0.4 : Math.floor((e.clock - lock) / rate * 24) / 6;
  const size = (e.boss ? 26 : 17) * S(Math.min(0.95, stepS + 0.12) * PI);
  c.save();
  c.globalAlpha = alpha;
  if (dangerCues && !gold) dangerGlint(c, tx, ty, size, col, ink);
  else celGlint(c, tx, ty, size, col, ink);
  c.restore();
}

function speech(c: Pen, text: string, x: number, y: number, life: number, ink: string) {
  const pop = life > 1.55 ? 1 + (life - 1.55) * 2.6 : 1;
  c.save();
  c.globalAlpha = clamp01(life / 0.3);
  c.translate(x, y);
  c.scale(pop, pop);
  c.rotate(-0.035);
  c.font = "italic 900 19px system-ui";
  c.textAlign = "center";
  c.lineJoin = "round";
  c.lineWidth = 6;
  c.strokeStyle = ink;
  c.strokeText(text, 0, 0);
  c.fillStyle = "#fff4dc";
  c.fillText(text, 0, 0);
  c.restore();
}

/** How far through its fall a body is: over backward while it is in the air, on the floor as it lands. */
const tumbled = (life: number) => {
  const age = 0.95 - life;
  return age < 0.39 ? (age / 0.39) * 0.42 : Math.min(0.999, 0.43 + ((age - 0.39) / 0.3) * 0.57);
};

export function drawFoes(c: Pen, g: Run, _sheet: HTMLImageElement, t: number, reduce: boolean, alpha = 0, dangerCues = true, flashScale = 1) {
  const room = roomOf(g.zone.biome), ink = inkCss(room), shadow = shadowCss(room), mist = BIOME_THEME[g.zone.biome].mid;
  for (const k of g.corpses) {
    const p = dead.get(k);
    if (!p) continue;
    const { w, h } = bodies[k.foe.kind];
    const lift = Math.max(0, k.foe.base.y - k.y);
    if (puppetVisible(p)) contactShadow(c, k.x, k.foe.base.y, w * 1.15, 4.5, lift, shadow, clamp01(k.life / 0.32));
    c.save();
    c.translate(k.x, k.y - h * 0.4);
    // A drawn fall goes over backward, so it is turned to land the way it was thrown
    const drawn = tumbles(reelOf(k.foe.kind));
    if (!drawn) c.rotate(k.angle);
    c.translate(0, h * 0.4);
    c.scale(drawn ? -Math.sign(k.vx || -k.foe.face) : k.foe.face, 1);
    putPuppet(c, p);
    c.restore();
    if (k.life < 0.42) deathSmoke(c, k.x, k.y, w * 1.15, h, (0.42 - k.life) / 0.42, ink, mist, k.foe.seed);
  }
  for (const e of onStage) {
    const a = cast.get(e);
    if (e.kind === "demon") drawGiant(c, g, e, spotOf(e, "back"), t, reduce, alpha);
    if (a?.puppet.at) {
      const [ox, oy] = offstage(e);
      noteJoints(e, e.x + ox, e.y + oy, e.face, a.puppet.at);
    }
  }
  for (const e of onStage) {
    const a = cast.get(e);
    if (!a) continue;
    const w = bodies[e.kind].w;
    const [shX, shY] = offstage(e);
    const lift = Math.max(0, e.base.y - (e.y + shY));
    const dyingFade = e.act === "dying" ? 1 - clamp01((e.clock / (e.span || 1) - 0.8) / 0.2) : 1;
    const m = moveOf(e);
    const wideStance = (m && (e.beat === "wind" || e.beat === "live")) ? 1.24 : 1;
    const shadowRx = Math.max(e.boss ? 44 : 20, w * (e.boss ? 1.48 : 1.18) * wideStance);
    const shadowRy = e.boss ? 5.2 : 4.5;
    const arena = e.arenaId ? world.arenaById[e.arenaId] : undefined;
    const floorLo = arena ? arena.x : e.lo - 22, floorHi = arena ? arena.x + arena.w : e.hi + 22;
    if (puppetVisible(a.puppet)) contactShadow(c, e.x + shX, e.base.y, shadowRx, shadowRy, lift, shadow, dyingFade, floorLo, floorHi);
    // On the Venom Road there is only the dragon until he steps out of its mouth
    const road = m?.clip === "slide" && e.beat === "live";
    const [backX, backY] = spotOf(e, "back"), [chestX, chestY] = spotOf(e, "chest");
    const roots: Spot[] = [[backX, backY], [(backX * 2 + chestX) / 3, backY - 8], [chestX, (chestY + backY) / 2]];
    // The necks rise coiled out of his back while he draws breath, and each strikes from there
    // With the giant behind him they fan out low, clear of its face
    const wide = e.giant ? 1.9 : 1;
    const coilAt = (i: number): Spot => [roots[i % 3][0] - e.face * (62 - (i % 3) * 46) * wide + S(t * 4 + i) * 4, roots[i % 3][1] - 66 / wide - (((i * 2) % 3) * 17) / wide + S(t * 5 + i * 2) * 4];
    if (e.act === "hydra" && e.beat === "wind") {
      const u = clamp01(e.clock / (e.span || 1));
      for (let i = 0; i < 3; i++) {
        const [x, y] = coilAt(i), age = 0.26 * ease(clamp01((u - i * 0.12) / 0.7));
        if (age > 0.02) neck(c, { i, lane: "mid", age, rear: 9, lunge: 9, hold: 9, x, y, fromX: x, fromY: y, toX: x, toY: y, bitten: false, red: false }, e.kind === "demon" && e.phase > 2 ? CRIMSON : VENOM, e.face, t, roots[i]);
      }
    }
    for (const h of e.heads) {
      const from = coilAt(h.i), k = e.act === "hydra" ? ease(clamp01(h.age / 0.4)) : 1;
      neck(c, k < 1 ? { ...h, age: Math.max(0.26, h.age), x: from[0] + (h.x - from[0]) * k, y: from[1] + (h.y - from[1]) * k } : h, h.red ? CRIMSON : VENOM, e.face, t, roots[h.i % 3]);
    }
    if (isWarden(e)) lances(c, e, t, "back");
    if (road) {
      const goo = e.kind === "demon" && e.phase > 2 ? CRIMSON : VENOM;
      neck(c, { i: 0, lane: "low", age: 9, rear: 0, lunge: 99, hold: 0, x: e.x + e.face * 40, y: e.y - 40, fromX: a.fromX, fromY: e.y - 16, toX: e.x + 100, toY: e.y - 40, bitten: false, red: false }, goo, e.face, t);
      // He sinks into a pool of himself where he stood, and climbs out of another where it lands
      const sink = clamp01(e.clock / 0.16), climb = clamp01((e.clock - e.span + 0.14) / 0.14);
      for (const [x, down] of [[a.fromX, sink], [e.x, 1 - climb]] as const) {
        if (down >= 1) continue;
        c.save();
        c.beginPath();
        c.rect(x - 260, e.base.y - 420, 520, 421);
        c.clip();
        c.translate(x, e.y + down * a.puppet.height * 0.8);
        c.scale(e.face, 1);
        putPuppet(c, a.puppet);
        c.restore();
        const wide = 50 + 70 * S(down * PI);
        for (const [grow, color] of [[3, goo.dark], [0, goo.mid]] as const) {
          c.fillStyle = color;
          c.beginPath();
          c.moveTo(x - wide - grow, e.base.y + 3);
          for (let i = 0; i <= 16; i++) c.lineTo(x - wide - grow + ((wide + grow) * i) / 8, e.base.y - grow - S((i / 16) * PI) * 13 * (0.75 + 0.25 * S(t * 16 + i * 1.7)));
          c.lineTo(x + wide + grow, e.base.y + 3);
          c.closePath();
          c.fill();
        }
      }
      continue;
    }
    // A swing passes behind the shoulder that throws it. Only a turning weapon comes round the front
    const inFront = m?.clip === "spin" || m?.clip === "drum", hoop = e.kind === "hanny" && m?.clip === "spin" && e.beat === "live" && !selfDrawn(e, "spin");
    if (!isWarden(e) && !inFront) blowTrail(c, e, a);
    if (hoop) fireHoop(c, e, a, false, ink);
    const [offX, offY] = offstage(e);
    const sinking = isWarden(e) && (e.act === "dying" || (e.act === "intro" && !!a.puppet.sunk));
    if (sinking) bog(c, e, t, "back", ink);
    c.save();
    if (sinking) {
      c.beginPath();
      c.rect(e.x - 260, e.base.y - 420, 520, 424);
      c.clip();
    }
    c.translate(e.x + offX, e.y + offY);
    c.scale(e.face, 1);
    if (a.puppet.sunk) c.translate(0, a.puppet.sunk);
    // Foot-anchored held-extreme coil compression & tension tremor during wind-ups (no tint)
    if (m && e.beat === "wind" && m.clip !== "roar" && m.clip !== "howl" && e.act !== "pullSlam" && e.act !== "blackHole") {
      const u = clamp01(e.clock / (e.span || 1));
      const hold = ease(clamp01((u - 0.1) / 0.22));
      const tense = u > 0.5 && !reduce ? Math.sin(Math.floor(t * 24) * 2.3) * 1.3 * (u - 0.5) * 2 : 0;
      const sx = 1 + (m.clip === "rise" ? -0.04 : 0.065) * hold;
      const sy = 1 + (m.clip === "rise" ? 0.06 : -0.075) * hold;
      const lean = (m.clip === "pounce" || m.clip === "charge" ? 0.04 : -0.05) * hold;
      c.translate(tense, 0);
      c.rotate(lean);
      c.scale(sx, sy);
    }
    if (e.kind === "teach") {
      c.save();
      drawDarkness(c, e, a.puppet.tip, reduce ? 0 : t, ink);
      c.restore();
    }
    putPuppet(c, a.puppet);
    c.restore();
    if (sinking) bog(c, e, t, "front", ink);
    if (e.act === "dying" && !isWarden(e) && e.span && e.clock / e.span > 0.72)
      deathSmoke(c, e.x, e.y, w * 1.6, bodies[e.kind].h * 0.75, (e.clock / e.span - 0.72) / 0.28, ink, mist, e.seed);
    if (e.frozen > 0) iceBlock(c, e, t, ink);
    if (isWarden(e)) {
      lances(c, e, t, "front");
      spitting(c, e, t);
    } else if (inFront) blowTrail(c, e, a);
    if (hoop) fireHoop(c, e, a, true, ink);
    tell(c, e, a, ink, reduce, dangerCues, flashScale);
    if (e.act === "notice") {
      const pop = S(clamp01(e.clock / (e.span * 0.6)) * PI * 0.5);
      c.save();
      c.translate(e.x, e.y - bodies[e.kind].h - 20 - pop * 9);
      c.scale(pop, pop);
      paint(c, path((p) => {
        poly(p, [[-3.4, -21], [3.8, -22], [2.4, -4], [-2.1, -4]]);
        smooth(p, [[-2.6, 2.2], [0, -0.4], [2.7, 2.1], [0.2, 4.9]]);
      }), "#ffcf5e", 2.2, "", ink);
      c.restore();
    }
    if (e.act === "stun" || e.act === "stagger") {
      const st = Math.floor(t * 12) / 12;
      for (let i = 0; i < 4; i++) {
        const k = st * 5 + (i * PI) / 2;
        celGlint(c, e.x + Math.cos(k) * w * 0.9, e.y - bodies[e.kind].h - 12 + S(k) * 6, S(k) > 0 ? 7 : 5, "#ffe38a", ink);
      }
    }
  }
  for (const l of g.shouts) speech(c, l.text, l.foe.x, l.foe.y - bodies[l.foe.kind].h - 42, l.life, ink);
}
