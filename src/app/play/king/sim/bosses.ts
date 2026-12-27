import { aimAt, charge, lead, muzzle, ring, windUp, type Script } from "./foes";
import { ARENA } from "./map";
import { along, angleTo, dist, side, TAU, turnTo } from "./math";
import type { Actor, Sea } from "./sea";
import { BOSSES } from "./story";
import type { Vec } from "./types";

/** Phase changes: a moment of safety, shots cleared, a roar, then the next set of moves. */
function* nextPhase(sea: Sea, f: Actor, phase: number): Script {
  f.phase = phase;
  f.mind.mode = "hold";
  f.mind.armour = 0;
  sea.shots = sea.shots.filter((s) => !s.owner);
  sea.hazards = [];
  sea.emit({ type: "phase", foe: f.kind, phase, x: f.x, y: f.y });
  sea.emit({ type: "roar", foe: f.kind, x: f.x, y: f.y });
  yield 1.3;
  f.mind.armour = 1;
}
/** Tired after a big pattern: hits count for more. */
function* tired(f: Actor, time: number): Script {
  f.windup = 0;
  f.mind.mode = "hold";
  f.stun = time * 0.85;
  yield 0.1;
  f.mind.mode = "orbit";
}
/** Never the same move twice in a row. */
const last = new WeakMap<Sea, number>();
function pick(sea: Sea, n: number) {
  let i = Math.floor(sea.random() * n);
  if (i === last.get(sea)) i = (i + 1 + Math.floor(sea.random() * (n - 1))) % n;
  last.set(sea, i);
  return i;
}
function broadside(sea: Sea, f: Actor, a: number, n: number, spread: number, speed: number, gold: (i: number) => boolean = () => true) {
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? i / (n - 1) - 0.5 : 0;
    const from = side(f, f.a, k * f.length * 0.7, 0);
    sea.shoot(f, from, a + k * spread, gold(i) ? "gold" : "red", speed, { life: 3.6 });
    if (i % 2 === 0) muzzle(sea, from, a + k * spread, gold(i));
  }
}
const shell = (sea: Sea, f: Actor, p: Vec, r: number, time: number, after?: () => void) =>
  sea.warn(f, p, { shape: "circle", r }, time, { damage: 2, land: () => { sea.emit({ type: "blast", size: r / 4.6, x: p.x, y: p.y }); after?.(); } });

/* ------------------------------------------------- Axe-Hand: learn dodge and parry */
function* axehand(sea: Sea, f: Actor): Script {
  const m = f.mind;
  if (f.phase === 1 && f.hp < f.maxHp * 0.5) {
    yield* nextPhase(sea, f, 2);
    for (let i = 0; i < 2; i++) sea.spawn("cutter", sea.openWater(sea.hero, 40));
  }
  const late = f.phase === 2;
  m.mode = "orbit";
  m.range = 24;
  yield late ? 0.1 : 0.3;
  const move = pick(sea, 3);
  if (move === 0) {
    // Gold axe rush: parry it and the whole ship stalls
    for (let i = 0; i < (late ? 3 : 2); i++) {
      yield* charge(sea, f, { warn: i ? 0.6 : 0.95, width: 7, length: 50, speed: 58, damage: 2, gold: true });
      yield 0.12;
    }
    yield* tired(f, late ? 1 : 1);
  } else if (move === 1) {
    for (let k = 0; k < (late ? 3 : 2); k++) {
      const a = aimAt(sea, f, 21);
      sea.warn(f, f, { shape: "fan", a, spread: 0.95, length: 40 }, 0.8, { tone: "gold", damage: 0 });
      yield* windUp(f, 0.8 * sea.rules.warn);
      broadside(sea, f, a + (k % 2 ? 0.07 : 0), 7, 0.85, 21, (i) => i !== 1 && i !== 5);
      f.windup = 0;
      yield 0.55;
    }
  } else {
    // Axe slams: red lanes that split the sea
    m.mode = "hold";
    for (let k = 0; k < (late ? 3 : 2); k++) {
      const a = angleTo(f, lead(sea, 0.9, 0.4));
      const lanes = late ? [-0.42, 0, 0.42] : [0];
      for (const s of lanes)
        sea.warn(f, f, { shape: "lane", a: a + s, length: 46, width: 6 }, 0.95, { land: () => { if (!s) sea.emit({ type: "crack", a, length: 46, x: f.x, y: f.y }); } });
      yield* windUp(f, 0.95 * sea.rules.warn);
      f.windup = 0;
      yield 0.35;
    }
    yield* tired(f, 1.1);
  }
  yield 0.1;
}

/* ------------------------------------- Lucci: shields up until he attacks */
function* gatekeeper(sea: Sea, f: Actor): Script {
  const m = f.mind;
  if (f.phase === 1 && f.hp < f.maxHp * 0.55) yield* nextPhase(sea, f, 2);
  const late = f.phase === 2;
  m.mode = "orbit";
  m.range = 26;
  m.armour = 0.35;
  yield late ? 0.4 : 0.8;
  m.armour = 1;
  const move = pick(sea, late ? 4 : 3);
  if (move === 0) {
    // Closing doors: walls of shot with one opening that moves
    m.mode = "hold";
    const a = angleTo(f, sea.hero);
    let gap = Math.round((sea.random() - 0.5) * 8);
    // The first opening is left unpainted: the question is where to stand, not how to flee
    for (const s of [-1, 1]) {
      const from = (gap + s * 2.6) * 2.3;
      const to = s * 21.5;
      sea.warn(f, side(f, a, 2, (from + to) / 2), { shape: "lane", a, length: 52, width: Math.abs(to - from) }, 0.9, { damage: 0 });
    }
    yield* windUp(f, 0.9 * sea.rules.warn);
    for (let k = 0; k < (late ? 5 : 4); k++) {
      for (let i = -9; i <= 9; i++) if (Math.abs(i - gap) > 2.3) sea.shoot(f, side(f, a, 2, i * 2.3), a, "red", 18, { life: 3.4, damage: 1 });
      sea.emit({ type: "muzzle", a, shot: "red", big: true, x: f.x, y: f.y });
      gap += (sea.random() < 0.5 ? -1 : 1) * (1 + Math.floor(sea.random() * 2));
      gap = Math.max(-6, Math.min(6, gap));
      yield 0.86;
    }
    yield* tired(f, 1.4);
  } else if (move === 1) {
    for (let k = 0; k < 3; k++) {
      const a = aimAt(sea, f, 28);
      sea.warn(f, f, { shape: "line", a, length: 50 }, 0.5, { tone: "gold", damage: 0 });
      yield* windUp(f, 0.5 * sea.rules.warn);
      for (const s of [-0.1, 0, 0.1]) sea.shoot(f, along(f, a, 6), a + s, "gold", 28);
      muzzle(sea, along(f, a, 6), a, true, true);
      yield 0.28;
    }
    yield* tired(f, 1);
  } else if (move === 2) {
    yield* charge(sea, f, { warn: 0.95, width: 9, length: 54, speed: 54, damage: 2 });
    ring(sea, f, 24, 16, { start: sea.random() * TAU, gap: 4, width: 3 });
    yield* tired(f, 1.6);
  } else {
    // Turnstile: four arms that sweep round. Circle with them.
    m.mode = "hold";
    sea.warn(f, f, { shape: "circle", r: 9 }, 1, { damage: 1 });
    yield* windUp(f, 1 * sea.rules.warn);
    const spin = sea.random() < 0.5 ? 1 : -1;
    const start = angleTo(f, sea.hero) + 0.75;
    for (let i = 0; i < 46; i++) {
      for (let k = 0; k < 4; k++) {
        const a = start + spin * i * 0.075 + (k * TAU) / 4;
        sea.shoot(f, along(f, a, 4), a, k === 0 && i % 5 === 0 ? "gold" : "red", 19, { life: 2.8 });
      }
      yield 0.1;
    }
    yield* tired(f, 2.2);
  }
  yield 0.3;
}

/* -------------------------------------------- Akainu: the floor is magma */
function* admiral(sea: Sea, f: Actor): Script {
  const m = f.mind;
  if (f.phase === 1 && f.hp < f.maxHp * 0.55) {
    yield* nextPhase(sea, f, 2);
  }
  const late = f.phase === 2;
  m.mode = "orbit";
  m.range = 27;
  yield late ? 0.15 : 0.4;
  const move = pick(sea, late ? 5 : 4);
  if (move === 0) {
    // Meteor volcano
    m.mode = "keep";
    for (let k = 0; k < (late ? 14 : 10); k++) {
      const p = k % 3 === 0 ? lead(sea, 1.1, 0.75) : along(sea.hero, sea.random() * TAU, 6 + sea.random() * 13);
      shell(sea, f, p, 5, 1.1, k % 2 === 0 ? () => sea.pool("magma", p, 3.8, 3.4, true) : undefined);
      yield 0.2;
    }
    yield 0.5;
    yield* tired(f, 1);
  } else if (move === 1) {
    // One giant gold fist. Send it back.
    m.mode = "hold";
    const a = aimAt(sea, f, 30);
    sea.warn(f, f, { shape: "lane", a, length: 50, width: 6 }, 0.95, { tone: "gold", damage: 0 });
    yield* windUp(f, 0.95 * sea.rules.warn);
    sea.shoot(f, along(f, a, 7), a, "gold", 30, { r: 2.1, damage: 2 });
    muzzle(sea, along(f, a, 7), a, true, true);
    f.windup = 0;
    yield 0.45;
    for (let i = -4; i <= 4; i++) if (i) sea.shoot(f, along(f, a, 6), a + i * 0.2, "ember", 19);
    yield* tired(f, 1);
  } else if (move === 2) {
    // Magma hounds: three lanes, one after another
    for (let k = 0; k < (late ? 6 : 4); k++) {
      const from = side(f, f.a, (k % 3 - 1) * 5, 0);
      const a = angleTo(from, lead(sea, 0.85, 0.7));
      sea.warn(f, from, { shape: "lane", a, length: 56, width: 5.2 }, 0.85, {
        damage: 2,
        land: () => { for (let d = 6; d < 54; d += 7) sea.emit({ type: "blast", size: 0.8, ...along(from, a, d) }); },
      });
      f.windup = 1;
      yield 0.42;
    }
    yield 0.7;
    yield* tired(f, 1.2);
  } else if (move === 3) {
    // Rings from two places cross each other
    m.mode = "hold";
    sea.warn(f, f, { shape: "circle", r: 9 }, 0.9, { damage: 1 });
    yield* windUp(f, 0.9 * sea.rules.warn);
    for (let k = 0; k < (late ? 5 : 4); k++) {
      ring(sea, f, 26, 19, { start: angleTo(f, sea.hero) + (k % 2 ? 0.36 : -0.12), gap: 5, width: 2, gold: (i) => i % 13 === 4 });
      yield 0.72;
    }
    yield* tired(f, 1.6);
  } else {
    // Closing circle of shells with one safe wedge, then the centre erupts
    const c = { x: sea.hero.x, y: sea.hero.y };
    const open = sea.random() * TAU;
    for (let i = 0; i < 12; i++) {
      const a = open + 0.5 + (i / 12) * (TAU - 1);
      shell(sea, f, along(c, a, 13), 4.6, 1.15);
    }
    yield 0.75;
    shell(sea, f, c, 9.5, 1.15, () => sea.pool("magma", c, 6, 3, true));
    yield 1.6;
    yield* tired(f, 1.5);
  }
  yield late ? 0.1 : 0.3;
}

/* ----------------------------- Reynard: he fights like you, then like all of them */
function* slash(sea: Sea, f: Actor, n: number, gold: boolean): Script {
  for (let i = 0; i < n; i++) yield* charge(sea, f, { warn: i ? 0.58 / sea.rules.warn : 0.7, width: 5.6, length: 38, speed: 74, damage: 1, gold: gold && i === n - 1 });
}
/** Haki: a gold ring rolls out from him. Parry it as it passes. */
function* conqueror(sea: Sea, f: Actor, waves: number): Script {
  f.mind.mode = "hold";
  sea.emit({ type: "roar", foe: "reynard", x: f.x, y: f.y });
  yield* windUp(f, 0.7);
  for (let k = 0; k < waves; k++) {
    for (let r = 8, i = 0; r < 66; r += 6, i++) {
      sea.warn(f, f, { shape: "ring", r, inner: r - 5 }, 0.55 + i * 0.13, { tone: "gold", damage: 1 });
    }
    yield 1.25;
  }
  f.windup = 0;
  yield 0.9;
}
function* reynard(sea: Sea, f: Actor): Script {
  const m = f.mind;
  if (f.phase === 1 && f.hp < f.maxHp * 0.68) {
    sea.say(BOSSES.reynard.name, "Good! Now I can stop holding back.", BOSSES.reynard.portrait);
    yield* nextPhase(sea, f, 2);
  } else if (f.phase === 2 && f.hp < f.maxHp * 0.34) {
    sea.say(BOSSES.reynard.name, "This is it! Show me the man who will be King!", BOSSES.reynard.portrait);
    yield* nextPhase(sea, f, 3);
    yield* conqueror(sea, f, 1);
  }
  const p = f.phase;
  m.mode = "orbit";
  m.range = 20;
  if (sea.random() < 0.4) m.spin = -m.spin as 1 | -1;
  yield [0.45, 0.3, 0.2][p - 1];
  const move = p === 1 ? pick(sea, 3) : p === 2 ? 3 + pick(sea, 4) : pick(sea, 8);
  if (move === 0) {
    const a = aimAt(sea, f, 25);
    sea.warn(f, f, { shape: "fan", a, spread: 0.7, length: 40 }, 0.6, { tone: "gold", damage: 0 });
    yield* windUp(f, 0.6 * sea.rules.warn);
    broadside(sea, f, a, 6, 0.6, 25);
    f.windup = 0;
    yield 0.4;
    // Then he is somewhere else
    yield* slash(sea, f, 1, false);
    yield* tired(f, 0.9);
  } else if (move === 1) {
    yield* slash(sea, f, p === 1 ? 2 : 3, true);
    yield* tired(f, 1.3);
  } else if (move === 2) {
    for (let k = 0; k < 5; k++) {
      const a = aimAt(sea, f, 27, 0.25 + k * 0.12);
      if (!k) {
        sea.warn(f, f, { shape: "line", a, length: 44 }, 0.45, { tone: "gold", damage: 0 });
        yield* windUp(f, 0.45 * sea.rules.warn);
      }
      sea.shoot(f, along(f, a, 5), a, k % 2 ? "red" : "gold", 27);
      muzzle(sea, along(f, a, 5), a, k % 2 === 0);
      yield 0.24;
    }
    f.windup = 0;
    yield* tired(f, 0.8);
  } else if (move === 3) {
    // Foxfire: two spirals that cross, always with a way through
    m.mode = "hold";
    sea.warn(f, f, { shape: "circle", r: 8 }, 0.85, { damage: 1 });
    yield* windUp(f, 0.85 * sea.rules.warn);
    const start = sea.random() * TAU;
    for (let i = 0; i < 30; i++) {
      for (let k = 0; k < 3; k++) {
        const a = start + i * 0.17 + (k * TAU) / 3;
        const b = start - i * 0.11 + (k * TAU) / 3 + 0.5;
        sea.shoot(f, along(f, a, 4), a, "ember", 17, { life: 3.6 });
        if (i % 3 === 0) sea.shoot(f, along(f, b, 4), b, "gold", 14, { life: 4 });
      }
      yield 0.12;
    }
    yield* tired(f, 2);
  } else if (move === 4) {
    // Fox tails: nine lanes, in threes
    m.mode = "hold";
    const a = angleTo(f, sea.hero);
    for (let k = 0; k < 3; k++) {
      for (const i of [-3, 0, 3]) {
        const b = a + (i + k - 1) * 0.27;
        sea.warn(f, f, { shape: "lane", a: b, length: 60, width: 5 }, 0.9, { land: () => sea.emit({ type: "crack", a: b, length: 60, x: f.x, y: f.y }) });
      }
      f.windup = 1;
      yield 0.6;
    }
    yield 0.6;
    yield* tired(f, 1.5);
  } else if (move === 5) {
    for (let k = 0; k < 7; k++) {
      shell(sea, f, k % 2 ? along(sea.hero, sea.random() * TAU, 8) : lead(sea, 1, 0.8), 5, 1);
      if (k % 3 === 2) {
        const a = aimAt(sea, f, 25);
        for (const s of [-0.16, 0, 0.16]) sea.shoot(f, along(f, a, 5), a + s, "gold", 25);
        muzzle(sea, along(f, a, 5), a, true, true);
      }
      yield 0.3;
    }
    yield 0.6;
    yield* tired(f, 1.2);
  } else if (move === 6) {
    yield* slash(sea, f, 2, false);
    ring(sea, f, 24, 17, { start: angleTo(f, sea.hero) + 0.2, gap: 4, width: 2, gold: (i) => i % 6 === 3 });
    yield 0.6;
    ring(sea, f, 24, 17, { start: angleTo(f, sea.hero) - 0.2, gap: 4, width: 2, gold: (i) => i % 6 === 3 });
    yield* tired(f, 1.6);
  } else {
    yield* conqueror(sea, f, 2);
    yield* tired(f, 1.6);
  }
  // Stay in the ring
  if (dist(f, ARENA) > ARENA.r - 12) f.a += turnTo(f.a, angleTo(f, ARENA)) * 0.6;
  yield 0.2;
}

export function bossScript(sea: Sea, f: Actor): Script {
  switch (f.kind) {
    case "axehand": return axehand(sea, f);
    case "gatekeeper": return gatekeeper(sea, f);
    case "admiral": return admiral(sea, f);
    default: return reynard(sea, f);
  }
}
