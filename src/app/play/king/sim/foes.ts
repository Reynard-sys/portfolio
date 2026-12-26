import { bossScript } from "./bosses";
import { landDistance, landNormal } from "./land";
import { along, angleTo, clamp, dist, segmentDistance, side, TAU, turnTo } from "./math";
import type { Actor, Sea } from "./sea";
import { FOES, HERO } from "./tuning";
import type { Foe, Vec } from "./types";

/** Yields the seconds to wait before it goes on. */
export type Script = Generator<number, void, void>;
export type Mind = {
  awake: boolean;
  /** What the hull does while the script plays. */
  mode: "orbit" | "keep" | "chase" | "hold" | "charge" | "retreat" | "home";
  /** Distance it likes to keep. */
  range: number;
  spin: 1 | -1;
  script: Script | null;
  wait: number;
  /** Multiplies the hull's cruise speed. */
  pace: number;
  tokens: ("light" | "heavy")[];
  charge: { a: number; width: number; speed: number; time: number; damage: number; gold: boolean; done: (hit: boolean) => void } | null;
  age: number;
  /** Damage taken is multiplied by this. Below 1 the shot clangs off. */
  armour: number;
  struck: boolean;
  /** Seconds spent pressed against land. */
  stuck: number;
};
export const foeRadius = (f: Foe) => FOES[f.kind].radius;

/** Where the hero will be in `t` seconds, `share` of the way there. A full lead is unfair, a turn beats this. */
export const lead = (sea: Sea, t: number, share = 0.65): Vec => ({
  x: sea.hero.x + sea.hero.vx * t * share,
  y: sea.hero.y + sea.hero.vy * t * share,
});
/** Without a `share` it guesses: some shots trail, some lead fully, so circling at one speed is no defence. */
export const aimAt = (sea: Sea, from: Vec, speed: number, share = 0.3 + sea.random() * 0.8) =>
  angleTo(from, lead(sea, dist(from, sea.hero) / (speed * sea.rules.shot), share));
export const muzzle = (sea: Sea, from: Vec, a: number, gold = true, big = false) =>
  sea.emit({ type: "muzzle", a, shot: gold ? "gold" : "red", big, x: from.x, y: from.y });

/** Wait until the foe may attack: on screen, in reach, and an attack token is free. */
function* turnToAttack(sea: Sea, f: Actor, kind: "light" | "heavy", reach: number, view: [number, number] = [50, 28]): Script {
  for (;;) {
    if (dist(f, sea.hero) < reach && sea.onScreen(f, ...view) && sea.take(f, kind)) return;
    yield 0.15 + sea.random() * 0.15;
  }
}
/** Raise the wind-up glow over `time`. */
export function* windUp(f: Actor, time: number): Script {
  const n = Math.max(1, Math.round(time / 0.05));
  for (let i = 1; i <= n; i++) {
    f.windup = i / n;
    yield time / n;
  }
}

function* cutter(sea: Sea, f: Actor): Script {
  const m = f.mind;
  m.mode = "orbit";
  m.range = 19 + sea.random() * 6;
  if (sea.random() < 0.3) m.spin = -m.spin as 1 | -1;
  yield 0.5 + sea.random() * 0.8;
  yield* turnToAttack(sea, f, "light", 45);
  const a = aimAt(sea, f, 25);
  sea.warn(f, f, { shape: "line", a, length: 40 }, 0.5, { tone: "gold", damage: 0 });
  m.pace = 0.4;
  yield* windUp(f, 0.5 * sea.rules.warn);
  for (let i = 0; i < 2 + Math.min(1, sea.seaId); i++) {
    const b = i ? aimAt(sea, f, 25, 1) : a;
    sea.shoot(f, along(f, b, 2), b, "gold", 25);
    muzzle(sea, f, b);
    yield 0.3;
  }
  f.windup = 0;
  m.pace = 1;
  yield 0.4;
  sea.release(f);
  yield 0.4 + sea.random() * 0.5;
}

function* brig(sea: Sea, f: Actor): Script {
  const m = f.mind;
  m.mode = "orbit";
  m.range = 23;
  yield 0.7;
  yield* turnToAttack(sea, f, "heavy", 45);
  m.pace = 0.35;
  const a = aimAt(sea, f, 22);
  sea.warn(f, f, { shape: "fan", a, spread: 0.62, length: 36 }, 0.85, { tone: "gold", damage: 0 });
  yield* windUp(f, 0.85 * sea.rules.warn);
  for (let i = 0; i < 5; i++) {
    const k = i / 4 - 0.5;
    const from = side(f, f.a, k * f.length * 0.7, 0);
    sea.shoot(f, from, a + k * 0.5, "gold", 22);
    muzzle(sea, from, a + k * 0.5);
    yield 0.05;
  }
  f.windup = 0;
  yield 0.6;
  // The second volley fills the gaps of the first.
  if (sea.seaId > 0 || sea.random() < 0.5) {
    const b = aimAt(sea, f, 22);
    for (let i = 0; i < 4; i++) {
      const k = i / 3 - 0.5;
      sea.shoot(f, side(f, f.a, k * f.length * 0.6, 0), b + k * 0.42, "gold", 22);
    }
    muzzle(sea, f, b, true, true);
    yield 0.4;
  }
  m.pace = 1;
  sea.release(f);
  yield 0.5 + sea.random() * 0.5;
}

function* mortar(sea: Sea, f: Actor): Script {
  const m = f.mind;
  m.mode = "keep";
  m.range = 36;
  yield 0.6;
  yield* turnToAttack(sea, f, "heavy", 60, [60, 38]);
  yield* windUp(f, 0.35);
  for (let i = 0; i < 3; i++) {
    const p = i === 0 ? lead(sea, 1.2, 0.15) : i === 1 ? lead(sea, 1.2, 0.8) : along(sea.hero, sea.random() * TAU, 6);
    muzzle(sea, f, angleTo(f, p), false, true);
    sea.warn(f, p, { shape: "circle", r: 5.2 }, 1.2, { land: () => sea.emit({ type: "blast", size: 1.1, x: p.x, y: p.y }) });
    yield 0.38;
  }
  f.windup = 0;
  yield 0.8;
  sea.release(f);
  yield 0.8 + sea.random() * 0.6;
}

/** Lane on the water, then a rush down it. Resolves to whether it struck. */
export function* charge(
  sea: Sea, f: Actor,
  { warn = 0.85, length = 46, width = 5.4, speed = 60, damage = 2, gold = false, share = 0.3 + sea.random() * 0.75 } = {},
): Script {
  const m = f.mind;
  m.mode = "hold";
  const a = angleTo(f, lead(sea, warn, share));
  // The hull travels `length`; the paint reaches as far as its bow
  const lane = sea.warn(f, f, { shape: "lane", a, length: length + f.length * 0.45, width }, warn, { tone: gold ? "gold" : "red", damage: 0 });
  sea.emit({ type: "charge", foe: f.kind, x: f.x, y: f.y });
  const n = Math.round((warn * sea.rules.warn) / 0.05);
  for (let i = 0; i < n; i++) {
    f.windup = i / n;
    f.a += clamp(turnTo(f.a, a), -0.3, 0.3);
    // Heave to, with the lane staying under the bow
    f.vx *= 0.6;
    f.vy *= 0.6;
    lane.mark.x = f.x;
    lane.mark.y = f.y;
    yield 0.05;
  }
  let over = false;
  m.mode = "charge";
  m.charge = { a, width, speed, time: length / speed, damage, gold, done: () => { over = true; } };
  while (!over) yield 1 / 30;
  f.windup = 0;
}

function* rammer(sea: Sea, f: Actor): Script {
  const m = f.mind;
  m.mode = "orbit";
  m.range = 24;
  yield 0.6;
  yield* turnToAttack(sea, f, "heavy", 40);
  yield* charge(sea, f);
  // Spent. The opening the player dodged for.
  m.mode = "hold";
  f.stun = 1.5;
  sea.release(f);
  yield 0.3;
  m.mode = "orbit";
  yield 0.5 + sea.random() * 0.5;
}

function* powder(sea: Sea, f: Actor): Script {
  const m = f.mind;
  m.mode = "chase";
  while (dist(f, sea.hero) > 9) yield 0.1;
  m.mode = "chase";
  m.pace = 0.5;
  sea.emit({ type: "charge", foe: f.kind, x: f.x, y: f.y });
  const h = sea.warn(f, f, { shape: "circle", r: 7 }, 1, { damage: 2 });
  for (let i = 0; i < 20; i++) {
    f.windup = i / 20;
    h.mark.x = f.x;
    h.mark.y = f.y;
    yield 0.05 * sea.rules.warn;
  }
  yield 0.03;
  f.coins = 0;
  sea.damage(f, 999, 0, { quiet: true });
  yield 1;
}

/** A circle of shots with openings. `gaps` shots in a row are left out at `gap` places. */
export function ring(sea: Sea, f: Actor, n: number, speed: number, options: { start?: number; gap?: number; width?: number; gold?: (i: number) => boolean; from?: Vec } = {}) {
  const { start = 0, gap = 0, width = 2, gold = () => false, from = f } = options;
  for (let i = 0; i < n; i++) {
    if (gap && i % Math.round(n / gap) < width) continue;
    const a = start + (i / n) * TAU;
    sea.shoot(f, along(from, a, 2), a, gold(i) ? "gold" : "red", speed, { life: 4 });
  }
  sea.emit({ type: "muzzle", a: 0, shot: "red", big: true, x: from.x, y: from.y });
}

function* warship(sea: Sea, f: Actor): Script {
  const m = f.mind;
  m.mode = "orbit";
  m.range = 27;
  yield 0.8;
  yield* turnToAttack(sea, f, "heavy", 44);
  m.pace = 0.4;
  const pick = Math.floor(sea.random() * 3);
  if (pick === 0) {
    // Ring with gaps: read it and slip through
    sea.warn(f, f, { shape: "circle", r: 7 }, 0.9, { damage: 1 });
    yield* windUp(f, 0.9 * sea.rules.warn);
    const start = sea.random() * TAU;
    for (let k = 0; k < 2; k++) {
      ring(sea, f, 28, 17, { start: start + k * 0.24, gap: 4, width: 3 });
      yield 0.75;
    }
  } else if (pick === 1) {
    for (let k = 0; k < 3; k++) {
      const a = aimAt(sea, f, 27, 0.2 + k * 0.45);
      sea.warn(f, f, { shape: "line", a, length: 44 }, 0.45, { tone: "gold", damage: 0 });
      yield* windUp(f, 0.45 * sea.rules.warn);
      for (const s of [-0.14, 0, 0.14]) sea.shoot(f, along(f, a, 5), a + s, "gold", 27);
      muzzle(sea, along(f, a, 5), a, true, true);
      yield 0.3;
    }
  } else {
    yield* windUp(f, 0.4);
    const a = angleTo(f, sea.hero);
    for (let k = 0; k < 4; k++) {
      const p = along(f, a, 9 + k * 9);
      for (const s of k ? [-5.5, 5.5] : [0]) {
        const q = side(p, a, 0, s);
        sea.warn(f, q, { shape: "circle", r: 5 }, 1.05, { land: () => sea.emit({ type: "blast", size: 1, x: q.x, y: q.y }) });
      }
      yield 0.22;
    }
    yield 0.9;
  }
  f.windup = 0;
  m.pace = 1;
  sea.release(f);
  yield 0.5 + sea.random() * 0.5;
}

function* seaking(sea: Sea, f: Actor): Script {
  const m = f.mind;
  m.mode = "hold";
  for (let t = 0; t < 10; t++) { f.dive = Math.min(1, f.dive + 0.1); yield 0.05; }
  sea.release(f);
  yield 0.9 + sea.random() * 0.6;
  while (!sea.take(f, "heavy")) yield 0.2;
  // Bubbles where the jaws will close
  let p = lead(sea, 1.1, 0.7);
  if (landDistance(p.x, p.y) < 5) p = sea.openWater(sea.hero, 9, 5);
  f.x = f.px = p.x;
  f.y = f.py = p.y;
  sea.warn(f, p, { shape: "circle", r: 6.5 }, 1.15, { damage: 2, land: () => { sea.emit({ type: "splash", size: 3, x: p.x, y: p.y }); sea.emit({ type: "roar", foe: "seaking", x: p.x, y: p.y }); } });
  yield 1.05 * sea.rules.warn;
  for (let t = 0; t < 4; t++) { f.dive = Math.max(0, 0.75 - t * 0.25); yield 0.04; }
  for (let k = 0; k < 2; k++) {
    yield 0.45;
    yield* windUp(f, 0.6 * sea.rules.warn);
    const a = aimAt(sea, f, 20);
    for (let i = -2; i <= 2; i++) sea.shoot(f, along(f, a, 3.5), a + i * 0.21, i % 2 ? "gold" : "red", 20);
    muzzle(sea, along(f, a, 3.5), a, false, true);
    f.windup = 0;
  }
  yield 1.5;
}

/** Fortress guns. Each stronghold fires its own pattern, so each siege is its own puzzle. */
function* turret(sea: Sea, f: Actor): Script {
  f.mind.mode = "hold";
  while (!sea.onScreen(f, 46, 29) || dist(f, sea.hero) > 46) yield 0.2;
  if (f.isle === "shells") {
    const a = aimAt(sea, f, 23);
    sea.warn(f, f, { shape: "line", a, length: 42 }, 0.6, { tone: "gold", damage: 0 });
    yield* windUp(f, 0.6 * sea.rules.warn);
    for (let i = 0; i < 3; i++) {
      sea.shoot(f, along(f, a, 2.6), a + (i - 1) * 0.1, "gold", 23);
      muzzle(sea, along(f, a, 2.6), a);
      yield 0.14;
    }
    f.windup = 0;
    yield 1.1 + sea.random() * 0.6;
  } else if (f.isle === "enies") {
    // A sweep across the water. Sail against it, not with it.
    const dir = sea.random() < 0.5 ? 1 : -1;
    const a = angleTo(f, sea.hero) - dir * 0.75;
    sea.warn(f, f, { shape: "fan", a: a + dir * 0.75, spread: 1.6, length: 34 }, 0.7, { damage: 0 });
    yield* windUp(f, 0.7 * sea.rules.warn);
    for (let i = 0; i < 11; i++) {
      const b = a + dir * i * 0.15;
      f.a = b;
      sea.shoot(f, along(f, b, 2.6), b, i % 4 === 3 ? "gold" : "red", 21);
      if (i % 2 === 0) muzzle(sea, along(f, b, 2.6), b, false);
      yield 0.09;
    }
    f.windup = 0;
    yield 1.5 + sea.random() * 0.8;
  } else {
    if (sea.random() < 0.5) {
      const p = lead(sea, 1.15, 0.6);
      yield* windUp(f, 0.3);
      muzzle(sea, f, angleTo(f, p), false, true);
      sea.warn(f, p, { shape: "circle", r: 5.6 }, 1.15, { land: () => { sea.emit({ type: "blast", size: 1.2, x: p.x, y: p.y }); sea.pool("magma", p, 3.6, 3, true); } });
    } else {
      const a = aimAt(sea, f, 21);
      sea.warn(f, f, { shape: "fan", a, spread: 0.9, length: 34 }, 0.7, { tone: "gold", damage: 0 });
      yield* windUp(f, 0.7 * sea.rules.warn);
      for (let i = -3; i <= 3; i++) if (i) sea.shoot(f, along(f, a, 2.6), a + i * 0.14, Math.abs(i) === 2 ? "gold" : "red", 21);
      muzzle(sea, along(f, a, 2.6), a, true, true);
    }
    f.windup = 0;
    yield 1.5 + sea.random() * 0.7;
  }
}

export function attackScript(sea: Sea, f: Actor): Script {
  switch (f.kind) {
    case "cutter": return cutter(sea, f);
    case "brig": return brig(sea, f);
    case "mortar": return mortar(sea, f);
    case "rammer": return rammer(sea, f);
    case "powder": return powder(sea, f);
    case "warship": return warship(sea, f);
    case "seaking": return seaking(sea, f);
    case "turret": return turret(sea, f);
    default: return bossScript(sea, f);
  }
}

const away = { x: 0, y: 0 };
export function moveFoe(sea: Sea, f: Actor, dt: number, able: boolean) {
  const m = f.mind;
  const s = FOES[f.kind];
  const h = sea.hero;
  if (f.kind === "turret") {
    if (able && f.windup === 0) f.a += clamp(turnTo(f.a, angleTo(f, h)), -s.turn * dt, s.turn * dt);
    return;
  }
  if (f.kind === "seaking") {
    if (able) f.a += clamp(turnTo(f.a, angleTo(f, h)), -s.turn * dt, s.turn * dt);
    return;
  }
  const d = dist(f, h);
  if (m.charge && able) {
    const c = m.charge;
    c.time -= dt;
    f.vx = Math.cos(c.a) * c.speed;
    f.vy = Math.sin(c.a) * c.speed;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.a += clamp(turnTo(f.a, c.a), -9 * dt, 9 * dt);
    // As wide as the lane that was painted
    if (c.damage > 0 && segmentDistance(h, f, along(f, c.a, f.length * 0.45)) < c.width / 2 + HERO.hurtRadius) {
      const result = sea.strike(c.damage, f, c.gold, f);
      if (result === "parried") {
        m.charge = null;
        c.done(false);
        f.vx = f.vy = 0;
        sea.stagger(f, 2.6);
        sea.damage(f, 12, c.a + Math.PI);
        return;
      }
      if (result === "hit") c.damage = 0;
    }
    if (landDistance(f.x, f.y) < s.radius) {
      sea.collide(f, s.radius);
      sea.emit({ type: "bump", speed: 30, x: f.x, y: f.y });
      sea.stagger(f, 2);
      c.done(false);
      return;
    }
    sea.collide(f, s.radius);
    if (c.time <= 0) {
      m.charge = null;
      f.vx *= 0.35;
      f.vy *= 0.35;
      c.done(c.damage === 0);
    }
    return;
  }

  const to = angleTo(f, h);
  let want = to;
  let pace = s.speed * m.pace;
  if (m.mode === "orbit") {
    // Bend from closing in to circling as the wished distance nears.
    const k = clamp((d - m.range) / 12, -1, 1);
    want = to + m.spin * (Math.PI / 2) * (1 - k * 0.92);
    if (d > m.range + 24) pace *= 1.5;
  } else if (m.mode === "keep") {
    if (d < m.range - 6) want = to + Math.PI + m.spin * 0.5;
    else if (d < m.range + 8) want = to + (m.spin * Math.PI) / 2;
  } else if (m.mode === "retreat") want = to + Math.PI;
  else if (m.mode === "hold") pace = 0;
  if (!able) pace = 0;
  else {
    const look = along(f, want, 9);
    const near = Math.min(landDistance(look.x, look.y), landDistance(f.x, f.y));
    if (near < 6) {
      landNormal(look.x, look.y, away);
      const w = clamp((6 - near) / 5, 0, 1.2) * 1.4;
      want = Math.atan2(Math.sin(want) + away.y * w, Math.cos(want) + away.x * w);
      m.stuck += dt;
      if (m.stuck > 1.6) { m.spin = -m.spin as 1 | -1; m.stuck = 0; }
    } else m.stuck = 0;
    // Keep out of each other's way.
    for (const o of sea.foes) {
      if (o === f || o.dead || o.kind === "turret") continue;
      const g = dist(o, f);
      const room = foeRadius(o) + s.radius + 4;
      if (g < room && g > 0.01) {
        const a = angleTo(o, f);
        want += turnTo(want, a) * (1 - g / room) * 0.7;
        f.x += Math.cos(a) * (1 - g / room) * 5 * dt;
        f.y += Math.sin(a) * (1 - g / room) * 5 * dt;
      }
    }
    const turn = clamp(turnTo(f.a, want) * 3, -s.turn, s.turn);
    f.turn += (turn - f.turn) * Math.min(1, dt * 6);
    if (m.mode !== "hold") f.a += f.turn * dt;
  }
  const k = 1 - Math.exp(-2.4 * dt);
  f.vx += (Math.cos(f.a) * pace - f.vx) * k;
  f.vy += (Math.sin(f.a) * pace - f.vy) * k;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  sea.collide(f, s.radius);
}
