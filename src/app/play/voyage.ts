export const games = {
  ambition: {
    name: "Pirate’s Ambition",
    lines: ["Pirate’s", "Ambition"],
    genre: "Adventure + combat",
    time: "2–3 min",
    pitch:
      "Follow the Log Pose, recruit a crew and fight through three fleets to steal the Admiral’s crown.",
  },
  odyssey: {
    name: "Grand Line Odyssey",
    lines: ["Grand Line", "Odyssey"],
    genre: "Story roguelike",
    time: "7 islands",
    pitch:
      "Choose your islands, gamble on Devil Fruits and outwit a Sea King in a turn-based duel.",
  },
  buster: {
    name: "Buster Call",
    lines: ["Buster", "Call"],
    genre: "Survival",
    time: "90 sec",
    pitch:
      "Dodge a storm of cannon fire. Draft a new power every wave and sink the flagship before time runs out.",
  },
  king: {
    name: "King of the Seas",
    lines: ["King of", "the Seas"],
    genre: "Open sea",
    time: "Free roam",
    pitch:
      "Hunt three forts across an open sea. Salvage wrecks to turn your raft into a warship and challenge the Crown.",
  },
};
export type Mode = keyof typeof games;
export type Phase = "route" | "event" | "duel" | "combat" | "draft" | "result";
export const upgrades = {
  volley: ["Twin shot", "Fire an extra cannonball per volley."],
  haste: ["Powder keg", "Reload 30% faster."],
  quake: ["Quake fruit", "Blast nearby enemies. Double blast damage against frozen ships."],
  frost: ["Frost fruit", "Slow targets. Frozen targets take double quake damage."],
  spark: ["Storm fruit", "Every third volley arcs lightning between enemies."],
  magnet: ["Navigator", "Pull in distant loot and sail 25% faster."],
  hull: ["Shipwright", "Add two hull points and repair four."],
  haki: ["Conqueror’s Haki", "Your special recharges twice as fast."],
} as const;
export type Upgrade = keyof typeof upgrades;
export type Choice = { title: string; detail: string; take: () => void };
type Island = { name: string; hint: string; story: string; options: (v: Voyage) => Choice[] };
const islands: Island[] = [
  {
    name: "Spiral Grove",
    hint: "Devil Fruit",
    story: "A violet fruit is humming inside a locked chest. Your cook has already set the table.",
    options: (v) => [
      v.option("Take a bite", "Gain 2 power. Lose 2 hull to the sea curse.", 2, 0, 2),
      v.option("Auction it", "A collector offers ฿80M.", 0, 80),
    ],
  },
  {
    name: "Shipwreck Bay",
    hint: "Rescue mission",
    story:
      "A distress call crackles through the Den Den Mushi. A shipwright is clinging to a spar under enemy fire.",
    options: (v) => [
      v.option(
        "Save the shipwright",
        "Lose 1 hull. Gain a crewmate and 2 maximum hull.",
        1,
        25,
        0,
        "Pip",
        2,
      ),
      v.option("Salvage the wreck", "Repair 3 hull.", -3, 5),
    ],
  },
  {
    name: "Thunder Cape",
    hint: "Storm",
    story:
      "The Log Pose spins wildly. A bolt splits the sea, revealing a shortcut straight through the reef.",
    options: (v) => [
      v.option(
        "Ride the lightning",
        "50% chance to lose 3 hull. Gain 1 power and ฿90M.",
        0,
        90,
        1,
        "",
        0,
        3,
      ),
      v.option("Follow the gulls", "Repair 1 hull and gain ฿20M.", -1, 20),
    ],
  },
  {
    name: "Mask Market",
    hint: "Recruit",
    story:
      "A masked gunner bets she can shoot a coin out of the air. Your quartermaster is hiding the treasury.",
    options: (v) => [
      v.option("Hire the gunner", "Gain a crewmate and 1 power.", 0, 0, 1, "Kite"),
      v.option("Bet the mast", "Gain ฿130M. A miss costs 3 hull (50%).", 0, 130, 0, "", 0, 3),
    ],
  },
  {
    name: "Fort Pepper",
    hint: "Navy ambush",
    story:
      "A patrol has mistaken your ship for a floating restaurant. Their commander demands a feast.",
    options: (v) => [
      v.option("Serve cannonballs", "Lose 2 hull and earn ฿140M.", 2, 140),
      v.option(
        "Feed the patrol",
        "A grateful chef joins your crew and repairs 2 hull.",
        -2,
        10,
        0,
        "Miso",
      ),
    ],
  },
  {
    name: "Bell Atoll",
    hint: "Ancient ruin",
    story:
      "A red stone bears a rubbing of an impossible island. A warning reads ‘Only the reckless ring twice.’",
    options: (v) => [
      v.option(
        "Ring twice",
        "Lose 2 hull. Find a hidden passage and gain 1 power.",
        2,
        65,
        1,
        "",
        0,
        0,
        true,
      ),
      v.option("Read the stone", "Learn an ancient technique. Gain 1 power.", 0, 15, 1),
    ],
  },
  {
    name: "Sky Current",
    hint: "Treasure",
    story: "A column of water fires a merchant ship into the clouds. Gold rains from the sky.",
    options: (v) => [
      v.option("Spread the sails", "Catch ฿75M in coins.", 0, 75),
      v.option("Chase the ship", "Gain ฿155M. Falling costs 4 hull (50%).", 0, 155, 0, "", 0, 4),
    ],
  },
  {
    name: "Giant’s Table",
    hint: "Feast",
    story:
      "A mountain of roast meat stands between you and a hungry giant. He offers to settle it with a duel.",
    options: (v) => [
      v.option("Share a meal", "Repair 4 hull.", -4, 0),
      v.option("Arm wrestle", "Gain 2 power. Lose 1 hull.", 1, 10, 2),
    ],
  },
  {
    name: "Whale Port",
    hint: "Smugglers",
    story:
      "A stowaway cartographer has mapped the inside of a giant whale. She wants to go back for her hat.",
    options: (v) => [
      v.option("Go after the hat", "Gain a crewmate and ฿60M. Lose 1 hull.", 1, 60, 0, "Nori"),
      v.option("Study her charts", "Gain 1 power and repair 1 hull.", -1, 0, 1),
    ],
  },
  {
    name: "Mirror Strait",
    hint: "Davy Back duel",
    story:
      "A rival crew challenges you to a race around a whirlpool. The prize is a very seasick doctor.",
    options: (v) => [
      v.option(
        "Race for the doctor",
        "Gain a crewmate and repair 3 hull. A collision costs 2 hull (50%).",
        -3,
        20,
        0,
        "Doc",
        0,
        2,
      ),
      v.option("Snatch their flag", "Earn ฿80M for the insult.", 0, 80),
    ],
  },
];
export function randomStream(seed: string) {
  let n = 2166136261;
  for (const c of seed) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
export function sample<T>(items: T[], n: number, random: () => number) {
  const pool = items.slice(),
    out: T[] = [];
  while (pool.length && out.length < n)
    out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return out;
}
export class Voyage {
  mode: Mode;
  seed: string;
  daily: string;
  dark: boolean;
  random: () => number;
  phase: Phase = "route";
  hull = 8;
  maxHull = 8;
  bounty = 0;
  power = 1;
  crew: string[] = [];
  perks: Upgrade[] = [];
  islands = 0;
  kills = 0;
  forts = 0;
  loot = 0;
  collected = 0;
  wave = 1;
  seconds = 0;
  damage = 0;
  secret = false;
  won = false;
  ending = "";
  note = "";
  title = "";
  body = "";
  choices: Choice[] = [];
  remaining = islands.slice();
  foe = 0;
  foeMax = 0;
  turn = 0;
  constructor(mode: Mode, seed: string, daily: string, dark: boolean) {
    this.mode = mode;
    this.seed = seed;
    this.daily = daily;
    this.dark = dark;
    this.random = randomStream(seed);
    if (mode === "odyssey" || mode === "ambition") this.route();
    else this.phase = "combat";
  }
  get legs() {
    return this.mode === "odyssey" ? 7 : 3;
  }
  get hitPower() {
    return this.power + this.crew.length;
  }
  get epithet() {
    if (this.won && !this.damage) return "The Untouchable";
    if (this.won && this.secret) return "Bell Breaker";
    if (this.kills >= 25) return "Fleet Reaper";
    if (this.crew.length >= 3) return "The Beloved";
    if (this.won && this.hull === 1) return "The Immortal";
    if (this.won) return "Crown Thief";
    if (this.bounty < 60) return "The Unfortunate";
    return this.dark ? "Night Corsair" : "Wild Tide";
  }
  hurt(cost: number) {
    this.damage += Math.max(0, cost);
    this.hull = Math.max(0, Math.min(this.maxHull, this.hull - cost));
  }
  finish(win: boolean, reason: string) {
    this.won = win;
    this.phase = "result";
    this.ending = reason;
    if (win) this.bounty += this.hull * 10 + 200 + (this.secret ? 160 : 0);
  }
  route() {
    this.phase = "route";
    this.title = "Follow the Log Pose";
    this.body = "Choose an island. Each crewmate adds one power to your attacks.";
    this.choices = sample(this.remaining, 3, this.random).map((i) => ({
      title: i.name,
      detail: i.hint,
      take: () => {
        this.remaining.splice(this.remaining.indexOf(i), 1);
        this.phase = "event";
        this.title = i.name;
        this.body = i.story;
        this.note = "";
        this.choices = i.options(this);
      },
    }));
  }
  option(
    title: string,
    detail: string,
    cost: number,
    reward: number,
    power = 0,
    mate = "",
    capacity = 0,
    risk = 0,
    secret = false,
  ): Choice {
    return {
      title,
      detail,
      take: () => {
        const loss = risk && this.random() < 0.5 ? risk : 0;
        this.maxHull += capacity;
        this.hurt(cost + loss);
        this.power += power;
        this.bounty += reward;
        this.islands++;
        if (mate) this.crew.push(mate);
        if (secret || this.random() < 0.01) this.secret = true;
        this.note = [
          mate && mate + " joined!",
          risk && (loss ? "Bad luck! −" + loss + " hull." : "Lucky escape!"),
          reward && "＋฿" + reward + "M",
          this.secret && "Secret passage open",
        ]
          .filter(Boolean)
          .join(" · ");
        if (!this.hull) this.finish(false, "Lost at " + this.title);
        else if (this.mode === "ambition") this.phase = "combat";
        else if (this.islands < this.legs) this.route();
        else {
          this.foe = this.foeMax = this.secret ? 54 : 42;
          this.duel();
        }
      },
    };
  }
  duel() {
    this.phase = "duel";
    this.title = this.secret ? "The Sunken Emperor" : "The Sea King";
    const attack = 1 + Math.floor(this.random() * 4);
    this.body =
      "Observation Haki reveals a strike for " +
      attack +
      " hull. Defeat the beast before it dives in " +
      (7 - this.turn) +
      " turns.";
    const strike = (damage: number, loss: number) => {
      this.foe = Math.max(0, this.foe - damage);
      this.turn++;
      if (!this.foe) {
        this.kills++;
        this.finish(true, "Defeated " + this.title);
        return;
      }
      this.hurt(loss);
      this.note = "Dealt " + damage + " damage · Lost " + loss + " hull";
      if (!this.hull || this.turn === 7)
        this.finish(false, this.hull ? "The beast escaped" : "Swallowed whole");
      else this.duel();
    };
    const special = this.turn % 3 === 0;
    this.choices = [
      {
        title: "Broadside",
        detail: "Deal " + (this.hitPower + 6) + " first. Take the strike if it survives.",
        take: () => strike(this.hitPower + 6, attack),
      },
      {
        title: "Armament Haki",
        detail: "Deal " + this.hitPower + ". Block 2 damage.",
        take: () => strike(this.hitPower, Math.max(0, attack - 2)),
      },
      ...(special
        ? [
            {
              title: this.dark ? "Dark vortex" : "Rubber counter",
              detail: "Return " + attack * 4 + " damage. Block all.",
              take: () => strike(attack * 4, 0),
            },
          ]
        : []),
    ];
  }
  draft() {
    this.phase = "draft";
    this.title = "Refit your ship";
    this.body =
      this.mode === "king"
        ? "Your salvage bought a refit. Choose a permanent upgrade for this run."
        : "Pick one upgrade for the rest of this voyage.";
    const pool = (Object.keys(upgrades) as Upgrade[]).filter((k) => !this.perks.includes(k));
    this.choices = sample(
      [...pool, "hull" as const].filter((k, i, a) => a.indexOf(k) === i),
      3,
      this.random,
    ).map((k) => ({
      title: upgrades[k][0],
      detail: upgrades[k][1],
      take: () => {
        this.perks.push(k);
        if (k === "hull") {
          this.maxHull += 2;
          this.hurt(-4);
        }
        this.note = upgrades[k][0] + " equipped";
        if (this.mode === "ambition") this.route();
        else this.phase = "combat";
      },
    }));
  }
}
