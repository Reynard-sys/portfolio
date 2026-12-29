import { reels } from "./frames";
import { world, type Kind } from "./world";
import type { Run } from "./run";
import { clamp, helpless, leap, roll, setAct, stagger, stepHeads, useMove, wave, type Box, type Foe, type Head, type Move } from "./foes";

/**
 * The keepers of Impel Down, fighting the way they do in the story.
 *
 * Blugori hack and stampede. Minotaurus is far too fast for his size and gets straight back up.
 * Hannyabal twirls Kessui until it burns, and refuses to fall. Magellan hardly moves: the venom
 * does the chasing. Purple is liquid, blue is gas, and red must never be touched.
 */

type Rule = {
  /** Distance it likes to hold. */
  keep?: (e: Foe) => number;
  /** Breath between moves. */
  pause?: (e: Foe) => number;
  tick?: (e: Foe, g: Run, t: number) => void;
  wall?: (e: Foe, g: Run) => void;
  /** True if it will not stay down. */
  refuse?: (e: Foe, g: Run) => boolean;
};

const purple = "#a951e8";
const red = "#ff3048";
/** In his last form everything that runs off him is crimson. */
const venomOf = (e: Foe) => (e.kind === "demon" && e.phase > 2 ? red : purple);
const floorAt = (e: Foe) => e.base.y;
const middle = (e: Foe) => {
  const a = world.arenaById[e.arenaId ?? ""];
  return a ? a.x + a.w / 2 : e.base.x;
};

/** Changes phase once, with a roar that also gives the player a breath. */
function phase(e: Foe, g: Run, to: number, at: number, line: string) {
  if (e.phase !== to - 1 || e.hp > e.max * at || e.hp <= 0) return;
  if (e.act === "stagger" || e.act === "stun" || e.act === "down" || e.act === "rise" || e.y < e.base.y - 2) return;
  if (keeperMoves[e.kind]?.[e.act] && e.beat === "rest" && e.clock < e.span * 0.65) return;
  e.phase = to;
  e.heads = [];
  e.vx = 0;
  e.recent = [];
  setAct(e, "roar", 0.42);
  g.shout(e, line);
}

const roar: Move = {
  clip: "roar", wind: 0.42, live: 0.95, rest: 0.3, weight: 0, track: 1,
  onLive: (e, g) => {
    g.cue("roar");
    g.addTrauma(0.75);
    g.ring(e.x, e.y - 90, "#ffe7c4", 360);
  },
  during: (e, g) => {
    if (e.beat === "live" && g.tickCount % 14 === 0) {
      g.ring(e.x + e.face * 20, e.y - 96, "#ffe7c4", 300);
      g.addTrauma(0.16);
    }
  },
};

/** Draw a grounded target into a low strike. Lock the side before the pull
 * starts so jumping or dashing past the attacker always beats it. */
const pullSlam: Move = {
  call: "Black Vortex!", weight: 3,
  clip: "overhead", wind: 0.81, live: 0.14, rest: 0.88, near: [120, 390], track: 0.35,
  boxes: () => [[28, -58, 162, 0]],
  during: (e, g, u) => {
    if (e.beat !== "wind" || u < 0.35) return;
    const gap = (g.x - e.x) * e.face;
    // Use normal player movement and wall collision. Ease off before body contact.
    if (gap <= 94 || gap > 410 || !g.onGround || g.dash || g.claw || g.soar > 0 || g.invuln > 0) return;
    g.vx = -e.face * Math.min(660, (gap - 94) * 14);
  },
  onLive: (e, g) => {
    const x = e.x + e.face * 95;
    g.thud(x, floorAt(e), 22, 0.5);
    g.ring(x, floorAt(e) - 8, "#b59ee9", 68);
  },
};

/** Loose stone from the ceiling. The dust falls first and shows where. */
function rockfall(g: Run, x: number, floor: number, delay: number) {
  g.shoot({ kind: "rock", x, y: floor - 470, dx: 0, dy: 0, r: 20, color: "#b9a08c", life: delay + 1.1, delay, floor, parry: false });
}

function rearHeads(e: Foe, g: Run, lanes: Head["lane"][], opts: { rear?: number; step?: number; red?: boolean; hold?: number; lead?: number } = {}) {
  const rear = opts.rear ?? 0.62;
  const step = opts.step ?? 0.3;
  // Low and mid are jumped, high is let pass. There is always time to land before the other answer is due.
  let due = 0;
  lanes.forEach((lane, i) => {
    if (i) due += lanes[i - 1] === "high" ? step + 0.26 : lane === "high" ? 0.74 : step + 0.48;
    const fromX = e.x - e.face * (16 - i * 14);
    const fromY = e.y - 128 - (i === 1 ? 34 : i === 2 ? 8 : 0);
    const reach = clamp(Math.abs(g.x + g.vx * (opts.lead ?? 0.12) - e.x), 150, 470);
    e.heads.push({
      i, lane, age: -due, rear, lunge: 0.2, hold: 0.16, x: fromX, y: fromY, fromX, fromY,
      toX: e.x + e.face * (reach + (lane === "low" ? 0 : lane === "mid" ? 24 : 70)),
      toY: floorAt(e) - (lane === "low" ? 24 : lane === "mid" ? 62 : 168),
      bitten: false, red: opts.red ?? false,
    });
  });
  // Heads use real time. Recovery starts when the last jaw closes.
  e.span = due + rear + 0.36;
}

/** The answer to anyone living on a keeper's head: it comes up to meet them. Steer or dash off to the side. */
const swat = (clip: Move["clip"], up: number, box: Box, rest: number, wind = 0.4): Move => ({
  clip, wind, live: 0.3, rest, weight: 0, track: 1,
  boxes: (e) => (e.vy <= 60 ? [box] : []),
  onLive: (e, g) => {
    e.vx = clamp((g.x - e.x) * 1.6, -160, 160);
    e.vy = -up;
    g.spawnBurst(e.x, e.y, 12, "#e4d3b4", { speed: 240, up: 60, kind: "dust" });
  },
  onRest: (e, g) => void (e.vx *= 0.3, e.y >= e.base.y - 1 && g.thud(e.x, floorAt(e), 14)),
});

// ---------------------------------------------------------------------------
// Blugori Alpha · the first real fight. Three honest moves and a long rest after each.
// ---------------------------------------------------------------------------
const alpha: Record<string, Move> = {
  roar,
  swat: swat("leap", 1080, [-66, -214, 78, -40], 0.7),
  // Crowded, it whirls the axe right round. There is no dash yet when you meet it, so there is time to walk out.
  whirl: {
    clip: "spin", wind: 0.64, live: 0.5, rest: 0.8, weight: 0, track: 0.3, parry: true, guard: true,
    boxes: () => [[-102, -96, 102, -14]],
    during: (e) => void (e.beat === "live" && (e.vx = e.face * 110)),
    onWind: (e) => void (e.vx = 0),
    onLive: (e, g) => void ((e.crowded = 0), g.thud(e.x, floorAt(e), 14)),
  },
  chop: {
    clip: "overhead", wind: 0.72, live: 0.14, rest: 0.86, near: [0, 190], weight: 3, parry: true, track: 0.62,
    boxes: () => [[-6, -160, 132, 0]],
    onLive: (e, g) => {
      e.vx = 0;
      g.thud(e.x + e.face * 108, floorAt(e), 20);
      wave(e, g, e.face, 390, 1.1);
      if (e.phase > 1) wave(e, g, -e.face, 390, 1.1);
    },
    // Angry, it hacks again before you have finished backing off
    then: (e) => (e.phase > 1 && e.recent.filter((m) => m === "chop").length < 2 && roll() < 0.5 ? "reap" : undefined),
  },
  reap: {
    clip: "sweep", wind: 0.54, live: 0.2, rest: 0.72, near: [0, 220], weight: 2.4, parry: true, track: 0.7,
    boxes: () => [[-30, -78, 142, -14]],
    onLive: (e) => void (e.vx = e.face * 420),
    during: (e) => void (e.beat === "live" && (e.vx *= 0.9)),
  },
  stampede: {
    clip: "charge", wind: 0.7, live: 1.5, rest: 0.55, near: [190, 1200], weight: 2.6, track: 0.7,
    boxes: () => [[-20, -92, 62, 0]],
    onLive: (e) => void (e.vx = e.face * 540),
    during: (e, g) => {
      if (e.beat !== "live") return;
      e.vx = e.face * 540;
      if (g.tickCount % 6 === 0) g.thud(e.x - e.face * 20, floorAt(e), 3, 0.05);
    },
  },
  crash: {
    clip: "leap", wind: 0.58, live: 0.74, rest: 0.9, near: [120, 700], weight: 2.4, from: 2, track: 0.92,
    boxes: (_e, u) => (u > 0.5 ? [[-34, -130, 74, 0]] : []),
    onLive: (e, g) => leap(e, clamp(g.x - e.x - e.face * 30, -560, 560), 0.74),
    onRest: (e, g) => {
      g.thud(e.x + e.face * 40, floorAt(e), 26);
      wave(e, g, 1, 430, 1.2);
      wave(e, g, -1, 430, 1.2);
      for (const side of [-1, 1]) rockfall(g, g.x + side * 155, floorAt(e), 0.85);
    },
  },
  hurl: {
    parryShot: true, clip: "sweep", wind: 0.62, live: 0.16, rest: 1.05, near: [260, 900], weight: 2, from: 2, track: 0.85,
    onLive: (e, g) =>
      g.shoot({ kind: "axe", part: "hand", x: e.x + e.face * 50, y: e.y - 40, dx: e.face * 640, dy: 0, r: 30, color: "#e5e9f2", life: 1.9, parry: true, owner: e }),
  },
};

// ---------------------------------------------------------------------------
// Minotaurus · speed first. He closes the gap before you have finished reading him.
// ---------------------------------------------------------------------------
const bull: Record<string, Move> = {
  roar,
  swat: swat("rise", 760, [-64, -232, 104, -60], 0.7, 0.38),
  blink: {
    clip: "charge", wind: 0.38, live: 0.3, rest: 0.1, near: [130, 1200], weight: 3, track: 0.9,
    onLive: (e, g) => {
      // He pulls up right in front of you, club already back
      const stop = clamp(Math.abs(g.x - e.x) - 92, 60, 620);
      e.vx = (e.face * stop) / 0.3;
      g.spawnBurst(e.x, e.y, 12, "#e4d3b4", { speed: 240, up: 60, kind: "dust" });
    },
    then: (e, g) => (Math.abs(g.y - e.y) > 90 ? "uppercut" : roll() < 0.6 ? "homer" : "pound"),
  },
  homer: {
    clip: "sweep", wind: 0.44, live: 0.16, rest: 0.95, near: [0, 190], weight: 2.6, parry: true, track: 0.55, damage: 1,
    boxes: () => [[-40, -88, 150, -12]],
    onLive: (e) => void (e.vx = e.face * 260),
    during: (e) => void (e.beat === "live" && (e.vx *= 0.9)),
    then: (e) => (e.phase > 1 && e.recent.at(-2) !== "homer" ? "back" : undefined),
  },
  back: {
    clip: "sweep", wind: 0.44, live: 0.16, rest: 1, weight: 0, parry: true, track: 0.55,
    boxes: () => [[-40, -88, 150, -12]],
    onLive: (e) => void (e.vx = e.face * 300),
    during: (e) => void (e.beat === "live" && (e.vx *= 0.9)),
    then: () => (roll() < 0.6 ? "pound" : undefined),
  },
  pound: {
    clip: "overhead", wind: 0.62, live: 0.14, damage: 2, rest: 1.2, near: [0, 230], weight: 2.4, parry: true, track: 0.6,
    boxes: () => [[-10, -176, 138, 0]],
    onLive: (e, g) => {
      e.vx = 0;
      g.thud(e.x + e.face * 104, floorAt(e), 28);
      // One slow, tall wave to begin with. Angry, he sends a quick one each way.
      if (e.phase < 2) wave(e, g, e.face, 300, 1.7, 70);
      else for (const d of [1, -1] as const) wave(e, g, d, 470, 1.3);
      if (e.phase > 1) for (let i = 0; i < 4; i++) rockfall(g, e.x + e.face * (130 + i * 120), floorAt(e), 0.3 + i * 0.13);
    },
  },
  uppercut: {
    clip: "rise", wind: 0.48, live: 0.2, rest: 0.95, near: [0, 185], parry: true, track: 0.7,
    weight: (e, g) => (g.y < e.y - 90 ? 3.4 : 1.6),
    onLive: (e) => void (e.vx = e.face * 360),
    onRest: (e) => void (e.vx = 0),
    boxes: (_e, u) => [[-18, -110 - 122 * u, 104, -24 - 64 * u]],
  },
  stampede: {
    clip: "charge", wind: 0.66, live: 1.4, rest: 0.35, near: [150, 1200], weight: 2.2, from: 2, track: 0.75,
    onWind: (e) => void (e.count = 0),
    boxes: () => [[-20, -96, 66, 0]],
    onLive: (e) => void (e.vx = e.face * 680),
    during: (e, g) => {
      if (e.beat !== "live") return;
      e.vx = e.face * 680;
      if (g.tickCount % 5 === 0) g.thud(e.x - e.face * 24, floorAt(e), 3, 0.05);
    },
  },
};

// ---------------------------------------------------------------------------
// Minorhinoceros · two maces and a horn. Slow feet, busy hands.
// ---------------------------------------------------------------------------
const rhino: Record<string, Move> = {
  roar,
  swat: swat("rise", 700, [-50, -226, 96, -60], 0.75),
  windmill: {
    clip: "drum", wind: 0.52, live: 1.0, rest: 0.85, near: [0, 260], weight: 3, parry: true, track: 0.9,
    boxes: (_e, u) => (Math.sin(u * Math.PI * 6) > -0.2 ? [[6, -112, 96, 0]] : []),
    during: (e, g, u) => {
      if (e.beat !== "live") return;
      e.vx = e.face * 135;
      const beat = Math.floor(u * 6);
      if (beat !== e.count) {
        e.count = beat;
        g.thud(e.x + e.face * 66, floorAt(e), 6, 0.14);
      }
    },
  },
  double: {
    clip: "overhead", wind: 0.7, live: 0.14, rest: 1, near: [0, 230], weight: 2, parry: true, track: 0.6,
    boxes: () => [[-10, -150, 120, 0]],
    onLive: (e, g) => {
      g.thud(e.x + e.face * 84, floorAt(e), 22);
      wave(e, g, e.face, 420, 1.2, 50);
    },
  },
  horn: {
    clip: "charge", wind: 0.78, live: 1.5, rest: 0.4, near: [190, 1200], track: 0.7,
    weight: (e, g) => g.enemies.some((o) => o.kind === "hanny" && o.hp > 0 && (o.x - e.x) * (g.x - o.x) > 0) ? 9 : 2.6,
    boxes: () => [[-10, -96, 78, 0]],
    onLive: (e) => void (e.vx = e.face * 590),
    during: (e, g) => {
      if (e.beat !== "live") return;
      e.vx = e.face * 590;
      if (g.tickCount % 6 === 0) g.thud(e.x - e.face * 24, floorAt(e), 3, 0.05);
      // Step aside at the right moment and the beast runs down its own warden
      const boss = g.enemies.find((o) => o.kind === "hanny" && o.hp > 0 && o.act !== "stagger" && o.act !== "down" && o.act !== "rise" && Math.abs(o.x - e.x) < 60 && o.y >= o.base.y - 2);
      // Once in a while, and only for a player who was in its way a moment ago
      if (boss && g.time - e.rose > 7 && Math.abs(g.x - e.x) < 260) {
        e.rose = g.time;
        g.shout(boss, "Not ME, you oaf!");
        boss.hp -= 12;
        boss.flash = 0.13;
        if (boss.hp > 0) stagger(boss, g, 1.6, true);
        stagger(e, g, 1.4, true);
      }
    },
  },
};

// ---------------------------------------------------------------------------
// Hannyabal · Kessui has a blade at both ends, so his back is covered too.
// ---------------------------------------------------------------------------
const hanny: Record<string, Move> = {
  roar,
  swat: swat("rise", 820, [-50, -226, 84, -60], 0.7, 0.38),
  // Both blades at once, for anyone who will not give him room
  whirl: {
    clip: "spin", wind: 0.5, live: 0.45, rest: 0.8, weight: 0, track: 0.3, parry: true, guard: true, call: "Back! Get back!",
    boxes: () => [[-76, -106, 76, -6]],
    during: (e) => void (e.beat === "live" && (e.vx = e.face * 230)),
    onLive: (e, g) => void ((e.crowded = 0), g.thud(e.x, floorAt(e), 12)),
  },
  thrust: {
    clip: "thrust", wind: 0.48, live: 0.16, rest: 0.4, near: [60, 330], weight: 3, parry: true, track: 0.7,
    boxes: () => [[10, -74, 146, -30]],
    onLive: (e) => void (e.vx = e.face * 760),
    during: (e) => void (e.beat === "live" && (e.vx *= 0.86)),
    then: () => "flip",
  },
  // The shaft turns over: the rear blade catches anyone who dashed behind him
  flip: {
    clip: "sweep", wind: 0.46, live: 0.16, rest: 0.5, weight: 0, parry: true, track: 0,
    boxes: () => [[-132, -86, 124, -18]],
    then: (e) => (e.phase > 1 || roll() < 0.55 ? "cleave" : undefined),
  },
  cleave: {
    clip: "overhead", wind: 0.42, live: 0.13, rest: 0.9, near: [0, 150], weight: 1.4, parry: true, track: 0.6,
    boxes: () => [[-10, -172, 124, 0]],
    onLive: (e, g) => {
      g.thud(e.x + e.face * 90, floorAt(e), 14);
      if (e.phase > 1) wave(e, g, e.face, 520, 1, 46, "#ff9a45");
    },
  },
  // A quick jab from the hip that ends above him
  jab: {
    clip: "rise", wind: 0.38, live: 0.18, rest: 0.8, near: [0, 90], parry: true, track: 0.8,
    weight: (e, g) => (g.y < e.y - 90 ? 3.4 : 1.2),
    boxes: (_e, u) => [[-40, -220, 58, u < 0.5 ? -36 : -88]],
  },
  plunge: {
    clip: "plunge", wind: 0.4, live: 0.86, rest: 0.95, near: [120, 700], weight: 2.4, track: 1,
    call: "Straight to hell with you!",
    boxes: (e) => (e.vy > 0 ? [[-26, -96, 30, 8]] : []),
    onLive: (e) => void (e.vy = -1180),
    during: (e, g) => {
      if (e.beat !== "live") return;
      if (e.vy < -120) e.vx = clamp((g.x - e.x) * 5.4, -900, 900);
      else {
        e.vx *= 0.6;
        e.vy = Math.max(e.vy, e.vy > 30 ? 1250 : e.vy);
      }
    },
    onRest: (e, g) => {
      g.thud(e.x, floorAt(e), 18);
      if (e.phase > 1) for (const d of [1, -1] as const) wave(e, g, d, 450, 1, 40, "#ff9a45");
    },
  },
  // Friction lights the blades. Nothing gets through from the front, so come from above.
  wheel: {
    clip: "spin", wind: 0.7, live: 1.15, rest: 1.1, near: [80, 620], weight: 2, track: 0.95, guard: true, element: true,
    call: "Inferno Hell Wheel!",
    boxes: () => [[14, -82, 82, -6], [-82, -82, -14, -6]],
    during: (e, g, u) => {
      if (e.beat !== "live") return;
      e.vx = e.face * (170 + 60 * u);
      if (g.tickCount % 3 === 0)
        g.spawnBurst(e.x + e.face * 56, e.y - 58, 2, "#ff8b32", { speed: 210, up: 50, size: 5, life: 0.4, kind: "ember", gravity: -50 });
    },
    onRest: (e, g) => {
      if (e.phase < 2) return;
      g.shoot({ kind: "wheel", x: e.x + e.face * 60, y: floorAt(e) - 34, dx: e.face * 430, dy: 0, r: 34, color: "#ff8b32", life: 2.2, parry: false, element: true });
      g.shoot({ kind: "wheel", x: e.x - e.face * 60, y: floorAt(e) - 34, dx: -e.face * 430, dy: 0, r: 34, color: "#ff8b32", life: 2.2, parry: false, element: true });
    },
  },
};

// ---------------------------------------------------------------------------
// Magellan · he does not hurry. Read which venom it is, then where it is going.
// ---------------------------------------------------------------------------
const magellan: Record<string, Move> = {
  roar,
  // He does not look up. The dragons do: one where you are, one where you will run to.
  swat: {
    clip: "cast", wind: 0.38, live: 0.95, rest: 0.6, weight: 0, track: 1,
    onLive: (e, g) => {
      const aim = clamp(g.x + g.vx * 0.12, e.x - 120, e.x + 120);
      const side = Math.sign(g.vx) || -e.face;
      [aim, clamp(aim + side * 130, e.x - 190, e.x + 190)].forEach((x, i) =>
        e.heads.push({
          i, lane: "high", age: -i * 0.24, rear: 0.3, lunge: 0.16, hold: 0.16, x: e.x - e.face * 14, y: e.y - 128, fromX: e.x - e.face * 14, fromY: e.y - 128,
          toX: x, toY: Math.min(e.y - 236, Math.max(e.y - 330, g.y - 60)), bitten: false, red: e.kind === "demon" && e.phase > 2,
        }));
    },
  },
  // Venom sweats out of him when he is crowded. Blows slide off it, and then it bursts both ways.
  shed: {
    clip: "command", wind: 0.5, live: 0.3, rest: 0.95, weight: 0, track: 0.3, guard: true, element: true, call: "Keep your distance.",
    boxes: () => [[-132, -128, 132, 0]],
    during: (e, g) => {
      if (e.beat === "wind" && g.tickCount % 3 === 0)
        g.spawnBurst(e.x + (roll() - 0.5) * 70, e.y - 20 - roll() * 90, 2, venomOf(e), { speed: 90, up: 40, size: 5, life: 0.4, kind: "silk", gravity: 500 });
    },
    onLive: (e, g) => {
      e.crowded = 0;
      g.thud(e.x, floorAt(e), 22, 0.5);
      for (const d of [-1, 1]) {
        g.shoot({ kind: "gas", x: e.x + d * 66, y: e.y - 58, dx: d * 90, dy: -6, r: 78, color: venomOf(e), life: 0.8, parry: false, element: true });
        for (let i = 0; i < 2; i++)
          g.shoot({ kind: "pool", x: e.x + d * (62 + i * 78), y: floorAt(e) - 6, dx: 0, dy: 0, r: 44, color: venomOf(e), life: 1.7 - i * 0.4, delay: i * 0.1, parry: false, element: true });
      }
    },
  },
  hydra: {
    clip: "cast", wind: 0.42, live: 2.6, rest: 1.2, near: [120, 1200], weight: 3.2, track: 1, call: "Hydra!",
    onLive: (e, g) => {
      const sets: Head["lane"][][] = [["high", "mid", "low"], ["low", "high", "low"], ["mid", "low", "high"]];
      rearHeads(e, g, sets[Math.floor(roll() * sets.length)], { step: e.phase > 1 ? 0.32 : 0.42, rear: 0.68 });
    },
  },
  chloro: {
    parryShot: true, clip: "exhale", wind: 0.56, live: 0.12, rest: 0.9, near: [160, 1200], weight: 2.2, track: 0.9, call: "Chloro Ball!",
    onLive: (e, g) => {
      const n = e.phase > 1 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const a = Math.atan2(g.y - 40 - (e.y - 118), g.x - e.x) - i * e.face * 0.34;
        g.shoot({ kind: "chloro", owner: e, part: "jaw", x: e.x + e.face * 34, y: e.y - 118, dx: Math.cos(a) * 330, dy: Math.sin(a) * 330, r: 22, color: "#68b8ff", life: 1.8, parry: true, element: true, floor: floorAt(e) });
      }
    },
  },
  // Swollen like a pufferfish: blows bounce off, then the spit comes in a fan with gaps
  fugu: {
    parryShot: true, clip: "swell", wind: 0.74, live: 0.7, rest: 1.3, near: [0, 620], weight: 2, track: 1, guard: true, call: "Venom Fugu!",
    onWind: (e) => void (e.count = -1),
    during: (e, g, u) => {
      if (e.beat !== "live") return;
      const n = Math.floor(u * 5);
      if (n === e.count) return;
      e.count = n;
      const speed = 250 + n * 105;
      g.shoot({ kind: "blob", owner: e, part: "jaw", x: e.x + e.face * 34, y: e.y - 116, dx: e.face * speed, dy: -560 + n * 34, r: 15, color: venomOf(e), life: 3, grav: 1150, parry: true, element: true, floor: floorAt(e) });
      g.cue("guard");
    },
  },
  // He rides inside his own dragon and comes out of its mouth
  road: {
    clip: "slide", wind: 0.6, live: 0.62, rest: 0.95, near: [200, 450], weight: 2.2, track: 0.8, element: true, call: "Venom Road!",
    boxes: () => [[-34, -56, 70, 0]],
    onLive: (e, g) => {
      const a = world.arenaById[e.arenaId ?? ""];
      const past = clamp(g.x + e.face * 210, a ? a.x + 90 : g.x - 400, a ? a.x + a.w - 90 : g.x + 400);
      e.vx = (past - e.x) / 0.62;
    },
    during: (e, g) => {
      if (e.beat === "live" && g.tickCount % 10 === 0)
        g.shoot({ kind: "pool", x: e.x - e.face * 30, y: floorAt(e) - 6, dx: 0, dy: 0, r: 28, color: venomOf(e), life: 1.7, parry: false, element: true });
    },
    then: (e, g) => (Math.abs(g.x - e.x) < 190 ? "horns" : undefined),
  },
  // Horns off his head and over his fists. Stone melts where they land.
  horns: {
    parry: true, clip: "thrust", wind: 0.4, live: 0.16, rest: 0.34, near: [0, 160], weight: 2.8, track: 0.6,
    boxes: () => [[4, -112, 116, -30]],
    onLive: (e) => void (e.vx = e.face * 300),
    during: (e) => void (e.beat === "live" && (e.vx *= 0.88)),
    then: (e) => (e.recent.at(-2) === "horns" || roll() < 0.4 ? "stab" : "horns"),
  },
  stab: {
    parry: true, clip: "overhead", wind: 0.5, live: 0.14, rest: 1.1, weight: 0, track: 0.6,
    boxes: () => [[-6, -150, 104, 0]],
    onLive: (e, g) => {
      g.thud(e.x + e.face * 78, floorAt(e), 20);
      g.shoot({ kind: "pool", x: e.x + e.face * 84, y: floorAt(e) - 6, dx: 0, dy: 0, r: 62, color: venomOf(e), life: 3, parry: false, element: true });
    },
  },
  // A sigh. Mashing at his knees is a bad idea.
  sigh: {
    clip: "exhale", wind: 0.46, live: 0.22, rest: 0.6, near: [0, 104], element: true, track: 0.6,
    weight: (e) => (e.poise > 14 ? 40 : 0.5),
    onLive: (e, g) => {
      g.shoot({ kind: "gas", owner: e, part: "jaw", x: e.x + e.face * 62, y: e.y - 62, dx: e.face * 60, dy: -8, r: 60, color: "#9b77c9", life: 1.1, parry: false, element: true });
      // The breath itself shoves you off his knees
      if (Math.abs(g.x - e.x) < 130 && !g.dash) (g.vx = e.face * 300), (g.recoil = Math.max(g.recoil, 0.16));
    },
  },
};

const judge: Record<string, Move> = {
  ...magellan,
  shed: {
    ...magellan.shed, wind: 0.6, damage: 2,
    then: (e, g) => Math.abs(g.x - e.x) < 160 ? "horns" : undefined,
  },
  stab: { ...magellan.stab, rest: 1.65 },
  horns: { ...magellan.horns, then: () => "stab" },
  chloro: { ...magellan.chloro, rest: 1.25 },
  hydra: {
    ...magellan.hydra, rest: 1.65,
    onLive: (e, g) => {
      const sets: Head["lane"][][] = [["high", "low", "mid", "high"], ["low", "mid", "high", "low"], ["mid", "high", "low", "mid"]];
      // The fourth head only joins once he is angry
      const lanes = sets[Math.floor(roll() * sets.length)].slice(0, e.phase > 1 ? 4 : 3);
      rearHeads(e, g, lanes, { step: 0.3, rear: 0.58, red: e.phase > 2 });
    },
    weight: (e) => (e.phase > 2 ? 0.9 : 2.2),
  },
  // The fog hangs where you want to stand
  gumo: {
    clip: "exhale", wind: 0.7, live: 0.5, rest: 1.6, near: [120, 1300], weight: 2.8, track: 0.9, call: "Venom Spider!",
    onLive: (e) => void (e.count = -1),
    during: (e, g, u) => {
      // One breath: a wisp that stays close, the spider that walks out to him, and a wisp thrown past
      const i = Math.min(2, Math.floor((u * e.span) / 0.13));
      if (e.beat !== "live" || i <= e.count) return;
      e.count = i;
      g.shoot({ kind: "gas", owner: e, part: "jaw", x: e.x + e.face * (56 + i * 40), y: e.y - 74 - (i === 1 ? 16 : 0), dx: (g.x - e.x) * [0.1, 0.85, 1.75][i], dy: [22, -6, 14][i], r: [52, 88, 58][i], color: i === 1 ? "#8d6ab9" : "#7c5aa8", life: 1.6, parry: false, element: true });
    },
  },
  // Hell's Judgment: the devil behind him copies the man, a heartbeat late
  judgment: {
    clip: "command", wind: 0.94, live: 0.24, rest: 1.8, near: [0, 1400], weight: 5, from: 3, track: 1, element: true,
    call: "Hell’s Judgment!",
    onWind: (e, g) => {
      if (!e.giant) g.cue("roar");
      e.giant = 1;
      e.count = e.recent.at(-2) === "judgment" ? e.count + 1 : 0;
      e.mark = g.x;
    },
    during: (e, g, u) => {
      const [lo, hi] = [world.metrics.gatesPierX1 + 70, world.metrics.gatesPierX2 - 70];
      // The reticle follows you, then commits
      if (e.beat === "wind" && u < 0.46) e.mark += clamp(clamp(g.x + g.vx * 0.1, lo, hi) - e.mark, -9, 9);
    },
    onLive: (e, g) => {
      const floor = floorAt(e);
      g.thud(e.mark, floor, 34, 0.7);
      if (Math.abs(g.x - e.mark) < 82 && g.y > floor - 150) g.damage(2, true, false, e.mark, "strike");
      // Whatever it touches turns red, and the red spreads
      for (let i = -1; i <= 1; i++)
        g.shoot({ kind: "pool", x: e.mark + i * 66, y: floor - 6, dx: 0, dy: 0, r: 36, color: red, life: 1.9 - Math.abs(i) * 0.12, delay: Math.abs(i) * 0.24, parry: false, element: true });
    },
    then: (e) => (e.count < 1 ? "judgment" : undefined),
  },
};

// Sample the same hand as the renderer, even when the fight is off screen.
// Lock aim before release. Crossing his back beats the shot.
function castDarkness(e: Foe, g: Run, shard?: number) {
  const reel = reels.teach!;
  const live = (shard === undefined ? reel.clips.cast : reel.clips.liberation)!.live!;
  const frame = live[Math.min(live.length - 1, Math.floor(e.clock / e.span * live.length))];
  const [, , , , , , hx, hy] = reel.cels[frame];
  const x = e.x + hx * e.face, y = e.y + hy, floor = floorAt(e);
  const range = Math.max(85, (e.mark - x) * e.face);
  const source = { x, y, owner: e, part: "hand", color: "#b59ee9", floor } as const;
  if (shard === undefined) {
    const flight = clamp(range / 680, 0.23, 1.4);
    g.shoot({ ...source, kind: "shade", dx: e.face * range / flight, dy: (floor - 30 - y) / flight, r: 22, life: flight + 0.45 });
    return;
  }
  // Successive chunks fly higher and land farther away. Integrator adds gravity before moving.
  const flight = clamp(range / 540, 0.54, 1.05) + shard * 0.085, grav = 1450;
  g.shoot({ ...source, kind: "wreckage", r: shard === 1 ? 20 : 15, life: flight + 0.35, grav,
    dx: e.face * (range + (shard - 1) * 64) / flight,
    dy: (floor - 24 - y) / flight - grav * (flight + 1 / 60) / 2 });
}

// Blackbeard · a raised palm pulls you in. A shadow on the floor is where
// the darkness will open. Once his shoulder drops he cannot turn around.
const teach: Record<string, Move> = {
  roar,
  pullSlam,
  swat: swat("rise", 740, [-56, -219, 84, -68], 0.78),
  hook: {
    clip: "thrust", wind: 0.46, live: 0.17, rest: 0.64, near: [0, 165], weight: 3, track: 0.58, parry: true,
    boxes: () => [[12, -112, 106, -35]],
    onLive: (e) => { e.vx = e.face * 345; },
    onRest: (e) => { e.vx = 0; },
  },
  smash: {
    clip: "overhead", wind: 0.69, live: 0.18, damage: 2, rest: 0.88, near: [0, 164], weight: 2, track: 0.51,
    boxes: () => [[-18, -80, 102, 0]],
    onLive: (e, g) => {
      e.crowded = 0;
      e.vx = e.face * 250;
      g.thud(e.x + 56 * e.face, floorAt(e), 24, 0.48);
      if (e.phase > 1) wave(e, g, e.face, 520, 0.5, 44, "#b59ee9");
    },
  },
  rush: {
    clip: "charge", wind: 0.68, damage: 2, live: 0.59, rest: 0.8, near: [145, 1000], weight: 2, track: 0.44,
    boxes: () => [[-28, -105, 65, -4]],
    onLive: (e) => { e.vx = e.face * 690; },
    during: (e, g) => {
      if (e.beat === "live" && g.tickCount % 6 === 0) g.thud(e.x - e.face * 36, floorAt(e), 4, 0.05);
    },
    onRest: (e) => { e.vx *= 0.2; },
    then: (e, g) => e.phase > 1 && Math.abs(g.x - e.x) < 175 ? "hook" : undefined,
  },
  darkShot: {
    parryShot: true, clip: "cast", wind: 0.61, live: 0.29, rest: 0.56, near: [135, 850], weight: 3, track: 0.58,
    onWind: (e, g) => { e.mark = g.x; },
    during: (e, g, u) => { if (e.beat === "wind" && u < 0.58) e.mark = g.x; },
    onLive: (e, g) => castDarkness(e, g),
    then: (e, g) => e.phase > 1 && Math.abs(g.x - e.x) < 200 ? "smash" : undefined,
  },
  liberation: {
    parryShot: true, clip: "cast", wind: 0.72, live: 0.42, rest: 0.8, near: [145, 850], weight: 4, from: 2, track: 0.48,
    call: "Liberation!",
    onWind: (e, g) => { e.mark = g.x; },
    onLive: (e, g) => { e.count = 1; castDarkness(e, g, 0); },
    during: (e, g, u) => {
      if (e.beat === "wind" && u < 0.48) e.mark = g.x;
      if (e.beat === "live" && e.count < 3 && u >= e.count / 3) castDarkness(e, g, e.count++);
    },
  },
  blackHole: {
    clip: "cast", wind: 0.92, live: 0.46, rest: 0.74, near: [0, 1000], weight: 3, from: 2, track: 0.1,
    call: "Black Hole!",
    onWind: (e, g) => { e.mark = g.x; e.crowded = 0; },
    onLive: (e, g) => {
      g.shoot({ kind: "vortex", x: e.mark, y: floorAt(e) - 4, dx: 0, dy: 0, r: 112, h: 62,
        life: 0.74, color: "#b59ee9", parry: false, pool: true });
    },
  },
};

export const keeperMoves: Partial<Record<Kind, Record<string, Move>>> = {
  alpha, bull, rhino, hanny, teach, venom: magellan, demon: judge,
};

const crashed = (e: Foe, g: Run, act: string, time: number) => {
  if (e.act !== act || e.beat !== "live") return;
  g.thud(e.x + e.face * 40, floorAt(e), 24);
  g.cue("slam");
  for (let i = 0; i < 2; i++) rockfall(g, e.x - e.face * (40 + i * 120), floorAt(e), 0.6 + i * 0.2);
  stagger(e, g, time, true);
};

/** Blows a keeper takes at arm's length before it makes room, and how it does it. */
const PATIENCE = 5;
function crowding(e: Foe, g: Run, t: number, answer = "shed") {
  const near = Math.abs(g.x - e.x) < 175;
  e.crowded = Math.max(0, e.crowded - t * (near ? 0.5 : 2.4));
  if (e.crowded < PATIENCE || helpless(e) || !near || e.act === "swat" || e.act === answer) return;
  const m = keeperMoves[e.kind]?.[e.act];
  if (m && (e.beat === "live" || m.clip === "roar" || (e.beat === "rest" && e.clock < e.span * 0.65))) return;
  useMove(e, g, answer);
}

export const keeperRules: Partial<Record<Kind, Rule>> = {
  teach: {
    keep: () => 128,
    pause: (e) => e.phase === 1 ? 0.36 : 0.28,
    tick: (e, g, t) => {
      phase(e, g, 2, 0.5, "Zehahahaha!");
      crowding(e, g, t, e.phase > 1 ? "blackHole" : "smash");
    },
    wall: (e, g) => {
      if (e.act !== "rush" || e.beat !== "live") return;
      g.thud(e.x + e.face * 42, floorAt(e), 24, 0.5);
      setAct(e, "down", 1.05);
    },
  },
  alpha: {
    keep: () => 145,
    pause: (e) => (e.phase > 1 ? 0.36 : 0.62) + roll() * 0.16,
    tick: (e, g, t) => {
      phase(e, g, 2, 0.52, "HOOOOAAARGH!");
      crowding(e, g, t, "whirl");
    },
    // Run it into a wall and it is yours
    wall: (e, g) => crashed(e, g, "stampede", 1.25),
  },
  bull: {
    keep: () => 175,
    pause: (e) => (e.phase > 1 ? 0.28 : 0.46) + roll() * 0.14,
    tick: (e, g) => phase(e, g, 2, 0.55, "MOOOOOOO!"),
    wall: (e, g) => {
      if (e.act !== "stampede" || e.beat !== "live") return;
      // Off the wall and straight back at you, twice, before he runs out of breath
      if (e.count < 2) {
        e.count++;
        e.face = -e.face;
        e.struckHero = false;
        g.thud(e.x - e.face * 40, floorAt(e), 14);
        setAct(e, "stampede", 0.44);
        g.cue("telegraph");
      } else crashed(e, g, "stampede", 1.5);
    },
    refuse: (e, g) => {
      if (e.rose) return false;
      // An awakened beast does not stay down
      e.rose = 1;
      e.hp = e.max * 0.2;
      e.vx = -e.face * 160;
      setAct(e, "down", 1.5);
      g.freeze = 12;
      g.addTrauma(0.8);
      g.ring(e.x, e.y - 70, "#fff3cf", 220);
      g.say("He’s getting back up!", 2.2);
      return true;
    },
  },
  rhino: {
    keep: () => 130,
    pause: (e) => 0.6 - (e.phase - 1) * 0.15 + roll() * 0.2,
    wall: (e, g) => crashed(e, g, "horn", 1.4),
  },
  hanny: {
    keep: () => 150,
    pause: (e) => (e.phase > 1 ? 0.34 : 0.3) + roll() * 0.12,
    tick: (e, g, t) => {
      crowding(e, g, t, "whirl");
      const before = e.phase;
      phase(e, g, 2, 0.5, "None shall pass this gate!");
      if (e.phase !== before) {
        const m = world.metrics.duoRhino;
        const beast = g.enter("rhino", m.x, m.y, "duo");
        beast.max = beast.hp = 52;
        g.say("Minorhinoceros answers the vice warden!", 2.6);
      }
    },
    refuse: (e, g) => {
      if (e.rose > 1) return false;
      e.rose++;
      e.hp = e.max * 0.08;
      e.vx = -e.face * 140;
      setAct(e, "down", 1.3);
      g.freeze = 10;
      g.addTrauma(0.6);
      g.shout(e, e.rose === 1 ? "I… will not… fall!" : "Nobody gets out… while I stand!");
      return true;
    },
  },
  venom: {
    keep: () => 260,
    pause: (e) => (e.phase > 1 ? 0.42 : 0.62) + roll() * 0.18,
    tick: (e, g, t) => {
      stepHeads(e, g);
      if (e.act === "walk" && e.phase === 1 && !e.recent.length) useMove(e, g, "hydra");
      phase(e, g, 2, 0.5, "This is hell. Behave like it.");
      crowding(e, g, t);
    },
  },
  demon: {
    keep: (e) => (e.phase > 2 ? 330 : 250),
    pause: (e) => [0.5, 0.34, 0.24][e.phase - 1] + roll() * 0.14,
    tick: (e, g, t) => {
      stepHeads(e, g);
      if (e.act === "walk" && !e.recent.length) useMove(e, g, e.phase > 2 ? "judgment" : "gumo");
      crowding(e, g, t);
      phase(e, g, 2, 0.8, "Nobody leaves Impel Down!");
      const before = e.phase;
      phase(e, g, 3, 0.45, "Forbidden… Hell’s Judgment!");
      if (e.phase !== before) {
        g.pierGoes = g.time + 2.2;
        g.say("The pier is breaking up. Stay to the middle!", 3);
      }
      if (e.phase > 2 && e.act !== "dying" && e.act !== "stagger") {
        e.giant = 1;
        // He plants himself mid-pier and lets the devil do the reaching
        if (e.act === "walk") e.vx += clamp(middle(e) - e.x, -60, 60) * t;
      }
    },
  },
};

export { useMove };
