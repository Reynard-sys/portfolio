import type { Run } from "./run";
import { clamp, leap, roll, setAct, wave, type Foe, type Move } from "./foes";
import { world } from "./world";

/**
 * What the Undertow sends up: creatures it built from the things it drowned.
 *
 * Each one asks a single question. The Wickbearer asks about spacing, the Tollback about when to
 * leave the ground, the Siltmaw about standing still and the Veilray about looking up. The
 * Tallyman asks all four.
 */

const INK = "#5fe0d0";
const AMBER = "#ffb84d";
const floorAt = (e: Foe) => e.base.y;
const reach = (e: Foe): readonly [number, number] => {
  const a = e.arenaId ? world.arenaById[e.arenaId] : undefined;
  return a ? [a.x + 60, a.x + a.w - 60] : [e.lo, e.hi];
};

/** A lob that lands where the target stood. */
function lob(e: Foe, g: Run, x: number, y: number, toX: number, time: number, color: string, r = 11) {
  const grav = 1500;
  g.shoot({
    kind: "shot", x, y, r, color, grav, life: time + 0.25, parry: true, owner: e, floor: floorAt(e),
    dx: (toX - x) / time, dy: (floorAt(e) - 16 - y) / time - (grav * time) / 2,
  });
}

export const wick: Record<string, Move> = {
  // The hooked pole reaches further than any sword. Step inside it.
  hook: {
    clip: "sweep", wind: 0.52, live: 0.16, rest: 0.62, near: [70, 190], weight: 3, parry: true, track: 0.65,
    boxes: () => [[34, -56, 158, -10]],
    onLive: (e) => void (e.vx = e.face * 210),
    during: (e) => void (e.beat === "live" && (e.vx *= 0.88)),
  },
  shove: {
    clip: "thrust", wind: 0.36, live: 0.12, rest: 0.5, near: [0, 84], weight: 2.4, parry: true, track: 0.5,
    boxes: () => [[0, -72, 72, -14]],
    onLive: (e) => void (e.vx = e.face * 260),
    during: (e) => void (e.beat === "live" && (e.vx *= 0.84)),
  },
  ember: {
    clip: "cast", wind: 0.62, live: 0.12, rest: 0.8, near: [170, 440], weight: 2, track: 0.75,
    onLive: (e, g) => lob(e, g, e.x + e.face * 30, e.y - 86, g.x + g.vx * 0.12, 0.66, AMBER),
  },
};

export const toll: Record<string, Move> = {
  pinch: {
    clip: "thrust", wind: 0.44, live: 0.18, rest: 0.6, near: [0, 150], weight: 3, parry: true, track: 0.6,
    boxes: () => [[10, -46, 104, -6]],
    onLive: (e) => void (e.vx = e.face * 460),
    during: (e) => void (e.beat === "live" && (e.vx *= 0.87)),
  },
  // Pulls its legs in and rings. The shell turns blades, and the note runs both ways along the floor.
  peal: {
    clip: "swell", wind: 0.66, live: 0.3, rest: 0.95, near: [0, 320], weight: 2.2, track: 0, guard: true,
    onLive: (e, g) => {
      wave(e, g, 1, 330, 1, 34, AMBER);
      wave(e, g, -1, 330, 1, 34, AMBER);
      g.ring(e.x, e.y - 40, AMBER, 150);
      g.addTrauma(0.22);
      g.cue("guard");
    },
  },
};

export const silt: Record<string, Move> = {
  // It swims to a spot under you, stops there, and only then comes up.
  erupt: {
    clip: "rise", wind: 0.8, live: 0.3, rest: 0.95, near: [0, 420], weight: 3, parry: false, track: 0.7,
    boxes: (_e, u) => (u < 0.75 ? [[-26, -132, 26, 0]] : []),
    during: (e, g, u) => {
      if (e.beat !== "wind") return;
      const [lo, hi] = reach(e);
      e.vx = u < 0.62 ? clamp((clamp(g.x, lo, hi) - e.x) * 7, -430, 430) : 0;
      if (g.tickCount % 5 === 0) g.thud(e.x, floorAt(e), 2, u > 0.62 ? 0.08 : 0.02);
    },
    onLive: (e, g) => {
      e.vx = 0;
      g.thud(e.x, floorAt(e), 18, 0.32);
    },
  },
  spit: {
    clip: "shoot", wind: 0.56, live: 0.12, rest: 0.72, near: [190, 460], weight: 1.8, track: 0.7,
    onLive: (e, g) => lob(e, g, e.x + e.face * 18, e.y - 54, g.x, 0.58, "#9fd48a", 12),
  },
};

export const veil: Record<string, Move> = {
  glide: {
    clip: "swoop", wind: 0.46, live: 0.8, rest: 0.55, near: [60, 340], weight: 3, parry: true, track: 0.8,
    boxes: () => [[-34, -30, 36, 2]],
    onLive: (e, g) => {
      e.mark = clamp(g.y - 16, e.base.y - 60, e.base.y + 240);
      e.count = e.y;
      e.vx = e.face * clamp(Math.abs(g.x - e.x) * 2.3, 280, 540);
    },
    during: (e, _g, u) => {
      if (e.beat !== "live") return;
      e.y = e.count + (e.mark - e.count) * Math.sin(u * Math.PI);
      e.vy = 0;
    },
  },
  // Three spines in a fan. The gap between them is wider than you are.
  spines: {
    clip: "shoot", wind: 0.7, live: 0.1, rest: 0.85, near: [120, 460], weight: 2, track: 0.7,
    onWind: (_e, g) => g.cue("parryGlint"),
    during: (e, g, u) => {
      if (e.beat === "wind" && u < 0.7) e.mark = Math.atan2(g.y - 34 - (e.y - 12), g.x - e.x);
    },
    onLive: (e, g) => {
      for (const s of [-0.34, 0, 0.34])
        g.shoot({ kind: "shot", x: e.x + Math.cos(e.mark + s) * 22, y: e.y - 12 + Math.sin(e.mark + s) * 22,
          dx: Math.cos(e.mark + s) * 430, dy: Math.sin(e.mark + s) * 430, r: 7, color: INK, life: 1.3, parry: true });
      e.vx = -Math.cos(e.mark) * 160;
    },
  },
};

/** Beads off the rack. Dust shows where each will land. */
function beads(e: Foe, g: Run, n: number, gap: number) {
  const [lo, hi] = reach(e);
  for (let i = 0; i < n; i++) {
    const x = clamp(g.x + (i - (n - 1) / 2) * gap, lo, hi);
    g.shoot({ kind: "rock", x, y: floorAt(e) - 440, dx: 0, dy: 0, r: 18, color: AMBER, life: 2, delay: 0.62 + i * 0.13, floor: floorAt(e), parry: false });
  }
}

export const tally: Record<string, Move> = {
  roar: {
    clip: "roar", wind: 0.5, live: 0.9, rest: 0.35, weight: 0, track: 1,
    onLive: (e, g) => {
      g.cue("roar");
      g.addTrauma(0.7);
      g.ring(e.x, e.y - 130, AMBER, 340);
    },
    during: (e, g) => {
      if (e.beat === "live" && g.tickCount % 16 === 0) g.ring(e.x, e.y - 130, INK, 300);
    },
  },
  // The long quill, low and wide. Jump it, or stand inside its arc.
  strikeout: {
    clip: "sweep", wind: 0.58, live: 0.18, rest: 0.74, near: [40, 250], weight: 3, parry: true, track: 0.66,
    boxes: () => [[20, -62, 196, -6]],
    onLive: (e) => void (e.vx = e.face * 330),
    during: (e) => void (e.beat === "live" && (e.vx *= 0.9)),
    then: (e) => (e.phase > 1 && e.recent.at(-1) === "strikeout" && roll() < 0.6 ? "underline" : undefined),
  },
  underline: {
    clip: "thrust", wind: 0.4, live: 0.16, rest: 0.8, near: [0, 230], weight: 1.8, parry: true, track: 0.7,
    boxes: () => [[10, -98, 172, -52]],
    onLive: (e) => void (e.vx = e.face * 520),
    during: (e) => void (e.beat === "live" && (e.vx *= 0.88)),
  },
  // Crowd his desk and he sweeps you off it
  dismiss: {
    clip: "thrust", wind: 0.34, live: 0.16, rest: 0.7, near: [0, 130], parry: true, track: 0.7,
    weight: (e) => (e.poise > 5 ? 40 : 0.4),
    boxes: () => [[-24, -120, 128, -4]],
    onLive: (e, g) => {
      e.vx = e.face * 200;
      if (Math.abs(g.x - e.x) < 150 && g.y > e.y - 130 && !g.dash && g.parry <= 0) (g.vx = e.face * 320), (g.recoil = Math.max(g.recoil, 0.18));
    },
    during: (e) => void (e.beat === "live" && (e.vx *= 0.86)),
  },
  tolling: {
    clip: "overhead", wind: 0.72, live: 0.16, rest: 0.92, near: [0, 210], weight: 2.2, parry: true, track: 0.55,
    boxes: () => [[-10, -150, 118, 0]],
    onLive: (e, g) => {
      g.thud(e.x + e.face * 84, floorAt(e), 20);
      wave(e, g, e.face, 400, 1.15, 44, AMBER);
      if (e.phase > 1) wave(e, g, -e.face, 400, 1.15, 44, AMBER);
    },
  },
  count: {
    clip: "command", wind: 0.6, live: 0.24, rest: 0.95, near: [150, 900], weight: 2, track: 1,
    onLive: (e, g) => beads(e, g, e.phase > 1 ? 5 : 3, e.phase > 1 ? 112 : 132),
  },
  // Folds into the ledger and comes down on the last line you wrote
  blot: {
    clip: "leap", wind: 0.56, live: 0.78, rest: 0.95, near: [190, 760], weight: 2.2, from: 2, track: 0.92,
    boxes: (_e, u) => (u > 0.5 ? [[-46, -120, 58, 0]] : []),
    onLive: (e, g) => leap(e, clamp(g.x - e.x, -600, 600), 0.78),
    onRest: (e, g) => {
      g.thud(e.x, floorAt(e), 26, 0.5);
      wave(e, g, 1, 430, 1.1, 44, INK);
      wave(e, g, -1, 430, 1.1, 44, INK);
    },
  },
};

export const tallyRule = {
  keep: () => 170,
  pause: (e: Foe) => (e.phase > 1 ? 0.3 : 0.5) + roll() * 0.15,
  tick: (e: Foe, g: Run) => {
    if (e.phase !== 1 || e.hp <= 0 || e.hp > e.max * 0.55 || e.y < e.base.y - 2) return;
    if (["stagger", "stun", "down", "rise", "intro"].includes(e.act)) return;
    e.phase = 2;
    e.vx = 0;
    e.recent = [];
    setAct(e, "roar", 0.5);
    g.shout(e, "The count is short.");
  },
};
