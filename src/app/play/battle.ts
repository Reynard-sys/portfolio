import { randomStream, Voyage, type Choice } from "./voyage";

export type Point = { x: number; y: number };
type Kind = "cutter" | "ram" | "boss" | "fort";
export type Enemy = Point & {
  kind: Kind;
  hp: number;
  max: number;
  fire: number;
  angle: number;
  slow: number;
  hit: number;
  radius: number;
};
type Shot = Point & { vx: number; vy: number; foe: boolean; damage: number; life: number };
type Effect = Point & { color: string; radius: number; life: number; to?: Point };
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (a: number, b: number, c: number) => Math.min(c, Math.max(a, b));
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
const offset = (a: Point, t: number, d: number) => ({
  x: a.x + Math.cos(t) * d,
  y: a.y + Math.sin(t) * d,
});
const pos = (a: Point) => ({ x: a.x, y: a.y });

export type Sound = "fire" | "hit" | "boom" | "skill" | "coin" | "select";

export class Battle {
  v: Voyage;
  random: () => number;
  play: (sound: Sound) => void;
  width: number;
  height: number;
  ship: Point;
  heading = -Math.PI / 2;
  speed = 0;
  immunity = 1;
  cooldown = 0;
  reload = 0;
  shots: Shot[] = [];
  enemies: Enemy[] = [];
  drops: Point[] = [];
  effects: Effect[] = [];
  marks: (Point & { time: number })[] = [];
  spawnIn = 0;
  hazardIn = 5;
  barrageIn = 6;
  elapsed = 0;
  volley = 0;
  bossSpawned = false;
  fortSites: Point[] = [];
  constructor(v: Voyage, play: (sound: Sound) => void) {
    this.v = v;
    this.play = play;
    this.random = randomStream(v.seed + "-combat");
    const roam = v.mode === "king";
    this.width = roam ? 1740 : 850;
    this.height = roam ? 1400 : 650;
    this.ship = { x: this.width / 2, y: this.height / 2 };
    if (roam) {
      this.fortSites = [
        { x: 280, y: 270 },
        { x: 1460, y: 340 },
        { x: 1000, y: 1130 },
      ].map((p) => offset(p, this.random() * Math.PI * 2, 145));
      for (const p of this.fortSites) {
        this.spawn(p, "fort");
        this.spawn(offset(p, angle(p, this.ship), 140), "cutter");
      }
      for (let i = 0; i < 30; i++)
        this.drops.push({ x: 45 + this.random() * 1650, y: 45 + this.random() * 1310 });
    } else if (v.mode === "buster") this.nextWave();
  }
  // Route events and refits set the next phase. A King refit preserves its open world.
  choose(choice: Choice) {
    choice.take();
    if (this.v.phase === "combat" && this.v.mode !== "king") this.nextWave();
  }
  get finale() {
    return this.v.mode === "buster" ? 5 : 3;
  }
  get duration() {
    return this.v.mode === "buster" ? (this.v.wave === 5 ? 30 : 15) : 20;
  }
  get remaining() {
    return Math.max(0, Math.ceil(this.duration - this.elapsed));
  }
  get boss() {
    return this.enemies.find((e) => e.kind === "boss" && e.hp > 0);
  }
  get ability() {
    return this.v.dark ? "Dark vortex" : "Rubber blast";
  }
  has(key: (typeof this.v.perks)[number]) {
    return this.v.perks.includes(key);
  }
  nextWave() {
    this.elapsed = 0;
    this.barrageIn = 6;
    this.spawnIn = 1.8;
    this.hazardIn = 4;
    this.immunity = 1.4;
    this.ship = { x: this.width / 2, y: this.height / 2 };
    this.shots = [];
    this.marks = [];
    this.enemies = [];
    this.drops = [];
    this.effects = [];
    if (this.v.wave === this.finale) this.spawnBoss();
    else for (let i = 0; i < 2 + this.v.wave; i++) this.reinforce();
  }
  spawnBoss() {
    this.bossSpawned = true;
    this.spawn(this.v.mode === "king" ? { x: 870, y: 700 } : { x: 425, y: 100 }, "boss");
  }
  spawn(p: Point, kind: Kind) {
    const max =
      kind === "boss"
        ? (this.v.mode === "ambition" ? 145 : 122) + (this.v.secret ? 30 : 0)
        : kind === "fort"
          ? 56
          : kind === "ram"
            ? 3
            : 4 + this.v.wave;
    this.enemies.push({
      ...pos(p),
      kind,
      max,
      hp: max,
      angle: angle(p, this.ship),
      slow: 0,
      hit: 0,
      radius: kind === "boss" ? 43 : kind === "fort" ? 36 : 19,
      fire: 1 + this.random(),
    });
  }
  reinforce() {
    const t = this.random() * Math.PI * 2;
    let p = offset(this.ship, t, 385);
    p.x = clamp(28, p.x, this.width - 28);
    p.y = clamp(28, p.y, this.height - 28);
    if (distance(p, this.ship) < 225) p = offset(this.ship, t + Math.PI, 245);
    p.x = clamp(28, p.x, this.width - 28);
    p.y = clamp(28, p.y, this.height - 28);
    this.spawn(p, this.random() < 0.3 ? "ram" : "cutter");
  }
  effect(p: Point, color: string, radius: number, to?: Point) {
    this.effects.push({ ...pos(p), radius, color, life: 0.4, to: to && pos(to) });
  }
  hit(e: Enemy, n: number) {
    if (e.hp <= 0) return;
    e.hit = 0.12;
    e.hp -= n;
    if (e.hp > 0) return;
    const v = this.v;
    this.play("boom");
    this.effect(e, "#ffb02c", e.radius * 2.3);
    v.kills++;
    v.bounty += e.kind === "fort" ? 100 : e.kind === "boss" ? 180 : 15;
    this.drops.push(pos(e));
    if (e.kind === "fort") {
      v.forts++;
      v.hurt(-2);
      for (let i = 0; i < 4; i++) this.drops.push(offset(e, (i * Math.PI) / 2, 48));
    }
  }
  hurt() {
    if (this.immunity > 0) return;
    this.v.hurt(1);
    this.immunity = 1;
    this.effect(this.ship, "#ff524d", 55);
    this.play("hit");
  }
  activate() {
    if (this.cooldown > 0 || this.v.phase !== "combat") return;
    this.cooldown = this.has("haki") ? 3 : 6;
    this.play("skill");
    this.immunity = 1.25;
    const dark = this.v.dark,
      reach = dark ? 355 : 275;
    this.effect(this.ship, dark ? "#c896ff" : "#ffffce", reach);
    this.shots = this.shots.filter((s) => {
      if (!s.foe || distance(s, this.ship) > reach) return true;
      if (dark) return false;
      s.foe = false;
      s.vx *= -1.8;
      s.vy *= -1.8;
      s.damage = 6;
      s.life = 1;
      return true;
    });
    for (const e of this.enemies) {
      if (distance(e, this.ship) > reach) continue;
      this.hit(e, dark ? 6 : 8);
      if (e.kind === "cutter" || e.kind === "ram") {
        const p = offset(
          e,
          angle(e, this.ship),
          dark ? Math.min(115, distance(e, this.ship) - 55) : -130,
        );
        e.x = clamp(24, p.x, this.width - 24);
        e.y = clamp(24, p.y, this.height - 24);
        e.slow = 1.4;
      }
    }
  }
  shoot(p: Point, a: number, speed: number, foe: boolean, damage = 1) {
    this.shots.push({
      ...pos(p),
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: foe ? 3 : 1.25,
      foe,
      damage,
    });
  }
  step(dt: number, move: Point) {
    const v = this.v,
      roam = v.mode === "king";
    this.elapsed += dt;
    v.seconds += dt;
    this.immunity -= dt;
    this.cooldown -= dt;
    this.reload -= dt;
    this.spawnIn -= dt;
    this.hazardIn -= dt;
    const mag = Math.hypot(move.x, move.y);
    this.speed = Math.min(1, mag) * (this.has("magnet") ? 252 : 202);
    if (mag) this.heading = Math.atan2(move.y, move.x);
    this.ship = offset(this.ship, this.heading, this.speed * dt);
    this.ship.x = clamp(22, this.ship.x, this.width - 22);
    this.ship.y = clamp(22, this.ship.y, this.height - 22);
    this.effects = this.effects.filter((f) => (f.life -= dt) > 0);
    if (this.spawnIn <= 0 && this.enemies.length < 13) {
      this.spawnIn = roam ? 3.4 : Math.max(0.78, 2.32 - v.wave * 0.31);
      this.reinforce();
    }
    if (v.mode === "buster" && v.wave >= 2 && (this.barrageIn -= dt) <= 0) {
      // A broadside sweeps in from one edge, leaving an opening wide enough for the ship.
      this.barrageIn = 8 - v.wave * 0.6;
      const side = this.random() < 0.5;
      const opening = Math.floor(this.random() * 8);
      for (let row = 0; row < 9; row++) {
        if (row === opening || row === opening + 1) continue;
        this.shoot({ x: side ? 0 : this.width, y: 45 + row * 70 }, side ? 0 : Math.PI, 228, true);
        this.shots[this.shots.length - 1].life = 4;
      }
    }
    if (this.hazardIn <= 0) {
      this.hazardIn = roam ? 8 : 5 - v.wave * 0.48;
      this.marks.push({ ...pos(this.ship), time: 1.2 });
      if (v.wave > 1 || roam) {
        // The second shell leads the ship. A straight course is no longer safe.
        const lead = offset(this.ship, this.heading, this.speed * 0.96);
        this.marks.push({ ...lead, time: 1.1 });
        if (this.bossSpawned || v.wave >= 3) {
          const side = this.random() < 0.5 ? -1 : 1;
          this.marks.push({
            ...offset(lead, this.heading + (side * Math.PI) / 2, 102),
            time: 1.15,
          });
        }
      }
    }
    this.marks = this.marks.filter((m) => {
      m.time -= dt;
      if (m.time > 0) return true;
      this.effect(m, "#ff674b", 68);
      if (distance(m, this.ship) < 67) this.hurt();
      return false;
    });
    const targets = this.enemies
      .filter((e) => e.hp > 0 && distance(e, this.ship) < 340)
      .sort((a, b) => distance(a, this.ship) - distance(b, this.ship));
    if (this.reload <= 0 && targets.length) {
      this.play("fire");
      this.volley++;
      this.reload = this.has("haste") ? 0.245 : 0.35;
      for (let i = 0; i < (this.has("volley") ? 2 : 1); i++) {
        const a = angle(this.ship, targets[i] || targets[0]);
        this.shoot(
          offset(this.ship, a + Math.PI / 2, i ? 8 : -4),
          a,
          480,
          false,
          2 + (v.hitPower - 1) * 0.55,
        );
      }
      if (this.has("spark") && this.volley % 3 === 0) {
        targets.slice(0, 4).forEach((e, i) => {
          this.effect(targets[i - 1] || this.ship, "#fff46b", 0, e);
          this.hit(e, 4);
        });
      }
    }
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.hit -= dt;
      e.slow -= dt;
      const dist = distance(e, this.ship),
        slow = e.slow > 0 ? 0.43 : 1;
      if (dist > 510) continue;
      const boss = e.kind === "boss",
        ram = e.kind === "ram",
        fort = e.kind === "fort";
      e.angle = angle(e, this.ship);
      if (!fort) {
        const speed = (ram ? 138 : boss ? 51 : 52 + v.wave * 4) * slow;
        const p = offset(e, e.angle + (!ram && dist < 170 ? 1.65 : 0), speed * dt);
        e.x = clamp(24, p.x, this.width - 24);
        e.y = clamp(24, p.y, this.height - 24);
      }
      if (dist < e.radius + 13) {
        this.hurt();
        if (ram) this.hit(e, 4);
      }
      e.fire -= dt * slow;
      if (!ram && e.fire <= 0 && dist < 400) {
        e.fire = boss ? 0.88 : fort ? 1.35 : 2.45 - v.wave * 0.16;
        const spread = boss ? 3 : fort ? 2 : 0;
        const speed = 195 + v.wave * 10;
        const anticipate = boss || fort || this.random() < 0.45;
        const aim = anticipate
          ? angle(e, offset(this.ship, this.heading, this.speed * Math.min(0.9, dist / speed)))
          : e.angle;
        for (let i = -spread; i <= spread; i++) this.shoot(e, aim + i * 0.21, speed, true);
        if (boss && e.hp < e.max * 0.6) {
          // A rotating second pattern closes off the usual circling route.
          for (let i = 0; i < 12; i++) this.shoot(e, this.elapsed + (i * Math.PI) / 6, 140, true);
        }
      }
    }
    this.shots = this.shots.filter((s) => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) return false;
      if (s.foe) {
        if (distance(s, this.ship) < 18) {
          this.hurt();
          return false;
        }
      } else {
        const e = this.enemies.find((t) => t.hp > 0 && distance(t, s) < t.radius + 5);
        if (e) {
          this.hit(e, s.damage);
          if (this.has("frost")) e.slow = 1.6;
          if (this.has("quake")) {
            this.effect(s, "#b6f9ff", 92);
            for (const other of this.enemies)
              if (distance(s, other) < 92) this.hit(other, other.slow > 0 ? 2 : 1);
          }
          return false;
        }
      }
      return true;
    });
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    this.drops = this.drops.filter((p) => {
      const d = distance(this.ship, p);
      if (d < 26) {
        this.play("coin");
        v.bounty += 10;
        v.loot++;
        v.collected++;
        if (!roam && v.loot % 5 === 0) v.hurt(-1);
        this.effect(p, "#ffde55", 26);
        return false;
      }
      if (d < (this.has("magnet") ? 210 : 85))
        Object.assign(p, offset(p, angle(p, this.ship), dt * 350));
      return true;
    });
    if (!v.hull) v.finish(false, "Sunk by the fleet");
    else if (this.bossSpawned && !this.boss)
      v.finish(true, v.secret ? "The sunken crown reclaimed" : "The Admiral has fallen");
    else if (roam) {
      if (v.forts === 3 && !this.bossSpawned) this.spawnBoss();
      if (v.loot >= 5) {
        v.loot -= 5;
        v.draft();
      }
    } else if (this.elapsed + 1e-6 >= this.duration && (!this.bossSpawned || v.mode === "buster")) {
      if (this.bossSpawned) v.finish(false, "The flagship escaped");
      else {
        v.wave++;
        if (v.mode === "ambition") v.hurt(-1);
        v.bounty += 40;
        v.draft();
      }
    }
  }
}
