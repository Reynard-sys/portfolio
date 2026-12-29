import type { Part } from "./joints";
import { world, type Point } from "./world";
import type { Foe } from "./foes";
import { bodies, stagger } from "./foes";
import type { Run } from "./run";

/** Everything loose in the air or on the floor that can hurt somebody. */
export type Bolt = Point & {
  /**
   * shot flies, blob arcs and leaves a pool, chloro bursts into gas, wave and wheel run along
   * the floor, axe comes back, rock falls. The rest are the hero's own techniques.
   */
  kind:
    | "shot" | "blob" | "pool" | "chloro" | "gas" | "wave" | "wheel" | "axe" | "rock" | "shade" | "wreckage"
    | "fist" | "gatling" | "hiken" | "firefly" | "pillar" | "crescent" | "beam" | "magatama" | "bird" | "partisan" | "vortex" | "debris";
  dx: number;
  dy: number;
  life: number;
  /** Seconds since it was made, and how long it began with. */
  age: number;
  span: number;
  r: number;
  h: number;
  color: string;
  friendly: boolean;
  fire: boolean;
  pool: boolean;
  parry: boolean;
  element: boolean;
  grav: number;
  /** Harmless until this many seconds have passed. The floor or ceiling shows it coming. */
  delay: number;
  floor: number;
  /** What a friendly blow is worth, in strikes, and whether it goes through. */
  power: number;
  pierce: boolean;
  /** Caught in a Black Hole and on its way in. */
  eaten?: boolean;
  owner?: Foe;
  /** The part of its owner it comes out of. Where it can hurt is unchanged: only the drawing starts there. */
  part?: Part;
  hit: Set<Foe>;
};

export type Shot = Pick<Bolt, "kind" | "x" | "y" | "dx" | "dy" | "r" | "color" | "life"> & Partial<Bolt>;

const dt = 1 / 60;
const inside = (g: Run, x: number, y: number, w: number, h: number) =>
  Math.abs(g.x - x) < w + 12 && g.y > y - h && g.y - 58 < y + h;

export function makeBolt(s: Shot): Bolt {
  return {
    age: 0, span: s.life, h: s.r, friendly: false, fire: false, pool: s.kind === "pool" || s.kind === "gas", parry: true,
    element: false, grav: 0, delay: 0, floor: 1e9, power: 1.5, pierce: false, hit: new Set(), ...s,
  };
}

function gas(g: Run, b: Bolt) {
  g.shoot({ kind: "gas", x: b.x, y: b.y, dx: 0, dy: -10, r: 92, color: "#7fb4e8", life: 2.2, parry: false, element: true });
  g.spawnBurst(b.x, b.y, 16, "#a8d8ff", { speed: 240, up: 40, kind: "silk", gravity: 60, life: 0.5 });
  g.cue("crystal");
}

export function stepShots(g: Run) {
  // Techniques may add to the list while it is walked, so walk what was there
  for (const b of [...g.bolts]) {
    b.age += dt;
    b.life -= dt;
    if (b.age < b.delay) {
      if (b.kind === "rock" && g.tickCount % 7 === 0)
        g.spawnBurst(b.x, b.y + 12, 2, "#cdb9a8", { speed: 30, up: -30, size: 2.6, life: 0.7, kind: "dust", gravity: 500 });
      continue;
    }
    if (b.kind === "rock" && !b.friendly) b.dy = Math.min(900, b.dy + 2100 * dt);
    if (b.kind === "axe") {
      // Out, a hang in the air, and home to the hand that threw it
      const home = b.owner && b.owner.hp > 0 ? b.owner : undefined;
      b.dx += Math.sign((home?.x ?? b.x) - b.x) * 900 * dt;
      if (home && b.age > 0.5 && Math.abs(home.x - b.x) < 46) b.life = 0;
    }
    if (b.kind === "chloro") b.dx *= 0.992;
    if (b.kind === "gas") {
      b.dx *= 0.97;
      b.dy *= 0.98;
    }
    b.dy += b.grav * dt;
    b.x += b.dx * dt;
    b.y += b.dy * dt;

    const grounded = b.kind === "pool" || b.kind === "wave" || b.kind === "wheel" || b.kind === "gas" || b.kind === "pillar" || b.kind === "vortex";
    const cast = b.kind === "shade" || b.kind === "wreckage";
    if ((cast || b.kind === "rock" || b.kind === "blob" || b.kind === "chloro" || b.kind === "firefly") && b.y >= b.floor - 8) {
      b.life = 0;
      if (b.kind === "rock" || b.kind === "wreckage") g.thud(b.x, b.floor, 9, 0.12);
      else if (b.kind === "chloro") gas(g, b);
      else if (b.kind === "blob")
        g.shoot({ kind: "pool", x: b.x, y: b.floor - 6, dx: 0, dy: 0, r: 40, color: b.color, life: 1.9, parry: false, element: true });
      continue;
    }
    // A shot bursts on stone. What lies or runs on the floor is left alone.
    if (!grounded && b.life > 0 && world.solids.some((s) => b.x > s.x && b.x < s.x + s.w && b.y > s.y + 4 && b.y < s.y + s.h - 4 && g.solidActive(s))) {
      b.life = 0;
      if (b.kind === "chloro") gas(g, b);
      else {
        g.spawnBurst(b.x - Math.sign(b.dx) * 8, b.y, 10, b.color, { speed: 230, up: 60, kind: "spark" });
        g.cue("clink");
      }
      continue;
    }
    if (b.kind === "chloro" && !b.friendly && b.life <= 0) gas(g, b);
    if (b.eaten) continue;
    if (b.friendly) {
      for (const e of g.enemies) {
        if (b.hit.has(e) || e.hp <= 0 || e.act === "dying") continue;
        const body = bodies[e.kind];
        const w = b.kind === "pillar" || b.kind === "bird" ? b.r : b.r * 0.9;
        if (Math.abs(e.x - b.x) > w + body.w || b.y - b.h > e.y || b.y + b.h < e.y - body.h) continue;
        b.hit.add(e);
        g.hit(e, g.power * b.power, false, Math.sign(b.dx) || Math.sign(e.x - b.x) || 1, true);
        if (b.kind === "bird" || b.kind === "partisan") e.slow = Math.max(e.slow, 2.6);
        if (b.fire) e.burn = Math.max(e.burn, 2.4);
        if (!b.pierce) b.life = 0;
      }
      // Two techniques meeting in the air cancel out
      if (b.kind !== "pillar")
        for (const o of g.bolts)
          if (!o.friendly && o.life > 0 && !o.pool && o.parry && Math.abs(o.x - b.x) < b.r + o.r && Math.abs(o.y - b.y) < b.h + o.r) {
            o.life = 0;
            g.spawnBurst(o.x, o.y, 9, o.color, { speed: 220, up: 40, kind: "spark" });
          }
      continue;
    }
    const w = b.kind === "pool" ? b.r * 0.86 : b.kind === "gas" ? b.r * 0.74 : b.r;
    const h = b.kind === "pool" ? 12 : b.kind === "wave" ? 0 : b.kind === "gas" ? b.r * 0.6 : b.h;
    const touching = b.kind === "wave" ? Math.abs(g.x - b.x) < b.r + 6 && g.y > b.y - b.h && g.y <= b.y + 8 : inside(g, b.x, b.y, w - 8, h);
    // Venom spreads before it burns and fades before it vanishes. Either way there is time to step off.
    if (!touching || (b.pool && b.life < 0.3) || (b.kind === "pool" && b.age < b.delay + 0.42)) continue;
    if (g.parry > 0 && b.parry) {
      b.friendly = true;
      b.hit.clear();
      b.power = 2;
      b.life = Math.max(b.life, 0.9);
      b.grav = 0;
      const speed = Math.max(520, Math.hypot(b.dx, b.dy) * 1.35);
      const to = b.owner ?? g.enemies.reduce<Foe | undefined>((a, e) => (!a || Math.hypot(e.x - g.x, e.y - g.y) < Math.hypot(a.x - g.x, a.y - g.y) ? e : a), undefined);
      const a = to && Math.hypot(to.x - b.x, to.y - b.y) < 900 ? Math.atan2(to.y - 40 - b.y, to.x - b.x) : g.face > 0 ? 0 : Math.PI;
      b.dx = Math.cos(a) * speed;
      b.dy = Math.sin(a) * speed;
      g.deflect(b.x, b.y);
    } else {
      const before = g.hp;
      g.damage(1, b.element, false, b.dx ? g.x - b.dx : b.x, b.kind === "pool" || b.kind === "gas" ? "passive" : "strike");
      if (g.hp < before && (cast || b.kind === "shot" || b.kind === "blob")) b.life = 0;
      if (b.kind === "chloro") b.life = 0;
    }
  }
  // Never more floor denied than there is floor to stand on
  const pools = g.bolts.filter((b) => b.kind === "pool" && !b.friendly && b.life > 0.3);
  const most = g.enemies.some((e) => e.kind === "demon") ? 3 : 6;
  for (const b of pools.slice(0, Math.max(0, pools.length - most))) b.life = 0.3;
  g.bolts = g.bolts.filter((b) => b.life > 0);
}

/** A strike can bat a bubble or a thrown axe aside. */
export function strikeShots(g: Run, x0: number, y0: number, x1: number, y1: number) {
  for (const b of g.bolts) {
    if (b.friendly || b.pool || !b.parry || b.life <= 0 || b.age < b.delay) continue;
    if (b.x + b.r < x0 || b.x - b.r > x1 || b.y + b.h < y0 || b.y - b.h > y1) continue;
    if (b.kind === "chloro") {
      b.life = 0;
      g.spawnBurst(b.x, b.y, 14, "#a8d8ff", { speed: 260, up: 40, kind: "silk", gravity: 60 });
      g.cue("crystal");
    } else if (b.kind === "axe") {
      b.dx = Math.sign(b.x - g.x || 1) * 420;
      g.deflect(b.x, b.y);
    } else {
      b.life = 0;
      g.spawnBurst(b.x, b.y, 8, b.color, { speed: 210, up: 40, kind: "spark" });
      g.cue("clink");
    }
    g.gain(0.4);
  }
}

export { stagger };
