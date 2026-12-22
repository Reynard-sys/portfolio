/**
 * Game-Dev 3-Layer Collision Architecture for The Great Escape
 * ────────────────────────────────────────────────────────────
 * Separates every fighter's geometry into three intentional layers:
 *   1. Pushbox  (cyan)  — Solid terrain & soft body-to-body bump separation.
 *   2. Hurtbox  (green) — State-aware vulnerable volume. Player hurtbox is
 *                         intentionally shrunk inside the sprite ("favor the
 *                         player" — eliminates frustration pixels on hat/coat).
 *                         Enemy & Boss hurtboxes match each bespoke silhouette.
 *   3. Hitbox   (red)   — Offensive attack volumes: AABB, Circle, Capsule,
 *                         Swept Segment (anti-tunneling), and Sweetspot zones.
 */

import type { BossConfig, BossId } from "./bosses";
import type { Enemy, Fruit, FruitCombatSpec } from "./engine";

export type AABB = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type Circle = {
  x: number;
  y: number;
  r: number;
};

export type Capsule = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  r: number;
};

export type MeleeHitbox = {
  /** Primary generous bounding/arc capsule (world space) */
  capsule: Capsule;
  /** Close-range core overlap AABB so hugging foes never slip behind the swing */
  core: AABB;
  /** Outer tipper / sweetspot zone (rewards spacing mastery) */
  sweetspot: Capsule;
  /** Origin point for line-of-sight and directional spark vectors */
  originX: number;
  originY: number;
  /** Direction vector of the swing */
  dirX: number;
  dirY: number;
  /** Whether this is a downward pogo swing */
  isDown: boolean;
};

export type PlayerBoxState = {
  x: number;
  y: number;
  dash: number;
  diveActive: boolean;
  wallSlide: number;
  ground: boolean;
  parryTimer: number;
  shadeActive: boolean;
  invincible: number;
  face: number;
};

// ============================================================================
// PURE GEOMETRIC INTERSECTION PRIMITIVES
// ============================================================================

export function aabbIntersectsAABB(a: AABB, b: AABB): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/** Exact overlap penetration vector on X and Y for two AABBs (positive when overlapping). */
export function aabbOverlap(a: AABB, b: AABB): { ox: number; oy: number } {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return { ox, oy };
}

export function circleIntersectsAABB(c: Circle, b: AABB): boolean {
  const cx = Math.max(b.x, Math.min(c.x, b.x + b.w));
  const cy = Math.max(b.y, Math.min(c.y, b.y + b.h));
  const dx = c.x - cx;
  const dy = c.y - cy;
  return dx * dx + dy * dy <= c.r * c.r;
}

export function closestPointOnAABB(px: number, py: number, b: AABB): { x: number; y: number } {
  return {
    x: Math.max(b.x, Math.min(px, b.x + b.w)),
    y: Math.max(b.y, Math.min(py, b.y + b.h)),
  };
}

/** Squared distance from a point to a line segment AB. */
export function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) {
    const ex = px - x1;
    const ey = py - y1;
    return ex * ex + ey * ey;
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  const ex = px - projX;
  const ey = py - projY;
  return ex * ex + ey * ey;
}

/** Liang-Barsky segment-vs-AABB intersection test. */
export function segmentIntersectsAABB(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  b: AABB,
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - b.x, b.x + b.w - x1, y1 - b.y, b.y + b.h - y1];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-6) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

/**
 * Exact Capsule-vs-AABB intersection (Minkowski sum approximation via expanded AABB + corner distance):
 * Checks if segment AB intersects the AABB expanded by radius `r` on X/Y, then verifies exact
 * rounded-corner distance when the segment passes only near a corner.
 */
export function capsuleIntersectsAABB(cap: Capsule, b: AABB): boolean {
  const expanded: AABB = {
    x: b.x - cap.r,
    y: b.y - cap.r,
    w: b.w + cap.r * 2,
    h: b.h + cap.r * 2,
  };
  if (!segmentIntersectsAABB(cap.x1, cap.y1, cap.x2, cap.y2, expanded)) {
    return false;
  }
  // Fast accept if segment touches the inner cross (horizontal or vertical slabs)
  if (
    segmentIntersectsAABB(cap.x1, cap.y1, cap.x2, cap.y2, {
      x: b.x - cap.r,
      y: b.y,
      w: b.w + cap.r * 2,
      h: b.h,
    }) ||
    segmentIntersectsAABB(cap.x1, cap.y1, cap.x2, cap.y2, {
      x: b.x,
      y: b.y - cap.r,
      w: b.w,
      h: b.h + cap.r * 2,
    })
  ) {
    return true;
  }
  // Corner test: check distance from all 4 AABB corners to segment AB
  const rSq = cap.r * cap.r;
  const x0 = b.x;
  const x1 = b.x + b.w;
  const y0 = b.y;
  const y1 = b.y + b.h;
  return (
    pointToSegmentDistSq(x0, y0, cap.x1, cap.y1, cap.x2, cap.y2) <= rSq ||
    pointToSegmentDistSq(x1, y0, cap.x1, cap.y1, cap.x2, cap.y2) <= rSq ||
    pointToSegmentDistSq(x0, y1, cap.x1, cap.y1, cap.x2, cap.y2) <= rSq ||
    pointToSegmentDistSq(x1, y1, cap.x1, cap.y1, cap.x2, cap.y2) <= rSq
  );
}

/** Continuous swept-circle-vs-AABB test (prevents fast projectiles from tunneling). */
export function sweptCircleIntersectsAABB(
  prevX: number,
  prevY: number,
  curX: number,
  curY: number,
  radius: number,
  target: AABB,
): boolean {
  return capsuleIntersectsAABB(
    { x1: prevX, y1: prevY, x2: curX, y2: curY, r: radius },
    target,
  );
}

// ============================================================================
// PLAYER BOXES (PUSHBOX, STATE-AWARE HURTBOX, PARRY GUARD BOX)
// ============================================================================

/** Solid terrain & body-bump pushbox (22x44 anchored at feet). */
export function getPlayerPushbox(x: number, y: number): AABB {
  return { x: x - 11, y: y - 44, w: 22, h: 44 };
}

/**
 * Favor-the-Player Hurtbox:
 * Shaves ~30% width & ~32% height off the visual sprite (straw hat brim, billowing coat, boots)
 * so grazing attacks create heroic near-misses instead of "frustration pixel" hits.
 * Dynamically compresses during horizontal dashes for elusive low-profile dodges!
 */
export function getPlayerHurtbox(state: PlayerBoxState): AABB {
  if (state.dash > 0 && !state.diveActive) {
    // Low, streamlined horizontal dash profile (14x22 centered at torso)
    return { x: state.x - 7, y: state.y - 34, w: 14, h: 22 };
  }
  if (state.diveActive) {
    // Compact downward spear profile
    return { x: state.x - 7, y: state.y - 36, w: 14, h: 26 };
  }
  // Standard crisp core torso hurtbox (14x30 inset inside 22x44 pushbox)
  return { x: state.x - 7, y: state.y - 39, w: 14, h: 30 };
}

/** Generous parry deflection box in front of (or 360° around when airborne) the player. */
export function getPlayerParryBox(state: PlayerBoxState): AABB {
  if (!state.ground) {
    // 360° airborne parry aura
    return { x: state.x - 32, y: state.y - 54, w: 64, h: 60 };
  }
  // Grounded frontal + overhead guard arc
  return state.face >= 0
    ? { x: state.x - 10, y: state.y - 52, w: 46, h: 54 }
    : { x: state.x - 36, y: state.y - 52, w: 46, h: 54 };
}

// ============================================================================
// ENEMY & BOSS BOXES (BESPOKE SILHOUETTE-ACCURATE HURTBOXES & PUSHBOXES)
// ============================================================================

type BossBoxProfile = {
  /** Base hurtbox width (before cfg.scale) */
  hurtW: number;
  /** Base hurtbox height (before cfg.scale) */
  hurtH: number;
  /** Base contact-damage hitbox width (tighter than hurtbox!) */
  contactW: number;
  /** Base contact-damage hitbox height */
  contactH: number;
  /** Base pushbox width for physical bump separation */
  pushW: number;
  /** Base pushbox height */
  pushH: number;
  /** Vertical offset above e.y for floating/flying bodies */
  yOffset: number;
};

const BOSS_BOX_PROFILES: Record<BossId, BossBoxProfile> = {
  blugori: { hurtW: 44, hurtH: 64, contactW: 36, contactH: 52, pushW: 32, pushH: 52, yOffset: 0 },
  garmr: { hurtW: 48, hurtH: 48, contactW: 38, contactH: 38, pushW: 34, pushH: 38, yOffset: 0 },
  rhino: { hurtW: 54, hurtH: 60, contactW: 42, contactH: 48, pushW: 38, pushH: 48, yOffset: 0 },
  manticore: { hurtW: 54, hurtH: 52, contactW: 38, contactH: 38, pushW: 34, pushH: 38, yOffset: 4 },
  minotaurus: { hurtW: 52, hurtH: 66, contactW: 42, contactH: 54, pushW: 38, pushH: 54, yOffset: 0 },
  hannyabal: { hurtW: 40, hurtH: 62, contactW: 32, contactH: 50, pushW: 28, pushH: 50, yOffset: 0 },
  magellan: { hurtW: 48, hurtH: 72, contactW: 38, contactH: 58, pushW: 34, pushH: 58, yOffset: 0 },
};

/**
 * Enemy / Boss HURTBOX (where player attacks can strike them).
 * Slightly generous to match visual silhouettes and reward crisp spacing.
 */
export function getEnemyHurtbox(e: Enemy, bossCfg?: BossConfig, bossExposed?: boolean): AABB {
  if (e.kind === "boss") {
    const scale = bossCfg?.scale ?? 1.45;
    const prof = (e.bossId ? BOSS_BOX_PROFILES[e.bossId] : undefined) ?? BOSS_BOX_PROFILES.blugori;
    const exposed = e.stagger > 0 || Boolean(bossExposed);
    const w = Math.round(prof.hurtW * scale * (exposed ? 1.12 : 1));
    const h = Math.round(prof.hurtH * scale * (exposed ? 0.86 : 1));
    const yOff = Math.round(prof.yOffset * scale);
    return { x: e.x - w * 0.5, y: e.y - h - yOff, w, h };
  }
  if (e.kind === "flyer") {
    // Drone sprite is centered around e.y
    return { x: e.x - 20, y: e.y - 22, w: 40, h: 40 };
  }
  if (e.kind === "beast") {
    // Low, wide quadruped mastiff silhouette
    return { x: e.x - 24, y: e.y - 42, w: 48, h: 42 };
  }
  if (e.kind === "shield") {
    return { x: e.x - 18, y: e.y - 54, w: 36, h: 54 };
  }
  // Standard Impel Down Guard (34x52)
  return { x: e.x - 17, y: e.y - 52, w: 34, h: 52 };
}

/**
 * Enemy / Boss CONTACT HITBOX (where touching them hurts the player).
 * Tighter than their hurtbox (~15–20% inset) so the player never takes unfair
 * "air-gap" contact damage from an enemy's outer cape, horns, or spear tip!
 */
export function getEnemyContactHitbox(e: Enemy, bossCfg?: BossConfig): AABB {
  if (e.kind === "boss") {
    const scale = bossCfg?.scale ?? 1.45;
    const prof = (e.bossId ? BOSS_BOX_PROFILES[e.bossId] : undefined) ?? BOSS_BOX_PROFILES.blugori;
    const w = Math.round(prof.contactW * scale);
    const h = Math.round(prof.contactH * scale);
    const yOff = Math.round(prof.yOffset * scale);
    return { x: e.x - w * 0.5, y: e.y - h - yOff, w, h };
  }
  if (e.kind === "flyer") {
    return { x: e.x - 15, y: e.y - 16, w: 30, h: 32 };
  }
  if (e.kind === "beast") {
    return { x: e.x - 19, y: e.y - 34, w: 38, h: 34 };
  }
  if (e.kind === "shield") {
    return { x: e.x - 14, y: e.y - 44, w: 28, h: 44 };
  }
  return { x: e.x - 13, y: e.y - 42, w: 26, h: 42 };
}

/**
 * Enemy / Boss PUSHBOX (physical body volume used for soft body-bump knockback).
 * Strictly inset inside Contact Hitbox so passive bump separation can NEVER
 * "snowplow" the player safely out of the way before an enemy's charge connects!
 */
export function getEnemyPushbox(e: Enemy, bossCfg?: BossConfig): AABB {
  if (e.kind === "boss") {
    const scale = bossCfg?.scale ?? 1.45;
    const prof = (e.bossId ? BOSS_BOX_PROFILES[e.bossId] : undefined) ?? BOSS_BOX_PROFILES.blugori;
    const w = Math.round(prof.pushW * scale);
    const h = Math.round(prof.pushH * scale);
    const yOff = Math.round(prof.yOffset * scale);
    return { x: e.x - w * 0.5, y: e.y - h - yOff, w, h };
  }
  if (e.kind === "flyer") {
    return { x: e.x - 12, y: e.y - 14, w: 24, h: 28 };
  }
  if (e.kind === "beast") {
    return { x: e.x - 15, y: e.y - 32, w: 30, h: 32 };
  }
  return { x: e.x - 11, y: e.y - 42, w: 22, h: 42 };
}

/**
 * Forward-extended swept offensive Charge/Lunge Hitbox for charging mobs (guard, shield, beast).
 * Projects forward in `e.dir` along the weapon/shield/jaw thrust and sweeps continuously from
 * `prevX` to `e.x` so high-speed charges ALWAYS reliably connect unless dodged, jumped, or parried!
 */
export function getEnemyChargeHitbox(e: Enemy, prevX = e.x): AABB {
  const base = getEnemyContactHitbox(e);
  const lead = e.kind === "beast" ? 20 : e.kind === "shield" ? 18 : 22;
  const minX = Math.min(prevX, e.x);
  const maxX = Math.max(prevX, e.x);
  const halfW = base.w * 0.5;
  const x0 = e.dir < 0 ? minX - halfW - lead : minX - halfW;
  const x1 = e.dir > 0 ? maxX + halfW + lead : maxX + halfW;
  // Slightly lower vertical profile during horizontal lunge so jump/pogo reliably clears over it
  return {
    x: x0,
    y: base.y + 4,
    w: x1 - x0,
    h: Math.max(20, base.h - 4),
  };
}

/** Dedicated frontal Shield Guardbox for Riot Shielder (only blocks frontal hits!). */
export function getShieldGuardbox(e: Enemy): AABB | null {
  if (e.kind !== "shield" || e.frozen > 0 || e.stun > 0 || e.lunge > 0 || e.recovery > 0.45) {
    return null;
  }
  return e.dir >= 0
    ? { x: e.x + 11, y: e.y - 48, w: 18, h: 44 }
    : { x: e.x - 29, y: e.y - 48, w: 18, h: 44 };
}

// ============================================================================
// PLAYER MELEE ATTACK HITBOX (FRUIT-SHAPED CAPSULE + CORE + SWEETSPOT)
// ============================================================================

/**
 * Constructs the player's true geometric melee hitbox for the current swing frame.
 * Matches each Devil Fruit's visual arc while honoring "favor the player":
 *  - Generous swept capsule along the blade/fist trajectory
 *  - Close-range core box slightly behind shoulder so hugging foes never slip through
 *  - Outer 35% sweetspot / tipper capsule that rewards clean Hollow Knight spacing
 *  - Extra vertical/horizontal skirt on downward pogo strikes for ultra-reliable pogos
 */
export function getPlayerMeleeHitbox(
  playerX: number,
  playerY: number,
  strikeDir: number,
  aim: number,
  fruit: Fruit,
  spec: FruitCombatSpec,
  charged: boolean,
  prevPlayerX = playerX,
  prevPlayerY = playerY,
): MeleeHitbox {
  const ox = playerX;
  const oy = playerY - 28;
  const isDown = aim === 1;
  const isUp = aim === -1;
  const dirX = aim ? 0 : strikeDir;
  const dirY = aim;

  // Fruit-specific hitbox radius matching the visual crescent/fist silhouette
  const baseRadius = aim
    ? spec.sideV + (isDown ? 6 : 2)
    : spec.sideH + (fruit === "Flame" ? 4 : fruit === "Ice" ? 2 : 0);
  const radius = charged ? baseRadius * 1.18 : baseRadius;

  // Keep tip aligned with exact spec.reach so reach numbers remain 100% honest & readable
  const tipDist = Math.max(12, spec.reach - radius);
  const startOffset = isDown ? 4 : 8;

  // Include slight motion sweep if falling/lunging rapidly between frames
  const sweepDx = prevPlayerX - playerX;
  const sweepDy = prevPlayerY - playerY;
  const x1 = ox + dirX * startOffset + Math.max(-14, Math.min(14, sweepDx * 0.5));
  const y1 = oy + dirY * startOffset + Math.max(-14, Math.min(14, sweepDy * 0.5));
  const x2 = ox + dirX * tipDist;
  const y2 = oy + dirY * tipDist;

  // Close-range core overlap so enemies crowding your collar never clip behind the swing
  const core: AABB = aim
    ? {
        x: ox - radius * 0.82,
        y: isDown ? oy - 6 : oy - spec.reach * 0.52,
        w: radius * 1.64,
        h: spec.reach * 0.52 + 6,
      }
    : {
        x: strikeDir > 0 ? ox - 10 : ox - spec.reach * 0.45,
        y: oy - radius * 0.78,
        w: spec.reach * 0.45 + 10,
        h: radius * 1.56,
      };

  // Sweetspot (tipper) occupies the outer ~35% of the weapon reach
  const sweetStart = spec.reach * 0.65;
  const sweetRadius = Math.max(12, radius * 0.85);
  const sweetTip = Math.max(sweetStart, spec.reach - sweetRadius * 0.5);
  const sweetspot: Capsule = {
    x1: ox + dirX * sweetStart,
    y1: oy + dirY * sweetStart,
    x2: ox + dirX * sweetTip,
    y2: oy + dirY * sweetTip,
    r: sweetRadius,
  };

  return {
    capsule: { x1, y1, x2, y2, r: radius },
    core,
    sweetspot,
    originX: ox,
    originY: oy,
    dirX,
    dirY,
    isDown,
  };
}

/** Tests whether a player melee hitbox hits a target AABB and whether it landed in the sweetspot. */
export function testMeleeAgainstAABB(
  hitbox: MeleeHitbox,
  target: AABB,
): { hit: boolean; sweetspot: boolean; hitX: number; hitY: number } {
  const hitCapsule = capsuleIntersectsAABB(hitbox.capsule, target);
  const hitCore = !hitCapsule && aabbIntersectsAABB(hitbox.core, target);
  if (!hitCapsule && !hitCore) {
    return { hit: false, sweetspot: false, hitX: 0, hitY: 0 };
  }
  const sweetspot = !hitbox.isDown && capsuleIntersectsAABB(hitbox.sweetspot, target);
  const pt = closestPointOnAABB(hitbox.capsule.x2, hitbox.capsule.y2, target);
  return { hit: true, sweetspot, hitX: pt.x, hitY: pt.y };
}

/**
 * Tests boss melee cleave/strike volume (bounded strictly inside visual cleave arc)
 * against the player's tight Hurtbox!
 */
export function getBossStrikeHitbox(
  e: Enemy,
  reach: number,
  height = 84,
  yOffset = 0,
): AABB {
  const top = e.y - height - yOffset;
  return e.dir >= 0
    ? { x: e.x - 10, y: top, w: reach + 10, h: height }
    : { x: e.x - reach, y: top, w: reach + 10, h: height };
}

/**
 * Returns the visual-accurate projectile radius by bolt kind (tighter than sprite glow
 * for enemy projectiles, generous for reflected/friendly boulders).
 */
export function getBoltHitRadius(kind?: string, heavy?: boolean, friendly?: boolean): number {
  if (friendly) return kind === "boulder" ? 22 : 14;
  switch (kind) {
    case "boulder":
      return 16;
    case "wave":
      return 12;
    case "yoyo":
    case "boomerang":
      return 13;
    case "needle":
    case "fang":
      return 7;
    case "spear":
      return 9;
    default:
      return heavy ? 11 : 7;
  }
}

/**
 * Multi-point solid-wall occlusion check:
 * Instead of falsely blocking a valid hit when a corner clips the center-to-center ray,
 * checks the closest point on the target AABB and its upper/lower torso points.
 * Still 100% blocks hits through solid walls and floors!
 */
export function hasLineOfSightToAABB(
  originX: number,
  originY: number,
  target: AABB,
  isBlocked: (x1: number, y1: number, x2: number, y2: number) => boolean,
): boolean {
  const cx = target.x + target.w * 0.5;
  const cy = target.y + target.h * 0.5;
  if (!isBlocked(originX, originY, cx, cy)) return true;
  const near = closestPointOnAABB(originX, originY, target);
  if (!isBlocked(originX, originY, near.x, near.y)) return true;
  // Secondary high/low probe inside the box (inset 4px)
  const insetY1 = target.y + Math.min(8, target.h * 0.25);
  const insetY2 = target.y + target.h - Math.min(8, target.h * 0.25);
  if (!isBlocked(originX, originY, cx, insetY1)) return true;
  if (!isBlocked(originX, originY, cx, insetY2)) return true;
  return false;
}
