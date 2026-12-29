import { drawFruit, drawTreasure, drawVivre, type StoryProps } from "./storyProps";
import { action } from "./filmArt";
import { asOne } from "./ink";
import { pool, sprite, type PrisonArt } from "../prisonArt";
import { drawBoarding } from "./allyArt";
import { deckScale, FLIGHT, heroGo, sceneTime, seat } from "./shipArt";
import { cuffOf, paintCel, paintTorso, steady, wear, worn, type Stretch } from "../gearFive";
import { bowWave, clawSlash, cloudBank, darkArm, fireArm, heldBlade, rubberArm, rubberLeg, rubberVertical, smear, type Cuff } from "./limbs";
import { heroCels } from "../heroCels";
import { loaded, type Pen } from "../cel";
import { crests, SOAR_CHARGE, world, type Crest } from "./world";
import { bodies } from "./foes";
import { CLAIM, clamp, GRACE, SPARK, type Run } from "./run";
import {
  cel, celHalo, cloud, crescent, crystal, drawEndings, drawnFist, fire, fires, fork, lendHero, lick, murk, paint, path, poly, puff,
  rnd, rubble, smooth, stamp, star, stretchArm, swirl, TAU, tone, unit, wisp, type Tongue, type V,
} from "./shotArt";

type Sheet = keyof typeof heroCels;
const sheets = Object.keys(heroCels) as Sheet[];
type Pose = { sheet: Sheet; index: number; height: number; lift: number; shift: number; angle: number; dir: number };
const TICK = 1 / 60;
const NEVER = -1e9;
/** The colour the simulation gives a parry that worked. */
const WON = "#bffcff";

// ---------------------------------------------------------------- what happened when
type Seen = { x: number; y: number; pose: Pose };
type Mem = {
  time: number; face: number; dash: number; dive: boolean; hurt: number; parry: number; focus: number; charge: number;
  hp: number; vx: number; vy: number; double: boolean; ground: boolean; wall: boolean; idle: boolean; crest: Crest;
  turnAt: number; dashAt: number; dashEnd: number; diveAt: number; slamAt: number; hurtAt: number; parryAt: number; wonAt: number; readyAt: number;
  ran: number; restedAt: number; ateAt: number; stopAt: number; stopDir: number; flipAt: number; jumpAt: number; wallAt: number; idleAt: number;
  dashX: number; dashY: number; path: Seen[];
  clawAt: number; fastAt: number; pullAt: number; soarAt: number; soarEnd: number; loadAt: number; fallAt: number; goAt: number; dropAt: number; fell: number; hard: boolean; claw: boolean; pull: boolean; soar: boolean;
  flurry: boolean; flurryEnd: number; giant: boolean; giantEnd: number; braking: boolean; actMove: boolean; wasSwing: boolean; swingEnd: number;
};
const memory = new WeakMap<Run, Mem>();
const sliding = (g: Run) => !g.onGround && g.wallDir === g.face && g.has("Climb") && g.vy > 0 && g.vy <= 112;
const fresh = (g: Run): Mem => ({
  time: g.time, face: g.face, dash: g.dash, dive: g.dive, hurt: g.hurt, parry: g.parry, focus: g.focus, charge: g.charge, hp: g.hp, vx: g.vx, vy: g.vy,
  double: g.double, ground: g.onGround, wall: sliding(g), idle: false, crest: g.crest,
  turnAt: NEVER, dashAt: g.dash > 0 ? g.time : NEVER, dashEnd: NEVER, diveAt: g.dive ? g.time : NEVER, slamAt: NEVER, hurtAt: NEVER, parryAt: g.parry > 0 ? g.time : NEVER, wonAt: NEVER, readyAt: NEVER,
  ran: 0, restedAt: NEVER, ateAt: NEVER, stopAt: NEVER, stopDir: g.face, flipAt: NEVER, jumpAt: NEVER, wallAt: NEVER, idleAt: g.time, dashX: g.x, dashY: g.y, path: [],
  clawAt: NEVER, fastAt: NEVER, pullAt: NEVER, soarAt: NEVER, soarEnd: NEVER, loadAt: NEVER, fallAt: g.time, goAt: NEVER, dropAt: g.time, fell: 0, hard: false, claw: Boolean(g.claw), pull: g.claw?.phase === "pull", soar: g.soar > 0,
  flurry: g.flurry > 0, flurryEnd: NEVER, giant: Boolean(giant(g)), giantEnd: NEVER, braking: false, actMove: false, wasSwing: g.swing > 0, swingEnd: NEVER,
});
/** The simulation keeps few stamps, so the drawing notes when each state began. */
function recall(g: Run) {
  let m = memory.get(g);
  if (!m || g.time < m.time || g.time - m.time > 0.6) memory.set(g, (m = fresh(g)));
  if (g.time === m.time) return m;
  const now = g.time;
  if (g.face !== m.face && g.onGround && Math.abs(m.vx) > 90 && !g.swing && !g.dash) m.turnAt = now;
  if (g.dash > 0 && m.dash <= 0) {
    m.dashAt = now;
    m.dashX = g.x;
    m.dashY = g.y;
  }
  if (g.dash <= 0 && m.dash > 0) m.dashEnd = now;
  if (g.swing <= 0 && m.wasSwing) m.swingEnd = now;
  m.wasSwing = g.swing > 0;
  if (g.dive && !m.dive) m.diveAt = now;
  if (!g.dive && m.dive && g.onGround) m.slamAt = now;
  if (g.hurt > m.hurt) m.hurtAt = now;
  if (g.parry > m.parry) m.parryAt = now;
  if (g.parriedAt > m.wonAt) {
    m.wonAt = g.parriedAt;
  }
  if (g.charge >= 0.54 && m.charge < 0.54) m.readyAt = now;
  if (g.hp > m.hp && m.focus > 0) m.ateAt = now;
  const hasFlurry = g.flurry > 0, hasGiant = Boolean(giant(g));
  if (!hasFlurry && m.flurry) m.flurryEnd = now;
  if (!hasGiant && m.giant) m.giantEnd = now;
  m.flurry = hasFlurry;
  m.giant = hasGiant;
  m.braking = g.onGround && Math.abs(g.vx) < Math.abs(m.vx) - 4 && Math.sign(g.vx) === Math.sign(m.vx);
  // Active movement input vs passive recoil slide: accelerating, changing direction, or holding steady run speed
  const accel = Math.abs(g.vx) > Math.abs(m.vx) + 8;
  const steadyRun = Math.abs(g.vx) > 210 && !m.braking && g.recoil <= 0;
  m.actMove = g.onGround && !g.swing && !g.dash && (accel || steadyRun || (g.face !== m.face && Math.abs(g.vx) > 20));
  // Only a real run ends in a skid, not the shuffle of a blow
  const running = g.onGround && Math.abs(g.vx) > 190 && !g.swing && !g.dash && now - g.lastStrike > 0.25 && now - m.dashEnd > 0.14;
  if (running) m.ran += now - m.time;
  // The skid starts as he digs his heels in, not once he has already stopped
  // Coming out of a dash into a run is not a stop, so only a speed below running counts.
  if (Math.abs(g.vx) > 420) m.fastAt = now;
  if (g.onGround && !g.sprint && !g.dash && !g.swing && Math.abs(g.vx) < 340 && Math.abs(g.vx) < Math.abs(m.vx) - 12 && m.ran > 0.09) {
    m.stopAt = now;
    m.stopDir = Math.sign(m.vx) || g.face;
    m.hard = now - m.fastAt < 0.16;
    m.ran = 0;
  }
  if (Math.abs(g.vx) < 55 || g.swing) m.ran = 0;
  if (g.onGround && Math.abs(g.vx) > 40 && Math.abs(m.vx) <= 40 && now - g.landedAt > 0.1) m.goAt = now;
  if (g.claw && !m.claw) m.clawAt = now;
  if (g.claw?.phase === "pull" && !m.pull) m.pullAt = now;
  if (g.soar > 0 && !m.soar) m.soarAt = now;
  if (g.soar <= 0 && m.soar) m.soarEnd = now;
  if (g.soarCharge > 0 && m.loadAt < now - 0.4) m.loadAt = now;
  if (g.onGround || g.vy < 455 || g.dash || g.claw) m.fallAt = now;
  if (g.onGround && !m.ground) m.fell = now - m.dropAt;
  if (g.onGround || g.vy <= 0 || g.dash || g.claw || g.dive || sliding(g)) m.dropAt = now;
  m.claw = Boolean(g.claw);
  m.pull = g.claw?.phase === "pull";
  m.soar = g.soar > 0;
  if (!g.onGround && m.double && !g.double && g.vy < -300) m.flipAt = now;
  if (!g.onGround && m.ground && g.vy < 0) m.jumpAt = now;
  if (sliding(g) && !m.wall) m.wallAt = now;
  Object.assign(m, { time: now, face: g.face, dash: g.dash, dive: g.dive, hurt: g.hurt, parry: g.parry, focus: g.focus, charge: g.charge,
    hp: g.hp, vx: g.vx, vy: g.vy, double: g.double, ground: g.onGround, wall: sliding(g), crest: g.crest });
  return m;
}

// ---------------------------------------------------------------- choosing the drawing
const strideHeights = [58, 68, 62, 63, 66, 68], strideLifts = [10, 0, 0, 0, 0, 2];
const idleHeights = [75, 74, 73, 72, 71, 69, 68, 67, 68, 70, 72, 74];
// The hands go up on cel 2. Keep the body at the same scale from launch
// to apex, so the raised fists don't make the rest of him grow as well.
const jumpHeights = heroCels.jump.map(([, , , h], i) => i < 9 ? h * 0.228 : [66, 56, 65][i - 9]);
const step = <T,>(age: number, ticks: number, cels: readonly T[]) => cels[clamp(Math.floor(age / TICK / ticks + 0.01), 0, cels.length - 1)];
/** Crests that fight with an edge rather than a stretched fist. */
const edged = (crest: Crest) => crest === "Light" || crest === "Ice" || crest === "Leopard";
/** Tick-by-tick reach: 1-tick coil, instant full stretch held 2-3 ticks, overshoot, then crisp whip snap-back. */
const snap = [0.22, 1.04, 1.12, 1.1, 1.04, 1, 0.96, 0.82, 0.58, 0.36, 0.22, 0.2];
const reachNow = (g: Run, age: number) => g.reach * step(age, 1, snap);

function drawing(g: Run, m: Mem, reduce: boolean): Pose {
  const now = g.time, age = now - g.lastStrike, cast = now - g.lastCast;
  const pose = (sheet: Sheet, index: number, height: number, lift = 0, shift = 0, angle = 0, dir = g.face): Pose =>
    ({ sheet, index, height, lift, shift, angle: reduce ? 0 : angle, dir });
  const jump = (i: number, lift = 0) => pose("jump", i, jumpHeights[i], lift);
  const run = () => {
    // Pushes off from the back foot before the first stride
    if (now - m.goAt < 0.05 && !g.sprint) return now - m.goAt < 0.03 ? pose("jump", 11, 62, 0, 0, 0.1) : pose("run", 3, 62, 0, 0, 0.06);
    // A sprint covers more floor with each stride, lower and leaning into it
    const i = Math.floor(g.stride / (g.sprint ? 24 : 15)) % 12;
    return g.sprint ? pose("run", i, strideHeights[i % 6] - 4, strideLifts[i % 6] * 1.3, 3, 0.12) : pose("run", i, strideHeights[i % 6], strideLifts[i % 6]);
  };
  const moving = Math.abs(g.vx) > 20 && g.onGround;
  const charging = moving && Math.abs(g.vx) > 200;

  if (g.dying) {
    // Thrown back, then down on his heels and sinking
    const u = now - m.hurtAt, back = -Math.sign(g.vx || -g.face);
    if (!g.onGround || u < 0.22) return pose("guard", u < 0.06 ? 4 : 5, 71, 3, 0, -0.18 - Math.min(0.5, u * 0.9), back);
    const sink = clamp((u - 0.22) / 0.4, 0, 1);
    return pose("guard", 6, 60 - sink * 8, 0, 0, 0.05 + sink * 0.16, back);
  }
  if (g.hurt) {
    const u = now - m.hurtAt, back = -Math.sign(g.vx || -g.face);
    return u < 0.05 ? pose("guard", 4, 72, 0, 0, -0.12, back) : u < 0.17 ? pose("guard", 5, 69, 3, 0, -0.22, back) : pose("guard", 6, 62, 0, 0, 0, back);
  }
  if (now - m.wonAt < 0.2) return pose("guard", now - m.wonAt < 0.1 ? 2 : 3, 70);
  if (g.claiming) {
    // Lifted off his heels by what he is holding up
    const u = clamp(1 - g.claiming.left / CLAIM, 0, 1), up = Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5);
    if (!g.onGround || u < 0.12) return pose("jump", g.onGround ? 11 : 8, g.onGround ? 65 : 74);
    return pose("jump", 6, 74, 5 + up * 15 + Math.sin(now * 5) * 1.5, 0, Math.sin(now * 3.4) * 0.04);
  }
  if (g.soarCharge > 0) {
    // Arms out, then down on his haunches, then pressed flat to the floor and shaking with it
    const u = clamp(g.soarCharge / SOAR_CHARGE, 0, 1), shake = reduce ? 0 : Math.sin(now * 95) * u * u * 2;
    if (!g.onGround) return pose("jump", 5, 60 - u * 6, 6, shake);
    if (u < 0.12) return pose("jump", 11, 65);
    if (u < 0.3) return pose("jump", 9, 64 - u * 16, 0, shake);
    if (u < 0.62) return pose("jump", 0, 57 - (u - 0.3) * 14, 0, shake);
    return pose("jump", 10, 54 - (u - 0.62) * 18, 0, shake);
  }
  if (g.soar > 0) {
    const up = now - m.soarAt;
    if (up < 0.04) return pose("jump", 1, 74);
    const beat = Math.floor(up / 0.085) % 2;
    return pose("jump", beat ? 3 : 2, beat ? 77 : 86, 0, 0, Math.sin(up * 19) * 0.055);
  }
  if (!g.onGround && now - m.soarEnd < 0.2 && !g.claw && !g.dash && !g.swing && !reduce) {
    const i = Math.min(3, Math.floor((now - m.soarEnd) / 0.05));
    return pose("power", 8 + i, [58, 44, 58, 43][i], [5, 12, 5, 12][i]);
  }
  if (g.claw) {
    // Throws the line, is snatched off his feet, then tucks to go over the top
    if (g.claw.phase === "cast") return pose("punch", step(now - m.clawAt, 2, [5, 6, 7]), 67, g.onGround ? 0 : 5, 0, 0, g.claw.dir);
    const pulled = now - m.pullAt, left = Math.abs(g.claw.targetX - g.x);
    if (pulled < 0.034) return pose("dash", 1, 60, 10, 0, 0, g.claw.dir);
    if (left < 88 && g.claw.kind !== "wall" && g.claw.kind !== "air") return pose("power", 8, 58, 14, 0, 0, g.claw.dir);
    return pose("dash", 2, 52, 20, 0, Math.sin(pulled * 34) * 0.06, g.claw.dir);
  }
  if (g.climb > 4) return pose("jump", 10, 56);
  if (g.dive) return step(now - m.diveAt, 3, [pose("dash", 8, 80), pose("dash", 9, 64), pose("dash", 10, 83)]);
  if ((cast < (g.crest === "Gear 5" ? 1 : 0.46) || g.flurry > 0) && !g.dash && !g.swing) {
    const p = castPose(g, cast, pose);
    if (p) return p;
  }
  // Eating: kneeling on stone, curled up and floating in the air
  if (g.focus) {
    const chew = Math.floor(g.focus * 10) % 2;
    return g.onGround ? pose("guard", 8 + chew, 57 + chew * 3) : pose("power", 8, 59 + chew * 2, 6);
  }
  if (g.dash) {
    const dt = now - m.dashAt;
    if (dt < TICK * 1.5) return pose("dash", 0, 56);
    if (dt < TICK * 3.5) return pose("dash", 1, 62);
    if (g.dash <= 1 && Math.abs(g.vx) < 420) return pose("dash", 3, 54);
    return pose("dash", 2, 50);
  }
  if (g.swing) return strikePose(g, age, charging, pose);
  // 6-tick recovery settle past the end of every swing, dropped the instant he actively moves, jumps, turns or strikes
  const settleAge = now - m.swingEnd;
  if (m.swingEnd > 0 && settleAge >= 0 && settleAge < TICK * 7 && !m.actMove && !g.charge && g.face === g.strike && m.stopAt < g.lastStrike && now - m.turnAt > 0.12) {
    const sp = settlePose(g, settleAge, pose);
    if (sp) return sp;
  }
  // 6-tick settle after Gatling flurry or Dawn Gigant fist finishes
  const castEnd = Math.max(m.flurryEnd, m.giantEnd);
  if (castEnd > 0 && now - castEnd < TICK * 7 && !m.actMove && !g.charge && g.onGround) {
    return step(now - castEnd, 2, [pose("punch", 8, 66), pose("punch", 9, 68), pose("punch", 10, 69), pose("punch", 11, 70)]);
  }
  // Dash-to-stand recovery (held on twos/threes) or dash-to-run bridge
  const postDash = now - m.dashEnd;
  if (g.onGround && postDash >= 0 && postDash < TICK * 9 && !g.charge && !g.swing) {
    if (Math.abs(g.vx) > 260 && Math.sign(g.vx) === g.face) {
      if (postDash < TICK * 2) return pose("dash", 1, 62, 0, 2, 0.08);
    } else if (!m.actMove) {
      return step(postDash, 3, [pose("dash", 3, 54, 0, -2), pose("jump", 10, 56), pose("jump", 11, 65)]);
    }
  }
  if (sliding(g)) {
    const i = now - m.wallAt < 0.045 ? 0 : [1, 1, 2, 1][Math.floor((now - m.wallAt) * 8) % 4];
    return pose("dash", 4 + i, [64, 62, 57][i], 0, [-17, -15, -11][i]);
  }
  if (!g.onGround) {
    const flip = now - m.flipAt;
    if (flip < 0.27 && !reduce) {
      // Four drawn quarters of a somersault; only the gap between two is turned by hand
      const q = (flip / 0.27) * 4, i = Math.round(q) % 4;
      return pose("power", 8 + i, [58, 44, 58, 43][i], [5, 12, 5, 12][i], 0, ((q - Math.round(q)) * Math.PI) / 2);
    }
    if (now - m.jumpAt < 0.034 && g.vy < 0) return jump(1);
    if (g.vy < 0) return jump(g.vy < -560 ? 2 : g.vy < -290 ? 3 : g.vy < -75 ? 4 : 5, g.vy > -70 ? 6 : 0);
    return falling(g, m, pose, reduce);
  }
  if (now - m.slamAt < 0.17 && !moving) return pose("dash", 11, 49);
  const land = now - g.landedAt;
  // Stepped landing recovery on twos/threes (max +-8% squash, never tweened)
  if (m.fell > 0.42 && !moving && land < TICK * 14) {
    return step(land, 2, [jump(9), pose("jump", 10, 53), pose("jump", 10, 55), pose("jump", 10, 56), jump(9), jump(11), jump(11)]);
  }
  if (land < (moving ? TICK * 4 : TICK * 8)) {
    return moving ? step(land, 2, [jump(9), jump(11)]) : step(land, 2, [jump(9), pose("jump", 10, 54), pose("jump", 10, 56), jump(11)]);
  }
  // Two-beat pivot turn: heels dig in facing old direction, then braced push-off into new direction
  const turn = now - m.turnAt;
  if (turn < TICK * 6) {
    return turn < TICK * 3 ? pose("jump", 8, 66, 0, -2, -0.1, -g.face) : pose("guard", 7, 67, 0, 2, 0.06, g.face);
  }
  // Braking and stopping: low heel-skid on hard sprint stops, leaning heel-brake on run stops, then clean rise
  const brake = now - m.stopAt;
  if (brake < (m.hard ? TICK * 10 : TICK * 8) && !m.actMove) {
    return m.hard
      ? step(brake, 3, [pose("dash", 3, 54, 0, -2, -0.06, m.stopDir), pose("jump", 10, 56, 0, 0, 0, m.stopDir), pose("jump", 11, 65, 0, 0, 0, m.stopDir)])
      : step(brake, 2, [pose("jump", 8, 68, 0, -2, -0.09, m.stopDir), pose("jump", 8, 69, 0, -1, -0.06, m.stopDir), pose("jump", 11, 65, 0, 0, 0, m.stopDir), pose("ready", 2, 72, 0, 0, 0, m.stopDir)]);
  }
  if (moving) return run();
  if (now - m.ateAt < 0.32) return pose("guard", 11, 74);
  if (g.charge > 0.12) {
    if (g.charge < 0.24) return pose("punch", g.charge < 0.18 ? 2 : 3, 69);
    return g.charge < 0.36 ? pose("power", 1, 68) : g.charge < 0.54 ? pose("power", 2, 66) : pose("power", 3, 63);
  }
  return idle(g, m, pose);
}
/** Pixels of air under his feet, up to `far`. */
function airBelow(g: Run, far: number) {
  return g.shadow ? clamp(g.shadow.y - g.y, 0, far) : far;
}
/**
 * The way down, drawing by drawing on stepped beats: knees tucked, arms wide, one leg reaching, feet braced for the floor.
 */
function falling(g: Run, m: Mem, pose: Make, reduce: boolean): Pose {
  const t = g.time - m.dropAt, lean = clamp(g.vx / 2600, -0.12, 0.12) * g.face;
  const soon = airBelow(g, 150) / Math.max(200, g.vy);
  // Feet first, eyes on the spot
  if (t > 0.12 && soon < 0.1) return pose("jump", 8, 75, 0, 0, lean * 0.4);
  if (t < 0.07) return pose("jump", 5, 62, 5, 0, lean);
  if (t < 0.17) return pose("jump", 6, 72, 0, 0, lean - 0.05);
  if (t < 0.29) return pose("jump", 7, 70, 0, 0, lean + 0.04);
  if (t < 0.42 || reduce) return pose("jump", 8, 74, 0, 0, lean + 0.05);
  const i = Math.floor((t - 0.42) / 0.1) % 4, cel = [7, 6, 8, 6][i];
  return pose("jump", cel, [70, 73, 75, 74][i], 0, 0, lean + [0.06, -0.04, 0.08, -0.05][i]);
}
type Make = (sheet: Sheet, index: number, height: number, lift?: number, shift?: number, angle?: number, dir?: number) => Pose;
function idle(g: Run, m: Mem, pose: Make) {
  // Whatever he was doing before, the breath starts from its first drawing
  if (g.time - m.restedAt > 0.05) m.idleAt = g.time;
  m.restedAt = g.time;
  return restingPose(g, g.time - m.idleAt, pose);
}

function restingPose(g: Run, t: number, pose: Make) {
  if (g.hp <= 1.5) {
    // Bent over his ribs, breathing hard (stepped)
    const beat = Math.floor(t * 6) % 2;
    return pose("guard", beat ? 7 : 6, beat ? 63 : 65);
  }
  const i = Math.floor(t * 9) % 12;
  return pose("ready", i, idleHeights[i]);
}
/** The arm of Dawn Gigant while it is out. Its drawing starts at his sleeve, so he is painted without one of his own. */
const giant = (g: Run) => g.bolts.find((b) => b.kind === "fist" && b.friendly);
function castPose(g: Run, u: number, pose: Make) {
  if (g.burstAt === g.lastCast) return u < 0.05 ? pose("guard", 6, 62) : u < 0.36 ? pose("ready", 6 + (Math.floor(u * 12) % 2), 74) : undefined;
  const flying = giant(g);
  switch (g.crest) {
    case "Rubber":
      return g.flurry > 0 ? pose("reach", (g.onGround ? 0 : 2) + (Math.floor(g.flurry * 15) % 2), g.onGround ? 66 : 61, g.onGround ? 0 : 5) : undefined;
    case "Flame":
      return g.onGround ? step(u, 2, [pose("punch", 3, 64), pose("punch", 5, 66), ...Array(8).fill(pose("punch", 7, 67)), pose("punch", 8, 67), pose("punch", 9, 68), pose("punch", 10, 69), pose("punch", 11, 70)])
        : u < 0.34 ? pose("return", u < 0.03 ? 8 : u < 0.22 ? 11 : 9, 62, 4) : undefined;
    case "Ice":
      return g.onGround ? step(u, 2, [pose("power", 4, 64), pose("power", 5, 66), pose("power", 6, 67), ...Array(6).fill(pose("power", 7, 68)), pose("power", 6, 67), pose("power", 5, 67), pose("punch", 10, 69)])
        : u < 0.22 ? step(u, 3, [pose("dash", 9, 68), pose("dash", 10, 74), pose("dash", 10, 72), pose("jump", 6, 70)]) : undefined;
    case "Light":
      return u < 0.4 ? step(u, 2, [pose("power", 4, 65), pose("power", 6, 68), pose("power", 7, 68), pose("power", 6, 68), pose("power", 7, 68), pose("power", 6, 68), pose("power", 7, 68), pose("power", 6, 68), pose("power", 7, 68), pose("power", 5, 67), pose("punch", 10, 69), pose("punch", 11, 70)]) : undefined;
    case "Dark":
      return g.onGround && u < 0.42 ? (u < TICK * 2 ? pose("dash", 10, 64) : u < 0.3 ? pose("jump", 10, 54) : step(u - 0.3, 2, [pose("jump", 9, 65), pose("jump", 11, 66), pose("ready", 2, 72)]))
        : u < 0.3 ? pose("dash", 10, 74) : undefined;
    case "Gear 5":
      return flying ? pose("reach", g.onGround ? 1 : 3, g.onGround ? 64 : 61, g.onGround ? 0 : 5, 0, 0, Math.sign(flying.x - g.x) || g.face) : undefined;
    case "Leopard":
      return u < 0.22 ? step(u, 2, [pose("dash", 0, 56), pose("dash", 1, 60, 4), pose("dash", 2, 50, 4), pose("dash", 2, 50, 4), pose("dash", 3, 54)]) : undefined;
  }
}
/** 6-tick recovery settle after each blow ends, tailored to how that blow finished. */
function settlePose(g: Run, age: number, pose: Make): Pose | undefined {
  const d = g.strike;
  const wasKick = !g.aim && (g.strong ? g.crest === "Gear 5" || g.crest === "Light" : g.lunge ? g.crest === "Gear 5" : g.combo === 2 && (g.crest === "Rubber" || g.crest === "Gear 5"));
  if (wasKick) {
    if (g.strong && g.crest === "Gear 5") return step(age, 2, [pose("jump", 10, 56, 0, 0, 0, d), pose("jump", 11, 65, 0, 0, 0, d), pose("ready", 2, 72, 0, 0, 0, d)]);
    return step(age, 2, [pose("guard", 7, 67, 0, 2, 0, d), pose("jump", 11, 65, 0, 0, 0, d), pose("ready", 2, 72, 0, 0, 0, d)]);
  }
  if (g.aim < 0) {
    return edged(g.crest)
      ? step(age, 2, [pose("return", 1, 68, 0, 0, 0, d), pose("punch", 10, 69, 0, 0, 0, d), pose("punch", 11, 70, 0, 0, 0, d)])
      : step(age, 2, [pose("return", 2, 74, 0, 0, 0, d), pose("return", 1, 68, 0, 0, 0, d), pose("punch", 10, 69, 0, 0, 0, d)]);
  }
  if (g.aim > 0) {
    if (g.onGround) return step(age, 2, [pose("jump", 10, 55, 0, 0, 0, d), pose("jump", 9, 65, 0, 0, 0, d), pose("jump", 11, 65, 0, 0, 0, d)]);
    return g.vy > -300 ? step(age, 3, [pose("return", 7, 58, 0, 0, 0, d), pose("jump", 6, 70, 0, 0, 0, d)]) : undefined;
  }
  if (g.strong && g.crest === "Flame") return step(age, 2, [pose("jump", 9, 65, 0, 0, 0, d), pose("jump", 11, 65, 0, 0, 0, d), pose("ready", 2, 72, 0, 0, 0, d)]);
  if (g.strong && g.crest === "Rubber") return step(age, 2, [pose("guard", 7, 67, 0, 3, 0, d), pose("punch", 9, 68, 0, 0, 0, d), pose("punch", 10, 69, 0, 0, 0, d)]);
  if (g.strong && g.crest === "Leopard") return step(age, 2, [pose("power", 5, 67, 0, 0, 0, d), pose("punch", 9, 68, 0, 0, 0, d), pose("punch", 10, 69, 0, 0, 0, d)]);
  if (ownBlow(g) && g.crest === "Flame" && g.combo) return step(age, 2, [pose("return", 2, 75, 0, 2, 0, d), pose("return", 1, 69, 0, 0, 0, d), pose("punch", 10, 69, 0, 0, 0, d)]);
  if (ownBlow(g) && g.crest === "Dark") {
    return g.combo
      ? step(age, 2, [pose("power", 4, 66, 0, 0, 0, d), pose("guard", 6, 65, 0, 0, 0, d), pose("punch", 10, 69, 0, 0, 0, d)])
      : step(age, 2, [pose("power", 5, 67, 0, 0, 0, d), pose("punch", 9, 68, 0, 0, 0, d), pose("punch", 10, 69, 0, 0, 0, d)]);
  }
  if (!g.onGround) return step(age, 2, [pose("return", 10, 61, 4, 0, 0, d), pose("return", 9, 60, 4, 0, 0, d), pose("return", 8, 60, 4, 0, 0, d)]);
  return step(age, 2, [pose("punch", 9, 68, 0, 0, 0, d), pose("punch", 10, 69, 0, 0, 0, d), pose("punch", 11, 70, 0, 0, 0, d)]);
}
function strikePose(g: Run, age: number, moving: boolean, pose: Make) {
  const d = g.strike, i = Math.floor(age / TICK + 0.01);
  if (g.lunge && !g.aim && !g.strong) return lungePose(g, age, pose);
  if (edged(g.crest)) {
    if (g.aim < 0) {
      if (i === 0) return pose("return", 0, 60, 0, 0, 0, d);
      if (i <= 2) return pose("return", 2, 76, 0, 0, 0, d);
      if (i <= 6) return pose("return", 3, 84, 0, 0, 0, d);
      return pose("return", 2, 74, 0, 0, 0, d);
    }
    if (g.aim > 0) {
      if (i === 0) return pose("return", 4, 55, 0, 0, 0, d);
      if (i <= 2) return pose("return", 5, 59, 0, 0, 0, d);
      if (i <= 6) return pose("return", 6, 66, 0, 0, 0, d);
      return pose("return", 7, 58, 0, 0, 0, d);
    }
    if (g.strong && g.crest !== "Light") {
      if (i === 0) return pose("power", 4, 64, 0, 0, 0, d);
      if (i === 1) return pose("power", 5, 66, 0, 0, 0, d);
      if (i <= 3) return pose("power", 6, 68, 0, 0, 0, d);
      return pose("power", 7, 69, 0, 0, 0, d);
    }
    if (g.combo === 2) {
      // Grounded overhead windup (return[3]), then heavy forward cleave/rake, overshoot, and retract
      if (i === 0) return pose("return", 3, 78, 0, -2, 0, d);
      if (i <= 2) return pose("punch", 6, 68, 0, 0, 0, d);
      if (i <= 5) return pose("punch", 7, 69, 0, 2, 0, d);
      if (i <= 8) return pose("punch", 8, 67, 0, 1, 0, d);
      return pose("punch", 9, 68, 0, 0, 0, d);
    }
    if (!g.onGround) {
      if (i === 0) return pose("return", 8, 60, 4, 0, 0, d);
      if (i <= 2) return pose("return", 10, 62, 4, 0, 0, d);
      if (i <= 5) return pose("return", 11, 64, 4, 0, 0, d);
      return pose("return", i <= 8 ? 10 : 9, 61, 4, 0, 0, d);
    }
    if (g.combo === 1) {
      if (i === 0) return pose("return", 0, 60, 0, 0, 0, d);
      if (i <= 2) return pose("return", g.crest === "Leopard" ? 2 : 1, g.crest === "Leopard" ? 73 : 68, 0, 0, 0, d);
      if (i <= 5) return pose("return", g.crest === "Leopard" ? 3 : 2, g.crest === "Leopard" ? 82 : 74, 0, 2, 0, d);
      return pose("return", i <= 8 ? 2 : 1, i <= 8 ? 73 : 69, 0, 0, 0, d);
    }
    // Jab: 1-tick coil, 2-tick snap contact, 3-tick overshoot hold, then retract into settle
    if (i === 0) return pose("punch", 3, 64, 0, -2, 0, d);
    if (i <= 2) return pose("punch", 6, 67, 0, 0, 0, d);
    if (i <= 5) return pose("punch", 7, 69, 0, 2, 0, d);
    if (i <= 8) return pose("punch", 8, 67, 0, 1, 0, d);
    return pose("punch", 9, 68, 0, 0, 0, d);
  }
  if (ownBlow(g) && g.crest === "Flame" && g.combo) return hookPose(g, age, moving, pose);
  if (g.aim) {
    // 1-tick vertical coil before stretching up or down
    if (i === 0) return g.aim < 0 ? pose("return", 0, 60, 0, 0, 0, d) : pose("return", 4, 55, 0, 0, 0, d);
    const follow = i >= 4 && i <= 10 ? 1 : 0;
    return pose("vertical", (g.aim > 0 ? 4 : 0) + (g.strong ? 2 : 0) + follow, 0, 0, 0, 0, d);
  }
  if (g.strong) {
    if (g.crest === "Flame") {
      if (i <= 1) return pose("dash", 9, 70, 0, 0, 0, d);
      if (i <= 3) return pose("dash", 10, 62, 0, 0, 0, d);
      return pose("dash", 11, i <= 5 ? 48 : 51, 0, 0, 0, d);
    }
    if (g.crest === "Dark") {
      if (i <= 1) return pose("power", 4, 64, 0, 0, 0, d);
      if (i <= 5) return pose("power", 0, 68, 0, 0, 0, d);
      if (i <= 8) return pose("punch", 7, 68, 0, 2, 0, d);
      return pose("punch", 8, 67, 0, 0, 0, d);
    }
    // The Gigant Pistol: 1-tick huge Haki coil, then full stretched lunge pulling him off his feet
    if (g.crest === "Rubber") {
      if (i === 0) return pose("power", 3, 64, 0, -2, 0, d);
      const land = g.onGround && i >= 6;
      return pose("reach", land ? 1 : 3, land ? 64 : 61, i < 6 ? 9 : g.onGround ? 0 : 5, 0, 0, d);
    }
    return g.onGround ? pose("punch", i < 2 ? 6 : 7, 67, 0, 0, 0, d) : pose("return", 11, 62, 4, 0, 0, d);
  }
  // 1-tick coil for horizontal stretch punches (Rubber, Gear 5, Flame jab, Dark jab/two)
  if (i === 0 && !moving) {
    if (g.crest === "Dark") return pose("power", g.combo ? 4 : 0, 65, 0, -2, 0, d);
    if (!g.onGround) return pose("return", 8, 60, 4, 0, 0, d);
    return g.combo === 1 ? pose("power", 0, 65, 0, -2, 0, d) : pose("punch", 3, 64, 0, -2, 0, d);
  }
  const follow = i >= 4 && i <= 9 ? 1 : 0;
  if (moving) return pose("rush", Math.floor((g.stride / 180) * 8) % 8, 67, 0, 0, 0, d);
  // Second blow comes from a deeper lunge, so the string alternates
  if (g.onGround && g.combo === 1) return pose("rush", follow ? 3 : 1, 64, 0, 0, 0, d);
  return pose("reach", (g.onGround ? 0 : 2) + follow, g.onGround ? (follow ? 64 : 68) : 61, g.onGround ? 0 : 5, 0, 0, d);
}
/** Fire and darkness do not stretch: the first two blows of their strings belong to the men who had them. */
const ownBlow = (g: Run) => (g.crest === "Flame" || g.crest === "Dark") && g.combo < 2 && !g.aim && !g.strong && !g.lunge;
/** The hook that comes up from the knees. The jab before it is an arm of fire, so it takes the stretch drawings. */
function hookPose(g: Run, age: number, moving: boolean, pose: Make) {
  const d = g.strike, i = Math.floor(age / TICK + 0.01);
  // Off the ground, or off a run, he leaps into it
  if (!g.onGround || moving) return pose("jump", i < 2 ? 3 : 2, i < 2 ? 72 : 82, 4, 0, 0, d);
  if (i === 0) return pose("return", 0, 60, 0, 0, 0, d);
  if (i <= 2) return pose("return", 1, 69, 0, 2, 0, d);
  if (i <= 4) return pose("return", 2, 77, 0, 5, 0, d);
  if (i <= 8) return pose("return", 3, 86, 0, 6, 0, d);
  return pose("return", 2, 76, 0, 3, 0, d);
}
/** A blow with a dash behind it: nobody stands still for this one. */
function lungePose(g: Run, age: number, pose: Make) {
  const d = g.strike, late = age > 0.13;
  switch (g.crest) {
    case "Leopard":
      return late ? pose("jump", 10, 56, 0, 0, 0, d) : pose("dash", 2, 50, 7, 0, 0.1, d);
    case "Light":
      return pose("dash", late ? 1 : 2, late ? 62 : 48, late ? 0 : 12, 0, 0, d);
    case "Ice":
      return pose("dash", 3, 54, 0, -6, 0, d);
    case "Dark":
      return pose("reach", late ? 1 : 4, 62, 0, 0, 0, d);
    default:
      return pose("rush", late ? 1 : 0, late ? 64 : 58, late ? 0 : 9, 0, 0, d);
  }
}
/** Blows that are kicks: the Stamp that ends the rubber string, Dawn Whip, and the kick of light. */
/** He is what the eye should find first, so he takes less of the room than anyone. */
const HERO = 0.5;
const kicking = (g: Run) => g.swing > 0 && !g.aim && !g.dash && (g.strong ? g.crest === "Gear 5" || g.crest === "Light" : g.lunge ? g.crest === "Gear 5" : g.combo === 2 && (g.crest === "Rubber" || g.crest === "Gear 5"));

// ---------------------------------------------------------------- pieces of the body
const sheetOf = (a: PrisonArt, s: Sheet) => a.hero[sheets.indexOf(s)];
/** One drawing filled flat with a colour: afterimages and the flash of a blow. */
function silhouette(a: PrisonArt, p: Pose, color: string) {
  const image = sheetOf(a, p.sheet), [x, y, w, h] = heroCels[p.sheet][p.index], k = 74 / h;
  if (!loaded(image)) return;
  return cel(`sil-${image.src}-${p.index}-${color}`, [(-w * k) / 2, -74, (w * k) / 2, 0], (g) => {
    g.drawImage(image, x, y, w, h, (-w * k) / 2, -74, w * k, 74);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(-200, -100, 400, 200);
  });
}
const plain = (p: Pose) => p.sheet !== "reach" && p.sheet !== "rush" && p.sheet !== "vertical";
function shadowOf(c: Pen, a: PrisonArt, p: Pose, color: string) {
  c.save();
  c.scale(p.dir * (p.height / 74), p.height / 74);
  c.translate(p.shift, -p.lift);
  if (plain(p)) stamp(c, silhouette(a, p, color));
  c.restore();
}

/** Gomu Gomu no Fusen: a breath, half full, full, squashed by the blow, sprung back, and letting it go. Middle of his feet in each. */
const fusen = { "straw-hat": [202, 626, 1041, 210, 628, 1044], "gear-five": [205, 623, 1041, 211, 621, 1034] } as const;
const balloons = new Map<string, HTMLImageElement>();
function balloonSheet() {
  let image = balloons.get(worn());
  if (!image && typeof Image !== "undefined") {
    image = new Image();
    image.decoding = "async";
    image.src = `/arcade/escape/${worn()}/balloon.webp`;
    balloons.set(worn(), image);
  }
  return image;
}
function drawBalloon(c: Pen, image: HTMLImageElement, frame: number) {
  const k = 0.2, x = fusen[worn()][frame], low = frame > 2;
  c.drawImage(steady(image), x - 196, low ? 422 : 2, 392, 408, -196 * k, (low ? 422 - 821 : 2 - 404) * k, 392 * k, 408 * k);
}

// ---------------------------------------------------------------- blows
/** Front and back end of a sweep, and its weight, for each of its eight ticks. */
const heads = [0.6, 1, 1, 1, 1, 1, 1, 1], tails = [0, 0, 0.14, 0.32, 0.5, 0.66, 0.8, 0.9], weight = [0.9, 1.15, 1, 0.8, 0.6, 0.44, 0.3, 0.18];
const SWEEP = 8;
/** The path of an edge: a tapered crescent, or whatever that crest leaves in the air instead. */
function sweep(crest: Crest, r: number, ry: number, i: number) {
  const box = [-r * 0.75, -ry * 1.5, r * 1.3, ry * 1.5] as const;
  return cel(`sweep-${crest}-${r}-${ry}-${i}`, box, (g) => {
    const from = -1.75, span = 2.9, w = weight[i];
    const a0 = from + span * tails[i], a1 = from + span * heads[i];
    const arc = (p: Path2D, k: number, thick: number, lag = 0) => crescent(p, r * k, ry * k, a0 + lag, Math.max(a0 + lag + 0.08, a1 - lag * 0.4), thick * w * r, 1.7);
    const color = crests[crest].color;
    if (crest === "Leopard") {
      paint(g, path((p) => [1, 0.8, 0.6].forEach((k, n) => arc(p, k, 0.12, n * 0.14))), color, 1 * w + 0.2, "", "#4a1f08");
      g.fillStyle = "#fff8e6";
      g.fill(path((p) => [0.99, 0.79, 0.59].forEach((k, n) => arc(p, k, 0.055, n * 0.14))));
    } else if (crest === "Ice") {
      for (let k = 0; k < 7; k++) {
        const s = k / 6, q = a0 + (a1 - a0) * s;
        crystal(g, Math.cos(q) * r * 0.8, Math.sin(q) * ry * 0.8, q + 0.75, r * 0.3 * w * (0.6 + rnd(k) * 0.6), r * 0.05 * w + 0.4, 1.2);
      }
      paint(g, path((p) => arc(p, 1, 0.17)), "#7fdcff", 1.6 * w + 0.4, "", "#0d2f5c");
      g.fillStyle = "#ffffff";
      g.fill(path((p) => arc(p, 0.995, 0.08)));
    } else if (crest === "Light") {
      paint(g, path((p) => { arc(p, 1.02, 0.2); arc(p, 0.78, 0.05, 0.2); }), "#ffd34a", 1.4 * w + 0.4, "", "#8a5208");
      g.fillStyle = "#fffef2";
      g.fill(path((p) => arc(p, 1.01, 0.12)));
      g.fillStyle = "#fff0a0";
      g.fill(path((p) => { for (let k = 0; k < 5; k++) { const q = a0 + (a1 - a0) * rnd(k + i); star(p, 0, 0, 4, 0.3, 1); const x = Math.cos(q) * r * (1.05 + i * 0.01), y = Math.sin(q) * ry * 1.1, z = 5 * w; poly(p, [[x, y - z], [x + z * 0.5, y], [x, y + z], [x - z * 0.5, y]]); } }));
    } else if (crest === "Gear 5") {
      const lobes = Array.from({ length: 9 }, (_, k) => {
        const q = a0 + (a1 - a0) * (k / 8);
        return [Math.cos(q) * r * 0.88, Math.sin(q) * ry * 0.88, r * 0.13 * w * (0.5 + Math.sin((k / 8) * Math.PI) * 0.7)] as const;
      });
      cloud(g, lobes, 1.6);
      paint(g, path((p) => arc(p, 1.02, 0.1)), "#fff4c8", 1.4, "", "#5a4a94");
    } else {
      const tongues: Tongue[] = [];
      for (let k = 0; k < 8; k++) {
        const q = a0 + (a1 - a0) * (0.1 + k * 0.115), l = r * (0.26 + rnd(k) * 0.24) * w;
        tongues.push([Math.cos(q) * r * 0.86, Math.sin(q) * ry * 0.86, crest === "Dark" ? q - 2.2 : q - 1.9, l, r * 0.07 * w, crest === "Dark" ? -2.6 : l * 0.4]);
      }
      if (crest === "Dark") murk(g, tongues, 1.6);
      else fire(g, tongues, crest === "Flame" ? fires.red : fires.gold, 1.4);
      paint(g, path((p) => arc(p, 1, 0.24)), crest === "Dark" ? "#160a26" : crest === "Flame" ? "#ffb13c" : color, 1.7 * w + 0.4, "", crest === "Dark" ? "#c07cff" : crest === "Flame" ? "#5e0f12" : "#3a1d63");
      g.fillStyle = crest === "Dark" ? "#7b3fc4" : "#fffbe2";
      g.fill(path((p) => arc(p, 0.99, 0.1)));
    }
  });
}
/** What a stretched fist pushes ahead of it and drags behind it. Knuckles at x = 0. */
function pressure(crest: Crest, r: number, big: number, i: number) {
  return cel(`press-${crest}-${r}-${big}-${i}`, [-r * 1.05, -44 * big, 44 * big, 44 * big], (g) => {
    const w = weight[i], out = i / 7, s = big;
    // A bow wave hugging the knuckles, then leaving them behind
    const bow = (p: Path2D, back: number, thick: number) => {
      const arc = path((q) => crescent(q, (17 + out * 6) * s, (25 + out * 13) * s, -1.3 + out * 0.4, 1.3 - out * 0.4, thick * w * s));
      p.addPath(arc, new DOMMatrix([1, 0, 0, 1, (-12 + out * 20 - back) * s, 0]));
    };
    const trail = (n: number, wide: number): Tongue[] => Array.from({ length: n }, (_, k) => {
      const side = k % 2 ? 1 : -1, d = (6 + (k >> 1) * 5) * s;
      return [-(4 + k * 7) * s - out * 14, side * d, Math.PI + side * 0.1, r * (0.72 - k * 0.07) * (1 - out * 0.75), wide * w * s, side * -5] as const;
    });
    // Fire wraps the fist itself, so it starts in front of the knuckles
    if (crest === "Flame") fire(g, [[8 * s, 0, Math.PI, r * 0.95 * (1 - out * 0.6), 17 * w * s, 5], ...trail(6, 9).map(([x, y, ...t]) => [x + 9 * s, y * 0.85, ...t] as Tongue)], fires.red, 1.6);
    else if (crest === "Dark") murk(g, trail(6, 9).map(([x, y, a, l, t], k) => [x + 8 * s, y * 0.9, a, l * (0.8 + rnd(k) * 0.6), t, (k % 2 ? -1 : 1) * (1.6 + rnd(k + 2) * 2.6)] as const), 1.6);
    else if (crest === "Gear 5")
      cloud(g, Array.from({ length: 11 }, (_, k) => [(-8 - k * 8.5) * s - out * 16, (k % 2 ? 1 : -1) * (9 + rnd(k) * 5) * s * (1 - k * 0.04), (12.5 - k * 0.75) * w * s * (0.8 + rnd(k + 4) * 0.4)] as const), 1.6);
    else {
      // Rubber has no colour of its own to throw, only the air
      paint(g, path((p) => trail(6, 2.6).forEach((t) => lick(p, ...t))), "#ffffff", 0, "#8a63c9");
      g.fillStyle = "#e7d8ff";
    }
    const color = crest === "Rubber" ? "#d9bfff" : crest === "Gear 5" ? "#fff1b8" : crest === "Flame" ? "#ff9a2e" : "#3b1a63";
    paint(g, path((p) => { bow(p, 0, 10); if (i > 2) bow(p, 14, 4); }), color, 1.6 * w + 0.5, "", crest === "Dark" ? "#c07cff" : "#2a1440");
    g.fillStyle = crest === "Dark" ? "#a765ef" : "#ffffff";
    g.fill(path((p) => bow(p, 1, 5)));
  });
}

/** The whole body as a spear: what a lunge drags through the air, from behind him to the point. */
function thrust(crest: Crest, r: number, i: number) {
  return cel(`thrust-${crest}-${r}-${i}`, [-110, -84, r * 1.25, 16], (g) => {
    const w = weight[i], tail = -100 + (i / 7) * (r + 60), tip = r * (1 + 0.12 * Math.min(1, i / 2)), long = tip - tail;
    g.translate(0, -36);
    const lanes: Tongue[] = [-2, -1, 1, 2].map((k) => [tip - Math.abs(k) * 26, k * 11, Math.PI + k * 0.02, long * (0.95 - Math.abs(k) * 0.2) * (0.8 + rnd(k + 5 + i) * 0.3), 6 * w, k * -5] as const);
    if (crest === "Flame") return fire(g, [[tip, 0, Math.PI, long, 21 * w, 6], ...lanes.map(([x, y, a, l, t, b]) => [x, y, a, l, t * 1.5, b * 2] as Tongue)], fires.red, 1.7);
    if (crest === "Dark") return murk(g, lanes.map(([x, y, a, l, t], k) => [x, y, a, l, t * 1.9, k < 2 ? 1.8 : -1.8] as Tongue), 1.7);
    if (crest === "Ice") {
      // He slides on frost of his own making
      for (let k = 0; k < 8; k++) crystal(g, tail + (long * k) / 8, 36, -Math.PI / 2 - 0.5, (12 + rnd(k) * 20) * w, 4 * w + 0.5, 1.3);
    }
    if (crest === "Gear 5") cloud(g, Array.from({ length: 9 }, (_, k) => [tail + (long * k) / 11, (k % 2 ? 1 : -1) * 15, (9 + k) * w] as const), 1.6);
    const claws = crest === "Leopard" ? [-20, -4, 12] : [0];
    const color = crest === "Rubber" ? "#e3cdff" : crests[crest].color, edge = tone(crests[crest].color, -0.65);
    paint(g, path((p) => claws.forEach((y) => lick(p, tip, y, Math.PI, long, (claws.length > 1 ? 6 : 10) * w, 0, 0.12))), color, 1.5 * w + 0.4, "", edge);
    g.fillStyle = "#ffffff";
    g.fill(path((p) => { claws.forEach((y) => lick(p, tip - 4, y, Math.PI, long * 0.8, (claws.length > 1 ? 2.6 : 4.5) * w, 0, 0.12)); lanes.forEach(([x, y, a, l]) => lick(p, x, y * 1.4, a, l * 0.6, 1.5 * w)); }));
  });
}

/** Middle of the fist in the drawings that hold a blade, in heights of the drawing from his feet. Good for both Luffys. */
const grips: Partial<Record<Sheet, Record<number, readonly [number, number]>>> = {
  punch: { 3: [-0.26, 0.56], 5: [0.35, 0.52], 6: [0.4, 0.605], 7: [0.45, 0.63], 8: [0.36, 0.59], 9: [0.24, 0.54] },
  return: { 0: [0.08, 0.2], 1: [0.28, 0.255], 2: [0.24, 0.66], 3: [0.13, 0.94], 4: [-0.31, 0.67], 5: [-0.03, 0.13], 6: [-0.01, 0.1], 7: [-0.14, 0.24], 8: [-0.2, 0.45], 9: [0.345, 0.655], 10: [0.395, 0.66], 11: [0.46, 0.637] },
  dash: { 1: [0.434, 0.665], 2: [0.965, 0.457], 3: [0.527, 0.268], 9: [0.04, 0.92], 10: [0.02, 0.33], 11: [0.1, 0.1] },
  jump: { 2: [0.22, 0.85], 3: [0.29, 0.65] },
  power: { 4: [0.06, 0.48], 5: [0.34, 0.482], 6: [0.39, 0.627], 7: [0.447, 0.72] },
};
function gripOf(p: Pose): V {
  if (p.sheet === "rush" || p.sheet === "reach") {
    const cuff = cuffOf(p as Stretch);
    return [HELD - 9, cuff.y];
  }
  const [x, y] = grips[p.sheet]?.[p.index] ?? [0.4, 0.6];
  return [x * p.height + p.shift, -y * p.height - p.lift];
}
/** How far a running swordsman's arm is out. */
const HELD = 52;
/** Where the edge starts and stops. */
function arcOf(g: Run) {
  if (g.aim < 0) return [0.5, -2.35] as const;
  if (g.aim > 0) return [-0.35, 2.3] as const;
  if (g.combo === 2) return [-2.35, 0.22] as const;
  if (g.combo === 1) return [1.35, -1.05] as const;
  return [-2.05, 0.36] as const;
}
/** Which Leopard claw swipe shape matches the active strike. */
function clawModeOf(g: Run): "jab" | "two" | "three" | "up" | "down" {
  if (g.aim < 0) return "up";
  if (g.aim > 0) return "down";
  if (g.combo === 2) return "three";
  if (g.combo === 1) return "two";
  return "jab";
}

/** Every tick these blows can still land, so the mark they leave stays out where it lands. */
const LIVE = 11;
/** The hook: low in front, out to full reach, and up past his head, with the arc alight behind it. */
function fireHook(r: number, i: number) {
  return cel(`ace-hook-${r}-${i}`, [-30, -84, r + 26, 50], (g) => {
    const w = [1, 1.1, 1, 0.92, 0.84, 0.75, 0.66, 0.56, 0.46, 0.36, 0.27][i], rx = r - 12, ry = 41;
    const head = [0, -0.7, -1.3, -1.5, -1.56, -1.6, -1.6, -1.6, -1.6, -1.6, -1.6][i], tail = [1.12, 1.1, 1.05, 0.98, 0.9, 0.82, 0.74, 0.66, 0.58, 0.5, 0.42][i];
    const at = (q: number, k = 1): V => [12 + Math.cos(q) * rx * k, Math.sin(q) * ry * k];
    const tongues: Tongue[] = [];
    for (let k = 0; k < 6; k++) {
      const s = 0.12 + k * 0.17, q = tail + (head - tail) * s, [x, y] = at(q, 0.95), size = Math.sin(Math.PI * (0.12 + s * 0.8));
      // Every flame leans back down the way the fist came
      tongues.push([x, y, q + 1.36 + rnd(k) * 0.16, (30 + [22, 6, 18, 2, 14, 8][k]) * w * (0.5 + size * 0.7) * (0.45 + s * 0.55), 8 * w * size + 1, 9 * w]);
    }
    fire(g, tongues, fires.red, 1.5);
    const band = (thick: number, k: number) => path((p) => {
      const one: V[] = [], two: V[] = [];
      for (let n = 0; n <= 20; n++) {
        const s = n / 20, q = tail + (head - tail) * s, half = thick * w * Math.sin(Math.PI * s ** 1.5) ** 0.8;
        one.push(at(q, k + half / rx));
        two.push(at(q, k - half / rx));
      }
      poly(p, [...one, ...two.reverse()]);
    });
    paint(g, band(10, 0.98), "#ffa62e", 1.5 * w + 0.4, "", "#5e0f12");
    g.fillStyle = "#fff3b0";
    g.fill(band(4.4, 1));
  });
}
/** An open hand made of the dark: a round palm and five blunt claws, wide and simple enough to read in a blink. The longest ends at x = 0. */
function darkHand(g: Pen, size: number, line: number) {
  const k = size / 40, shape = (fat: number) => path((p) => {
    smooth(p, [[-50 * k, -6 * k * fat], [-38 * k, -14 * k * fat], [-24 * k, -13 * k * fat], [-19 * k, 0], [-24 * k, 13 * k * fat], [-38 * k, 13 * k * fat], [-50 * k, 6 * k * fat]]);
    for (const [y, a, l] of [[-9.5, -0.5, 26], [-3.4, -0.13, 30], [3.6, 0.17, 28], [9.6, 0.56, 23]]) lick(p, -28 * k, y * k, a, l * k * (0.5 + fat * 0.5), 5.6 * k * fat, a * 7 * k, 0.5);
    lick(p, -41 * k, 9 * k, 1.15, 21 * k * (0.5 + fat * 0.5), 5.4 * k * fat, -6 * k, 0.4);
  });
  paint(g, shape(1), "#160a26", line, "", "#c07cff");
  // One light in the palm, where everything is falling to
  g.fillStyle = "#5a2b98";
  g.fill(path((p) => p.addPath(path((q) => crescent(q, 8.5 * k, 8.5 * k, 0.6, 5.2, 4.4 * k)), new DOMMatrix([1, 0, 0, 1, -34 * k, 0]))));
}
/** The same hand as a claw: three hooked talons round an empty grip, `shut` from 0 to 1. The furthest ends at x = 0. */
function darkTalons(g: Pen, size: number, shut: number, line: number) {
  const k = size / 60;
  const talons = (fat: number) => (p: Path2D) => {
    // Two over the top and a thumb from below, all hooking in on whatever is between them
    for (const [y, a, long, side] of [[-7, -1.02, 33, 1], [-3, -0.42, 37, 1], [8, 0.78, 33, -1]] as const) {
      const q = a * (1 - shut * 0.55), bx = -58 * k, by = y * k, l = long * k, jx = bx + Math.cos(q) * l, jy = by + Math.sin(q) * l;
      bow(p, [bx, by], [jx, jy], 7.4 * k * fat, 6 * k * fat);
      lick(p, jx, jy, q + side * (0.62 + shut * 0.8), 34 * k, 6.2 * k * fat, side * 9 * k, 0.06);
    }
  };
  const bow = (p: Path2D, a: V, b: V, wa: number, wb: number) => {
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(t), ny = Math.cos(t);
    poly(p, [[a[0] + nx * wa, a[1] + ny * wa], [b[0] + nx * wb, b[1] + ny * wb], [b[0] + Math.cos(t) * wb, b[1] + Math.sin(t) * wb], [b[0] - nx * wb, b[1] - ny * wb], [a[0] - nx * wa, a[1] - ny * wa]]);
  };
  paint(g, path((p) => { smooth(p, [[-86 * k, -5 * k], [-66 * k, -13 * k], [-52 * k, -9 * k], [-50 * k, 6 * k], [-62 * k, 15 * k], [-86 * k, 8 * k]]); talons(1)(p); }), "#160a26", line, "", "#c07cff");
  g.fillStyle = "#5a2b98";
  g.fill(path(talons(0.36)));
}
/** Tears left hanging in the air where the claw closed. */
function furrows(c: Pen, x: number, y: number, i: number) {
  const u = i / LIVE;
  if (i < 2) return;
  paint(c, path((p) => { for (let k = 0; k < 3; k++) lick(p, x, y + (k - 1) * 19, Math.PI + (k - 1) * -0.13, (40 + 20 * rnd(k)) * (1 - u * 0.4), 3.6 * (1 - u) + 0.5, (k - 1) * -7, 0.12); }), "#c98bff", 0.8, "", "#1c0b30");
}

/**
 * The man and his blow as one figure. What the blow drags goes on first, then his body, then whatever grows out of his
 * sleeve, and one line is drawn round all of it.
 */
function drawStrike(c: Pen, g: Run, a: PrisonArt, pose: Pose, age: number, reduce: boolean) {
  const i = Math.floor(age / TICK + 0.01), reach = reachNow(g, age), r = Math.round(g.reach), finish = g.combo === 2 && !g.aim && !g.strong && !g.lunge;
  const drive = g.lunge && !g.aim && !g.strong, big = g.strong ? 1.7 : finish || drive ? 1.3 : 1, n = Math.min(LIVE - 1, reduce ? Math.floor(i / 3) * 3 + 1 : i);
  const image = sheetOf(a, pose.sheet), cloudy = g.crest === "Gear 5";
  const far = Math.max(reach, r) * 1.2 + 60, box = g.aim ? [-110, -r - 150, 110, r + 90] as const : [g.strong && cloudy ? -far : -150, -160, far, 60] as const; // Dawn Whip goes all the way round, so it needs as much room behind him
  const whole = (paintAll: (q: Pen) => void) => asOne(c, box, HERO, paintAll, 1);
  const body = (q: Pen) => {
    if (!loaded(image)) return;
    q.save();
    paintCel(q, steady(image), 1, pose, edged(g.crest) ? HELD : reach);
    q.restore();
  };
  // Rubber, cloud or the matter of the fruit, behind an arm that ends at x
  const drag = (q: Pen, cuff: Cuff, x: number, size: number) => cloudy && cloudBank(q, cuff, x, size, i - 1);
  // Air has no line round it, so it goes under the figure and not into it
  const air = (cuff: Cuff, x: number, size: number) => cloudy || smear(c, cuff, x, size, i - 1);

  if (kicking(g)) {
    const kick = sheetOf(a, "kick");
    if (loaded(kick)) {
    // 1-tick tight coil before the leg explodes out
    if (i === 0) {
      const coilImg = sheetOf(a, g.onGround ? "dash" : "jump");
      if (loaded(coilImg)) return whole((q) => paintCel(q, steady(coilImg), 1, g.onGround ? { sheet: "dash", index: 0, height: 55, lift: 0, shift: -2, angle: 0, dir: 1 } : { sheet: "jump", index: 5, height: 58, lift: 6, shift: 0, angle: 0, dir: 1 }, 0));
    }
    const whip = g.strong && cloudy, out = g.strong && !cloudy ? Math.min(reach, 96) : whip ? r * step(age, 1, [0.22, 0.92, 1.06, 1.04, 1, 1, 1, 1, 0.88, 0.64, 0.38]) : reach * 1.12;
    // Round he goes: out in front, behind him, and out in front again
    const back = whip && i > 2 && i < 6, index = whip ? 6 : (g.onGround ? 0 : 2) + (i > 3 ? 1 : 0), lift = whip ? (g.onGround ? 0 : 8) : g.onGround ? 0 : 5;
    const hip: Cuff = { x: 26, y: whip ? -21 : -25 - lift, half: 4 };
    const legWhip = whip ? (back ? -1 : i >= 9 ? 2 : i >= 7 ? 1 : 0) : i >= 9 ? 2 : i >= 7 ? 1 : 0;
    if (!whip && g.crest !== "Light") air(hip, out, 30);
    whole((q) => {
      q.save();
      if (back) q.scale(-1, 1);
      if (g.crest !== "Light") drag(q, hip, whip ? out - 12 : out, 30);
      rubberLeg(q, steady(kick), index, 62, lift, out, -5.5, legWhip);
      q.restore();
    });
    if (!whip) bowWave(c, out + 2, hip.y, 32, i - 1, g.crest === "Light" ? "#fff3a0" : "#ffffff");
    if (g.crest === "Light") celHalo(c, out, -28, 24, 24, "#fff3a0", 0.18, 0.28, i);
    return;
    }
  }

  if (edged(g.crest)) {
    const claws = g.crest === "Leopard";
    if (claws && g.strong) return whole((q) => { body(q); if (i >= 1) rokuogan(q, gripOf(pose), r, i - 1); });
    return whole((q) => {
      if (drive && i < SWEEP) stamp(q, thrust(g.crest, r, i));
      if (claws) {
        if (i >= 1 && i <= 7 && !drive) {
          clawSlash(q, gripOf(pose), g.reach * (finish ? 1.14 : 1), clawModeOf(g), i);
        }
      } else if (!g.strong && i >= 1 && i <= (g.crest === "Light" ? 8 : 7)) {
        const hand = gripOf(pose), [from, to] = drive ? [0, 0] : arcOf(g), u = 1 - (1 - unit(i / 2.6)) ** 2;
        const thin = g.crest === "Light" ? 1 : i <= 5 ? 1 : i === 6 ? 0.72 : 0.52;
        const long = Math.round(g.aim ? r * 0.86 : Math.max(62, r * (finish ? 1.12 : 1) - hand[0]));
        heldBlade(q, g.crest as "Light" | "Ice", hand, long, from, from + (to - from) * u, i, thin);
      }
      // Drawn last, so his fingers close over the grip and claw tips start cleanly at his fingers
      body(q);
    });
  }

  if (g.aim && g.crest === "Rubber" && i >= 1) {
    c.save();
    c.translate(0, -28);
    c.rotate((g.aim * Math.PI) / 2);
    air({ x: 34, y: 0, half: 3 }, reach, 24 * big);
    c.restore();
  }
  if (g.aim) return whole((q) => {
    if (i === 0) return body(q);
    q.save();
    q.translate(0, -28);
    q.rotate((g.aim * Math.PI) / 2);
    if (g.crest === "Rubber" || cloudy) drag(q, { x: 34, y: 0, half: 3 }, reach, 24 * big);
    else if (i - 1 < SWEEP) (q.translate(reach, 0), stamp(q, pressure(g.crest, r, big, i - 1)));
    q.restore();
    if (pose.sheet === "vertical" && loaded(image)) {
      const vWhip = i >= 9 ? 2 : i >= 7 ? 1 : 0;
      const hScale = i >= 3 && i <= 5 ? 1.05 : 1;
      rubberVertical(q, steady(image), pose.index, reach, -5, vWhip, hScale);
    } else body(q);
  });

  if (ownBlow(g) && g.crest === "Flame" && g.combo) return whole((q) => {
    if (i >= 1) {
      q.save();
      q.translate(0, g.onGround ? -44 : -42);
      stamp(q, fireHook(r, Math.min(LIVE - 1, Math.max(0, n - 1))));
      q.restore();
    }
    body(q);
    // The fist that drew it stays alight, and the flame streams the way it came
    const [fx, fy] = gripOf(pose), w = 1 - n / 12, lean = n < 2 ? -0.5 : 0.35;
    fire(q, [[fx + 1, fy + 4, -Math.PI / 2 + lean, 34 * w + 5, 7.5 * w + 1.5, 7], [fx + 5, fy + 5, -Math.PI / 2 + lean + 0.7, 17 * w + 4, 4 * w + 1, -4], [fx - 5, fy + 4, -Math.PI / 2 + lean - 0.4, 21 * w + 4, 4.4 * w + 1, 5]], fires.red, 1);
  });

  if (plain(pose) || pose.sheet === "vertical" || !loaded(image)) return whole(body);
  const stretch = pose as Stretch, cuff = cuffOf(stretch);
  const gigant = g.strong && g.crest === "Rubber", size = gigant ? 66 * step(age, 1, [0.4, 1.05, 1.16, 1.12, 1.04, 1, 0.98, 0.92, 0.76, 0.56, 0.44, 0.4]) : (finish ? 27 : 22);
  const element = !gigant && g.crest !== "Rubber" && !cloudy;
  if (!element) air(cuff, reach, size);
  whole((q) => {
    if (drive && i < SWEEP) stamp(q, thrust(g.crest, r, i));
    if (!element) drag(q, cuff, reach, size);
    if (element && g.crest === "Flame") fireArm(q, cuff, r, Math.max(0, n - 1));
    else if (element) {
      // The palm goes out and stays out. The claw comes home full
      const dn = Math.max(0, n - 1), pull = g.combo ? unit((dn - 2) / 8) : 0, x = r - pull * (r - cuff.x - 62);
      if (g.combo) furrows(q, r, cuff.y, dn);
      darkArm(q, cuff, x - (g.combo ? 46 : 38), dn, 8.5, (z) => {
        z.translate(g.combo ? 46 : 38, 0);
        if (g.combo) darkTalons(z, 54, unit((dn - 1) / 6) * 0.9, 1.1);
        else darkHand(z, 46 * step(age, 1, [0.7, 1.08, 1.06, 1.03, 1]), 1.1);
      });
    } else {
      const bow = g.combo === 1 ? 4.5 : -5;
      const armWhip = i >= 9 ? (g.combo === 1 ? -2 : 2) : i >= 7 ? (g.combo === 1 ? -1 : 1) : 0;
      rubberArm(q, cuff, reach, Math.round(size), bow, gigant, armWhip);
    }
    paintTorso(q, steady(image), stretch);
  });
  if (!element) bowWave(c, reach, cuff.y, size, i - 1, cloudy ? "#fff4c8" : "#ffffff");
}
/** Rokuogan: both fists still. The shock starts at his knuckles and leaves the other side. */
function rokuogan(c: Pen, [hx, hy]: V, reach: number, i: number) {
  if (i > 9) return;
  const w = 1 - i / 10, out = 1 - (1 - (i + 1) / 10) ** 2;
  c.save();
  c.translate(hx + 6, hy);
  // Three fronts, each fuller and further than the last, the near one still pressed to his palms
  for (let k = 2; k >= 0; k--) {
    const x = reach * out * (0.12 + k * 0.42), ry = (15 + k * 12) * (0.7 + out * 0.5), rx = ry * 0.52, t = Math.min(rx * 0.55, (13 - k * 2) * w);
    const front = (thick: number) => path((p) => {
      const q = new Path2D();
      crescent(q, rx, ry, -1.35, 1.35, thick);
      p.addPath(q, new DOMMatrix([1, 0, 0, 1, x - rx * 0.4, 0]));
    });
    paint(c, front(t), "#ffc27a", 0.9 * w + 0.2, "", "#6b2e0c");
    c.fillStyle = "#fffaf0";
    c.fill(front(t * 0.5));
  }
  c.restore();
}

/** Gatling: one blur of arm fanning out of one sleeve, and a new handful of fists at the end of it every other tick. */
function drawGatling(c: Pen, g: Run, a: PrisonArt, pose: Pose, reduce: boolean) {
  const image = sheetOf(a, pose.sheet);
  if (!loaded(image)) return;
  const f = Math.floor(g.flurry * (reduce ? 8 : 26)), fade = unit(g.flurry / 0.06) * unit((0.58 - g.flurry) / 0.05), stretch = pose as Stretch, cuff = cuffOf(stretch);
  const fists = Array.from({ length: 9 }, (_, k) => {
    const s = rnd(k * 17 + f * 3), t = rnd(k * 5 + f * 11);
    return { x: cuff.x + (34 + s * 74) * (0.35 + fade * 0.65), y: -10 - ((k + t) / 9) * 66, size: k % 3 === 0 ? 24 : 20 };
  });
  asOne(c, [-90, -130, 200, 20], HERO, (q) => {
    const arms = (k: number) => path((p) => {
      for (const h of fists) {
        const t = Math.atan2(h.y - cuff.y, h.x - cuff.x), nx = -Math.sin(t), ny = Math.cos(t), b = h.size * 0.26 * k, e = cuff.half * k;
        poly(p, [[cuff.x + nx * e, cuff.y + ny * e], [h.x - 6 + nx * b, h.y + ny * b], [h.x - 6 - nx * b, h.y - ny * b], [cuff.x - nx * e, cuff.y - ny * e]]);
      }
    });
    // Too fast to tell one arm from the next, so they share a line
    paint(q, arms(1), "#dd9560", 0.9, "", "#3b1d14");
    q.fillStyle = "#f9c288";
    q.fill(arms(0.5));
    for (const h of fists) {
      q.save();
      q.translate(h.x + h.size * 0.5, h.y);
      q.rotate(Math.atan2(h.y - cuff.y, h.x - cuff.x) * 0.6);
      stamp(q, drawnFist("bare", h.size));
      q.restore();
    }
    paintTorso(q, steady(image), stretch);
  }, 1);
}

// ---------------------------------------------------------------- air around him
/** The puff he leaves where a dash began, in the matter of his fruit. Faces the way he went. */
function burst(crest: Crest, i: number) {
  return cel(`burst-${crest}-${i}`, [-96, -88, 56, 10], (g) => {
    const u = (i + 1) / 9, w = 1 - u, out = 1 - (1 - u) ** 3;
    const back = (n: number, len: number, wide: number, curl: number): Tongue[] => Array.from({ length: n }, (_, k) => {
      const s = (k / (n - 1)) * 2 - 1;
      return [-8 - out * 34 * (0.6 + rnd(k) * 0.6), -34 + s * 22, Math.PI + s * 0.45, len * w * (0.7 + rnd(k + 2) * 0.6), wide * w, curl * (s < 0 ? 1 : -1)] as const;
    });
    if (crest === "Flame") fire(g, back(7, 56, 11, 9), fires.red, 1.6);
    else if (crest === "Dark") murk(g, back(7, 62, 10, 3.4), 1.7);
    else if (crest === "Light") {
      paint(g, path((p) => back(8, 54, 4, 0).forEach((t) => lick(p, ...t))), "#ffe27a", 1.2, "", "#8a5208");
      if (i < 3) { g.fillStyle = "#fffef0"; g.translate(0, -34); g.fill(path((p) => star(p, 30, 40, 4, 0.14, 2))); }
    } else if (crest === "Ice")
      for (let k = 0; k < 6; k++) crystal(g, 10 - k * 15, 4, -Math.PI / 2 - 0.4, (34 - Math.abs(k - 2) * 5) * (i < 2 ? (i + 1) / 2 : w * 1.25), 5 * w + 0.5, 1.4);
    else {
      // Gear 2 steam, or Gear 5 cloud
      const steam = back(crest === "Leopard" ? 4 : 8, 1, 1, 1).map(([x, y], k) => [x - k * 4, y, (crest === "Gear 5" ? 15 : 11) * w * (0.7 + rnd(k) * 0.6)] as const);
      cloud(g, steam, 1.5);
      paint(g, path((p) => back(4, 58, 3, 0).forEach((t) => lick(p, ...t))), crest === "Leopard" ? "#ffd9a0" : "#ffd6e6", 0, "#7a4a86");
    }
  });
}
function drawDash(c: Pen, g: Run, a: PrisonArt, m: Mem, reduce: boolean) {
  const since = g.time - m.dashAt, i = Math.floor(since * 30);
  if (i < 9) {
    c.save();
    c.translate(m.dashX - g.x, m.dashY - g.y);
    c.scale(g.dashDir, 1);
    stamp(c, burst(g.crest, i));
    c.restore();
  }
  if (!g.dash) return;
  // Pale copies while nothing can touch him. They stop the tick that stops being true.
  if (g.untouchable && !reduce) for (const n of [6, 4, 2]) {
    const p = m.path[m.path.length - 1 - n];
    if (!p || g.time - m.dashAt < n * TICK) continue;
    c.save();
    c.globalAlpha = 0.72 - n * 0.06;
    c.translate(p.x - g.x, p.y - g.y);
    c.scale(1, 1 - n * 0.06);
    shadowOf(c, a, p.pose, tone(g.fruit.color, n > 4 ? 0 : 0.45));
    c.restore();
  }
  c.save();
  c.scale(g.dashDir, 1);
  // The air he leaves: one long tear at the back, one at the heels and a splinter, in no order. No line, because it is not a thing
  c.globalAlpha *= 0.5;
  stamp(c, cel(`dash-air-${g.crest}-${i % 3}`, [-190, -72, 0, 2], (p) => {
    p.fillStyle = tone(g.fruit.color, 0.6);
    p.fill(path((q) => {
      for (const [x, y, len, w, curl] of [[[-20, -41, 150, 5.5, -5], [-32, -13, 92, 3.4, 3], [-62, -56, 64, 1.8, -2]], [[-26, -38, 128, 4.6, -7], [-18, -16, 118, 3.8, 2], [-84, -26, 58, 1.6, 0]], [[-22, -43, 112, 4, -3], [-38, -11, 74, 2.8, 4], [-52, -29, 96, 2, -2]]][i % 3])
        lick(q, x, y, Math.PI, len, w, curl, 0.16);
    }));
  }));
  c.restore();
}

/** Drawings in one release of Haki, at 30 a second. */
const HAKI = 18;
type HakiCel = { star?: Path2D; wind?: Path2D; bolts: Path2D; chips?: Path2D; w: number };
const hakiCels = new Map<string, HakiCel>();
/**
 * The shapes of one drawing, kept as paths. They span most of the screen, so as bitmaps the set outgrew the cel
 * cache, and every cast inked them all again and threw out the room's scenery with them.
 */
function hakiCel(f: number, front: boolean) {
  const key = `${front}-${f}`, had = hakiCels.get(key);
  if (had) return had;
  // The shapes were timed on twelve drawings. The spread is smooth, the crackle still changes ten times a second
  const n = (f * 12) / HAKI, beat = Math.floor(n), boil = beat >> 1, w = 1 - n / 12, out = 1 - (1 - (n + 1) / 12) ** 3;
  const made: HakiCel = {
    w,
    bolts: path((p) => {
      for (let k = 0; k < (front ? 4 : 9); k++) {
        const a = (k / (front ? 4 : 9)) * TAU + rnd(k + boil * 5 + (front ? 40 : 0)) * 0.6;
        const d = 24 + 150 * unit((n - 3) / 9);
        fork(p, Math.cos(a) * d, Math.sin(a) * d * 0.8, a, (300 - d) * (0.65 + rnd(k) * 0.35) * Math.min(1, 0.5 + n * 0.25), (front ? 9 : 15) * w + 1.5, k * 7 + boil * 13, 2);
      }
    }),
  };
  if (!front) {
    if (n < 5) made.star = path((p) => star(p, 150 * out + 40, 120 * out + 30, 13, 0.52, 3 + boil));
    made.wind = path((p) => { for (let k = 0; k < 10; k++) { const s = k % 2 ? 1 : -1; lick(p, s * (40 + out * 190 * rnd(k + 3)), 34 - (k >> 1) * 7, s > 0 ? -0.06 : Math.PI + 0.06, 110 * w, 5 * w, 0, 0.3); } });
  }
  if (n < 8) made.chips = path((p) => { for (let k = 0; k < 5; k++) { const a = rnd(k + beat) * TAU, d = 90 + rnd(k * 3 + beat) * 170 * out; fork(p, Math.cos(a) * d, Math.sin(a) * d * 0.8, a + 1, 46 * w, 3, k + beat * 9, 0); } });
  hakiCels.set(key, made);
  return made;
}
/** Conqueror's Haki: black lightning with a red edge, and a wind along the floor. */
function drawHaki(c: Pen, u: number, front: boolean, reduce: boolean) {
  if (u < 0 || u > 0.6) return;
  const i = Math.min(HAKI - 1, Math.floor(u * 30 + 1e-6)), k = hakiCel(reduce ? i - (i % 5) : i, front);
  c.save();
  c.translate(0, -36);
  if (k.star) paint(c, k.star, "#13030c", 2.4 * k.w, "", "#ff2a44");
  if (k.wind) paint(c, k.wind, "#2a0a18", 0);
  paint(c, k.bolts, "#0a0207", 1.6 * k.w + 0.6, "", "#ff2f4b");
  if (k.chips) paint(c, k.chips, "#ffd9dc", 0);
  c.restore();
}

/** What gathers round the fist while a strike is held, by fruit. Origin on the fist. */
function gather(crest: Crest, i: number, ready: boolean) {
  return cel(`gather-${crest}-${i}-${ready}`, [-52, -56, 52, 48], (g) => {
    const ph = (i / 6) * TAU, n = ready ? 8 : 6, k0 = ready ? 1 : 0.72;
    const round = (len: number, w: number, curl: number): Tongue[] => Array.from({ length: n }, (_, k) => {
      const a = (k / n) * TAU + ph / n;
      return [Math.cos(a) * 15 * k0, Math.sin(a) * 15 * k0, a * 0.35 - Math.PI * 0.325 - (Math.cos(a) < 0 ? 0.7 : 0), len * k0 * (0.7 + rnd(k + i) * 0.5), w * k0, curl * (Math.cos(a) < 0 ? -1 : 1)] as const;
    });
    if (crest === "Flame") return fire(g, round(32, 9, 8), fires.red, 1.5);
    if (crest === "Dark") return swirl(g, 27 * k0, 1, -ph / 5);
    if (crest === "Ice") { for (let k = 0; k < n; k++) { const a = (k / n) * TAU + 0.3; crystal(g, Math.cos(a) * 14, Math.sin(a) * 14, a, (20 + rnd(k) * 12) * k0, 4.5, 1.3); } return; }
    if (crest === "Light") return paint(g, path((p) => star(p, 42 * k0, 42 * k0, 8, 0.36, i)), "#ffe680", 1.4, "", "#8a5208");
    // Air drawn in along converging lines
    paint(g, path((p) => { for (let k = 0; k < n; k++) { const a = (k / n) * TAU + rnd(k + i), d = 28 + ((i + k) % 3) * 7; lick(p, Math.cos(a) * d, Math.sin(a) * d, a, 15 * k0, 2.6, 0, 0.2); } }), "#ffffff", 0, crest === "Leopard" ? "#e07a28" : "#7a52b8");
  });
}
function drawCharge(c: Pen, g: Run, m: Mem, reduce: boolean) {
  const ready = g.charge >= 0.54, i = Math.floor(g.time * (reduce ? 5 : 16)) % 6;
  c.save();
  c.translate(ready ? -21 : -24, ready ? -37 : -45);
  stamp(c, gather(g.crest, i, ready));
  const flash = g.time - m.readyAt;
  if (ready && flash < 0.14 && !reduce) {
    const k = 1 - flash / 0.14;
    c.scale(0.5 + k * 0.7, 0.5 + k * 0.7);
    stamp(c, glint("#fff6c4"));
  }
  c.restore();
}
const glint = (color: string) => cel(`glint-${color}`, [-48, -48, 48, 48], (g) => {
  paint(g, path((p) => star(p, 46, 46, 4, 0.1, 3)), color, 1.2, "", tone(color, -0.6));
  g.fillStyle = "#fff";
  g.fill(path((p) => star(p, 30, 30, 4, 0.12, 3)));
});

/** Meat is the only medicine he knows. */
function drawMeal(c: Pen, g: Run, a: PrisonArt, reduce: boolean) {
  const left = 1 - unit(g.focus / g.healTime), bite = (g.focus * 5) % 1, tug = bite > 0.5 ? (bite - 0.5) * 2 : 0;
  c.save();
  c.translate(17 + tug * 7, (g.onGround ? -36 : -44) - tug * 3);
  c.rotate(-0.35 - tug * 0.5);
  const w = 24 + left * 16;
  sprite(c, a, "meat", -w * 0.35, -w * 0.28, w, w * 0.5);
  c.restore();
  if (reduce) return;
  const i = Math.floor(g.focus * 14) % 8;
  stamp(c, cel(`steam-${i}`, [-44, -112, 44, 6], (p) => paint(p, path((q) => {
    for (let k = 0; k < 5; k++) {
      const s = (i / 8 + k / 5) % 1;
      wisp(q, (k - 2) * 15, -22 - s * 46, -Math.PI / 2, 34 * Math.sin(s * Math.PI) + 4, 2.6 * Math.sin(s * Math.PI), k % 2 ? 5 : -5);
    }
  }), "#eafff6", 1.1, "", "#3fae8c")));
}
function drawFed(c: Pen, u: number) {
  const i = Math.min(7, Math.floor(u * 25));
  stamp(c, cel(`fed-${i}`, [-70, -110, 70, 10], (g) => {
    const s = (i + 1) / 8;
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + 0.3, d = 24 + 38 * (1 - (1 - s) ** 2), z = 11 * (1 - s) * (0.7 + rnd(k) * 0.6);
      const x = Math.cos(a) * d, y = -44 + Math.sin(a) * d - s * 12;
      paint(g, path((p) => poly(p, [[x, y - z * 1.5], [x + z * 0.35, y - z * 0.35], [x + z, y], [x + z * 0.35, y + z * 0.35], [x, y + z * 1.5], [x - z * 0.35, y + z * 0.35], [x - z, y], [x - z * 0.35, y - z * 0.35]])), "#d8fff0", 1.1, "", "#1f8f6c");
    }
  }));
}

/** Silk run in along the floor, wound round him turn by turn, then pulled tight toward the ceiling. */
function drawSoarCharge(c: Pen, g: Run, reduce: boolean) {
  const u = unit(g.soarCharge / SOAR_CHARGE), i = reduce ? 0 : Math.floor(g.time * 24) % 6;
  // 1. Threads across the floor, shorter as they are reeled in
  const reel = Math.floor(u * 9);
  stamp(c, cel(`soar-reel-${reel}-${i % 3}`, [-190, -30, 190, 14], (p) => {
    const far = 178 * (1 - reel / 11);
    paint(p, path((q) => { for (const d of [-1, 1]) for (let k = 0; k < 3; k++) lick(q, d * 6, 2 - k * 3, d > 0 ? -0.03 * k : Math.PI + 0.03 * k, far * (0.5 + rnd(k + i) * 0.45), 1.3, d * Math.sin(k * 2 + i) * 9, 0.1); }), "#fff3bd", 0, "#e0a030");
  }));
  // 2. Turns of silk climb from his heels to his shoulders
  const turns = Math.floor(unit((u - 0.12) / 0.7) * 6);
  if (turns)
    stamp(c, cel(`soar-wind-${turns}-${i}`, [-62, -104, 62, 14], (p) => {
      for (let k = 0; k < turns; k++) {
        const y = -4 - k * 12, wide = 42 - Math.abs(k - 2) * 4 - turns * 1.6, ph = (i / 6) * TAU + k * 1.1;
        const over: V[] = [], under: V[] = [];
        for (let n = 0; n <= 14; n++) {
          const a = ph + (n / 14) * 4.4, w = 2.7 * Math.sin((n / 14) * Math.PI);
          over.push([Math.cos(a) * wide, y + Math.sin(a) * 7 - w]);
          under.push([Math.cos(a) * wide, y + Math.sin(a) * 7 + w]);
        }
        paint(p, path((q) => poly(q, [...over, ...under.reverse()])), k % 2 ? "#ffda74" : "#fffbe6", 1, "", "#a86b14");
      }
    }));
  // 3. At the last it is all pulled upward, and the floor lights under him
  const tight = unit((u - 0.62) / 0.38);
  if (tight > 0) {
    celHalo(c, 0, -30, 48 + tight * 26, 40 + tight * 32, "#ffe27a", 0.12 * tight, 0.2 * tight, i);
    c.save();
    c.scale(1.5 - tight * 0.6, tight);
    stamp(c, cel(`soar-pull-${i % 4}`, [-70, -330, 70, 12], (p) => {
      paint(p, path((q) => { for (let k = 0; k < 7; k++) lick(q, (k - 3) * 9, 0, -Math.PI / 2 - (k - 3) * 0.012, 180 + ((k * 3 + i) % 4) * 38, 3, Math.sin(k + i * 1.6) * 5, 0.06); }), "#fff3bd", 0, "#e0a030");
      fire(p, [-2, -1, 0, 1, 2].map((k) => [k * 13, 4, -Math.PI / 2 + k * 0.2, 40 - Math.abs(k) * 7 + ((i + k + 2) % 2) * 9, 8, k * 5] as const), fires.gold, 1.6);
    }, 1.5));
    c.restore();
  }
}
/** Air torn past him on a long drop. */
function drawPlunge(c: Pen, g: Run, fell: number, reduce: boolean) {
  const u = unit((fell - 0.3) / 0.35);
  if (!u || reduce) return;
  const i = Math.floor(g.time * 20) % 4;
  c.save();
  c.globalAlpha *= u * 0.4;
  stamp(c, cel(`plunge-${i}`, [-50, -190, 50, 10], (p) => {
    paint(p, path((q) => { for (let k = 0; k < 6; k++) lick(q, (k - 2.5) * 13 + rnd(k + i * 7) * 6, -20 - rnd(k * 3 + i) * 60, -Math.PI / 2, 70 + rnd(k + i * 5) * 60, 0.8, 0, 0.12); }), "#e8e0f6", 0, "");
  }));
  c.restore();
}
/** Light running into the hand that holds it up. */
function drawClaim(c: Pen, g: Run, reduce: boolean, art: StoryProps) {
  const { id, chest, left } = g.claiming!;
  const u = unit(1 - left / CLAIM), i = reduce ? 0 : Math.floor(g.time * 18) % 4;
  if (chest) {
    const x = chest.x - g.x, y = chest.y - g.y;
    drawTreasure(c, art.treasure, x, y, u);
    if (u < 0.2) return;
    // First clear the front board, then carry the prize to the raised hand.
    const lift = unit((u - 0.2) / 0.55), across = unit((u - 0.36) / 0.39);
    const size = 32 + 18 * lift + (reduce ? 0 : 5 * Math.sin(lift * Math.PI));
    c.save();
    if (lift < 0.5) {
      c.beginPath();
      c.rect(-180, -240, 360, 240 + y - 24);
      c.clip();
    }
    c.translate(x * (1 - across), y - 12 + (-120 - y) * (1 - (1 - lift) ** 2));
    if (lift > 0.5) {
      const shine = (lift - 0.5) * 2;
      c.save();
      c.globalAlpha *= shine;
      c.scale(0.78, 0.78);
      claimLight(c, i, reduce ? 0 : g.time, shine);
      c.restore();
    }
    if (!drawFruit(c, art.fruits, id, size)) drawBoon(c, 0, 0, size * 0.31, g.time, reduce);
    c.restore();
    return;
  }
  const y = -96 - u * 16;
  c.save();
  c.translate(0, y);
  claimLight(c, i, reduce ? 0 : g.time, u);
  c.restore();
  const pop = Math.sin(Math.min(1, u * 2) * Math.PI);
  if (id === "Flame") drawVivre(c, art.vivre, reduce ? 0 : g.time, 0, y - 5, 36 + pop * 9, -0.22 + pop * 0.12);
  else drawBoon(c, 0, y, 13 + pop * 5, g.time, reduce);
}

function claimLight(c: Pen, i: number, t: number, u: number) {
  celHalo(c, 0, 0, 48 + u * 40, 48 + u * 40, "#ffe39c", 0.14, 0.22, i);
  c.save();
  c.scale(0.4 + 0.6 * u, 0.4 + 0.6 * u);
  c.rotate(t * 0.7);
  stamp(c, cel(`claim-rays-${i}`, [-90, -90, 90, 90], (p) => {
    paint(p, path((q) => { for (let k = 0; k < 10; k++) lick(q, 0, 0, (k / 10) * TAU, 46 + ((k + i) % 3) * 15, 4, 0, 0.3); }), "#fff3c4", 0, "#e6a93c");
  }));
  c.restore();
}
/** What a keeper was guarding: a knot of light, turning. */
export function drawBoon(c: Pen, x: number, y: number, r: number, t: number, reduce: boolean) {
  const i = reduce ? 0 : Math.floor(t * 12) % 12;
  c.save();
  c.translate(x, y);
  c.scale(r / 16, r / 16);
  stamp(c, cel(`boon-${i}`, [-34, -34, 34, 34], (p) => {
    const ph = (i / 12) * TAU;
    for (const k of [0, 1]) {
      const over: V[] = [], under: V[] = [];
      for (let n = 0; n <= 24; n++) {
        const a = ph * (k ? -1 : 1) + (n / 24) * 4.9, w = 2.4 * Math.sin((n / 24) * Math.PI), tip = k ? 1 : -1;
        const px = Math.cos(a) * 25, py = Math.sin(a) * 9;
        over.push([px * 0.8 - py * 0.6 * tip, px * 0.6 * tip + py * 0.8 - w]);
        under.push([px * 0.8 - py * 0.6 * tip, px * 0.6 * tip + py * 0.8 + w]);
      }
      paint(p, path((q) => poly(q, [...over, ...under.reverse()])), "#ffe08a", 1.2, "", "#8a5a12");
    }
    paint(p, path((q) => puff(q, 0, 0, 11)), "#ffc94f", 2, "", "#5a3208");
    p.fillStyle = "#fff8dc";
    p.fill(path((q) => puff(q, -3, -3.4, 5.4)));
  }));
  c.restore();
}

/** The climb itself: a needle of light with silk spiralling off it. */
function drawSoar(c: Pen, g: Run, reduce: boolean) {
  const i = reduce ? 0 : Math.floor(g.time * 24) % 6;
  stamp(c, cel(`soar-${i}`, [-64, -140, 64, 150], (p) => {
    const ph = (i / 6) * TAU;
    fire(p, [[-20, -50, Math.PI / 2 + 0.1, 150, 9, 12], [20, -50, Math.PI / 2 - 0.1, 140, 9, -12], [0, -20, Math.PI / 2, 165, 15, Math.sin(ph) * 14]], fires.gold, 1.4);
    for (const turn of [0, 2.1, 4.2]) {
      const one: V[] = [], two: V[] = [];
      for (let y = -58; y <= 138; y += 7) {
        const s = (y + 58) / 196, x = Math.sin(y * 0.065 - ph + turn) * (15 + s * 28), w = 3.4 * Math.sin(Math.PI * Math.min(1, s * 1.05 + 0.03));
        one.push([x - w, y]);
        two.push([x + w, y]);
      }
      paint(p, path((q) => poly(q, [...one, ...two.reverse()])), turn ? "#ffda74" : "#fffbe6", 1, "", "#a86b14");
    }
    paint(p, path((q) => { q.addPath(path((z) => crescent(z, 32, 80, -Math.PI + 0.5, -0.5, 8)), new DOMMatrix([1, 0, 0, 1, 0, -34])); }), "#fff6cf", 1.6, "", "#a86b14");
  }));
}
/** The point he makes of himself on the way down. */
function drawDive(c: Pen, g: Run, reduce: boolean) {
  const i = reduce ? 0 : Math.floor(g.time * 24) % 4;
  stamp(c, cel(`dive-${g.crest}-${i}`, [-58, -190, 58, 26], (p) => {
    const color = g.fruit.color;
    paint(p, path((q) => { for (let k = 0; k < 6; k++) lick(q, (k - 2.5) * 15, -30, -Math.PI / 2, 80 + rnd(k + i * 5) * 76, 3, 0, 0.12); }), tone(color, 0.6), 0, tone(color, -0.35));
    p.translate(0, -26);
    paint(p, path((q) => crescent(q, 38 + (i % 2) * 2, 40, 0.15, Math.PI - 0.15, 14)), tone(color, 0.35), 1.7, "", tone(color, -0.7));
    p.fillStyle = "#ffffff";
    p.fill(path((q) => crescent(q, 38 + (i % 2) * 2, 40, 0.3, Math.PI - 0.3, 6)));
  }));
}
/** Slabs thrown up on both sides of a dive. */
function drawSlam(c: Pen, u: number) {
  const i = Math.floor(u * 30);
  if (i > 8) return;
  stamp(c, cel(`slam-${i}`, [-130, -110, 130, 10], (g) => {
    const s = (i + 1) / 9, w = 1 - s, up = Math.min(1, s * 3);
    paint(g, path((p) => { for (let k = 0; k < 10; k++) { const d = k % 2 ? 1 : -1, n = k >> 1; lick(p, d * (22 + n * 15 + s * 26), 4, -Math.PI / 2 + d * (0.35 + n * 0.17), (78 - n * 11) * up * (0.4 + w * 0.6), 11 * w + 0.5, d * 8, 0.1); } }), "#e6d2b4", 1.8, "", "#4a372f");
    for (let k = 0; k < 9; k++) {
      const d = (k / 8) * 2 - 1, y = -(150 + rnd(k) * 90) * s + 230 * s * s;
      if (y < 0) rubble(g, d * (30 + 90 * s), y, (5 + rnd(k + 4) * 7) * (0.5 + w * 0.5), k * 9 + (i >> 1), "#8d7b78");
    }
  }));
}
function drawSkid(c: Pen, u: number, dir: number) {
  const i = Math.floor(u * 40);
  if (i > 6) return;
  c.save();
  c.scale(dir, 1);
  stamp(c, cel(`skid-${i}`, [-10, -40, 80, 8], (g) => {
    const w = 1 - i / 7;
    cloud(g, [0, 1, 2, 3].map((k) => [18 + i * 4 + k * 9, -2 - k * 2 - i, (9 - k * 1.6) * w] as const), 1.3);
    paint(g, path((p) => { for (let k = 0; k < 4; k++) lick(p, 16 + i * 5, -2, -0.25 - k * 0.3, 30 * w, 2.4 * w, 0, 0.2); }), "#f3e5d0", 0, "#6b5546");
  }));
  c.restore();
}
function drawParryWon(c: Pen, u: number) {
  const i = Math.floor(u * 40);
  if (i > 7) return;
  stamp(c, cel(`won-${i}`, [-120, -130, 150, 50], (g) => {
    const w = 1 - i / 8, out = 1 - (1 - (i + 1) / 8) ** 3;
    g.translate(30, -40);
    paint(g, path((p) => { for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU + rnd(k) * 0.4, d = 26 + 46 * out; lick(p, Math.cos(a) * d, Math.sin(a) * d, a, (k % 3 ? 26 : 54) * w, 5 * w + 0.4, 0, 0.3); } }), "#aefcf0", 1.3 * w + 0.3, "", "#0c5a5c");
  }));
}

// ---------------------------------------------------------------- the hero
export function drawHero(c: Pen, g: Run, a: PrisonArt & StoryProps, _t: number, reduce: boolean, flashScale = 1) {
  wear(g.crest === "Gear 5" ? "gear-five" : "straw-hat");
  lendHero(a.hero);
  const m = recall(g);
  const leap = g.ending ? clamp((sceneTime(g) - heroGo) / FLIGHT, 0, 1) : 0;
  if (g.ending) {
    const w = world.metrics;
    const from = clamp(g.x, w.gatesPierX1 + 250, w.gatesPierX2 - 250);
    drawBoarding(c, g, [-238, -160, -82, 78, 160, 246].map((d) => {
      // Near the ends of the pier the row slides along, and still leaves him his place in it
      const off = from + d - g.x;
      return [Math.abs(off) < 66 ? g.x + (off < 0 ? -66 : 66) : from + d, w.gatesFloorY] as const;
    }), reduce);
  }
  if (leap >= 1) return;
  c.save();
  c.imageSmoothingQuality = "high";
  const [bowX, bowY] = leap ? seat(g, 6) : [g.x, g.y];
  c.translate(g.x + (bowX - g.x) * leap, g.y + (reduce ? 0 : g.climb) + (bowY - g.y) * leap - Math.sin(leap * Math.PI) * 150);
  if (leap) {
    const k = 1 + (deckScale(g) - 1) * leap;
    c.scale(k, k);
  }
  if (g.onGround && !leap) {
    const floor = g.on ?? g.footfalls.floor;
    const l = floor ? Math.max(floor.x - g.x, -20) : -20, r = floor ? Math.min(floor.x + floor.w - g.x, 20) : 20;
    if (r > l) {
      c.save();
      c.globalAlpha = 0.62;
      c.fillStyle = "#090612";
      c.beginPath();
      c.ellipse((l + r) / 2, -1, (r - l) / 2, 4.5, 0, 0, TAU);
      c.fill();
      c.restore();
    }
  }

  if (g.ending) {
    const load = clamp((sceneTime(g) - heroGo + 0.24) / 0.24, 0, 1);
    const frame = leap ? 4 + Math.floor(10 * leap) : Math.floor(3 * load);
    action(c, "vault", frame, 0, 0, 83);
    c.restore();
    return;
  }

  let pose = drawing(g, m, reduce);
  // On a slow line a sheet can still be on its way. He holds another drawing rather than vanish
  if (!loaded(sheetOf(a, pose.sheet))) {
    const spare = (["ready", "jump", "run", "guard"] as const).find((s) => loaded(sheetOf(a, s)));
    if (spare) pose = { ...pose, sheet: spare, index: spare === "jump" ? 11 : 0, height: 68, angle: 0 };
  }
  const age = g.time - g.lastStrike;
  if (m.path.at(-1)?.x !== g.x || m.path.at(-1)?.y !== g.y) {
    m.path.push({ x: g.x, y: g.y, pose });
    if (m.path.length > 10) m.path.shift();
  }
  const since = g.clock - g.burstClock;
  drawHaki(c, since, false, reduce);
  drawDash(c, g, a, m, reduce);
  if (g.time - m.slamAt < 0.3) drawSlam(c, g.time - m.slamAt);
  if (g.onGround && (g.time - m.stopAt < 0.17 || g.time - m.turnAt < 0.12)) drawSkid(c, g.time - m.stopAt < 0.17 ? g.time - m.stopAt : g.time - m.turnAt, g.time - m.stopAt < 0.17 ? m.stopDir : -g.face);
  if (g.soarCharge > 0 && g.soar <= 0) drawSoarCharge(c, g, reduce);
  if (g.soar > 0) drawSoar(c, g, reduce);
  if (g.claiming && !g.claiming.chest) drawClaim(c, g, reduce, a);
  if (!g.claiming && !g.onGround && g.vy > 455 && !g.dive && !g.claw && !g.dash) drawPlunge(c, g, g.time - recall(g).dropAt, reduce);
  if (g.dive) drawDive(c, g, reduce);

  c.save();
  if (!reduce) {
    // A blow keeps its true line and length, and squash stays within +-8% of the drawn height
    const loose = g.swing ? 0.25 : 0.7;
    c.rotate(g.tilt * (g.swing ? 0.15 : 1));
    c.scale(clamp(1 + (g.scaleX - 1) * loose, 0.92, 1.08), clamp(1 + (g.scaleY - 1) * loose, 0.92, 1.08));
  }
  drawBody(c, g, a, m, pose, age, reduce, flashScale);
  c.restore();

  if (g.claiming?.chest) drawClaim(c, g, reduce, a);
  if (g.time - m.ateAt < 0.32) drawFed(c, g.time - m.ateAt);
  if (g.time - m.wonAt < 0.2) {
    c.scale(g.face, 1);
    drawParryWon(c, g.time - m.wonAt);
    c.scale(g.face, 1);
  }
  drawHaki(c, since, true, reduce);
  c.restore();
}
/** Last aboard, he lands on the bow and throws a fist at the open sea. */
export function drawHeroAboard(c: Pen, g: Run, reduce: boolean) {
  const age = sceneTime(g) - heroGo - FLIGHT;
  if (!g.ending || age < 0) return;
  const [x, y] = seat(g, 6);
  const k = deckScale(g);
  if (age < 0.17) action(c, "vault", age < 0.1 ? 14 : 15, x, y, 83 * k);
  else {
    // The hand is inked into the victory cels, including the overshoot.
    const frame = reduce ? 15 : 12 + Math.min(3, Math.floor((age - 0.17) * 11));
    action(c, "rise", frame, x, y, (frame === 15 ? 93 : 84) * k);
  }
}
/** The simulation may have stopped mid-swing or stride. Only the idle loop runs here. */
export function drawListeningHero(c: Pen, g: Run, a: PrisonArt & StoryProps, t: number, dir: number) {
  const pose = restingPose(g, t, (sheet, index, height) => ({ sheet, index, height, dir, lift: 0, shift: 0, angle: 0 }));
  const image = sheetOf(a, pose.sheet);
  if (!loaded(image)) {
    drawHero(c, g, a, t, true);
    return;
  }
  c.save();
  c.translate(g.x, g.y);
  c.scale(dir, 1);
  c.save();
  c.globalAlpha = 0.62;
  c.fillStyle = "#090612";
  c.beginPath();
  c.ellipse(0, -1, 22, 4.5, 0, 0, TAU);
  c.fill();
  c.restore();
  drawPlain(c, image, pose);
  c.restore();
}

function drawPlain(c: Pen, image: HTMLImageElement, pose: Pose) {
  // Breathing changes his height by a hair every frame. The drawing is inked once and resized
  const k = pose.height / 74, half = (heroCels[pose.sheet][pose.index][2] * 74) / heroCels[pose.sheet][pose.index][3] / 2 + 3;
  c.translate(0, -pose.lift);
  if (pose.angle) c.translate(0, -pose.height / 2), c.rotate(pose.angle), c.translate(0, pose.height / 2);
  c.translate(pose.shift, 0);
  c.scale(k, k);
  asOne(c, [-half, -77, half, 3], HERO, (q) => paintCel(q, steady(image), 1, { ...pose, height: 74, lift: 0, shift: 0, angle: 0 }, 0), 1, `hero:${image.src}:${pose.index}`);
}

function drawBody(c: Pen, g: Run, a: PrisonArt, m: Mem, pose: Pose, age: number, reduce: boolean, flashScale = 1) {
  c.scale(pose.dir, 1);
  const free = !g.hurt && g.time - m.wonAt >= 0.2;
  const fat = balloonSheet();
  if (g.parry && free && !g.swing && fat && loaded(fat)) {
    // In with a gulp, a wobble while it holds, and out again
    const u = g.time - m.parryAt, i = Math.floor(u * 60 + 0.01), frame = g.parry < 0.034 ? 5 : [1, 1, 2, 2, 3, 3, 4, 4][i] ?? 2;
    return asOne(c, [-90, -124, 90, 20], HERO, (q) => drawBalloon(q, fat, frame), 1);
  }
  // Fresh from a blow he flickers between two flat tones, never through
  const hit = g.time - m.hurtAt;
  const flat = flashScale >= 0.25 ? (hit < 0.034 ? "#f5efe2" : hit < 0.084 ? "#0b0716" : "") : "";
  if (g.charge > 0.24 && pose.sheet === "power" && !reduce) c.translate(Math.sin(g.time * 95) * 0.7 * unit(g.charge), 0);
  const striking = g.swing > 0 && free && !g.dash && !g.claw && !g.soar && !g.dive;
  if (striking) return drawStrike(c, g, a, pose, age, reduce);
  if (g.flurry > 0 && free && pose.sheet === "reach") return drawGatling(c, g, a, pose, reduce);
  const out = pose.sheet === "reach" && giant(g);
  if (out && loaded(sheetOf(a, "reach"))) return asOne(c, [-90, -120, 90, 12], HERO, (q) => paintTorso(q, steady(sheetOf(a, "reach")!), pose as Stretch), 1);
  {
    if (flat && !reduce && plain(pose)) {
      c.scale(pose.dir, 1);
      shadowOf(c, a, pose, flat);
      c.scale(pose.dir, 1);
    } else {
      const image = sheetOf(a, pose.sheet);
      c.save();
      if (loaded(image)) {
        if (plain(pose)) {
          drawPlain(c, image, pose);
        } else {
          const reach = reachNow(g, age), up = pose.sheet === "vertical", tall = up ? Math.max(100, reach + 50) : 112;
          const bounds: [number, number, number, number] = up ? [-60, -tall, 60, tall] : [-80, -tall, Math.max(90, reach + 30), 12];
          asOne(c, bounds, HERO, (q) => {
            paintCel(q, steady(image), 1, pose, reach);
            if (flat && !reduce) {
              q.save();
              q.globalCompositeOperation = "source-atop";
              q.fillStyle = flat;
              q.fillRect(bounds[0], bounds[1], bounds[2] - bounds[0], bounds[3] - bounds[1]);
              q.restore();
            }
          }, 1);
        }
      }
      c.restore();
    }
  }
  const safe = free && hit > 0.22 && ((hit < 1.3 && g.invuln > 0) || (g.grace > 0 && g.grace < GRACE)) && (reduce || Math.floor(hit * 9) % 2 > 0);
  if ((g.dash && g.untouchable) || safe) {
    c.save();
    c.globalAlpha = safe ? 0.32 : 0.5;
    c.scale(pose.dir, 1);
    shadowOf(c, a, pose, tone(g.fruit.color, 0.75));
    c.restore();
  }
  if (g.charge > 0.24 && pose.sheet === "power") drawCharge(c, g, m, reduce);
  if (g.focus && free) drawMeal(c, g, a, reduce);
}

// ---------------------------------------------------------------- impacts
/** Two touches of frost or two embers: the third one does something, so the count is on the foe. */
function drawMarks(c: Pen, g: Run) {
  for (const e of g.enemies) {
    if (e.hp <= 0 || (!e.chill && !e.embers) || Math.abs(e.x - g.x) > 1100) continue;
    const { w, h } = bodies[e.kind], i = Math.floor(g.time * 14) % 4;
    c.save();
    c.translate(e.x, e.y);
    for (let k = 0; k < Math.min(2, Math.max(e.chill, e.embers)); k++) {
      c.save();
      c.translate((k ? -1 : 1) * w * 0.6, k ? -h * 0.45 : -h * 0.78);
      if (e.chill) stamp(c, cel(`frost-${k}`, [-20, -24, 20, 12], (p) => { for (const q of [-1, 0, 1]) crystal(p, q * 6, 4, -Math.PI / 2 + q * 0.6, 17 - Math.abs(q) * 5, 3.6, 1.3); }));
      else stamp(c, cel(`ember-${i}`, [-16, -34, 16, 8], (p) => fire(p, [[0, 3, -Math.PI / 2, 27 + (i % 2) * 4, 7.5, (i - 1.5) * 4], [-5, 2, -Math.PI / 2 - 0.4, 14, 4, 3], [5, 2, -Math.PI / 2 + 0.4, 15, 4, -3]], fires.red, 1.3)));
      c.restore();
    }
    c.restore();
  }
}

const SPARKS = 6;
/** A blow lands: a hard star thrown the way the blow was going, then only its needles. */
const marks = new WeakMap<object, { at: number; art: boolean }>();
export function drawSparks(c: Pen, g: Run) {
  drawEndings(c, g);
  drawMarks(c, g);
  // A technique is its own spectacle, so its hits are marked in its own colour and at half the size
  const art = (g.strong && g.time - g.lastStrike < 0.6) || g.flurry > 0 || g.time - g.lastCast < 1.4;
  for (const s of g.sparks) {
    // Hit-stop would hold the star over the blow, so stars run on real time
    let mark = marks.get(s);
    if (!mark) marks.set(s, (mark = { at: g.clock, art: art && s.color !== WON }));
    const i = Math.max(Math.floor((g.clock - mark.at) * (mark.art ? 60 : 40)), Math.floor((1 - s.life / SPARK) * SPARKS), 0);
    if (i >= SPARKS) continue;
    const size = s.size * (mark.art ? 0.5 : 1), color = mark.art ? tone(crests[g.crest].color, 0.35) : s.color;
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.angle);
    c.scale(size, size);
    stamp(c, cel(`spark-${color}-${i}`, [-74, -66, 116, 66], (p) => {
      const u = i / SPARKS, w = 1 - u, out = 1 - (1 - u) ** 2, edge = tone(color, -0.72);
      if (i < 3) {
        const k = [1, 0.9, 0.62][i];
        paint(p, path((q) => { star(q, 40 * k, 34 * k, 9, 0.44, 3 + i); lick(q, 0, 0, 0, 84 * k, 9 * k, 0, 0.1); lick(q, 0, 0, Math.PI, 50 * k, 7 * k, 0, 0.1); }), color, 1.8, "", edge);
        p.fillStyle = "#ffffff";
        p.fill(path((q) => { star(q, 23 * k, 19 * k, 7, 0.5, 6 + i); lick(q, 0, 0, 0, 58 * k, 4 * k, 0, 0.1); }));
      }
      paint(p, path((q) => {
        for (let k = 0; k < 9; k++) {
          // Most of the force goes on through
          const a = (k / 8 - 0.5) * (k % 3 ? 2.1 : 5), d = 20 + 44 * out;
          lick(q, Math.cos(a) * d, Math.sin(a) * d * 0.8, a, (22 + rnd(k) * 34) * w, 3.6 * w + 0.3, 0, 0.3);
        }
      }), "#fffdf2", 0, color);
    }));
    c.restore();
  }
}

const RINGS = 12;
const ringPaths: Path2D[] = [];
/** A shock front of radius 1 that thins from the back and tears into pieces. */
function ringPath(i: number, wide: boolean) {
  // A great ring keeps a thin edge instead of growing slabs
  const thick = wide ? 0.055 : 0.15;
  return (ringPaths[wide ? i + RINGS : i] ??= path((p) => {
    const u = i / RINGS;
    // Four torn blades of air at different distances, never a hoop
    for (let k = 0; k < 4; k++) {
      const a = k * 1.75 + rnd(k + 5) * 0.8, d = 0.72 + rnd(k + 2) * 0.36, arc = path((q) => crescent(q, d, d * 0.8, 0, 1.75 - u * (0.7 + rnd(k) * 0.5), thick * (1 - u) * (0.7 + rnd(k + 9) * 0.6), 1.6));
      p.addPath(arc, new DOMMatrix().rotate((a * 180) / Math.PI));
      lick(p, Math.cos(a + 0.6) * d, Math.sin(a + 0.6) * d, a + 0.6, 0.5 * (1 - u) * (0.5 + rnd(k)), thick * 0.25 * (1 - u) + 0.002);
    }
  }));
}
/** Shock rings that open where a blow or a landing sends its force. */
export function drawRings(c: Pen, g: Run) {
  for (const f of g.fx) {
    const u = unit(1 - f.life / 0.34), i = Math.min(RINGS - 1, Math.floor(u * RINGS));
    const r = f.radius * (0.25 + 0.75 * (1 - (1 - u) ** 3));
    c.save();
    c.translate(f.x, f.y);
    c.rotate(f.radius);
    c.scale(r, r);
    c.fillStyle = f.color;
    c.fill(ringPath(i, f.radius > 150));
    c.scale(0.965, 0.965);
    c.fillStyle = "#fffdf2";
    c.globalAlpha = 0.8;
    c.fill(ringPath(Math.min(RINGS - 1, i + 3), f.radius > 150));
    c.restore();
  }
}
