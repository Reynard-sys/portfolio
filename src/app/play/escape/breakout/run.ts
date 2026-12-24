import {
  allies,
  areaAt,
  origin,
  terrain,
  cells,
  crests,
  ground,
  kit,
  rooms,
  roster,
  type Crest,
  type Kind,
  type Link,
  type Platform,
  type Point,
  type Hazard,
  type Item,
} from "./prison";
import type { Input, Cue } from "../engine";

export type Controls = Input & { use?: boolean };
export const SAVE = "arcade:escape:breakout:1";
export type Save = {
  version: 1;
  flags: string[];
  seen: string[];
  cell: string;
  crest: Crest;
  seconds: number;
  deaths: number;
};
export function readSave(raw: string | null): Save | null {
  try {
    const s = JSON.parse(raw ?? "null");
    if (
      s?.version === 1 &&
      Array.isArray(s.flags) &&
      s.flags.every((f: unknown) => typeof f === "string") &&
      Array.isArray(s.seen) &&
      s.seen.every((id: string) => Object.hasOwn(rooms, id)) &&
      (s.cell === "dock" || cells.some((c) => c.item.id === s.cell)) &&
      Object.hasOwn(crests, s.crest) &&
      s.flags.includes(s.crest) &&
      Number.isFinite(s.seconds) &&
      Number.isInteger(s.deaths)
    )
      return s;
  } catch {}
  return null;
}
export type Foe = Point & {
  kind: Kind;
  hp: number;
  max: number;
  base: Point;
  face: number;
  boss: boolean;
  phase: number;
  wait: number;
  wind: number;
  attack: number;
  move: number;
  stun: number;
  slow: number;
  burn: number;
  flash: number;
  launch: number;
};
type Bolt = Point & {
  dx: number;
  dy: number;
  life: number;
  r: number;
  color: string;
  friendly: boolean;
  fire: boolean;
  pool: boolean;
  hit: Set<Foe>;
};
type Fx = Point & { color: string; life: number; radius: number };
const dt = 1 / 60;
export const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const near = (a: Point, b: Point, w = 72, h = 70) => Math.abs(a.x - b.x) < w && Math.abs(a.y - b.y) < h;
const nameOf = (id: string) =>
  id === "Key"
    ? "Warden Key"
    : id === "Double"
      ? "Double Jump"
      : id === "Climb"
        ? "Wall Climb"
        : id === "Stretch"
          ? "Rubber Stretch"
          : id.startsWith("gate:")
            ? "Far-side latch"
            : id.startsWith("clear:")
              ? "Clear the room"
              : id;
export const story: Record<string, string> = {
  dock: "Ace’s Vivre Card is fading. Reach Level 6 before his transfer.",
  bridge: "The Sphinx is awake. Run left!",
  dust: "The bridge gave way. Two overrides seal the pit below.",
  frozen: "Magellan’s poison is spreading. Your strikes are weaker.",
  sanctuary: "“Still breathing? Get over here, straw boy!”",
  ace: "Broken chains. A scrap of paper still burns.",
  shaft: "RED ALERT  ·  Venom rising!",
  riot: "The prisoners have broken loose. Cut a path to the docks!",
  bulkhead: "The old dock! Climb to the upper bulkhead.",
  gates: "The gates are closing. One last warden stands in your way.",
};
export class Run {
  room = rooms.dock;
  flags = new Set(["Rubber"]);
  seen = new Set<string>();
  cell = "dock";
  crest: Crest = "Rubber";
  seconds = 0;
  deaths = 0;
  time = 0;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  face = 1;
  hp = 6;
  haki = 6;
  focus = 0;
  platforms: Platform[] = [];
  on?: Platform;
  ledge: Point = { x: 120, y: ground };
  enemies: Foe[] = [];
  bolts: Bolt[] = [];
  fx: Fx[] = [];
  wave = 0;
  waveDelay = 0;
  pursuit = 0;
  lift = 0;
  camX = 0;
  camY = 0;
  shock = 0;
  freeze = 0;
  lead = 0;
  ignore?: Platform;
  respite = 0;
  chaseProgress = 0;
  panel: "play" | "cell" | "chart" | "end" | "dead" = "play";
  message = "";
  notice = 0;
  invuln = 0;
  hurt = 0;
  parry = 0;
  parryCD = 0;
  dash = 0;
  dashCD = 0;
  dashDir = 1;
  airDash = true;
  double = true;
  dive = false;
  grapple?: Point;
  grace = 0;
  buffer = 0;
  cut = false;
  kick = 0;
  recoil = 0;
  swing = 0;
  cool = 0;
  aim = 0;
  charge = 0;
  held = false;
  strong = false;
  strike = 1;
  fury = 0;
  combo = 0;
  lastStrike = -1;
  skillFlash = 0;
  struck = new Set<Foe>();
  pending: Partial<Controls> = {};
  transition = 0;
  transitionTo?: { id: string; x: number; y?: number; dy: number; duration: number };
  ending = 0;
  cue: (cue: Cue | "alert") => void = () => {};
  persist: (save: Save | null) => void = () => {};
  constructor(s?: Save | null) {
    if (s) {
      this.flags = new Set(s.flags);
      this.cell = s.cell;
      this.crest = s.crest;
      this.seconds = s.seconds;
      this.deaths = s.deaths;
      this.seen = new Set(s.seen);
    }
    this.respawn();
  }
  get space() {
    return terrain(this.room);
  }
  get crew() {
    return Object.keys(allies).filter((n) => this.has(n));
  }
  get trueEnding() {
    return this.crew.length === 6;
  }
  get maxHP() {
    return 6 + this.count("meat");
  }
  get maxHaki() {
    return 6 + this.count("haki") * 2;
  }
  get healTime() {
    return this.has("Ivankov") ? 0.58 : 0.97;
  }
  get power() {
    return (2 + this.count("arm") * 0.55) * (this.poisoned ? 0.55 : 1);
  }
  get poisoned() {
    return (this.room.floor === 5 || this.room.floor === 6) && !this.has("Ivankov");
  }
  get fruit() {
    return crests[this.crest];
  }
  get ready() {
    return this.room.waves.length === 0 || this.has("clear:" + this.room.id);
  }
  get bypass() {
    return (
      this.room.id === "lift" &&
      this.has("Bon Clay") &&
      !this.ready &&
      (this.wave === 3 || (this.wave === 2 && !this.enemies.length))
    );
  }
  get wind() {
    return this.room.id === "snow" ? Math.sin(this.time * 1.62) * 65 : 0;
  }
  get phase3() {
    return this.enemies.some((e) => e.kind === "demon" && e.phase === 3);
  }
  get objective() {
    if (this.bypass) return "Bon Clay’s hatch · Use at the left wall";
    if (this.room.id === "dust")
      return this.has("West") && this.has("East")
        ? "Drop into the open pit east of the snail"
        : "Overrides · " +
            (this.has("West") ? "✓ " : "") +
            "West / " +
            (this.has("East") ? "✓ " : "") +
            "East";
    if (this.room.id === "armory" && this.cell === "cell1B")
      return "Cross the last gap to Blugori Alpha";
    if (this.room.id === "hub" && this.has("gate:armory"))
      return "Climb to the express rail or run east";
    if (this.on?.kind === "rail") return "Express rail · Drop through with Down + Jump";
    if (this.room.id === "watch") {
      const distance = this.x - origin(this.room).x;
      if (distance < 1160) return "Down + Strike to bounce off bats";
      if (distance < 2090) return "The cracked ledges give way";
      if (distance < 3350)
        return this.has("haki1") ? "Keep heading east" : "A Haki Fragment glows above";
      return "Ride the winch, then climb to the bridge";
    }
    if (this.room.id === "forge" && this.has("Double"))
      return "West to the cauldron · East to the trial";
    if (this.room.id === "magma" && this.has("Double")) return "Drop east of the snail to face Magellan";
    if (this.room.id === "ace" && this.has("Flame")) return "The transfer sailed. Escape up the shaft!";
    if (this.room.id === "sanctuary" && this.has("Burst")) return "Enter the tunnel to Eternal Hell";
    if (this.room.id === "baked" && this.has("Bon Clay")) return "Climb the west shaft";
    if (this.room.id === "sear" && this.has("Inazuma")) return "Find the cauldron to the east";
    if (this.room.id === "lab" && this.has("Light")) return "Exit east to Magma Hub";
    if (this.room.id === "vault" && this.has("Stretch")) return "Follow the ember east to Ace’s cell";
    if (this.room.id === "bridge") {
      if (this.x < 465) return "The floor is giving way!";
      if (this.chaseProgress > 0.73) return "Keep left · The bridge is collapsing";
      if (this.chaseProgress > 0.48) return "Climb the ruins · Dash over the breaks";
      if (this.chaseProgress > 0.23) return "Bats ahead · Strike down to bounce";
    }
    if (this.room.id === "shaft" && this.y > this.space.top + 545) {
      if (this.chaseProgress > 0.72) return "Final hooks · Grapple up";
      if (this.chaseProgress > 0.5) return "Slip past the lasers";
      if (this.chaseProgress > 0.24) return "Watch for bats overhead";
    }

    if (this.room.id === "snow" && this.x < 660) return "Climb for ice or descend west for shelter";
    if (this.room.id === "shaft" && this.y < this.space.top + 545)
      return "Head right to Security Landing";
    if (this.room.id === "block" && this.has("gate:armory") && this.has("Buggy"))
      return "Jump to the gold rail above the Watch";
    if (this.room.id === "block" && this.has("meat1")) return "Drop to the lower path with Down + Jump";
    if (this.room.id === "block" && this.has("Buggy")) return "Strike the cracked wall · Return west";
    if (this.room.id === "aviary" && this.has("Climb")) return "West to Sphinx Roost";
    if ((this.room.id === "west" && this.has("West")) || (this.room.id === "east" && this.has("East")))
      return "Walk along the top ledge to Dustbowl";
    if (this.room.id === "pens" && this.has("Mr. 3")) return "Head east to Beastmaster Hub";
    if (this.room.id === "frost" && this.has("Ice")) return "Return east to Blizzard Pass";
    if (this.room.id === "lock" && this.ready) return "Take the Zoan crest or climb east";
    if (this.room.id === "lift" && !this.has("Lift")) return "Use the switch to start the lift";
    if (!this.ready && this.room.waves.length > 1)
      return "Lockdown  ·  Wave " + Math.max(1, this.wave) + " / " + this.room.waves.length;
    if (this.ready && ["alpha", "lift", "duo"].includes(this.room.id))
      return "Pass through the east gate";
    return this.room.goal;
  }
  has = (key: string) => this.flags.has(key);
  count(prefix: string) {
    return [...this.flags].filter((f) => f.startsWith(prefix)).length;
  }
  save(): Save {
    return {
      version: 1,
      cell: this.cell,
      flags: [...this.flags],
      seen: [...this.seen],
      crest: this.crest,
      seconds: this.seconds,
      deaths: this.deaths,
    };
  }
  mark(...keys: string[]) {
    for (const key of keys) this.flags.add(key);
    this.persist(this.save());
  }
  say(text: string, t = 3) {
    this.message = text;
    this.notice = t;
  }
  effect(p: Point, color = "#ffe39c", radius = 55, stop = 0) {
    this.fx.push({ x: p.x, y: p.y - 30, color, radius, life: 0.32 });
    this.freeze = Math.max(stop, this.freeze);
    this.shock = Math.max(this.shock, stop * 1.5);
  }
  respawn() {
    const c = cells.find((c) => c.item.id === this.cell);
    this.panel = "play";
    this.hp = this.maxHP;
    this.haki = this.maxHaki;
    this.enter(c?.room.id ?? "dock", c?.item.x ?? 137, c?.item.y);
  }
  enter(id: string, x: number, y = ground) {
    if (id === "cauldron" && this.has("clear:cauldron")) {
      this.enter("frozen", 970);
      return;
    }
    this.room = rooms[id];
    const offset = origin(this.room);
    x += offset.x;
    y += offset.y;
    this.lead = 0;
    this.ignore = undefined;
    this.respite = 0;
    this.chaseProgress = 0;
    this.time = 0;
    this.lastStrike = -1;
    this.skillFlash = this.shock = this.freeze = 0;
    this.wave = 0;
    this.waveDelay = 0;
    this.lift = 0;
    this.platforms = this.space.platforms.map((p) => ({ ...p }));
    // Before an override the two halves are joined by a solid lock.
    for (const l of this.space.links)
      if (l.type === "fall" && this.lock(l)) {
        this.platforms.push({ x: l.x - l.width! / 2, w: l.width!, y: l.y, kind: "ground" });
      }
    this.enemies = [];
    this.bolts = [];
    this.fx = [];
    this.ledge = { x, y };
    this.swing =
      this.cool =
      this.focus =
      this.charge =
      this.parry =
      this.parryCD =
      this.hurt =
      this.fury =
        0;
    this.held = false;
    this.pending = {};
    this.notice = 0;
    this.transition = 0;
    this.transitionTo = undefined;
    this.face = x > this.space.w * 0.6 ? -1 : 1;
    this.recover();
    if (this.room.id === "shaft") {
      this.cue("alert");
    }
    for (const e of this.space.enemies) this.spawn(e.kind, e.x, e.y);
    if (!this.ready && (id !== "lift" || this.has("Lift"))) this.nextWave();
    if (!this.seen.has(id) && story[id]) this.say(story[id], 4.4);
    this.seen.add(id);
  }
  recover() {
    this.x = this.ledge.x;
    this.y = this.ledge.y;
    this.vy = this.vx = this.dash = this.dashCD = this.buffer = this.kick = this.recoil = 0;
    this.dive = false;
    this.cut = false;
    this.grapple = undefined;
    this.airDash = this.double = true;
    this.on = this.platforms.find(
      (p) => this.y === p.y && (!p.unlock || this.has(p.unlock)) && this.x >= p.x && this.x <= p.x + p.w,
    );
    this.invuln = 1;
    this.grace = this.on ? 6 : 0;
    this.pursuit = this.room.id === "shaft" ? this.y + 295 : this.x + 435;
    this.respite = 1.25;
    this.ignore = undefined;
    this.camX = clamp(this.x - 480, 0, Math.max(0, this.space.w - 960));
    this.camY = Math.min(0, this.y - 375);
    for (const p of this.platforms) if (p.kind === "crumble") p.timer = undefined;
  }
  rest(id: string) {
    if (
      !this.space.items.some((i) => i.type === "cell" && i.id === id && near(i, this, 78, 44)) ||
      !this.on
    )
      return;
    this.cell = id;
    this.hp = this.maxHP;
    this.haki = this.maxHaki;
    this.panel = "cell";
    this.cue("checkpoint");
    this.persist(this.save());
  }
  equip(crest: Crest) {
    if (this.panel !== "cell" || !this.has(crest)) return;
    this.crest = crest;
    this.fury = this.charge = 0;
    this.persist(this.save());
    this.panel = "play";
    this.say(crest + "  ·  " + this.fruit.art);
  }
  active(i: Item) {
    return !this.has(i.id) && i.need.every(this.has);
  }
  take(i: Item) {
    if (i.type === "cell") {
      this.rest(i.id);
      return;
    }
    if (i.id === "Ivankov") {
      this.mark("Ivankov", "Gear 5", "Burst");
      this.hp = this.maxHP;
      this.haki = this.maxHaki;
      this.effect(this, "#fffce3", 410, 6);
      this.say("Poison purged!  ·  Gear 5 and Conqueror’s Haki awakened", 5);
    } else if (i.id === "Flame") {
      this.mark("Flame");
      this.say("Ace is gone. His ember lives on.  ·  Flame unlocked", 5);
    } else {
      this.mark(i.id);
      if (i.id === "Lift") this.nextWave();
      if (i.id.startsWith("meat")) this.hp++;
      if (i.id.startsWith("haki")) this.gain(2);
      const hint = allies[i.id as keyof typeof allies] ?? kit[i.id as keyof typeof kit];
      this.say(
        hint
          ? i.label + "  ·  " + hint
          : i.type === "chest"
            ? i.label + " crest  ·  Equip at a Den Den Mushi"
            : i.label +
              "  ·  " +
              (i.type === "switch"
                ? "Activated"
                : i.id.startsWith("meat")
                  ? "+1 HP"
                  : i.id.startsWith("arm")
                    ? "+ Attack"
                    : "+2 Haki"),
      );
    }
    this.effect(i, "#ffda78", 95, 3);
    this.cue("crystal");
  }
  get interactable() {
    if (!this.on) return;
    return this.space.items.find(
      (i) =>
        this.active(i) &&
        near(i, this, 78, 44) &&
        ["cell", "switch", "chest", "story", "ally", "stat"].includes(i.type),
    );
  }
  get exit() {
    return this.space.links.find((l) => l.type === "smash" && near(this, l, 119, 56));
  }
  lock(l: Link) {
    if (!this.ready && (this.room.id !== "lift" || this.has("Lift"))) return "Lockdown";
    const missing = l.need.filter((n) => !this.has(n));
    return missing.length ? nameOf(missing[0]) : "";
  }
  get prompt() {
    if (this.bypass && this.x < 140) return "Use Bon Clay’s hatch";
    const i = this.interactable;
    if (i) return (i.type === "cell" ? "Rest · " : i.type === "ally" ? "Free " : "") + i.label;
    const l = this.exit;
    if (!l) return "";
    return this.lock(l) ? "" : "Jump · Down + Cast";
  }
  travel(l: Link) {
    if (this.lock(l)) {
      this.say(this.lock(l) + " required", 1);
      return;
    }
    if (l.type === "gate") this.mark("gate:" + this.room.id);
    if (l.type === "trail") return;
    const vertical = l.type !== "walk";
    this.transition = vertical ? 0.3 : 0.07;
    this.transitionTo = {
      id: l.to,
      x: l.at,
      y: l.landing,
      dy: l.type === "rise" || l.type === "gate" ? -1 : vertical ? 1 : 0,
      duration: this.transition,
    };
    this.cue(vertical ? "shutter" : "step");
  }
  spawn(kind: Kind, x: number, y = ground) {
    const [row, hp] = roster[kind];
    const boss = row <= 8 && !["white", "axe"].includes(kind);
    this.enemies.push({
      kind,
      hp,
      max: hp,
      x,
      y,
      base: { x, y },
      face: -1,
      boss,
      phase: 1,
      wait: boss ? 0.93 : 0.54 + this.enemies.length * 0.14,
      wind: 0,
      attack: 0,
      move: 0,
      stun: 0,
      slow: 0,
      burn: 0,
      flash: 0,
      launch: 0,
    });
  }
  nextWave() {
    const pack = this.room.waves[this.wave++];
    pack.forEach((k, i) =>
      this.spawn(k, this.space.w * [0.73, 0.29, 0.55, 0.9][i], k === "bat" ? 261 : ground),
    );
    this.waveDelay = 0;
    this.cue("shutter");
  }
  clearWave() {
    if (this.wave < this.room.waves.length) {
      if (!this.waveDelay) {
        this.waveDelay = this.has("Bon Clay") && this.room.id === "lift" && this.wave === 2 ? 4 : 1.1;
        return;
      }
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) this.nextWave();
      return;
    }
    const id = this.room.id;
    if (id === "gates") {
      this.bolts = [];
      this.ending = 3.8;
      this.cue("slam");
      this.say(this.trueEnding ? "“Everybody aboard!”" : "“Keep going, Straw Hat!”", 3.8);
      return;
    }
    this.mark("clear:" + id, ...(id === "alpha" ? ["Key", "Dash"] : id === "pit" ? ["Dive"] : []));
    this.cue("shutter");
    this.bolts = [];
    if (id === "alpha") {
      this.say("Warden Key  ·  Rubber Dash unlocked", 4);
    } else if (id === "pit") {
      this.say("Dive unlocked  ·  Jump, then Down + Cast on the crack", 5);
    } else if (id === "cauldron") {
      this.say("The poison takes hold…");
      this.transition = 1.65;
      this.transitionTo = { id: "frozen", x: 970, dy: 1, duration: 1.65 };
    } else this.say("Lockdown lifted");
  }
  gain(n: number) {
    this.haki = Math.min(this.maxHaki, this.haki + n);
  }
  damage(n = 1, element = false, fall = false) {
    if ((!fall && (this.invuln > 0 || this.dash > 0)) || this.panel !== "play") return;
    this.hp = Math.max(
      0,
      this.hp -
        n * (element && this.has("Mr. 3") ? 0.5 : 1) * (!fall && this.crest === "Dark" ? 1.25 : 1),
    );
    this.fury = this.focus = this.charge = 0;
    this.invuln = 1;
    this.hurt = 0.22;
    this.cue("hurt");
    this.effect(this, "#ff654e", 62, 4);
    if (this.hp <= 0) {
      this.panel = "dead";
      this.deaths++;
      this.persist(this.save());
    } else if (fall) this.recover();
  }
  hit(e: Foe, n: number, melee = false) {
    if (e.hp <= 0) return;
    e.hp -= n;
    e.flash = 0.13;
    if (melee) {
      this.gain(this.has("Inazuma") ? 1.2 : 1);
      if (this.crest === "Zoan") this.fury = Math.min(5, this.fury + 1);
      if (this.crest === "Ice") e.slow = 2;
      if (this.crest === "Flame") e.burn = 2;
      if (this.crest === "Dark") e.x += (this.x - e.x) * 0.24;
      if (this.strong && !e.boss) e.stun = 0.56;
    }
    this.effect(e, this.fruit.color, e.hp <= 0 ? 86 : 47, e.hp <= 0 ? 4 : 2);
    this.cue("hit");
  }
  bounce() {
    this.vy = -this.fruit.bounce;
    this.cut = false;
    this.on = undefined;
    this.grace = 0;
    this.double = this.airDash = true;
    this.dashCD = 0;
    if (this.crest === "Zoan") {
      this.kick = 0.12;
      this.vx = 390 * this.face;
    }
    this.cue("pogo");
    this.effect(this, this.fruit.color, 60, 2);
  }
  strikeNow(aim: number, strong = false) {
    this.swing = 0.18;
    this.cool = this.fruit.delay * (1 - this.fury * 0.072);
    this.aim = aim;
    this.strong = strong;
    this.strike = this.face;
    this.combo = this.time - this.lastStrike < this.fruit.delay + 0.32 ? (this.combo + 1) % 3 : 0;
    this.lastStrike = this.time;
    this.struck.clear();
    this.cue("slash");
  }
  get reach() {
    return this.fruit.reach * (this.strong ? 1.55 : 1);
  }
  attack() {
    const down = this.aim > 0;
    for (const e of this.enemies) {
      const dx = (e.x - this.x) * this.strike,
        dy = e.y - this.y;
      if (this.struck.has(e) || e.hp <= 0) continue;
      if (
        this.aim
          ? Math.abs(dx) > (e.boss ? 80 : 58) ||
            dy * this.aim < (down ? 9 : -30) ||
            dy * this.aim > this.reach + 44
          : dx < -25 || dx > this.reach + 24 || Math.abs(dy) > (e.boss ? 104 : 72)
      )
        continue;
      this.struck.add(e);
      if (e.kind === "shield" && !this.aim && !e.stun && (this.x - e.x) * e.face > 0) {
        this.cue("clink");
        this.effect(e);
        continue;
      }
      this.hit(e, this.power * (this.strong ? 2.6 : 1) * (1 + this.fury * 0.14), true);
      if (down && this.vy >= 0) this.bounce();
    }
    for (const i of this.space.items) {
      if (!["wall", "crate"].includes(i.type) || !this.active(i) || !near(i, this, this.reach + 10, 96))
        continue;
      this.mark(i.id);
      this.cue("break");
      this.effect(i);
      if (i.type === "crate") this.gain(1);
    }
    if (down && this.vy >= 0) {
      if (this.crest === "Gear 5")
        for (const b of this.bolts)
          if (!b.friendly && near(this, b, 69, 106) && b.y > this.y - 25) {
            b.friendly = true;
            b.pool = false;
            b.dx = this.face * 600;
            b.dy = -70;
            b.life = 1.6;
            this.bounce();
            break;
          }
      if (
        this.room.scene &&
        this.room.pit === "thorns" &&
        this.y > 402 &&
        this.y < 522 &&
        !this.on &&
        !this.platforms.some((p) => p.y >= this.y && p.x <= this.x && p.x + p.w >= this.x)
      )
        this.bounce();
    }
  }
  cast(aim: number) {
    if (aim > 0 && !this.on && this.has("Dive")) {
      this.dive = true;
      this.dash = 0;
      this.cut = false;
      this.vy = 1070;
      this.cue("dash");
      return;
    }
    if (this.haki < 3) {
      this.say("Land strikes to build Haki", 1.4);
      return;
    }
    const burst = aim < 0 && this.has("Burst");
    this.haki -= 3;
    if (!burst) this.skillFlash = 0.26;
    if (!burst && this.crest === "Ice" && !this.on && aim >= 0) {
      this.platforms.push({ x: this.x - 77, w: 154, y: this.y, kind: "ice", timer: 3.2 });
      this.vy = 0;
      this.airDash = this.double = true;
      this.dashCD = 0;
    } else if (!burst && this.crest === "Flame") {
      this.fire(this.x, this.y - 43, 648 * this.face, 0, 36, "#ff8946", 1.9, true);
      if (!this.on) {
        this.recoil = 0.16;
        this.vx = -430 * this.face;
      }
    } else {
      const dark = this.crest === "Dark" && !burst;
      const radius = burst ? 350 : dark ? 307 : this.crest === "Light" ? 255 : 184;
      this.effect(this, burst ? "#ff7373" : this.fruit.color, radius, 3);
      for (const e of this.enemies)
        if (near(e, this, radius, radius)) {
          e.stun = burst ? (e.boss ? 0.5 : 2.5) : e.boss ? 0 : 0.38;
          if (dark) {
            e.x = this.x + (e.x > this.x ? 52 : -52);
            this.gain(1.8);
          } else if (burst) e.x = clamp(e.x + Math.sign(e.x - this.x) * 107, 32, this.space.w - 32);
          if (this.crest === "Ice") e.slow = 3;
          this.hit(e, this.power * (burst ? 1 : dark ? 4.4 : 2.2));
        }
      if (dark)
        for (const b of this.bolts)
          if (near(b, this, radius, radius)) {
            b.friendly = true;
            b.pool = false;
            b.dx = Math.sign(b.x - this.x) * 590;
            b.dy = 0;
            b.x = this.x;
            b.y = this.y - 42;
          }
      if (!burst && this.crest === "Zoan") {
        this.recoil = 0.18;
        this.vx = this.face * 780;
      }
    }
    this.cue("cast");
  }
  slam() {
    this.dive = false;
    this.effect(this, this.fruit.color, 183, 4);
    this.cue("slam");
    for (const e of this.enemies)
      if (near(e, this, 183, 104)) {
        this.hit(e, this.power * 1.65);
        if (this.crest === "Gear 5") {
          e.launch = 0.72;
          e.stun = 0.76;
        }
      }
    for (const i of this.space.items) if (i.type === "barrier" && near(i, this, 179)) this.mark(i.id);
    const l = this.exit;
    if (l?.type === "smash") this.travel(l);
  }

  fire(
    x: number,
    y: number,
    dx: number,
    dy: number,
    r: number,
    color: string,
    life: number,
    fire = false,
    pool = false,
  ) {
    this.bolts.push({ x, y, dx, dy, r, color, life, fire, pool, friendly: fire, hit: new Set() });
  }
  stepShots() {
    for (const b of this.bolts) {
      b.x += b.dx * dt;
      b.y += b.dy * dt;
      b.life -= dt;
      if (b.friendly) {
        for (const e of this.enemies)
          if (!b.hit.has(e) && near(b, { x: e.x, y: e.y - 38 }, b.r + 32, b.r + 46)) {
            this.hit(e, this.power * (b.fire ? 2.5 : 3.5));
            b.hit.add(e);
          }
        if (b.fire)
          for (const i of this.space.items)
            if (i.type === "barrier" && this.active(i) && near(i, b, 50, 130)) {
              this.mark(i.id);
              this.effect(i);
            }
      } else if (near({ x: this.x, y: this.y - 29 }, b, b.r + 13, b.pool ? 36 : b.r + 25)) {
        if (this.parry > 0 && !b.pool) {
          b.life = 0;
          this.gain(1);
          this.cue("parryPerfect");
        } else this.damage(1, b.color !== "#ffcd83");
      }
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
  }
  stepEnemy(e: Foe) {
    if (e.hp <= 0 || Math.abs(this.x - e.x) > 1210 || Math.abs(this.y - e.base.y) > 670) return;
    const k = e.kind,
      fly = k === "bat",
      wolf = k === "wolf" || k === "white",
      heavy = k === "bull" || k === "rhino" || k === "axe" || k === "alpha";
    const poison = k === "venom" || k === "demon";
    const t = e.slow > 0 ? dt * 0.47 : dt;
    e.slow = Math.max(0, e.slow - dt);
    e.flash = Math.max(0, e.flash - dt);
    if (e.burn > 0) {
      e.hp -= 1.5 * dt;
      e.burn -= dt;
    }
    if (e.launch > 0) {
      e.launch = Math.max(0, e.launch - dt);
      e.y = e.base.y - Math.sin((e.launch / 0.72) * Math.PI) * 163;
    }
    const phase =
      k === "demon"
        ? e.hp <= e.max / 3
          ? 3
          : e.hp <= (e.max * 2) / 3
            ? 2
            : 1
        : e.hp <= e.max / 2
          ? 2
          : 1;
    if (e.boss && phase > e.phase) {
      if (k === "demon" && phase === 3) this.ledge = { x: this.space.w * 0.5, y: ground };
      e.phase = phase;
      this.cue("roar");
      this.effect(e, "#ff785f", 150, 5);
      if (k === "alpha") this.spawn("bat", this.space.w / 2, 262);
      if (k === "hanny") {
        this.spawn("rhino", this.space.w - 105);
        this.say("Minorhinoceros breaks through!");
      }
      if (k === "demon")
        this.say(phase === 2 ? "Venom Hydra" : "Hell’s Judgment  ·  The dock is breaking!");
    }
    if (e.stun > 0) {
      e.stun = Math.max(0, e.stun - dt);
      e.wind = e.attack = 0;
      e.wait = 0.36;
      return;
    }
    const dx = this.x - e.x;
    const range = heavy ? 116 : e.boss ? 102 : fly ? 41 : wolf ? 57 : 85;
    const charge =
      k === "rhino" ||
      (k === "bull" && (phase === 2 ? e.move % 3 !== 1 : e.move % 2 === 0)) ||
      (k === "alpha" && e.move % 2 === 0);
    const lunge =
      charge || wolf || fly || k === "hanny" || k === "shield" || (k === "demon" && phase === 3);
    const floor = this.platforms.find(
      (p) => p.y === e.base.y && e.base.x >= p.x && e.base.x <= p.x + p.w,
    );
    const lo = k === "demon" && phase === 3 ? 152 : fly ? e.base.x - 118 : (floor?.x ?? 0) + 22,
      hi =
        k === "demon" && phase === 3
          ? this.space.w - 152
          : fly
            ? e.base.x + 118
            : (floor ? floor.x + floor.w : this.space.w) - 22;
    if (e.wind > 0) {
      e.wind = Math.max(0, e.wind - t);
      if (!e.wind) {
        e.attack = charge ? 0.8 : lunge ? 0.36 : 0.21;
        this.cue("bossAttack");
        if (k === "bull" && !charge)
          for (const s of [-1, 1]) this.fire(e.x, ground - 14, s * 315, 0, 14, "#ffcd83", 1.9);
        if (poison) {
          const red = k === "demon" && phase === 3,
            color = red ? "#ff354e" : "#d071ff";
          this.fire(e.x + e.face * 95, ground - 4, 0, 0, 57, color, 4, false, true);
          if (k === "venom" || phase > 1) {
            for (let i = 0; i < (phase === 2 ? 3 : 2); i++)
              this.fire(e.x, ground - 45 - i * 92, e.face * (300 + i * 53), 0, 19, color, 3);
            this.fire(e.x, e.y - 105, dx * 1.35, (this.y - e.y + 54) * 1.35, 22, color, 2.5);
          }
        }
      }
    } else if (e.attack > 0) {
      e.attack = Math.max(0, e.attack - t);
      if (lunge) e.x += e.face * (charge ? 668 : fly ? 275 : 464) * t;
      if (k === "hanny" && e.move % 2) e.y = e.base.y - 129 * Math.sin((e.attack / 0.36) * Math.PI);
      if (fly) e.y += clamp(this.y - e.y, -250 * t, 250 * t);
      if (k === "bull" && (e.x < lo || e.x > hi)) e.face *= -1;
      if (k === "demon" && phase === 3 && Math.floor(e.attack * 60) % 6 === 0)
        this.fire(e.x, ground - 3, 0, 0, 36, "#fe284e", 2.8, false, true);
      if (near(this, e, range, fly ? 61 : 73) && (dx * e.face > -32 || lunge)) {
        if (this.parry > 0) {
          this.cue("parryPerfect");
          this.gain(2);
          e.stun = 1.04;
          e.attack = 0;
          this.hit(e, 3);
          this.invuln = 0.48;
          this.effect(e, "#99ffff", 118, 5);
        } else this.damage(heavy ? 1.5 : 1, poison);
      }
      if (!e.attack) e.wait = k === "hanny" ? 0.39 : phase === 2 && heavy ? 0.5 : 0.85;
    } else {
      e.wait -= t;
      e.face = Math.sign(dx) || 1;
      if (fly) e.y += (e.base.y + Math.sin(this.time * 3) * 19 - e.y) * 0.09;
      if (Math.abs(dx) > (poison ? 220 : range * 0.78) && Math.abs(dx) < (e.boss ? 1000 : 420))
        e.x += e.face * t * (wolf ? 156 : k === "hanny" ? 181 : fly ? 35 : 89);
      if (
        e.wait <= 0 &&
        Math.abs(dx) < (poison || e.boss ? 900 : fly ? 173 : wolf ? 218 : 153) &&
        Math.abs(this.y - e.y) < (e.boss ? 420 : 156)
      ) {
        e.move++;
        e.wind = fly
          ? 0.36
          : wolf
            ? 0.27
            : k === "hanny"
              ? 0.38
              : heavy
                ? phase === 2
                  ? 0.49
                  : 0.72
                : 0.55;
        this.cue("telegraph");
      }
    }
    e.x = clamp(e.x, lo, hi);
  }
  hazardPhase(h: Hazard) {
    return (this.time * 0.46 + Math.abs(h.x + h.y) * 0.0037) % 1;
  }
  stepHazards() {
    const id = this.room.id;
    for (const h of this.space.hazards) {
      const u = this.hazardPhase(h);
      if (h.type === "icicle") {
        if (u > 0.48 && near(this, { x: h.x, y: h.y - 335 + (u - 0.48) * 760 }, 32, 57)) this.damage();
      } else if (
        (h.type === "vent" || h.type === "laser") &&
        u > 0.61 &&
        Math.abs(this.x - h.x) < 24 &&
        this.y <= h.y + 54 &&
        this.y > h.y - h.h
      )
        this.damage(1, h.type === "vent");
    }
    this.respite = Math.max(0, this.respite - dt);
    if (id === "bridge") {
      this.chaseProgress = clamp(1 - this.x / this.space.w, 0, 1);
      const speed = 155 + this.chaseProgress * 78;
      if (!this.respite) this.pursuit = Math.min(this.pursuit - speed * dt, this.x + 335);

      if (this.pursuit < this.x + 51) {
        this.damage(1, false, true);
        return;
      }
    }
    if (id === "shaft") {
      this.chaseProgress = clamp((ground - this.y) / (ground - this.room.top - 325), 0, 1);
      if (!this.respite)
        this.pursuit = Math.min(this.pursuit - (119 + this.chaseProgress * 55) * dt, this.y + 260);
      if (this.y > this.pursuit) {
        this.damage(1, true, true);
        return;
      }
    }
    for (const l of this.space.links)
      if (
        l.type === "fall" &&
        !this.lock(l) &&
        this.y > l.y + 48 &&
        Math.abs(this.x - l.x) < l.width! / 2 + 45
      ) {
        this.travel(l);
        return;
      }
    if (this.y > 546 || this.y > this.ledge.y + 800) this.damage(1, this.room.pit === "fire", true);
  }
  move(a: Controls) {
    const dir = a.dir,
      aim = a.aim ?? 0;
    if (this.on && a.jump && aim > 0 && ["ledge", "rail", "ice", "crumble"].includes(this.on.kind)) {
      this.ignore = this.on;
      this.on = undefined;
      this.y += 3;
      this.vy = 140;
      this.grace = 0;
      this.buffer = 0;
    } else if (a.jump) this.buffer = 8;
    if (this.on) this.grace = 7;

    const wall =
      this.has("Climb") &&
      !this.on &&
      ((this.x <= 19 && dir < 0) || (this.x >= this.space.w - 19 && dir > 0));
    if (this.buffer > 0) {
      const anchor =
        this.has("Stretch") &&
        aim < 0 &&
        this.space.hazards.find(
          (h) => h.type === "anchor" && this.y - h.y > 84 && near(this, h, 405, 523),
        );
      if (anchor) {
        this.grapple = anchor;
        this.buffer = 0;
        this.dash = 0;
        this.cue("leap");
      } else if (this.grace > 0 || wall || (this.double && this.has("Double"))) {
        if (!this.grace && !wall) this.double = false;
        if (wall) {
          this.kick = 0.14;
          this.vx = -dir * 375;
          this.airDash = true;
        }
        this.buffer = this.grace = 0;
        this.on = undefined;
        this.vy = -850;
        this.cut = true;
        this.dive = false;
        this.cue(wall ? "wallKick" : this.double ? "jump" : "doubleJump");
      }
    }
    if (this.grapple) {
      const h = this.grapple;
      this.x += (h.x - this.x) * 0.21;
      this.y -= 1160 * dt;
      this.on = undefined;
      if (this.y < h.y + 16) {
        this.grapple = undefined;
        this.vy = -100;
        this.airDash = this.double = true;
        this.cut = false;
      }
      return;
    }
    if (!a.jumpHeld && this.cut && this.vy < 0) {
      this.vy *= 0.52;
      this.cut = false;
    }
    if (a.dash && this.has("Dash") && !this.dashCD && this.airDash) {
      this.dash = 10;
      this.dashDir = this.face;
      this.dashCD = this.has("Jinbe") ? 0.38 : 0.55;
      this.airDash = false;
      this.dive = false;
      this.cue("dash");
    }
    if (this.dash) {
      this.vx = (this.crest === "Rubber" ? 1260 : 1180) * this.dashDir;
      this.vy = 0;
      if (this.crest === "Light") {
        this.vx = 11800 * this.dashDir;
        this.invuln = 0.24;
        this.dash = 1;
      }
    } else {
      if (!this.kick && !this.recoil) {
        const target = dir * (this.on?.kind === "rail" ? 665 : 288) + (this.on ? 0 : this.wind);
        this.vx = this.room.id === "frost" && this.on ? this.vx * 0.87 + target * 0.13 : target;
      }
      this.vy = this.dive ? 1070 : Math.min(wall ? 81 : 890, this.vy + (this.vy < 0 ? 2080 : 2830) * dt);
    }
    const prevX = this.x;
    this.x = clamp(this.x + this.vx * dt, 16, this.space.w - 16);
    for (const i of this.space.items)
      if (i.type === "barrier" && this.active(i) && prevX < i.x) this.x = Math.min(i.x - 31, this.x);
    const oldY = this.y;
    this.y += this.vy * dt;
    // Keep chained wall kicks inside the authored ceiling.
    if (this.y < this.space.top + 75) {
      this.y = this.space.top + 75;
      this.vy = 0;
    }
    const was = this.on;
    this.on = undefined;
    for (const p of this.platforms) {
      if (
        p === this.ignore ||
        (p.unlock && !this.has(p.unlock)) ||
        (p.kind === "edge" && this.phase3) ||
        (p.kind === "crumble" && p.timer !== undefined && p.timer <= 0)
      )
        continue;
      if (this.vy >= 0 && oldY <= p.y && this.y >= p.y && this.x >= p.x - 9 && this.x <= p.x + p.w + 9) {
        this.on = p;
        this.y = p.y;
        this.vy = 0;
        this.cut = false;
        this.double = this.airDash = true;
      }
    }
    if (this.ignore && this.y > this.ignore.y + 38) this.ignore = undefined;
    if (this.on) {
      if (this.on.kind === "crumble" && this.on.timer === undefined) this.on.timer = 0.77;
      if (this.on.kind === "rest" && this.on !== was) {
        const next = this.on.x + this.on.w / 2;
        if (Math.abs(this.ledge.x - next) > 400 || this.ledge.y !== this.on.y) {
          this.respite = 1.55;
          if (!this.notice) this.say("Breather ledge", 0.85);
        }
        this.ledge = { x: next, y: this.on.y };
      }
      if (this.dive) this.slam();
      else if (!was) this.cue("land");
    }
    this.grace = Math.max(0, this.grace - 1);
    this.buffer = Math.max(0, this.buffer - 1);
    this.dash = Math.max(0, this.dash - 1);
  }
  step(a: Controls) {
    if (this.panel !== "play") return;
    if (this.ending > 0) {
      this.ending -= dt;
      if (this.ending <= 0) {
        this.panel = "end";
        this.persist(null);
      }
      return;
    }
    if (this.transitionTo) {
      this.transition -= dt;
      if (this.transition <= 0) {
        const { id, x, y } = this.transitionTo;
        this.enter(id, x, y);
      }
      return;
    }
    if (this.freeze > 0) {
      this.freeze--;
      for (const key of ["jump", "cast", "parry", "dash", "use", "hit"] as const)
        if (a[key]) this.pending[key] = true;
      return;
    }
    a = { ...a, ...this.pending };
    this.pending = {};
    this.time += dt;
    this.seconds += dt;
    for (const key of [
      "notice",
      "skillFlash",
      "hurt",
      "invuln",
      "cool",
      "swing",
      "dashCD",
      "parry",
      "parryCD",
      "kick",
      "recoil",
      "shock",
    ] as const)
      this[key] = Math.max(0, this[key] - dt);
    this.fx = this.fx.filter((f) => (f.life -= dt) > 0);
    for (const p of this.platforms) {
      if (p.timer !== undefined) p.timer -= dt;
      if (p.motion) {
        const { base, range, period } = p.motion;
        p.y = base + range * Math.sin((this.time * Math.PI * 2) / period);
        if (this.on === p) this.y = p.y;
      }
    }
    if (this.platforms.some((p) => p.kind === "ice" && p.timer! <= 0)) {
      this.platforms = this.platforms.filter((p) => p.kind !== "ice" || p.timer! > 0);
    }
    if (a.dir) this.face = Math.sign(a.dir);
    if (a.use && this.on) {
      if (this.bypass && this.x < 140) {
        this.enemies = [];
        this.wave = 3;
        this.clearWave();
        this.mark("armBypass");
        this.say("Bon Clay’s bypass  ·  + Attack");
        return;
      }
      if (this.interactable) {
        this.take(this.interactable);
        return;
      }
    }
    if (a.parry && !this.parryCD) {
      this.parry = 0.21;
      this.parryCD = 0.48;
      this.cue("parryAttempt");
    }
    if (a.cast) this.cast(a.aim ?? 0);
    if (!this.cool && a.hit && (!this.held || this.crest !== "Rubber")) this.strikeNow(a.aim ?? 0);
    if (this.held && !a.hit && this.charge >= 0.54) this.strikeNow(a.aim ?? 0, true);
    this.charge = this.crest === "Rubber" && a.hit ? this.charge + dt : 0;
    this.held = a.hit;
    if (a.heal && !a.hit && !a.dir && this.on && this.hp < this.maxHP && this.haki >= 3 && !this.hurt) {
      this.focus += dt;
      if (this.focus >= this.healTime) {
        this.haki -= 3;
        this.hp = Math.min(this.maxHP, this.hp + 1);
        this.focus = 0;
        this.cue("heal");
        this.effect(this, "#77ffe7", 99);
      }
    } else this.focus = 0;
    this.move(a);
    if (this.transitionTo) return;
    if (this.room !== this.space) {
      const next = areaAt(this.x, this.y);
      if (next !== this.room) {
        this.room = next;
        this.seen.add(next.id);
        if (next.id === "armory" && !this.has("gate:armory")) {
          this.mark("gate:armory");
          this.say("Express rail opened above the Watch");
          this.cue("shutter");
        }
      }
    }
    // Walking onto the snail's plinth sets a safe retry, without stopping
    // the run or refilling. Interact to heal and change crests.
    if (this.on) {
      const snail = this.space.items.find((i) => i.type === "cell" && near(this, i, 72, 16));
      if (snail && this.cell !== snail.id) {
        this.ledge = { x: snail.x, y: snail.y };
        this.cell = snail.id;
        this.persist(this.save());
        this.cue("checkpoint");
        this.say("Den Den Mushi · Return point saved", 1.7);
      }
    }
    if (this.swing) this.attack();
    for (const e of this.enemies) this.stepEnemy(e);
    this.stepShots();
    this.stepHazards();
    if (this.panel !== "play" || this.transitionTo) return;
    // A reflected projectile can cross the phase threshold after the AI tick.
    const hanny = this.enemies.find((e) => e.kind === "hanny" && e.phase === 1 && e.hp <= 0);
    if (hanny) this.spawn("rhino", this.space.w - 105);
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    if (this.room.id === "lift" && this.has("Lift") && !this.ready) this.lift += dt * 91;
    if (!this.ready && !this.enemies.length && (this.room.id !== "lift" || this.has("Lift")))
      this.clearWave();
    if (this.transitionTo) return;
    for (const l of this.space.links) {
      if (l.type === "smash" || l.type === "fall") continue;
      const edge =
        l.x === 0
          ? a.dir < 0 && this.x < 21
          : l.x === this.space.w && a.dir > 0 && this.x > this.space.w - 21;
      if (edge && Math.abs(this.y - l.y) < 38 && this.on && !this.lock(l)) {
        this.travel(l);
        break;
      }
    }
  }
}
