import {
  CLEAVE_STEP,
  cleaveReach,
  type ActiveBossMove,
  type BossConfig,
  type BossExposedKind,
  type AntiPogoMove,
  type BossPhase,
  isAntiPogoMove,
  isMoveParryable,
  type BossMoveWeight,
} from "./bosses";
import type { Bolt, Enemy, Escape } from "./engine";
import { limit } from "./engine";
import { aabbIntersectsAABB, getBossStrikeHitbox, getPlayerParryBox } from "./hitboxes";

/**
 * Returns true when the boss's vertical position is directly driven by a scripted
 * aerial hold, perch, pendulum swing, dive, or hover so gravity shouldn't fight it.
 */
export function bossIsAirborneScripted(g: Escape, e: Enemy): boolean {
  const m = g.bossMove;
  const sub = g.bossSubPhase;
  if (sub === 90 || g.bossExposed === "recoil") return false;
  if (m === "frostFangSnap" || m === "scorpionTailVault" || m === "kessuiHeliParry") return true;
  if (g.activeBossConfig?.flying) {
    // Drop smoothly onto the arena floor during stagger or grounded punish windows so melee always connects!
    if (
      e.stagger > 0 ||
      m === "stagger" ||
      g.bossExposed === "exhausted" ||
      g.bossExposed === "wedged"
    ) {
      return false;
    }
    return true;
  }
  if (m === "anchorPendulum" && sub === 1) return true;
  if (m === "perchPounce" && (sub === 0 || sub === 1 || sub === 2)) return true;
  if (m === "phantomPack" && (sub === 0 || sub === 1 || sub === 2 || sub === 3)) return true;
  if (m === "anvilFlop" && (sub === 1 || sub === 2)) return true;
  if (m === "seismicVault" && (sub === 1 || sub === 2)) return true;
  if (m === "heliLancer" && (sub === 1 || sub === 2)) return true;
  if (m === "scorchingSpiral" && (sub === 0 || sub === 1)) return true;
  if (m === "verdictPillars" && (sub === 0 || sub === 1)) return true;
  if (m === "poleVaultCrescent" && sub === 1) return true;
  // Reposition jump and boiler bounce use normal gravity.
  void e;
  return false;
}

function clearTransientBossFlags(g: Escape, e: Enemy) {
  e.rolling = false;
  e.pogoable = false;
  e.armoredFront = false;
  e.ripBackBlindspot = false;
  e.parryStance = 0;
  e.windup = 0;
  e.lunge = 0;
  e.sweepActive = 0;
  e.parryGlintFired = false;
  e.recovery = 0;
  g.bossAntiPogoTell = null;
  g.windForce = 0;
}

function resetMoveCounters(g: Escape) {
  g.bossRollBounces = 0;
  g.bossSweepStep = 0;
  g.bossFeinted = false;
  g.bossBurstCount = 0;
  g.bossChainStep = 0;
}

function startExposed(
  g: Escape,
  e: Enemy,
  kind: BossExposedKind,
  dur: number,
  callout?: string,
) {
  clearTransientBossFlags(g, e);
  g.bossPogoCount = g.bossOverheadTime = 0;
  g.bossExposed = kind;
  g.bossSubPhase = 90;
  g.bossTimer = dur;
  if (callout) {
    const col =
      kind === "overheat"
        ? "#ff9b54"
        : kind === "exhausted" || kind === "recoil"
          ? "#69ffe6"
          : "#ffe665";
    g.pop(e, callout, col);
  }
}

function rollNeutralDuration(g: Escape, cfg: BossConfig, phase: number): number {
  const [minD, maxD] = cfg.neutralDur[Math.min(phase - 1, cfg.neutralDur.length - 1)] ?? [0.65, 0.95];
  return minD + g.random() * (maxD - minD);
}

function finishMove(
  g: Escape,
  e: Enemy,
  cfg: BossConfig,
  phase: number,
  absDx: number,
  skipBoiler = false,
) {
  clearTransientBossFlags(g, e);
  g.bossExposed = null;

  // Minorhinoceros Internal Boiler: every 3rd attack forces an overheat pressure-vent kneel!
  if (!skipBoiler && cfg.boilerLimit && cfg.boilerLimit > 0) {
    g.bossBoilerCount++;
    if (g.bossBoilerCount >= cfg.boilerLimit) {
      g.bossBoilerCount = 0;
      g.cue("roar", undefined, cfg.id);
      g.effects.push({ x: e.x, y: e.y - 54, age: 0, angle: 0, color: "#ff9b54", kind: "roar" });
      startExposed(g, e, "overheat", 1.35, "OVERHEAT!");
      return;
    }
  }

  // Agile duelists perform a crisp non-damaging spacing back-hop when crowded post-punish
  if (
    cfg.canReposition &&
    !cfg.flying &&
    absDx < 118 &&
    g.bossLastMove !== "reposition" &&
    g.random() < 0.45
  ) {
    const arena = g.activeArena!;
    const away = Math.sign(e.x - g.player.x) || -e.dir;
    const targetX = limit(e.x + away * 220, arena.x + 76, arena.x + arena.w - 76);
    if (Math.abs(targetX - e.x) > 95) {
      g.bossMove = "reposition";
      g.bossSubPhase = 0;
      g.bossDiveTargetX = targetX;
      g.bossTimer = 0.34;
      e.vy = -440;
      g.cue("leap");
      return;
    }
  }

  g.bossMove = "idle";
  g.bossSubPhase = 0;
  g.bossTimer = rollNeutralDuration(g, cfg, phase);
}

function hasActiveArenaHazards(g: Escape): boolean {
  if (g.blasts.length > 0) return true;
  if (g.pillars.length > 0) return true;
  if (g.snareLines.length > 0) return true;
  if (g.traps.some((t) => t.kind === "chloroMine")) return true;
  return false;
}

function windUp(g: Escape, e: Enemy, duration: number) {
  e.parryGlintFired = false;
  g.bossWindupDuration = g.bossTimer = e.windup = Math.max(0.18, duration);
  g.cue("telegraph", undefined, g.activeBossConfig.id);
}

function launchDive(g: Escape, e: Enemy, targetX: number, targetY: number, speed: number) {
  g.bossDiveTargetX = targetX;
  g.bossDiveTargetY = targetY;
  const dx = targetX - e.x;
  const dy = targetY - e.y;
  g.bossDiveAngle = Math.atan2(dy, dx);
  g.bossDiveDuration = g.bossTimer = limit(Math.hypot(dx, dy) / speed, 0.16, 0.56);
  g.bossSubPhase = 2;
  e.dir = Math.sign(dx) || e.dir;
  e.vy = 0;
}

function startFlight(g: Escape, e: Enemy, targetX: number, targetY: number, duration?: number) {
  g.bossAnchorX = e.x;
  g.bossAnchorY = e.y;
  g.bossDiveTargetX = targetX;
  g.bossDiveTargetY = targetY;
  const dist = Math.hypot(targetX - e.x, targetY - e.y);
  const scaled = limit(dist / 760, 0.34, 0.72);
  g.bossDiveDuration = g.bossTimer = duration !== undefined ? Math.max(duration, scaled) : scaled;
}

/** Smoothstep ease-in-out arc flight — caps peak velocity at 1.5× for silky cross-arena transitions! */
function advanceArcFlight(g: Escape, e: Enemy, arcLift = 26): boolean {
  const dur = Math.max(0.01, g.bossDiveDuration);
  const raw = limit(1 - g.bossTimer / dur, 0, 1);
  const ease = raw * raw * (3 - 2 * raw);
  e.x = g.bossAnchorX + (g.bossDiveTargetX - g.bossAnchorX) * ease;
  e.y = g.bossAnchorY + (g.bossDiveTargetY - g.bossAnchorY) * ease - Math.sin(Math.PI * raw) * arcLift;
  if (raw >= 1) {
    e.x = g.bossDiveTargetX;
    e.y = g.bossDiveTargetY;
    return true;
  }
  return false;
}

function advanceDive(g: Escape, e: Enemy, targetX: number, targetY: number, dt: number): boolean {
  const frac = g.bossTimer <= 0 ? 1 : dt / (g.bossTimer + dt);
  e.x += (targetX - e.x) * frac;
  e.y += (targetY - e.y) * frac;
  return frac === 1;
}

function slamImpact(g: Escape, e: Enemy, color?: string) {
  g.cue("slam", undefined, g.activeBossConfig.id);
  g.addGroundCrack(e.x, g.activeArena!.floorY, 54 * g.activeBossConfig.scale, g.activeBossConfig.accent);
  g.effects.push({
    x: e.x,
    y: e.y,
    age: 0,
    angle: 0,
    color: color ?? g.activeBossConfig.accent,
    kind: "slam",
  });
}

/** A parried beat cannot spawn a second hit or overwrite a posture break. */
function strikeParried(g: Escape, e: Enemy, damage: number, hitY: number) {
  const hitX = e.x + e.dir * Math.min(32, Math.abs(g.player.x - e.x));
  if (g.resolveBossThreat(e, damage, hitX, hitY, "strike") !== "parried") return false;
  e.sweepActive = 0;
  return true;
}

function fireBolt(g: Escape, e: Enemy, bolt: Bolt) {
  g.bolts.push({ ...bolt, source: e, reflectable: true });
}

function groundWave(g: Escape, e: Enemy, dx: number) {
  fireBolt(g, e, {
    x: e.x, y: g.activeArena!.floorY - 14, kind: "wave", dx, dy: 0,
    life: 2.8, heavy: false, color: g.activeBossConfig.accent, dmg: 1,
  });
}

function roarDuration(cfg: BossConfig, phase: number) {
  if (cfg.id === "magellan") return phase === 3 ? 1.30 : 1.10;
  return phase === 3 ? 1.15 : 0.95;
}

function beginPhase(g: Escape, e: Enemy, cfg: BossConfig, nextPhase: 2 | 3) {
  const dur = roarDuration(cfg, nextPhase);
  g.bossLastPhase = nextPhase;
  clearTransientBossFlags(g, e);
  resetMoveCounters(g);
  e.push = e.vy = 0;
  g.bossExposed = null;
  g.bossMove = "roar";
  g.bossSubPhase = 0;
  e.phaseInvuln = g.bossRoar = g.bossTimer = dur;
  g.bossQueuedOpener = cfg.phaseOpeners[nextPhase];

  g.pillars = [];
  g.blasts = [];
  g.snareLines = [];
  g.mirages = [];
  g.traps = [];
  g.bolts = g.bolts.filter((bolt) => bolt.friendly);
  g.bossPogoCount = g.bossOverheadTime = 0;

  const timer = nextPhase === 3 ? 1.85 : 1.55;
  g.phaseBanner = {
    phase: nextPhase, title: cfg.phaseNames[nextPhase - 1], bossName: cfg.name, timer, maxTimer: timer,
  };
  g.cue(nextPhase === 3 ? "phase3" : "phase2", undefined, cfg.id);
  g.freeze = Math.max(g.freeze, nextPhase === 3 ? 0.085 : 0.055);
  g.shake = Math.max(g.shake, nextPhase === 3 ? 0.42 : 0.30);
}

function pulse(g: Escape, e: Enemy, cfg: BossConfig) {
  g.bossSubPhase = 1;
  const dx = g.player.x - e.x;
  if (Math.hypot(dx, g.player.y - e.y) <= 210) {
    g.recoil = Math.sign(dx || -1) * 420;
    g.vy = Math.min(g.vy, -140);
    g.ground = undefined;
  }
  g.effects.push({ x: e.x, y: e.y - 60, age: 0, angle: 0, color: cfg.accent, kind: "roar" });
  if (g.bossLastPhase === 3) {
    groundWave(g, e, -360);
    groundWave(g, e, 360);
  }
}

function initBossMove(
  g: Escape,
  e: Enemy,
  cfg: BossConfig,
  chosen: ActiveBossMove | AntiPogoMove,
  phase: number,
) {
  const arena = g.activeArena!;
  const floorY = arena.floorY;
  const leftBound = arena.x + 56;
  const rightBound = arena.x + arena.w - 56;
  const p = g.player;
  const dx = p.x - e.x;

  g.bossRepeat = chosen === g.bossLastMove ? g.bossRepeat + 1 : 1;
  g.bossLastMove = chosen;
  g.bossMove = chosen;
  g.bossSubPhase = 0;
  g.bossExposed = null;
  clearTransientBossFlags(g, e);
  resetMoveCounters(g);
  e.dir = Math.sign(dx) || 1;

  if (isAntiPogoMove(chosen)) {
    const spec = counterSpecs[chosen];
    g.bossPogoCount = g.bossOverheadTime = 0;
    g.bossAntiPogoCd = phase >= 3 ? 4.5 : 5.5;
    e.vy = e.push = 0;
    e.x = limit(e.x, arena.x, arena.x + arena.w);
    e.y = cfg.flying ? limit(e.y, arena.y - 40, floorY) : floorY;
    // Commit to the warned lane. Neither a dodge nor the Matriarch's retreat retargets it.
    g.bossAnchorX = e.x;
    g.bossAnchorY = e.y;
    g.bossAntiPogoTell = {
      x: e.x, y: e.y - spec.low, width: spec.width, height: spec.high - spec.low,
      radius: spec.radius, progress: 0, active: false, color: "#b84dff", accent: "#64f6ff",
    };
    windUp(g, e, spec.windup);
    g.cue("antiPogoWarn", undefined, cfg.id);
    return;
  }

  // Record per-move cooldown & melee/heavy tracking
  const pool = cfg.movesByPhase[phase] ?? cfg.movesByPhase[1];
  const entry = pool.find((m) => m.move === chosen);
  if (entry?.cooldown) {
    g.bossCooldowns[chosen] = entry.cooldown;
  }
  g.bossLastHeavy = Boolean(entry?.heavy);
  g.bossMeleeStreak = entry?.melee ? g.bossMeleeStreak + 1 : 0;

  // Manticore Anti-Markoth reachability counter
  if (cfg.id === "manticore") {
    if (chosen === "perchPounceManticore" || chosen === "venomSnare" || chosen === "siroccoGale") {
      g.bossHoverStreak = 0;
    } else {
      g.bossHoverStreak++;
    }
  }

  // Scale the opening tell. Locked dive warnings and between-beat pauses have
  // their own timings, independent of the speed of the opening animation.
  const windupBase = Math.max(0.30, cfg.windup * (1 - 0.08 * (phase - 1)));
  const opening = (duration: number) => windUp(g, e, Math.max(0.30, duration * windupBase / cfg.windup));

  switch (chosen) {
    // ── FLOOR 0: BLUGORI ALPHA ─────────────────────────────────────────────
    case "keelPlow":
      windUp(g, e, Math.max(0.46, windupBase));
      break;
    case "harpoonReel":
      // Subtle step back to read ranged harpoon!
      e.push = -e.dir * 260;
      windUp(g, e, Math.max(0.45, windupBase * 0.94));
      break;
    case "butcherWedge":
      windUp(g, e, Math.max(0.56, windupBase * 1.2));
      break;
    case "anchorPendulum": {
      const goRight = e.x < arena.x + arena.w * 0.5;
      g.bossAnchorX = goRight ? rightBound - 28 : leftBound + 28;
      g.bossAnchorY = arena.y + 42;
      e.dir = goRight ? 1 : -1;
      opening(0.54);
      break;
    }
    case "prisonBellYank":
      opening(0.56);
      break;

    // ── FLOOR 1: GARMR ─────────────────────────────────────────────────────
    case "fangFeint":
      windUp(g, e, Math.max(0.38, windupBase * 0.95));
      break;
    case "perchPounce": {
      const goLeft = Math.abs(e.x - leftBound) < Math.abs(e.x - rightBound);
      startFlight(g, e, goLeft ? leftBound + 8 : rightBound - 8, floorY - 190);
      e.vy = 0;
      g.cue("leap");
      break;
    }
    case "glacialBreath":
      g.bossBreathAngle = 0;
      opening(0.54);
      break;
    case "rimeCaltrops":
      opening(0.46);
      break;
    case "phantomPack": {
      const goLeft = e.x < arena.x + arena.w * 0.5;
      startFlight(g, e, goLeft ? leftBound + 12 : rightBound - 12, floorY - 190);
      e.vy = 0;
      g.cue("leap");
      break;
    }

    // ── FLOOR 2: MINORHINOCEROS ────────────────────────────────────────────
    case "hornPlow":
      windUp(g, e, Math.max(0.48, windupBase));
      break;
    case "boilerRicochet":
      windUp(g, e, Math.max(0.44, windupBase * 0.9));
      break;
    case "gauntletGeysers":
      opening(0.54);
      break;
    case "anvilFlop":
      e.vy = -720;
      g.bossTimer = 0.34;
      g.cue("leap");
      break;
    case "volcanicUppercut":
      opening(0.44);
      break;

    // ── FLOOR 3: MANTICORE MATRIARCH ───────────────────────────────────────
    case "scytheSkim": {
      // Smooth curved swoop launch from her current side (no cross-arena 500px drag!)
      const startLeft = e.x < arena.x + arena.w * 0.5;
      const launchX = startLeft ? Math.min(e.x, arena.x + 170) : Math.max(e.x, arena.x + arena.w - 170);
      const launchY = floorY - 125;
      e.dir = startLeft ? 1 : -1;
      startFlight(g, e, limit(launchX, leftBound + 30, rightBound - 30), launchY);
      windUp(g, e, g.bossDiveDuration);
      break;
    }
    case "perchPounceManticore": {
      const leftPlatX = arena.x + 222;
      const rightPlatX = arena.x + 717;
      // Pick the platform farther from player for a clean readable diagonal dive
      const pickLeft = Math.abs(p.x - leftPlatX) > Math.abs(p.x - rightPlatX);
      startFlight(g, e, pickLeft ? leftPlatX : rightPlatX, floorY - 128);
      g.cue("leap");
      break;
    }
    case "venomSnare": {
      const leftPlatX = arena.x + 222;
      const rightPlatX = arena.x + 717;
      const pickLeft = Math.abs(e.x - leftPlatX) < Math.abs(e.x - rightPlatX);
      startFlight(g, e, pickLeft ? leftPlatX : rightPlatX, floorY - 128);
      g.cue("leap");
      break;
    }
    case "mirageTwinDive": {
      const leftPlatX = arena.x + 222;
      const rightPlatX = arena.x + 717;
      const realLeft = g.random() < 0.5;
      startFlight(g, e, realLeft ? leftPlatX : rightPlatX, floorY - 220);
      g.cue("leap");
      break;
    }
    case "siroccoGale": {
      const leftPlatX = arena.x + 222;
      const rightPlatX = arena.x + 717;
      const pickLeft = p.x > arena.x + arena.w * 0.5;
      startFlight(g, e, pickLeft ? leftPlatX : rightPlatX, floorY - 128);
      g.cue("leap");
      break;
    }
    case "mirageChorus":
      startFlight(g, e, arena.x + arena.w * 0.5, floorY - 235);
      g.cue("roar", undefined, cfg.id);
      break;

    // ── FLOOR 4: MINOTAURUS ────────────────────────────────────────────────
    case "tempoSmash":
      opening(0.32); // Fast Beat 1 low scrape!
      break;
    case "ironBatting":
      opening(0.48);
      break;
    case "seismicVault":
      e.vy = -700;
      g.bossTimer = 0.32;
      g.cue("leap");
      break;
    case "kanaboCyclone":
      opening(0.50);
      break;
    case "bullGore":
      opening(0.52);
      break;
    case "awakenedFrenzy":
      g.bossDiveTargetX = arena.x + arena.w * 0.5;
      e.vy = -660;
      g.bossTimer = 0.34;
      g.cue("leap");
      break;

    // ── FLOOR 5: VICE WARDEN HANNYABAL ─────────────────────────────────────
    case "kashaWheel":
      windUp(g, e, Math.max(0.40, windupBase));
      break;
    case "poleVaultCrescent":
      opening(0.42);
      break;
    case "usurperRiposte":
      e.parryStance = 0.72;
      e.ripBackBlindspot = true;
      g.bossTimer = 0.72;
      g.cue("telegraph", undefined, cfg.id);
      break;
    case "scissorWaltz":
      e.push = -e.dir * 300;
      opening(0.44);
      break;
    case "heliLancer":
      e.vy = -680;
      g.bossTimer = 0.32;
      g.cue("leap");
      break;
    case "scorchingSpiral":
      g.bossDiveTargetX = arena.x + arena.w * 0.5;
      e.vy = -560;
      opening(0.52);
      break;

    // ── FLOOR 6: CHIEF WARDEN MAGELLAN ─────────────────────────────────────
    case "hydraTriple":
      opening(0.44);
      break;
    case "venomRoad":
      opening(0.46);
      break;
    case "chloroMines":
      opening(0.46);
      break;
    case "dokuFugu":
      e.parryStance = 0.72;
      g.bossTimer = 0.72;
      g.cue("telegraph", undefined, cfg.id);
      break;
    case "kinjiteWall":
      opening(0.42);
      break;
    case "demonClaws":
      opening(0.50);
      break;
    case "verdictPillars":
      startFlight(g, e, arena.x + arena.w * 0.5, floorY - 135, 0.52);
      e.vy = 0;
      opening(0.52);
      break;
  }
}

// Heights are measured upward from the boss's feet at the start of the tell.
const counterSpecs = {
  anchorSkyHook:     { windup: 0.44, active: 0.20, recovery: 0.58, width: 164, low: 40, high: 195, radius: 155 },
  frostFangSnap:     { windup: 0.38, active: 0.38, recovery: 0.54, width: 84,  low: 30, high: 235, radius: 42 },
  steamVentEruption: { windup: 0.46, active: 0.40, recovery: 0.56, width: 120, low: 30, high: 255, radius: 60 },
  scorpionTailVault: { windup: 0.40, active: 0.18, recovery: 0.60, width: 270, low: 20, high: 155, radius: 135 },
  kanaboSkyPunt:     { windup: 0.42, active: 0.20, recovery: 0.62, width: 220, low: 35, high: 210, radius: 165 },
  kessuiHeliParry:   { windup: 0.36, active: 0.30, recovery: 0.56, width: 110, low: 30, high: 195, radius: 55 },
  hydraSkyFangs:     { windup: 0.40, active: 0.30, recovery: 0.54, width: 184, low: 45, high: 260, radius: 92 },
} satisfies Record<AntiPogoMove, {
  windup: number; active: number; recovery: number;
  width: number; low: number; high: number; radius: number;
}>;

export function startAntiPogoMove(g: Escape, e: Enemy, cfg: BossConfig, phase: number) {
  initBossMove(g, e, cfg, cfg.antiPogoMove, phase);
}

function counterFollowThrough(g: Escape, e: Enemy, move: AntiPogoMove) {
  const color = g.activeBossConfig.accent;
  for (const side of [-1, 1]) {
    const origin = { x: e.x, y: e.y - 32, life: 2, heavy: false, color, dmg: 1 };
    switch (move) {
      case "frostFangSnap":
        fireBolt(g, e, { ...origin, kind: "fang", dx: side * 260, dy: 0 });
        break;
      case "scorpionTailVault":
        fireBolt(g, e, { ...origin, kind: "needle", dx: side * 232, dy: -174 });
        break;
      case "kanaboSkyPunt":
        fireBolt(g, e, {
          ...origin, kind: "boulder", dx: side * 205, dy: -550, ay: 720, deflectable: true,
        });
        break;
      case "kessuiHeliParry":
        fireBolt(g, e, { ...origin, kind: "crescent", dx: side * 230, dy: -140, ay: 680 });
        break;
    }
  }
}

function stepAntiPogo(g: Escape, e: Enemy, move: AntiPogoMove, phase: number) {
  const cfg = g.activeBossConfig;
  const arena = g.activeArena!;
  const floorY = arena.floorY;
  const spec = counterSpecs[move];
  const tell = g.bossAntiPogoTell;
  const rising = move === "frostFangSnap" || move === "kessuiHeliParry";

  if (g.bossSubPhase === 0) {
    if (!tell) {
      // A directly selected counter still gets a full windup.
      initBossMove(g, e, cfg, move, phase);
      return;
    }
    tell.progress = limit(1 - g.bossTimer / spec.windup, 0, 1);
    if (g.bossTimer > 0) return;
    tell.active = true;
    g.bossSubPhase = 1;
    g.bossTimer = spec.active;
    g.effects.push({ kind: "antiPogoStrike", x: tell.x, y: tell.y, age: 0, angle: -Math.PI / 2, color: cfg.accent });
  }

  if (g.bossSubPhase === 1 && tell) {
    const t = limit(1 - g.bossTimer / spec.active, 0, 1);
    if (rising) {
      // The wolf launches at 780 px/s. The corkscrew eases to a stop at its apex.
      const rise = move === "frostFangSnap"
        ? t * t * (3 - 2 * t) + (780 * spec.active / spec.high) * t * (1 - t) ** 2
        : t * (2 - t);
      e.y = Math.max(arena.y - 40, floorY - spec.high * rise);
    } else if (move === "scorpionTailVault") {
      const retreat = t * (2 - t);
      e.x = limit(g.bossAnchorX - e.dir * 135 * retreat, arena.x + 56, arena.x + arena.w - 56);
      e.y = g.bossAnchorY + (floorY - 75 - g.bossAnchorY) * retreat;
    }

    const dx = g.player.x - tell.x;
    const up = tell.y - g.player.y;
    const inLane = Math.abs(dx) <= tell.width / 2 && up >= 0 && up <= tell.height;
    const inArc = move !== "scorpionTailVault" || Math.hypot(dx, up) <= tell.radius;
    const inReach = !rising || (g.player.y >= e.y - 70 && g.player.y <= e.y + 20);
    // One connection per strike, including the long steam plume and crossing fangs.
    if (!g.bossBurstCount && inLane && inArc && inReach) {
      const heavy = move === "kanaboSkyPunt" ||
        (phase >= 3 && move !== "frostFangSnap" && move !== "steamVentEruption");
      const result = g.resolveBossThreat(e, heavy ? 2 : 1, g.player.x, g.player.y, "strike");
      if (result !== "ignored") g.bossBurstCount = 1;
      if (result === "parried") {
        g.bossAntiPogoTell = null;
        if (e.stagger > 0 || e.hp <= 0 || g.bossMove !== move) return;
        e.y = floorY;
        startExposed(g, e, "recoil", Math.max(0.60, spec.recovery));
        return;
      }
    }
    if (g.bossTimer > 0) return;
    g.bossAntiPogoTell = null;
    if (move === "steamVentEruption" && cfg.boilerLimit && g.bossBoilerCount + 1 >= cfg.boilerLimit) {
      // Overheat replaces the short vent recovery on the third move.
      finishMove(g, e, cfg, phase, Math.abs(g.player.x - e.x));
      return;
    }
    counterFollowThrough(g, e, move);
    if (rising) {
      g.bossSubPhase = 2;
      g.bossTimer = 0.32;
      return;
    }
    g.bossSubPhase = 3;
    e.recovery = g.bossTimer = spec.recovery;
  } else if (g.bossSubPhase === 2) {
    const t = limit(1 - g.bossTimer / 0.32, 0, 1);
    e.y = Math.max(arena.y - 40, floorY - spec.high * (1 - t * t));
    if (g.bossTimer > 0) return;
    g.bossSubPhase = 3;
    e.recovery = g.bossTimer = spec.recovery;
  } else if (g.bossTimer <= 0) {
    finishMove(g, e, cfg, phase, Math.abs(g.player.x - e.x));
  }
}

export function stepBossAI(g: Escape, e: Enemy, dt: number) {
  const cfg = g.activeBossConfig;
  const arena = g.activeArena!;
  const p = g.player;
  const dx = p.x - e.x;
  const absDx = Math.abs(dx);
  const phase = g.phase;
  const floorY = arena.floorY;
  const leftBound = arena.x + 56;
  const rightBound = arena.x + arena.w - 56;
  const heavyDmg = cfg.heavyDamage ? 2 : 1;

  // Tick per-move cooldowns
  for (const k of Object.keys(g.bossCooldowns)) {
    g.bossCooldowns[k] -= dt;
    if (g.bossCooldowns[k] <= 0) delete g.bossCooldowns[k];
  }

  g.bossAntiPogoCd = Math.max(0, g.bossAntiPogoCd - dt);

  if (e.sweepActive && e.sweepActive > 0) {
    e.sweepActive = Math.max(0, e.sweepActive - dt);
    if (e.lunge > 0 && g.bossMove === "idle") e.lunge = e.sweepActive;
  }

  if (g.bossComboDecay > 0) {
    g.bossComboDecay -= dt;
    if (g.bossComboDecay <= 0) g.bossCombo = 0;
  }

  if (g.bossIntroTimer > 0) {
    g.bossOverheadTime = Math.max(0, g.bossOverheadTime - dt * 2.5);
    e.dir = Math.sign(dx) || -1;
    return;
  }

  // Kneeling Stagger (0 contact damage!)
  if (e.stagger > 0) {
    g.bossMove = "stagger";
    g.bossSubPhase = 0;
    clearTransientBossFlags(g, e);
    g.bossPogoCount = g.bossOverheadTime = 0;
    e.stagger = Math.max(0, e.stagger - dt);
    if (e.stagger <= 0) {
      g.bossMove = "idle";
      g.bossTimer = 0.42;
      g.bossExposed = null;
      if (!cfg.flying) e.vy = -360;
      e.push = -Math.sign(dx || 1) * 220;
    }
    return;
  }

  // The intro also uses "roar". Only a phase roar owns the pulse and immunity.
  const transitioning = g.bossMove === "roar" && g.bossRoar > 0;
  if (!transitioning && phase > g.bossLastPhase) {
    const nextPhase = Math.min(phase, g.bossLastPhase + 1) as BossPhase;
    if (nextPhase !== 1) beginPhase(g, e, cfg, nextPhase);
    return;
  }

  // Keep roar and counter tells on real time, even under frost slow.
  const chillScale = e.chill > 0 ? 0.68 : 1;
  const stepDt = transitioning || isAntiPogoMove(g.bossMove) ? dt : dt * chillScale;
  g.bossTimer -= stepDt;

  if (g.bossMove === "roar") {
    g.bossAntiPogoTell = null;
    if (cfg.flying) e.y += (floorY - 125 - e.y) * Math.min(1, dt * 4);
    if (transitioning) {
      e.phaseInvuln = g.bossRoar = Math.max(0, g.bossTimer);
      const dur = roarDuration(cfg, g.bossLastPhase);
      if (g.bossSubPhase === 0 && g.bossTimer <= dur - 0.28) pulse(g, e, cfg);
    }
    if (g.bossTimer > 0) return;
    // A burst crossing both thresholds still plays both complete roars,
    // without an idle frame of contact damage between them.
    if (g.bossLastPhase === 2 && phase === 3) {
      beginPhase(g, e, cfg, 3);
      return;
    }
    g.bossMove = "idle";
    g.bossSubPhase = 0;
    g.bossTimer = g.bossQueuedOpener ? 0 : 0.5;
  }

  if (e.recovery > 0) e.recovery = Math.max(0, g.bossTimer);
  const hovering = !g.ground && absDx < 100 && p.y < e.y - 62;
  const watchingOverhead = !g.bossExposed && (g.bossMove === "idle" || e.recovery > 0);
  g.bossOverheadTime = hovering && watchingOverhead
    ? g.bossOverheadTime + dt
    : Math.max(0, g.bossOverheadTime - dt * 2.5);

  if (e.windup > 0) {
    e.windup = Math.max(0, g.bossTimer);
    if (!e.parryGlintFired && e.windup <= 0.15 && isMoveParryable(g.bossMove)) {
      e.parryGlintFired = true;
      g.cue("parryGlint", undefined, cfg.id);
    }
    if (e.windup === 0) g.cue("bossAttack", undefined, cfg.id);
  }

  // Exposed Physical Recovery / Vulnerability State (subPhase === 90)
  if (g.bossSubPhase === 90) {
    if (Math.abs(e.push) > 4) {
      e.x = limit(e.x + e.push * dt, leftBound, rightBound);
    }
    // Keep flying bosses firmly grounded at floorY during exhausted/wedged/recoil punish windows!
    if (g.bossTimer <= 0) {
      const wasOverheat = g.bossExposed === "overheat";
      finishMove(g, e, cfg, phase, absDx, wasOverheat);
    }
    return;
  }

  if (isAntiPogoMove(g.bossMove)) {
    stepAntiPogo(g, e, g.bossMove, phase);
    return;
  }

  // Non-damaging Reposition / Spacing Back-Hop
  if (g.bossMove === "reposition") {
    e.x += (g.bossDiveTargetX - e.x) * Math.min(1, dt * 10);
    e.dir = Math.sign(p.x - e.x) || e.dir;
    if (g.bossTimer <= 0 && (cfg.flying || e.y >= floorY - 2)) {
      g.bossMove = "idle";
      g.bossSubPhase = 0;
      g.bossTimer = Math.max(0.28, rollNeutralDuration(g, cfg, phase) * 0.65);
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // NEUTRAL STALK / SPACING DIRECTOR (Anti-Spam Core!)
  // ═══════════════════════════════════════════════════════════════════════════
  if (g.bossMove === "idle") {
    e.dir = Math.sign(dx) || 1;
    const hazards = hasActiveArenaHazards(g);
    if (g.bossQueuedOpener) {
      if (g.bossTimer > 0) return;
      if (hazards) {
        g.bossTimer = 0.22;
        return;
      }
      const opener = g.bossQueuedOpener;
      g.bossQueuedOpener = null;
      initBossMove(g, e, cfg, opener, phase);
      return;
    }

    const playerOverhead = !g.ground && absDx < 110 && p.y < e.y - 50;
    const hitThresh = phase >= 2 ? 2 : 3;
    const hoverThresh = phase >= 2 ? 1.2 : 1.6;
    if (
      !hazards && g.bossAntiPogoCd <= 0 && playerOverhead &&
      (g.bossPogoCount >= hitThresh || g.bossOverheadTime >= hoverThresh)
    ) {
      startAntiPogoMove(g, e, cfg, phase);
      return;
    }

    const moveSpd = (cfg.speed[Math.min(phase - 1, cfg.speed.length - 1)] ?? 92) * chillScale;
    const pref = cfg.preferredRange;

    // Stalk smoothly toward preferred combat spacing instead of blindly face-hugging!
    let stalkDir = 0;
    if (absDx > pref + 35) stalkDir = e.dir;
    else if (!cfg.flying && absDx < pref - 95) stalkDir = -e.dir * 0.55;
    e.x = limit(e.x + (stalkDir * moveSpd + e.push) * dt, leftBound, rightBound);

    if (cfg.flying) {
      // Anti-Markoth Reachability: Manticore hovers low enough for crisp single-jump & up-slash trading!
      const hoverY = floorY - 76 + Math.sin(g.local * 2.8) * 10;
      e.y += (hoverY - e.y) * Math.min(1, dt * 5.2);
    }

    if (g.bossTimer <= 0) {
      // Zero-Overlap Hazard Law: wait gracefully if arena-wide hazards are still active!
      if (hazards) {
        g.bossTimer = 0.22;
        return;
      }

      const pool = cfg.movesByPhase[phase] ?? cfg.movesByPhase[1];
      let candidates: { item: BossMoveWeight; w: number }[] = pool.map((m) => {
        let w = m.w;
        if (m.rangeMin && absDx < m.rangeMin) w *= 0.3;
        if (m.rangeMax && absDx > m.rangeMax) w *= 0.3;
        if (g.bossCooldowns[m.move] && g.bossCooldowns[m.move] > 0) w = 0;
        // Never chain two 2-mask heavy commitments back-to-back
        if (m.heavy && g.bossLastHeavy && pool.length >= 3) w *= 0.2;
        // Cap consecutive melee pressure at 2 to preserve spacing variety
        if (m.melee && g.bossMeleeStreak >= 2 && pool.length >= 3) w *= 0.25;
        return { item: m, w };
      });

      // Manticore Reachability Law: every 2 aerial moves, strongly force a perch/landing move!
      if (cfg.id === "manticore" && g.bossHoverStreak >= 2) {
        const perches = candidates.filter(
          (c) =>
            c.w > 0 &&
            (c.item.move === "perchPounceManticore" ||
              c.item.move === "venomSnare" ||
              c.item.move === "siroccoGale"),
        );
        if (perches.length) candidates = perches;
      }

      // Strict no-repeat filter
      const noRepeat = candidates.filter((c) => c.w > 0 && c.item.move !== g.bossLastMove);
      const readyOnly = candidates.filter((c) => c.w > 0);
      const activePool = noRepeat.length ? noRepeat : readyOnly.length ? readyOnly : pool.map((m) => ({ item: m, w: m.w }));

      // In the expedition, give a heavy attack an answerable follow-up.
      // Respect mandatory perches and cooldowns before applying the preference.
      const light = g.campaign && g.bossLastHeavy ? activePool.filter(c => !c.item.heavy) : [];
      const choices = light.length ? light : activePool;
      const totalW = choices.reduce((s, a) => s + a.w, 0);
      let r = g.random() * totalW;
      let chosen: ActiveBossMove = choices[0].item.move;
      for (const c of choices) {
        r -= c.w;
        if (r <= 0) {
          chosen = c.item.move;
          break;
        }
      }
      initBossMove(g, e, cfg, chosen, phase);
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FLOOR 0 — BLUGORI ALPHA (5 Bespoke Sea-Gorilla Butcher Moves)
  // ═══════════════════════════════════════════════════════════════════════════
  if (g.bossMove === "keelPlow") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 0.62;
        e.lunge = 0.62;
        e.pogoable = true; // Teaches downward pogoing over hunched gorilla back!
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 1) {
      e.lunge = Math.max(0, g.bossTimer);
      const nextX = e.x + e.dir * 660 * dt;
      const hitWall = nextX <= leftBound || nextX >= rightBound;
      e.x = limit(nextX, leftBound, rightBound);
      if (hitWall || g.bossTimer <= 0) {
        e.lunge = 0;
        e.pogoable = false;
        g.bossSubPhase = 2;
        e.recovery = g.bossTimer = hitWall ? 0.80 : 0.62;
        if (hitWall) {
          g.shake = 0.16;
          slamImpact(g, e);
          if (phase >= 3) groundWave(g, e, -e.dir * 320);
        }
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "harpoonReel") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 1.05;
        g.cue("dash");
        fireBolt(g, e, {
          x: e.x + e.dir * 30,
          y: floorY - 34,
          dx: e.dir * (phase >= 2 ? 800 : 640),
          dy: 0,
          life: 1.5,
          heavy: true,
          color: "#60f6ff",
          dmg: 1,
          kind: "yoyo",
          originX: e.x,
          originY: floorY - 34,
          age: 0,
          returnAt: 0.44,
          pauseDur: phase >= 2 ? 0.16 : 0.22,
          returning: false,
        });
      }
    } else if (g.bossSubPhase === 1) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 2;
        e.recovery = g.bossTimer = 0.52;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "butcherWedge") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossDiveDuration = g.bossTimer = 0.16;
        e.sweepActive = 0.16;
        g.bossAnchorX = e.x;
        g.bossDiveTargetX = limit(e.x + e.dir * CLEAVE_STEP, leftBound, rightBound);
        g.bossBurstCount = 0;
        g.bossRollBounces = 0;
        g.cue("slash");
      }
    } else if (g.bossSubPhase === 1) {
      const dur = Math.max(0.01, g.bossDiveDuration);
      const t = limit(1 - g.bossTimer / dur, 0, 1);
      const ease = t * t * (3 - 2 * t);
      e.x = g.bossAnchorX + (g.bossDiveTargetX - g.bossAnchorX) * ease;
      const reach = cleaveReach(cfg.id);
      const strikeBox = getBossStrikeHitbox(e, reach, 92);
      if (!g.bossBurstCount && (
        aabbIntersectsAABB(g.getPlayerHurtbox(), strikeBox) ||
        (g.parryTimer > 0 && aabbIntersectsAABB(getPlayerParryBox(g.playerBoxState()), strikeBox))
      )) {
        g.bossBurstCount = 1;
        if (strikeParried(g, e, heavyDmg, e.y - 36)) return;
      }
      if (!g.bossRollBounces && t >= 0.55) {
        g.bossRollBounces = 1;
        g.shake = 0.22;
        slamImpact(g, e);
        if (phase >= 3) {
          groundWave(g, e, -360);
          groundWave(g, e, 360);
        } else {
          fireBolt(g, e, {
            x: e.x + e.dir * 26, y: floorY - 14, kind: "wave", dx: e.dir * 370,
            dy: 0, life: 2.8, heavy: true, color: cfg.accent, dmg: 1,
          });
        }
      }
      if (g.bossTimer <= 0) {
        e.x = g.bossDiveTargetX;
        startExposed(g, e, "wedged", phase >= 3 ? 0.85 : phase >= 2 ? 0.92 : 1.05, "AXE WEDGED!");
      }
    }
    return;
  }

  if (g.bossMove === "anchorPendulum") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 0.86;
        g.bossDiveDuration = 0.86;
        g.bossDiveTargetX = e.x; // Remember swing start X
        e.pogoable = true;
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 1) {
      // Continuous floor-to-floor pendulum arc (smooth takeoff -> high arches -> low pogo apex -> smooth landing!)
      const prog = limit(1 - g.bossTimer / Math.max(0.01, g.bossDiveDuration), 0, 1);
      const easeX = prog * prog * (3 - 2 * prog);
      const startX = g.bossDiveTargetX;
      const endX = e.dir > 0 ? rightBound - 36 : leftBound + 36;
      e.x = startX + (endX - startX) * easeX;
      const s = Math.sin(prog * Math.PI);
      const heightAboveFloor = Math.max(0, 290 * s - 254 * s * s * s);
      e.y = floorY - heightAboveFloor;
      g.bossPendulumAngle = (prog - 0.5) * 1.4 * e.dir;
      if (g.bossTimer <= 0) {
        e.pogoable = false;
        e.x = endX;
        e.y = floorY;
        e.vy = 0;
        g.shake = 0.18;
        slamImpact(g, e);
        g.bossSubPhase = 2;
        e.recovery = g.bossTimer = 0.72;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "prisonBellYank") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        e.recovery = g.bossTimer = 0.90;
        g.shake = 0.20;
        g.cue("slam");
        // Shift the pattern as a unit so even the outside lanes retain their spacing.
        const count = phase >= 3 ? 4 : 3;
        const baseOff = (g.random() - 0.5) * 60;
        for (let i = 0; i < count; i++) {
          const sx = arena.x + baseOff + (phase >= 3 ? 110 + i * 200 : 160 + i * 240);
          fireBolt(g, e, {
            x: sx,
            y: arena.y + 22,
            dx: 0,
            dy: 160,
            ay: 660,
            delay: 0.26 + i * 0.28,
            life: 2.2,
            heavy: true,
            color: "#60f6ff",
            kind: "shackle",
            dmg: 2,
          });
        }
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FLOOR 1 — GARMR (5 Bespoke Subzero Pack Commander Moves)
  // ═══════════════════════════════════════════════════════════════════════════
  if (g.bossMove === "fangFeint") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 0.28;
        e.lunge = 0.28;
        e.pogoable = true;
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 1) {
      e.lunge = Math.max(0, g.bossTimer);
      e.x = limit(e.x + e.dir * 780 * dt, leftBound, rightBound);
      if (g.bossTimer <= 0) {
        // Snap-back hop with upward frost claw arc!
        e.lunge = 0;
        e.pogoable = false;
        g.bossSubPhase = 2;
        g.bossTimer = 0.34;
        e.vy = -470;
        e.sweepActive = 0.20;
        g.cue("slash");
        if (phase >= 2) {
          // P2 drops a brief low frost splinter at takeoff!
          fireBolt(g, e, {
            x: e.x,
            y: floorY - 14,
            kind: "wave",
            dx: e.dir * 310,
            dy: 0,
            life: 1.4,
            heavy: false,
            color: "#9be8ff",
          });
        }
      }
    } else if (g.bossSubPhase === 2) {
      e.x = limit(e.x - e.dir * 420 * dt, leftBound, rightBound);
      if (g.bossTimer <= 0 && e.y >= floorY - 2) {
        g.bossSubPhase = 3;
        e.recovery = g.bossTimer = 0.56;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "perchPounce") {
    if (g.bossSubPhase === 0) {
      if (advanceArcFlight(g, e, 24) || g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        e.vy = 0;
        e.x = g.bossDiveTargetX;
        e.y = g.bossDiveTargetY;
        e.dir = e.x < arena.x + arena.w * 0.5 ? 1 : -1;
        g.bossDiveTargetX = limit(p.x, leftBound + 16, rightBound - 16);
        g.bossDiveTargetY = floorY;
        windUp(g, e, phase >= 2 ? 0.44 : 0.50);
      }
    } else if (g.bossSubPhase === 1) {
      e.vy = 0;
      if (g.bossTimer <= 0) {
        launchDive(g, e, g.bossDiveTargetX, floorY, 820);
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 2) {
      if (advanceDive(g, e, g.bossDiveTargetX, floorY, stepDt)) {
        e.y = floorY;
        e.vy = 0;
        g.shake = 0.18;
        slamImpact(g, e);
        for (const side of [-1, 1]) {
          fireBolt(g, e, {
            x: e.x,
            y: floorY - 14,
            kind: "wave",
            dx: side * 310,
            dy: 0,
            life: 2.2,
            heavy: false,
            color: "#9be8ff",
          });
        }
        // Only the final phase chains a second locked dive.
        if (phase >= 3 && g.bossChainStep === 0) {
          g.bossChainStep = 1;
          // Continue through the first landing to the opposite wall.
          const goLeft = e.dir < 0;
          g.bossDiveTargetX = goLeft ? leftBound + 8 : rightBound - 8;
          g.bossSubPhase = 0;
          e.vy = -660;
          g.bossTimer = 0.28;
          g.cue("leap");
          return;
        }
        g.bossSubPhase = 3;
        e.recovery = g.bossTimer = 0.66;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "glacialBreath") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = phase >= 3 ? 0.90 : 1.02;
        g.cue("roar", undefined, cfg.id);
        g.blasts.push({
          x: e.x + e.dir * 26,
          y: floorY - 38,
          r: 350,
          warn: 0.01,
          active: phase >= 3 ? 0.88 : 1.0,
          color: "#9be8ff",
          kind: "breath",
          dir: e.dir,
          angle: 0,
          sweepTo: phase >= 3 ? -1.06 : -0.96, // Sweeps upward 0° -> 55°!
          spread: 0.22,
          dmg: 1,
        });
      }
    } else if (g.bossSubPhase === 1) {
      if (g.bossTimer <= 0) {
        if (phase >= 3) {
          g.effects.push({ x: e.x + e.dir * 50, y: floorY - 58, age: 0, angle: 0, color: cfg.accent, kind: "roar" });
        }
        g.bossSubPhase = 2;
        e.recovery = g.bossTimer = 0.56;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "rimeCaltrops") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        e.recovery = g.bossTimer = 0.72;
        g.cue("roar", undefined, cfg.id);
        // Cap total active caltrops at 4 so arena stays super clean!
        const existing = g.traps.filter((tr) => tr.kind === "caltrop").length;
        const toSpawn = Math.max(1, Math.min(3, 4 - existing));
        for (let i = 0; i < toSpawn; i++) {
          const cx = limit(
            arena.x + 140 + ((arena.w - 280) * (i + 0.5)) / toSpawn + (g.random() * 80 - 40),
            leftBound + 30,
            rightBound - 30,
          );
          g.traps.push({
            kind: "caltrop",
            x: cx,
            y: floorY,
            r: 22,
            warn: 0.54 + i * 0.12,
            life: 10.0,
            maxLife: 10.0,
            color: "#9be8ff",
            hp: 1,
            dmg: 1,
          });
        }
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "phantomPack") {
    if (g.bossSubPhase === 0) {
      e.vy = 0;
      if (advanceArcFlight(g, e, 34) || g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        e.vy = 0;
        e.x = g.bossDiveTargetX;
        e.y = g.bossDiveTargetY;
        e.dir = e.x < arena.x + arena.w * 0.5 ? 1 : -1;
        windUp(g, e, 0.54);
        g.cue("roar", undefined, cfg.id);
      }
    } else if (g.bossSubPhase === 1) {
      e.vy = 0;
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 2;
        g.bossTimer = phase >= 3 ? 0.96 : 0.68;
        // Stagger entry at the wall so the third wolf survives offscreen culling.
        const spawnX = e.dir > 0 ? leftBound : rightBound;
        for (let i = 0; i < (phase >= 3 ? 3 : 2); i++) {
          g.mirages.push({
            kind: "wolf",
            x: spawnX,
            warn: i * 0.375,
            y: floorY,
            vx: e.dir * 520,
            vy: -320,
            dir: e.dir,
            life: 2.1,
            maxLife: 2.1,
            color: "#9be8ff",
            pogoable: true,
          });
        }
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 2) {
      e.vy = 0;
      if (g.bossTimer <= 0) {
        // Garmr dives diagonally right behind the spectral pack!
        const targetX = limit(p.x, leftBound + 20, rightBound - 20);
        g.cue("bossAttack", undefined, cfg.id);
        launchDive(g, e, targetX, floorY, 840);
        g.bossSubPhase = 3;
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 3) {
      if (advanceDive(g, e, g.bossDiveTargetX, floorY, stepDt)) {
        e.y = floorY;
        e.vy = 0;
        g.shake = 0.18;
        slamImpact(g, e);
        g.bossSubPhase = 4;
        e.recovery = g.bossTimer = 0.72;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FLOOR 2 — MINORHINOCEROS (5 Bespoke Armored Boiling Juggernaut Moves)
  // ═══════════════════════════════════════════════════════════════════════════
  if (g.bossMove === "hornPlow") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 1.25;
        e.lunge = 1.25;
        e.pogoable = true;
        g.bossBurstCount = 0;
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 1) {
      e.lunge = Math.max(0, g.bossTimer);
      const spd = phase >= 3 ? 810 : phase >= 2 ? 760 : 690;
      const nextX = e.x + e.dir * spd * dt;
      const hitWall = nextX <= leftBound || nextX >= rightBound;
      e.x = limit(nextX, leftBound, rightBound);

      // Kick up 2-3 deflectable slag rocks in wake!
      if (g.bossBurstCount < 3 && Math.floor(g.bossTimer * 3.8) !== Math.floor((g.bossTimer + stepDt) * 3.8)) {
        g.bossBurstCount++;
        fireBolt(g, e, {
          x: e.x - e.dir * 24,
          y: floorY - 30,
          dx: -e.dir * (140 + g.bossBurstCount * 55),
          dy: -420 - g.bossBurstCount * 30,
          ay: 880,
          life: 2.2,
          heavy: false,
          deflectable: true,
          kind: "boulder",
          color: "#ff8c4e",
        });
      }

      if (hitWall) {
        e.lunge = 0;
        e.pogoable = false;
        g.shake = 0.26;
        slamImpact(g, e);
        // Horn wedges deep into the arena wall for a 1.15s punish / Focus Heal!
        startExposed(g, e, "wedged", 1.15, "HORN WEDGED!");
      } else if (g.bossTimer <= 0) {
        e.lunge = 0;
        e.pogoable = false;
        g.bossSubPhase = 2;
        e.recovery = g.bossTimer = 0.64;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "boilerRicochet") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 1.4;
        e.lunge = 1.4;
        e.rolling = true;
        e.pogoable = true;
        e.armoredFront = true; // Front clanks; top crown is pogoable!
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 1) {
      // Phase A: Flat ground roll to the far wall (pogo-rideable!)
      e.lunge = Math.max(0, g.bossTimer);
      const nextX = e.x + e.dir * (phase >= 3 ? 800 : 710) * dt;
      const hitWall = nextX <= leftBound || nextX >= rightBound;
      e.x = limit(nextX, leftBound, rightBound);
      if (hitWall || g.bossTimer <= 0) {
        // Shorter hops in the final phase leave time for a second rebound.
        e.dir *= -1;
        g.bossSubPhase = 2;
        g.bossTimer = 0.92;
        e.lunge = 0.92;
        e.vy = phase >= 3 ? -610 : -760;
        g.bossDiveTargetX = limit(p.x, leftBound + 40, rightBound - 40);
        g.shake = 0.18;
        slamImpact(g, e);
      }
    } else if (g.bossSubPhase === 2) {
      e.lunge = Math.max(0, g.bossTimer);
      const stepVx = limit((g.bossDiveTargetX - e.x) * 2.2, -520, 520);
      e.x = limit(e.x + stepVx * dt, leftBound, rightBound);
      if (e.y >= floorY - 2 && e.vy >= 0 && g.bossTimer < 0.78) {
        if (phase >= 3 && g.bossRollBounces === 0) {
          g.bossRollBounces++;
          g.bossDiveTargetX = limit(p.x, leftBound + 40, rightBound - 40);
          e.dir = Math.sign(g.bossDiveTargetX - e.x) || e.dir;
          e.vy = -540;
          e.lunge = g.bossTimer = 0.80;
          slamImpact(g, e);
          return;
        }
        e.rolling = false;
        e.pogoable = false;
        e.armoredFront = false;
        e.lunge = 0;
        g.shake = 0.22;
        slamImpact(g, e);
        if (phase >= 2) {
          for (const side of [-1, 1]) {
            fireBolt(g, e, {
              x: e.x,
              y: floorY - 20,
              dx: side * 220,
              dy: -240,
              ay: 720,
              life: 1.4,
              heavy: false,
              color: "#ff8c4e",
              kind: "cinder",
            });
          }
        }
        g.bossSubPhase = 3;
        e.recovery = g.bossTimer = 0.68;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "gauntletGeysers") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        e.recovery = g.bossTimer = 0.92;
        e.sweepActive = 0.20;
        g.shake = 0.22;
        slamImpact(g, e);
        // Short frontal gauntlet clap blast
        g.blasts.push({
          x: e.x + e.dir * 86,
          y: floorY - 52,
          r: 82,
          warn: 0.01,
          active: 0.24,
          color: "#ff8c4e",
          kind: "clap",
          dmg: 1,
        });
        // Use the longer side when cornered, keeping the nearest pillar 135px clear.
        const room = e.dir > 0 ? rightBound - e.x : e.x - leftBound;
        const march = phase >= 3 && room < 390 ? -e.dir : e.dir;
        const span = march > 0 ? rightBound - e.x : e.x - leftBound;
        for (let i = 1; i <= (phase >= 3 ? 4 : 3); i++) {
          const dist = phase >= 3 ? 165 + (i - 1) * Math.min(120, (span - 185) / 3) : 140 + i * 145;
          const px = limit(e.x + march * dist, leftBound + 20, rightBound - 20);
          g.pillars.push({
            x: px,
            w: 50,
            warn: 0.36 + i * 0.22,
            active: 0.50,
            y: floorY,
            color: "#ff8c4e",
          });
        }
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "anvilFlop") {
    if (g.bossSubPhase === 0) {
      e.x = limit(e.x + Math.sign(p.x - e.x) * 240 * dt, leftBound, rightBound);
      if (g.bossTimer <= 0 || e.y <= floorY - 245) {
        g.bossSubPhase = 1;
        e.vy = 0;
        g.bossDiveTargetX = limit(p.x, leftBound + 24, rightBound - 24);
        g.bossDiveTargetY = floorY;
        windUp(g, e, 0.44);
      }
    } else if (g.bossSubPhase === 1) {
      e.vy = 0;
      if (g.bossTimer <= 0) {
        launchDive(g, e, g.bossDiveTargetX, floorY, 1080);
      }
    } else if (g.bossSubPhase === 2) {
      if (advanceDive(g, e, g.bossDiveTargetX, floorY, stepDt)) {
        e.y = floorY;
        e.vy = 0;
        g.shake = 0.28;
        slamImpact(g, e);
        for (const side of [-1, 1]) {
          fireBolt(g, e, {
            x: e.x,
            y: floorY - 14,
            kind: "wave",
            dx: side * 340,
            dy: 0,
            life: 2.6,
            heavy: true,
            color: "#ff8c4e",
            dmg: 2,
          });
        }
        // Shake loose 2 deflectable ceiling slag chunks!
        for (const off of [-170, 170]) {
          const rx = limit(e.x + off, leftBound + 30, rightBound - 30);
          fireBolt(g, e, {
            x: rx,
            y: arena.y + 24,
            dx: 0,
            dy: 110,
            ay: 540,
            delay: 0.25,
            life: 2.2,
            heavy: false,
            deflectable: true,
            kind: "boulder",
            color: "#ff8c4e",
          });
        }
        g.bossSubPhase = 3;
        e.recovery = g.bossTimer = 0.72;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "volcanicUppercut") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        // Steep anti-air diagonal horn-scoop flinging 3 arcing cinders
        g.bossSubPhase = 1;
        g.bossTimer = 0.42;
        e.vy = -660;
        e.sweepActive = 0.24;
        g.cue("slash");
        for (let i = 0; i < 3; i++) {
          fireBolt(g, e, {
            x: e.x + e.dir * 20,
            y: e.y - 45,
            dx: e.dir * (160 + i * 115),
            dy: -460 + i * 35,
            ay: 840,
            life: 2.2,
            heavy: false,
            kind: "cinder",
            color: "#ff8c4e",
          });
        }
      }
    } else if (g.bossSubPhase === 1) {
      e.x = limit(e.x + e.dir * 280 * dt, leftBound, rightBound);
      if (g.bossTimer <= 0 && e.y >= floorY - 2) {
        // Chains into a Superheated Horn-Plow leaving burning slag patches!
        e.dir = Math.sign(p.x - e.x) || e.dir;
        g.bossSubPhase = 2;
        g.bossTimer = 0.85;
        e.lunge = 0.85;
        e.pogoable = true;
        g.bossBurstCount = 0;
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 2) {
      e.lunge = Math.max(0, g.bossTimer);
      const nextX = e.x + e.dir * 770 * dt;
      const hitWall = nextX <= leftBound || nextX >= rightBound;
      e.x = limit(nextX, leftBound, rightBound);
      if (g.bossBurstCount < 4 && Math.floor(g.bossTimer * 6) !== Math.floor((g.bossTimer + stepDt) * 6)) {
        g.bossBurstCount++;
        g.traps.push({
          kind: "slag",
          x: e.x - e.dir * 28,
          y: floorY,
          r: 28,
          warn: 0.15,
          life: 2.2,
          maxLife: 2.2,
          color: "#ff6a2e",
          dmg: 1,
        });
      }
      if (hitWall || g.bossTimer <= 0) {
        e.lunge = 0;
        e.pogoable = false;
        g.shake = 0.26;
        slamImpact(g, e);
        g.bossBoilerCount = 0;
        startExposed(g, e, "overheat", 1.35, "OVERHEAT DAZE!");
      }
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FLOOR 3 — MANTICORE MATRIARCH (6 Bespoke Flying / Platform / Mirage Moves!)
  // ═══════════════════════════════════════════════════════════════════════════
  if (g.bossMove === "scytheSkim") {
    if (g.bossSubPhase === 0) {
      if (advanceArcFlight(g, e, 16) || g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossAnchorX = e.x;
        g.bossAnchorY = e.y;
        const endX = e.dir > 0 ? rightBound - 36 : leftBound + 36;
        g.bossDiveTargetX = endX;
        g.bossDiveTargetY = floorY - 82;
        g.bossDiveDuration = g.bossTimer = 0.68;
        e.lunge = 0.68;
        e.pogoable = true; // Smooth U-swoop: jump & pogo her wings/mane OR parry!
        g.cue("dash");
        if (phase >= 3) {
          // P3 trails a clearly telegraphed Mirage echo along the low swoop lane
          g.mirages.push({
            kind: "manticore",
            x: e.x - e.dir * 86,
            y: floorY - 46,
            vx: e.dir * 660,
            vy: 0,
            dir: e.dir,
            life: 0.78,
            maxLife: 0.78,
            color: "#ffd166",
            pogoable: true,
          });
        }
      }
    } else if (g.bossSubPhase === 1) {
      // Vengefly / Grimm graceful parabolic U-swoop dipping cleanly across the floor combat band
      const dur = Math.max(0.01, g.bossDiveDuration);
      const t = limit(1 - g.bossTimer / dur, 0, 1);
      const easeX = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      e.x = limit(g.bossAnchorX + (g.bossDiveTargetX - g.bossAnchorX) * easeX, leftBound + 20, rightBound - 20);
      const dip = Math.sin(Math.PI * t);
      e.y = g.bossAnchorY + (g.bossDiveTargetY - g.bossAnchorY) * t + dip * 88;
      e.lunge = Math.max(0, g.bossTimer);
      if (t >= 1 || g.bossTimer <= 0) {
        e.lunge = 0;
        e.pogoable = false;
        g.bossSubPhase = 2;
        e.dir = Math.sign(p.x - e.x) || -e.dir;
        e.recovery = g.bossTimer = 0.56;
      }
    } else {
      // Settle smoothly into reachable low hover for a crisp melee punish
      e.y += (floorY - 72 - e.y) * Math.min(1, dt * 6);
      if (g.bossTimer <= 0) {
        finishMove(g, e, cfg, phase, absDx);
      }
    }
    return;
  }

  if (g.bossMove === "perchPounceManticore") {
    if (g.bossSubPhase === 0) {
      if (advanceArcFlight(g, e, 28) || g.bossTimer <= 0) {
        // Perches visibly on the y:332 one-way platform — reachable in one single jump & up-slashable!
        e.x = g.bossDiveTargetX;
        e.y = g.bossDiveTargetY;
        e.dir = Math.sign(p.x - e.x) || 1;
        g.bossSubPhase = 1;
        g.bossDiveTargetX = limit(p.x, leftBound + 30, rightBound - 30);
        g.bossDiveTargetY = floorY;
        windUp(g, e, 0.44);
      }
    } else if (g.bossSubPhase === 1) {
      if (g.bossTimer <= 0) {
        launchDive(g, e, g.bossDiveTargetX, floorY, 960);
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 2) {
      if (advanceDive(g, e, g.bossDiveTargetX, floorY, stepDt)) {
        e.y = floorY;
        e.sweepActive = 0.22;
        g.shake = 0.20;
        slamImpact(g, e);
        // 180° venomous tail-snap wave
        for (const side of [-1, 1]) {
          fireBolt(g, e, {
            x: e.x,
            y: floorY - 14,
            kind: "wave",
            dx: side * 320,
            dy: 0,
            life: 2.2,
            heavy: true,
            color: "#ffd166",
            dmg: 2,
          });
        }
        // Grounded wing-fold recovery -> great melee punish!
        g.bossSubPhase = 3;
        e.recovery = g.bossTimer = 0.74;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "venomSnare") {
    if (g.bossSubPhase === 0) {
      if (advanceArcFlight(g, e, 24) || g.bossTimer <= 0) {
        e.x = g.bossDiveTargetX;
        e.y = g.bossDiveTargetY;
        e.dir = Math.sign(p.x - e.x) || 1;
        g.bossSubPhase = 1;
        windUp(g, e, 0.54);
        // String 3 (P2+: 4) Silksong-style amber venom-silk lines across arena,
        // ALWAYS leaving either center floor or opposite platform completely safe!
        const safeCenter = g.random() < 0.5;
        const lines: [number, number, number, number][] = safeCenter
          ? [
              [arena.x + 60, arena.y + 40, arena.x + 360, floorY],
              [arena.x + arena.w - 60, arena.y + 40, arena.x + arena.w - 360, floorY],
              [arena.x + 120, floorY - 235, arena.x + arena.w - 120, floorY - 235],
            ]
          : [
              [arena.x + 320, arena.y + 40, arena.x + 560, floorY],
              [arena.x + arena.w - 320, arena.y + 40, arena.x + arena.w - 560, floorY],
              [arena.x + 100, floorY - 38, arena.x + arena.w - 100, floorY - 38],
            ];
        if (phase >= 2) {
          lines.push([arena.x + arena.w * 0.5, arena.y + 30, arena.x + arena.w * 0.5, floorY - 120]);
        }
        for (const [x1, y1, x2, y2] of lines) {
          g.snareLines.push({
            x1,
            y1,
            x2,
            y2,
            warn: 0.68,
            active: 0.46,
            color: "#ffd166",
            dmg: 1,
          });
        }
      }
    } else if (g.bossSubPhase === 1) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 2;
        e.recovery = g.bossTimer = 0.68; // Stays perched on one-way platform & vulnerable!
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "mirageTwinDive") {
    if (g.bossSubPhase === 0) {
      if (advanceArcFlight(g, e, 24) || g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        e.x = g.bossDiveTargetX;
        e.y = g.bossDiveTargetY;
        e.dir = Math.sign(p.x - e.x) || 1;
        const leftPlatX = arena.x + 222;
        const rightPlatX = arena.x + 717;
        const mirageX = Math.abs(e.x - leftPlatX) < Math.abs(e.x - rightPlatX) ? rightPlatX : leftPlatX;
        g.bossDiveTargetX = limit(p.x, leftBound + 40, rightBound - 40);
        // Spawn Mirage twin above the opposite platform with crisp warning!
        const mDir = Math.sign(p.x - mirageX) || -e.dir;
        g.mirages.push({
          kind: "manticore",
          x: mirageX,
          y: floorY - 220,
          vx: 0,
          vy: 0,
          dir: mDir,
          warn: 0.36,
          targetX: limit(p.x, leftBound + 40, rightBound - 40),
          targetY: floorY,
          life: 1.05,
          maxLife: 1.05,
          color: "#ffd166",
          pogoable: true,
        });
        windUp(g, e, phase >= 2 ? 0.68 : 0.52);
      }
    } else if (g.bossSubPhase === 1) {
      // Real Matriarch dives right after Mirage!
      if (g.bossTimer <= 0) {
        launchDive(g, e, g.bossDiveTargetX, floorY, 960);
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 2) {
      if (advanceDive(g, e, g.bossDiveTargetX, floorY, stepDt)) {
        e.y = floorY;
        g.shake = 0.22;
        slamImpact(g, e);
        // Stinger lodges in floor for 0.90s tug-free grounded punish!
        startExposed(g, e, "wedged", 0.90, "STINGER STUCK!");
      }
    }
    return;
  }

  if (g.bossMove === "siroccoGale") {
    if (g.bossSubPhase === 0) {
      if (advanceArcFlight(g, e, 24) || g.bossTimer <= 0) {
        e.x = g.bossDiveTargetX;
        e.y = g.bossDiveTargetY;
        e.dir = e.x < arena.x + arena.w * 0.5 ? 1 : -1;
        g.bossSubPhase = 1;
        g.bossTimer = 1.30;
        g.bossBurstCount = 0;
        g.cue("roar", undefined, cfg.id);
      }
    } else if (g.bossSubPhase === 1) {
      // Fair directional Sirocco gale (125 px/s: biases spacing without locking out dashes/movement)
      g.windForce = e.dir * 125;
      const interval = phase >= 3 ? 0.38 : 0.50;
      if (g.bossBurstCount < (phase >= 3 ? 3 : 2) && g.bossTimer <= 1.05 - g.bossBurstCount * interval) {
        g.cue("bossAttack", undefined, cfg.id);
        const highLane = g.bossBurstCount === 1;
        g.bossBurstCount++;
        fireBolt(g, e, {
          x: e.x + e.dir * 32,
          y: highLane ? 290 : floorY - 38,
          dx: e.dir * 340,
          dy: 0,
          life: 2.6,
          heavy: false,
          kind: "crescent",
          color: "#ffd166",
        });
        g.cue("cast");
      }
      if (g.bossTimer <= 0) {
        g.windForce = 0;
        g.bossSubPhase = 2;
        // Snappy swoop-down onto the floor for a clear melee punish window!
        startFlight(g, e, limit(e.x + e.dir * 110, leftBound + 60, rightBound - 60), floorY, 0.26);
      }
    } else if (g.bossSubPhase === 2) {
      if (advanceArcFlight(g, e, -12) || g.bossTimer <= 0) {
        e.y = floorY;
        g.bossSubPhase = 3;
        e.recovery = g.bossTimer = 0.78;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "mirageChorus") {
    if (g.bossSubPhase === 0) {
      if (advanceArcFlight(g, e, 24) || g.bossTimer <= 0) {
        e.x = g.bossDiveTargetX;
        e.y = g.bossDiveTargetY;
        g.bossSubPhase = 1;
        windUp(g, e, 0.68);
        // 2 criss-cross snare lines + clearly telegraphed floor mirage skim (NEVER instant blindside!)
        g.snareLines.push(
          { x1: arena.x + 80, y1: arena.y + 40, x2: arena.x + arena.w - 80, y2: floorY - 120, warn: 0.64, active: 0.45, color: "#ffd166", dmg: 1 },
          { x1: arena.x + arena.w - 80, y1: arena.y + 40, x2: arena.x + 80, y2: floorY - 120, warn: 0.64, active: 0.45, color: "#ffd166", dmg: 1 },
        );
        g.mirages.push({
          kind: "manticore",
          x: leftBound + 20,
          y: floorY - 46,
          vx: 0,
          vy: 0,
          dir: 1,
          warn: 0.36,
          targetX: rightBound - 20,
          targetY: floorY - 46,
          life: 1.35,
          maxLife: 1.35,
          color: "#ffd166",
          pogoable: true,
        });
      }
    } else if (g.bossSubPhase === 1) {
      if (g.bossTimer <= 0) {
        launchDive(g, e, arena.x + arena.w * 0.5, floorY, 960);
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 2) {
      if (advanceDive(g, e, arena.x + arena.w * 0.5, floorY, stepDt)) {
        e.y = floorY;
        g.shake = 0.26;
        slamImpact(g, e);
        // Fire mane burst FIRST — never blow up the player during EXHAUSTED!
        g.blasts.push({
          x: e.x,
          y: floorY - 46,
          r: 125,
          warn: 0.34,
          active: 0.24,
          color: "#ffd166",
          kind: "mane",
          dmg: 2,
        });
        g.bossSubPhase = 3;
        g.bossTimer = 0.64;
      }
    } else if (g.bossSubPhase === 3) {
      if (g.bossTimer <= 0) {
        startExposed(g, e, "exhausted", 1.10, "EXHAUSTED!");
      }
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FLOOR 4 — MINOTAURUS (6 Bespoke Kanabo Weapon-Master & Berserker Moves!)
  // ═══════════════════════════════════════════════════════════════════════════
  if (g.bossMove === "tempoSmash") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        const isFinisher = g.bossSweepStep === 1 || g.bossSweepStep === 2;
        const stepDist = isFinisher ? 72 : 54;
        g.bossSubPhase = 1;
        g.bossDiveDuration = g.bossTimer = 0.18;
        e.sweepActive = 0.18;
        g.bossAnchorX = e.x;
        g.bossDiveTargetX = limit(e.x + e.dir * stepDist, leftBound, rightBound);
        g.bossBurstCount = 0;
        g.bossRollBounces = 0;
        g.cue("slash");
      }
    } else if (g.bossSubPhase === 1) {
      const dur = Math.max(0.01, g.bossDiveDuration);
      const t = limit(1 - g.bossTimer / dur, 0, 1);
      const ease = t * t * (3 - 2 * t);
      e.x = g.bossAnchorX + (g.bossDiveTargetX - g.bossAnchorX) * ease;
      const isFinisher = g.bossSweepStep === 1 || g.bossSweepStep === 2;
      const reach = cleaveReach(cfg.id);
      const strikeBox = getBossStrikeHitbox(e, reach, 96);
      if (!g.bossBurstCount && (
        aabbIntersectsAABB(g.getPlayerHurtbox(), strikeBox) ||
        (g.parryTimer > 0 && aabbIntersectsAABB(getPlayerParryBox(g.playerBoxState()), strikeBox))
      )) {
        g.bossBurstCount = 1;
        if (strikeParried(g, e, isFinisher ? heavyDmg : 1, e.y - 42)) return;
      }
      if (g.bossSweepStep === 1 && !g.bossRollBounces && t >= 0.55) {
        g.bossRollBounces = 1;
        // Beat 2 Delayed Guillotine Slam!
        g.shake = 0.26;
        slamImpact(g, e);
        for (const side of [-1, 1]) {
          fireBolt(g, e, {
            x: e.x,
            y: floorY - 14,
            kind: "wave",
            dx: side * 340,
            dy: 0,
            life: 2.6,
            heavy: true,
            color: "#9bf060",
            dmg: 2,
          });
        }
      }
      if (g.bossTimer <= 0) {
        e.x = g.bossDiveTargetX;
        if (g.bossSweepStep === 0) {
          // P2+ anti-greed upward rip-back if player hugs knees right after Beat 1!
          if (phase >= 2 && absDx < 105 && !g.bossFeinted) {
            g.bossFeinted = true;
            g.bossSweepStep = 2;
            e.dir = Math.sign(p.x - e.x) || e.dir;
            g.bossSubPhase = 0;
            windUp(g, e, 0.24);
            return;
          }
          // Beat 2: Delayed 0.56s high overhead guillotine hoist!
          g.bossSweepStep = 1;
          e.dir = Math.sign(p.x - e.x) || e.dir;
          g.bossSubPhase = 0;
          windUp(g, e, 0.56);
        } else if (g.bossSweepStep === 2) {
          // After rip-back, go to Beat 2 guillotine slam!
          g.bossSweepStep = 1;
          e.dir = Math.sign(p.x - e.x) || e.dir;
          g.bossSubPhase = 0;
          windUp(g, e, 0.52);
        } else {
          // Kanabo embeds in stone for 0.68s yank-out punish!
          startExposed(g, e, "wedged", 0.68, "CLUB STUCK!");
        }
      }
    }
    return;
  }

  if (g.bossMove === "ironBatting") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 0.16;
        e.sweepActive = 0.16;
        g.shake = 0.18;
        g.cue("slash");
        // Golf-swing 2-3 deflectable iron boulders at staggered angles!
        const shots = phase >= 2 ? 3 : 2;
        for (let i = 0; i < shots; i++) {
          const lineDrive = i === 0;
          const bouncing = i === 2;
          fireBolt(g, e, {
            x: e.x + e.dir * 42,
            y: floorY - (lineDrive ? 30 : 54),
            dx: e.dir * (lineDrive ? 460 : bouncing ? 310 : 340),
            dy: lineDrive ? -20 : bouncing ? -340 : -430,
            ay: lineDrive ? 0 : 760,
            bounces: bouncing ? 2 : 0,
            floorY,
            delay: i * 0.22,
            life: 3.0,
            heavy: false,
            deflectable: true, // Slashing knocks boulder back into Minotaurus!
            kind: "boulder",
            color: "#9bf060",
          });
        }
      }
    } else if (g.bossSubPhase === 1 && g.bossTimer <= 0) {
      g.bossSubPhase = 2;
      e.recovery = g.bossTimer = 0.68;
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "seismicVault") {
    if (g.bossSubPhase === 0) {
      e.x = limit(e.x + Math.sign(p.x - e.x) * 260 * dt, leftBound, rightBound);
      if (g.bossTimer <= 0 || e.y <= floorY - 240) {
        g.bossSubPhase = 1;
        e.vy = 0;
        g.bossDiveTargetX = limit(p.x, leftBound + 40, rightBound - 40);
        g.bossDiveTargetY = floorY;
        windUp(g, e, 0.42);
      }
    } else if (g.bossSubPhase === 1) {
      e.vy = 0;
      if (g.bossTimer <= 0) {
        launchDive(g, e, g.bossDiveTargetX, floorY, 1080);
      }
    } else if (g.bossSubPhase === 2) {
      if (advanceDive(g, e, g.bossDiveTargetX, floorY, stepDt)) {
        e.y = floorY;
        e.vy = 0;
        g.shake = 0.26;
        slamImpact(g, e);
        // Sequential delayed floor fracture spikes radiating outward!
        const dir = Math.sign(p.x - e.x) || e.dir;
        for (let i = 1; i <= 4; i++) {
          const px = limit(e.x + dir * (105 + i * 135), leftBound + 16, rightBound - 16);
          g.pillars.push({
            x: px,
            w: 48,
            warn: 0.34 + i * 0.22,
            active: 0.48,
            y: floorY,
            color: "#9bf060",
          });
        }
        // P3 chains a second vault, jamming club deep for 0.95s!
        if (phase >= 3 && g.bossChainStep === 0) {
          g.bossChainStep = 1;
          g.bossSubPhase = 0;
          e.vy = -700;
          g.bossTimer = 0.30;
          g.cue("leap");
          return;
        }
        if (g.bossChainStep > 0) {
          startExposed(g, e, "wedged", 0.95, "CLUB JAMMED!");
        } else {
          g.bossSubPhase = 3;
          e.recovery = g.bossTimer = 0.68;
        }
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "kanaboCyclone") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 1.02;
        e.lunge = 1.02;
        e.pogoable = true; // Top crown explicitly pogo-safe!
        e.armoredFront = true;
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 1) {
      e.lunge = Math.max(0, g.bossTimer);
      const nextX = e.x + e.dir * 520 * dt;
      const hitWall = nextX <= leftBound + 20 || nextX >= rightBound - 20;
      e.x = limit(nextX, leftBound + 20, rightBound - 20);
      if (hitWall || g.bossTimer <= 0) {
        e.lunge = 0;
        e.pogoable = false;
        e.armoredFront = false;
        // The sparks become low ground waves in the final phase.
        for (const side of [-1, 1]) {
          fireBolt(g, e, {
            x: e.x,
            y: floorY - (phase >= 3 ? 14 : 22),
            kind: phase >= 3 ? "wave" : "normal",
            dx: side * 340,
            dy: 0,
            life: 1.8,
            heavy: false,
            color: "#9bf060",
          });
        }
        startExposed(g, e, "dazed", 0.78, "DIZZY!");
      }
    }
    return;
  }

  if (g.bossMove === "bullGore") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 0.58;
        e.lunge = 0.58;
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 1) {
      e.lunge = Math.max(0, g.bossTimer);
      // Linear braking gore-charge (skids to a halt before the wall — never bounces!)
      const nextX = e.x + e.dir * 790 * dt;
      const nearWall = nextX <= leftBound + 34 || nextX >= rightBound - 34;
      e.x = limit(nextX, leftBound + 34, rightBound - 34);
      if (phase >= 3 && Math.floor(g.bossTimer * 9) !== Math.floor((g.bossTimer + stepDt) * 9)) {
        g.traps.push({
          kind: "slag",
          x: e.x - e.dir * 26,
          y: floorY,
          r: 22,
          warn: 0.12,
          life: 1.4,
          maxLife: 1.4,
          color: "#9bf060",
          dmg: 1,
        });
      }
      if (nearWall || g.bossTimer <= 0) {
        e.lunge = 0;
        e.sweepActive = 0.18;
        g.cue("slash");
        g.bossSubPhase = 2;
        e.recovery = g.bossTimer = 0.72; // Whiffed upward horn-toss back opening!
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "awakenedFrenzy") {
    if (g.bossSubPhase === 0) {
      const stepX = limit((g.bossDiveTargetX - e.x) * Math.min(1, dt * 8), -1200 * dt, 1200 * dt);
      e.x += stepX;
      if (g.bossTimer <= 0 && e.y >= floorY - 2) {
        g.bossSubPhase = 1;
        g.bossBurstCount = 0;
        e.dir = -1;
        windUp(g, e, 0.42);
      }
    } else if (g.bossSubPhase === 1) {
      if (g.bossTimer <= 0) {
        g.bossBurstCount++;
        e.sweepActive = 0.18;
        g.shake = 0.28;
        slamImpact(g, e);
        // Alternating left-right overhead slam + low ripple + 2 telegraphed rubble columns
        fireBolt(g, e, {
          x: e.x + e.dir * 24,
          y: floorY - 14,
          kind: "wave",
          dx: e.dir * 380,
          dy: 0,
          life: 2.5,
          heavy: true,
          color: "#9bf060",
          dmg: 2,
        });
        for (const off of [-210, 210]) {
          fireBolt(g, e, {
            x: limit(e.x + off + (g.bossBurstCount - 2) * 55, leftBound + 30, rightBound - 30),
            y: arena.y + 20,
            dx: 0,
            dy: 140,
            ay: 580,
            delay: 0.25,
            life: 2.0,
            heavy: false,
            deflectable: true,
            kind: "boulder",
            color: "#9bf060",
          });
        }
        if (g.bossBurstCount >= 3) {
          // Kanabo buries hilt-deep -> 1.55s Exhaustion Kneel (guaranteed Focus Heal!)
          startExposed(g, e, "exhausted", 1.55, "EXHAUSTED!");
        } else {
          e.dir *= -1;
          windUp(g, e, 0.46);
        }
      }
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FLOOR 5 — VICE WARDEN HANNYABAL (6 Bespoke Kessui Dance-Duelist Moves!)
  // ═══════════════════════════════════════════════════════════════════════════
  if (g.bossMove === "kashaWheel") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 0.64;
        e.lunge = 0.64;
        e.pogoable = true; // Pogo the flaming naginata wheel!
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 1) {
      e.lunge = Math.max(0, g.bossTimer);
      const nextX = e.x + e.dir * (phase >= 2 ? 870 : 820) * dt;
      const hitWall = nextX <= leftBound || nextX >= rightBound;
      e.x = limit(nextX, leftBound, rightBound);
      if (Math.floor(g.bossTimer * 10) !== Math.floor((g.bossTimer + stepDt) * 10)) {
        g.traps.push({
          kind: "slag",
          x: e.x - e.dir * 26,
          y: floorY,
          r: 18,
          warn: 0.08,
          life: phase >= 3 ? 0.85 : phase >= 2 ? 0.70 : 0.55,
          maxLife: 0.85,
          color: "#ff4e72",
          dmg: 1,
        });
      }
      if (hitWall || g.bossTimer <= 0) {
        e.lunge = 0;
        e.pogoable = false;
        g.bossSubPhase = 2;
        e.recovery = g.bossTimer = 0.56;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "poleVaultCrescent") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 0.52;
        g.bossDiveDuration = 0.52;
        g.bossAnchorX = e.x;
        // Vault cleanly over player's X -> micro-walk under his arc!
        g.bossDiveTargetX = limit(p.x + e.dir * 135, leftBound + 30, rightBound - 30);
        g.bossFeinted = false;
        g.cue("leap");
      }
    } else if (g.bossSubPhase === 1) {
      const prog = limit(1 - g.bossTimer / Math.max(0.01, g.bossDiveDuration), 0, 1);
      e.x = g.bossAnchorX + (g.bossDiveTargetX - g.bossAnchorX) * prog;
      e.y = floorY - Math.sin(prog * Math.PI) * 185;
      // Whip diagonal flaming crescent downward at apex!
      if (!g.bossFeinted && prog >= 0.45) {
        g.bossFeinted = true;
        e.sweepActive = 0.20;
        g.cue("slash");
        const a = Math.atan2(p.y - 24 - (e.y - 30), p.x - e.x);
        for (const offset of phase >= 3 ? [-0.24, 0.24] : [0]) {
          fireBolt(g, e, {
            x: e.x, y: e.y - 24,
            dx: Math.cos(a + offset) * 430, dy: Math.sin(a + offset) * 430,
            life: 1.8, heavy: true, kind: "crescent", color: cfg.accent, dmg: 2,
          });
        }
      }
      if (g.bossTimer <= 0) {
        e.y = floorY;
        e.vy = 0;
        g.bossSubPhase = 2;
        e.recovery = g.bossTimer = 0.62;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  // Guard poses only release an attack if the player's strike triggers the
  // counter in the engine. A backstab or guard break must stay silent.
  if (g.bossMove === "usurperRiposte" || g.bossMove === "dokuFugu") {
    if (e.parryStance === 0) {
      const countered = g.bossMove === "usurperRiposte"
        ? e.lunge > 0
        : g.bolts.some((b) => b.source === e && b.kind === "wave" && !b.age && !b.friendly);
      if (countered) g.cue("bossAttack", undefined, cfg.id);
    }
    e.parryStance = Math.max(0, g.bossTimer);
    if (g.bossTimer <= 0) {
      e.ripBackBlindspot = false;
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "scissorWaltz") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        e.recovery = g.bossTimer = 0.72;
        e.sweepActive = 0.18;
        g.cue("slash");
        // Metronomic LOW -> HIGH -> LOW (P3: 4th HIGH) spinning fire-sickles!
        const count = phase >= 3 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const high = i % 2 === 1;
          fireBolt(g, e, {
            x: e.x + e.dir * 26,
            y: floorY - (high ? 94 : 28),
            dx: e.dir * 380,
            dy: 0,
            delay: i * 0.24,
            life: 2.6,
            heavy: false,
            kind: "boomerang",
            originX: e.x,
            originY: floorY - (high ? 94 : 28),
            age: 0,
            returnAt: 0.92,
            returning: false,
            color: "#ff4e72",
          });
        }
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "heliLancer") {
    if (g.bossSubPhase === 0) {
      e.x = limit(e.x + Math.sign(p.x - e.x) * 280 * dt, leftBound, rightBound);
      if (g.bossTimer <= 0 || e.y <= floorY - 245) {
        g.bossSubPhase = 1;
        e.vy = 0;
        g.bossDiveTargetX = limit(p.x, leftBound + 24, rightBound - 24);
        g.bossDiveTargetY = floorY;
        windUp(g, e, 0.48);
      }
    } else if (g.bossSubPhase === 1) {
      e.vy = 0;
      if (g.bossTimer <= 0) {
        launchDive(g, e, g.bossDiveTargetX, floorY, 1080);
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 2) {
      if (advanceDive(g, e, g.bossDiveTargetX, floorY, stepDt)) {
        e.y = floorY;
        e.vy = 0;
        g.shake = 0.22;
        slamImpact(g, e);
        for (const side of [-1, 1]) {
          fireBolt(g, e, {
            x: e.x,
            y: floorY - 14,
            kind: "wave",
            dx: side * 360,
            dy: 0,
            life: 2.6,
            heavy: true,
            color: "#ff4e72",
            dmg: 2,
          });
        }
        g.bossSubPhase = 3;
        e.recovery = g.bossTimer = 0.62;
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "scorchingSpiral") {
    if (g.bossSubPhase === 0) {
      e.x += (g.bossDiveTargetX - e.x) * Math.min(1, dt * 8);
      e.y += (floorY - 128 - e.y) * Math.min(1, dt * 8);
      e.vy = 0;
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 0.04;
        g.bossBurstCount = 0;
        g.cue("roar", undefined, cfg.id);
      }
    } else if (g.bossSubPhase === 1) {
      e.vy = 0;
      e.y = floorY - 128;
      if (g.bossTimer <= 0) {
        g.bossBurstCount++;
        const highBeat = g.bossBurstCount % 2 === 0;
        // 3-beat deterministic rotating ember-curtain with crisp safe jump gaps!
        for (const side of [-1, 1]) {
          const angles = highBeat ? [-0.28, 0.08, 0.42] : [-0.12, 0.24, 0.52];
          for (const ang of angles) {
            fireBolt(g, e, {
              x: e.x + side * 24,
              y: e.y - 24,
              dx: side * Math.cos(ang) * 295,
              dy: Math.sin(ang) * 295,
              life: 2.6,
              heavy: false,
              color: "#ff4e72",
            });
          }
        }
        g.cue("cast");
        if (g.bossBurstCount >= 3) {
          // Drops to floor into 1.10s Exhausted Kneel (guaranteed Focus Heal!)
          startExposed(g, e, "exhausted", 1.10, "EXHAUSTED!");
        } else {
          g.bossTimer = 0.48;
        }
      }
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FLOOR 6 — CHIEF WARDEN MAGELLAN (7 Bespoke Venom Demon Final Boss Moves!)
  // ═══════════════════════════════════════════════════════════════════════════
  if (g.bossMove === "hydraTriple") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        const stepDist = g.bossSweepStep === 2 ? 96 : 62;
        g.bossSubPhase = 1;
        g.bossDiveDuration = g.bossTimer = 0.17;
        e.sweepActive = 0.17;
        g.bossAnchorX = e.x;
        g.bossDiveTargetX = limit(e.x + e.dir * stepDist, leftBound, rightBound);
        g.bossBurstCount = 0;
        g.bossRollBounces = 0;
        g.cue("slash");
      }
    } else if (g.bossSubPhase === 1) {
      const dur = Math.max(0.01, g.bossDiveDuration);
      const t = limit(1 - g.bossTimer / dur, 0, 1);
      const ease = t * t * (3 - 2 * t);
      e.x = g.bossAnchorX + (g.bossDiveTargetX - g.bossAnchorX) * ease;
      const reach = cleaveReach(cfg.id);
      const highArc = g.bossSweepStep === 1;
      const strikeBox = getBossStrikeHitbox(e, reach, 92, highArc ? 36 : 0);
      if (!g.bossBurstCount && (
        aabbIntersectsAABB(g.getPlayerHurtbox(), strikeBox) ||
        (g.parryTimer > 0 && aabbIntersectsAABB(getPlayerParryBox(g.playerBoxState()), strikeBox))
      )) {
        g.bossBurstCount = 1;
        if (strikeParried(g, e, g.bossSweepStep === 2 ? heavyDmg : 1, e.y - (highArc ? 96 : 30))) return;
      }
      if (!g.bossRollBounces && t >= 0.45) {
        g.bossRollBounces = 1;
        // Each beat snaps a sleek Hydra fang bolt at distinct elevation (low -> high -> lunging)
        const col = phase >= 3 ? "#ff3b6b" : "#d580ff";
        fireBolt(g, e, {
          x: e.x + e.dir * 34,
          y: floorY - (highArc ? 96 : 30),
          dx: e.dir * (g.bossSweepStep === 2 ? 460 : 350),
          dy: 0,
          life: 1.5,
          heavy: g.bossSweepStep === 2,
          kind: "fang",
          color: col,
          dmg: g.bossSweepStep === 2 ? 2 : 1,
        });
      }
      if (g.bossTimer <= 0) {
        e.x = g.bossDiveTargetX;
        g.bossSweepStep++;
        if (g.bossSweepStep < 3) {
          e.dir = Math.sign(p.x - e.x) || e.dir;
          g.bossSubPhase = 0;
          windUp(g, e, g.bossSweepStep === 2 ? 0.30 : 0.22);
        } else {
          g.bossSubPhase = 2;
          e.recovery = g.bossTimer = 0.64;
        }
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "venomRoad") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 1.25;
        e.lunge = 1.25;
        e.pogoable = true; // Pogo the rushing Venom Road serpent spine!
        g.cue("dash");
      }
    } else if (g.bossSubPhase === 1) {
      e.lunge = Math.max(0, g.bossTimer);
      const spd = 760 + phase * 32;
      const nextX = e.x + e.dir * spd * dt;
      const hitWall = nextX <= leftBound || nextX >= rightBound;
      e.x = limit(nextX, leftBound, rightBound);
      if (hitWall || g.bossTimer <= 0) {
        e.lunge = 0;
        e.pogoable = false;
        g.shake = 0.20;
        slamImpact(g, e, phase >= 3 ? "#ff3b6b" : "#d580ff");
        g.bossSubPhase = 2;
        e.recovery = g.bossTimer = phase >= 3 ? 0.55 : 0.68;
        if (phase >= 3) {
          g.traps.push({
            kind: "slag", x: e.x - e.dir * 54, y: floorY, r: 38,
            warn: 0.16, life: 0.55, maxLife: 0.55, color: "#ff3b6b", dmg: 1,
          });
        }
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "chloroMines") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        e.recovery = g.bossTimer = 0.85;
        g.cue("cast");
        const count = phase >= 2 ? 4 : 3;
        const col = phase >= 3 ? "#ff3b6b" : "#d580ff";
        // Plant clean non-overlapping sequential Chloro-Ball Mines across arena!
        const span = arena.w - 200;
        for (let i = 0; i < count; i++) {
          const mx = arena.x + 100 + (span * (i + 0.5)) / count + (g.random() * 40 - 20);
          g.traps.push({
            kind: "chloroMine",
            x: limit(mx, leftBound + 40, rightBound - 40),
            y: floorY - 26,
            r: 18,
            blastR: 88,
            warn: 0.92 + i * 0.34,
            life: 0.40,
            maxLife: 0.40,
            color: col,
            dmg: 2,
          });
        }
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "kinjiteWall") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        e.recovery = g.bossTimer = 1.95;
        g.cue("roar", undefined, cfg.id);
        // Sweep a full-height vertical crimson venom wall from the edge behind Magellan!
        const fromLeft = e.x < arena.x + arena.w * 0.5;
        const wallDir = fromLeft ? 1 : -1;
        g.blasts.push({
          x: fromLeft ? arena.x + 28 : arena.x + arena.w - 28,
          y: floorY,
          r: 0,
          width: 46,
          height: 390,
          dir: wallDir,
          vx: wallDir * (phase >= 3 ? 445 : 395),
          warn: 0.68,
          active: 2.6,
          color: "#ff3b6b",
          kind: "tidalWall",
          dmg: 2,
        });
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "demonClaws") {
    if (g.bossSubPhase === 0) {
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        e.recovery = g.bossTimer = 1.05;
        e.sweepActive = 0.24;
        g.shake = 0.26;
        g.cue("roar", undefined, cfg.id);
        // Ground-to-mid corrosive demon tendrils across 70% of the floor (double-jump / wall-jump!)
        g.blasts.push({
          x: e.x,
          y: floorY,
          r: 0,
          width: Math.round(arena.w * 0.68),
          height: 94,
          dir: e.dir,
          warn: 0.44,
          active: 0.72,
          color: "#ff3b6b",
          kind: "tendril",
          dmg: 2,
        });
      }
    } else if (g.bossTimer <= 0) {
      finishMove(g, e, cfg, phase, absDx);
    }
    return;
  }

  if (g.bossMove === "verdictPillars") {
    if (g.bossSubPhase === 0) {
      advanceArcFlight(g, e, 24);
      e.vy = 0;
      if (g.bossTimer <= 0) {
        g.bossSubPhase = 1;
        g.bossTimer = 0.05;
        g.bossBurstCount = 0;
        g.cue("roar", undefined, cfg.id);
      }
    } else if (g.bossSubPhase === 1) {
      e.vy = 0;
      e.y = floorY - 135;
      if (g.bossTimer <= 0) {
        g.bossBurstCount++;
        // 3 rhythmic waves of 4 vertical crimson pillars with guaranteed >=170px alternating safe lanes!
        const evenWave = g.bossBurstCount % 2 === 0;
        const step = (arena.w - 140) / 4;
        const shift = evenWave ? step * 0.5 : 0;
        for (let i = 0; i < 4; i++) {
          const px = limit(arena.x + 70 + i * step + shift, leftBound + 20, rightBound - 20);
          g.pillars.push({
            x: px,
            w: 52,
            warn: 0.64,
            active: 0.34,
            y: floorY,
            color: "#ff3b6b",
          });
        }
        g.cue("telegraph", undefined, cfg.id);
        if (g.bossBurstCount >= 3) {
          // Wave 3 ends in a 1.25s Toxic Recoil Kneel (guaranteed Focus Heal / burst!)
          startExposed(g, e, "recoil", 1.25, "TOXIC RECOIL!");
        } else {
          g.bossTimer = 1.04;
        }
      }
    }
    return;
  }

  // Safety fallback -> return to neutral
  finishMove(g, e, cfg, phase, absDx);
}
