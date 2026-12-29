import type { Biome, Hazard, Platform, Point, Zone } from "./world";

/*
 * The three escapes: the Sphinx, the venom and the Abyss.
 *
 * Each is a line that doubles back on itself, so the room is always full of where you have been and
 * where you are going. A beat lasts about a second and asks for one thing. Beats are taught apart,
 * then paired, then run together. A fall costs a heart and puts you on the last hidden checkpoint,
 * a few beats back. Only a Den Den Mushi is a place to rest.
 */
type Kit = {
  addZone(z: Zone): Zone;
  carve(x: number, y: number, w: number, h: number, biome: Biome): void;
  fill(x: number, y: number, w: number, h: number, biome: Biome): void;
  plat(x: number, y: number, w: number, kind?: Platform["kind"], extra?: Partial<Platform>): void;
  stop(x: number, y: number, w: number, extra?: Partial<Platform>): void;
  check(x: number, y: number, w: number): void;
  pit(x: number, y: number, w: number, type: "spikes" | "lava" | "ice-pit" | "abyss", h?: number): void;
  thorns(x: number, y: number, w: number, h: number, dir: "down" | "left" | "right"): void;
  haz(x: number, y: number, type: "icicle" | "ring" | "orb" | "updraft" | "soar" | "boulder", h?: number, extra?: number | Partial<Hazard>): void;
  saw(x: number, y: number, x2: number, y2: number, period?: number, r?: number, phaseOffset?: number): void;
  retract(x: number, y: number, w: number, period?: number, phaseOffset?: number): void;
  watchSnail(x: number, y: number, x2?: number, y2?: number, period?: number, phaseOffset?: number): void;
  spring(x: number, y: number, vy?: number, vx?: number, need?: string): void;
  sign(x: number, y: number, text: string, optional?: boolean): void;
};

// ------------------------------------------------------------------ the Sphinx
/** Three floors, and the tops of the two towers that join them. */
const TOP = 5000, MID = 5400, LOW = 5760, WEST = 4000, EAST = 4320;
/** Where the beast's paws go. It takes every turn you take. */
export const chaseTrail: Point[] = [
  { x: 5620, y: TOP }, { x: 800, y: TOP }, { x: 720, y: WEST }, { x: 360, y: WEST }, { x: 360, y: MID }, { x: 5860, y: MID }, { x: 5940, y: EAST }, { x: 6280, y: EAST }, { x: 6280, y: LOW }, { x: 1180, y: LOW },
];
const legs = chaseTrail.slice(1).map((b, i) => {
  const a = chaseTrail[i];
  return { a, b, long: Math.hypot(b.x - a.x, b.y - a.y), from: 0 };
});
legs.reduce((sum, leg) => ((leg.from = sum), sum + leg.long), 0);
const TRAIL = legs[legs.length - 1].from + legs[legs.length - 1].long;
export const CHASE_WAKES = 420;
export const CHASE_ENDS = TRAIL - 170;
export const CHASE_PACE = 316;
export const VENOM_PACE = 58;

export function trailAt(s: number) {
  const leg = legs.find((l) => s <= l.from + l.long) ?? legs[legs.length - 1];
  const u = Math.min(1, Math.max(0, (s - leg.from) / leg.long));
  return { x: leg.a.x + (leg.b.x - leg.a.x) * u, y: leg.a.y + (leg.b.y - leg.a.y) * u, falls: leg.a.x === leg.b.x, leaps: leg.b.y < leg.a.y, dir: Math.sign(leg.b.x - leg.a.x) || (leg.a.y === WEST ? -1 : 1) };
}

/** How far along the trail somebody is. Measured from the chest, so a jump never reads as the floor above. */
export function trailOf(x: number, y: number) {
  let best = Infinity, at = 0;
  for (const { a, b, long, from } of legs) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const u = Math.min(1, Math.max(0, ((x - a.x) * dx + (y + 78 - a.y) * dy) / (long * long)));
    const off = Math.hypot(x - a.x - dx * u, y + 78 - a.y - dy * u);
    if (off < best) (best = off), (at = from + u * long);
  }
  return at;
}

export function buildChase({ addZone, carve, fill, plat, check, pit, thorns, haz, saw, retract, watchSnail, spring, sign }: Kit) {
  const b: Biome = "beast";
  addZone({ id: "bridge", name: "The Crumbling Bridge", floor: 2, scene: 2, biome: b, x: 160, y: 4520, w: 6320, h: 1240, goal: "Run and don’t stop", flow: "west", escape: true, cut: true,
    annexes: [{ x: 160, y: 3760, w: 820, h: 780 }, { x: 5720, y: 4080, w: 760, h: 460 }] });
  carve(5320, 4640, 360, TOP - 4640, b);
  // The way out of the roost is a wall too high to jump. The first kick is learned here, with nothing behind you
  fill(5320, 4640, 120, 80, b);
  fill(5360, 4320, 80, 320, b);
  carve(600, 4720, 5080, TOP - 4720, b);
  carve(1880, 4560, 2520, 160, b);
  // The west tower: up one side, down the other
  carve(600, WEST - 200, 320, TOP - WEST + 200, b);
  carve(200, WEST - 200, 400, 200, b);
  carve(200, WEST - 200, 320, MID - WEST + 200, b);
  carve(200, 5080, 5840, MID - 5080, b);
  // The east tower
  carve(5760, EAST - 200, 280, MID - EAST + 200, b);
  carve(6040, EAST - 200, 80, 200, b);
  carve(6120, EAST - 200, 320, LOW - EAST + 200, b);
  carve(1000, 5480, 5440, LOW - 5480, b);
  carve(1000, LOW, 360, 1200, "starvation");
  const trench = (x: number, y: number, w: number) => {
    carve(x, y, w, 40, b);
    pit(x, y + 10, w, "spikes", 30);
  };
  const tuft = (x: number, y: number, w = 72) => pit(x, y - 24, w, "spikes", 24);
  const teeth = (x: number, y: number, w: number) => thorns(x, y, w, 26, "down");

  // --- WEST along the top. One thing at a time ---
  check(5160, TOP, 500);
  tuft(4900, TOP);
  tuft(4620, TOP, 90);
  // The old viaduct gives way under you
  trench(3640, TOP, 720);
  plat(4130, TOP - 20, 150, "crumble");
  watchSnail(3960, TOP - 74);
  plat(3710, TOP - 20, 150, "crumble");
  check(3300, TOP, 330);
  // Run straight onto the pad. Held, let go or sprinting, it carries you clear of the bed and the blade
  spring(3240, TOP, -1350, -480);
  trench(2970, TOP, 210);
  saw(3000, TOP - 12, 3122, TOP - 12, 1.9, 26);
  // Three bounces over thorns
  trench(1960, TOP, 720);
  watchSnail(2520, TOP - 76);
  watchSnail(2300, TOP - 76, 2300, TOP - 130, 2.6);
  watchSnail(2090, TOP - 76);
  check(1660, TOP, 280);
  tuft(1480, TOP);
  haz(1330, 4720, "boulder", 280);
  saw(1010, TOP - 12, 1220, TOP - 12, 1.9, 26);
  // Up the falling stair. Every step you leave drops behind you
  check(640, TOP, 240);
  plat(600, 4860, 120, "crumble");
  plat(800, 4730, 120, "crumble");
  plat(600, 4600, 120, "crumble");
  plat(800, 4470, 120, "crumble");
  plat(600, 4340, 120, "crumble");
  thorns(894, 4240, 26, 160, "left");
  plat(740, 4200, 110, "crumble");
  saw(810, 4080, 890, 4080, 2.4, 22);
  // Over the top, and a long way down between the thorns
  thorns(200, 4300, 26, 280, "right");
  thorns(494, 4700, 26, 280, "left");
  thorns(200, 4980, 26, 200, "right");

  // --- EAST through the middle. It lands behind you. Two things at a time ---
  check(230, MID, 400);
  tuft(780, MID);
  saw(980, MID - 12, 1220, MID - 12, 1.8, 26);
  teeth(940, 5080, 420);
  trench(1440, MID, 760);
  plat(1540, MID - 20, 120, "crumble");
  plat(1770, MID - 90, 120, "crumble");
  plat(2000, MID - 20, 120, "crumble");
  check(2210, MID, 160);
  // Three thorn beds in a wave
  retract(2420, MID - 26, 90, 2.1, 0);
  retract(2600, MID - 26, 90, 2.1, 0.7);
  retract(2780, MID - 26, 90, 2.1, 1.4);
  check(2960, MID, 180);
  // The wind under the prison. Run straight in: the first gust lifts you off the edge and throws you to the second
  trench(3300, MID, 400);
  haz(3360, MID, "updraft", 210, 180);
  haz(3550, MID, "updraft", 210, 190);
  trench(4000, MID, 600);
  watchSnail(4112, MID - 72);
  saw(4270, 5150, 4270, MID - 20, 1.9, 26);
  watchSnail(4428, MID - 72);
  check(4610, MID, 220);
  tuft(4960, MID);
  haz(5110, 5080, "boulder", 320);
  tuft(5240, MID, 90);
  haz(5420, 5080, "boulder", 320);
  // The east tower. Kick from wall to wall with the beast under your heels
  check(5620, MID, 180);
  saw(5786, 4930, 5880, 4930, 2.6, 22);
  thorns(5760, 4700, 26, 130, "right");
  saw(6014, 4540, 5920, 4540, 2.6, 22, 0.5);
  thorns(6120, 4640, 26, 300, "right");
  thorns(6414, 5060, 26, 300, "left");

  // --- WEST again, along the bottom. Everything at once ---
  check(6130, LOW, 300);
  trench(5240, LOW, 760);
  plat(5790, LOW - 20, 150, "crumble");
  plat(5540, LOW - 20, 150, "crumble");
  plat(5300, LOW - 20, 140, "crumble");
  saw(4960, 5520, 4960, LOW - 20, 1.7, 28);
  tuft(4760, LOW);
  saw(4560, 5520, 4560, LOW - 20, 1.7, 28, 0.5);
  check(4320, LOW, 150);
  // Two gaps too wide for a jump alone
  trench(3960, LOW, 340);
  trench(3440, LOW, 340);
  teeth(3440, 5480, 860);
  check(3220, LOW, 190);
  // The floor itself is going. Sprint, and jump the one plank that already fell
  trench(2700, LOW, 480);
  for (const x of [3080, 2980, 2800, 2700]) plat(x === 2700 ? 2680 : x, LOW, x === 2700 || x === 3080 ? 120 : 100, "crumble");
  trench(1960, LOW, 640);
  plat(2360, LOW - 30, 130, "ledge", { motionX: { base: 2360, range: 70, period: 2.4 } });
  saw(2240, 5530, 2240, LOW - 10, 1.8, 26);
  plat(2040, LOW - 20, 130, "crumble");
  check(1780, LOW, 170);
  tuft(1640, LOW);
  haz(1540, 5480, "boulder", 280);
  sign(1440, LOW - 68, "↓ Level 3");
}

// ------------------------------------------------------------------- the venom
export function buildShaft({ addZone, carve, fill, plat, stop, check, pit, thorns, haz, saw, retract, watchSnail, spring, sign }: Kit) {
  const b: Biome = "alert", at = { biome: b }, truss = { style: "truss" as const, biome: b };
  addZone({ id: "shaft", name: "Lockdown Switchback", floor: 8, scene: 7, biome: b, x: 7200, y: 9280, w: 2400, h: 7160, goal: "Climb. The venom never stops", flow: "up", escape: true });
  const teeth = (x: number, y: number, w: number) => thorns(x, y, w, 26, "down");
  const bed = (x: number, y: number, w: number) => {
    carve(x, y, w, 40, b);
    pit(x, y + 10, w, "spikes", 30);
  };
  const tuft = (x: number, y: number, w = 72) => pit(x, y - 24, w, "spikes", 24);

  // 1 · east, over open venom
  stop(7240, 16260, 260, at);
  haz(7740, 16120, "ring", 44);
  saw(7890, 16080, 8130, 16080, 2.2, 26);
  watchSnail(8000, 15968);
  haz(8250, 15930, "ring", 44);
  watchSnail(8480, 15930);
  haz(8692, 15890, "orb", 44);
  saw(8825, 16040, 8825, 15760, 2, 26);
  watchSnail(8958, 15880);
  haz(9150, 15830, "ring", 44);
  stop(9300, 15740, 300, at);
  fill(7200, 15520, 2000, 80, b);
  teeth(7600, 15600, 560);

  // 2 · west along the first shelf, then up its open end
  check(8980, 15520, 180);
  tuft(8860, 15520);
  haz(8720, 15160, "boulder", 360);
  bed(8360, 15520, 280);
  watchSnail(8500, 15436);
  saw(8020, 15508, 8260, 15508, 1.9, 26);
  retract(7840, 15494, 90, 2.1);
  retract(7660, 15494, 90, 2.1, 1);
  check(7300, 15520, 260);
  thorns(7200, 15140, 26, 190, "right");
  plat(7430, 15330, 130, "crumble", at);
  watchSnail(7330, 15190);
  watchSnail(7470, 15060);
  saw(7586, 15010, 7586, 14860, 2.3, 20); // hugs the far lip, well away from the bounces
  watchSnail(7350, 14920);
  fill(7600, 14760, 2000, 400, b);
  teeth(7760, 15160, 560);

  // 3 · east over the roots and through the crawl, and out on a beam wound up with the venom at your feet
  check(7620, 14760, 170);
  bed(7960, 14760, 280);
  plat(8060, 14730, 110, "ledge", { ...truss, motionX: { base: 8045, range: 60, period: 2.4 } });
  check(8380, 14760, 160);
  fill(7200, 14080, 2040, 320, b);
  fill(7760, 14000, 1480, 80, b);
  // Two low arches separated by a full-height pocket. The stone catches
  // a held jump safely. A tap can clear the short roots under either arch.
  fill(8600, 14400, 160, 200, b);
  fill(8880, 14400, 200, 200, b);
  retract(8710, 14734, 50, 2, 0);
  retract(8890, 14734, 50, 2, 1);
  saw(9080, 14748, 9250, 14748, 1.7, 24);
  haz(9420, 14760, "soar", 760, { w: 140, top: 14000 });
  pit(7200, 14056, 560, "spikes", 24);
  teeth(7760, 14400, 700);

  // 4 · west along the roof of that, then the snail ladder
  check(9020, 14000, 200);
  bed(8640, 14000, 300);
  watchSnail(8790, 13916);
  saw(8530, 13700, 8530, 13980, 1.8, 26);
  retract(8330, 13974, 100, 2.1);
  tuft(8180, 14000);
  check(7990, 14000, 150);
  saw(7874, 13988, 7950, 13988, 1.5, 22);
  watchSnail(7608, 13910);
  watchSnail(7362, 13810);
  watchSnail(7608, 13700);
  watchSnail(7362, 13590);
  saw(7485, 13860, 7485, 13600, 2.6, 18);
  plat(7440, 13450, 130, "crumble", at);
  fill(7680, 13240, 1920, 400, b);
  thorns(7654, 13360, 26, 240, "left");

  // 5 · east, then a kicked chimney past two blades
  check(7700, 13240, 170);
  saw(7960, 13060, 7960, 13220, 1.8, 26);
  bed(8080, 13240, 240);
  watchSnail(8200, 13156);
  check(8340, 13240, 150);
  haz(8740, 12880, "boulder", 360);
  bed(8840, 13240, 280);
  watchSnail(8980, 13156);
  fill(7600, 12480, 1720, 400, b);
  fill(7200, 12560, 400, 320, b);
  fill(9240, 12880, 80, 140, b);
  teeth(7760, 12880, 300);
  check(9330, 13240, 260);
  saw(9576, 12960, 9496, 12960, 2.5, 24);
  saw(9364, 12700, 9444, 12700, 2.5, 24, 0.5);

  // 6 · west through the long crawl, onto the spring
  check(9110, 12480, 190);
  tuft(8960, 12480);
  saw(8640, 12468, 8860, 12468, 1.8, 26);
  fill(7600, 11720, 2000, 400, b);
  // One short hop under the lip, then room for two full jumps on the
  // way to the spring. The staggered roots still punish running blind.
  fill(8400, 12120, 160, 200, b);
  fill(7800, 12120, 600, 80, b);
  teeth(7800, 12200, 560);
  retract(8400, 12454, 50, 2, 0);
  retract(8180, 12454, 90, 2, 0.7);
  retract(7940, 12454, 90, 2, 1.4);
  stop(7200, 12440, 280, at);
  spring(7320, 12440, -2140, 160);
  saw(7230, 12100, 7520, 12100, 2.4, 26);
  thorns(7574, 11820, 26, 200, "left");

  // 7 · east over a bed of thorns, lock to lock
  check(7620, 11720, 260);
  pit(7920, 11696, 1680, "spikes", 24);
  haz(8130, 11580, "ring", 44);
  saw(8440, 11690, 8440, 11430, 2.2, 26);
  watchSnail(8312, 11570);
  watchSnail(8566, 11520);
  haz(8754, 11480, "orb", 44);
  saw(8880, 11680, 8880, 11380, 2, 26);
  watchSnail(9008, 11450);
  haz(9190, 11370, "ring", 44);
  teeth(7800, 11120, 560);
  stop(9320, 11220, 280, at);
  fill(7680, 10960, 1480, 160, b);
  fill(7200, 10960, 480, 480, b);

  // 8 · one breath: everything the shaft has taught
  pit(7200, 10936, 1560, "spikes", 24);
  check(8840, 10960, 290);
  haz(8620, 10810, "ring", 44);
  watchSnail(8436, 10810);
  saw(8310, 10920, 8310, 10620, 2, 26);
  watchSnail(8184, 10750);
  haz(7980, 10680, "orb", 44);
  watchSnail(7788, 10600);
  saw(7664, 10660, 7664, 10340, 2.2, 20);
  watchSnail(7540, 10490);
  stop(7200, 10240, 300, at);
  fill(7600, 9280, 2000, 640, b);
  teeth(7720, 9920, 1700);
  carve(7200, 8680, 280, 600, b);
  haz(7410, 10240, "soar", 1000, { w: 150, top: 9240 });
}

// ------------------------------------------------------------------- the Abyss
export const ABYSS_FLOOR = 15800;
/** Halfway up the Throat, where he gets his second wind. */
export const HALFWAY = 10460;
export function buildThroat({ addZone, carve, fill, plat, stop, check, pit, thorns, haz, saw, retract, watchSnail, sign }: Kit) {
  const b: Biome = "eternal", at = { biome: b };
  addZone({
    id: "throat", name: "The Throat", floor: 10, scene: 7, biome: b, x: 9400, y: 2440, w: 920, h: 9240 - 2440, goal: "Climb. Don’t look down", flow: "up", escape: true,
    annexes: [{ x: 9160, y: 2280, w: 560, h: 200 }, { x: 9160, y: 2440, w: 240, h: 6800 }, { x: 8960, y: 7760, w: 200, h: 1480 }, { x: 9680, y: 9240, w: 640, h: ABYSS_FLOOR - 9240 }],
  });
  const teeth = (x: number, y: number, w: number) => thorns(x, y, w, 26, "down");
  const tuft = (x: number, y: number, w = 72) => pit(x, y - 24, w, "spikes", 24);
  carve(9560, 2200, 120, 240, b);
  carve(9160, 2280, 520, 160, b);
  // The drop: a dogleg round the lower floors, and on down beside the well
  carve(9160, 2440, 160, 7960 - 2440, b);
  carve(8960, 7760, 200, 200, b);
  carve(8960, 7960, 120, 1160, b);
  carve(9680, 9240, 120, ABYSS_FLOOR - 9240, b);
  carve(9680, ABYSS_FLOOR - 240, 640, 240, b);
  // The well, and three floors above it that fold back on each other
  carve(9880, 9080, 440, ABYSS_FLOOR - 9080, b);
  fill(9320, 9080, 560, 40, b);
  fill(9320, 9120, 560, 120, b);
  carve(8960, 9120, 840, 120, b);
  carve(9160, 8760, 1160, 320, b);
  carve(9160, 8720, 320, 40, b);
  carve(9160, 8400, 1160, 320, b);
  carve(10000, 8360, 320, 40, b);
  carve(9160, 8000, 1160, 360, b);
  fill(9480, 8720, 840, 40, b);
  fill(9400, 8360, 600, 40, b);
  fill(9600, 7960, 720, 40, b);
  carve(9400, 7960, 200, 40, b);
  fill(9320, 2440, 440, 80, b); // the mouth never opens onto the climb
  carve(9760, 2320, 560, 120, b);
  carve(9760, 2280, 200, 40, b);
  carve(9960, 2200, 200, 280, b);
  sign(9850, ABYSS_FLOOR - 68, "↑ Climb");

  // The plunge turns twice. Give each leg a safe wall to slide down,
  // then leave the final stretch open for a dive at terminal speed.
  thorns(9294, 4240, 26, 320, "left");
  thorns(9294, 6120, 26, 320, "left");
  thorns(9680, 11200, 26, 320, "right");
  thorns(9680, 13200, 26, 320, "right");
  check(9560, 9240, 110);
  check(9170, 7960, 140);

  // A · The well, from the very bottom, all on foot. Each stage is one move, and the last asks for all of them.
  // Thorns cover every wall that is not meant to be climbed.
  const west = (top: number, foot: number) => thorns(9880, top, 26, foot - top, "right");
  const east = (top: number, foot: number) => thorns(10294, top, 26, foot - top, "left");
  // A1 · Two jumps to the first shelf, through its thorns, and a kick up the far wall to the next
  check(9900, ABYSS_FLOOR, 400);
  east(15480, 15690);
  plat(10030, 15620, 130, "ledge", at);
  fill(10000, 15400, 320, 80, b);
  check(10000, 15400, 120);
  retract(10140, 15374, 90, 2.1);
  west(14960, 15340);
  saw(10280, 15310, 10180, 15310, 2.6, 20);
  east(14780, 15210);
  plat(10010, 15140, 120, "crumble", at);
  fill(9880, 14880, 240, 80, b);
  // A2 · Kick from wall to wall between two blades. In every chimney a blade guards one wall and turns
  // back at the middle, so the far side always has room for a body and a half to spare
  check(10000, 14880, 120);
  retract(9900, 14854, 80, 2.1);
  fill(10120, 14280, 200, 480, b);
  saw(9905, 14620, 9985, 14620, 2.6, 22);
  saw(10095, 14430, 10015, 14430, 2.6, 22, 0.5);
  // A3 · Snail to snail, left and right
  check(10140, 14280, 170);
  west(13180, 14240);
  east(13730, 14190);
  east(13180, 13520);
  watchSnail(10020, 14190);
  watchSnail(10180, 14090);
  watchSnail(10020, 13980);
  watchSnail(10150, 13870);
  watchSnail(10020, 13760);
  // A short, thin shelf: it leaves the air above the last snail open
  fill(10200, 13640, 120, 40, b);
  check(10205, 13640, 110);
  // A4 · The line, lock to lock across the well
  haz(9990, 13530, "ring", 44);
  haz(10210, 13430, "ring", 44);
  haz(9990, 13330, "ring", 44);
  haz(10210, 13230, "ring", 44);
  haz(10100, 13160, "boulder", 480);
  fill(9880, 13080, 280, 80, b);
  check(10040, 13080, 120);
  saw(9910, 13068, 10000, 13068, 1.8, 22);
  // A5 · Up a bare wall, across on the line, and up the other
  saw(9920, 12940, 10050, 12940, 2.6, 22);
  west(12480, 12790);
  west(11360, 12300);
  fill(10120, 12840, 200, 80, b);
  pit(10120, 12816, 200, "spikes", 24);
  haz(10200, 12740, "ring", 44);
  saw(10280, 12570, 10150, 12570, 2.6, 22);
  // Over the lip, and back west under a low roof
  fill(9880, 12400, 320, 80, b);
  fill(10040, 12160, 280, 80, b);
  check(10080, 12400, 120);
  retract(10010, 12374, 50, 2.1);
  // A6 · Snails too far apart for a bounce alone
  check(10060, 12160, 220);
  east(11640, 12080);
  watchSnail(9990, 12050);
  watchSnail(10210, 11880, 10210, 11840, 2.4);
  saw(10100, 12000, 10100, 11780, 2.4, 18);
  // The shelf stops short of the crumbling step, so nothing hangs over the way up
  plat(9925, 11740, 110, "crumble", at);
  fill(10080, 11560, 240, 80, b);
  // A7 · Two shelves: through the thorns, and up the open end
  check(10080, 11560, 110);
  retract(10206, 11534, 76, 2.1);
  saw(10280, 11440, 10190, 11440, 2.4, 20);
  fill(9880, 11280, 280, 80, b);
  // A8 · One breath: line, bounce, two jumps, kick, line
  check(9890, 11280, 180);
  west(10560, 11200);
  east(10900, 11060);
  haz(10220, 11190, "ring", 44);
  watchSnail(10022, 11080);
  saw(10130, 11110, 10130, 10950, 2.2, 18);
  plat(10150, 10920, 120, "crumble", at);
  east(10480, 10700);
  haz(9990, 10690, "ring", 44);

  // B · Halfway. The well pinches
  // Each step stands clear of the one below. A ledge over a bounce is a bumped head
  watchSnail(10062, 10580);
  stop(9880, 10460, 130, at);
  saw(10190, 10560, 10290, 10560, 2.2, 24);
  plat(10125, 10340, 110, "crumble", at);
  plat(9990, 10220, 110, "crumble", at);
  fill(9880, 9720, 240, 320, b);
  teeth(9890, 10040, 100);
  saw(10145, 9960, 10195, 9960, 2.6, 22);
  saw(10295, 9800, 10245, 9800, 2.6, 22, 0.5);
  check(9900, 9720, 200);
  plat(9880, 9590, 110, "crumble", at);
  watchSnail(10102, 9560);
  watchSnail(10060, 9450);
  saw(10224, 9450, 10290, 9450, 2.4, 20);
  stop(10180, 9320, 140, at);
  plat(9880, 9200, 110, "crumble", at);

  // C · Three wide floors. West over the blades
  check(9690, 9080, 180);
  tuft(9600, 9080);
  saw(9390, 9068, 9560, 9068, 1.9, 24);
  teeth(9500, 8760, 360);
  plat(9160, 8950, 120, "crumble", at);
  watchSnail(9390, 8860);
  thorns(9160, 8480, 26, 180, "right");
  // East, where the floor is thorns
  check(9490, 8720, 140);
  pit(9650, 8696, 390, "spikes", 24);
  watchSnail(9724, 8617);
  saw(9845, 8700, 9845, 8470, 2, 18);
  watchSnail(9966, 8617);
  check(10050, 8720, 180);
  plat(10210, 8580, 110, "crumble", at);
  watchSnail(10080, 8490);
  // West again, and up through the broken floor
  check(9840, 8360, 150);
  pit(9290, 8336, 390, "spikes", 24);
  haz(9570, 8230, "ring", 44);
  saw(9460, 8340, 9460, 8210, 2, 18);
  watchSnail(9344, 8240);
  plat(9160, 8180, 130, "crumble", at);
  watchSnail(9500, 8110); // right under the broken floor, with the hole open above it
  teeth(9640, 8000, 400);

  // 1 · The pit, then a kicked chimney
  check(9600, 7960, 120);
  tuft(9740, 7960);
  tuft(9900, 7960);
  fill(9400, 7160, 680, 440, b);
  fill(10000, 7600, 80, 140, b);
  teeth(9480, 7600, 480);
  check(10100, 7960, 210);
  thorns(10080, 7520, 26, 100, "right");
  saw(10105, 7640, 10185, 7640, 2.5, 22);
  saw(10295, 7430, 10215, 7430, 2.5, 22, 0.5);
  saw(10105, 7250, 10185, 7250, 2.5, 22);
  // 2 · Roots
  check(9870, 7160, 200);
  retract(9760, 7134, 90, 2.1);
  saw(9560, 7148, 9720, 7148, 1.8, 24);
  plat(9400, 6990, 120, "crumble", at);
  watchSnail(9620, 6920);
  haz(9860, 6810, "ring", 44);
  saw(9960, 6900, 9960, 6660, 2.2, 24);
  watchSnail(10086, 6790);
  stop(10150, 6620, 170, at);
  plat(9910, 6550, 110, "crumble", at);
  plat(9730, 6500, 110, "crumble", at);
  watchSnail(9640, 6430);
  watchSnail(9490, 6330);
  fill(9720, 6240, 600, 80, b);
  // The crumbling steps already demand speed. Keep their ceiling bare
  // so an early jump can glance off the stone and keep moving west.
  // 3 · Back over it, out on a beam
  check(9730, 6240, 130);
  retract(9910, 6214, 90, 2.1);
  saw(10040, 6228, 10220, 6228, 1.8, 24);
  thorns(10294, 5880, 26, 116, "left");
  plat(10070, 6050, 110, "crumble", at);
  watchSnail(10220, 5940);
  fill(9400, 5800, 600, 120, b);
  teeth(9480, 5920, 420);
  check(9870, 5800, 130);
  haz(9520, 5800, "soar", 640, { w: 140, top: 5160 });
  fill(9680, 5160, 640, 160, b);
  teeth(9720, 5320, 560);
  // The empty side of each room bites as well, so a missed line is never a rest
  saw(10170, 5740, 10170, 5450, 2.3, 26);
  haz(9800, 5320, "boulder", 480);
  thorns(10294, 5360, 26, 160, "left");
  thorns(9400, 3560, 26, 240, "right");
  saw(9620, 3800, 9900, 3800, 2.6, 26);
  thorns(10294, 3180, 26, 280, "left");
  watchSnail(10200, 3390);

  // 4 · Ribs
  check(9700, 5160, 400);
  plat(10120, 4940, 200, "ledge", at);
  haz(9820, 4800, "ring", 44);
  saw(9810, 4950, 9640, 4950, 2.2, 24);
  watchSnail(9690, 4836);
  stop(9400, 4640, 170, at);
  fill(9740, 4600, 580, 60, b);
  pit(9740, 4576, 580, "spikes", 24);
  watchSnail(9762, 4488);
  watchSnail(9978, 4410);
  watchSnail(9762, 4320);
  watchSnail(9978, 4230);
  saw(9870, 4520, 9870, 4220, 2.2, 18);
  thorns(10294, 4240, 26, 330, "left");
  fill(9400, 4000, 160, 400, b);
  fill(9400, 3920, 680, 80, b);
  pit(9400, 3896, 600, "spikes", 24);
  thorns(9560, 4040, 26, 320, "right");
  stop(10120, 4160, 200, at);

  // 5 · Teeth: kick up the chimney past two blades that never share a side
  fill(10000, 3520, 80, 440, b);
  saw(10295, 3880, 10215, 3880, 2.6, 22);
  saw(10105, 3680, 10185, 3680, 2.6, 22, 0.5);
  stop(9880, 3520, 200, at);
  haz(9640, 3390, "ring", 44);
  saw(9560, 3540, 9560, 3260, 2.4, 18);
  watchSnail(9452, 3400);
  watchSnail(9674, 3310);
  stop(9400, 3080, 130, at);
  fill(9720, 3080, 600, 60, b);
  pit(9720, 3056, 600, "spikes", 24);

  // 6 · The gullet
  plat(9640, 2860, 120, "crumble", at);
  haz(9936, 2690, "ring", 44);
  saw(9900, 2800, 10120, 2800, 2.2, 26);
  watchSnail(10190, 2700);
  watchSnail(10010, 2595);
  fill(9760, 2440, 200, 80, b);
  teeth(9780, 2520, 170);
  check(9790, 2440, 160);
}

export function buildAscent({ addZone, carve, fill, plat, stop, check, pit, thorns, haz, saw, watchSnail, sign }: Kit) {
  const b: Biome = "alert", at = { biome: b }, truss = { style: "truss" as const, biome: b };
  const teeth = (x: number, y: number, w: number) => thorns(x, y, w, 26, "down");
  addZone({ id: "bulkhead", name: "The Abyssal Ascent", floor: 10, scene: 7, biome: b, x: 7280, y: 600, w: 2880, h: 1120, goal: "Bounce, swing and get out", flow: "up", escape: true });
  carve(7560, 560, 240, 160, "gates");
  // Three storeys, each open only at its far end: west over the lake, east over the thorns, west again.
  // Every one is tall enough for a whole bounce with a body's height to spare over the thorns
  fill(7840, 1360, 2320, 40, b);
  fill(7280, 960, 2440, 40, b);
  // The lake lies in a basin between two banks
  fill(7280, 1680, 560, 40, b);
  fill(9600, 1680, 120, 80, b);
  carve(7840, 1720, 1760, 40, b);
  fill(7840, 1760, 1840, 40, b);
  pit(7840, 1716, 1760, "lava", 44);

  // 1 · West over the burning lake
  haz(9440, 1580, "ring", 44);
  saw(9325, 1590, 9325, 1712, 1.9, 24);
  watchSnail(9195, 1616);
  watchSnail(8960, 1616);
  haz(8630, 1580, "ring", 44);
  saw(8515, 1712, 8515, 1560, 2, 24);
  watchSnail(8395, 1616);
  stop(8040, 1570, 220, at);
  haz(7960, 1400, "boulder", 280);
  plat(7660, 1550, 155, "ledge", { ...truss, motionX: { base: 7740, range: 95, period: 3 } });
  haz(7540, 1480, "orb", 44);
  stop(7280, 1520, 220, truss);
  haz(7410, 1520, "updraft", 330, 140);
  plat(7615, 1415, 125, "ledge", truss); // well to the side of the orb, and high over the ferry
  thorns(7280, 1060, 26, 200, "right");

  // 2 · East between two floors, out to the far wall
  check(7850, 1360, 150);
  teeth(7860, 1000, 240);
  pit(8020, 1336, 1480, "spikes", 24);
  haz(8170, 1230, "ring", 44);
  // The blades stop well short of the roof, so there is always a way over
  saw(8290, 1330, 8290, 1160, 2, 24);
  watchSnail(8420, 1236);
  watchSnail(8610, 1236);
  stop(8740, 1280, 180, at);
  haz(9070, 1210, "ring", 44);
  saw(9185, 1330, 9185, 1160, 2.1, 24);
  watchSnail(9312, 1236);
  check(9540, 1360, 240);
  saw(9800, 1348, 9980, 1348, 1.8, 24);
  plat(10040, 1220, 120, "crumble", at);
  saw(9760, 1120, 9950, 1120, 2.6, 24); // turns back before the step

  // 3 · And the long line home, with nothing under it
  check(9540, 960, 180);
  pit(7980, 936, 1520, "spikes", 24);
  haz(9380, 820, "ring", 44);
  watchSnail(9205, 836);
  saw(9080, 930, 9080, 760, 2, 24);
  watchSnail(8952, 836);
  plat(8760, 880, 130, "crumble", at);
  watchSnail(8630, 836);
  saw(8515, 930, 8515, 760, 2, 22);
  haz(8350, 810, "ring", 44); // the sea gap in the pier hangs low here, so this stretch is swung and not bounced
  watchSnail(8170, 836);
  haz(8000, 810, "ring", 44);
  check(7860, 960, 110);

  // The chimney to daylight
  stop(7520, 920, 320, { biome: "gates" });
  haz(7680, 920, "soar", 360, { w: 140, top: 560 });
  thorns(7300, 600, 90, 28, "down");
  thorns(7820, 600, 90, 28, "down");
  plat(7280, 805, 170, "ledge", truss);
  haz(7490, 870, "orb", 44);
  sign(7680, 846, "↑ Up + Jump to daylight");
}
