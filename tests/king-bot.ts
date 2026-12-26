import { landDistance } from "../src/app/play/king/sim/land";
import { along, angleTo, dist, keelDistance, random, TAU } from "../src/app/play/king/sim/math";
import { ARENA, GATES, ISLES, WHIRLS } from "../src/app/play/king/sim/map";
import { Sea, STEP, type Controls } from "../src/app/play/king/sim/sea";
import { ENCOUNTERS, type RefitId } from "../src/app/play/king/sim/story";
import type { Vec } from "../src/app/play/king/sim/types";

export type Skill = {
  /** Seconds before it reacts to a new threat. */
  reaction: number;
  /** Chance that it never notices one. */
  miss: number;
  dash: boolean;
  parry: boolean;
  /** Seconds between trigger pulls on top of the reload. */
  slack: number;
};
export const SKILLS = {
  /** Steers and shoots but never dodges on purpose. */
  careless: { reaction: 9, miss: 1, dash: false, parry: false, slack: 0.4 },
  newcomer: { reaction: 0.42, miss: 0.3, dash: true, parry: false, slack: 0.35 },
  regular: { reaction: 0.3, miss: 0.14, dash: true, parry: true, slack: 0.15 },
  expert: { reaction: 0.19, miss: 0.03, dash: true, parry: true, slack: 0 },
} satisfies Record<string, Skill>;

/** Coarse grid path around land, so the bot sails like somebody who can see the reefs. */
const CELL = 8;
const W = 155;
const H = 80;
export function route(sea: Sea, from: Vec, to: Vec): Vec {
  const cell = (p: Vec) => Math.min(H - 1, Math.max(0, Math.floor(p.y / CELL))) * W + Math.min(W - 1, Math.max(0, Math.floor(p.x / CELL)));
  const shut = (x: number, y: number) =>
    landDistance(x, y) < 5 || WHIRLS.some((w) => Math.hypot(x - w.x, y - w.y) < w.r + 2) || GATES.some((g) => !sea.gates[g.id] && Math.hypot(x - (g.a.x + g.b.x) / 2, y - (g.a.y + g.b.y) / 2) < 32 && Math.abs((x - g.a.x) * (g.b.y - g.a.y) - (y - g.a.y) * (g.b.x - g.a.x)) / dist(g.a, g.b) < 6);
  const start = cell(from);
  const goal = cell(to);
  const back = new Int32Array(W * H).fill(-1);
  const queue = [goal];
  back[goal] = goal;
  // Search outwards from the goal so the first step from the ship is known at once.
  for (let q = 0; q < queue.length; q++) {
    const c = queue[q];
    if (c === start) break;
    const cx = c % W;
    const cy = (c - cx) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const n = y * W + x;
      if (back[n] >= 0 || (n !== start && shut((x + 0.5) * CELL, (y + 0.5) * CELL))) continue;
      back[n] = c;
      queue.push(n);
    }
  }
  if (back[start] < 0) return to;
  let c = start;
  for (let i = 0; i < 2 && c !== goal; i++) c = back[c];
  return c === goal ? to : { x: ((c % W) + 0.5) * CELL, y: (Math.floor(c / W) + 0.5) * CELL };
}

export class Bot {
  private seen = new Map<number, number>();
  private blind = new Set<number>();
  private random: () => number;
  private wait = 0;
  private path: Vec | null = null;
  private pathAge = 9;
  private spin = 1;
  constructor(readonly skill: Skill, seed: string, readonly side = true) {
    this.random = random(seed + "bot");
  }
  /** Danger of standing at `p` in `t` seconds, from what the bot has noticed. */
  private danger(sea: Sea, p: Vec, t: number, now: number) {
    let sum = 0;
    const ghost = { ...sea.hero, x: p.x, y: p.y };
    for (const s of sea.shots) {
      if (!s.owner || !this.notices(s.id, now)) continue;
      const d = keelDistance(ghost, s.x + s.vx * t, s.y + s.vy * t, 0.5);
      if (d < 3.4) sum += (3.4 - d) * 2.2;
    }
    for (const { mark: m } of sea.hazards) {
      if (!this.notices(m.id, now) || m.shape === "line") continue;
      const left = m.life - m.t;
      if (left > t + 0.5) continue;
      const hero = sea.hero;
      const [x, y] = [hero.x, hero.y];
      hero.x = p.x;
      hero.y = p.y;
      if (sea.inside(m)) sum += m.shape === "fan" ? 1 : 7;
      hero.x = x;
      hero.y = y;
    }
    for (const q of sea.pools) if (q.hostile && dist(p, q) < q.r + 2) sum += 6;
    for (const f of sea.foes) {
      const d = dist(p, f) - f.radius;
      if (d < 7 && f.dive < 0.5) sum += (7 - d) * 0.4;
    }
    for (const w of WHIRLS) if (dist(p, w) < w.r) sum += 2;
    const l = landDistance(p.x, p.y);
    if (l < 3) sum += (3 - l) * 3;
    return sum;
  }
  private notices(id: number, now: number) {
    if (!this.seen.has(id)) {
      this.seen.set(id, now);
      if (this.random() < this.skill.miss) this.blind.add(id);
    }
    return !this.blind.has(id) && now - this.seen.get(id)! >= this.skill.reaction;
  }
  controls(sea: Sea): Controls {
    const now = sea.seconds;
    const h = sea.hero;
    const c: Controls = { x: 0, y: 0, aim: null, fire: false, dash: false, guard: false, fruit: false, ration: false };
    const foe = sea.target();
    this.pathAge += STEP;
    let want: number;
    if (foe && sea.inCombat) {
      const d = dist(foe, h);
      const k = Math.max(-1, Math.min(1, (d - 21) / 10));
      if (this.random() < 0.002) this.spin = -this.spin;
      want = angleTo(h, foe) + this.spin * (Math.PI / 2) * (1 - k * 0.9);
      this.wait -= STEP;
      if (sea.reload <= 0 && this.wait <= 0 && d < 46) {
        c.fire = true;
        this.wait = this.random() * this.skill.slack;
      }
      if (sea.will >= sea.castCost && d < 24) c.fruit = true;
    } else {
      const goal = this.side ? this.errand(sea) : sea.goal.at;
      if (this.pathAge > 0.4 || !this.path) {
        this.path = route(sea, h, goal);
        this.pathAge = 0;
      }
      want = angleTo(h, this.path);
    }
    let best = want;
    let least = 1e9;
    for (let i = 0; i < 16; i++) {
      const a = want + (i / 16) * TAU;
      let risk = (1 - Math.cos(a - want)) * 0.8 + (1 - Math.cos(a - h.a)) * 0.25;
      for (const t of [0.15, 0.35, 0.6]) risk += this.danger(sea, along(h, a, sea.speed * t * 0.85), t, now);
      if (risk < least) { least = risk; best = a; }
    }
    c.x = Math.cos(best);
    c.y = Math.sin(best);
    if (h.hp <= h.maxHp - 3 && sea.rations > 0 && least < 2) c.ration = true;
    if (this.skill.parry && sea.guardWait <= 0) {
      const close = sea.shots.some((s) => s.owner && s.kind === "gold" && this.notices(s.id, now) && keelDistance(h, s.x + s.vx * 0.09, s.y + s.vy * 0.09, 0.5) < 4.2);
      const land = sea.hazards.some((z) => z.damage > 0 && z.mark.tone === "gold" && z.mark.life - z.mark.t < 0.14 && this.notices(z.mark.id, now) && sea.inside(z.mark));
      const rush = sea.foes.some((f) => f.mind.charge?.gold && this.notices(-f.id - Math.floor(now / 3) * 1000, now) && dist(f, h) < 14);
      if (close || land || rush) c.guard = true;
    }
    if (this.skill.dash && !c.guard && sea.dashes > 0) {
      const soon = sea.shots.some((s) => s.owner && this.notices(s.id, now) && keelDistance(h, s.x + s.vx * 0.1, s.y + s.vy * 0.1, 0.5) < 1.5);
      const lands = sea.hazards.some((z) => z.damage > 0 && z.mark.life - z.mark.t < 0.13 && this.notices(z.mark.id, now) && sea.inside(z.mark));
      const rush = sea.foes.some((f) => f.mind.charge && !f.mind.charge.gold && this.notices(-f.id - Math.floor(now / 3) * 1000, now) && dist(f, h) < 11);
      if (soon || lands || rush) c.dash = true;
    }
    return c;
  }
  /** Side trips a curious player makes before each fortress. */
  private errand(sea: Sea): Vec {
    const goal = sea.goal.at;
    if (sea.siege || sea.boss) return goal;
    const side: Record<number, [string, Vec][]> = {
      0: [["syrup", { x: 122, y: 222 }], ["gaimon", { x: 330, y: 494 }]],
      1: [["drum", { x: 540, y: 132 }], ["alabasta", { x: 566, y: 488 }]],
      2: [["thriller", { x: 916, y: 168 }]],
    };
    const loot = sea.pickups.find((p) => p.kind !== "coin" && dist(p, sea.hero) < 60);
    if (loot) return loot;
    if (sea.captured.size !== sea.seaId) return goal;
    return side[sea.seaId].find(([id]) => !sea.cleared.has(id))?.[1] ?? goal;
  }
}

export type Report = {
  won: boolean; minutes: number; deaths: number; hits: number; parries: number; perfects: number;
  /** Deaths by the place they happened. */
  graves: Record<string, number>;
  /** Minutes at which each milestone was reached. */
  marks: Record<string, number>;
  fights: Record<string, { hits: number; seconds: number }>;
  stuck?: string;
};
export function voyage(sea: Sea, bot: Bot, limit = 60 * 60): Report {
  const r: Report = { won: false, minutes: 0, deaths: 0, hits: 0, parries: 0, perfects: 0, graves: {}, marks: {}, fights: {} };
  let time = 0;
  while (time < limit && sea.phase !== "won") {
    time += STEP;
    const where = sea.boss?.boss ?? (sea.siege ? "siege-" + sea.siege : (sea.fight?.at.id ?? "sea"));
    if (sea.phase === "sunk") {
      r.graves[where] = (r.graves[where] ?? 0) + 1;
      sea.retry();
      if (sea.deaths > 120) break;
      continue;
    }
    if (sea.phase === "relic") { sea.chooseRelic(sea.relicChoices[0]); continue; }
    if (sea.nearPort && (sea.hero.hp < sea.hero.maxHp || sea.coins >= 40)) {
      const before = sea.coins;
      sea.dock();
      for (const k of ["guns", "hull", "powder", "sails", "rations"] as RefitId[]) sea.buy(k);
      sea.leavePort();
      void before;
    }
    const hits = sea.hitsTaken;
    const forts = sea.captured.size;
    sea.step(bot.controls(sea));
    sea.events.length = 0;
    const f = (r.fights[where] ??= { hits: 0, seconds: 0 });
    f.seconds += STEP;
    f.hits += sea.hitsTaken - hits;
    if (sea.captured.size !== forts) r.marks[[...sea.captured].pop()!] = time / 60;
  }
  Object.assign(r, { won: sea.phase === "won", minutes: time / 60, deaths: sea.deaths, hits: sea.hitsTaken, parries: sea.parries, perfects: sea.perfects });
  if (!r.won) r.stuck = `${sea.goal.text} at ${Math.round(sea.hero.x)},${Math.round(sea.hero.y)} phase ${sea.phase} fight ${sea.fight?.at.id} boss ${sea.boss?.hp}`;
  return r;
}

/** One fight on its own, with the ship as strong as it would be by then. */
export function duel(id: string, skill: Skill, seed: string, difficulty: "supernova" | "emperor" = "supernova") {
  const captured = { shells: [], axehand: [], enies: ["shells"], gatekeeper: ["shells"], marineford: ["shells", "enies"], admiral: ["shells", "enies"], reynard: ["shells", "enies", "marineford"] }[id] as never[] | undefined;
  const at = ENCOUNTERS.find((e) => e.id === id);
  const forts = captured ?? (at!.x < 418 ? [] : at!.x < 838 ? ["shells"] : ["shells", "enies"]);
  const n = forts.length;
  const sea = new Sea(seed, difficulty, {
    seed, difficulty, port: "dawn", seconds: 0, bounty: 0, coins: 0, deaths: 0, sunk: 1, captured: forts as never[], freed: [],
    cleared: ENCOUNTERS.filter((e) => e.id !== id).map((e) => e.id), visited: [], fruits: ["rubber"], fruit: "rubber",
    crew: (["gunner", "doctor", "shipwright", "musician"] as const).slice(0, [0, 1, 3, 4][n]), relics: (["nova", "edge", "second"] as const).slice(0, n),
    refits: { guns: [0, 1, 2, 3][n], hull: [0, 1, 2, 2][n], powder: [0, 1, 1, 2][n] },
    hits: 0, parries: 0, perfects: 0,
  });
  const put = (p: Vec) => Object.assign(sea.hero, { x: p.x, y: p.y, px: p.x, py: p.y });
  if (at) put(sea.openWater(at, at.r * 0.6, 6));
  else {
    const isle = { shells: "shells", axehand: "shells", enies: "enies", gatekeeper: "enies", marineford: "marineford", admiral: "marineford", reynard: "wano" }[id]!;
    const i = ISLES.find((k) => k.id === isle)!;
    if (id === "reynard") put({ x: ARENA.x - 20, y: ARENA.y + 26 });
    else put(sea.openWater(i, i.scale * 9 + 24, 10));
    if (id === "axehand" || id === "gatekeeper" || id === "admiral") { sea.siege = isle as never; sea.callBoss(id, sea.openWater(sea.hero, 30, 10)); }
  }
  const bot = new Bot(skill, seed, false);
  const siege = ["shells", "enies", "marineford"].includes(id);
  let t = 0;
  let begun = false;
  for (; t < 240; t += STEP) {
    if (sea.phase === "relic" || sea.phase === "won") break;
    sea.step(bot.controls(sea));
    sea.events.length = 0;
    if (sea.phase === "sunk") return { won: false, time: t, hits: sea.hitsTaken };
    if (sea.fight || sea.siege || sea.boss) begun = true;
    if (siege && sea.boss) break;
    if (begun && at && !sea.fight) break;
    if (begun && !at && !siege && !sea.boss) break;
  }
  return { won: t < 240, time: t, hits: sea.hitsTaken };
}
export const FIGHTS = [...ENCOUNTERS.map((e) => e.id), "shells", "axehand", "enies", "gatekeeper", "marineford", "admiral", "reynard"];
