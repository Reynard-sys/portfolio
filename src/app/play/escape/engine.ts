import { randomStream, sample } from "../voyage";

export const floors = [
  ["Eternal Hell", "Slash the jailer for the key. Strike down in midair to bounce."],
  ["Frozen Hell", "Ice carries your momentum. Brake early."],
  ["Blazing Hell", "Lava is rising. The high road is safe."],
  ["Starvation Hell", "Hunger drains health. Grab the meat."],
  ["Beast Hell", "Watch for charging beasts."],
  ["Crimson Hell", "Slash down above spikes to vault across."],
  ["Gates of Justice", "Beat the Warden. Jump the shockwaves."],
];
export const fruits = {
  Rubber: "Stretch your punch across gaps and spring up.",
  Flame: "Rocket upwards and blast nearby guards.",
  Ice: "Make a platform underfoot and freeze enemies.",
  Lightning: "Blink forward through enemies and strike them.",
};
export type Fruit = keyof typeof fruits;
export const mates = [
  ["Patch", "Restore three hearts."],
  ["Saber", "Your slashes hit harder."],
  ["Pip", "Gain a third jump."],
  ["Fuse", "Break the next jailer’s armor."],
  ["Bells", "Gain 25 seconds."],
  ["Ash", "Shorten your fruit cooldown."],
];
export type Point = { x: number; y: number };
export type Ledge = Point & { w: number; ice?: number; spikes?: boolean };
type Enemy = Point & {
  hp: number;
  max: number;
  dir: number;
  home: Ledge;
  large: boolean;
  hit: number;
  frozen: number;
  charge: number;
  push: number;
  windup: number;
  lunge: number;
  recovery: number;
};
type Bolt = Point & { dx: number; dy: number; life: number; heavy: boolean };
export type Input = {
  dir: number;
  jump: boolean;
  hit: boolean;
  cast: boolean;
  aim?: number;
  jumpHeld?: boolean;
  dash?: boolean;
  heal?: boolean;
};
export type Cue = "slash" | "cut" | "parry" | "leap" | "dash" | "hurt" | "heal" | "cast" | "break";
export const cadence = 0.32;
export const contactWindow = 0.115;
type Impact = Point & { age: number; angle: number; color: string };

export type State = "intro" | "play" | "pause" | "clear" | "lost" | "won";
export const limit = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
export class Escape {
  random: () => number;
  state: State = "intro";
  fruit: Fruit;
  level = 0;
  remaining = 300;
  elapsed = 0;
  local = 0;
  hp = 9;
  saved: number[] = [];
  kills = 0;
  deaths = 0;
  retries = 2;
  checkpoint = { hp: 9, saved: [] as number[], kills: 0, grit: 0 };
  layout: Ledge[] = [];
  ledges: Ledge[] = [];
  enemies: Enemy[] = [];
  bolts: Bolt[] = [];
  sparks: (Point & { life: number; color: string; word: string })[] = [];
  player = { x: 75, y: 409 };
  vx = 0;
  vy = 0;
  face = 1;
  ground?: Ledge;
  air = 0;
  grace = 0;
  buffer = 0;
  invincible = 0;
  swing = 0;
  aim = 0;
  combo = 1;
  freeze = 0;
  recoil = 0;
  shake = 0;
  dash = 0;
  dashDelay = 0;
  airDash = true;
  dashDir = 1;
  grit = 0;
  focus = 0;
  cutJump = false;
  effects: Impact[] = [];
  cue: (cue: Cue) => void = () => {};
  private struck = new Set<Enemy>();
  private bounced = false;
  private queuedHit = 0;
  private queuedDash = 0;
  private queuedCast = 0;
  private queuedAim = 0;
  private alerted = false;

  cooldown = 0;
  glow = 0;
  strike = 0;
  hunger = 0;
  collapse = 0;
  impactX = 0;
  wave = 0;
  key = false;
  mate = 0;
  captive?: Point;
  meat?: Point;
  width = 0;
  gate = 0;
  reason = "";
  constructor(fruit: Fruit, seed: string) {
    this.random = randomStream(seed);
    this.fruit = fruit;
    this.prepare();
  }
  get boss() {
    return this.level === 6;
  }
  get chief() {
    return this.enemies.find((e) => e.large && e.hp > 0);
  }
  get phase() {
    return this.boss && this.chief ? (this.chief.hp <= 12 ? 3 : this.chief.hp <= 24 ? 2 : 1) : 0;
  }
  get danger() {
    if (this.level === 2) return Math.max(403, 518 - this.local * 5);
    if (this.phase >= 2) return 489 - 106 * Math.max(0, Math.sin(this.local * 1.5));
    return 545;
  }
  get cooldownMax() {
    return this.saved.includes(5) ? 1.7 : 2.65;
  }
  prepare() {
    this.checkpoint = { hp: this.hp, saved: [...this.saved], kills: this.kills, grit: this.grit };
    this.layout = [{ x: 0, y: 410, w: 240 }];
    if (this.boss) {
      this.layout = [
        { x: 0, y: 440, w: 996 },
        { x: 110, y: 325, w: 148 },
        { x: 426, y: 265, w: 140 },
        { x: 730, y: 325, w: 148 },
      ];
      this.width = 996;
    } else {
      for (let i = 1; i <= 8; i++) {
        const prev = this.layout[i - 1];
        const y = limit(prev.y + Math.floor(this.random() * 159) - 86, 228, 420);
        this.layout.push({
          x: prev.x + prev.w + 55 + Math.floor(this.random() * 64),
          y,
          w: i === 8 ? 340 : 145 + Math.floor(this.random() * 76),
          spikes: this.level === 5 && [1, 3, 5, 7].includes(i),
        });
      }
      const end = this.layout[8];
      this.gate = end.x + end.w - 58;
      this.width = this.gate + 74;
      if (this.level === 2) end.y = Math.min(380, end.y);
      this.mate = sample(
        mates.map((_, i) => i).filter((i) => !this.saved.includes(i)),
        1,
        this.random,
      )[0];
    }
    this.reset();
  }
  reset() {
    this.alerted = false;
    this.combo = 1;
    this.local = 0;
    this.hp = this.checkpoint.hp;
    this.saved = [...this.checkpoint.saved];
    this.kills = this.checkpoint.kills;
    this.ledges = [...this.layout];
    this.player = { x: 75, y: this.layout[0].y };
    this.ground = this.layout[0];
    this.face = 1;
    this.invincible = 1.1;
    this.air =
      this.vx =
      this.vy =
      this.swing =
      this.cooldown =
      this.glow =
      this.strike =
      this.grace =
      this.buffer =
        0;
    this.dash = this.dashDelay = this.recoil = this.shake = this.freeze = this.focus = this.aim = 0;
    this.queuedHit = this.queuedCast = this.queuedDash = 0;
    this.grit = this.checkpoint.grit;
    this.cutJump = false;
    this.airDash = true;
    this.effects = [];
    this.struck.clear();
    this.bolts = [];
    this.sparks = [];
    this.enemies = [];
    this.key = false;
    this.hunger = 9;
    this.collapse = 1.6;
    this.impactX = 0;
    this.wave = 3.2;
    const spawn = (i: number, large = false) => {
      const p = this.layout[i];
      const hp = this.boss
        ? 36
        : large
          ? Math.max(3, 6 + this.level - (this.saved.includes(3) ? 3 : 0))
          : this.level >= 3
            ? 4
            : 2;
      this.enemies.push({
        x: this.boss ? 725 : p.x + p.w * 0.5,
        y: p.y,
        dir: -1,
        hp,
        max: hp,
        home: p,
        large,
        frozen: 0,
        hit: 0,
        charge: 1,
        push: 0,
        windup: 0,
        lunge: 0,
        recovery: 0.55,
      });
    };
    if (this.boss) {
      spawn(0, true);
      this.captive = this.meat = undefined;
    } else {
      if (this.level === 0) {
        spawn(0);
        const guard = this.enemies[0];
        guard.x = 174;
        guard.hp = guard.max = 4;
        guard.recovery = 1.6;
      }
      for (const i of [2, 4, 6]) spawn(i);
      spawn(8, true);
      this.captive = { x: this.layout[3].x + 60, y: this.layout[3].y - 93 };
      this.meat = { x: this.layout[5].x + 80, y: this.layout[5].y - 86 };
    }
  }
  next() {
    if (this.state !== "clear") return;
    this.level++;
    this.hp = Math.min(9, this.hp + 2);
    this.prepare();
    this.state = "play";
  }
  retry() {
    if (this.state !== "lost" || this.retries <= 0 || this.remaining <= 0) return;
    this.retries--;
    this.reset();
    this.hp = Math.max(6, this.hp);
    this.state = "play";
  }
  pop(p: Point, word: string, color = "#ffe665") {
    this.sparks.push({ x: p.x, y: p.y - 60, word, color, life: 0.63 });
  }
  hurt(reason: string, fall = false) {
    if (this.invincible > 0 && !fall) return;
    this.hp--;
    this.dash = this.focus = 0;
    this.freeze = 0.075;
    this.shake = 0.22;
    this.cue("hurt");
    if (!fall) {
      this.recoil = -this.face * 235;
      this.vy = -190;
      this.ground = undefined;
    }

    this.invincible = 1.1;
    this.pop(this.player, "−1", "#ff7563");
    if (this.hp <= 0) {
      this.deaths++;
      this.reason = reason;
      this.state = "lost";
      return;
    }
    if (fall) {
      const safe =
        [...this.layout].reverse().find((l) => l.x + 15 < this.player.x && !l.spikes) ??
        this.layout[0];
      this.player = { x: safe.x + 35, y: safe.y };
      this.ground = safe;
      this.recoil = this.vx = this.vy = this.air = 0;
    }
  }
  wound(e: Enemy, n: number) {
    if (e.hp <= 0) return;
    e.hit = 0.12;
    this.effects.push({
      x: e.x,
      y: e.y - (e.large ? 48 : 26),
      angle: (this.aim * Math.PI) / 2 + (this.aim ? 0 : this.combo * 0.4),
      age: 0,
      color: e.hp <= n ? "#ffcb47" : "#67fcff",
    });

    e.hp -= n;
    this.pop(e, "−" + n);
    if (e.hp > 0) return;
    this.kills++;
    if (!e.large) return;
    if (this.boss) {
      this.state = "won";
      return;
    }
    this.key = true;
    this.pop(this.player, "Gate unlocked", "#76ffdb");
  }
  cast() {
    if (this.cooldown > 0) return;
    this.cue("cast");
    this.cutJump = false;
    this.cooldown = this.cooldownMax;
    this.glow = 0.28;
    this.invincible = Math.max(this.invincible, 0.4);
    const p = this.player,
      old = p.x;
    this.ground = undefined;
    if (this.fruit === "Lightning") {
      p.x = limit(p.x + this.face * 198, 18, this.width - 18);
      this.vy = -155;
    }
    if (this.fruit === "Flame") this.vy = -720;
    if (this.fruit === "Rubber") this.vy = -475;
    if (this.fruit === "Ice") {
      const shelf = { x: p.x - 85, y: Math.min(p.y, 422), w: 170, ice: 2 };
      this.ledges.push(shelf);
      p.y = shelf.y;
      this.vy = 0;
      this.air = 0;
      this.ground = shelf;
    }
    for (const e of this.enemies) {
      if (Math.abs(e.y - p.y) > 145) continue;
      const d = (e.x - old) * this.face;
      if (this.fruit === "Ice" && Math.abs(d) < 218) {
        e.frozen = this.boss ? 0.8 : 2;
        this.wound(e, 3);
      }
      if (this.fruit === "Rubber" && d >= -70 && d < 305) this.wound(e, 5);
      if (this.fruit === "Flame" && Math.abs(d) < 155) this.wound(e, 5);
      if (this.fruit === "Lightning" && d >= -50 && d < 260) this.wound(e, 5);
    }
  }
  get cutting() {
    return this.swing > cadence - contactWindow;
  }
  private impact(p: Point, parry = false) {
    this.freeze = Math.max(this.freeze, parry ? 0.06 : 0.042);
    this.shake = 0.105;
    this.cue(parry ? "parry" : "cut");
    if (parry) this.effects.push({ ...p, age: 0, angle: -0.6, color: "#fff1a3" });
  }
  private bounce() {
    if (this.bounced) return;
    this.bounced = true;
    this.ground = undefined;
    this.air = 0;
    this.grace = 0;
    this.airDash = true;
    this.vy = -500;
    this.cutJump = false;
  }
  // Test the swept blade against the target silhouette on every active step.
  private reaches(x: number, y: number, rx: number, ry: number) {
    const dx = x - this.player.x,
      dy = y - (this.player.y - 28);
    const forward = this.aim ? dy * this.aim : dx * this.strike;
    const side = this.aim ? dx : dy;
    const half = this.aim ? ry : rx;
    return (
      forward >= -half && forward <= 89 + half && Math.abs(side) < (this.aim ? 34 + rx : 31 + ry)
    );
  }
  private resolveBlade() {
    if (!this.cutting) return;
    for (const e of this.enemies) {
      const height = this.boss ? 114 : e.large ? 77 : 50;
      if (
        e.hp <= 0 ||
        this.struck.has(e) ||
        !this.reaches(e.x, e.y - height / 2, e.large ? 31 : 17, height / 2)
      )
        continue;
      this.struck.add(e);
      this.wound(e, this.saved.includes(1) ? 3 : 2);
      this.grit = Math.min(9, this.grit + 1);
      this.impact(e);
      if (e.hp <= 0) this.cue("break");
      if (this.aim === 1) this.bounce();
      if (!this.aim) {
        this.recoil = -this.strike * 155;
        e.push = this.strike * (this.boss ? 60 : e.large ? 140 : 260);
      }
      if (!e.large) {
        e.windup = e.lunge = 0;
        e.recovery = 0.22;
      }
    }
    this.bolts = this.bolts.filter((b) => {
      if (b.heavy || !this.reaches(b.x, b.y, 8, 8)) return true;
      this.impact(b, true);
      if (this.aim === 1) this.bounce();
      return false;
    });
    if (this.aim === 1 && !this.bounced) {
      for (const l of this.ledges) {
        if (!l.spikes || !this.reaches(l.x + l.w / 2, l.y - 20, 23, 7)) continue;
        this.bounce();
        this.impact({ x: l.x + l.w / 2, y: l.y - 24 }, true);
        break;
      }
    }
  }
  step(dt: number, input: Input) {
    if (this.state !== "play") return;
    // Keep taps made during impact freezes or just before a cooldown ends.
    if (input.hit) {
      this.queuedHit = 0.105;
      this.queuedAim = input.aim ?? 0;
    }
    if (input.jump) this.buffer = 0.12;
    if (input.dash) this.queuedDash = 0.105;
    if (input.cast) this.queuedCast = 0.1;
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.effects = this.effects.filter((f) => (f.age += dt) < 0.22);
    this.shake -= dt;
    this.dashDelay -= dt;
    this.dash -= dt;
    this.remaining -= dt;
    this.elapsed += dt;
    this.local += dt;
    if (this.remaining <= 0) {
      this.state = "lost";
      this.reason = "Execution bell";
      return;
    }
    this.invincible -= dt;
    this.swing -= dt;
    this.cooldown -= dt;
    this.glow -= dt;
    this.sparks = this.sparks.filter((f) => (f.life -= dt) > 0);
    this.ledges = this.ledges.filter((l) => l.ice === undefined || (l.ice -= dt) > 0);
    if (this.ground && !this.ledges.includes(this.ground)) this.ground = undefined;
    const p = this.player;
    if (input.dir && this.dash <= 0) this.face = input.dir;
    if (this.ground) {
      this.grace = 0.095;
      this.air = 0;
      this.airDash = true;
    } else this.grace -= dt;
    if (this.queuedDash > 0 && this.dashDelay <= 0 && (this.ground || this.airDash)) {
      this.dash = 0.145;
      this.dashDelay = 0.59;
      this.dashDir = this.face;
      if (!this.ground) this.airDash = false;
      this.ground = undefined;
      this.swing = 0;
      this.recoil = 0;
      this.queuedDash = 0;
      this.vy = 0;
      this.invincible = Math.max(this.invincible, 0.135);
      this.cue("dash");
    }
    if (this.dash <= 0) {
      // Firm starts and stops. Frozen floors retain their own braking distance.
      this.vx +=
        (input.dir * 276 - this.vx) * Math.min(1, dt * (this.level === 1 && this.ground ? 6 : 44));
      if (this.buffer > 0 && (this.grace > 0 || this.air < (this.saved.includes(2) ? 2 : 1))) {
        if (this.grace <= 0) this.air++;
        this.buffer = this.grace = 0;
        this.vy = -556;
        this.ground = undefined;
        this.cutJump = true;
        this.cue("leap");
      } else if (this.cutJump && input.jumpHeld === false) {
        this.vy = Math.max(-255, this.vy);
        this.cutJump = false;
      }
      if (this.queuedHit > 0 && this.swing <= 0) {
        this.queuedHit = 0;
        this.swing = cadence;
        this.strike = this.face;
        this.aim = this.queuedAim > 0 && this.ground ? 0 : this.queuedAim;
        this.combo *= -1;
        this.bounced = false;
        this.struck.clear();
        this.cue("slash");
      }
      this.resolveBlade();
      if (this.queuedCast > 0 && this.cooldown <= 0) {
        this.cast();
        this.queuedCast = 0;
      }
      if (
        input.heal &&
        this.grit >= 3 &&
        this.hp < 9 &&
        this.ground &&
        !input.dir &&
        this.swing <= 0
      ) {
        this.focus += dt;
        if (this.focus >= 0.85) {
          this.grit -= 3;
          this.hp++;
          this.focus = 0;
          this.pop(p, "+1", "#60ffe7");
          this.cue("heal");
        }
      } else this.focus = 0;
      this.vy += 1370 * dt;
    } else {
      this.focus = 0;
      this.vy = 0;
      this.vx = this.dashDir * 865;
    }
    this.queuedHit -= dt;
    this.queuedCast -= dt;
    this.queuedDash -= dt;
    this.buffer -= dt;
    if (this.state !== "play") return;
    p.x = limit(p.x + (this.vx + this.recoil) * dt, 16, this.width - 16);
    this.recoil *= Math.exp(-dt * 10);
    const last = p.y;
    p.y += this.vy * dt;
    this.ground = undefined;
    for (const l of this.ledges) {
      if (
        this.dash <= 0 &&
        this.vy >= 0 &&
        p.x >= l.x - 9 &&
        p.x <= l.x + l.w + 9 &&
        last <= l.y &&
        p.y >= l.y
      ) {
        p.y = l.y;
        this.vy = 0;
        this.ground = l;
        if (l.spikes && Math.abs(p.x - l.x - l.w / 2) < 26) this.hurt("Crimson spikes");
        break;
      }
    }
    if (p.y > 540) {
      this.hurt("Fell into the abyss", true);
      return;
    }
    if (p.y > this.danger) this.hurt(this.boss ? "Poison tide" : "Molten lava");
    if (this.phase === 3) {
      this.collapse -= dt;
      if (this.collapse <= 0) {
        this.collapse = 1.55;
        this.bolts.push({ x: this.impactX, y: 0, dx: 0, dy: 485, life: 1.1, heavy: true });
      } else if (this.collapse > 0.85) this.impactX = p.x;
    }
    if (this.level === 3 && (this.hunger -= dt) < 0) {
      this.hunger = 9;
      this.hurt("Starvation");
    }
    if (this.state !== "play") return;
    const near = (q: Point) => Math.abs(q.x - p.x) < 44 && Math.abs(q.y - p.y + 22) < 55;
    if (this.captive && near(this.captive)) {
      this.saved.push(this.mate);
      this.captive = undefined;
      if (this.mate === 0) this.hp = Math.min(9, this.hp + 3);
      if (this.mate === 4) this.remaining += 25;
      if (this.mate === 3 && this.chief) this.chief.hp = Math.max(1, this.chief.hp - 3);
      this.pop(p, mates[this.mate][0] + " joined!", "#69ffe6");
    }
    if (this.meat && near(this.meat)) {
      this.hp = Math.min(9, this.hp + 2);
      this.meat = undefined;
      this.hunger = 14;
      this.pop(p, "Feast! +2");
    }
    if (p.x >= 98) this.alerted = true;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.hit -= dt;
      e.frozen -= dt;
      if (e.frozen > 0) continue;
      const dx = p.x - e.x;
      // Let the player read the controls before engaging the first guard.
      if (e.hp < e.max) this.alerted = true;
      if (!this.alerted && e.home === this.layout[0] && !this.boss) continue;
      const speed = this.boss ? 69 + this.phase * 20 : this.level === 4 ? 138 : e.large ? 77 : 48;
      e.recovery -= dt;
      if (e.windup > 0) {
        e.windup -= dt;
        if (e.windup <= 0) {
          e.lunge = 0.17;
          e.recovery = this.boss ? 1.45 : 1.1;
        }
      } else if (e.lunge > 0) e.lunge -= dt;
      else {
        if (Math.abs(dx) < 310 || this.boss) e.dir = Math.sign(dx) || 1;
        if (e.recovery <= 0 && Math.abs(dx) < (this.boss ? 205 : 128) && Math.abs(p.y - e.y) < 74)
          e.windup = this.boss ? 0.39 : 0.32;
      }
      const left = e.home.x + 22,
        right = e.home.x + e.home.w - (e.large && !this.boss ? 88 : 22);
      const advance = e.windup > 0 ? 0 : e.lunge > 0 ? (this.boss ? 805 : 540) : speed;
      e.x = limit(e.x + (e.dir * advance + e.push) * dt, left, right);
      e.push *= Math.exp(-dt * 12);
      if ((e.x === left || e.x === right) && e.windup <= 0 && e.lunge <= 0) e.dir *= -1;
      if (Math.abs(p.x - e.x) < (e.large ? 48 : 28) && Math.abs(e.y - p.y) < (e.large ? 83 : 45))
        this.hurt(this.boss ? "The Warden" : "Jailer attack");
      if (
        e.windup <= 0 &&
        e.lunge <= 0 &&
        (e.large || this.level === 4) &&
        Math.abs(dx) < 495 &&
        (e.charge -= dt) <= 0
      ) {
        e.charge = this.boss ? 1.72 - this.phase * 0.27 : 2.5;
        const a = Math.atan2(p.y - 22 - (e.y - 48), dx);
        const spread = this.boss ? this.phase - 1 : 0;
        for (let i = -spread; i <= spread; i++)
          this.bolts.push({
            x: e.x,
            y: e.y - 48,
            dx: Math.cos(a + i * 0.3) * 205,
            dy: Math.sin(a + i * 0.3) * 205,
            life: 3,
            heavy: false,
          });
      }
      if (this.boss && (this.wave -= dt) <= 0) {
        this.wave = 3.2 - this.phase * 0.4;
        for (const side of [-1, 1])
          this.bolts.push({ x: e.x, y: e.y - 13, dx: side * 300, dy: 0, life: 3.6, heavy: true });
      }
    }
    this.bolts = this.bolts.filter((s) => {
      s.x += dt * s.dx;
      s.y += dt * s.dy;
      if (Math.abs(s.x - p.x) < 22 && s.y > p.y - 52 && s.y < p.y + 5) {
        this.hurt("Hit by cannon fire");
        return false;
      }
      return (s.life -= dt) > 0;
    });
    if (this.state === "play" && this.key && p.x > this.gate - 20) this.state = "clear";
  }
}
