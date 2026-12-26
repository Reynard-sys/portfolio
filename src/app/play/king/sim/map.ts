import type { Current, Gate, Isle, Rock, RockKind, SeaId, Whirl } from "./types";

export const WORLD = { width: 1240, height: 640 };
export const START = { x: 158, y: 430, a: -0.55 };

const isle = (
  id: Isle["id"], name: string, sea: SeaId, kind: Isle["kind"], x: number, y: number, scale = 2.4, turn = 0,
): Isle => ({ id, name, sea, kind, x, y, scale, turn });

export const ISLES: readonly Isle[] = [
  isle("dawn", "Dawn Island", 0, "port", 108, 492),
  isle("baratie", "Baratie", 0, "port", 238, 318, 1.7),
  isle("syrup", "Syrup Village", 0, "crew", 96, 196),
  isle("gaimon", "Gaimon's Isle", 0, "treasure", 318, 536, 2),
  isle("shells", "Shells Town", 0, "fort", 334, 122, 2.6),
  isle("twincape", "Twin Cape", 1, "port", 482, 258, 2),
  isle("drum", "Drum Kingdom", 1, "crew", 566, 92, 2.5),
  isle("alabasta", "Alabasta", 1, "fruit", 566, 534, 2.6),
  isle("water7", "Water 7", 1, "port", 672, 330, 2.6),
  isle("enies", "Enies Lobby", 1, "fort", 772, 120, 2.8),
  isle("sabaody", "Sabaody", 2, "port", 908, 516, 2.4),
  isle("thriller", "Thriller Bark", 2, "crew", 914, 120, 2.4),
  isle("marineford", "Marineford", 2, "fort", 1040, 318, 2.8),
  isle("wano", "The Crown", 2, "crown", 1180, 60, 2.4),
];
export const isleById = (id: Isle["id"]) => ISLES.find((i) => i.id === id)!;

/** Reynard waits here once Marineford falls. */
export const ARENA = { x: 1144, y: 158, r: 58 };

/** Closed by a chain boom until the sea's fortress falls. */
export const GATES: readonly Gate[] = [
  { id: 0, a: { x: 418, y: 282 }, b: { x: 418, y: 342 } },
  { id: 1, a: { x: 838, y: 392 }, b: { x: 838, y: 452 } },
  { id: 2, a: { x: 1052, y: 206 }, b: { x: 1112, y: 236 } },
];

export const CURRENTS: readonly Current[] = [
  { a: { x: 470, y: 400 }, b: { x: 640, y: 440 }, width: 34, speed: 9 },
  { a: { x: 604, y: 190 }, b: { x: 712, y: 214 }, width: 32, speed: 9 },
  { a: { x: 742, y: 470 }, b: { x: 820, y: 426 }, width: 30, speed: 8 },
];
export const WHIRLS: readonly Whirl[] = [
  { x: 944, y: 462, r: 18 },
  { x: 1006, y: 184, r: 22 },
  { x: 1120, y: 440, r: 28 },
];

/** Repeatable jitter so the authored layout never moves between visits. */
const wobble = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
let count = 0;
function chain(
  sea: SeaId, kind: RockKind, points: [number, number][], r: number, gap: number, h = r * 1.1, spread = r * 0.35,
): Rock[] {
  const out: Rock[] = [];
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / gap));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = k / n;
      const id = ++count;
      out.push({
        sea,
        kind,
        x: ax + (bx - ax) * t + (wobble(id) - 0.5) * spread * 2,
        y: ay + (by - ay) * t + (wobble(id + 0.37) - 0.5) * spread * 2,
        r: r * (0.75 + wobble(id + 0.71) * 0.5),
        h: h * (0.7 + wobble(id + 0.13) * 0.6),
      });
    }
  }
  return out;
}
/** A big rock with two small ones leaning on it. */
const trio = (sea: SeaId, kind: RockKind, x: number, y: number, r: number, h = r * 1.3): Rock[] => {
  const a = wobble(x + y) * 6.28;
  return [
    { sea, kind, x, y, r, h },
    { sea, kind, x: x + Math.cos(a) * r * 1.35, y: y + Math.sin(a) * r * 1.35, r: r * 0.55, h: h * 0.5 },
    { sea, kind, x: x + Math.cos(a + 0.9) * r * 1.5, y: y + Math.sin(a + 0.9) * r * 1.5, r: r * 0.36, h: h * 0.28 },
  ];
};

const REEFS: readonly Rock[] = [
  // The walls between the seas
  ...chain(0, "cliff", [[418, -10], [424, 80], [410, 170], [418, 268]], 15, 17, 30, 4),
  ...chain(0, "cliff", [[418, 356], [428, 440], [408, 540], [420, 650]], 15, 17, 30, 4),
  ...chain(1, "cliff", [[838, -10], [846, 110], [828, 250], [838, 378]], 15, 17, 34, 4),
  ...chain(1, "cliff", [[838, 466], [830, 540], [842, 650]], 15, 17, 34, 4),
  ...chain(2, "cliff", [[1046, -10], [1034, 80], [1040, 150], [1048, 196]], 13, 15, 32, 3),
  ...chain(2, "cliff", [[1122, 244], [1180, 262], [1250, 252]], 13, 15, 32, 3),
  // East Blue: a reef road from Dawn Island, past Baratie, to the fortress
  ...chain(0, "rock", [[196, 520], [222, 462], [264, 430]], 6, 15),
  ...chain(0, "rock", [[164, 344], [150, 304], [162, 276]], 6.5, 11),
  ...chain(0, "rock", [[24, 330], [70, 318], [104, 330]], 7, 16),
  ...chain(0, "rock", [[296, 402], [338, 420], [374, 402]], 6, 15),
  ...chain(0, "rock", [[218, 214], [246, 182], [252, 140]], 7, 17),
  ...chain(0, "rock", [[309, 214], [341, 228], [373, 210]], 6, 12),
  ...trio(0, "spire", 196, 118, 9, 24),
  ...trio(0, "spire", 340, 312, 8, 20),
  ...trio(0, "wreck", 60, 406, 6, 6),
  ...trio(0, "wreck", 274, 478, 6, 6),
  ...trio(0, "rock", 232, 580, 8),
  ...trio(0, "rock", 158, 66, 8),
  // Paradise, north: drift ice around Drum
  ...chain(1, "ice", [[474, 150], [504, 170], [540, 168]], 6, 15, 5),
  ...chain(1, "ice", [[604, 144], [640, 118], [650, 70]], 6.5, 15, 6),
  ...trio(1, "ice", 480, 70, 9, 9),
  ...trio(1, "ice", 690, 62, 8, 10),
  // Paradise, south: sandstone spires on the way to Alabasta
  ...chain(1, "spire", [[470, 470], [492, 510], [486, 566]], 6, 17, 16),
  ...chain(1, "spire", [[640, 566], [668, 526], [672, 486]], 6, 17, 16),
  ...trio(1, "spire", 748, 556, 9, 24),
  ...trio(1, "wreck", 552, 372, 6, 6),
  ...chain(1, "rock", [[574, 246], [592, 290], [580, 336]], 6, 16),
  ...chain(1, "rock", [[742, 236], [766, 262], [770, 300]], 6.5, 16),
  ...chain(1, "rock", [[700, 172], [712, 128], [704, 92]], 6, 17),
  ...trio(1, "rock", 776, 372, 7),
  // New World: roots, graveyard, broken water
  ...trio(2, "mangrove", 962, 566, 8, 26),
  ...trio(2, "mangrove", 876, 586, 7, 24),
  ...trio(2, "mangrove", 974, 480, 7, 22),
  // Every other hull is left out, so nobody sails into a pocket
  ...chain(2, "wreck", [[874, 192], [900, 206], [938, 196]], 6, 17, 6).filter((_, i) => i % 2 === 0),
  ...trio(2, "wreck", 980, 66, 7, 7),
  ...chain(2, "rock", [[884, 316], [914, 344], [916, 392]], 7, 17, 11),
  ...chain(2, "spire", [[1036, 420], [1062, 462], [1052, 520]], 7, 17, 20),
  ...chain(2, "rock", [[1130, 318], [1168, 338], [1196, 384]], 7, 17, 11),
  ...trio(2, "spire", 1168, 530, 9, 26),
  ...trio(2, "spire", 930, 268, 7, 20),
];

/** A gap no ship fits through must not look like a way through, so a small rock closes it. */
const plugs = (): Rock[] => {
  const out: Rock[] = [];
  REEFS.forEach((a, i) => {
    for (const b of REEFS.slice(i + 1)) {
      if (a.kind === "cliff" || b.kind === "cliff") continue;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const gap = d - a.r - b.r;
      if (gap < 1.5 || gap > 7) continue;
      const t = (a.r + gap / 2) / d;
      out.push({ sea: a.sea, kind: a.kind, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, r: gap / 2 + 0.7, h: Math.min(a.h, b.h) * 0.45 });
    }
  });
  return out;
};
export const ROCKS: readonly Rock[] = [...REEFS, ...plugs()];

/** Colours of each sea. The view blends between them as the ship crosses. */
export const SEA_NAMES = ["East Blue", "Paradise", "New World"] as const;
export const seaAt = (x: number): SeaId => (x < 418 ? 0 : x < 838 ? 1 : 2);
