import * as THREE from "three";
import type { Foe, Hull, Pickup, Pool, SeaEvent, Shot, ShotKind, Telegraph } from "../sim/types";
import type { Quality } from "./toon";
import { Cards, MODE, SHAPE, resetCard } from "./fx-cards";
import { Decals } from "./fx-decals";
import { Dome, FRUIT_PAINT, Punch, Things } from "./fx-things";
import { Wakes } from "./fx-wakes";
import { ORDER } from "./ships";

export type FxFrame = {
  shots: readonly Shot[];
  telegraphs: readonly Telegraph[];
  pools: readonly Pool[];
  pickups: readonly Pickup[];
  /** The hero first, then everybody else that leaves a wake. */
  hulls: readonly Hull[];
  time: number;
  dt: number;
  alpha: number;
  height: (x: number, z: number) => number;
};

const TAU = Math.PI * 2;
const { sin, cos, PI } = Math;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const foam = 0xffffff, foamShade = 0xa9e2f0, inkColor = 0x1b1430;
const smoke = 0xfff4e2, smokeShade = 0xcdb9c4, soot = 0x5d4a63, sootShade = 0x33273f;

type Look = { shape: number; a: number; b: number; trail: number; size: number };
/** Shots share nothing but the outline: value, hue and rim all differ between kinds. */
const SHOTS: Record<ShotKind, Look> = {
  player: { shape: SHAPE.ball, a: 0x8a86a6, b: 0x3a3450, trail: 0xff9a3c, size: 1.15 },
  chaser: { shape: SHAPE.ball, a: 0x8a86a6, b: 0x3a3450, trail: 0xffb765, size: 1.05 },
  reflected: { shape: SHAPE.rimBall, a: 0x3fdcff, b: 0xd6fbff, trail: 0x35d3ff, size: 1.35 },
  gold: { shape: SHAPE.rimBall, a: 0xffb300, b: 0xffe45c, trail: 0xffb300, size: 1.4 },
  red: { shape: SHAPE.ball, a: 0xff5a5f, b: 0xe0102f, trail: 0xc40d2c, size: 1.3 },
  ember: { shape: SHAPE.ball, a: 0xffd23f, b: 0xff5a14, trail: 0xff5a14, size: 1.2 },
};

export function createFx(scene: THREE.Object3D, quality: Quality) {
  const rich = quality === "high" ? 1 : quality === "medium" ? 0.75 : 0.5;
  const root = new THREE.Group();
  root.name = "fx";
  scene.add(root);
  const low = new Cards(256, ORDER.decals, 2.6);
  const high = new Cards(quality === "low" ? 700 : 1400, ORDER.ships, 0.6);
  const lowLive = new Cards(420, ORDER.decals, 2.4);
  const live = new Cards(900, ORDER.ships, 1.2);
  const decals = new Decals(220, ORDER.decals);
  // On a layer of its own, so no pile of gold can crowd a warning out
  const warnings = new Decals(96, ORDER.decals);
  const wakes = new Wakes(ORDER.decals);
  const things = new Things(200, ORDER.ships);
  const punch = new Punch(ORDER.ships);
  const dome = new Dome(ORDER.ships + 1);
  // Within one draw order three.js sorts by distance, and all of these sit at the origin: order them by hand.
  wakes.mesh.renderOrder = ORDER.decals;
  decals.mesh.renderOrder = ORDER.decals + 0.2;
  warnings.mesh.renderOrder = ORDER.decals + 0.25;
  lowLive.mesh.renderOrder = ORDER.decals + 0.3;
  low.mesh.renderOrder = ORDER.decals + 0.4;
  root.add(wakes.mesh, decals.mesh, warnings.mesh, lowLive.mesh, low.mesh, things.group, punch.group, high.mesh, live.mesh, dome.mesh);
  const light = new THREE.Color();
  const n = (count: number) => Math.max(1, Math.round(count * rich));

  /* Phrases that several events share */

  const ring = (t: number, x: number, z: number, r: number, life: number, a = 0xffffff, b = foamShade, delay = 0) =>
    low.add(t, { x, y: 0.3, z, w: r, h: r, grow: 1, life, delay, shape: SHAPE.ring, mode: MODE.flat, a, b, ink: 1, turn: rnd(0, TAU) });
  const foamRing = (t: number, x: number, z: number, r: number, life: number, delay = 0) =>
    low.add(t, { x, y: 0.25, z, w: r * 0.55, h: r * 0.55, grow: 1.85, life, delay, shape: SHAPE.foam, mode: MODE.flat, a: foam, b: foamShade, ink: 0, turn: rnd(0, TAU) });
  const columns = (t: number, x: number, z: number, size: number, count: number, spread: number, delay = 0) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + rnd(-0.3, 0.3), r = spread * rnd(0.55, 1);
      high.add(t, {
        x: x + cos(a) * r, y: -0.2, z: z + sin(a) * r, w: size * rnd(0.32, 0.5), h: size * rnd(0.75, 1.25), life: rnd(0.42, 0.62), delay: delay + rnd(0, 0.05),
        shape: SHAPE.column, mode: MODE.stand, turn: -cos(a) * 0.42, a: foam, b: foamShade,
      });
    }
  };
  const drops = (t: number, x: number, z: number, speed: number, count: number, y = 0.5) => {
    for (let i = 0; i < count; i++) {
      const a = rnd(0, TAU), v = speed * rnd(0.35, 1);
      high.add(t, { x, y, z, vx: cos(a) * v, vy: speed * rnd(0.7, 1.3), vz: sin(a) * v, w: rnd(0.28, 0.5), h: rnd(0.16, 0.26), life: rnd(0.45, 0.7), gravity: 34, shape: SHAPE.drop, mode: MODE.flight, a: foam, b: foamShade, ink: 1.2 });
    }
  };
  const puffs = (t: number, x: number, y: number, z: number, size: number, count: number, speed: number, dark = false, o: { life?: number; rise?: number; delay?: number } = {}) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + rnd(-0.5, 0.5), v = speed * rnd(0.5, 1.1), s = size * rnd(0.65, 1.1);
      high.add(t, {
        x: x + cos(a) * size * 0.4, y: y + rnd(0, size * 0.5), z: z + sin(a) * size * 0.3, vx: cos(a) * v, vy: (o.rise ?? 2.2) * rnd(0.6, 1.4), vz: sin(a) * v * 0.8,
        w: s, h: s, grow: 1.55, life: (o.life ?? 0.75) * rnd(0.8, 1.2), delay: (o.delay ?? 0) + rnd(0, 0.05), drag: 3.2, spin: rnd(-0.9, 0.9), turn: rnd(0, TAU),
        shape: SHAPE.puff, a: dark ? soot : smoke, b: dark ? sootShade : smokeShade,
      });
    }
  };
  const star = (t: number, x: number, y: number, z: number, size: number, a: number, b: number, life = 0.13, delay = 0) =>
    high.add(t, { x, y, z, w: size, h: size, grow: 1.12, life, delay, turn: rnd(0, TAU), shape: SHAPE.star, a, b, ink: 2 });
  const planks = (t: number, x: number, y: number, z: number, speed: number, count: number, size: number, a = 0xe09a52, b = 0x8a4a22) => {
    for (let i = 0; i < count; i++) {
      const d = rnd(0, TAU), v = speed * rnd(0.4, 1);
      high.add(t, { x, y, z, vx: cos(d) * v, vy: speed * rnd(0.6, 1.25), vz: sin(d) * v, w: size * rnd(0.5, 1.2), h: size * rnd(0.22, 0.36), life: rnd(0.6, 0.95), gravity: 30, drag: 0.6, spin: rnd(-15, 15), turn: rnd(0, TAU), shape: SHAPE.plank, a, b, ink: 1.4 });
    }
  };
  const streaks = (t: number, x: number, y: number, z: number, count: number, speed: number, a: number, b: number, from = 0, to = TAU, life = 0.24, size = 1) => {
    for (let i = 0; i < count; i++) {
      const d = from + ((i + rnd(0.2, 0.8)) / count) * (to - from), v = speed * rnd(0.6, 1.1);
      high.add(t, { x: x + cos(d) * size, y, z: z + sin(d) * size, vx: cos(d) * v, vy: rnd(0, speed * 0.12), vz: sin(d) * v, w: size * rnd(1, 1.9), h: size * rnd(0.12, 0.22), life: life * rnd(0.8, 1.25), drag: 5, shape: SHAPE.streak, mode: MODE.flight, a, b, ink: 1.2 });
    }
  };
  const coins = (t: number, x: number, z: number, count: number, speed: number) => {
    for (let i = 0; i < count; i++) {
      const d = rnd(0, TAU), v = speed * rnd(0.3, 0.9);
      high.add(t, { x, y: 1.4, z, vx: cos(d) * v, vy: speed * rnd(0.9, 1.4), vz: sin(d) * v, w: 0.5, h: 0.5, life: rnd(0.6, 0.9), gravity: 32, shape: SHAPE.coin, a: 0xffb31a, b: 0xffe26a, ink: 1.5 });
    }
  };
  const glints = (t: number, x: number, y: number, z: number, count: number, spread: number, size: number, a = 0xffffff, b = 0xffe45c, life = 0.4) => {
    for (let i = 0; i < count; i++) {
      const d = rnd(0, TAU), r = spread * rnd(0.3, 1);
      high.add(t, { x: x + cos(d) * r, y: y + rnd(0, spread * 0.6), z: z + sin(d) * r * 0.8, vy: 2.5, w: size * rnd(0.6, 1.1), h: size * rnd(0.6, 1.1), life: life * rnd(0.7, 1.2), delay: i * 0.035, shape: SHAPE.glint, a, b, ink: 1.4 });
    }
  };
  const boltTo = (t: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, wide: number, life: number, a: number, b: number, delay = 0) =>
    high.add(t, { x, y, z, vx: dx, vy: dy, vz: dz, w: 1, h: wide, life, delay, shape: SHAPE.bolt, mode: MODE.axis, a, b, ink: wide > 1.5 ? 2 : 1.2 });
  /** Manga focus lines. */
  const focus = (t: number, x: number, y: number, z: number, r: number, a: number, b: number, life = 0.26) =>
    high.add(t, { x, y, z, w: r, h: r, life, shape: SHAPE.rays, a, b, ink: 0, turn: rnd(0, TAU) });

  /** White flash, orange lobes, then soot: each beat covers the one before it. */
  function explode(t: number, x: number, z: number, size: number, wreck: boolean) {
    star(t, x, 1.6, z, 3.2 * size, 0xffb02e, 0xffffff, 0.12);
    ring(t, x, z, 5.2 * size, 0.42, 0xffffff, 0xffc36b);
    foamRing(t, x, z, 4.6 * size, 0.95, 0.05);
    for (let i = 0; i < n(7); i++) {
      const a = (i / n(7)) * TAU + rnd(-0.3, 0.3), r = size * rnd(0.6, 1.3), s = size * rnd(0.95, 1.5);
      high.add(t, { x: x + cos(a) * r, y: 1 + rnd(0, 1.3) * size, z: z + sin(a) * r * 0.8, vx: cos(a) * 4 * size, vy: 3 * size, vz: sin(a) * 3 * size, w: s, h: s, grow: 1.45, life: rnd(0.3, 0.42), delay: 0.05 + rnd(0, 0.05), drag: 4, spin: rnd(-1, 1), shape: SHAPE.puff, a: i % 2 ? 0xffd23f : 0xff9a1f, b: i % 2 ? 0xff7a14 : 0xe8400f });
    }
    puffs(t, x, 1.4 * size, z, 1.35 * size, n(7), 4.5 * size, true, { life: 1.05, rise: 4.2 * size, delay: 0.17 });
    columns(t, x, z, 2.7 * size, n(7), 2.6 * size, 0.04);
    planks(t, x, 1.4, z, 11 * Math.sqrt(size), n(wreck ? 12 : 5), 0.95 * size);
    drops(t, x, z, 11 * Math.sqrt(size), n(8));
  }

  function fruit(e: SeaEvent & { type: "fruit" }, t: number) {
    const { x, y: z, a, r } = e, c = cos(a), s = sin(a), dye = FRUIT_PAINT[e.fruit];
    ring(t, x, z, 5, 0.3, 0xffffff, dye);
    if (e.fruit === "rubber") {
      punch.throw(x, z, a, r, t);
      puffs(t, x + c * 2.5, 1.8, z + s * 2.5, 0.9, n(5), 6, false, { life: 0.45 });
      streaks(t, x + c * 3, 2.2, z + s * 3, n(8), 46, 0xffffff, 0xffc7dd, a - 0.35, a + 0.35, 0.22, 1.7);
      const ex = x + c * r, ez = z + s * r;
      star(t, ex, 2.4, ez, 4.4, 0xffd23f, 0xffffff, 0.16, 0.1);
      high.add(t, { x: ex, y: 2.4, z: ez, w: 8, h: 8, life: 0.28, delay: 0.1, shape: SHAPE.rays, a: inkColor, b: 0xffffff, ink: 0 });
      low.add(t, { x: ex, y: 0.3, z: ez, w: 6.5, h: 6.5, life: 0.4, delay: 0.1, shape: SHAPE.ring, mode: MODE.flat, a: 0xffffff, b: 0xffc7dd, ink: 1 });
      columns(t, ex, ez, 2.4, n(7), 3.2, 0.12);
    } else if (e.fruit === "flame") {
      // A column that rolls down the lane: tongues at the front, embers, then soot behind it.
      const steps = n(38);
      for (let i = 0; i < steps; i++) {
        const k = i / steps, d = 2.5 + k * (r - 2.5) + rnd(-1, 1), delay = k * 0.22, side = rnd(-1, 1) * (1 + k * 2.8), h = 1.9 + k * 1.5;
        high.add(t, { x: x + c * d - s * side, y: -0.1, z: z + s * d + c * side, vx: c * 9, vz: s * 9, drag: 4, w: h * 0.72, h: h * rnd(0.85, 1.3), grow: 1.25, life: rnd(0.42, 0.68), delay, turn: -c * 0.5, shape: SHAPE.flame, mode: MODE.stand, a: 0xe02f0c, b: 0xff9a1a, ink: 1.8 });
        if (i % 2) {
          const q = 1.2 + k * 1.2;
          high.add(t, { x: x + c * d + s * side, y: 1.2, z: z + s * d - c * side, vx: c * 9, vy: 3, vz: s * 9, drag: 3, w: q, h: q, grow: 1.5, life: 0.36, delay, spin: 2, shape: SHAPE.puff, a: 0xffc22e, b: 0xf2560f });
        }
        if (i % 3 === 0) {
          const q = rnd(0.9, 1.6);
          high.add(t, { x: x + c * d + s * side, y: 2.4 + rnd(0, 1), z: z + s * d - c * side, vx: c * 4, vy: rnd(4, 7), vz: s * 4, drag: 3, w: q, h: q, grow: 1.6, life: rnd(0.55, 0.85), delay: delay + rnd(0.16, 0.3), spin: 1, turn: rnd(0, TAU), shape: SHAPE.puff, a: soot, b: sootShade });
        }
      }
      streaks(t, x + c * 3, 1.8, z + s * 3, n(7), 60, 0xffc22e, 0xfff6c2, a - 0.22, a + 0.22, 0.3, 1.6);
    } else if (e.fruit === "frost") {
      for (let i = 0; i < 3; i++) ring(t, x, z, r * (0.44 + i * 0.28), 0.34, 0xffffff, 0x8fe4ff, i * 0.055);
      const arms = Math.max(8, n(11));
      for (let i = 0; i < arms; i++) for (let j = 0; j < 3; j++) {
        const d = r * (0.32 + j * 0.29), b = (i / arms) * TAU + j * 0.28 + rnd(-0.09, 0.09), h = 1.75 + j * 0.7;
        high.add(t, { x: x + cos(b) * d, y: -0.15, z: z + sin(b) * d, w: h * 0.62, h: h * rnd(0.85, 1.35), life: rnd(0.75, 1.05), delay: 0.02 + (d / r) * 0.22, turn: -cos(b) * 0.5, shape: SHAPE.spike, mode: MODE.stand, a: 0xe4fbff, b: 0x5cc4ee, ink: 1.6 });
      }
      streaks(t, x, 1.2, z, n(14), 40, 0xffffff, 0xc9f5ff, 0, TAU, 0.3, 1.5);
      glints(t, x, 2, z, n(8), r * 0.7, 1, 0xffffff, 0xbdf3ff, 0.6);
    } else if (e.fruit === "thunder") {
      // Sky to mast first; the chain events carry it on from ship to ship.
      boltTo(t, x + 3, 32, z - 8, -3, -29, 8, 3.4, 0.24, 0xffd62e, 0xffffff);
      star(t, x, 3, z, 4.6, 0xffd62e, 0xffffff, 0.16);
      for (let i = 0; i < n(9); i++) {
        const b = (i / n(9)) * TAU + rnd(-0.2, 0.2), d = rnd(6, 11);
        boltTo(t, x, 2.2, z, cos(b) * d, -1.6, sin(b) * d, 1.0, rnd(0.16, 0.3), 0xffd62e, 0xffffff, rnd(0, 0.07));
      }
      ring(t, x, z, 11, 0.36, 0xffffff, 0xffe45c);
      focus(t, x, 3, z, 13, 0xffd62e, 0xffffff);
    } else {
      dome.burst(x, z, r, t);
      ring(t, x, z, r, 0.5, 0xffffff, 0xcdb4ff);
      ring(t, x, z, r * 0.7, 0.42, 0xffffff, 0xcdb4ff, 0.08);
      foamRing(t, x, z, r, 1.1, 0.12);
      // The air itself cracks: big white fractures facing the camera either side of the ship
      for (const [dx, y, size] of [[-r * 0.46, 8, r * 0.36], [r * 0.48, 9, r * 0.4]])
        high.add(t, { x: x + dx, y, z, w: size, h: size, life: 0.62, shape: SHAPE.crack, a: 0x7b4fd0, b: 0xffffff, ink: 2.4, turn: rnd(0, TAU) });
      low.add(t, { x, y: 0.4, z, w: r * 0.95, h: r * 0.95, life: 0.75, shape: SHAPE.crack, mode: MODE.flat, a: 0x7b4fd0, b: 0xffffff, ink: 2 });
      columns(t, x, z, 3, n(16), r * 0.95, 0.14);
    }
  }

  function event(e: SeaEvent, time: number) {
    const t = time, x = e.x, z = e.y;
    switch (e.type) {
      case "muzzle": {
        const c = cos(e.a), s = sin(e.a), k = e.big ? 1.9 : 1, hero = e.shot === "player" || e.shot === "chaser";
        const hot = e.shot === "red" ? 0xff3b3b : e.shot === "gold" ? 0xffc414 : 0xff9a2a;
        // Two frames of star, a tongue along the barrel, then smoke that keeps the shot's direction.
        star(t, x + c * 0.8 * k, 1.5, z + s * 0.8 * k, 1.35 * k, hot, 0xfffbe0, 0.075);
        high.add(t, { x: x + c * 1.5 * k, y: 1.5, z: z + s * 1.5 * k, vx: c * 14, vz: s * 14, w: 1.9 * k, h: 0.55 * k, life: 0.1, shape: SHAPE.streak, mode: MODE.flight, a: hot, b: 0xffffff, ink: 1.6 });
        for (let i = 0; i < n(hero ? 4 : 3); i++) {
          const v = 5 + i * 5, q = (0.62 - i * 0.07) * k;
          high.add(t, { x: x + c * 0.7, y: 1.4 + rnd(0, 0.3), z: z + s * 0.7, vx: c * v - s * rnd(-1.5, 1.5), vy: 1.7, vz: s * v + c * rnd(-1.5, 1.5), w: q, h: q, grow: 1.9, life: rnd(0.5, 0.8), delay: 0.045, drag: 5, spin: rnd(-1, 1), turn: rnd(0, TAU), shape: SHAPE.puff, a: smoke, b: smokeShade });
        }
        break;
      }
      case "splash": {
        const k = Math.max(0.55, e.size);
        columns(t, x, z, 1.35 * k, n(5), 0.65 * k);
        high.add(t, { x, y: -0.2, z, w: 0.6 * k, h: 1.7 * k, life: 0.55, shape: SHAPE.column, mode: MODE.stand, a: foam, b: foamShade });
        foamRing(t, x, z, 2.1 * k, 0.8);
        drops(t, x, z, 6.5 * Math.sqrt(k), n(4));
        break;
      }
      case "hit": {
        const k = e.critical ? 1.7 : e.heavy ? 1.4 : 1, back = e.a + PI;
        star(t, x, 1.9, z, 1.7 * k, 0xffd23f, 0xffffff, 0.12);
        planks(t, x, 1.6, z, 9 * k, n(4 * k), 0.6 * k);
        streaks(t, x, 1.8, z, n(5), 24 * k, 0xffe45c, 0xffffff, back - 0.9, back + 0.9, 0.18, 0.8 * k);
        puffs(t, x, 1.5, z, 0.55 * k, n(2), 3, false, { life: 0.45, delay: 0.06 });
        if (e.critical) { focus(t, x, 2, z, 6, inkColor, 0xffd23f, 0.2); ring(t, x, z, 4.2, 0.3, 0xffffff, 0xffd23f); }
        break;
      }
      case "hurt": {
        const k = 1 + Math.min(1, e.damage * 0.25);
        star(t, x, 2.4, z, 3.3 * k, 0xff2440, 0xffffff, 0.17);
        focus(t, x, 2.2, z, 9 * k, 0xff2440, inkColor, 0.28);
        ring(t, x, z, 6 * k, 0.4, 0xffffff, 0xff4d5e);
        planks(t, x, 1.8, z, 13, n(9), 0.95);
        puffs(t, x, 1.6, z, 0.95, n(5), 6, true, { delay: 0.08 });
        break;
      }
      case "blast":
        explode(t, x, z, Math.max(0.55, e.size * 0.8), false);
        break;
      case "sink": {
        const k = Math.max(0.8, e.size);
        explode(t, x, z, k, true);
        // Second bang as the hull folds, then the sea closes over it.
        star(t, x + 1.4 * k, 1.5, z - 0.8 * k, 2.2 * k, 0xff9a1f, 0xffffff, 0.12, 0.3);
        puffs(t, x + 1.4 * k, 1.6, z - 0.8 * k, 0.95 * k, n(5), 3.5 * k, true, { delay: 0.36, rise: 5 });
        coins(t, x, z, n(4 + 2 * k), 10);
        columns(t, x, z, 1.7 * k, n(7), 1.5 * k, 1.0);
        foamRing(t, x, z, 4.2 * k, 1.1, 1.0);
        break;
      }
      case "dash": {
        const back = e.a + PI, c = cos(e.a), s = sin(e.a);
        streaks(t, x, 1.6, z, n(9), 30, 0xffffff, 0xd2f6ff, back - 0.5, back + 0.5, 0.3, 1.8);
        for (const q of [-1, 1]) {
          low.add(t, { x: x - c * 1.2 - s * q * 1.9, y: 0.35, z: z - s * 1.2 + c * q * 1.9, vx: -c * 7 - s * q * 9, vz: -s * 7 + c * q * 9, drag: 4, w: 2.7, h: 3.3, life: 0.42, shape: SHAPE.slash, mode: MODE.flat, turn: e.a + q * 1.95, a: foamShade, b: foam, ink: 1.2 });
          for (let i = 0; i < n(3); i++)
            high.add(t, { x: x - c * i - s * q * 1.3, y: -0.2, z: z - s * i + c * q * 1.3, w: 0.5, h: 1.25 - i * 0.2, life: 0.42, delay: i * 0.03, shape: SHAPE.column, mode: MODE.stand, turn: s * q * 0.6, a: foam, b: foamShade });
        }
        foamRing(t, x, z, 3.4, 0.6);
        break;
      }
      case "perfect":
        ring(t, x, z, 7.5, 0.4, 0xffffff, 0x2ee6ff);
        ring(t, x, z, 4.6, 0.3, 0xffffff, 0x2ee6ff, 0.06);
        // Slices of stopped time: level cuts across the picture, not radiating like a hit
        for (let i = 0; i < 6; i++)
          high.add(t, { x: x + rnd(-3, 3), y: 1.6, z: z + (i - 2.7) * 1.7, vx: i % 2 ? 9 : -9, drag: 5, w: rnd(4.5, 8), h: 0.24, life: rnd(0.26, 0.4), delay: i * 0.018, shape: SHAPE.streak, mode: MODE.flight, a: 0x2ee6ff, b: 0xffffff, ink: 1 });
        glints(t, x, 3, z, n(4), 3, 1.1, 0xffffff, 0x2ee6ff);
        break;
      case "guard":
        // The shell itself belongs to the hull and is drawn by the fleet.
        for (let i = 0; i < n(6); i++) {
          const b = (i / 6) * TAU + rnd(-0.3, 0.3);
          boltTo(t, x + cos(b) * 1.8, 1.5, z + sin(b) * 1.8, cos(b) * 3, rnd(-0.6, 1.8), sin(b) * 3, 0.6, rnd(0.13, 0.24), 0x7a22e0, 0xf0d6ff, rnd(0, 0.06));
        }
        ring(t, x, z, 4.8, 0.24, 0x7a22e0, inkColor);
        break;
      case "parry": {
        const k = 1 + Math.min(1, (e.count - 1) * 0.22);
        star(t, x, 2.4, z, 4.2 * k, 0xffc414, 0xffffff, 0.17);
        focus(t, x, 2.4, z, 12 * k, inkColor, 0xffc414, 0.32);
        ring(t, x, z, 8.5 * k, 0.42, 0xffffff, 0xffc414);
        streaks(t, x, 2.2, z, n(12), 38, 0xffc414, 0xffffff, 0, TAU, 0.28, 1.4);
        glints(t, x, 2.6, z, n(6), 4, 1.35);
        break;
      }
      case "fruit":
        fruit(e, t);
        break;
      case "chain": {
        const dx = e.to.x - x, dz = e.to.y - z;
        boltTo(t, x, 2.6, z, dx, 0, dz, 1.75, 0.3, 0xffd62e, 0xffffff);
        boltTo(t, x, 2.8, z, dx, 0.2, dz, 1.0, 0.42, 0x59a8ff, 0xffffff, 0.05);
        star(t, e.to.x, 2.4, e.to.y, 2.7, 0xffd62e, 0xffffff, 0.16);
        ring(t, e.to.x, e.to.y, 3.6, 0.3, 0xffffff, 0xffe45c);
        break;
      }
      case "crack": {
        const c = cos(e.a), s = sin(e.a), steps = Math.max(3, Math.round(e.length / 8));
        for (let i = 0; i < steps; i++) {
          const d = ((i + 0.5) / steps) * e.length, delay = (i / steps) * 0.16;
          low.add(t, { x: x + c * d, y: 0.4, z: z + s * d, w: 6.4, h: 4.4, life: 0.62, delay, shape: SHAPE.crack, mode: MODE.flat, turn: e.a + rnd(-0.3, 0.3), a: 0x7b4fd0, b: 0xffffff, ink: 1.5 });
          columns(t, x + c * d, z + s * d, 2.1, n(2), 1.7, delay);
        }
        break;
      }
      case "bolt":
        boltTo(t, x + 4, 36, z - 10, -4, -36, 10, 3.6, 0.28, 0xb9a3ff, 0xffffff);
        star(t, x, 0.9, z, 4, 0xd7c8ff, 0xffffff, 0.15);
        ring(t, x, z, 6.5, 0.36, 0xffffff, 0xb9a3ff);
        columns(t, x, z, 2.3, n(7), 2, 0.03);
        break;
      case "charge":
        high.add(t, { x, y: 4.6, z, w: 2.6, h: 2.6, life: 0.34, spin: 2.4, shape: SHAPE.glint, a: 0xff3148, b: 0xffffff, ink: 2 });
        focus(t, x, 2.4, z, 5.5, 0xff3148, inkColor, 0.22);
        break;
      case "phase":
        ring(t, x, z, 15, 0.6, 0xffffff, 0xff2440);
        ring(t, x, z, 10, 0.5, inkColor, 0xff2440, 0.08);
        star(t, x, 3, z, 6, 0xff2440, 0xffffff, 0.2);
        puffs(t, x, 2, z, 2, n(8), 10, true, { life: 1.1 });
        break;
      case "roar":
        // Sound drawn as ink: rings chase one another over the water while lines burst from the mouth.
        for (let i = 0; i < 4; i++) ring(t, x, z, 8 + i * 4.5, 0.5, i % 2 ? 0xffffff : inkColor, i % 2 ? foamShade : inkColor, i * 0.09);
        focus(t, x, 4, z, 12, inkColor, 0xffffff, 0.45);
        break;
      case "bump": {
        const k = Math.min(1.5, 0.5 + e.speed * 0.04);
        star(t, x, 1.3, z, 1.2 * k, 0xffffff, 0xffe45c, 0.1);
        columns(t, x, z, 1.4 * k, n(4), 0.9);
        planks(t, x, 1.2, z, 6, n(3), 0.45);
        break;
      }
      case "gate":
        for (let i = 0; i < 3; i++) ring(t, x, z, 10 + i * 5, 0.7, 0xffffff, 0xffc414, i * 0.12);
        glints(t, x, 4, z, n(14), 12, 2, 0xffffff, 0xffc414, 0.8);
        columns(t, x, z, 3, n(12), 9);
        break;
      case "capture":
        for (let i = 0; i < 2; i++) ring(t, x, z, 9 + i * 5, 0.6, 0xffffff, 0x2fd08a, i * 0.12);
        coins(t, x, z, n(12), 15);
        streaks(t, x, 3, z, n(14), 26, 0xffc414, 0xffffff, 0, TAU, 0.4, 1.4);
        glints(t, x, 4, z, n(10), 8, 1.7, 0xffffff, 0x8ff5c4, 0.7);
        break;
      case "dock":
        ring(t, x, z, 5, 0.5, 0xffffff, 0x8ff5c4);
        glints(t, x, 2.4, z, n(6), 3.6, 1.1, 0xffffff, 0x8ff5c4, 0.6);
        break;
      case "coin":
        high.add(t, { x, y: 1.6, z, vy: 9, gravity: 22, w: 0.55, h: 0.55, life: 0.42, shape: SHAPE.coin, a: 0xffb31a, b: 0xffe26a, ink: 1.5 });
        glints(t, x, 1.8, z, Math.min(5, 2 + Math.round(e.value / 5)), 1.3, 0.75, 0xffffff, 0xffe45c, 0.3);
        break;
      case "heal":
        ring(t, x, z, 4.6, 0.45, 0xffffff, 0x4be08a);
        for (let i = 0; i < n(7); i++) {
          const b = (i / n(7)) * TAU;
          high.add(t, { x: x + cos(b) * 2.4, y: 0.8, z: z + sin(b) * 1.9, vy: rnd(4, 6.5), drag: 1.6, w: rnd(0.4, 0.62), h: rnd(0.4, 0.62), life: rnd(0.6, 0.9), delay: i * 0.03, shape: SHAPE.cross, a: 0x9dffbf, b: 0x2ccf74, ink: 1.6 });
        }
        break;
    }
  }

  function drawShot(s: Shot, f: FxFrame) {
    const look = SHOTS[s.kind], x = s.px + (s.x - s.px) * f.alpha, z = s.py + (s.y - s.py) * f.alpha;
    const y = Math.max(0.9, s.z), r = Math.max(0.36, s.r) * look.size, v = Math.hypot(s.vx, s.vy) || 1;
    const cx = s.vx / v, cz = s.vy / v;
    // Shadow on the sea: tells height, and with it where the ball will land.
    const small = Math.max(0.55, 1 - y * 0.03);
    resetCard({ x, y: 0.2, z, w: r * 1.15 * small, h: r * 0.8 * small, shape: SHAPE.disc, mode: MODE.flat, a: 0x173a58, b: 0x173a58, ink: 0 });
    lowLive.put(0.1);
    const long = Math.min(4.6, v * 0.075) + r;
    resetCard({ x: x - cx * long, y: y - 0.05, z: z - cz * long, vx: cx * long, vz: cz * long, h: r * 0.8, shape: SHAPE.drop, mode: MODE.axis, seed: (s.id * 0.37) % 1, a: look.trail, b: look.trail, ink: 1.6 });
    live.put(0.06);
    const pulse = s.kind === "gold" || s.kind === "ember" ? 1 + 0.09 * sin(f.time * 30 + s.id) : 1;
    resetCard({ x, y: y + 0.05, z, w: r * pulse, h: r * pulse, shape: look.shape, a: look.a, b: look.b, ink: s.kind === "red" ? 3.4 : 2.4 });
    live.put(0.1);
  }

  return {
    group: root,
    event,
    sync(f: FxFrame) {
      const { time } = f, hero = f.hulls[0];
      lowLive.begin(); live.begin(); decals.begin(); warnings.begin(); things.begin();
      for (const s of f.shots) drawShot(s, f);
      for (const p of f.pools) {
        decals.pool(p);
        if (p.kind === "frost") continue;
        // Standing flames, always rooted in the same spots of their own patch.
        const tongues = Math.max(3, Math.min(9, Math.round(p.r * 1.6 * rich))), k = p.t / p.life, out = k > 0.85 ? (1 - k) / 0.15 : Math.min(1, p.t * 6);
        for (let i = 0; i < tongues; i++) {
          const a = i * 2.399 + p.id, d = p.r * 0.72 * Math.sqrt((i + 0.4) / tongues), beat = 0.75 + 0.25 * sin(time * 9 + i * 2.1 + p.id);
          const h = (p.kind === "fire" ? 1.25 : 0.7) * beat * out;
          resetCard({ x: p.x + cos(a) * d, y: 0, z: p.y + sin(a) * d, w: h * 0.62, h, seed: (i * 0.37 + p.id * 0.11) % 1, shape: SHAPE.flame, mode: MODE.stand, a: 0xe02f0c, b: 0xff9a1a, ink: 1.4 });
          live.put(0.15);
        }
      }
      // Chests and fruits first, so a heap of gold can never leave one undrawn
      for (const coins of [false, true]) for (const p of f.pickups) {
        if ((p.kind === "coin") !== coins) continue;
        if (hero && Math.abs(p.x - hero.x) + Math.abs(p.y - hero.y) > 130) continue;
        things.put(p, f.height(p.x, p.y), time);
        light.set(p.kind === "fruit" && p.fruit ? FRUIT_PAINT[p.fruit] : p.kind === "ration" ? 0xffb08a : 0xffe26a);
        decals.light(p.x, p.y, p.kind === "coin" ? 1.35 : p.kind === "ration" ? 1.8 : 2.7, p.id, light);
      }
      for (const h of f.hulls) {
        const foe = h as Partial<Foe>, v = Math.hypot(h.vx, h.vy);
        if (v < 3 || foe.dead || (foe.dive ?? 0) > 0.3) continue;
        if (hero && (Math.abs(h.x - hero.x) > 80 || Math.abs(h.y - hero.y) > 60)) continue;
        const a = h.pa + Math.atan2(sin(h.a - h.pa), cos(h.a - h.pa)) * f.alpha, k = Math.min(1.5, v / 17), w = h.length * (0.42 + 0.16 * k);
        const x = h.px + (h.x - h.px) * f.alpha, z = h.py + (h.y - h.py) * f.alpha;
        // Front edge of the card sits just ahead of the stem.
        const ahead = h.length * 0.6 - w;
        resetCard({ x: x + cos(a) * ahead, y: 0.3, z: z + sin(a) * ahead, w, h: h.length * 0.4 * (0.75 + 0.45 * k), turn: a, shape: SHAPE.vee, mode: MODE.flat, a: foam, b: foamShade, ink: 0 });
        lowLive.put(0.2);
      }
      for (const t of f.telegraphs) warnings.telegraph(t);
      lowLive.end(); live.end(); decals.end(); warnings.end(); things.end();
      wakes.sync(f.hulls, time, f.alpha, hero);
      low.settle(time);
      high.settle(time);
      punch.sync(time);
      dome.sync(time);
    },
    /** Call once while loading and then render a frame: every layer draws nothing, but compiles. */
    warm() {
      for (const layer of [low, high, lowLive, live, decals, warnings, wakes, things, punch, dome]) layer.warm();
    },
    dispose() {
      for (const layer of [low, high, lowLive, live, decals, warnings, wakes, things, punch, dome]) layer.dispose();
      root.removeFromParent();
    },
  };
}
export type Fx = ReturnType<typeof createFx>;
