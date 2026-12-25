import { drawBeast } from "./sphinxArt";
import type { Pen } from "../cel";
import { pool } from "../prisonArt";
import { BIOME_THEME } from "./architecture";
import { drawGlint } from "./atmosphere";
import { bodies, moveOf, type Clip, type Foe, type Head } from "./foes";
import { bendCast, putPuppet, REST, Springs, type Bend, type Puppet, type Wash } from "./puppet";
import { rigs } from "./rigs";
import type { Run } from "./run";
import { roster, type Kind } from "./world";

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
    case "sweep": return raise(0.4, 0.2, 0.07);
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
      return { cel: Math.floor(t * 17) % 2 ? STRIKE : COIL, goal: { arm: S(t * 38) * 0.45, off: S(t * 38 + 2) * 0.4, lean: 0.15, sx: 1.04 + S(t * 38) * 0.06, sy: 0.98, hem: S(t * 30) * 19, wing: S(t * 26) * 0.35, ...gait(e.stride, 90, 16, 12) }, stiff: 1500 };
    case "roar": case "howl":
      return { cel: COIL, goal: { lean: 0.17, head: 0.12 + S(t * 47) * 0.03, jaw: 15 + S(t * 60) * 3, sx: 1.05 + S(t * 54) * 0.012, sy: 1.03, chest: -0.05, wing: 0.55 + S(t * 24) * 0.1, tail: S(t * 30) * 0.2, hem: S(t * 22) * 12 }, stiff: 900, loose: 0.6 };
    case "cast":
      return { cel: STRIKE, goal: { arm: S(t * 5) * 0.07, lean: 0.13, chest: 0.05 + S(t * 11) * 0.03, wing: 0.34 + S(t * 9) * 0.1, hem: S(t * 8) * 15, sy: 1 + S(t * 11) * 0.012 }, stiff: 420 };
    case "exhale":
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
  if (coat) return { cel: u < 0.22 ? STRIKE : STAND, goal: { lean: 0.1, chest: heave * 1.4, sy: 0.95 + heave * 0.4, sx: 1.03, head: 0.1, arm: 0.04, off: 0.06, hem: S(t * 3) * 9, wing: -0.2, jaw: 5 + heave * 60 }, stiff: 170, loose: 0.5 };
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
  if (e.kind === "venom") return e.phase > 1 || e.heads.length ? 7 : 6;
  if (e.kind === "demon") return e.phase > 2 ? 8 : 7;
  return roster[e.kind][0];
}

function actorFor(key: object, face: number, now: number): Actor {
  let a = cast.get(key);
  if (!a) {
    a = {
      springs: new Springs(), cel: 0, act: "", beat: "", hitAt: -9, last: now, fromX: 0, y: 0, turn: 0, face,
      puppet: { sheet: null!, sx: 0, sy: 0, size: 288, rig: rigs[0][0], bend: REST, wash: { flash: 0, tint: [0, 0, 0], amount: 0, rim: [1, 1, 1], burn: 0, shade: 1 }, height: 80, tip: [0, -40] },
      coiled: [0, -60],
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
    crowd.push(stageFoe(e, g, sheet, t, reduce));
  }
  for (const k of g.corpses) crowd.push(stageFoe({ ...k.foe, act: "corpse" } as Foe, g, sheet, t, reduce, clamp01((0.5 - k.life) / 0.5)));
  // Corpses are fresh copies each frame, so remember their puppets by body
  for (let i = 0; i < g.corpses.length; i++) dead.set(g.corpses[i], crowd[crowd.length - g.corpses.length + i]);
  hunt = { g, reduce };
  bendCast(crowd, c.getTransform().a);
}
const dead = new WeakMap<object, Puppet>();

let hunt: { g: Run; reduce: boolean } | undefined;
export function drawSphinx(c: Pen, x: number, y: number) {
  if (hunt) drawBeast(c, hunt.g, x, y, hunt.reduce);
}

/** A blade's path through the air: thin at the start, full at the edge, gone in a blink. */
function trail(c: Pen, x: number, y: number, r: number, from: number, to: number, u: number, core: string, edge: string) {
  // The whole crescent is there at once, then its tail runs after the weapon
  const head = from + (to - from) * ease(clamp01(0.55 + u * 3));
  const tail = from + (to - from) * clamp01((u - 0.16) / 0.84) ** 1.5;
  if (Math.abs(head - tail) < 0.02) return;
  c.save();
  c.translate(x, y);
  for (const [color, fat, fade] of [[edge, 0.44, 0.55], [core, 0.2, 0.95]] as const) {
    c.globalAlpha = fade * (1 - clamp01((u - 0.4) / 0.6));
    c.beginPath();
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = tail + ((head - tail) * i) / n;
      c.lineTo(Math.cos(a) * r, S(a) * r * 0.94);
    }
    for (let i = n; i >= 0; i--) {
      const a = tail + ((head - tail) * i) / n;
      // Hair-thin where it began, thickest just behind the edge
      const k = r * (1 - fat * S(((i / n) ** 1.7) * PI * 0.94));
      c.lineTo(Math.cos(a) * k, S(a) * k * 0.94);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  c.restore();
}

const VENOM = { dark: "#2a0c45", mid: "#7a2fc2", lit: "#c98bff", eye: "#ffe45c" };
const CRIMSON = { dark: "#3d040f", mid: "#c3142e", lit: "#ff7a7a", eye: "#fff3b0" };
type Goo = typeof VENOM;

/** A dragon of liquid: thick at the shoulder, dripping, with a jaw that means it. */
function neck(c: Pen, h: Head, goo: Goo, face: number, t: number) {
  if (h.age < 0) return;
  const grow = clamp01(h.age / 0.26);
  const strike = h.age - h.rear;
  const x = h.fromX + (h.x - h.fromX) * grow;
  const y = h.fromY + (h.y - h.fromY) * grow;
  const arch = strike < 0 ? 46 : 22;
  const mx = (h.fromX + x) / 2 - face * (strike < 0 ? 30 : 0);
  const my = Math.min(h.fromY, y) - arch + S(t * 6 + h.i * 2) * 6;
  const at = (k: number): [number, number] => [
    (1 - k) ** 2 * h.fromX + 2 * (1 - k) * k * mx + k * k * x,
    (1 - k) ** 2 * h.fromY + 2 * (1 - k) * k * my + k * k * y + S(k * 9 - t * 11 + h.i) * 4 * k,
  ];
  const body = (fat: number, color: string, lift: number) => {
    c.beginPath();
    const n = 16;
    const side: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const [px, py] = at(k);
      const [qx, qy] = at(Math.min(1, k + 0.03));
      const len = Math.hypot(qx - px, qy - py) || 1;
      const w = fat * (1.15 - 0.45 * k + 0.09 * S(k * 21 - t * 9));
      const nx = (-(qy - py) / len) * w;
      const ny = ((qx - px) / len) * w;
      c.lineTo(px + nx, py + ny + lift);
      side.push([px - nx, py - ny + lift]);
    }
    for (let i = n; i >= 0; i--) c.lineTo(side[i][0], side[i][1]);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  body(21, goo.dark, 0);
  body(17, goo.mid, 0);
  body(5, goo.lit, -7);
  c.fillStyle = goo.mid;
  for (let i = 1; i < 6; i++) {
    const [px, py] = at(i / 6);
    const fall = (t * 1.3 + i * 0.37 + h.i * 0.2) % 1;
    c.globalAlpha = 1 - fall;
    c.beginPath();
    c.ellipse(px, py + 14 + fall * 40, 3.4 * (1 - fall * 0.5), 6, 0, 0, PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  // Head
  const open = strike < 0 ? 0.2 + 0.55 * clamp01(h.age / h.rear) : strike < h.lunge ? 0.72 : 0.12;
  const aim = strike >= 0 && strike < h.lunge + h.hold ? Math.atan2(h.toY - h.fromY, Math.abs(h.toX - h.fromX)) * 0.8 : strike < 0 ? 0.12 : 0.05;
  c.save();
  c.translate(x, y);
  c.scale(face, 1);
  c.rotate(aim);
  const k = 1.18 * grow;
  c.scale(k, k);
  const jaw = (up: boolean) => {
    c.save();
    c.rotate(up ? -open * 0.55 : open * 0.62);
    c.beginPath();
    if (up) {
      c.moveTo(-26, 4);
      c.quadraticCurveTo(-32, -20, -12, -25);
      c.lineTo(-30, -44);
      c.quadraticCurveTo(-6, -36, 2, -25);
      c.quadraticCurveTo(26, -21, 42, -9);
      c.quadraticCurveTo(48, -3, 42, 2);
      c.lineTo(35, 10);
      c.lineTo(29, 2);
      c.lineTo(20, 11);
      c.lineTo(14, 2);
      c.lineTo(-6, 5);
    } else {
      c.moveTo(-24, 0);
      c.quadraticCurveTo(-18, 19, 4, 18);
      c.quadraticCurveTo(24, 17, 35, 5);
      c.lineTo(28, -5);
      c.lineTo(22, 3);
      c.lineTo(13, -5);
      c.lineTo(8, 3);
    }
    c.closePath();
    c.fillStyle = goo.mid;
    c.fill();
    c.strokeStyle = goo.dark;
    c.lineWidth = 3.4;
    c.lineJoin = "round";
    c.stroke();
    c.restore();
  };
  jaw(false);
  jaw(true);
  c.rotate(-open * 0.55);
  c.fillStyle = goo.lit;
  c.beginPath();
  c.ellipse(16, -15, 15, 3, 0.32, 0, PI * 2);
  c.fill();
  c.fillStyle = goo.eye;
  c.beginPath();
  c.moveTo(-3, -15);
  c.lineTo(12, -11);
  c.lineTo(1, -8);
  c.closePath();
  c.fill();
  c.restore();
}

/** Hell's Judgment. It stands behind him, copies him a heartbeat late, and reaches where he points. */
function devil(c: Pen, g: Run, e: Foe, t: number, reduce: boolean) {
  const m = moveOf(e);
  const slam = m?.clip === "command";
  const u = slam && e.span ? clamp01(e.clock / e.span) : 0;
  const floor = e.base.y;
  const x = e.x - e.face * 36;
  const sway = reduce ? 0 : S(t * 1.5) * 8;
  const top = floor - 372 + S(t * 2.1) * 5;
  const drip = (px: number, py: number, w: number, n: number) => {
    c.fillStyle = CRIMSON.mid;
    for (let i = 0; i < n; i++) {
      const f = (t * 0.7 + i * 0.29) % 1;
      c.globalAlpha = 0.85 * (1 - f);
      c.beginPath();
      c.ellipse(px + ((i * 37) % w) - w / 2, py + f * 70, 4 * (1 - f * 0.4), 9, 0, 0, PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  };
  c.save();
  pool(c, x, floor - 210, 300, 260, "#ff20384a");
  c.lineJoin = "round";
  // Shoulders and ribs, open at the middle so the man can be seen inside
  c.beginPath();
  c.moveTo(x - 122 + sway * 0.3, floor);
  c.quadraticCurveTo(x - 158 + sway, floor - 170, x - 104 + sway, floor - 258);
  c.quadraticCurveTo(x - 40 + sway, floor - 300, x + sway, floor - 268);
  c.quadraticCurveTo(x + 40 + sway, floor - 300, x + 104 + sway, floor - 258);
  c.quadraticCurveTo(x + 158 + sway, floor - 170, x + 122 + sway * 0.3, floor);
  c.quadraticCurveTo(x + 62, floor - 96, x, floor - 118);
  c.quadraticCurveTo(x - 62, floor - 96, x - 122 + sway * 0.3, floor);
  c.closePath();
  c.fillStyle = "#8d0c22d8";
  c.fill();
  c.strokeStyle = CRIMSON.dark;
  c.lineWidth = 6;
  c.stroke();
  c.strokeStyle = "#ff5a66b8";
  c.lineWidth = 7;
  c.lineCap = "round";
  for (let i = 0; i < 4; i++)
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + side * 14 + sway, floor - 236 + i * 28);
      c.quadraticCurveTo(x + side * 84 + sway, floor - 246 + i * 30, x + side * (104 - i * 7) + sway * 0.6, floor - 196 + i * 32);
      c.stroke();
    }
  drip(x, floor - 170, 220, 7);

  const arm = (side: number, hx: number, hy: number, open: number) => {
    const sx = x + side * 104 + sway;
    const sy = floor - 242;
    const ex = (sx + hx) / 2 + side * 56;
    const ey = Math.min(sy, hy) - 34;
    for (const [w, color] of [[50, CRIMSON.dark], [40, CRIMSON.mid], [11, CRIMSON.lit]] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(sx, sy - (w === 11 ? 9 : 0));
      c.quadraticCurveTo(ex, ey - (w === 11 ? 9 : 0), hx, hy - 22);
      c.stroke();
    }
    c.save();
    c.translate(hx, hy);
    for (const [grow, color] of [[6, CRIMSON.dark], [0, CRIMSON.mid]] as const) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(0, -24, 48 + grow, 25 + grow, 0, 0, PI * 2);
      c.fill();
      for (let i = -2; i <= 2; i++) {
        c.beginPath();
        c.moveTo(i * 19 - 11 - grow, -22);
        c.lineTo(i * (22 + open * 8), 7 + grow + (Math.abs(i) === 2 ? -7 : 0));
        c.lineTo(i * 19 + 11 + grow, -22);
        c.closePath();
        c.fill();
      }
    }
    c.fillStyle = CRIMSON.lit;
    c.beginPath();
    c.ellipse(-9, -36, 24, 6, -0.12, 0, PI * 2);
    c.fill();
    c.restore();
    drip(hx, hy - 6, 80, 4);
  };
  const reach = Math.sign(e.mark - e.x) || e.face;
  const off = x - reach * 176 + sway;
  arm(-reach, off, floor - 126 + S(t * 1.9) * 9, 0.2);
  if (slam) {
    const lift = floor - 300;
    const hy = e.beat === "wind" ? floor - 150 + (lift - floor + 150) * ease(clamp01(u * 1.5)) + (u > 0.6 && !reduce ? S(t * 70) * 2.5 : 0)
      : e.beat === "live" ? lift + (floor - lift) * clamp01(u * 5) ** 2 : floor - 130 * ease(clamp01((u - 0.4) / 0.6));
    const hx = e.beat === "wind" ? x + reach * 150 + (e.mark - x - reach * 150) * ease(clamp01(u * 1.6)) : e.mark;
    arm(reach, hx, hy, e.beat === "wind" ? 1 : 0.4);
  } else arm(reach, x + reach * 176 + sway, floor - 126 + S(t * 1.9 + 1) * 9, 0.2);

  // The head: horns, hollow eyes, a grin full of stone-eating venom
  c.translate(x + sway * 1.2 + e.face * 8, top + 60);
  c.scale(e.face, 1);
  c.rotate(slam && e.beat === "live" ? 0.16 : slam ? -0.1 * u : S(t * 1.3) * 0.03);
  const skull = (grow: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(-50 - grow, -20);
    c.quadraticCurveTo(-108 - grow, -42, -92, -104 - grow);
    c.quadraticCurveTo(-76 + grow, -62, -30, -56 - grow);
    c.quadraticCurveTo(0, -64 - grow, 32, -56 - grow);
    c.quadraticCurveTo(78 - grow, -62, 96, -104 - grow);
    c.quadraticCurveTo(110 + grow, -42, 54 + grow, -20);
    c.quadraticCurveTo(66 + grow, 16, 42 + grow, 44 + grow);
    c.quadraticCurveTo(4, 74 + grow, -34 - grow, 44 + grow);
    c.quadraticCurveTo(-62 - grow, 14, -50 - grow, -20);
    c.fill();
  };
  skull(6, CRIMSON.dark);
  skull(0, CRIMSON.mid);
  c.fillStyle = CRIMSON.lit;
  c.beginPath();
  c.ellipse(-6, -40, 34, 7, -0.05, 0, PI * 2);
  c.fill();
  c.fillStyle = "#22000a";
  for (const ex of [-22, 26]) {
    c.beginPath();
    c.moveTo(ex - 17, -22);
    c.lineTo(ex + 17, ex < 0 ? -10 : -24);
    c.quadraticCurveTo(ex + 12, 7, ex - 6, 4);
    c.closePath();
    c.fill();
  }
  const jaw = slam && e.beat !== "rest" ? 13 : 5 + S(t * 3) * 2;
  c.beginPath();
  c.moveTo(-34, 14);
  c.quadraticCurveTo(4, 24, 42, 12);
  c.quadraticCurveTo(32, 32 + jaw, 4, 37 + jaw);
  c.quadraticCurveTo(-24, 34 + jaw, -34, 14);
  c.fill();
  c.fillStyle = CRIMSON.lit;
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(-26 + i * 11, 17);
    c.lineTo(-21 + i * 11, 28);
    c.lineTo(-16 + i * 11, 17);
    c.fill();
  }
  pool(c, -22, -9, 11, 11, "#ffdf70");
  pool(c, 26, -10, 11, 11, "#ffdf70");
  c.restore();
}

/** Where Hell's Judgment will land, over the venom it left last time. Solid once it has made up its mind. */
export function drawJudgment(c: Pen) {
  for (const e of onStage) {
    if (e.act !== "judgment" || e.beat !== "wind") continue;
    const u = clamp01(e.clock / e.span);
    const set = u > 0.46;
    const floor = e.base.y;
    c.save();
    c.globalAlpha = set ? 1 : 0.45 + u * 0.4;
    c.beginPath();
    c.ellipse(e.mark, floor - 4, 82, 10, 0, 0, PI * 2);
    c.strokeStyle = "#1a0206";
    c.lineWidth = set ? 8 : 5;
    c.stroke();
    c.strokeStyle = set ? "#fff0e4" : "#ff8088";
    c.lineWidth = set ? 4 : 2;
    c.stroke();
    // A shaft of light, so it reads even with spikes standing in it
    const beam = c.createLinearGradient(0, floor - 150, 0, floor);
    beam.addColorStop(0, "#ff304000");
    beam.addColorStop(1, set ? "#ff304088" : "#ff304044");
    c.fillStyle = beam;
    c.fillRect(e.mark - 82, floor - 150, 164, 146);
    c.restore();
  }
}

/** Kessui turned until it burns: a hoop of flame with the shaft still visible inside it. */
export function hellWheel(c: Pen, x: number, y: number, r: number, angle: number, heat: number) {
  pool(c, x, y, r * 1.7, r * 1.7, "#ff6a1a88");
  c.save();
  c.translate(x, y);
  for (const [n, long, wild, color] of [[17, 1.3, 1, "#c92a12"], [15, 1.16, 1.7, "#ff7a1f"], [13, 1.02, 2.3, "#ffd25a"]] as const) {
    c.fillStyle = color;
    c.globalAlpha = 0.9 * heat;
    c.beginPath();
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * PI * 2 + angle * 0.55;
      const lick = i % 2 ? r * (long + 0.1 * S(i * 7.3 + angle * wild)) : r * (long - 0.24);
      // Flames trail the way it turns
      const lag = i % 2 ? -0.17 * Math.sign(angle || 1) : 0;
      c.lineTo(Math.cos(a + lag) * lick, S(a + lag) * lick);
    }
    c.closePath();
    c.arc(0, 0, r * (long - 0.36), 0, PI * 2, true);
    c.fill("evenodd");
  }
  for (let ghost = 3; ghost >= 0; ghost--) {
    c.save();
    c.rotate(angle - ghost * 0.24 * Math.sign(angle || 1));
    c.globalAlpha = ghost ? 0.16 * (4 - ghost) : 1;
    c.fillStyle = "#4a2a18";
    c.fillRect(-r * 0.8, -3, r * 1.6, 6);
    c.fillStyle = "#e0b060";
    c.fillRect(-r * 0.8, -2, r * 1.6, 2.4);
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(side * r * 0.62, -7 * side);
      c.quadraticCurveTo(side * r * 0.95, -9 * side, side * r * 1.06, 12 * side);
      c.quadraticCurveTo(side * r * 0.82, 4 * side, side * r * 0.62, 6 * side);
      c.closePath();
      c.fillStyle = "#fff6e2";
      c.fill();
    }
    c.restore();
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
    const r = Math.max(Math.hypot(bx, by - cy), x1 * 0.94);
    c.save();
    c.translate(e.x, e.y + cy);
    c.scale(e.face, 1);
    trail(c, 0, 0, r, from, to, Math.min(1, u * 1.35), core, edge);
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
    const fire = e.kind === "hanny";
    if (fire) {
      // Kessui's two blades, a full hoop on either side of him
      const heat = Math.min(1, e.clock * 3), y = e.y - 52;
      hellWheel(c, e.x - e.face * 60, y, 44, -e.clock * 25 * e.face, heat);
      hellWheel(c, e.x + e.face * 74, y, 44, e.clock * 25 * e.face, heat);
      return;
    }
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
  c.translate(e.x + shake, e.kind === "bat" ? e.y + 22 : e.y);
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
  if (e.kind === "bat" && m.clip === "shoot") {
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
    if (!p) continue;
    const h = bodies[k.foe.kind].h;
    c.save();
    c.translate(k.x, k.y - h * 0.4);
    c.rotate(k.angle);
    c.translate(0, h * 0.4);
    c.scale(k.foe.face, 1);
    putPuppet(c, p);
    c.restore();
  }
  for (const e of onStage) if (e.giant && e.act !== "dying") devil(c, g, e, t, reduce);
  for (const e of onStage) {
    const a = cast.get(e);
    if (!a) continue;
    const fly = e.kind === "bat";
    const w = bodies[e.kind].w;
    const lift = fly ? 0 : Math.max(0, e.base.y - e.y);
    if (!fly) pool(c, e.x, e.base.y - 1, w * (1.7 - Math.min(0.9, lift / 300)), 9, "#000008c4");
    const m = moveOf(e);
    // On the Venom Road there is only the dragon until he steps out of its mouth
    const road = m?.clip === "slide" && e.beat === "live";
    for (const h of e.heads) neck(c, h, h.red ? CRIMSON : VENOM, e.face, t);
    if (road) {
      const goo = e.kind === "demon" && e.phase > 2 ? CRIMSON : VENOM;
      neck(c, { i: 0, lane: "low", age: 9, rear: 0, lunge: 99, hold: 0, x: e.x + e.face * 40, y: e.y - 40, fromX: a.fromX, fromY: e.y - 16, toX: e.x + 100, toY: e.y - 40, bitten: false, red: false }, goo, e.face, t);
      continue;
    }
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
    putPuppet(c, a.puppet);
    c.restore();
    if (sinking) bog(c, e, t, "front");
    if (e.frozen > 0) iceBlock(c, e, t);
    blowTrail(c, e, a);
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
