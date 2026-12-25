import { drawBeast } from "./sphinxArt";
import type { Pen } from "../cel";
import { pool } from "../prisonArt";
import { BIOME_THEME } from "./architecture";
import { drawGlint } from "./atmosphere";
import { bodies, moveOf, type Clip, type Foe, type Head } from "./foes";
import { drawGiant, drawGiantFront } from "./giantArt";
import { jointOf, noteJoints, type Spot } from "./joints";
import { bendCast, putPuppet, REST, Springs, type Bend, type Puppet, type Wash } from "./puppet";
import { rigs } from "./rigs";
import type { Run } from "./run";
import { drawTide } from "./tideArt";
import { flies, isTide, roster, type Kind } from "./world";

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

function flying(e: Foe, t: number, pose: Pose): Pose {
  const flap = S(t * (e.awake ? 17 : 11) + e.seed);
  return { ...pose, goal: { wing: flap * 0.55, y: -flap * 7, rot: Math.max(-0.35, Math.min(0.35, (e.vx * e.face) / 620)), sy: 1 + flap * 0.035, ...pose.goal }, stiff: pose.stiff ?? 700 };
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
    const p = e.beat === "wind" ? coil(m.clip, u, t) : e.beat === "live" ? blow(m.clip, e, u, t) : slump(m.clip, u, t, e.kind === "venom" || e.kind === "demon");
    return e.kind === "bat" ? flying(e, t, p) : p;
  }
  switch (e.act) {
    case "notice":
      // A start, up on the toes, before it comes for you
      return { cel: e.kind === "bat" || isBeast(e.kind) ? COIL : STAND, goal: { y: -S(Math.min(1, u * 1.7) * PI) * 17, sy: u < 0.25 ? 0.88 : 1.07, sx: u < 0.25 ? 1.1 : 0.96, lean: -0.11, head: -0.13, jaw: 7, arm: -0.12, wing: 0.5, tail: -0.4 }, stiff: 620, loose: 0.4 };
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
      // The Warden never lies down. He sinks into his own venom, still on his knees.
      if (e.kind === "venom" || e.kind === "demon") {
        // One last reach for the gate, then the pool takes him. `drawFoes` hides what is under the floor.
        const sink = ease(clamp01((v - 0.1) / 0.62));
        const reach = S(clamp01((v - 0.2) / 0.6) * PI);
        return { cel: COIL, goal: { y: sink * roster[e.kind][2] * (e.kind === "venom" ? 1.5 : 1.3), sy: 0.97, lean: 0.1 + 0.08 * reach, rot: S(t * 3.4) * 0.03 * (1 - sink), head: 0.3 - 0.5 * reach, arm: 0.2 - 0.7 * reach, off: 0.14, wing: -0.5 * sink, hem: S(t * 5) * 14, chest: S(t * 6) * 0.05, jaw: 4 + 8 * reach }, stiff: 240, loose: 0.8 };
      }
      return fall(e, v, t);
    }
  }
  const p = walking(e, t);
  return e.kind === "bat" ? flying(e, t, { cel: STAND, goal: {}, stiff: 700 }) : p;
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

function stageFoe(e: Foe, g: Run, sheet: HTMLImageElement, t: number, reduce: boolean, burn = 0): Puppet {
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
  const pose = poseOf(e, t);
  play(a, pose, g.time, reduce);
  const row = rowOf(e);
  const rig = rigs[row][a.cel];
  const [, , size] = roster[e.kind];
  const wash: Wash = a.puppet.wash;
  wash.flash = (reduce ? 0.35 : 0.92) * Math.min(1, e.flash / 0.13);
  wash.rim = rimOf(g);
  // Small dark coats get lost in a dark hall, so the common keepers catch a little more light
  wash.shade = e.boss ? 0.96 : 1.12;
  wash.burn = burn || (e.act === "dying" && e.kind !== "venom" && e.kind !== "demon" ? clamp01((e.clock / e.span - 0.82) / 0.18) * 0.9 : 0);
  if (e.act === "dying") wash.flash = Math.max(wash.flash, (e.clock / e.span) * 0.5 * (reduce ? 0.5 : 0.5 + 0.5 * S(t * 40)));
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
export function stageFoes(c: Pen, g: Run, sheet: HTMLImageElement, view: readonly [number, number, number, number], t: number, reduce: boolean) {
  const [x1, y1, x2, y2] = view;
  const crowd: Puppet[] = [];
  onStage = [];
  if (!sheet.naturalWidth) return;
  for (const e of g.enemies) {
    if (e.x < x1 - 80 || e.x > x2 + 80 || e.y < y1 - 60 || e.y > y2 + 200 || (e.act === "dying" && e.beat === "rest")) continue;
    onStage.push(e);
    // The Undertow's own are drawn joint by joint, with no sheet to bend
    if (isTide(e.kind)) {
      actorFor(e, e.face, g.time);
      continue;
    }
    crowd.push(stageFoe(e, g, sheet, t, reduce));
  }
  const fallen = g.corpses.filter((k) => !isTide(k.foe.kind));
  for (const k of fallen) crowd.push(stageFoe({ ...k.foe, act: "corpse" } as Foe, g, sheet, t, reduce, clamp01((0.5 - k.life) / 0.5)));
  // Corpses are fresh copies each frame, so remember their puppets by body
  for (let i = 0; i < fallen.length; i++) dead.set(fallen[i], crowd[crowd.length - fallen.length + i]);
  hunt = { g, reduce };
  bendCast(crowd, c.getTransform().a);
}
const dead = new WeakMap<object, Puppet>();

let hunt: { g: Run; reduce: boolean } | undefined;
export function drawSphinx(c: Pen, x: number, y: number) {
  if (hunt) drawBeast(c, hunt.g, x, y, hunt.reduce);
}

/** A blade's path through the air: thin at the start, full at the edge, gone in a blink. */
function trail(c: Pen, x: number, y: number, r1: number, from: number, to: number, u: number, core: string, edge: string, r0 = r1) {
  const span = to - from || 1;
  // Weapons do not swing on a compass: the path runs from where it hung to where it is
  const far = (a: number) => r0 + (r1 - r0) * clamp01((a - from) / span);
  // The whole crescent is there at once, then its tail runs after the weapon
  const head = from + (to - from) * ease(clamp01(0.55 + u * 3));
  const tail = from + (to - from) * clamp01((u - 0.16) / 0.84) ** 1.5;
  if (Math.abs(head - tail) < 0.02) return;
  c.save();
  c.translate(x, y);
  for (const [color, fat, fade] of [[edge, 0.36, 0.5], [core, 0.13, 0.9]] as const) {
    c.globalAlpha = fade * (1 - clamp01((u - 0.4) / 0.6));
    c.beginPath();
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = tail + ((head - tail) * i) / n;
      c.lineTo(Math.cos(a) * far(a), S(a) * far(a));
    }
    for (let i = n; i >= 0; i--) {
      const a = tail + ((head - tail) * i) / n;
      // Hair-thin where it began, thickest just behind the edge
      const k = far(a) * (1 - fat * S(((i / n) ** 1.7) * PI * 0.94));
      c.lineTo(Math.cos(a) * k, S(a) * k);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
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
  const n = 20;
  const edge = (grow: number, from: number, to: number, shift = 0) => {
    const left: Spot[] = [], right: Spot[] = [];
    for (let i = 0; i <= n; i++) {
      const k = from + ((to - from) * i) / n;
      const [px, py] = at(k), [qx, qy] = at(Math.min(1, k + 0.02)), [ox, oy] = at(Math.max(0, k - 0.02));
      const len = Math.hypot(qx - ox, qy - oy) || 1, nx = -(qy - oy) / len, ny = (qx - ox) / len;
      const bulge = 1 + 0.1 * S(k * 17 - t * 10);
      const w = Math.max(0.4, (w0 + (w1 - w0) * k) * bulge * (pointed ? Math.min(1, (1 - k) * 3.4) : 1) + grow);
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
  edge(3, 0, 1);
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
  // A thin wet line that breaks up as it runs, never one hard stripe
  for (let i = 0; i < 4; i++) {
    const from = ((i / 4 + t * 0.09) % 1) * 0.9 + 0.02;
    edge(-w0 * 0.87, from, Math.min(0.97, from + 0.15), w0 * 0.56);
    c.fill();
  }
  c.restore();
  // It never stops dripping
  for (let i = 1; i < 5; i++) {
    const [px, py] = at(i / 5), fall = (t * 1.2 + i * 0.37) % 1;
    c.globalAlpha = 1 - fall * fall;
    c.fillStyle = goo.mid;
    c.beginPath();
    c.ellipse(px, py + w0 * 0.7 + fall * fall * 46, 3.6 * (1 - fall * 0.4), 5 + fall * 5, 0, 0, PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}
const curve = (a: Spot, m: Spot, b: Spot) => (k: number): Spot => [(1 - k) ** 2 * a[0] + 2 * (1 - k) * k * m[0] + k * k * b[0], (1 - k) ** 2 * a[1] + 2 * (1 - k) * k * m[1] + k * k * b[1]];

/** Where a rope leaves him: a welt of venom soaking through the coat, running down it in threads. */
function welt(c: Pen, goo: Goo, x: number, y: number, r: number, t: number, runs = true) {
  if (r < 1) return;
  c.lineCap = "round";
  for (const [grow, color] of [[2.2, goo.dark], [0, goo.mid]] as const) {
    c.fillStyle = c.strokeStyle = color;
    c.beginPath();
    c.ellipse(x, y, r * (1 + 0.05 * S(t * 7)) + grow, r * 0.66 * (1 - 0.05 * S(t * 7)) + grow, -0.2, 0, PI * 2);
    c.fill();
    if (runs)
      for (const [k, long, fat] of [[-0.55, 0.9, 0.2], [-0.05, 1.7, 0.26], [0.5, 1.15, 0.18]] as const) {
        c.lineWidth = r * fat + grow * 2;
        c.beginPath();
        c.moveTo(x + r * k, y);
        c.lineTo(x + r * k, y + r * long * (0.85 + 0.15 * S(t * 3 + k * 9)));
        c.stroke();
      }
  }
  c.fillStyle = goo.lit;
  c.beginPath();
  c.ellipse(x - r * 0.24, y - r * 0.28, r * 0.42, r * 0.11, -0.25, 0, PI * 2);
  c.fill();
}

/** A tongue of liquid thrown from the origin along +x. */
function lash(c: Pen, long: number, fat: number, bend: number) {
  c.moveTo(-3, -fat);
  c.quadraticCurveTo(long * 0.5, -fat * 1.2 + bend * 0.3, long, bend);
  c.quadraticCurveTo(long * 0.5, fat * 1.2 + bend * 0.3, -3, fat);
  c.closePath();
}

/** What gathers in his mouth before he lets it go, the spray as it leaves, and the thread it leaves behind. */
function spitting(c: Pen, e: Foe, t: number) {
  const m = moveOf(e);
  if (!m || (m.clip !== "exhale" && m.clip !== "swell")) return;
  const u = clamp01(e.clock / (e.span || 1)), [x, y] = spotOf(e, "jaw");
  const goo = e.act === "chloro" ? CHLORO : e.kind === "demon" && e.phase > 2 ? CRIMSON : VENOM;
  if (e.beat === "wind") {
    const r = 2 + 8 * ease(clamp01((u - 0.2) / 0.7)) * (1 + 0.08 * S(t * 34));
    if (u < 0.2) return;
    // Drawn in from the air around him, so you can see him fill up
    c.strokeStyle = goo.lit;
    c.lineWidth = 2;
    c.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const k = (t * 2.2 + i / 6) % 1, a = i * 1.05 + 0.4, d = 58 * (1 - k) + 10;
      c.globalAlpha = k * 0.75;
      c.beginPath();
      c.moveTo(x + e.face * 8 + Math.cos(a) * d, y + S(a) * d * 0.7);
      c.lineTo(x + e.face * 8 + Math.cos(a) * d * 0.72, y + S(a) * d * 0.5);
      c.stroke();
    }
    c.globalAlpha = 1;
    welt(c, goo, x + e.face * (3 + r * 0.4), y + 2, r, t, false);
    return;
  }
  const since = e.beat === "live" ? (e.act === "fugu" ? (u * 5) % 1 : u) : 1 + u;
  if (since < 1) {
    const k = 1 - since;
    const up = e.act === "fugu" ? -0.9 : 0.05;
    c.save();
    c.translate(x + e.face * 6, y);
    c.scale(e.face, 1);
    c.rotate(up);
    const far = 14 + 52 * S(clamp01(since * 1.5 + 0.12) * PI * 0.5) * k;
    for (const [grow, color] of [[2.2, goo.dark], [0, goo.mid]] as const) {
      c.fillStyle = color;
      c.beginPath();
      lash(c, far + grow, 6 * k + grow, 0);
      lash(c, far * 0.74 + grow, 3.6 * k + grow, -13 * (1 - k * 0.4));
      lash(c, far * 0.68 + grow, 3.4 * k + grow, 14 * (1 - k * 0.4));
      c.fill();
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.arc(far * (0.75 + ((i * 0.37) % 0.6)) + since * (18 + i * 7), ((i * 23) % 31 - 14) * (0.35 + since) + since * since * 26, Math.max(0.1, (3.6 - (i % 3)) * k + grow * 0.7), 0, PI * 2);
        c.fill();
      }
    }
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
  if (e.act !== "horns" && e.act !== "stab") return;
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

const VENOM = { dark: "#2a0c45", deep: "#5a2196", mid: "#8a41c9", lit: "#dba6ff", eye: "#ffe45c" };
const CRIMSON = { dark: "#3d040f", deep: "#8d0c22", mid: "#c3142e", lit: "#ff8d8a", eye: "#fff3b0" };
const CHLORO = { dark: "#0c2a4d", deep: "#2a69ad", mid: "#5aa9ee", lit: "#d3eeff", eye: "#ffffff" };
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
  const skin = (y0: number, y1: number) => {
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, goo.lit);
    g.addColorStop(0.3, goo.mid);
    g.addColorStop(1, goo.deep);
    return g;
  };
  const inked = (fill: string | CanvasGradient, wide = 2.4) => {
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
  inked(skin(-4, 17));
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
  inked(skin(-28, 3));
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

/** The warning, the crack and the splash, over everything the giant's hand comes down on. */
export function drawJudgment(c: Pen, g: Run, t: number, reduce: boolean) {
  for (const e of onStage) if (e.kind === "demon") drawGiantFront(c, g, e, t, reduce);
}

/** The ring of fire his turning blades draw round him. One half passes behind his back and one in front of his belly. */
function fireHoop(c: Pen, e: Foe, a: Actor, front: boolean) {
  const heat = Math.min(1, e.clock * 5) * Math.min(1, (e.span - e.clock) * 6), turn = e.clock * 17;
  const y = e.y - a.puppet.height * 0.33, rx = 108 * (0.6 + 0.4 * heat), ry = 30;
  c.save();
  c.beginPath();
  c.rect(e.x - 220, front ? y : y - 220, 440, 220);
  c.clip();
  if (!front) pool(c, e.x, y, 170, 90, "#ff6a1a66");
  c.translate(e.x, y);
  c.scale(e.face, 1);
  c.globalAlpha = 0.95 * heat;
  // Two blades, each dragging half a ring of flame that thins out behind it
  for (const half of [0, PI])
    for (const [long, wide, color] of [[2.9, 25, "#c92a12"], [2.4, 17, "#ff7a1f"], [1.9, 10, "#ffd25a"], [1.1, 4.5, "#fff6d8"]] as const) {
      const out: Spot[] = [], inn: Spot[] = [], n = 22;
      for (let i = 0; i <= n; i++) {
        const k = i / n, q = turn + half - long * (1 - k), body = k ** 0.8;
        const lick = i % 2 ? 1.5 + 0.35 * S(i * 5.1 + e.clock * 31) : 0.7;
        const w = wide * body * lick * (0.75 + 0.35 * S(q));
        out.push([Math.cos(q) * rx, S(q) * ry - w * 1.15]);
        inn.push([Math.cos(q) * rx, S(q) * ry + wide * body * 0.42]);
      }
      c.fillStyle = color;
      c.beginPath();
      for (const [x, v] of out) c.lineTo(x, v);
      for (let i = n; i >= 0; i--) c.lineTo(inn[i][0], inn[i][1]);
      c.closePath();
      c.fill();
    }
  // The steel itself leads the flame
  for (const half of [0, PI]) {
    const q = turn + half, x = Math.cos(q) * rx, v = S(q) * ry;
    c.fillStyle = "#fff6e2";
    c.strokeStyle = "#4a2a18";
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
  if (!m || e.beat !== "live" || !m.boxes) return;
  if (m.clip === "drum") {
    // The club never stops turning. It burns bright on the half of the turn that hurts.
    const turn = clamp01(e.clock / (e.span || 1)) * PI * 6;
    const hot = S(turn) > -0.2;
    c.save();
    c.translate(e.x + e.face * 34, e.y - 62);
    c.scale(e.face, 1);
    c.globalAlpha = hot ? 1 : 0.45;
    trail(c, 0, 0, 74, turn - PI / 2 - 2.6, turn - PI / 2, 0.12, "#ffffff", hot ? "#ffb9a0" : "#a89aa8");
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
  const core = venom ? "#e6c4ff" : e.kind === "hanny" && e.phase > 1 ? "#fff0b8" : "#ffffff";
  const edge = venom ? "#8a3ad6" : e.kind === "hanny" && e.phase > 1 ? "#ff7a28" : "#ffb9a0";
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
    c.translate(e.x + e.face * x1, e.y + (y0 + y1) / 2);
    c.scale(e.face, 1);
    c.globalAlpha = 1 - u;
    for (const [dy, len, w] of [[0, x1 * 0.9, Math.min(8, x1 / 14)], [-11, x1 * 0.6, 3], [12, x1 * 0.66, 3]]) {
      c.fillStyle = dy ? edge : core;
      c.beginPath();
      c.moveTo(6, dy);
      c.lineTo(-len * 0.4, dy - w);
      c.lineTo(-len, dy);
      c.lineTo(-len * 0.4, dy + w);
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
function bog(c: Pen, e: Foe, t: number, side: "back" | "front") {
  const u = clamp01(e.clock / e.span);
  const grow = ease(clamp01(u / 0.4)) * (1 - 0.55 * ease(clamp01((u - 0.86) / 0.14)));
  const wide = 40 + 116 * grow;
  const { dark, mid, lit } = e.kind === "demon" && e.phase > 2 ? { dark: "#4a0612", mid: "#c01530", lit: "#ff6a78" } : { dark: "#2c0b4a", mid: "#7a2fc0", lit: "#cf8bff" };
  const y = e.base.y;
  c.save();
  if (side === "back") {
    c.fillStyle = dark;
    c.beginPath();
    c.ellipse(e.x, y - 1, wide, 5 + 13 * grow, 0, PI, 0);
    c.fill();
  } else {
    c.beginPath();
    c.moveTo(e.x - wide, y + 5);
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      c.lineTo(e.x - wide + wide * 2 * k, y - S(k * PI) * (3 + 11 * grow) * (0.7 + 0.3 * S(t * 7 + i * 1.9)));
    }
    c.lineTo(e.x + wide, y + 5);
    c.closePath();
    c.fillStyle = mid;
    c.fill();
    c.strokeStyle = lit;
    c.lineWidth = 2;
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const life = (t * 1.3 + i * 0.37) % 1;
      c.globalAlpha = grow * (1 - life);
      c.fillStyle = lit;
      c.beginPath();
      c.arc(e.x + S(i * 2.4) * wide * 0.7, y - 6 - life * 34, 3 + (i % 3) * 1.6, 0, PI * 2);
      c.fill();
    }
  }
  c.restore();
}

/** Held fast. The block cracks in its last moments. */
function iceBlock(c: Pen, e: Foe, t: number) {
  const { w: half, h } = bodies[e.kind];
  const w = half * 1.5 + 8;
  const shake = e.frozen < 0.4 ? S(t * 80) * 2 : 0;
  c.save();
  c.translate(e.x + shake, flies(e.kind) ? e.y + 22 : e.y);
  c.beginPath();
  for (const [x, y] of [[-w, 0], [-w * 1.1, -h * 0.5], [-w * 0.7, -h * 0.95], [-w * 0.1, -h * 1.16], [w * 0.55, -h * 1.02], [w * 1.06, -h * 0.62], [w * 0.98, 0]]) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = "#a9ecff6e";
  c.fill();
  c.strokeStyle = "#e6fbffd8";
  c.lineWidth = 2.5;
  c.lineJoin = "round";
  c.stroke();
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
  c.strokeStyle = "#ffffff96";
  c.lineWidth = 1.6;
  c.stroke();
  c.restore();
}

/** A star at the tip as the aim locks. Gold can be parried. Red means get out of the way. */
function tell(c: Pen, e: Foe, a: Actor) {
  const m = moveOf(e);
  if (!m || e.beat !== "wind" || m.clip === "roar" || m.clip === "howl") return;
  const u = e.clock / e.span;
  const lock = Math.min(0.72, m.track || 0.4);
  const since = (u - lock) * e.span;
  if (flies(e.kind) && m.clip === "shoot") {
    c.save();
    c.globalAlpha = 0.25 + 0.6 * u;
    c.strokeStyle = u > lock ? "#ffd9d2" : "#ff4d5c";
    c.lineWidth = u > lock ? 2.4 : 1.2;
    c.setLineDash(u > lock ? [] : [7, 8]);
    c.beginPath();
    c.moveTo(e.x + Math.cos(e.mark) * 18, e.y - 14 + S(e.mark) * 18);
    c.lineTo(e.x + Math.cos(e.mark) * 420, e.y - 14 + S(e.mark) * 420);
    c.stroke();
    c.restore();
  }
  if (since < 0 || since > 0.2) return;
  const tip = a.puppet.tip;
  const size = (e.boss ? 24 : 15) * S((since / 0.2) * PI);
  drawGlint(c, e.x + e.face * tip[0], e.y + tip[1], size, m.parry ? "#ffd977" : "#ff4d4d");
}

function speech(c: Pen, text: string, x: number, y: number, life: number) {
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
  c.strokeStyle = "#0a0610";
  c.strokeText(text, 0, 0);
  c.fillStyle = "#fff4dc";
  c.fillText(text, 0, 0);
  c.restore();
}

export function drawFoes(c: Pen, g: Run, _sheet: HTMLImageElement, t: number, reduce: boolean) {
  for (const k of g.corpses) {
    const p = dead.get(k);
    if (!p && !isTide(k.foe.kind)) continue;
    const h = bodies[k.foe.kind].h;
    c.save();
    c.translate(k.x, k.y - h * 0.4);
    c.rotate(k.angle);
    c.translate(0, h * 0.4);
    c.scale(k.foe.face, 1);
    if (p) putPuppet(c, p);
    else {
      c.globalAlpha = clamp01(k.life / 0.4);
      drawTide(c, { ...k.foe, act: "corpse", vx: 0 }, g, k, reduce);
    }
    c.restore();
  }
  for (const e of onStage) {
    const a = cast.get(e);
    if (e.kind === "demon") drawGiant(c, g, e, spotOf(e, "back"), t, reduce);
    if (a && !isTide(e.kind) && a.puppet.at) {
      const [ox, oy] = offstage(e);
      noteJoints(e, e.x + ox, e.y + oy + (flies(e.kind) ? 12 : 0), e.face, a.puppet.at);
    }
  }
  for (const e of onStage) {
    const a = cast.get(e);
    if (!a) continue;
    const fly = flies(e.kind);
    const w = bodies[e.kind].w;
    const lift = fly ? 0 : Math.max(0, e.base.y - e.y);
    if (!fly) pool(c, e.x, e.base.y - 1, w * (1.7 - Math.min(0.9, lift / 300)), 9, "#000008c4");
    const m = moveOf(e);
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
    const inFront = m?.clip === "spin" || m?.clip === "drum", hoop = e.kind === "hanny" && m?.clip === "spin" && e.beat === "live";
    if (!isTide(e.kind) && !isWarden(e) && !inFront) blowTrail(c, e, a);
    if (hoop) fireHoop(c, e, a, false);
    const [offX, offY] = offstage(e);
    const sinking = e.act === "dying" && (e.kind === "venom" || e.kind === "demon");
    if (sinking) bog(c, e, t, "back");
    c.save();
    if (sinking) {
      c.beginPath();
      c.rect(e.x - 260, e.base.y - 420, 520, 424);
      c.clip();
    }
    c.translate(e.x + offX, e.y + offY + (fly ? 12 : 0));
    c.scale(e.face, 1);
    if (isTide(e.kind)) a.puppet.tip = drawTide(c, e, g, e, reduce);
    else putPuppet(c, a.puppet);
    c.restore();
    if (sinking) bog(c, e, t, "front");
    if (e.frozen > 0) iceBlock(c, e, t);
    if (isWarden(e)) {
      lances(c, e, t, "front");
      spitting(c, e, t);
    } else if (!isTide(e.kind) && inFront) blowTrail(c, e, a);
    if (hoop) fireHoop(c, e, a, true);
    tell(c, e, a);
    if (e.act === "notice") {
      const pop = S(clamp01(e.clock / (e.span * 0.6)) * PI * 0.5);
      c.save();
      c.translate(e.x, e.y - bodies[e.kind].h - 20 - pop * 9);
      c.scale(pop, pop);
      c.fillStyle = "#0a0610";
      c.fillRect(-5, -23, 10, 30);
      c.fillStyle = "#ffcf5e";
      c.fillRect(-2.6, -20, 5.2, 16);
      c.fillRect(-2.6, 0, 5.2, 5);
      c.restore();
    }
    if (e.act === "stun" || e.act === "stagger")
      for (let i = 0; i < 4; i++) {
        const k = t * 5 + (i * PI) / 2;
        drawGlint(c, e.x + Math.cos(k) * w * 0.9, e.y - bodies[e.kind].h - 12 + S(k) * 6, S(k) > 0 ? 6 : 4, "#ffe38a");
      }
  }
  for (const l of g.shouts) speech(c, l.text, l.foe.x, l.foe.y - bodies[l.foe.kind].h - 42, l.life);
}
