import { clamp, distance, type Point, type Sound } from "../battle";
import { randomStream, Voyage } from "../voyage";

export const courses = {
  world: {
    title: "Living World",
    label: "King of the Seas",
    genre: "Open adventure",
    pitch: "Raise a fleet, take three Navy forts and challenge Captain Reynard for the crown.",
    goal: "Capture three forts, then defeat Captain Reynard.",
  },
  republic: {
    title: "Pirate Republic",
    label: "Pirate Republic",
    genre: "Sandbox",
    pitch:
      "Recruit a crew and fly your flag over three islands. Help merchants for goodwill or raid them for gold.",
    goal: "Claim three ports and recruit two crew. Each flag costs 6 gold.",
  },
  race: {
    title: "Grand Line.io",
    label: "Grand Line.io",
    genre: "Bounty race",
    pitch:
      "Compete with rival captains who hunt, loot and grow stronger. Hold the top bounty for 15 seconds.",
    goal: "Lead the bounty board for 15 consecutive seconds.",
  },
  fruit: {
    title: "Devil Fruit Seas",
    label: "Devil Fruit Seas",
    genre: "Power hunt",
    pitch: "Swap between six powers, awaken your Devil Fruit and hunt the Abyss Warden.",
    goal: "Land 6 fruit hits to awaken your power, then sink the Warden.",
  },
  survival: {
    title: "Pirate Survivors",
    label: "Pirate Survivors",
    genre: "3 min survival",
    pitch:
      "Hold out for three minutes against the Navy. Stack upgrades, recruit escorts and survive the Admiral’s barrage.",
    goal: "Keep your hull intact for 3 minutes. You can outrun the Admiral.",
  },
};
export type Course = keyof typeof courses;
export const fruits = {
  Rubber: ["Bounce incoming shots back and repel ships.", "#ffcf48"],
  Frost: ["Freeze nearby enemies and their guns.", "#90faff"],
  Lightning: ["Blink forward and chain lightning between enemies.", "#fff381"],
  Gravity: ["Collapse ships into a vortex and absorb cannon fire.", "#d594ff"],
  Magma: ["Leave a burning pool beneath your nearest enemy.", "#ff6436"],
  Quake: ["Shatter nearby hulls. Deal extra damage to forts.", "#ffefce"],
} as const;
export type Fruit = keyof typeof fruits;
export const powers = Object.keys(fruits) as Fruit[];
export const crew = ["Mako · Gunnery", "Pip · Repairs", "Nori · Speed", "Rue · Escort"];
export const hulls = ["Raft", "Sloop", "War brig", "Flagship"];
export const levels = [0, 65, 210, 490];
export type Port = Point & {
  name: string;
  kind: "town" | "ruin" | "fort";
  owned: boolean;
  visited: boolean;
  fruit: Fruit;
  index: number;
};
export type Boat = Point & {
  kind: "navy" | "rival" | "merchant" | "fort" | "admiral" | "hunter";
  name: string;
  hp: number;
  max: number;
  bounty: number;
  fire: number;
  angle: number;
  freeze: number;
  hit: number;
  grudge: boolean;
  respawn: number;
  target: Point;
  port?: Port;
};
type Shot = Point & { owner: Boat | null; vx: number; vy: number; time: number; power: number };
type Blast = Point & { color: string; r: number; time: number; end?: Point; text?: string };
const tau = Math.PI * 2;
const heading = (p: Point, q: Point) => Math.atan2(q.y - p.y, q.x - p.x);
export const along = (p: Point, a: number, d: number) => ({
  x: p.x + Math.cos(a) * d,
  y: p.y + Math.sin(a) * d,
});
const pos = (p: Point) => ({ x: p.x, y: p.y });
const rivals = [
  "Crimson Fang",
  "Iron Tempest",
  "Jade Jackal",
  "Mad Marlin",
  "Silver Eel",
  "Baron Brass",
  "Widow Reef",
  "Rook",
];
type Action = { title: string; detail: string; run: () => void; disabled?: boolean };
export class Sea {
  readonly width = 3280;
  readonly height = 2380;
  readonly v: Voyage;
  readonly course: Course;
  readonly play: (s: Sound) => void;
  readonly random: () => number;
  ship = { x: 1640, y: 1190 };
  angle = 0;
  speed = 0;
  ports: Port[] = [];
  boats: Boat[] = [];
  shots: Shot[] = [];
  effects: Blast[] = [];
  pools: (Point & { time: number; tick: number })[] = [];
  drops: Point[] = [];
  gold = 4;
  standing = 0;
  tier = 0;
  xp = 0;
  lead = 0;
  cast = 0;
  immunity = 2;
  dash = 0;
  shield = 0;
  fire = 0;
  escort = 0;
  allies = 0;
  nextWave = 5;
  repair = 18;
  refits = 0;
  nextRefit = 6;
  shotsFired = 0;
  salvo = 6;
  marks: (Point & { delay: number })[] = [];
  mastery = 0;
  fruit: Fruit;
  stash: Fruit[] = [];
  waypoint?: Port;
  flag = "gold";
  announcement = "";
  noticeTime = 0;
  bossCalled = false;
  defeat = "";
  constructor(v: Voyage, course: Course, play: (s: Sound) => void) {
    this.v = v;
    this.course = course;
    this.play = play;
    this.random = randomStream(v.seed + "-ocean");
    this.fruit = v.dark ? "Gravity" : "Rubber";
    this.stash = course === "fruit" ? [...powers] : [this.fruit];
    const town = ["Manila Bay", "Lens Wharf", "Cloud Quay", "Atlas Dock", "Forge Port"];
    const ruins = ["Ember Shrine", "Sky Ruins", "Bell Atoll", "Cipher Steps"];
    const forts = ["Fort Jade", "Fort Gale", "Fort Crown"];
    const sites = [
      [1400, 1270],
      [410, 530],
      [640, 2060],
      [2820, 480],
      [2680, 1860],
      [1900, 1090],
      [1350, 330],
      [440, 1330],
      [1890, 2110],
      [780, 920],
      [2470, 870],
      [1510, 1810],
    ];
    const pool = powers.filter((p) => p !== this.fruit);
    for (const [i, [x, y]] of sites.entries()) {
      const kind = i < 5 ? "town" : i < 9 ? "ruin" : "fort";
      const p: Port = {
        ...along({ x, y }, this.random() * tau, i === 0 || i === 5 ? 0 : 90),
        kind,
        name: [...town, ...ruins, ...forts][i],
        index: i,
        owned: false,
        visited: false,
        fruit:
          kind === "ruin" ? pool.splice(Math.floor(this.random() * pool.length), 1)[0] : this.fruit,
      };
      this.ports.push(p);
      if (kind === "fort") this.spawn("fort", p, p.name, p);
    }
    rivals.slice(0, course === "race" ? 8 : 5).forEach((name, i) => {
      const r = this.spawn(
        "rival",
        along(this.ship, i * 2.4 + 0.55, 550 + this.random() * 520),
        name,
      );
      r.bounty = course === "race" ? 150 + i * 55 : 70 + i * 35;
    });
    for (let i = 0; i < 4; i++)
      this.spawn("merchant", i ? this.randomPoint() : { x: 1480, y: 1020 }, "Trader");
    for (let i = 0; i < 120; i++) this.drops.push(this.randomPoint());
    for (let i = 0; i < 6; i++) this.drops.push(along(this.ship, i * 1.05, 102 + i * 17));
    this.spawn("navy", along(this.ship, 0.46, 325), "Patrol");
    for (let i = 0; i < 12; i++) {
      const p = this.randomPoint();
      if (distance(this.ship, p) > 450) this.spawn("navy", p, "Patrol");
    }
    v.hull = v.maxHull = 12;
  }
  randomPoint() {
    return {
      x: 100 + this.random() * (this.width - 200),
      y: 100 + this.random() * (this.height - 200),
    };
  }
  bound(p: Point) {
    p.x = clamp(35, p.x, this.width - 35);
    p.y = clamp(35, p.y, this.height - 35);
    return p;
  }
  spawn(kind: Boat["kind"], p: Point, name: string, port?: Port) {
    const max = {
      fort: 124,
      merchant: 1,
      navy: 9 + 2 * this.danger,
      rival: 35,
      hunter: 32,
      admiral: 425,
    }[kind];
    const b: Boat = {
      kind,
      name,
      ...this.bound(pos(p)),
      hp: max,
      max,
      bounty: 0,
      angle: 0,
      fire: 1 + this.random(),
      freeze: 0,
      hit: 0,
      respawn: 0,
      grudge: false,
      target: this.randomPoint(),
      port,
    };
    this.boats.push(b);
    return b;
  }
  get danger() {
    return Math.min(
      6,
      Math.floor(this.v.seconds / (this.course === "survival" ? 30 : 65)) +
        Math.min(2, Math.floor(this.v.bounty / 600)) +
        Math.min(2, Math.max(0, -this.standing)),
    );
  }
  get flags() {
    return this.ports.filter((p) => p.kind === "town" && p.owned).length;
  }
  get boss() {
    return this.boats.find((b) => b.kind === "admiral" && b.hp > 0);
  }
  get awakened() {
    return this.mastery >= 6;
  }
  get ranks() {
    return [
      { name: "You", bounty: this.v.bounty },
      ...this.boats.filter((b) => b.kind === "rival"),
    ].sort((a, b) => b.bounty - a.bounty);
  }
  get objective() {
    if (this.boss && this.course !== "survival") return "Sink " + this.boss.name;
    switch (this.course) {
      case "world":
        return "Navy forts " + this.v.forts + "/3";
      case "republic":
        return "Flags " + this.flags + "/3 · Crew " + this.v.crew.length + "/2";
      case "race":
        return "Hold #1 · " + Math.floor(this.lead) + "/15s";
      case "fruit":
        return "Fruit hits " + Math.min(6, this.mastery) + "/6";
      case "survival":
        return "Survive · " + Math.max(0, Math.ceil(180 - this.v.seconds)) + "s";
    }
  }
  get nearby(): Port | Boat | undefined {
    return [
      ...this.ports.filter((p) => p.kind !== "fort" || p.owned),
      ...this.boats.filter((b) => b.kind === "merchant" && b.hp > 0),
    ]
      .filter((p) => distance(this.ship, p) < 155)
      .sort((a, b) => distance(a, this.ship) - distance(b, this.ship))[0];
  }
  get missionTarget(): Point | undefined {
    if (this.waypoint) return this.waypoint;
    if (this.boss && this.course !== "survival") return this.boss;
    const closest = (ps: Point[]) =>
      ps.sort((a, b) => distance(a, this.ship) - distance(b, this.ship))[0];
    if (this.course === "world")
      return closest(this.ports.filter((p) => p.kind === "fort" && !p.owned));
    if (this.course === "republic")
      return closest(this.ports.filter((p) => p.kind === "town" && (!p.owned || this.flags >= 3)));
    if (this.course === "race")
      return this.boats.find((b) => b.name === this.ranks[0].name && b.hp > 0);
    if (this.course === "fruit") return this.targets(5000)[0];
  }
  say(msg: string) {
    this.announcement = msg;
    this.noticeTime = 2.6;
  }
  flash(p: Point, color: string, r: number, text?: string, end?: Point) {
    this.effects.push({ ...pos(p), color, r, time: 0.55, text, end: end && pos(end) });
  }
  gain(xp: number, bounty: number) {
    this.xp += xp;
    this.v.bounty += bounty;
    while (this.tier < 3 && this.xp >= levels[this.tier + 1]) {
      this.tier++;
      this.v.maxHull += 2;
      this.v.hurt(-2);
      this.play("skill");
      this.say("Ship evolved · " + hulls[this.tier]);
      this.flash(this.ship, "#ffe451", 100);
    }
  }
  actions(p: Port | Boat): Action[] {
    if ("hp" in p)
      return [
        {
          title: "Guide the trader to safety",
          detail: "Earn 5 gold, repair 3 hull and gain goodwill.",
          run: () => {
            p.hp = 0;
            p.respawn = 28;
            this.standing++;
            this.gold += 5;
            this.v.hurt(-3);
            this.gain(25, 15);
            this.say("Safe passage · +5 gold");
          },
        },
        {
          title: "Raid the cargo",
          detail: "Take 12 gold. A bounty hunter will pursue you.",
          run: () => {
            p.hp = 0;
            p.respawn = 28;
            this.standing--;
            this.gold += 12;
            this.gain(35, 90);
            this.spawn("hunter", along(this.ship, this.angle + Math.PI, 330), "Bounty hunter");
            this.say("Wanted for piracy · +12 gold");
          },
        },
      ];
    if (p.kind === "ruin" && this.course === "fruit")
      return [
        {
          title: "Channel the shrine",
          detail: "Restore your fruit cooldown and recover 3 hull.",
          disabled: p.owned,
          run: () => {
            this.cast = 0;
            this.v.hurt(-3);
            p.owned = true;
            this.say("Fruit recharged");
          },
        },
      ];
    if (p.kind === "ruin")
      return [
        {
          title: "Take the " + p.fruit + " fruit",
          detail: fruits[p.fruit][0],
          disabled: this.stash.includes(p.fruit),
          run: () => {
            this.fruit = p.fruit;
            this.stash.push(p.fruit);
            this.gain(25, 30);
            this.say(p.fruit + " equipped");
          },
        },
      ];
    const buy = (
      title: string,
      cost: number,
      detail: string,
      run: () => void,
      blocked = false,
    ): Action => ({
      title,
      detail: cost + " gold · " + detail,
      disabled: this.gold < cost || blocked,
      run: () => {
        this.gold -= cost;
        run();
        this.say(title);
      },
    });
    const next = crew[this.v.crew.length];
    return [
      ...(p.kind === "town" && !p.owned
        ? [
            buy("Raise your flag", 6, "Friendly cannons defend this port.", () => {
              p.owned = true;
              this.gain(35, 75);
            }),
          ]
        : []),
      ...(next
        ? [
            buy(
              "Recruit " + next,
              4,
              [
                "Increase damage.",
                "Mend hull at sea.",
                "Speed up your ship.",
                "Add a friendly gunboat.",
              ][this.v.crew.length],
              () => {
                this.v.crew.push(next);
                if (this.v.crew.length === 4) this.allies++;
              },
            ),
          ]
        : []),
      buy(
        "Repair hull",
        this.standing > 0 ? 1 : 3,
        "Restore 6 hull.",
        () => this.v.hurt(-6),
        this.v.hull === this.v.maxHull,
      ),
      buy(
        "Hire escort",
        8,
        "Gain a gunboat. Max 3 hired.",
        () => this.allies++,
        this.allies - (this.v.crew.length === 4 ? 1 : 0) >= 3,
      ),
    ];
  }
  targets(range: number) {
    return this.boats
      .filter((b) => b.kind !== "merchant" && b.hp > 0 && distance(this.ship, b) <= range)
      .sort((a, b) => distance(this.ship, a) - distance(this.ship, b));
  }
  damage(b: Boat, n: number, owner: Boat | null = null, fruit = false) {
    if (b.hp <= 0) return;
    b.hit = 0.1;
    b.hp -= n;
    if (fruit && !this.awakened && ++this.mastery === 6) {
      this.say("Awakened · " + this.fruit);
      this.cast = 0;
    }
    if (!owner && b.kind === "rival") b.grudge = true;
    if (b.hp > 0) return;
    b.respawn = b.kind === "rival" ? 12 : 0;
    this.flash(b, "#ff9d2e", 60);
    if (owner) {
      owner.bounty += 30;
      owner.max += 2;
      if (owner.hp > 0) owner.hp = Math.min(owner.max, owner.hp + 5);
      return;
    }
    this.play("boom");
    this.v.kills++;
    const reward = b.port ? 150 : b.kind === "rival" ? 80 : b.kind === "admiral" ? 300 : 25;
    this.gain(reward, reward);
    this.flash(b, "#ffe453", 24, "+฿" + reward + "M");
    if (b.port) {
      b.port.owned = true;
      this.v.forts++;
      this.v.hurt(-3);
      this.say(b.name + " captured");
    }
    if (b.kind === "admiral") this.defeat = b.name;
    for (let i = 0; i < (b.port ? 7 : b.kind === "rival" ? 4 : 2); i++)
      this.drops.push(this.bound(along(b, i * 2.4, 28)));
  }
  hurt() {
    if (this.immunity > 0) return;
    this.v.hurt(1);
    this.immunity = 0.8;
    this.flash(this.ship, "#ff4545", 40);
    this.play("hit");
  }
  boost() {
    if (this.dash > 0) return;
    this.dash = 3;
    this.immunity = 0.45;
    this.flash(this.ship, "#bfffff", 60);
  }
  haki() {
    if (this.shield > 0) return;
    this.shield = this.v.perks.includes("haki") ? 6 : 11;
    this.immunity = 2;
    this.play("skill");
    this.flash(this.ship, "#ffe78a", 194);
    this.shots = this.shots.filter((s) => !s.owner || distance(s, this.ship) > 320);
    for (const b of this.targets(215)) b.freeze = 2;
  }
  activate() {
    if (this.cast > 0) return;
    const power = this.awakened ? 1.75 : 1;
    const color = fruits[this.fruit][1];
    const foes = this.targets(this.awakened ? 460 : 350);
    this.play("skill");
    this.cast = this.awakened ? 3.75 : 5;
    this.immunity = 0.75;
    if (this.fruit === "Lightning") this.ship = this.bound(along(this.ship, this.angle, 123));
    if (this.fruit === "Magma") {
      const p = pos(foes[0] ?? this.ship);
      this.pools.push({ ...p, time: 3, tick: 0 });
      this.flash(p, color, 116);
      return;
    }
    if (this.fruit === "Rubber" || this.fruit === "Gravity") {
      this.shots = this.shots.filter((s) => {
        if (!s.owner || distance(s, this.ship) > 360) return true;
        if (this.fruit === "Gravity") return false;
        s.owner = null;
        s.vx *= -2;
        s.vy *= -2;
        s.power = 9;
        return true;
      });
    }
    this.flash(this.ship, color, this.awakened ? 460 : 350);
    let previous: Point = this.ship;
    for (const b of foes) {
      let damage = 10;
      if (this.fruit === "Frost") {
        b.freeze = 3 * power;
        damage = 7;
      }
      if (this.fruit === "Lightning") {
        this.flash(previous, color, 4, undefined, b);
        previous = b;
        damage = 15;
      }
      if (this.fruit === "Quake") damage = b.port ? 38 : 13;
      if (
        !b.port &&
        b.kind !== "admiral" &&
        (this.fruit === "Rubber" || this.fruit === "Gravity")
      ) {
        const d = this.fruit === "Rubber" ? 145 : 65 - distance(this.ship, b);
        Object.assign(b, this.bound(along(b, heading(this.ship, b), d)));
        b.freeze = 1.4;
      }
      this.damage(b, damage * power, null, true);
    }
  }
  shoot(from: Point, to: Point, owner: Boat | null, power: number, spread = 0) {
    const a = heading(from, to) + spread,
      speed = owner ? 190 + this.danger * 9 : 510;
    this.shots.push({
      ...pos(from),
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      owner,
      power,
      time: owner ? 2.5 : 1,
    });
  }
  enemy(b: Boat, dt: number) {
    if (b.hp <= 0) {
      if (b.respawn > 0 && (b.respawn -= dt) <= 0) {
        Object.assign(b, this.randomPoint());
        b.hp = b.max;
        b.fire = 1;
        b.freeze = 0;
      }
      return;
    }
    b.hit -= dt;
    b.freeze -= dt;
    if (b.freeze > 0) return;
    const dist = distance(b, this.ship),
      rival = b.kind === "rival",
      boss = b.kind === "admiral";
    if (b.kind === "merchant") {
      if (distance(b, b.target) < 50) b.target = this.randomPoint();
      b.angle = heading(b, b.target);
      Object.assign(b, along(b, b.angle, dt * 32));
      return;
    }
    let target: Point = this.ship;
    if (rival) {
      const treasure = this.drops.findIndex((p) => distance(b, p) < 50);
      if (treasure >= 0) {
        this.drops.splice(treasure, 1);
        b.bounty += 15;
        b.hp = Math.min(b.hp + 3, b.max);
      }
      // Rivals fight even outside the viewport. A grudge overrides their usual hunting route.
      if (!b.grudge && dist > 285) {
        const prey = this.boats
          .filter((t) => t !== b && t.hp > 0 && (t.kind === "navy" || t.kind === "rival"))
          .sort((a, c) => distance(a, b) - distance(c, b))[0];
        if (prey) target = prey;
      }
      if (dist < 280 && !b.grudge && this.v.bounty > b.bounty + 220)
        target = along(b, heading(this.ship, b), 500);
    } else if (!boss && b.kind !== "hunter" && dist > 610) return;
    const d = distance(b, target);
    b.angle = heading(b, target);
    if (!b.port) {
      const pace = boss
        ? 145
        : rival
          ? 110 + Math.min(55, b.bounty * 0.026)
          : b.kind === "hunter"
            ? 168
            : 82 + this.danger * 7;
      const course = b.angle + (d < 160 ? 1.7 : 0);
      Object.assign(b, this.bound(along(b, course, pace * dt)));
    }
    if (dist < (boss ? 64 : 41)) this.hurt();
    b.fire -= dt;
    if (b.fire > 0 || d > 370) return;
    b.fire = boss ? 0.68 : b.port ? 1.3 : rival ? 1.25 : 2.25 - this.danger * 0.19;
    const spread = boss ? 3 : b.port || b.kind === "hunter" ? 1 : 0;
    const aim =
      target === this.ship && this.random() < 0.45
        ? along(target, this.angle, Math.min(0.8, d / 240) * this.speed)
        : target;
    for (let j = -spread; j <= spread; j++) this.shoot(b, aim, b, rival ? 4 : 2, j * 0.24);
    if (boss && b.hp < b.max * 0.55)
      for (let i = 0; i < 14; i++) this.shoot(b, this.ship, b, 1, (i * tau) / 14 + this.v.seconds);
  }
  guns(dt: number) {
    const v = this.v;
    const targets = this.targets(330);
    if ((this.fire -= dt) <= 0 && targets.length) {
      this.play("fire");
      this.fire = v.perks.includes("haste") ? 0.24 : 0.36;
      const count = 1 + Number(v.perks.includes("volley")) + Number(this.tier === 3);
      this.shotsFired++;
      for (let i = 0; i < count; i++) {
        const target = targets[i] || targets[0];
        this.shoot(
          this.ship,
          target,
          null,
          2 + 0.5 * this.tier + Number(v.crew.length > 0),
          i === 0 ? 0 : i === 1 ? 0.06 : -0.06,
        );
      }
      if (v.perks.includes("spark") && this.shotsFired % 3 === 0)
        for (const t of targets.slice(0, 4)) {
          this.flash(this.ship, "#fff871", 4, undefined, t);
          this.damage(t, 4);
        }
    }
    if ((this.escort -= dt) <= 0) {
      this.escort = 0.64;
      if (targets.length)
        for (let i = 0; i < this.allies; i++) this.shoot(this.ally(i), targets[0], null, 2);
      for (const p of this.ports.filter((p) => p.owned)) {
        const t = this.boats.find(
          (t) => t.hp > 0 && !t.port && t.kind !== "merchant" && distance(p, t) < 295,
        );
        if (t) this.shoot(p, t, null, 3);
      }
    }
    this.shots = this.shots.filter((s) => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if ((s.time -= dt) <= 0) return false;
      if (s.owner && distance(s, this.ship) < 22) {
        this.hurt();
        return false;
      }
      if (s.owner && s.owner.kind !== "rival") return true;
      const target = this.boats.find(
        (t) =>
          t !== s.owner &&
          t.hp > 0 &&
          t.kind !== "merchant" &&
          (!s.owner || t.kind === "navy" || t.kind === "rival") &&
          distance(t, s) < (t.port ? 59 : t.kind === "admiral" ? 48 : 27),
      );
      if (!target) return true;
      this.damage(target, s.power, s.owner);
      if (!s.owner) {
        if (v.perks.includes("frost")) target.freeze = 0.45;
        if (v.perks.includes("quake")) {
          this.flash(target, "#b2e9ff", 74);
          for (const t of this.targets(445))
            if (distance(t, target) < 74) this.damage(t, t.freeze > 0 ? 2 : 1);
        }
      }
      return false;
    });
  }
  ally(i: number) {
    return along(this.ship, this.v.seconds * 0.72 + (i * tau) / this.allies, 84);
  }
  collect(dt: number) {
    const v = this.v;
    for (const p of this.ports) {
      const d = distance(this.ship, p);
      if (d < 68) this.ship = along(p, heading(p, this.ship), 68);
      if (d < 155 && this.waypoint === p) this.waypoint = undefined;
      if (d < 155 && !p.visited) {
        v.islands++;
        p.visited = true;
        this.gain(20, 20);
        this.say("Discovered " + p.name);
      }
    }
    this.drops = this.drops.filter((p) => {
      const d = distance(p, this.ship);
      if (d < 28) {
        this.play("coin");
        this.gold++;
        v.collected++;
        this.gain(7, 5);
        this.flash(p, "#ffe884", 24, "+1");
        if (v.collected % (this.course === "survival" ? 35 : 12) === 0) v.hurt(-1);
        return false;
      }
      if (d < (v.perks.includes("magnet") ? 215 : 90))
        Object.assign(p, along(p, heading(p, this.ship), 380 * dt));
      return true;
    });
    if (v.crew.length >= 2 && (this.repair -= dt) <= 0) {
      v.hurt(-1);
      this.repair = 14;
    }
  }
  advance(dt: number) {
    const v = this.v;
    if (v.hull <= 0) {
      v.finish(false, "Lost at sea");
      return;
    }
    if (this.course === "race") {
      const board = this.ranks;
      if (board[0].bounty > board[1].bounty && board[0].name === "You") this.lead += dt;
      else this.lead = 0;
      if (this.lead >= 15) v.finish(true, "The most wanted pirate alive");
    }
    if (this.course === "republic" && this.flags >= 3 && v.crew.length >= 2)
      v.finish(true, "Founded the Pirate Republic");
    if (this.course === "survival" && v.seconds >= 180) v.finish(true, "Survived the Buster Call");
    if (this.defeat && this.course !== "survival") v.finish(true, "Defeated " + this.defeat);
    if (v.phase === "result") return;
    const boss =
      this.course === "world" && v.forts === 3
        ? "Captain Reynard"
        : this.course === "fruit" && this.awakened
          ? "Abyss Warden"
          : this.course === "survival" && v.seconds >= 135
            ? "The Admiral"
            : "";
    if (!this.bossCalled && boss) {
      this.bossCalled = true;
      this.say(boss + " approaches!");
      const b = this.spawn(
        "admiral",
        along(this.ship, heading(this.ship, { x: this.width / 2, y: this.height / 2 }), 395),
        boss,
      );
      if (this.course === "fruit") b.hp = b.max = 255;
    }
    if ((this.nextWave -= dt) <= 0) {
      const extreme = this.course === "survival";
      this.nextWave = extreme
        ? Math.max(1.8, 4.8 - this.danger * 0.48)
        : Math.max(3, 6 - this.danger * 0.6);
      this.boats = this.boats.filter((b) => b.kind !== "navy" || distance(b, this.ship) < 950);
      for (let i = 0; i < 1 + (extreme ? Math.min(4, this.danger) : 0); i++) {
        if (this.boats.length >= 48) break;
        const a = this.random() * tau;
        let p = this.bound(along(this.ship, a, 425));
        if (distance(this.ship, p) < 270) p = this.bound(along(this.ship, a + Math.PI, 405));
        this.spawn(
          i === 0 && this.danger >= 2 ? "hunter" : "navy",
          p,
          i === 0 && this.danger >= 2 ? "Hunter" : "Patrol",
        );
      }
    }
    if (v.collected >= this.nextRefit) {
      this.nextRefit = this.nextRefit >= 105 ? Infinity : Math.ceil(this.nextRefit * 1.5) + 5;
      this.refits++;
      this.say("Refit ready · open Ship");
    }
  }
  step(dt: number, move: Point) {
    if (this.v.phase !== "combat") return;
    this.v.seconds += dt;
    this.noticeTime -= dt;
    this.cast -= dt;
    this.shield -= dt;
    this.dash -= dt;
    this.immunity -= dt;
    const mag = Math.hypot(move.x, move.y);
    if (mag) this.angle = Math.atan2(move.y, move.x);
    this.speed =
      this.dash > 2.74
        ? 610
        : Math.min(1, mag) *
          (this.v.perks.includes("magnet") ? 248 : 200) *
          (this.v.crew.length >= 3 ? 1.2 : 1);
    this.ship = this.bound(along(this.ship, this.angle, this.speed * dt));
    this.effects = this.effects.filter((f) => (f.time -= dt) > 0);
    this.pools = this.pools.filter((p) => {
      if ((p.tick -= dt) <= 0) {
        p.tick = 0.52;
        for (const t of this.targets(5000))
          if (distance(t, p) < 116) this.damage(t, this.awakened ? 10 : 6, null, true);
      }
      return (p.time -= dt) > 0;
    });
    // Telegraph the shot before impact so changing course or timing Haki can save the ship.
    if ((this.salvo -= dt) <= 0) {
      const boss = this.boss;
      const ambush = boss || this.danger > 1 || this.course === "survival";
      this.salvo = boss ? 2.6 : Math.max(3.1, 6.5 - this.danger * 0.6);
      this.marks.push({ ...pos(this.ship), delay: 1.2 });
      if (ambush) {
        const lead = along(this.ship, this.angle, Math.min(210, this.speed) * 0.95);
        this.marks.push({ ...lead, delay: 1.07 });
        if (boss) this.marks.push({ ...along(lead, this.angle + 1.57, 108), delay: 1.25 });
      }
    }
    this.marks = this.marks.filter((p) => {
      if ((p.delay -= dt) > 0) return true;
      this.flash(p, "#ff6644", 72);
      if (distance(this.ship, p) < 72) this.hurt();
      return false;
    });
    this.collect(dt);
    for (const b of this.boats) this.enemy(b, dt);
    this.guns(dt);
    this.boats = this.boats.filter((b) => b.hp > 0 || b.respawn > 0);
    this.advance(dt);
  }
}
