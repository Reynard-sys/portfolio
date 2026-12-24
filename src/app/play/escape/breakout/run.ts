import {
  allies,
  crests,
  depthAtY,
  floorNumber,
  floors,
  kit,
  roster,
  world,
  zoneAt,
  WORLD_H,
  WORLD_W,
  type ArenaDef,
  type Crest,
  type Hazard,
  type Item,
  type Kind,
  type Platform,
  type Point,
  type Solid,
  type Zone,
} from "./world";
import type { Input, Cue } from "../engine";

export type Controls = Input & { use?: boolean };
export const SAVE = "arcade:escape:breakout:3";

export type Save = {
  version: 3;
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
      s?.version === 3 &&
      Array.isArray(s.flags) &&
      s.flags.every((f: unknown) => typeof f === "string") &&
      Array.isArray(s.seen) &&
      s.seen.every((id: string) => Object.hasOwn(world.zoneById, id)) &&
      (s.cell === "dock" || world.cells.some((c) => c.item.id === s.cell)) &&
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
  id: string;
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
  arenaId?: string;
};

export type Bolt = Point & {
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

export type Fx = Point & { color: string; life: number; radius: number };

const dt = 1 / 60;
const HALF_W = 16;
const BODY_H = 64;

export const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const near = (a: Point, b: Point, w = 72, h = 70) => Math.abs(a.x - b.x) < w && Math.abs(a.y - b.y) < h;

export const story: Record<string, string> = {
  dock: "Ace’s Vivre Card burns faint. Enter Impel Down and descend to Level 6.",
  hub: "Anchorworks Hub · Climb for Buggy or drop down the shaft into Crimson Watch.",
  kennels: "Level 2 · Wild Beast Hell. Follow the zig-zag canyon deeper!",
  bridge: "The Sphinx is awake! Run west before the bridge collapses!",
  dust: "Level 3 · Starvation Hell. Flip both tower overrides to blast open the center pit.",
  magma: "Level 4 · Blazing Hell. Find Double Jump east before plunging into the Cauldron.",
  frozen: "Magellan’s poison is spreading! Push west through Freezing Hell for shelter.",
  sanctuary: "Level 5.5 · Newkama Land — “Still breathing? Get over here, straw boy!”",
  abyss: "Level 6 · Eternal Hell (−950m). Ace’s cell lies at the bottom of the vault.",
  ace: "Broken chains and a smoldering Vivre Card. Take it — then rocket UP the shaft!",
  shaft: "RED ALERT!! Purple venom rising — grapple & climb back to the surface!",
  lift: "Defend the rising Cargo Lift as it climbs back toward Level 3!",
  riot: "The Great Riot! Climb the prison tiers and smash the barricades!",
  bulkhead: "The sea bulkhead! Grapple straight up into daylight!",
  gates: "0m SEA LEVEL · Gates of Justice! Defeat Magellan before the gates close!",
};

export class Run {
  zone: Zone = world.zoneById.dock;
  flags = new Set<string>(["Rubber"]);
  seen = new Set<string>(["dock"]);
  cell = "dock";
  crest: Crest = "Rubber";
  seconds = 0;
  deaths = 0;
  time = 0;

  x = 180;
  y = 440;
  vx = 0;
  vy = 0;
  face = 1;
  hp = 6;
  haki = 6;
  focus = 0;

  platforms: Platform[] = [];
  onGround = true;
  on?: Platform;
  wallDir = 0;
  ledge: Point = { ...world.metrics.dockSpawn };

  enemies: Foe[] = [];
  bolts: Bolt[] = [];
  fx: Fx[] = [];
  trail: Point[] = [];

  activeArena?: ArenaDef;
  wave = 0;
  waveDelay = 0;
  liftY = world.metrics.liftBottomY;

  // Chases (Sphinx on bridge, Rising Venom in Lockdown Shaft)
  sphinxActive = false;
  sphinxX = world.metrics.sphinxStartX;
  venomActive = false;
  venomY = world.metrics.venomStartY;
  respite = 0;
  chaseProgress = 0;

  // Camera & Subtle Squared-Trauma Juice (0..1)
  camX = 0;
  camY = 40;
  leadX = 0;
  leadY = 0;
  lookHold = 0;
  lookY = 0;
  trauma = 0;
  freeze = 0;

  // UI Banners & State
  panel: "play" | "cell" | "chart" | "end" | "dead" = "play";
  message = "";
  notice = 0;
  floorBanner = "";
  floorBannerSub = "";
  floorBannerTimer = 0;
  lastFloor = 1;

  // Combat & Traversal Timers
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
    this.resetWorldEntities();
    this.respawn();
  }

  /** Compatibility alias for HUD & components referencing `g.room`. */
  get room(): Zone {
    return this.zone;
  }

  get depthMeters(): number {
    return depthAtY(this.y);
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
    return (this.zone.floor === 5 || this.zone.floor === 6) && !this.has("Ivankov");
  }
  get fruit() {
    return crests[this.crest];
  }
  get ready() {
    return !this.activeArena;
  }
  get bypass() {
    return (
      this.activeArena?.id === "lift" &&
      this.has("Bon Clay") &&
      (this.wave === 3 || (this.wave === 2 && !this.enemies.some((e) => e.arenaId === "lift")))
    );
  }
  get wind() {
    return this.zone.id === "snow" ? Math.sin(this.time * 1.62) * 58 : 0;
  }
  get phase3() {
    return this.enemies.some((e) => e.kind === "demon" && e.phase === 3);
  }

  get objective(): string {
    if (this.bypass) return "Bon Clay’s hatch · Press R at the left lift wall!";
    if (this.activeArena) {
      if (this.activeArena.waves.length > 1)
        return `Lockdown · Wave ${Math.max(1, this.wave)} / ${this.activeArena.waves.length}`;
      return this.zone.goal;
    }
    if (this.zone.id === "dust") {
      return this.has("West") && this.has("East")
        ? "Center Blast Door open · Plunge down to Minotaurus Pit!"
        : `Overrides · ${this.has("West") ? "✓ " : ""}West / ${this.has("East") ? "✓ " : ""}East`;
    }
    if (this.zone.id === "pit" && this.has("Dive") && !this.has("smash:pit"))
      return "Jump and press Down + Cast (Dive) to smash the cracked floor!";
    if (this.zone.id === "magma" && this.has("Double"))
      return "Cauldron Chute open · Drop straight down to face Magellan!";
    if (this.zone.id === "sanctuary" && this.has("Burst"))
      return "Secret Tunnel open · Plunge east into Level 6 Eternal Hell!";
    if (this.zone.id === "ace" && this.has("Flame"))
      return "RED ALERT! Climb & grapple straight UP the Lockdown Shaft!";
    return this.zone.goal;
  }

  has = (key: string) => this.flags.has(key);
  count(prefix: string) {
    return [...this.flags].filter((f) => f.startsWith(prefix)).length;
  }
  save(): Save {
    return {
      version: 3,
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
  say(text: string, t = 3.2) {
    this.message = text;
    this.notice = t;
  }
  addTrauma(amount: number) {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }
  effect(p: Point, color = "#ffe39c", radius = 55, stop = 0) {
    this.fx.push({ x: p.x, y: p.y - 30, color, radius, life: 0.34 });
    this.freeze = Math.max(stop, this.freeze);
    if (stop >= 4) this.addTrauma(0.32);
    else if (stop >= 2) this.addTrauma(0.16);
  }

  solidActive = (s: Solid): boolean => {
    if (s.id && this.has(s.id)) return false;
    if (s.openWhen && s.openWhen.every(this.has)) return false;
    return true;
  };

  activeItem = (it: Item): boolean => {
    if (it.type === "cell") return true;
    if (this.has(it.id)) return false;
    return it.need.every(this.has);
  };

  resetWorldEntities() {
    this.platforms = world.platforms.map((p) => ({ ...p }));
    this.liftY = this.has("clear:lift") ? world.metrics.liftTopY : world.metrics.liftBottomY;
    const liftPlat = this.platforms.find((p) => p.id === "cargo-lift");
    if (liftPlat) liftPlat.y = this.liftY;

    this.enemies = world.enemies.map((sp) => this.makeFoe(sp.id, sp.kind, sp.x, sp.y));
    this.bolts = [];
    this.fx = [];
    this.activeArena = undefined;
    this.wave = 0;
    this.waveDelay = 0;
    this.sphinxActive = false;
    this.sphinxX = world.metrics.sphinxStartX;
    this.venomActive = false;
    this.venomY = world.metrics.venomStartY;
    this.chaseProgress = 0;
  }

  makeFoe(id: string, kind: Kind, x: number, y: number, arenaId?: string): Foe {
    const [row, hp] = roster[kind];
    const boss = row <= 8 && !["white", "axe"].includes(kind);
    return {
      id,
      kind,
      hp,
      max: hp,
      x,
      y,
      base: { x, y },
      face: -1,
      boss,
      phase: 1,
      wait: boss ? 0.9 : 0.55,
      wind: 0,
      attack: 0,
      move: 0,
      stun: 0,
      slow: 0,
      burn: 0,
      flash: 0,
      launch: 0,
      arenaId,
    };
  }

  respawn() {
    const c = world.cells.find((entry) => entry.item.id === this.cell);
    this.panel = "play";
    this.hp = this.maxHP;
    this.haki = this.maxHaki;
    this.resetWorldEntities();
    this.teleport(
      c ? c.item.x : world.metrics.dockSpawn.x,
      c ? c.item.y : world.metrics.dockSpawn.y,
    );
  }

  /** Instantly position player at exact continuous world coordinates (used on respawn & tests). */
  teleport(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.ledge = { x, y };
    this.onGround = true;
    this.on = this.platforms.find((p) => Math.abs(p.y - y) <= 2 && x >= p.x - 10 && x <= p.x + p.w + 10);
    this.wallDir = 0;
    this.dash = this.dashCD = this.buffer = this.kick = this.recoil = this.swing = this.cool = 0;
    this.focus = this.charge = this.parry = this.parryCD = this.hurt = this.fury = 0;
    this.dive = false;
    this.cut = false;
    this.grapple = undefined;
    this.airDash = this.double = true;
    this.invuln = 0.8;
    this.zone = zoneAt(this.x, this.y);
    this.lastFloor = this.zone.floor;
    this.seen.add(this.zone.id);
    this.camX = clamp(this.x - 480, 0, WORLD_W - 960);
    this.camY = clamp(this.y - 340, -140, WORLD_H - 540);
    this.leadX = 0;
    this.leadY = 0;
    this.lookY = 0;
    this.trail = [{ x, y }];
    if (story[this.zone.id] && this.seconds < 1) this.say(story[this.zone.id], 4.2);
  }

  /** Recover onto the last breather / solid ledge after hitting spikes/lava/pit. */
  recover() {
    this.x = this.ledge.x;
    this.y = this.ledge.y;
    this.vx = this.vy = this.dash = this.buffer = this.kick = this.recoil = 0;
    this.dive = false;
    this.cut = false;
    this.grapple = undefined;
    this.airDash = this.double = true;
    this.invuln = 1.0;
    this.respite = 1.35;
    for (const p of this.platforms) if (p.kind === "crumble") p.timer = undefined;
    if (this.sphinxActive) this.sphinxX = Math.max(this.sphinxX, this.x + 390);
    if (this.venomActive) this.venomY = Math.max(this.venomY, this.y + 300);
  }

  equip(name: Crest) {
    if (!this.has(name)) return;
    this.crest = name;
    this.fury = 0;
    this.persist(this.save());
  }

  get interactable(): Item | undefined {
    return world.items.find((i) => this.activeItem(i) && i.type !== "crate" && near(i, this, 78, 56));
  }

  get prompt(): string {
    if (this.bypass && this.x < world.metrics.bypassX) return "Bon Clay’s hatch · Skip Wave 3";
    const it = this.interactable;
    if (it) {
      if (it.type === "cell") return "Rest · Den Den Mushi";
      if (it.type === "ally") return `Rescue ${it.label}`;
      if (it.type === "switch") return `Flip ${it.label}`;
      if (it.type === "story") return it.id === "Ivankov" ? "Speak to Ivankov" : "Take Vivre Card";
      return `Take ${it.label}`;
    }
    // Near a sealed gate solid
    const locked = world.solids.find(
      (s) => s.openWhen && this.solidActive(s) && Math.abs(this.x - (s.x + s.w / 2)) < s.w / 2 + 64 && Math.abs(this.y - (s.y + s.h / 2)) < s.h / 2 + 54,
    );
    if (locked?.label) return `Locked · ${locked.label}`;
    return "";
  }

  take(it: Item) {
    if (it.type === "cell") {
      this.cell = it.id;
      this.hp = this.maxHP;
      this.haki = this.maxHaki;
      this.panel = "cell";
      this.persist(this.save());
      this.cue("checkpoint");
      return;
    }
    if (it.id === "Ivankov") {
      this.mark("Ivankov", "Gear 5", "Burst");
      this.hp = this.maxHP;
      this.haki = this.maxHaki;
      this.effect(it, "#fff2c9", 125, 5);
      this.say("Poison cured! Gear 5 & Conqueror’s Haki Burst unlocked · Secret Tunnel open!", 4.6);
      this.cue("relicPickup");
      return;
    }
    if (it.id === "Flame") {
      this.mark("Flame");
      this.effect(it, "#ff7d47", 125, 5);
      this.say("RED ALERT!! Flame Crest claimed · Chimney above is OPEN — ESCAPE UPWARD!", 5.0);
      this.cue("alert");
      return;
    }
    this.mark(it.id);
    if (it.id.startsWith("meat")) this.hp = this.maxHP;
    if (it.id.startsWith("haki")) this.haki = this.maxHaki;
    this.effect(it, "#ffe39c", 86, 3);
    if (it.id === "Lift") {
      this.say("Cargo Lift rising! Defend the deck!", 3.2);
      this.cue("shutter");
      const liftArena = world.arenaById.lift;
      if (liftArena && !this.has("clear:lift")) this.startArena(liftArena);
    } else if (it.id === "West" || it.id === "East") {
      const both = this.has("West") && this.has("East");
      this.say(
        both
          ? "Both Overrides active! Dustbowl Center Blast Door blasted OPEN!"
          : `${it.label} flipped · Take the overhead return duct back to Dustbowl!`,
        4.0,
      );
      this.cue("shutter");
    } else if (it.type === "ally") {
      this.say(`${it.label} rescued · ${allies[it.label as keyof typeof allies]}`, 4.0);
      this.cue("relicPickup");
    } else {
      this.say(`${it.label} acquired!`, 3.4);
      this.cue("relicPickup");
    }
  }

  startArena(arena: ArenaDef) {
    this.activeArena = arena;
    this.wave = 0;
    this.waveDelay = 0;
    this.nextWave();
  }

  nextWave() {
    if (!this.activeArena) return;
    const a = this.activeArena;
    const pack = a.waves[this.wave++];
    const baseY = a.id === "lift" ? this.liftY : a.y + a.h;
    pack.forEach((k, i) => {
      const sx = a.x + a.w * [0.76, 0.26, 0.54, 0.88][i % 4];
      const sy = k === "bat" ? baseY - 145 : baseY;
      this.enemies.push(this.makeFoe(`arena:${a.id}:${this.wave}:${i}`, k, sx, sy, a.id));
    });
    this.waveDelay = 0;
    this.cue("shutter");
  }

  clearArenaWave() {
    const a = this.activeArena;
    if (!a) return;
    if (this.wave < a.waves.length) {
      if (!this.waveDelay) {
        this.waveDelay = this.has("Bon Clay") && a.id === "lift" && this.wave === 2 ? 4.2 : 1.1;
        return;
      }
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) this.nextWave();
      return;
    }
    if (a.id === "gates") {
      this.bolts = [];
      this.activeArena = undefined;
      this.ending = 3.8;
      this.cue("slam");
      this.say(this.trueEnding ? "“Everybody aboard!”" : "“Keep going, Straw Hat!”", 3.8);
      return;
    }
    this.mark("clear:" + a.id, ...(a.grants ?? []));
    this.activeArena = undefined;
    this.bolts = [];
    this.cue("shutter");
    if (a.id === "lift") {
      this.liftY = world.metrics.liftTopY;
      const lp = this.platforms.find((p) => p.id === "cargo-lift");
      if (lp) lp.y = this.liftY;
      if (this.y > world.metrics.liftTopY && this.x > world.metrics.liftExitX) this.y = world.metrics.liftTopY;
    }
    if (a.clearMsg) this.say(a.clearMsg, 4.4);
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
    this.invuln = 1.0;
    this.hurt = 0.22;
    this.cue("hurt");
    this.effect(this, "#ff654e", 62, 4);
    if (this.hp <= 0) {
      this.panel = "dead";
      this.deaths++;
      this.persist(this.save());
    } else if (fall) {
      this.recover();
    }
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
    this.onGround = false;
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

  fire(
    x: number,
    y: number,
    dx: number,
    dy: number,
    r: number,
    color: string,
    life: number,
    friendly = false,
    pool = false,
  ) {
    this.bolts.push({ x, y, dx, dy, r, color, life, friendly, fire: color === "#ff7d52", pool, hit: new Set() });
  }

  cast(aim: number) {
    if (!this.onGround && aim > 0 && this.has("Dive")) {
      this.dive = true;
      this.dash = 0;
      this.vy = 1120;
      this.vx = 0;
      this.cue("dash");
      return;
    }
    if (this.haki < 3) return;
    if (aim < 0 && this.has("Burst")) {
      this.haki -= 3;
      this.effect(this, "#ffda78", 210, 4);
      this.cue("slam");
      for (const e of this.enemies) {
        if (Math.hypot(e.x - this.x, e.y - this.y) < 280) {
          this.hit(e, this.power * 1.4);
          e.stun = 1.6;
        }
      }
      return;
    }
    this.haki -= 3;
    this.skillFlash = 0.26;
    this.cue("cast");
    if (this.crest === "Ice" && !this.onGround) {
      this.platforms.push({ x: this.x - 76, y: this.y + 8, w: 152, h: 28, kind: "ice", timer: 4.5 });
      this.vy = -120;
      this.airDash = this.double = true;
      this.effect(this, "#83e6ff", 78, 1);
      return;
    }
    if (this.crest === "Flame") {
      this.fire(this.x + this.face * 32, this.y - 36, this.face * 760, 0, 26, "#ff7d52", 0.9, true);
      if (!this.onGround) {
        this.vx = -this.face * 240;
        this.vy = -260;
        this.recoil = 0.14;
      }
      return;
    }
    if (this.crest === "Light") {
      this.fire(this.x + this.face * 34, this.y - 36, this.face * 1020, 0, 20, "#ffe888", 0.65, true);
      return;
    }
    if (this.crest === "Dark") {
      this.effect(this, "#cf89ff", 190, 3);
      for (const e of this.enemies) {
        if (Math.hypot(e.x - this.x, e.y - this.y) < 230) {
          e.x += (this.x - e.x) * 0.4;
          this.hit(e, this.power * 2.1);
        }
      }
      return;
    }
    if (this.crest === "Zoan") {
      this.vx = this.face * 740;
      this.vy = -220;
      this.kick = 0.2;
      this.strikeNow(0, true);
      return;
    }
    // Rubber / Gear 5 Giant Fist burst
    this.fire(this.x + this.face * 38, this.y - 36, this.face * 680, 0, this.crest === "Gear 5" ? 34 : 24, this.fruit.color, 0.55, true);
  }

  slam(hitSolid?: Solid) {
    this.dive = false;
    this.addTrauma(0.58);
    this.cue("slam");
    this.effect(this, "#ffd278", 130, 3);
    for (const e of this.enemies) {
      if (Math.abs(e.x - this.x) < 175 && Math.abs(e.y - this.y) < 95) {
        this.hit(e, this.power * 1.9);
        if (this.crest === "Gear 5" && !e.boss) e.stun = 0.9;
      }
    }
    // Shatter cracked floor (Minotaurus Pit) or nearby Riot Barricades!
    if (hitSolid && hitSolid.breakBy === "smash" && hitSolid.id && !this.has(hitSolid.id)) {
      this.mark(hitSolid.id);
      this.onGround = false;
      this.vy = 260;
      this.addTrauma(0.75);
      this.say("The cracked floor SHATTERS — plunging into Level 4 Blazing Hell!", 4.2);
      this.cue("slam");
    }
    for (const s of world.solids) {
      if (
        (s.breakBy === "barrier" || s.breakBy === "wall") &&
        s.id &&
        this.solidActive(s) &&
        Math.abs(this.x - (s.x + s.w / 2)) < s.w / 2 + 125 &&
        Math.abs(this.y - (s.y + s.h)) < 110
      ) {
        this.mark(s.id);
        this.effect({ x: s.x + s.w / 2, y: s.y + s.h / 2 }, "#ff9d5c", 110, 3);
        this.say(s.breakBy === "barrier" ? "Barricade smashed!" : "Secret wall broken!", 2.2);
      }
    }
  }

  attack() {
    const down = this.aim > 0;
    const up = this.aim < 0;
    for (const e of this.enemies) {
      if (this.struck.has(e) || e.hp <= 0) continue;
      const dx = (e.x - this.x) * this.strike;
      const dy = e.y - this.y;
      const hit = down
        ? Math.abs(e.x - this.x) < 62 && dy > -18 && dy < this.reach
        : up
          ? Math.abs(e.x - this.x) < 68 && dy < 15 && dy > -this.reach - 40
          : dx > -24 && dx < this.reach && Math.abs(dy) < 76;
      if (!hit) continue;
      this.struck.add(e);
      if (e.kind === "shield" && !this.strong && !down && !e.stun && e.face === -this.strike) {
        this.cue("parryAttempt");
        this.vx = -this.strike * 260;
        this.recoil = 0.1;
        continue;
      }
      this.hit(e, this.power * (this.strong ? 1.85 : 1), true);
      if (down && !this.onGround) this.bounce();
    }
    // Gear 5 pogo reflection on enemy bolts
    if (this.crest === "Gear 5" && down && !this.onGround) {
      for (const b of this.bolts) {
        if (!b.friendly && near(this, b, 68, 78)) {
          b.friendly = true;
          b.dx = -b.dx * 1.4 || this.face * 480;
          b.dy = -Math.abs(b.dy) - 80;
          this.bounce();
        }
      }
    }
    // Smash crates & cracked walls with normal strike!
    for (const it of world.items) {
      if (it.type === "crate" && this.activeItem(it) && near(this, it, this.reach, 64)) {
        this.mark(it.id);
        this.effect(it, "#e6b87a", 58, 1);
        this.cue("hit");
      }
    }
    for (const s of world.solids) {
      if (
        s.breakBy === "wall" &&
        s.id &&
        this.solidActive(s) &&
        Math.abs(this.x - (s.x + s.w / 2)) < s.w / 2 + this.reach * 0.72 &&
        Math.abs(this.y - (s.y + s.h)) < 110
      ) {
        this.mark(s.id);
        this.effect({ x: s.x + s.w / 2, y: s.y + s.h / 2 }, "#ffd588", 92, 3);
        this.say("Cracked wall shattered!", 2.5);
        this.cue("slam");
      }
    }
  }

  hazardPhase(h: Hazard) {
    return (this.time * 0.46 + Math.abs(h.x + h.y) * 0.0037) % 1;
  }

  private nearbySolids(): { solid?: Solid; plat?: Platform; x: number; y: number; w: number; h: number }[] {
    const out: { solid?: Solid; plat?: Platform; x: number; y: number; w: number; h: number }[] = [];
    for (const s of world.solids) {
      if (!this.solidActive(s)) continue;
      if (
        s.x + s.w >= this.x - 180 &&
        s.x <= this.x + 180 &&
        s.y + s.h >= this.y - 260 &&
        s.y <= this.y + 200
      )
        out.push({ solid: s, x: s.x, y: s.y, w: s.w, h: s.h });
    }
    // Strict solid-platform rule: every active platform is a real 4-sided solid block!
    for (const p of this.platforms) {
      if (
        (p.unlock && !this.has(p.unlock)) ||
        (p.kind === "edge" && this.phase3) ||
        (p.kind === "crumble" && p.timer !== undefined && p.timer <= 0)
      )
        continue;
      if (
        p.x + p.w >= this.x - 180 &&
        p.x <= this.x + 180 &&
        p.y + p.h >= this.y - 260 &&
        p.y <= this.y + 200
      )
        out.push({ plat: p, x: p.x, y: p.y, w: p.w, h: p.h });
    }
    if (this.activeArena) {
      for (const d of this.activeArena.doors) {
        out.push({ x: d.x, y: d.y, w: d.w, h: d.h });
      }
    }
    return out;
  }

  move(a: Controls) {
    const dir = a.dir ?? 0;
    const aim = a.aim ?? 0;

    // Strict solid rule: no S+Space drop-through! Jump simply buffers a normal jump.
    if (a.jump) this.buffer = 8;

    if (this.onGround) this.grace = 7;

    // Jump / Grapple / Wall Kick / Double Jump resolver
    if (this.buffer > 0) {
      const anchor =
        this.has("Stretch") &&
        aim < 0 &&
        world.hazards.find(
          (h) =>
            h.type === "anchor" &&
            this.y - h.y > 48 &&
            Math.abs(this.x - h.x) < 360 &&
            this.y - h.y < 460,
        );
      if (anchor) {
        this.grapple = { x: anchor.x, y: anchor.y };
        this.buffer = 0;
        this.dash = 0;
        this.dive = false;
        this.cue("leap");
      } else if (this.grace > 0 || (this.wallDir !== 0 && this.has("Climb")) || (this.double && this.has("Double"))) {
        const wallKick = !this.grace && this.wallDir !== 0 && this.has("Climb");
        if (!this.grace && !wallKick) this.double = false;
        if (wallKick) {
          this.kick = 0.14;
          this.vx = -this.wallDir * 380;
          this.face = -this.wallDir;
          this.airDash = true;
        }
        this.buffer = this.grace = 0;
        this.onGround = false;
        this.on = undefined;
        this.vy = -850;
        this.cut = true;
        this.dive = false;
        this.cue(wallKick ? "wallKick" : this.double ? "jump" : "doubleJump");
      }
    }

    // Grapple zip straight upward to gold anchor!
    if (this.grapple) {
      const g = this.grapple;
      this.x += (g.x - this.x) * 0.24;
      this.y -= 1180 * dt;
      this.onGround = false;
      this.on = undefined;
      if (this.y < g.y + 12) {
        this.grapple = undefined;
        this.vy = -210;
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
      this.dashDir = dir || this.face;
      this.face = this.dashDir;
      this.dashCD = this.has("Jinbe") ? 0.36 : 0.52;
      this.airDash = false;
      this.dive = false;
      this.cue("dash");
    }

    if (this.dash) {
      this.vx = (this.crest === "Rubber" ? 1240 : 1180) * this.dashDir;
      this.vy = 0;
      if (this.crest === "Light") {
        this.vx = 1850 * this.dashDir;
        this.invuln = Math.max(this.invuln, 0.22);
      }
    } else {
      if (!this.kick && !this.recoil) {
        const speed = this.on?.kind === "rail" ? 640 : 310;
        const target = dir * speed + (this.onGround ? 0 : this.wind);
        this.vx = this.zone.id === "frost" && this.onGround ? this.vx * 0.87 + target * 0.13 : target;
      }
      const wallSlide = this.wallDir !== 0 && this.has("Climb") && !this.onGround && this.vy > 0;
      const grav = this.vy < 0 ? 2080 : 2830;
      this.vy = this.dive ? 1120 : Math.min(wallSlide ? 92 : 980, this.vy + grav * dt);
    }

    const colliders = this.nearbySolids();

    // --- 1. Horizontal Sweep against ALL Solid Walls & Solid Platforms ---
    this.wallDir = 0;
    let nextX = clamp(this.x + this.vx * dt, HALF_W, WORLD_W - HALF_W);
    for (const s of colliders) {
      if (this.y > s.y + 4 && this.y - BODY_H < s.y + s.h - 4) {
        if (this.vx > 0 && this.x + HALF_W <= s.x + 8 && nextX + HALF_W > s.x) {
          nextX = s.x - HALF_W;
          if (!this.onGround && dir > 0) this.wallDir = 1;
        } else if (this.vx < 0 && this.x - HALF_W >= s.x + s.w - 8 && nextX - HALF_W < s.x + s.w) {
          nextX = s.x + s.w + HALF_W;
          if (!this.onGround && dir < 0) this.wallDir = -1;
        }
      }
    }
    if (!this.onGround && dir !== 0 && !this.wallDir) {
      for (const s of colliders) {
        if (this.y > s.y + 8 && this.y - BODY_H < s.y + s.h - 8) {
          if (dir > 0 && Math.abs(nextX + HALF_W - s.x) <= 2.5) this.wallDir = 1;
          else if (dir < 0 && Math.abs(nextX - HALF_W - (s.x + s.w)) <= 2.5) this.wallDir = -1;
        }
      }
    }
    this.x = nextX;

    // --- 2. Vertical Sweep against ALL Solid Ceilings, Solid Floors & Solid Platforms (ZERO pass-through!) ---
    const oldY = this.y;
    const prevVy = this.vy;
    let nextY = this.y + this.vy * dt;
    const wasOnGround = this.onGround;
    const prevPlat = this.on;
    this.onGround = false;
    this.on = undefined;
    let landedSolid: Solid | undefined;

    if (this.vy < 0) {
      for (const s of colliders) {
        if (this.x + HALF_W > s.x + 1 && this.x - HALF_W < s.x + s.w - 1) {
          if (oldY - BODY_H >= s.y + s.h - 8 && nextY - BODY_H < s.y + s.h) {
            const leftOverlap = this.x + HALF_W - s.x;
            const rightOverlap = s.x + s.w - (this.x - HALF_W);
            if (leftOverlap > 0 && leftOverlap <= 14) {
              this.x -= leftOverlap + 0.5;
            } else if (rightOverlap > 0 && rightOverlap <= 14) {
              this.x += rightOverlap + 0.5;
            } else {
              nextY = s.y + s.h + BODY_H;
              this.vy = 0;
              this.cut = false;
            }
          }
        }
      }
    } else {
      let bestY = nextY;
      for (const s of colliders) {
        if (this.x + HALF_W > s.x + 1 && this.x - HALF_W < s.x + s.w - 1) {
          if (oldY <= s.y + 14 && nextY >= s.y && s.y <= bestY) {
            bestY = s.y;
            this.vy = 0;
            this.onGround = true;
            this.on = s.plat;
            landedSolid = s.solid;
          }
        }
      }
      nextY = bestY;
    }

    this.y = nextY;

    if (this.onGround) {
      this.cut = false;
      this.double = this.airDash = true;
      if (this.on?.kind === "crumble" && this.on.timer === undefined) this.on.timer = 0.77;
      if (this.on?.kind === "rest" && this.on !== prevPlat) {
        this.ledge = { x: this.on.x + this.on.w / 2, y: this.on.y };
        this.respite = 1.6;
        if (!this.notice) this.say("Breather ledge", 0.9);
      } else if (landedSolid && landedSolid.w >= 120 && !landedSolid.openWhen && !landedSolid.breakBy) {
        this.ledge = { x: clamp(this.x, landedSolid.x + 36, landedSolid.x + landedSolid.w - 36), y: landedSolid.y };
      }

      if (this.dive) {
        this.slam(landedSolid);
      } else if (!wasOnGround) {
        this.cue("land");
        // Subtle dust burst on deep shaft landing — NO harsh screen shake!
        if (prevVy > 760) {
          this.addTrauma(0.28);
          this.effect(this, "#e8d2a8", 68, 0);
        }
      }
    }

    this.grace = Math.max(0, this.grace - 1);
    this.buffer = Math.max(0, this.buffer - 1);
    this.dash = Math.max(0, this.dash - 1);
  }

  stepEnemy(e: Foe) {
    if (Math.hypot(e.x - this.x, e.y - this.y) > 1050 && !e.boss) return;
    e.flash = Math.max(0, e.flash - dt);
    if (e.burn > 0) {
      e.burn -= dt;
      e.hp -= 0.75 * dt;
    }
    if (e.slow > 0) e.slow -= dt;
    const t = dt * (e.slow > 0 ? 0.55 : 1);
    const k = e.kind;
    const fly = k === "bat";
    const wolf = k === "wolf" || k === "white";
    const poison = k === "venom" || k === "demon";
    const heavy = k === "alpha" || k === "bull" || k === "rhino";

    // Keep lift arena enemies riding the rising lift!
    if (e.arenaId === "lift" && !fly) {
      e.y = this.liftY;
      e.base.y = this.liftY;
    }

    if (k === "demon" && e.hp < e.max * 0.65 && e.phase === 1) {
      e.phase = 2;
      this.say("Venom Hydra!", 2.4);
    } else if (k === "demon" && e.hp < e.max * 0.28 && e.phase === 2) {
      e.phase = 3;
      this.say("Hell’s Judgment · The dock edges are collapsing!", 3.2);
    } else if (k === "hanny" && e.phase === 1 && e.hp <= e.max * 0.5) {
      e.phase = 2;
      this.enemies.push(
        this.makeFoe("arena:duo:rhino", "rhino", world.metrics.duoRhino.x, world.metrics.duoRhino.y, "duo"),
      );
      this.say("Minorhinoceros enters the fray!", 2.6);
    }

    if (e.stun > 0) {
      e.stun = Math.max(0, e.stun - dt);
      e.wind = e.attack = 0;
      e.wait = 0.36;
      return;
    }

    const dx = this.x - e.x;
    const range = heavy ? 116 : e.boss ? 102 : fly ? 44 : wolf ? 58 : 86;
    const charge =
      k === "rhino" ||
      (k === "bull" && e.move % 2 === 0) ||
      (k === "alpha" && e.move % 2 === 0);
    const lunge = charge || wolf || fly || k === "hanny" || k === "shield" || (k === "demon" && e.phase === 3);

    const arena = e.arenaId ? world.arenaById[e.arenaId] : undefined;
    const lo = arena ? arena.x + 42 : e.base.x - 160;
    const hi = arena ? arena.x + arena.w - 42 : e.base.x + 160;

    if (e.wind > 0) {
      e.wind = Math.max(0, e.wind - t);
      if (!e.wind) {
        e.attack = charge ? 0.72 : lunge ? 0.36 : 0.22;
        this.cue("bossAttack");
        if (k === "bull" && !charge) {
          for (const s of [-1, 1]) this.fire(e.x, e.y - 16, s * 315, 0, 14, "#ffcd83", 1.9);
        }
        if (poison) {
          const red = k === "demon" && e.phase === 3;
          const color = red ? "#ff354e" : "#d071ff";
          this.fire(e.x + e.face * 92, e.y - 6, 0, 0, 52, color, 3.8, false, true);
          for (let i = 0; i < (e.phase >= 2 ? 3 : 2); i++)
            this.fire(e.x, e.y - 45 - i * 86, e.face * (295 + i * 52), 0, 18, color, 2.8);
        }
      }
    } else if (e.attack > 0) {
      e.attack = Math.max(0, e.attack - t);
      if (lunge) e.x += e.face * (charge ? 610 : fly ? 260 : 440) * t;
      if (k === "hanny" && e.move % 2) e.y = e.base.y - 118 * Math.sin((e.attack / 0.36) * Math.PI);
      if (fly) e.y += clamp(this.y - 48 - e.y, -230 * t, 230 * t);
      if (near(this, e, range, fly ? 62 : 74) && (dx * e.face > -32 || lunge)) {
        if (this.parry > 0) {
          this.cue("parryPerfect");
          this.gain(2);
          e.stun = 1.05;
          e.attack = 0;
          this.hit(e, 3);
          this.invuln = 0.48;
          this.effect(e, "#99ffff", 118, 5);
        } else {
          this.damage(heavy ? 1.5 : 1, poison);
        }
      }
      if (!e.attack) e.wait = k === "hanny" ? 0.4 : 0.84;
    } else {
      e.wait -= t;
      e.face = Math.sign(dx) || 1;
      if (fly) e.y += (e.base.y + Math.sin(this.time * 3) * 18 - e.y) * 0.09;
      if (Math.abs(dx) > (poison ? 210 : range * 0.78) && Math.abs(dx) < (e.boss ? 860 : 380))
        e.x += e.face * t * (wolf ? 155 : k === "hanny" ? 180 : fly ? 38 : 92);
      if (
        e.wait <= 0 &&
        Math.abs(dx) < (poison || e.boss ? 840 : fly ? 180 : wolf ? 215 : 155) &&
        Math.abs(this.y - e.y) < (e.boss ? 340 : 145)
      ) {
        e.move++;
        e.wind = fly ? 0.36 : wolf ? 0.28 : heavy ? 0.66 : 0.52;
        this.cue("telegraph");
      }
    }
    e.x = clamp(e.x, lo, hi);
  }

  stepShots() {
    for (const b of this.bolts) {
      b.life -= dt;
      b.x += b.dx * dt;
      b.y += b.dy * dt;
      if (b.friendly) {
        for (const e of this.enemies) {
          if (!b.hit.has(e) && e.hp > 0 && near(b, { x: e.x, y: e.y - 38 }, b.r + 36, b.r + 48)) {
            b.hit.add(e);
            this.hit(e, this.power * 1.45);
            if (!b.fire) b.life = 0;
          }
        }
        // Fire Fist / friendly blast shatters Riot Barricades!
        for (const s of world.solids) {
          if (
            s.breakBy === "barrier" &&
            s.id &&
            this.solidActive(s) &&
            b.x + b.r > s.x &&
            b.x - b.r < s.x + s.w &&
            b.y + b.r > s.y &&
            b.y - b.r < s.y + s.h
          ) {
            this.mark(s.id);
            this.effect({ x: s.x + s.w / 2, y: s.y + s.h / 2 }, "#ff8a4d", 105, 2);
            this.say("Barricade blasted open!", 2.0);
            b.life = 0;
          }
        }
      } else if (near(this, b, b.r + 18, b.pool ? 28 : b.r + 36)) {
        if (this.parry > 0 && !b.pool) {
          b.friendly = true;
          b.dx = -b.dx * 1.3;
          this.cue("parryPerfect");
          this.gain(2);
        } else {
          this.damage(1, true);
        }
      }
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
  }

  stepHazardsAndChases() {
    this.respite = Math.max(0, this.respite - dt);

    for (const h of world.hazards) {
      if (h.type === "anchor") continue;
      if (h.type === "spikes" || h.type === "lava" || h.type === "ice-pit" || h.type === "abyss") {
        if (
          this.x + HALF_W > h.x &&
          this.x - HALF_W < h.x + (h.w ?? 80) &&
          this.y > h.y &&
          this.y - BODY_H < h.y + h.h
        ) {
          this.damage(1, h.type === "lava", true);
          return;
        }
        continue;
      }
      if (Math.abs(this.x - h.x) > 120 || Math.abs(this.y - h.y) > 420) continue;
      const u = this.hazardPhase(h);
      if (h.type === "icicle") {
        if (u > 0.48 && near(this, { x: h.x, y: h.y - 320 + (u - 0.48) * 700 }, 30, 56))
          this.damage();
      } else if (
        (h.type === "vent" || h.type === "laser") &&
        u > 0.61 &&
        Math.abs(this.x - h.x) < 24 &&
        this.y <= h.y + 44 &&
        this.y > h.y - h.h
      ) {
        this.damage(1, h.type === "vent");
      }
    }

    // Sphinx Chase on Level 2 Crumbling Bridge
    const m = world.metrics;
    if (this.zone.id === "bridge" && this.x < m.sphinxTriggerX && this.x > m.sphinxEndX) {
      if (!this.sphinxActive) {
        this.sphinxActive = true;
        this.sphinxX = m.sphinxStartX;
        this.say(story.bridge, 3.6);
      }
      this.chaseProgress = clamp((m.sphinxTriggerX - this.x) / (m.sphinxTriggerX - m.sphinxEndX), 0, 1);
      if (!this.respite) {
        this.sphinxX = Math.min(this.sphinxX - (158 + this.chaseProgress * 72) * dt, this.x + 350);
      }
      if (this.sphinxX < this.x + 52) {
        this.damage(1, false, true);
        return;
      }
    } else if (this.zone.floor !== 2) {
      this.sphinxActive = false;
    }

    // Rising Purple Venom Chase in Act II Lockdown Shaft!
    if (this.zone.id === "shaft" && this.has("Flame")) {
      if (!this.venomActive) {
        this.venomActive = true;
        this.venomY = Math.max(this.y + 320, m.venomStartY);
        this.cue("alert");
      }
      this.chaseProgress = clamp((m.venomStartY - this.y) / (m.venomStartY - m.venomTopY), 0, 1);
      if (!this.respite) {
        this.venomY = Math.min(this.venomY - (108 + this.chaseProgress * 46) * dt, this.y + 290);
      }
      if (this.y > this.venomY) {
        this.damage(1, true, true);
        return;
      }
    } else if (this.zone.id !== "shaft") {
      this.venomActive = false;
    }

    // Real physical Cargo Lift ascent while fighting waves!
    if (this.activeArena?.id === "lift" && this.has("Lift") && this.liftY > m.liftTopY) {
      const rise = 62 * dt;
      this.liftY = Math.max(m.liftTopY, this.liftY - rise);
      const lp = this.platforms.find((p) => p.id === "cargo-lift");
      if (lp) {
        lp.y = this.liftY;
        if (this.on === lp) this.y = this.liftY;
      }
    }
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
      "floorBannerTimer",
    ] as const)
      this[key] = Math.max(0, this[key] - dt);
    this.trauma = Math.max(0, this.trauma - 2.8 * dt);
    this.fx = this.fx.filter((f) => (f.life -= dt) > 0);

    // Update moving / crumbling / temporary ice platforms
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

    // Hold Up/Down while stationary to survey shafts & pits
    const aimLook = a.aim ?? 0;
    if (this.onGround && !a.dir && aimLook && !a.hit && !a.cast && !a.heal) {
      this.lookHold += dt;
      const targetLook = this.lookHold > 0.25 ? aimLook * 135 : 0;
      this.lookY += (targetLook - this.lookY) * 0.14;
    } else {
      this.lookHold = 0;
      this.lookY *= 0.84;
      if (Math.abs(this.lookY) < 0.5) this.lookY = 0;
    }

    if (a.dir) this.face = Math.sign(a.dir);

    if (a.use && this.onGround) {
      if (this.bypass && this.x < world.metrics.bypassX) {
        this.enemies = this.enemies.filter((e) => e.arenaId !== "lift");
        this.wave = 3;
        this.clearArenaWave();
        this.mark("armBypass");
        this.say("Bon Clay’s lift bypass! + Attack · Cargo Lift rockets to Level 3!", 3.8);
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

    if (a.heal && !a.hit && !a.dir && this.onGround && this.hp < this.maxHP && this.haki >= 3 && !this.hurt) {
      this.focus += dt;
      if (this.focus >= this.healTime) {
        this.haki -= 3;
        this.hp = Math.min(this.maxHP, this.hp + 1);
        this.focus = 0;
        this.cue("heal");
        this.effect(this, "#77ffe7", 99);
      }
    } else {
      this.focus = 0;
    }

    this.move(a);

    // Continuous Zone & Floor Transition Detection (ZERO cut-to-black!)
    const nextZone = zoneAt(this.x, this.y);
    if (nextZone !== this.zone) {
      const prevFloor = this.lastFloor;
      this.zone = nextZone;
      const firstVisit = !this.seen.has(nextZone.id);
      this.seen.add(nextZone.id);
      if (nextZone.id === "armory" && !this.has("gate:armory")) {
        this.mark("gate:armory");
        this.say("Express Rail unlocked above Crimson Watch!", 3.5);
        this.cue("shutter");
      }
      if (nextZone.floor !== prevFloor) {
        this.lastFloor = nextZone.floor;
        const ascent = nextZone.floor >= 8;
        const d = depthAtY(this.y);
        this.floorBanner = ascent
          ? `RED ALERT · ${floors[nextZone.floor]}`
          : `LEVEL ${floorNumber[nextZone.floor]} · ${floors[nextZone.floor]}`;
        this.floorBannerSub = ascent
          ? `ACT II ASCENT · ${d === 0 ? "0m SURFACE" : d + "m"} ▲`
          : `ACT I DESCENT · ${d}m ▼`;
        this.floorBannerTimer = 3.2;
      }
      if (firstVisit && story[nextZone.id]) this.say(story[nextZone.id], 4.2);
    }

    // Record sparse breadcrumb trail for the 1:1 world map
    const lastPt = this.trail.at(-1);
    if (!lastPt || Math.hypot(this.x - lastPt.x, this.y - lastPt.y) > 95) {
      this.trail.push({ x: Math.round(this.x), y: Math.round(this.y) });
      if (this.trail.length > 500) this.trail.shift();
    }

    // Trigger uncleared Boss / Lockdown Arenas when stepping inside
    if (!this.activeArena) {
      for (const ar of world.arenas) {
        if (this.has("clear:" + ar.id)) continue;
        if (ar.needSwitch && !this.has(ar.needSwitch)) continue;
        if (
          this.x >= ar.x &&
          this.x <= ar.x + ar.w &&
          this.y >= ar.y &&
          this.y <= ar.y + ar.h + 24 &&
          Math.abs(this.x - ar.triggerX) < 160
        ) {
          this.startArena(ar);
          break;
        }
      }
    }

    // Walking past a Den Den Mushi saves your return point without interrupting flow
    if (this.onGround) {
      const snail = world.items.find((i) => i.type === "cell" && near(this, i, 72, 24));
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
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    this.stepShots();
    this.stepHazardsAndChases();

    if (this.activeArena && !this.enemies.some((e) => e.arenaId === this.activeArena!.id)) {
      this.clearArenaWave();
    }
  }
}
