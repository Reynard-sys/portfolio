import { bodies, helpless, moveOf, stagger, type Foe } from "./foes";
import { strikeShots, type Bolt } from "./shots";
import type { Run } from "./run";
import type { Crest } from "./world";

/**
 * How each crest fights. The strike is the same button everywhere, but the reach, rhythm,
 * finisher, charged art and cast come from whoever ate that fruit.
 */
type Style = {
  /** Worth of each blow in the three-hit string, in strikes. */
  string: readonly [number, number, number];
  /** How much further the finisher goes. */
  finish: number;
  strong: string;
  cast: string;
};
export const styles: Record<Crest, Style> = {
  Rubber: { string: [1, 1, 1.6], finish: 1.2, strong: "Gigant Pistol", cast: "Gatling" },
  Leopard: { string: [0.78, 0.78, 1.3], finish: 1.3, strong: "Rokuogan", cast: "Kamisori" },
  Light: { string: [0.66, 0.66, 0.95], finish: 1, strong: "Light-speed Kick", cast: "Yasakani no Magatama" },
  Ice: { string: [0.95, 0.95, 1.2], finish: 1.1, strong: "Ice Partisan", cast: "Pheasant Beak" },
  "Gear 5": { string: [1.15, 1.15, 1.75], finish: 1.15, strong: "Dawn Whip", cast: "Dawn Gigant" },
  Flame: { string: [0.9, 0.9, 1.1], finish: 1.05, strong: "Hibashira", cast: "Hiken" },
  Dark: { string: [1.16, 1.16, 1.7], finish: 1, strong: "Kurouzu", cast: "Black Hole" },
};

/** Down and up take a body's width, forward takes its height. */
function hits(g: Run, e: Foe) {
  const { w, h } = bodies[e.kind];
  const reach = g.reach * (g.combo === 2 && !g.strong ? styles[g.crest].finish : 1);
  const top = e.y - h;
  if (g.aim > 0) return Math.abs(e.x - g.x) < 38 + w && top < g.y + reach - 26 && e.y > g.y - 24;
  if (g.aim < 0) return Math.abs(e.x - g.x) < 44 + w && e.y > g.y - Math.max(reach, 104) - 46 && top < g.y - 24;
  const near = (e.x - g.x) * g.strike - w;
  // Dawn Whip goes all the way round
  const behind = g.strong && g.crest === "Gear 5" ? -reach : -26 - w * 2;
  return near < reach && near > behind && top < g.y - 6 && e.y > g.y - 74;
}

/** The live frames of a strike. */
export function stepStrike(g: Run) {
  const down = g.aim > 0;
  const { string } = styles[g.crest];
  const reach = g.reach;
  strikeShots(g, down || g.aim < 0 ? g.x - 40 : g.strike > 0 ? g.x - 10 : g.x - reach, g.aim < 0 ? g.y - reach - 40 : down ? g.y - 20 : g.y - 74,
    down || g.aim < 0 ? g.x + 40 : g.strike > 0 ? g.x + reach : g.x + 10, down ? g.y + reach - 20 : g.aim < 0 ? g.y - 30 : g.y - 4);
  for (const e of g.enemies) {
    if (g.struck.has(e) || e.hp <= 0 || e.act === "dying" || !hits(g, e)) continue;
    g.struck.add(e);
    const front = e.face === -g.strike;
    const move = moveOf(e);
    // Coming up at him blade first, it is nothing to land on
    if (down && e.act === "swat" && (e.beat === "live" || e.y < e.base.y - 2)) {
      g.cue("guard");
      g.sparks.push({ x: g.x, y: g.y + 20, angle: Math.PI / 2, color: "#ffe9a8", life: 0.16, size: 1.1 });
      continue;
    }
    const shield = e.kind === "shield" && !helpless(e) && e.act !== "turn" && !(move && e.beat === "rest");
    const armour = shield || (move?.guard && e.beat !== "rest" && e.kind !== "shield");
    if (armour && !(down && e.kind !== "venom" && e.kind !== "demon") && (front || e.kind === "venom" || e.kind === "demon")) {
      if (g.strong && !e.boss) stagger(e, g, 1.2);
      else {
        // Steel on fist: no harm done, but you feel it
        g.cue("guard");
        g.vx = -g.strike * 300;
        g.recoil = 0.1;
        g.freeze = Math.max(g.freeze, 4);
        g.sparks.push({ x: g.x + g.strike * 46, y: g.y - 38, angle: g.strike > 0 ? 0 : Math.PI, color: "#ffe9a8", life: 0.16, size: 1.1 });
        if (down && !g.onGround && !g.pogoed) {
          g.bounce(0.9, "foe", e.x, e.y - 60);
          if (e.boss) g.hops++;
        }
        continue;
      }
    }
    const frozen = e.frozen > 0 && (g.strong || g.combo === 2 || g.lunge);
    const blow = (g.lunge ? (g.crest === "Light" ? 2.2 : 1.45) : 1) * (frozen ? 2 : 1) * (g.strong ? (g.crest === "Leopard" ? (g.time - g.lastCast < 0.3 ? 2.2 : 3) : g.crest === "Dark" ? 2.8 : 2.2) : g.aim ? 1 : string[g.combo]);
    if (frozen) shatter(g, e);
    g.hit(e, g.power * blow, true, g.aim ? Math.sign(e.x - g.x) || g.face : g.strike);
    if (down && !g.onGround) {
      const top = e.y - bodies[e.kind].h * 0.7;
      if (!g.pogoed) {
        g.bounce(g.crest === "Dark" ? 0.86 : 1, "foe", e.x, top);
        if (e.boss && !helpless(e)) g.hops++;
      }
      // Frost holds for a breath where the foot came down
      if (g.crest === "Ice" && !g.platforms.some((p) => p.kind === "ice" && Math.abs(p.x + p.w / 2 - g.x) < 80))
        g.platforms.push({ x: g.x - 46, y: g.y + 6, w: 92, h: 28, kind: "ice", style: "crystal", timer: 0.9 });
    } else if (!g.aim && !g.dash && !g.lunge && g.crest !== "Leopard") {
      // A blow that lands pushes back, so spacing resets by itself
      g.vx = -g.strike * (g.crest === "Dark" ? 90 : 160);
      g.recoil = 0.06;
    }
  }
}

const art = (g: Run, kind: Bolt["kind"], o: Partial<Bolt> & { x: number; y: number }) =>
  g.shoot({ kind, dx: 0, dy: 0, r: 24, color: g.fruit.color, life: 0.5, friendly: true, parry: false, ...o });

/** What a charged strike does beyond the blow itself. */
export function strongArt(g: Run) {
  const f = g.face;
  const y = g.y - 36;
  g.addTrauma(0.22);
  if (g.crest === "Rubber") {
    // The whole body follows the fist to its target
    g.recoil = 0.13;
    g.vx = f * 820;
  } else if (g.crest === "Flame") {
    // The pillar comes up under the third step in front of him
    for (let i = 0; i < 3; i++)
      art(g, "pillar", { x: g.x + f * (74 + i * 72), y: g.y - 70, r: 30, h: 80, life: 0.62, delay: 0.05 + i * 0.09, power: 1.1, pierce: true, fire: true });
  } else if (g.crest === "Ice") {
    // Three spears to cover the fan, one wound for each foe they find
    const hit = new Set<Foe>();
    for (let i = -1; i <= 1; i++)
      art(g, "partisan", { hit, x: g.x + f * 30, y: y + i * 8, dx: f * 760, dy: i * 150, r: 15, life: 0.7, power: 0.95 });
  } else if (g.crest === "Light") {
    // The flash arrives first, and the blast a moment behind it
    art(g, "beam", { x: g.x + f * 170, y, r: 74, h: 60, life: 0.36, delay: 0.13, power: 1.9, pierce: true });
  } else if (g.crest === "Dark") {
    for (const e of g.enemies) {
      const near = (e.x - g.x) * f;
      if (near > 0 && near < 340 && Math.abs(e.y - g.y) < 120 && !e.boss) {
        e.x = g.x + f * 62;
        stagger(e, g, 0.7);
      }
    }
    art(g, "vortex", { x: g.x + f * 60, y, r: 52, h: 40, life: 0.24, power: 0, pierce: true });
  } else if (g.crest === "Gear 5") {
    g.squash(1.3, 0.8);
  } else if (g.crest === "Leopard") {
    g.vx = f * 260;
    g.recoil = 0.05;
    g.freeze = Math.max(g.freeze, 2);
  }
}

/** The finisher of a string, for the crests whose finisher leaves the hand. */
export function finishArt(g: Run) {
  if (g.crest === "Leopard" && g.fury >= 3)
    art(g, "crescent", { x: g.x + g.face * 40, y: g.y - 36, dx: g.face * 720, r: 20, h: 30, life: 0.42, power: 0.8 });
}
/** Down-strikes that leave something behind. */
export function dropArt(g: Run) {
  // Fire holds him up for a moment
  if (g.crest === "Flame" && !g.onGround && g.vy > -200) g.vy = Math.min(g.vy, -150);
  if (g.crest === "Dark" && !g.onGround) art(g, "vortex", { x: g.x, y: g.y + 40, r: 60, h: 40, life: 0.34, power: 0.35, pierce: true });
  if (g.crest === "Flame" && g.bolts.filter((b) => b.kind === "firefly").length < 6)
    for (const s of [-1, 1]) art(g, "firefly", { x: g.x + s * 20, y: g.y, dx: s * 110, dy: 60, grav: 240, r: 14, life: 0.9, power: 0.45, fire: true });
  if (g.crest === "Leopard") art(g, "crescent", { x: g.x, y: g.y + 20, dy: 620, dx: g.face * 60, r: 24, h: 16, life: 0.3, power: 0.55 });
}

export function castArt(g: Run, aim: number) {
  const f = g.face;
  const y = g.y - 36;
  g.haki -= 3;
  g.skillFlash = 0.3;
  g.lastCast = g.time;
  // A technique is a commitment
  g.cool = Math.max(g.cool, 0.34);
  if (aim < 0 && g.has("Burst")) {
    // Conqueror's Haki needs no target
    g.ring(g.x, y, "#ffda78", 300);
    g.addTrauma(0.7);
    g.hitStop(6);
    g.burstAt = g.time;
    g.burstClock = g.clock;
    g.spawnBurst(g.x, y, 26, "#2a0a18", { speed: 420, up: 60, kind: "silk", gravity: 60 });
    g.cue("slam");
    for (const b of g.bolts) if (!b.friendly && b.kind !== "pool" && Math.hypot(b.x - g.x, b.y - g.y) < 320) b.life = 0;
    for (const e of g.enemies)
      if (Math.hypot(e.x - g.x, e.y - g.y) < 300) {
        g.hit(e, g.power * (e.boss ? 0.5 : 1.6));
        if (e.hp <= 0) continue;
        if (!e.boss) stagger(e, g, 1.7);
      }
    return;
  }
  g.cue("cast");
  switch (g.crest) {
    case "Ice":
      if (!g.onGround) {
        g.platforms.push({ x: g.x - 76, y: g.y + 8, w: 152, h: 28, kind: "ice", style: "crystal", timer: 4.5 });
        g.vy = -120;
        g.airDash = g.double = g.airClaw = true;
        g.ring(g.x, g.y + 8, "#83e6ff", 90);
        g.spawnBurst(g.x, g.y + 10, 14, "#d5f7ff", { speed: 260, up: 40, kind: "spark" });
        return;
      }
      art(g, "bird", { x: g.x + f * 50, y: y - 8, dx: f * 560, r: 46, h: 40, life: 0.95, power: 3, pierce: true });
      break;
    case "Flame":
      art(g, "hiken", { x: g.x + f * 46, y, dx: f * 860, r: 40, h: 34, life: 0.62, power: 3, pierce: true, fire: true });
      if (!g.onGround) {
        g.vx = -f * 240;
        g.vy = -260;
      } else g.vx = -f * 260;
      g.recoil = 0.14;
      break;
    case "Light":
      for (let i = 0; i < 9; i++)
        art(g, "magatama", { x: g.x + f * 26, y: y - 6, dx: f * (640 + (i % 3) * 90), dy: (i - 4) * 58, r: 10, life: 0.62, delay: i * 0.028, power: 0.5 });
      break;
    case "Dark":
      // The dark opens, swallows, then gives everything back at once
      art(g, "vortex", { x: g.x + f * 90, y: g.y - 4, r: 150, h: 90, life: 0.72, power: 0.6, pierce: true });
      art(g, "debris", { x: g.x + f * 90, y: g.y - 60, r: 130, h: 110, life: 0.96, delay: 0.7, power: 2.9, pierce: true });
      break;
    case "Leopard":
      g.vx = f * 880;
      g.vy = g.onGround ? -120 : -160;
      g.kick = 0.24;
      g.invuln = Math.max(g.invuln, 0.16);
      g.strikeNow(0, true);
      g.cool = Math.max(g.cool, 0.46);
      break;
    case "Gear 5":
      // It swells for a moment before it goes anywhere
      art(g, "fist", { x: g.x + f * 96, y: y - 26, dx: f * 660, r: 86, h: 78, life: 0.86, delay: 0.3, power: 3.6, pierce: true });
      g.vx = -f * 200;
      g.recoil = 0.1;
      break;
    default:
      g.flurry = 0.56;
      g.cool = Math.max(g.cool, 0.6);
      g.struck.clear();
  }
}

/** Gatling: feet planted, both arms a blur. */
export function stepFlurry(g: Run) {
  if (g.flurry <= 0) return;
  g.flurry = Math.max(0, g.flurry - 1 / 60);
  g.vx *= 0.7;
  if (!g.onGround) g.vy = Math.min(g.vy, 40);
  if (g.tickCount % 4) return;
  g.cue("slash");
  g.spawnBurst(g.x + g.face * (90 + Math.random() * 40), g.y - 20 - Math.random() * 40, 2, "#fff1d6", { speed: 160, up: 0, kind: "spark", life: 0.2 });
  for (const e of g.enemies) {
    const { w, h } = bodies[e.kind];
    const near = (e.x - g.x) * g.face - w;
    if (near < 138 && near > -30 && e.y - h < g.y - 6 && e.y > g.y - 82) g.hit(e, g.power * 0.4, false, g.face, true);
  }
}

/** Black Hole drags whatever is loose toward it. */
export function stepVortex(g: Run) {
  for (const b of g.bolts) {
    if (b.kind !== "vortex" || !b.friendly || b.r < 100) continue;
    for (const e of g.enemies)
      if (!e.boss && Math.abs(e.x - b.x) < b.r + 110 && Math.abs(e.y - g.y) < 140) e.x += (b.x - e.x) * 0.08;
    for (const o of g.bolts) if (o.eaten) {
      // Round and down the drain
      const dx = b.x - o.x;
      const dy = b.y - 30 - o.y;
      const far = Math.hypot(dx, dy) || 1;
      if (far < 26) o.life = 0;
      o.dx = (dx / far) * 520 - (dy / far) * 210;
      o.dy = (dy / far) * 520 + (dx / far) * 210;
    } else if (!o.friendly && !o.pool && Math.hypot(o.x - b.x, o.y - b.y) < b.r + 40 && o.life > 0) {
        // Everything it swallows comes back with interest
        Object.assign(o, { eaten: true, friendly: true, pierce: true, power: 0, grav: 0, life: 0.5 });
        const blast = g.bolts.find((d) => d.kind === "debris" && d.friendly && d.age < d.delay);
        if (blast) blast.power = Math.min(5, blast.power + 0.5);
      }
  }
}

/** What a bare-handed blow leaves on the one it lands on. */
export function touch(g: Run, e: Foe) {
  if (g.crest === "Ice") {
    e.slow = e.boss ? 1.5 : 2;
    if (e.frozen > 0) return;
    if (++e.chill < 3) return;
    e.chill = 0;
    if (e.boss) {
      e.hp -= g.power * 0.45;
      if (!helpless(e)) e.poise += 2;
      g.cue("crystal");
      g.spawnBurst(e.x, e.y - bodies[e.kind].h * 0.5, 6, "#d9f8ff", { speed: 180, up: 50, kind: "spark" });
      return;
    }
    e.frozen = 1.3;
    stagger(e, g, 1.3);
    g.cue("crystal");
    g.spawnBurst(e.x, e.y - 30, 14, "#d9f8ff", { speed: 200, up: 50, kind: "spark" });
  } else if (g.crest === "Flame") {
    e.burn = Math.max(e.burn, 1.6);
    if (++e.embers < 3) return;
    e.embers = 0;
    // Three sparks make a fire
    const y = e.y - bodies[e.kind].h * 0.5;
    g.ring(e.x, y, "#ff9a3c", 120);
    g.spawnBurst(e.x, y, 18, "#ffb04a", { speed: 330, up: 90, size: 5, kind: "ember", gravity: -40, life: 0.5 });
    g.cue("cast");
    for (const o of g.enemies) if (Math.hypot(o.x - e.x, o.y - e.y) < 116) g.hit(o, g.power * (o.boss ? 0.35 : 0.9));
  }
}

function shatter(g: Run, e: Foe) {
  e.frozen = 0;
  e.chill = 0;
  g.hitStop(6);
  g.addTrauma(0.35);
  g.cue("crystal");
  g.ring(e.x, e.y - 34, "#c9f6ff", 130);
  g.spawnBurst(e.x, e.y - 34, 26, "#e4fbff", { speed: 420, up: 90, size: 6, kind: "spark", life: 0.6 });
}

/** Frost thaws, and in Gear 5 a guard sent flying is as good as a fist. */
export function stepTouch(g: Run) {
  for (const e of g.enemies) {
    if (e.frozen > 0) e.frozen = Math.max(0, e.frozen - 1 / 60);
    if (g.crest !== "Gear 5" || Math.abs(e.launch) < 200) continue;
    for (const o of g.enemies) {
      if (o === e || o.hp <= 0 || g.time - o.hitAt < 0.3 || Math.abs(o.x - e.x) > bodies[o.kind].w + bodies[e.kind].w || Math.abs(o.y - e.y) > 60) continue;
      g.hit(o, g.power, false, Math.sign(e.launch));
      g.cue("clink");
    }
  }
}
