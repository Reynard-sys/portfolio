import { bossMovePose, isAntiPogoMove, isMoveParryable, CLEAVE_STEP, cleaveReach, lungeSpeed, lungeTime } from "./bosses";
import { cel, joint } from "./cel";
import { chargeArt, edgeArt, groundBurst, trail } from "./signatures";
import type { AntiPogoTell, GroundCrack, BossConfig, BossId, Enemy, Escape } from "./engine";

type Pen = CanvasRenderingContext2D;
const white = "#fffde9";
const ink = "#0b1022";
const tau = Math.PI * 2;
const sat = (x: number) => Math.max(0, Math.min(1, x));

export const DANGER_COLORS = {
  heavy: { color: "#ff3b5c", core: "#ffd966", halo: "#ff3b5c44" },
  antiPogo: { color: "#b84dff", core: "#64f6ff", halo: "#9c3dff48" },
  climax: { color: "#fffef2", core: "#ffe054", halo: "#fff2a888" },
} as const;

export function dangerTier(g: Escape, e: Enemy, cfg: BossConfig) {
  const move = g.bossMove;
  if (e.windup > 0 && e.windup <= 0.15 && isMoveParryable(move)) return DANGER_COLORS.climax;
  if (isAntiPogoMove(move) || move === "volcanicUppercut" || move === "poleVaultCrescent" ||
    move === "heliLancer" || (move === "perchPounce" && g.bossSubPhase === 0)) return DANGER_COLORS.antiPogo;
  if (cfg.movesByPhase[g.bossLastPhase]?.some(entry => entry.move === move && entry.heavy)) return DANGER_COLORS.heavy;
  return null;
}

export type Glint = {
  progress: number; color: string; core: string; climax: boolean; trail: boolean; eye: string;
};

// Called inside the head joint so the same vertices follow the jaw tilt and facing.
export function eyeGlint(c: Pen, x: number, y: number, glint: Glint | null, t: number, phase: number) {
  if (!glint) return;
  const { progress, color, core, climax, trail, eye } = glint;
  joint(c, x, y, progress > .4 && !climax ? Math.sin(t * 18) * .14 : 0);
  if (phase > 1 || trail) {
    if (phase === 3 || trail || Math.sin(t * 5) > .6) {
      c.save();
      c.scale(trail ? 1.55 : 1, .8 + .18 * Math.sin(t * 12));
      cel(c, eye, "M1 1 Q-7 -4 -18 -3 L-11 -1 L-15 0 Q-8 -1 1 2Z", 0);
      cel(c, white, "M0 0 Q-5 -2 -13 -2 L-4 0Z", 0);
      c.restore();
    }
    cel(c, eye, "M-7 -2 L6 0 L-1 3Z", .7);
    cel(c, white, "M-3 -1 L4 0 L0 1.6Z", 0);
  }
  if (progress > 0 || climax) {
    c.scale(climax ? 1.65 : .55 + .68 * progress, climax ? 1.4 : .9);
    cel(c, climax ? core : color, "M-15 0 L-2 -1.6 L0 -6 L1 -2 L12 0 L2 1 L0 5 L-2 1Z", .65);
    cel(c, white, "M-10 0 L-1 -1 L0 -4 L1 -1 L9 0 L1 1 L0 3 L-1 1Z", 0);
  }
  c.restore();
}

export function drawHakiArcs(c: Pen, x: number, y: number, scale: number, t: number, color: string, count: number, reduce: boolean) {
  const step = reduce ? 0 : Math.floor(t * 14);
  joint(c, x, y);
  c.scale(scale, scale);
  c.lineJoin = "bevel";
  for (let i = 0; i < (reduce ? Math.min(2, count) : count); i++) {
    const r = 54 + ((step + i * 7) % 3) * 18;
    const k = (step + i) % 2 ? -1 : 1;
    joint(c, 0, 0, step * 1.9 + i * 2.37 - .5);
    c.beginPath();
    c.moveTo(24, 0);
    c.lineTo(r * .66, 9 * k);
    c.lineTo(r * .59, -4 * k);
    c.lineTo(r * .86, 2 * k);
    c.lineTo(r, -12 * k);
    c.strokeStyle = "#090614";
    c.lineWidth = 5.5;
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = 2.6;
    c.stroke();
    if (i % 2 === 0) {
      c.strokeStyle = white;
      c.lineWidth = 1.1;
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}

export function drawGroundCracks(c: Pen, cracks: readonly GroundCrack[]) {
  for (const f of cracks) {
    const life = sat((f.maxAge - f.age) / .55);
    if (!life) continue;
    joint(c, f.x, f.y);
    c.scale(life, .28 * life);
    c.globalAlpha *= life;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6 + f.seed;
      const kink = Math.sin(f.seed * 47 + i * 13) * 13;
      const r = f.radius * (.87 + .13 * Math.cos(i + f.seed));
      c.save();
      c.rotate(a);
      c.moveTo(0, 0);
      c.lineTo(r * .29, kink);
      c.lineTo(r * .43, -kink);
      c.lineTo(r * .8, kink * .4);
      c.lineTo(r, 0);
      c.moveTo(r * .43, -kink);
      c.lineTo(r * .5, -kink - 12);
      c.lineTo(r * .68, -kink - 16);
      c.restore();
    }
    c.strokeStyle = ink;
    c.lineWidth = 1.5 + life * 2;
    c.stroke();
    if (f.age < .7) {
      c.globalAlpha *= 1 - f.age / .7;
      c.strokeStyle = f.color;
      c.lineWidth = 1.4;
      c.stroke();
    }
    c.restore();
  }
}

export function drawUpwardStrike(c: Pen, rx: number, ry: number, p: number, reduce: boolean) {
  const size = reduce ? .7 : 1 - p * p;
  if (size <= 0) return;
  c.save();
  c.scale(rx / 86, ry / 86);
  for (let i = 0; i < 4; i++) {
    const r = 86 - i * size * 2;
    const width = (i === 0 ? 24 : i === 1 ? 19 : i === 2 ? 12 : 5) * size;
    c.fillStyle = i === 0 ? ink : i === 1 ? DANGER_COLORS.antiPogo.color : i === 2 ? DANGER_COLORS.antiPogo.core : white;
    c.beginPath();
    c.arc(0, 0, r, -2.88, -.26);
    c.quadraticCurveTo(0, -2 * (r - width) + r * .26, -r * .966, -r * .259);
    c.fill();
  }
  if (!reduce) for (let i = -2; i <= 2; i++) {
    shard(c, i * 28, -77 + i * i * 5 - p * 34, i * 9 * size, -32 * size, 3 * size, i % 2 ? "#b84dff" : "#64f6ff");
  }
  c.restore();
}

export function drawAntiPogoTell(c: Pen, tell: AntiPogoTell, t: number, reduce: boolean) {
  const { x, y, radius, width, height, progress, active, color, accent } = tell;
  const u = sat(progress);
  const rx = width / 2 || radius, ry = height || radius;
  joint(c, x, y);
  c.lineJoin = "round";
  if (active) {
    drawUpwardStrike(c, rx, ry, .25, reduce);
  } else {
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, -2.8, -.34);
    c.fillStyle = color + (u > .7 ? "42" : "26");
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 5;
    c.stroke();
    c.setLineDash([10, 5]);
    c.lineDashOffset = reduce ? 0 : -t * 66;
    c.strokeStyle = accent;
    c.lineWidth = 2;
    c.stroke();
    c.setLineDash([]);
    c.translate(0, -ry * .56 - (reduce ? 0 : 12 * u));
    for (let i = 0; i < 2; i++) {
      joint(c, 0, 12 + i * 10);
      cel(c, i ? color : accent, "M-16 6 L0 -6 L16 6 L13 10 L0 2 L-13 10Z", 1.8);
      c.restore();
    }
    const r = 28 - 20 * u;
    c.scale(r, r);
    cel(c, "", "M-1 0 L0 -1 L1 0 L0 1Z", 2.4 / r, accent);
    if (u > .7) cel(c, white, "M-1.6 0 L-.25 -.25 L0 -1.6 L.25 -.25 L1.6 0 L.25 .25 L0 1.6 L-.25 .25Z", 0);
  }
  c.restore();
}

function shard(c: Pen, x: number, y: number, dx: number, dy: number, r: number, color: string) {
  const k = r / (Math.hypot(dx, dy) || 1);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - dy * k, y + dx * k);
  c.lineTo(x + dx, y + dy);
  c.lineTo(x + dy * k, y - dx * k);
  c.lineTo(x - dx * 0.13, y - dy * 0.13);
  c.fill();
}

// Local +x is the direction of travel. A split wake leaves the body readable.
function wake(c: Pen, length: number, radius: number, color: string, t: number) {
  for (const s of [-1, 1]) {
    c.save();
    c.scale(1, s);
    c.fillStyle = color + "69";
    c.beginPath();
    c.moveTo(34, 0);
    c.quadraticCurveTo(17, radius * 1.2, -length * 0.92, radius * 0.82);
    c.quadraticCurveTo(-length * 0.36, radius * 0.5, -length, radius * 0.14);
    c.lineTo(-12, 0);
    c.fill();
    for (let i = 0; i < 5; i++) {
      const u = (t * 5 + i * 0.37 + s * 0.15 + 1) % 1;
      shard(
        c,
        8 - u * length * 0.45,
        radius * (0.17 + i * 0.18),
        -length * (0.34 + u * 0.44),
        4,
        (1 - u) * 4 + 0.5,
        i % 2 ? white : color,
      );
    }
    c.restore();
  }
}

export function drawBossTell(c: Pen, g: Escape, e: Enemy, cfg: BossConfig, reduce: boolean) {
  const arena = g.activeArena;
  if (!arena || e.frozen > 0 || e.stagger > 0 || g.arenaState !== "locked") return;
  const tier = e.windup > 0 ? dangerTier(g, e, cfg) : null;
  const color = tier?.color ?? (cfg.id === "magellan" && g.phase === 3 ? "#ff4969" : cfg.accent);
  const core = tier?.core ?? white;
  const move = g.bossMove;
  const poseBucket = bossMovePose(move);
  const dive =
    move === "perchPounce" ||
    move === "anvilFlop" ||
    move === "perchPounceManticore" ||
    move === "mirageTwinDive" ||
    move === "mirageChorus" ||
    move === "seismicVault" ||
    move === "heliLancer";
  const lock = dive && g.bossSubPhase === 1;
  const falling = dive && g.bossSubPhase === 2;
  const u = reduce ? 0.8 : sat(1 - (lock ? g.bossTimer : e.windup) / Math.max(0.05, g.bossWindupDuration));
  const t = reduce ? 0 : g.local;
  const floor = arena.floorY;
  const mid = e.y - 27 * cfg.scale;
  c.save();

  // Ground shadow stays behind on takeoff. It tightens on approach.
  c.fillStyle = "#040519a8";
  c.beginPath();
  c.ellipse(e.x, floor - 2, 15 + cfg.scale * 21 * sat(1 - (floor - e.y) / 300), 6, 0, 0, tau);
  c.fill();

  // Exposed vulnerability steam / overheat aura (guaranteed punish & Focus Heal signal!)
  if (g.bossExposed !== null && !reduce) {
    const steamCol = g.bossExposed === "overheat" ? "#ff9b54" : "#9be8ff";
    for (let i = 0; i < 4; i++) {
      const p = (t * 2.2 + i * 0.25) % 1;
      const sx = e.x + Math.sin(t * 5 + i * 2.1) * (18 * cfg.scale);
      const sy = e.y - 38 * cfg.scale - p * 46;
      c.fillStyle = steamCol + (i % 2 ? "88" : "55");
      c.beginPath();
      c.arc(sx, sy, (1 - p) * 10 + 3, 0, tau);
      c.fill();
    }
  }

  // The dedicated counter has no horizontal damage lane.
  if (isAntiPogoMove(move)) {
    c.restore();
    return;
  }

  // Blugori Wall-Anchor Pendulum chain + swing line!
  if (move === "anchorPendulum" && (g.bossSubPhase === 0 || g.bossSubPhase === 1)) {
    c.save();
    c.strokeStyle = color + "55";
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(g.bossAnchorX, g.bossAnchorY);
    c.lineTo(e.x, mid);
    c.stroke();

    c.strokeStyle = ink;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(g.bossAnchorX, g.bossAnchorY);
    c.lineTo(e.x, mid);
    c.stroke();

    c.strokeStyle = core;
    c.lineWidth = 2;
    c.setLineDash([8, 6]);
    c.beginPath();
    c.moveTo(g.bossAnchorX, g.bossAnchorY);
    c.lineTo(e.x, mid);
    c.stroke();
    c.setLineDash([]);

    // Anchor grapple spike on upper wall
    c.fillStyle = color;
    c.beginPath();
    c.arc(g.bossAnchorX, g.bossAnchorY, 8, 0, tau);
    c.fill();
    c.restore();
  }

  if ((poseBucket === "channel" && e.windup > 0) || g.bossRoar > 0) {
    const roar = g.bossRoar > 0;
    const p = reduce ? .65 : roar ? sat(1 - g.bossRoar / .95) : u;
    joint(c, e.x, e.y - 36 * cfg.scale);
    c.scale(e.dir * cfg.scale, cfg.scale);
    chargeArt(c, cfg.id, color, p, roar);
    c.restore();
  }

  // Spinning cyclone / fire-wheel wind rings (Minotaurus Kanabo Cyclone & Hannyabal Kasha Wheel)
  if (poseBucket === "spin" && e.lunge > 0 && !reduce) {
    c.save();
    c.translate(e.x, mid);
    for (let i = 0; i < 3; i++) {
      const a0 = t * 14 + i * (tau / 3);
      c.strokeStyle = i === 0 ? core : color;
      c.lineWidth = 4 - i;
      c.beginPath();
      c.ellipse(0, (i - 1) * 14, 34 * cfg.scale, 11, 0, a0, a0 + 2.4);
      c.stroke();
    }
    c.restore();
  }

  if (lock || falling) {
    const x = g.bossDiveTargetX;
    if (lock) {
      const dx = e.x - x,
        dy = e.y - floor;
      shard(c, x, floor, dx * 0.86, dy * 0.86, 24, color + "49");
      shard(c, x, floor, dx * 0.86, dy * 0.86, 1 + 2 * u, core);
    }
    const r = 21 * cfg.scale + (lock ? (1 - u) * 22 : 0);
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(x, floor - 3, r, 7, 0, 0, tau);
    c.stroke();
    for (const s of [-1, 1]) {
      shard(c, x + s * r, floor - 4, s * 8, -15 - u * 9, 3, core);
      shard(c, x, floor - 4, s * r, 0, 2, color);
    }
  }

  if (falling || ((poseBucket === "dash" || poseBucket === "spin") && e.lunge > 0)) {
    const air = falling ? 1 - g.bossTimer / Math.max(0.05, g.bossDiveDuration) : 0;
    const travel = falling ? 200 * air : (lungeTime(cfg) - Math.min(lungeTime(cfg), e.lunge)) * lungeSpeed(cfg, g.phase);
    c.translate(e.x, mid);
    c.rotate(falling ? g.bossDiveAngle : e.dir > 0 ? 0 : Math.PI);
    if (!reduce) {
      const length = Math.min(185, 48 + Math.abs(travel));
      wake(c, length, cfg.scale * 24, color, t);
      trail(c, cfg.id, color, length, t);
    }
    shard(c, 30, 0, 36, 0, 6, color);
  } else if (e.windup > 0) {
    c.translate(e.x, e.y);
    c.scale(e.dir, 1);
    if (move === "glacialBreath") {
      // Preview Garmr's sweeping frost-breath cone before active!
      c.translate(26, -38);
      c.fillStyle = color + "33";
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 340 * (0.35 + 0.65 * u), -0.22, 0.22);
      c.closePath();
      c.fill();
      shard(c, 0, 0, 320 * u, 0, 3, core);
    } else if (poseBucket === "dash" || poseBucket === "spin" || poseBucket === "cleave") {
      const run = e.dir > 0 ? arena.x + arena.w - 56 - e.x : e.x - arena.x - 56;
      const dash = poseBucket === "dash" || poseBucket === "spin";
      const range = dash ? lungeSpeed(cfg, g.phase) * lungeTime(cfg) * (e.chill > 0 ? 1 / 0.65 : 1) : CLEAVE_STEP;
      const reach = dash ? 21 * cfg.scale : cleaveReach(cfg.id);
      const len = move === "demonClaws" ? Math.round(arena.w * 0.68) : Math.min(range, run) + reach;
      c.translate(0, floor - e.y - 3);
      if (dash) {
        shard(c, 12, -4, len - 12, 0, 5, color);
        shard(c, 12, -4, u * (len - 12), 0, 2, core);
        for (let i = 0; i < 3; i++) {
          const x = 12 + (len - 12) * ((u * 0.65 + i * 0.14) % 1);
          shard(c, x, -8, -14, -13, 2.5, core);
        }
      } else {
        // A thin curved blade preview ends at the outside of the damage arc.
        c.fillStyle = tier?.halo ?? color + "4a";
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(len, 0);
        c.quadraticCurveTo(len * 0.95, -92, len * 0.21, -92);
        c.quadraticCurveTo(len * 0.82, -74, len * 0.88, -8);
        c.fill();
        shard(c, len, 0, -len, 0, 2 + u * 2, color);
        shard(c, len, 0, -6, -24 - u * 12, 2.5, core);
      }
    } else if (poseBucket === "channel") {
      // Ranged windups pull sparks inward instead of promising a ground hit.
      c.translate(27 * cfg.scale, -36 * cfg.scale);
      for (let i = 0; i < 11; i++) {
        const a = (i * tau) / 11 + u * 0.74;
        const r = 30 + (1 - u) * (44 + (i % 3) * 16);
        shard(
          c,
          Math.cos(a) * r,
          Math.sin(a) * r,
          Math.cos(a) * 23,
          Math.sin(a) * 23,
          1.5 + u * 2,
          i % 3 ? color : core,
        );
      }
    }
  }
  c.restore();
}

export function drawBossParry(c: Pen, g: Escape, e: Enemy, cfg: BossConfig, reduce: boolean) {
  const color = cfg.id === "magellan" && g.phase >= 3 ? "#ff4969" : cfg.accent;
  const t = reduce ? 0 : g.local;
  const pulse = reduce ? 1 : 0.94 + Math.sin(t * 20) * 0.06;
  const k = cfg.scale;
  c.save();
  c.translate(e.x, e.y - 32 * k);
  c.scale(e.dir * k * pulse, k * pulse);
  // Sweeping counter-guard ward arcs framing the boss without hiding its face.
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    cel(c, color + "52", "M6 -34 Q36 -20 35 0 Q36 20 6 34 Q25 18 24 0 Q25 -18 6 -34Z", 1.2, ink);
    cel(c, color, "M10 -31 Q33 -18 32 0 Q33 18 10 31 Q27 16 26 0 Q27 -16 10 -31Z", 0);
    cel(c, white, "M18 -23 Q30 -12 30 0 Q30 12 18 23 Q26 11 26 0 Q26 -11 18 -23Z", 0);
    c.restore();
  }
  // Sharp counter-glint cross at the forward guard edge.
  joint(c, 22, -4, reduce ? 0 : Math.sin(t * 14) * 0.08);
  cel(c, color, "M-18 0 L-3 -3 L0 -22 L3 -3 L18 0 L3 3 L0 22 L-3 3Z", 1.2, ink);
  cel(c, white, "M-12 0 L-2 -2 L0 -15 L2 -2 L12 0 L2 2 L0 15 L-2 2Z", 0);
  c.restore();
  c.restore();
}

export function drawCleave(c: Pen, g: Escape, e: Enemy, cfg: BossConfig, reduce: boolean) {
  const uppercut = g.bossMove === "volcanicUppercut" || g.bossMove === "fangFeint";
  const p = reduce ? 0.38 : sat(1 - (e.sweepActive ?? 0) / (uppercut ? 0.25 : 0.18));
  const color = cfg.id === "magellan" && g.phase === 3 ? "#ff4969" : cfg.accent;
  const reach = cfg.id === "magellan" ? 205 : cleaveReach(cfg.id);
  c.save();
  c.translate(e.x, e.y - 49);
  c.scale((e.dir * reach) / 152, uppercut ? -1 : 1);
  // The outside edge is at full reach on the damage frame. The tail catches up
  // and peels away as the weapon follows through.
  const thickness = 1 - p * p;
  const tail = -1.76 + 2.1 * p * p;
  const tip = .94;
  // All bands share the same elliptical blade path. Inset only the return edge.
  for (let i = 0; i < 3; i++) {
    const x = 152 - i * 2 * thickness;
    const width = (i === 0 ? 42 : i === 1 ? 16 : 6) * thickness;
    c.fillStyle = i === 0 ? color : i === 1 ? "#ffd966" : white;
    c.beginPath();
    c.ellipse(8, 0, x - 8, 61, 0, tail, tip);
    c.ellipse(8, 0, x - 8 - width, 61 - width * .54, 0, tip, tail, true);
    c.closePath();
    c.fill();
  }
  for (let i = 0; i < 4; i++) {
    const a = tail + (tip - tail) * (.06 + i * .24);
    c.strokeStyle = ink;
    c.lineWidth = Math.max(.1, 2.5 * (1 - p));
    c.beginPath();
    c.ellipse(8, 0, 144, 61, 0, a, a + .24 * thickness);
    c.stroke();
    if (i < 3) {
      const x = 8 + (144 - 42 * thickness) * Math.cos(a);
      const y = (61 - 23 * thickness) * Math.sin(a);
      shard(c, x, y, (18 * Math.cos(a) - 26 * Math.sin(a)) * thickness,
        (9 * Math.sin(a) + 16 * Math.cos(a)) * thickness, 3 * thickness, ink);
    }
  }
  edgeArt(c, cfg.id, color, p);
  if (!reduce) {
    for (let i = 0; i < 7; i++) {
      const a = i * 0.43 - 1.8;
      const d = 17 + p * (30 + (i % 3) * 20);
      shard(
        c,
        139 + Math.cos(a) * d,
        1 + Math.sin(a) * d,
        -Math.cos(a) * 24 * thickness,
        -Math.sin(a) * 22 * thickness,
        3 * thickness,
        i % 2 ? color : white,
      );
    }
  }
  c.restore();
}

export function drawSlam(c: Pen, age: number, color: string, reduce: boolean, id: BossId) {
  const p = sat(age / 0.44);
  const kick = sat(p * 2.8);
  const r = reduce ? 56 : 32 + 125 * (1 - (1 - kick) ** 3);
  c.strokeStyle = color;
  c.lineWidth = 1 + 5 * (1 - kick);
  c.beginPath();
  c.ellipse(0, -2, r, 9 * (1 - kick), 0, 0, tau);
  c.stroke();
  if (reduce) return;
  groundBurst(c, id, color, p);
  for (const s of [-1, 1]) {
    const plume = 2.1 * (1 - p) ** 1.4;
    joint(c, s * (26 + 96 * (1 - (1 - p) ** 3)), -18 * Math.sin(Math.PI * p) - 10 * p);
    c.scale(s * plume, plume);
    cel(c, "#282d4a", "M-22 0 Q-9 -1 -8 -8 Q-8 -15 0 -13 C8 -24 20 -14 15 -8 Q24 -1 12 1Z", 1.8);
    cel(c, "#d9e4f5", "M-13 -3 Q-4 -5 -6 -9 Q-5 -13 1 -10 C3 -20 17 -16 14 -9 Q6 -15 6 -6 L2 -8 Q-2 -3 -13 -3Z", 0);
    c.restore();
    for (let i = 0; i < 6; i++) {
      const x = s * (18 + i * 9 + p * (80 + i * 16));
      const bounce = i < 2 ? (p < .68 ? p / .68 : (p - .68) / .32) : p;
      const y = -4 * bounce * (1 - bounce) * (33 + ((i * 43) % 57)) * (i < 2 && p >= .68 ? .23 : 1);
      const size = (1 - p) * (5 + (i % 3) * 2);
      shard(c, x, y, size * s, -size, size, ink);
      shard(c, x, y, size * s, -size, size * 0.55, color);
      if (kick < 1) {
        const h = (1 - kick) * (55 + (i % 3) * 24);
        shard(c, s * (28 + 9 * i), -2, (s * h * (i + 2)) / 4, -h, 9 * (1 - kick), i % 2 ? color : white);
      }
    }
  }
}

export function drawWave(c: Pen, dir: number, color: string, t: number, id: BossId) {
  c.scale(dir, 1);
  const lift = Math.sin(t * 26) * 4;
  if (id === "garmr" || id === "minotaurus" || id === "rhino") {
    cel(c, color, "M-61 14 L-30 7 L-41 -8 L-16 1 L-24 -29 L-2 -18 L16 13Z", 2);
    if (id === "garmr") {
      cel(c, "#5189ca", "M-35 8 L-15 4 L-21 -22 L6 10Z", 0);
      cel(c, white, "M-38 10 L-8 6 L-20 -23 L3 7 L12 11Z", 0);
    } else {
      cel(c, ink, "M-40 11 L-22 8 L-23 -4 L-13 2 L-18 -20 L-3 -12 L10 11Z", 0);
      cel(c, color, "M-26 10 L-8 3 L-14 -9 L3 6Z", 0);
    }
    return;
  }
  if (id === "manticore") {
    cel(c, color, "M-53 12 Q-17 2 -26 -17 Q8 -20 15 13Z", 2);
    cel(c, white, "M-30 9 L-8 3 L-5 -17 L1 -2 L12 8 L-10 6Z", 0);
    return;
  }
  c.fillStyle = color;
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-62, 14);
  c.lineTo(-28, 6);
  c.lineTo(-37, -6);
  c.lineTo(-15, 1);
  c.quadraticCurveTo(-10, -18, -26, -29 + lift);
  c.quadraticCurveTo(12, -21, 17, 13);
  c.closePath();
  c.fill();
  c.stroke();
  shard(c, 7, 8, -18, -25 + lift, 6, white);
  shard(c, 2, 10, -43, -1, 3, white);
}

// Faceted ice, curling flame and venom jets share the same collision envelope.
export function drawEruption(c: Pen, half: number, color: string, id: BossId, t: number) {
  const ice = id === "garmr";
  // Basalt vents and shattered floor slabs share a footprint, but the
  // molten core rises between plates while the stone breaks apart.
  if (id === "rhino" || id === "minotaurus") {
    c.save();
    c.scale(half / 26, 1);
    cel(c, color, "M-26 0 L-24 -204 L-11 -262 L0 -233 L20 -248 L26 0Z", 0);
    for (let i = 0; i < 5; i++) {
      joint(c, 0, -i * 49 + Math.sin(t * 10 + i) * 3);
      c.scale(i % 2 ? -1 : 1, 1);
      cel(c, id === "rhino" ? "#5f2830" : "#32354a", "M-25 0 L-21 -39 L-7 -52 L24 -42 L25 -9 L8 -16 L-3 -6Z", 2);
      cel(c, color, "M-22 -9 L-18 -37 L-6 -49 L14 -41 L-10 -41Z", 0);
      cel(c, white, "M-22 -3 L-8 -12 L-12 -8 L10 -18 L-2 -5Z", 0);
      if (id === "rhino") cel(c, "#ffce54", "M-7 0 L-2 -28 L3 -20 L10 -51 L13 -14 L1 -6Z", 0);
      c.restore();
    }
    c.restore();
    return;
  }
  if (id === "manticore") {
    c.save();
    c.scale(half / 26, 1);
    cel(c, color, "M-27 0 L-16 -220 L0 -260 L16 -220 L27 0Z", 1.5);
    cel(c, "#cf6323", "M-19 0 L0 -248 L20 0Z", 0);
    cel(c, white, "M-10 0 L0 -244 L9 0Z", 0);
    for (let i = 0; i < 4; i++) {
      const h = (i * 64 + t * 117) % 255;
      joint(c, 0, -h);
      cel(c, white, "M-36 7 L0 -17 L35 -7 L0 -10Z", 1, color);
      c.restore();
    }
    c.restore();
    return;
  }
  if (id === "magellan") {
    c.save();
    c.scale(half / 26, 1);
    cel(c, color, "M-26 0 L-22 -177 L-29 -212 L-12 -202 L0 -260 L12 -202 L29 -212 L22 -177 L26 0Z", 0);
    cel(c, "#431440", "M-16 0 L-11 -195 L-2 -175 L1 -226 L10 -198 L16 0Z", 0);
    cel(c, white, "M-18 -215 L-3 -202 L-12 -201Z M5 -201 L18 -214 L12 -201Z M-5 -170 L3 -183 L1 0Z", 0);
    c.restore();
    return;
  }
  const sway = ice ? 0 : Math.sin(t * 15) * half * 0.42;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.fillStyle = color + "8a";
    c.beginPath();
    c.moveTo(-half, 0);
    c.lineTo(-half * 0.74, -138);
    c.lineTo(-half, -222);
    c.lineTo(half * 0.2, -255);
    c.lineTo(half, -176);
    c.lineTo(half * 0.6, 0);
    c.fill();
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(-half * 0.45, 0);
    if (ice) {
      c.lineTo(-half * 0.22, -236);
      c.lineTo(half * 0.34, -260);
      c.lineTo(half * 0.74, -150);
      c.lineTo(half * 1.12, -194);
    } else {
      c.bezierCurveTo(half + sway, -94, -half - sway, -142, sway, -260);
      c.quadraticCurveTo(half * 1.4, -205, half * 0.42, -128);
      c.quadraticCurveTo(half, -146, half, -172);
    }
    c.lineTo(half, 0);
    c.fill();
    shard(c, 0, -27, side * sway, -218, half * 0.43, white);
    shard(c, half * 0.67, -8, half * 0.55, -85 + sway * 2, 4, white);
    for (let i = 0; i < 5; i++) {
      const u = (t * 1.8 + i * 0.21 + side * 0.1 + 1) % 1;
      const x = half * (1.06 + 0.42 * Math.sin(i * 4 + u * 3));
      shard(c, x, -u * 245, 2, -8 - 14 * (1 - u), 3 * (1 - u), i % 2 ? white : color);
    }
    c.restore();
  }
}
