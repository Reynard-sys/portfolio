import type { Pen } from "../cel";
import { cel, paint, path, poly, rnd, smooth, stamp, tone, type Cel, type V } from "./shotArt";
import { drawCurveLinks } from "./sway";
import { COLS, ROWS, TILE, world, type Biome, type Hazard, type Platform, type Support } from "./world";

export type HangPalette = { ink: string; body: string; shade: string; lit: string; brass: string };

const DEFAULT_PAL: HangPalette = {
  ink: "#0c0916",
  body: "#47425c",
  shade: "#252236",
  lit: "#8d87a8",
  brass: "#c8994f",
};

/** Fast solid-grid check in world pixels. */
export function rockAtWorld(x: number, y: number): boolean {
  const c = Math.floor(x / TILE);
  const r = Math.floor(y / TILE);
  return c < 0 || r < 0 || c >= COLS || r >= ROWS || world.grid.solid[r * COLS + c] === 1;
}

/** Raycast from (x,y) along cardinal (dx,dy) to the exact face of the first solid tile. */
export function castRock(x: number, y: number, dx: number, dy: number, max = 2200): number {
  for (let d = 0; d <= max; d += 4) {
    const px = x + dx * d;
    const py = y + dy * d;
    if (rockAtWorld(px, py)) {
      if (d === 0) return 0;
      // Refine to exact tile face.
      if (dy < 0) return Math.max(0, y - (Math.floor(py / TILE) + 1) * TILE);
      if (dy > 0) return Math.max(0, Math.floor(py / TILE) * TILE - y);
      if (dx < 0) return Math.max(0, x - (Math.floor(px / TILE) + 1) * TILE);
      if (dx > 0) return Math.max(0, Math.floor(px / TILE) * TILE - x);
      return d;
    }
  }
  return Infinity;
}

/** Check if any downward ceiling spikes overlap (x, y). */
export function ceilingSpikedAt(x: number, y: number): boolean {
  for (const h of world.hazards) {
    if (h.type !== "spikes" || h.dir !== "down") continue;
    const w = h.w ?? 60;
    if (x >= h.x - 6 && x <= h.x + w + 6 && y >= h.y - 16 && y <= h.y + h.h + 12) return true;
  }
  return false;
}

/** Check if a point lies over any lava surface between yTop and yBot. */
export function lavaYAt(x: number, yTop: number, yBot: number): number | null {
  let hit: number | null = null;
  for (const h of world.hazards) {
    if (h.type !== "lava") continue;
    const w = h.w ?? 100;
    if (x >= h.x - 16 && x <= h.x + w + 16 && h.y >= yTop - 40 && h.y <= yBot + 90) {
      if (hit === null || h.y < hit) hit = h.y;
    }
  }
  return hit;
}

/** Check if a vertical segment (x, y1..y2) passes through any saw blade or saw track. */
export function hitsSawSegment(x: number, y1: number, y2: number, ignore?: Hazard): boolean {
  const lo = Math.min(y1, y2);
  const hi = Math.max(y1, y2);
  for (const h of world.hazards) {
    if (h.type !== "saw" || h === ignore) continue;
    const r = (h.r ?? 26) + 8;
    const sx1 = Math.min(h.x, h.x2 ?? h.x) - r;
    const sx2 = Math.max(h.x, h.x2 ?? h.x) + r;
    const sy1 = Math.min(h.y, h.y2 ?? h.y) - r;
    const sy2 = Math.max(h.y, h.y2 ?? h.y) + r;
    if (x >= sx1 && x <= sx2 && hi > sy1 && lo < sy2) return true;
  }
  return false;
}

/** Check if a vertical segment (x, y1..y2) passes through any grapple ring. */
export function hitsRingSegment(x: number, y1: number, y2: number): Hazard | null {
  const lo = Math.min(y1, y2);
  const hi = Math.max(y1, y2);
  for (const h of world.hazards) {
    if (h.type !== "ring") continue;
    if (Math.abs(x - h.x) < 30 && hi > h.y - 24 && lo < h.y + 24) return h;
  }
  return null;
}

/** Check if a vertical segment passes through a moving ferry's horizontal guide rail. */
export function hitsFerrySegment(x: number, y1: number, y2: number): boolean {
  const lo = Math.min(y1, y2);
  const hi = Math.max(y1, y2);
  for (const p of world.platforms) {
    if (!p.motionX) continue;
    const rx1 = p.motionX.base - p.motionX.range - 22;
    const rx2 = p.motionX.base + p.motionX.range + p.w + 22;
    const ry = p.y + 30;
    if (x >= rx1 && x <= rx2 && lo < ry + 10 && hi > p.y - 4) return true;
  }
  return false;
}

/** Check if a vertical segment passes through a non-moving platform (excluding optional self). */
export function hitDeckBetween(x: number, yTop: number, yBot: number, ignorePlat?: Platform): number | null {
  let best = -Infinity;
  for (const p of world.platforms) {
    if (p === ignorePlat || p.motion || p.motionX || p.kind === "flip" || p.kind === "lift") continue;
    if (x >= p.x - 2 && x <= p.x + p.w + 2 && p.y + 22 < yBot - 6 && p.y + 22 > yTop) {
      if (p.y + 22 > best) best = p.y + 22;
    }
  }
  // Also catch masonry bridge stubs connecting bracket platforms to walls (underside at y1 + 30).
  for (const s of world.supports) {
    if (s.kind !== "bracket" || !s.reach || Math.abs(s.reach) <= 4) continue;
    const a = Math.min(s.x, s.x + s.reach);
    const b = Math.max(s.x, s.x + s.reach);
    const bot = s.y1 + 28;
    if (x >= a - 2 && x <= b + 2 && bot < yBot - 6 && bot > yTop) {
      if (bot > best) best = bot;
    }
  }
  return best > -Infinity ? best : null;
}

export type OverheadAnchor = {
  y: number;
  kind: "rock" | "deck";
  spiked: boolean;
};

/** Find the first solid rock or deck underside directly above (x, y) within max px. */
export function findOverhead(x: number, y: number, max = 2200, ignorePlat?: Platform): OverheadAnchor | null {
  const upRock = castRock(x, y - 2, 0, -1, max);
  const rockY = upRock < Infinity ? y - 2 - upRock : -Infinity;
  const searchTop = Math.max(rockY, y - max);
  const deckY = hitDeckBetween(x, searchTop, y, ignorePlat);
  if (deckY !== null && deckY >= rockY) {
    return { y: deckY, kind: "deck", spiked: false };
  }
  if (upRock < Infinity && upRock <= max) {
    return { y: rockY, kind: "rock", spiked: ceilingSpikedAt(x, rockY) };
  }
  return null;
}

/** Find nearest side wall within maxDist horizontally at y. */
export function findSideWall(x: number, y: number, maxDist: number): { dir: -1 | 1; wallX: number; dist: number } | null {
  const L = castRock(x, y, -1, 0, maxDist);
  const R = castRock(x, y, 1, 0, maxDist);
  if (L === Infinity && R === Infinity) return null;
  if (L <= R) return { dir: -1, wallX: x - L, dist: L };
  return { dir: 1, wallX: x + R, dist: R };
}

// ---------------------------------------------------------------- precomputed world mount plans
export type SawMount =
  | {
      horizontal: true;
      lx: number;
      rx: number;
      y: number;
      r: number;
      mode: "floorSlot";
      floorY: number;
    }
  | {
      horizontal: true;
      lx: number;
      rx: number;
      y: number;
      r: number;
      mode: "stanchions";
      floorL: number;
      floorR: number;
    }
  | {
      horizontal: true;
      lx: number;
      rx: number;
      y: number;
      r: number;
      mode: "wallBoth";
      wallL: number;
      wallR: number;
    }
  | {
      horizontal: true;
      lx: number;
      rx: number;
      y: number;
      r: number;
      mode: "wallCantilever";
      dir: -1 | 1;
      wallX: number;
    }
  | {
      horizontal: true;
      lx: number;
      rx: number;
      y: number;
      r: number;
      mode: "hang";
      ends: [EndMount, EndMount];
    }
  | {
      horizontal: false;
      x: number;
      ty: number;
      by: number;
      r: number;
      lavaStop: boolean;
      top: VertTopMount;
      bot: VertBotMount;
    };

export type EndMount =
  | { kind: "chain"; x: number; topY: number; underside: boolean; spiked: boolean }
  | { kind: "wallArm"; dir: -1 | 1; wallX: number; armY: number }
  | { kind: "stanchion"; x: number; floorY: number };

export type VertTopMount =
  | { kind: "strut"; ceilY: number; spiked: boolean }
  | { kind: "chain"; topY: number; underside: boolean; spiked: boolean }
  | { kind: "wallArm"; dir: -1 | 1; wallX: number }
  | { kind: "cap" };

export type VertBotMount =
  | { kind: "lavaStop"; wall?: { dir: -1 | 1; wallX: number } }
  | { kind: "pedestal"; floorY: number }
  | { kind: "wallArm"; dir: -1 | 1; wallX: number }
  | { kind: "counterweight" };

export type ChainPlan =
  | { kind: "skip" }
  | { kind: "chain"; x: number; y1: number; y2: number; underside: boolean; spiked: boolean; shackle: boolean; ring?: Hazard }
  | { kind: "wallArm"; dir: -1 | 1; wallX: number; armY: number; x: number; y2: number; ring?: Hazard }
  | { kind: "stanchion"; x: number; y1: number; y2: number; slender?: boolean }
  | { kind: "ringPost"; x: number; topY: number; floorY: number; ring: Hazard };

export type BracketMeta = {
  plat?: Platform;
  dir: -1 | 1;
  wallX: number;
  reach: number;
  span: number;
};

export type PillarMeta = {
  plat?: Platform;
  botY: number;
  grounded: boolean;
  shortOverSpikes: boolean;
  maxW: number;
};

export const sawMounts = new Map<Hazard, SawMount>();
export const floorSlotSaws: { hz: Hazard; lx: number; rx: number; floorY: number; r: number }[] = [];
export const chainPlans = new Map<Support, ChainPlan>();
export const ringChainPlans = new Map<Hazard, ChainPlan>();
export const bracketMetas = new Map<Support, BracketMeta>();
export const pillarMetas = new Map<Support, PillarMeta>();

// Collar anchor positions on downward ceiling spikes so spike teeth can part cleanly around bolted iron plates.
const spikeCollars: { x: number; y: number }[] = [];
export function registerSpikeCollar(x: number, y: number) {
  for (const c of spikeCollars) if (Math.abs(c.x - x) < 10 && Math.abs(c.y - y) < 28) return;
  spikeCollars.push({ x, y });
}
export function spikeCollarsOn(hz: Hazard): number[] {
  if (hz.type !== "spikes" || hz.dir !== "down") return [];
  const w = hz.w ?? 60;
  const out: number[] = [];
  for (const c of spikeCollars) {
    if (c.x >= hz.x - 4 && c.x <= hz.x + w + 4 && c.y >= hz.y - 24 && c.y <= hz.y + hz.h + 18) out.push(c.x);
  }
  return out;
}

function planEndMount(x: number, y: number, ignoreSaw?: Hazard, trackLx?: number, trackRx?: number): EndMount {
  const dn = castRock(x, y + 6, 0, 1, 150);
  if (dn <= 135 && lavaYAt(x, y, y + dn) === null) {
    return { kind: "stanchion", x, floorY: y + 6 + dn };
  }
  const ov = findOverhead(x, y, 700);
  if (ov && !hitsSawSegment(x, ov.y, y - 10, ignoreSaw) && !hitsFerrySegment(x, ov.y, y - 10)) {
    const ring = hitsRingSegment(x, ov.y, y - 10);
    if (!ring) {
      if (ov.spiked) registerSpikeCollar(x, ov.y);
      return { kind: "chain", x, topY: ov.y, underside: ov.kind === "deck", spiked: ov.spiked };
    }
    // Shift track-collar chain horizontally along the track so it clears any grapple ring cleanly.
    if (trackLx !== undefined && trackRx !== undefined) {
      for (const cand of [ring.x - 48, ring.x + 48]) {
        const ax = Math.max(trackLx + 14, Math.min(trackRx - 14, cand));
        if (Math.abs(ax - ring.x) < 34) continue;
        const ov2 = findOverhead(ax, y, 700);
        if (ov2 && !hitsRingSegment(ax, ov2.y, y - 10) && !hitsSawSegment(ax, ov2.y, y - 10, ignoreSaw)) {
          if (ov2.spiked) registerSpikeCollar(ax, ov2.y);
          return { kind: "chain", x: ax, topY: ov2.y, underside: ov2.kind === "deck", spiked: ov2.spiked };
        }
      }
    }
  }
  const side = findSideWall(x, y - 18, 280);
  if (side) return { kind: "wallArm", dir: side.dir, wallX: side.wallX, armY: y - 18 };
  const dnFar = castRock(x, y + 6, 0, 1, 400);
  if (dnFar <= 380 && lavaYAt(x, y, y + dnFar) === null) {
    return { kind: "stanchion", x, floorY: y + 6 + dnFar };
  }
  const sideFar = findSideWall(x, y - 18, 420);
  if (sideFar) return { kind: "wallArm", dir: sideFar.dir, wallX: sideFar.wallX, armY: y - 18 };
  return { kind: "chain", x, topY: y - 180, underside: false, spiked: false };
}

// 1. Build mount plans for all saws.
for (const h of world.hazards) {
  if (h.type !== "saw") continue;
  const x2 = h.x2 ?? h.x;
  const y2 = h.y2 ?? h.y;
  const r = h.r ?? 28;
  const horiz = Math.abs(x2 - h.x) >= Math.abs(y2 - h.y);
  if (horiz) {
    const lx = Math.min(h.x, x2);
    const rx = Math.max(h.x, x2);
    const y = (h.y + y2) * 0.5;
    const span = rx - lx;
    const dnL = castRock(lx, y + 2, 0, 1, 160);
    const dnR = castRock(rx, y + 2, 0, 1, 160);
    const overLava = lavaYAt((lx + rx) * 0.5, y, y + Math.min(dnL, dnR)) !== null;
    if (!overLava && dnL <= r + 10 && dnR <= r + 10 && Math.abs(dnL - dnR) <= 8) {
      const floorY = y + 2 + Math.min(dnL, dnR);
      sawMounts.set(h, { horizontal: true, lx, rx, y, r, mode: "floorSlot", floorY });
      floorSlotSaws.push({ hz: h, lx, rx, floorY, r });
      continue;
    }
    if (!overLava && dnL <= 145 && dnR <= 145) {
      sawMounts.set(h, { horizontal: true, lx, rx, y, r, mode: "stanchions", floorL: y + 2 + dnL, floorR: y + 2 + dnR });
      continue;
    }
    const L = castRock(lx, y, -1, 0, 130);
    const R = castRock(rx, y, 1, 0, 130);
    if (L <= 115 && R <= 115) {
      sawMounts.set(h, { horizontal: true, lx, rx, y, r, mode: "wallBoth", wallL: lx - L, wallR: rx + R });
      continue;
    }
    if ((L <= 95 || R <= 95) && span <= 140) {
      if (L <= R) sawMounts.set(h, { horizontal: true, lx, rx, y, r, mode: "wallCantilever", dir: -1, wallX: lx - L });
      else sawMounts.set(h, { horizontal: true, lx, rx, y, r, mode: "wallCantilever", dir: 1, wallX: rx + R });
      continue;
    }
    sawMounts.set(h, {
      horizontal: true,
      lx,
      rx,
      y,
      r,
      mode: "hang",
      ends: [planEndMount(lx, y, h, lx, rx), planEndMount(rx, y, h, lx, rx)],
    });
  } else {
    const x = (h.x + x2) * 0.5;
    const ty = Math.min(h.y, y2);
    let by = Math.max(h.y, y2);
    const lavY = lavaYAt(x, ty, by);
    let lavaStop = false;
    if (lavY !== null && by >= lavY - 34) {
      by = Math.max(ty + 36, lavY - 34);
      lavaStop = true;
    }
    // Top mount (strictly <= 700 px chain).
    let top: VertTopMount;
    const ov = findOverhead(x, ty, 700);
    const upDist = ov ? ty - ov.y : Infinity;
    const sideTop = findSideWall(x, ty, 240);
    if (ov && ov.kind === "rock" && upDist <= 95) {
      if (ov.spiked) registerSpikeCollar(x, ov.y);
      top = { kind: "strut", ceilY: ov.y, spiked: ov.spiked };
    } else if (sideTop && (upDist > 260 || (ov && ov.kind === "deck"))) {
      top = { kind: "wallArm", dir: sideTop.dir, wallX: sideTop.wallX };
    } else if (ov && upDist <= 700 && !hitsFerrySegment(x, ov.y, ty - 10) && !hitsRingSegment(x, ov.y, ty - 10)) {
      if (ov.spiked) registerSpikeCollar(x, ov.y);
      top = { kind: "chain", topY: ov.y, underside: ov.kind === "deck", spiked: ov.spiked };
    } else {
      const sideFar = sideTop ?? findSideWall(x, ty, 380);
      if (sideFar) top = { kind: "wallArm", dir: sideFar.dir, wallX: sideFar.wallX };
      else top = { kind: "cap" };
    }

    // Bottom mount.
    let bot: VertBotMount;
    if (lavaStop) {
      const sideBot = findSideWall(x, by, 230);
      bot = { kind: "lavaStop", wall: sideBot ? { dir: sideBot.dir, wallX: sideBot.wallX } : undefined };
    } else {
      const dn = castRock(x, by + 2, 0, 1, 200);
      if (dn <= 185 && lavaYAt(x, by, by + dn) === null) {
        bot = { kind: "pedestal", floorY: by + 2 + dn };
      } else {
        const sideBot = findSideWall(x, by, 230);
        if (sideBot) bot = { kind: "wallArm", dir: sideBot.dir, wallX: sideBot.wallX };
        else bot = { kind: "counterweight" };
      }
    }
    sawMounts.set(h, { horizontal: false, x, ty, by, r, lavaStop, top, bot });
  }
}

// 2. Build plans for world.supports (suppress saw chains, fix fades, route around platforms/spikes/saws, fix brackets & pillars).
function isSawSupport(s: Support): boolean {
  if (s.kind !== "chain") return false;
  for (const h of world.hazards) {
    if (h.type !== "saw") continue;
    const x2 = h.x2 ?? h.x;
    const y2 = h.y2 ?? h.y;
    const horiz = Math.abs(x2 - h.x) > Math.abs(y2 - h.y);
    if (horiz) {
      if ((Math.abs(s.x - h.x) <= 2 && Math.abs(s.y2 - h.y) <= 2) || (Math.abs(s.x - x2) <= 2 && Math.abs(s.y2 - y2) <= 2))
        return true;
    } else if (Math.abs(s.x - h.x) <= 2 && Math.abs(s.y2 - Math.min(h.y, y2)) <= 2) {
      return true;
    }
  }
  return false;
}

for (const s of world.supports) {
  if (s.kind === "bracket") {
    const plat = world.platforms.find(
      (p) => !p.motion && !p.motionX && Math.abs(s.y1 - p.y) <= 4 && (Math.abs(s.x - p.x) <= 4 || Math.abs(s.x - (p.x + p.w)) <= 4),
    );
    const reach = s.reach ?? 0;
    let dir: -1 | 1;
    if (reach !== 0) dir = reach < 0 ? -1 : 1;
    else if (plat) dir = Math.abs(s.x - plat.x) <= Math.abs(s.x - (plat.x + plat.w)) ? -1 : 1;
    else dir = rockAtWorld(s.x - 8, s.y1 + 14) ? -1 : 1;
    const wallX = s.x + reach + dir * 4;
    // Check if the platform has a bracket on the opposite side too so wide one-sided balconies get deeper corbels.
    const otherBracket = plat
      ? world.supports.some((o) => o !== s && o.kind === "bracket" && Math.abs(o.y1 - s.y1) <= 4 && Math.abs(o.x - (dir < 0 ? plat.x + plat.w : plat.x)) <= 4)
      : false;
    const pw = plat ? plat.w : 140;
    const span = otherBracket ? Math.min(pw * 0.45, 110) : Math.min(pw * 0.78, 210);
    bracketMetas.set(s, { plat, dir, wallX, reach, span });
    continue;
  }

  if (s.kind === "pillar") {
    const plat = world.platforms.find(
      (p) => !p.motion && !p.motionX && Math.abs(s.y1 - (p.y + 24)) <= 6 && s.x >= p.x - 4 && s.x <= p.x + p.w + 4,
    );
    const hit = rockAtWorld(s.x, s.y2 + 4);
    let botY = s.y2;
    let grounded = hit;
    if (!hit) {
      const more = castRock(s.x, s.y2, 0, 1, 420);
      if (more < Infinity) {
        botY = s.y2 + more;
        grounded = true;
      }
    }
    const shortOverSpikes =
      botY - s.y1 <= 92 &&
      world.hazards.some(
        (h) => (h.type === "spikes" || h.type === "ice-pit") && !h.dir && s.x >= h.x - 40 && s.x <= h.x + (h.w ?? 60) + 40 && Math.abs(h.y + h.h - botY) < 60,
      );
    // Keep pillar shaft clear of adjacent platforms vertically between top and floor.
    let maxHalf = plat ? Math.min(38, Math.max(22, plat.w * 0.24)) : 36;
    for (const op of world.platforms) {
      if (op === plat || op.motion || op.motionX) continue;
      if (op.y <= s.y1 + 8 || op.y >= botY - 8) continue;
      if (s.x >= op.x - maxHalf - 4 && s.x <= op.x + op.w + maxHalf + 4) {
        const gapL = s.x - (op.x + op.w);
        const gapR = op.x - s.x;
        if (gapL >= 0) maxHalf = Math.min(maxHalf, Math.max(10, gapL - 2));
        else if (gapR >= 0) maxHalf = Math.min(maxHalf, Math.max(10, gapR - 2));
      }
    }
    pillarMetas.set(s, { plat, botY, grounded, shortOverSpikes, maxW: Math.round(maxHalf * 2) });
    continue;
  }

  if (s.kind !== "chain") continue;
  if (isSawSupport(s)) {
    chainPlans.set(s, { kind: "skip" });
    continue;
  }

  // Check if this chain belongs to a horizontal ferry rail.
  const ferry = world.platforms.find(
    (p) =>
      p.motionX &&
      Math.abs(s.y2 - (p.y + 28)) <= 4 &&
      (Math.abs(s.x - (p.motionX.base - p.motionX.range - 16)) <= 4 ||
        Math.abs(s.x - (p.motionX.base + p.motionX.range + p.w + 16)) <= 4),
  );
  if (ferry) {
    const dn = castRock(s.x, s.y2 + 4, 0, 1, 150);
    if (dn <= 135 && lavaYAt(s.x, s.y2, s.y2 + dn) === null) {
      chainPlans.set(s, { kind: "stanchion", x: s.x, y1: s.y2 + 2, y2: s.y2 + 4 + dn });
      continue;
    }
    // Check if the rail end passes straight through a gibbet cage above (e.g. watch x=3436); nudge attachment inward if needed.
    let anchorX = s.x;
    const hitsCage = world.landmarks.some(
      (lm) => lm.kind === "gibbetCage" && anchorX >= lm.x - 10 && anchorX <= lm.x + lm.w + 10 && lm.y < s.y2 && lm.y + lm.h > s.y2 - 700,
    );
    if (hitsCage) {
      const railMid = ferry.motionX!.base + ferry.w * 0.5;
      anchorX += anchorX > railMid ? -48 : 48;
    }
    const ov = findOverhead(anchorX, s.y2, 700, ferry);
    if (ov) {
      if (ov.spiked) registerSpikeCollar(anchorX, ov.y);
      chainPlans.set(s, { kind: "chain", x: anchorX, y1: ov.y, y2: s.y2, underside: ov.kind === "deck", spiked: ov.spiked, shackle: true });
      continue;
    }
    const dnFar = castRock(s.x, s.y2 + 4, 0, 1, 420);
    if (dnFar <= 400 && lavaYAt(s.x, s.y2, s.y2 + dnFar) === null) {
      chainPlans.set(s, { kind: "stanchion", x: s.x, y1: s.y2 + 2, y2: s.y2 + 4 + dnFar });
      continue;
    }
  }

  // Check if this chain belongs to a static platform or a grapple ring.
  const plat = world.platforms.find(
    (p) => !p.motion && !p.motionX && Math.abs(s.y2 - (p.y + 4)) <= 6 && s.x >= p.x - 4 && s.x <= p.x + p.w + 4,
  );
  const ring = world.hazards.find((h) => h.type === "ring" && Math.abs(s.x - h.x) <= 2 && Math.abs(s.y2 - (h.y - 18)) <= 6);

  // If either chain of a static platform exceeds 700 px or crosses a hazard/rail, stand BOTH ends on floor stanchions.
  if (plat) {
    const siblings = world.supports.filter(
      (o) => o.kind === "chain" && Math.abs(o.y2 - (plat.y + 4)) <= 6 && o.x >= plat.x - 4 && o.x <= plat.x + plat.w + 4,
    );
    const anyBad = siblings.some((o) => {
      const oOv = findOverhead(o.x, o.y2, 700, plat);
      return !oOv || hitsSawSegment(o.x, oOv.y, o.y2 - 12) || hitsFerrySegment(o.x, oOv.y, o.y2 - 12);
    });
    if (anyBad) {
      const dn = castRock(s.x, plat.y + 26, 0, 1, 560);
      if (dn <= 540 && lavaYAt(s.x, plat.y + 26, plat.y + 26 + dn) === null) {
        chainPlans.set(s, { kind: "stanchion", x: s.x, y1: plat.y + 22, y2: plat.y + 26 + dn, slender: true });
        continue;
      }
      const side = findSideWall(s.x, plat.y + 18, 360);
      if (side) {
        chainPlans.set(s, { kind: "wallArm", dir: side.dir, wallX: side.wallX, armY: plat.y + 20, x: s.x, y2: plat.y + 22 });
        continue;
      }
    }
  }

  const ov = findOverhead(s.x, s.y2, 700, plat);
  const sawBlocked = ov ? hitsSawSegment(s.x, ov.y, s.y2 - 12) || hitsFerrySegment(s.x, ov.y, s.y2 - 12) : false;

  if (ov && !sawBlocked) {
    if (ov.spiked) registerSpikeCollar(s.x, ov.y);
    const plan: ChainPlan = {
      kind: "chain",
      x: s.x,
      y1: ov.y,
      y2: s.y2,
      underside: ov.kind === "deck",
      spiked: ov.spiked,
      shackle: Boolean(plat),
      ring,
    };
    chainPlans.set(s, plan);
    if (ring) ringChainPlans.set(ring, plan);
    continue;
  }

  // Overhead > 700 px or blocked: try a side wall arm first.
  const side = findSideWall(s.x, s.y2 - 24, 290);
  if (side) {
    const plan: ChainPlan = { kind: "wallArm", dir: side.dir, wallX: side.wallX, armY: s.y2 - 24, x: s.x, y2: s.y2, ring };
    chainPlans.set(s, plan);
    if (ring) ringChainPlans.set(ring, plan);
    continue;
  }

  // Grapple ring with no ceiling <= 700 px and no close wall: mount on a forged iron floor mooring standard.
  if (ring) {
    const dn = castRock(ring.x, ring.y + 20, 0, 1, 480);
    if (dn <= 460 && lavaYAt(ring.x, ring.y + 20, ring.y + 20 + dn) === null) {
      const plan: ChainPlan = { kind: "ringPost", x: ring.x, topY: ring.y + 18, floorY: ring.y + 20 + dn, ring };
      chainPlans.set(s, plan);
      ringChainPlans.set(ring, plan);
      continue;
    }
  }

  // Last-resort floor stanchion if solid ground is below (never exceed 700 px chain).
  const dn = castRock(s.x, s.y2 + 24, 0, 1, 560);
  if (dn <= 540 && lavaYAt(s.x, s.y2 + 24, s.y2 + 24 + dn) === null) {
    chainPlans.set(s, { kind: "stanchion", x: s.x, y1: s.y2 + 20, y2: s.y2 + 24 + dn, slender: true });
    continue;
  }

  chainPlans.set(s, { kind: "skip" });
}

// ---------------------------------------------------------------- cached flat-cel hardware sprites
export function ceilingPlateCel(pal: HangPalette = DEFAULT_PAL): Cel | undefined {
  return cel(`hang-ceil-${pal.body}-${pal.ink}`, [-22, -6, 22, 20], (g) => {
    const plate = path((p) =>
      poly(p, [
        [-18, -3], [18, -3], [16, 6.5], [9, 9], [6, 15.5], [-6, 15.5], [-9, 9], [-16, 6.5],
      ]),
    );
    paint(g, plate, pal.body, 2.2, "", pal.ink);
    g.save();
    g.clip(plate);
    g.fillStyle = pal.shade;
    g.fillRect(1, -3, 18, 20);
    g.fillRect(-18, 5, 36, 12);
    g.fillStyle = pal.lit;
    g.fillRect(-16, -2, 22, 3.2);
    g.restore();
    g.strokeStyle = pal.ink;
    g.lineWidth = 2;
    g.stroke(plate);
    // Twin forged bolts and hanging eye.
    for (const bx of [-11, 11]) {
      g.fillStyle = pal.ink;
      g.beginPath();
      g.arc(bx, 2.4, 2.6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.lit;
      g.beginPath();
      g.arc(bx - 0.5, 1.9, 1.2, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = pal.ink;
    g.beginPath();
    g.arc(0, 11.5, 3.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pal.brass;
    g.beginPath();
    g.arc(0, 11.5, 1.8, 0, Math.PI * 2);
    g.fill();
  });
}

export function winchPlateCel(pal: HangPalette = DEFAULT_PAL): Cel | undefined {
  return cel(`hang-winch-${pal.body}-${pal.ink}`, [-26, -6, 26, 26], (g) => {
    const housing = path((p) =>
      poly(p, [
        [-22, -3], [22, -3], [19, 8], [12, 11], [10, 20], [-10, 20], [-12, 11], [-19, 8],
      ]),
    );
    paint(g, housing, pal.body, 2.2, "", pal.ink);
    g.save();
    g.clip(housing);
    g.fillStyle = pal.shade;
    g.fillRect(2, -3, 22, 25);
    g.fillStyle = pal.lit;
    g.fillRect(-20, -2, 24, 3.5);
    g.restore();
    g.strokeStyle = pal.ink;
    g.lineWidth = 2;
    g.stroke(housing);
    // Pulley wheel & brass axle.
    g.fillStyle = pal.ink;
    g.beginPath();
    g.arc(0, 13, 6.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pal.shade;
    g.beginPath();
    g.arc(0, 13, 4.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pal.brass;
    g.beginPath();
    g.arc(0, 13, 2.2, 0, Math.PI * 2);
    g.fill();
    for (const bx of [-15, 15]) {
      g.fillStyle = pal.ink;
      g.beginPath();
      g.arc(bx, 3, 2.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.lit;
      g.beginPath();
      g.arc(bx - 0.5, 2.5, 1.1, 0, Math.PI * 2);
      g.fill();
    }
  });
}

export function shackleCel(pal: HangPalette = DEFAULT_PAL): Cel | undefined {
  return cel(`hang-shackle-${pal.body}-${pal.ink}`, [-11, -12, 11, 10], (g) => {
    const clasp = path((p) =>
      poly(p, [[-7, -7], [7, -7], [8.5, 5], [-8.5, 5]]),
    );
    paint(g, clasp, pal.body, 2, "", pal.ink);
    g.save();
    g.clip(clasp);
    g.fillStyle = pal.shade;
    g.fillRect(0.5, -7, 9, 13);
    g.fillStyle = pal.lit;
    g.fillRect(-6.5, -6, 6, 3);
    g.restore();
    g.strokeStyle = pal.ink;
    g.lineWidth = 1.8;
    g.stroke(clasp);
    g.fillStyle = pal.ink;
    g.beginPath();
    g.arc(0, -1, 2.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pal.brass;
    g.beginPath();
    g.arc(0, -1, 1.5, 0, Math.PI * 2);
    g.fill();
  });
}

export function sawEndBracketCel(pal: HangPalette = DEFAULT_PAL): Cel | undefined {
  return cel(`hang-sawend-${pal.body}-${pal.ink}`, [-18, -18, 18, 18], (g) => {
    const body = path((p) =>
      poly(p, [
        [-13.5, -9.5], [-9.5, -13.5], [9.5, -13.5], [13.5, -9.5],
        [13.5, 9.5], [9.5, 13.5], [-9.5, 13.5], [-13.5, 9.5],
      ]),
    );
    paint(g, body, pal.body, 2.4, "", pal.ink);
    g.save();
    g.clip(body);
    g.fillStyle = pal.shade;
    g.fill(path((p) => poly(p, [[-14, 14], [14, -14], [15, 15]])));
    g.fillStyle = pal.lit;
    g.fill(path((p) => poly(p, [[-13, -9], [-9, -13], [8, -13], [5, -9.5], [-9.5, -9.5], [-9.5, 6], [-13, 8]])));
    g.restore();
    g.strokeStyle = pal.ink;
    g.lineWidth = 2.2;
    g.stroke(body);
    // Corner rivets.
    for (const [rx, ry] of [[-8.5, -8.5], [8.5, -8.5], [-8.5, 8.5], [8.5, 8.5]] as const) {
      g.fillStyle = pal.ink;
      g.beginPath();
      g.arc(rx, ry, 2.1, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.lit;
      g.beginPath();
      g.arc(rx - 0.4, ry - 0.4, 0.9, 0, Math.PI * 2);
      g.fill();
    }
    // Center recessed axle hub.
    g.fillStyle = pal.ink;
    g.beginPath();
    g.arc(0, 0, 6.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pal.brass;
    g.beginPath();
    g.arc(0, 0, 3.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#fff0c2";
    g.beginPath();
    g.arc(-1.1, -1.1, 1.3, 0, Math.PI * 2);
    g.fill();
  });
}

export function lavaStopCel(pal: HangPalette = DEFAULT_PAL): Cel | undefined {
  return cel(`hang-lavastop-${pal.body}-${pal.ink}`, [-32, -16, 32, 20], (g) => {
    const shield = path((p) =>
      poly(p, [
        [-16, -12], [16, -12], [19, 0], [29, 5], [26, 13], [0, 16.5], [-26, 13], [-29, 5], [-19, 0],
      ]),
    );
    paint(g, shield, pal.body, 2.4, "", pal.ink);
    g.save();
    g.clip(shield);
    g.fillStyle = pal.shade;
    g.fillRect(1, -12, 30, 30);
    // Warm scorched iron heat-baffle lip along the bottom facing the lava.
    g.fillStyle = "#6e3424";
    g.fillRect(-30, 7, 60, 11);
    g.fillStyle = pal.lit;
    g.fillRect(-15, -10.5, 18, 3.5);
    g.fillRect(-26, 5, 14, 2.4);
    g.restore();
    g.strokeStyle = pal.ink;
    g.lineWidth = 2.2;
    g.stroke(shield);
    // Twin outer baffle rivets + center bumper bolt.
    for (const bx of [-21, 21]) {
      g.fillStyle = pal.ink;
      g.beginPath(); g.arc(bx, 8, 2.3, 0, Math.PI * 2); g.fill();
      g.fillStyle = pal.brass;
      g.beginPath(); g.arc(bx, 8, 1.1, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = pal.ink;
    g.beginPath();
    g.arc(0, -1, 5.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pal.brass;
    g.beginPath();
    g.arc(0, -1, 3.1, 0, Math.PI * 2);
    g.fill();
  });
}

export function counterweightCel(pal: HangPalette = DEFAULT_PAL): Cel | undefined {
  return cel(`hang-ballast-${pal.body}-${pal.ink}`, [-18, -4, 18, 38], (g) => {
    // Neck shackle + heavy riveted iron plumb ballast.
    const neck = path((p) => poly(p, [[-5, -2], [5, -2], [6, 9], [-6, 9]]));
    paint(g, neck, pal.shade, 2, "", pal.ink);
    const bob = path((p) =>
      poly(p, [[-11, 8], [11, 8], [14, 24], [8, 33], [0, 35.5], [-8, 33], [-14, 24]]),
    );
    paint(g, bob, pal.body, 2.3, "", pal.ink);
    g.save();
    g.clip(bob);
    g.fillStyle = pal.shade;
    g.fillRect(1, 8, 14, 28);
    g.fillStyle = pal.lit;
    g.fill(path((p) => poly(p, [[-10, 9], [-4, 9], [-7, 25], [-12, 23]])));
    g.restore();
    g.strokeStyle = pal.ink;
    g.lineWidth = 2.2;
    g.stroke(bob);
    // Iron hoop band + rivets.
    g.fillStyle = pal.ink;
    g.fillRect(-13, 18, 26, 4.5);
    g.fillStyle = pal.brass;
    g.fillRect(-11, 19.2, 12, 2);
  });
}

/** Drifting counterweight yoke drawn right atop a watch-snail when no ceiling or wall is in reach. */
export function driftingBracketCel(): Cel | undefined {
  return cel("hang-snail-drift", [-34, -56, 34, 6], (g) => {
    const ink = "#0c0916";
    const body = "#4a465f";
    const shade = "#262338";
    const lit = "#9993b5";
    const brass = "#d4a14f";
    const brassHi = "#fff0c0";

    // Side forged balance vanes (slight asymmetric hand-cut silhouette).
    for (const side of [-1, 1] as const) {
      const vane = path((p) =>
        poly(p, [
          [side * 8, -32], [side * 27, -38], [side * 30, -31], [side * 23, -24], [side * 8, -24],
        ]),
      );
      paint(g, vane, side < 0 ? body : shade, 2.2, "", ink);
      if (side < 0) {
        g.fillStyle = lit;
        g.fill(path((p) => poly(p, [[-9, -31], [-25, -36], [-24, -33], [-9, -28.5]])));
      }
      g.strokeStyle = ink;
      g.lineWidth = 2;
      g.stroke(vane);
    }

    // Arched suspension yoke embracing the snail top.
    const yoke = path((p) =>
      smooth(p, [
        [-14, -22], [-10, -39], [0, -45], [10, -39], [14, -22], [10, -18], [5, -31], [0, -35], [-5, -31], [-10, -18],
      ]),
    );
    paint(g, yoke, body, 2.3, "", ink);
    g.save();
    g.clip(yoke);
    g.fillStyle = shade;
    g.fillRect(1, -46, 16, 32);
    g.fillStyle = lit;
    g.fillRect(-13, -44, 11, 12);
    g.restore();
    g.strokeStyle = ink;
    g.lineWidth = 2.1;
    g.stroke(yoke);

    // Top brass gyro-bell finial & finial pin.
    const cap = path((p) => poly(p, [[-7, -43], [0, -53], [7, -43], [5, -38], [-5, -38]]));
    paint(g, cap, brass, 2.1, "", ink);
    g.fillStyle = brassHi;
    g.fill(path((p) => poly(p, [[-4.5, -43], [-0.5, -50], [0.5, -43]])));

    // Lower swivel collar hooking to snail top.
    g.fillStyle = ink;
    g.beginPath();
    g.arc(0, -30, 5.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = brass;
    g.beginPath();
    g.arc(0, -30, 3.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = brassHi;
    g.beginPath();
    g.arc(-1, -31, 1.1, 0, Math.PI * 2);
    g.fill();
  });
}

// ---------------------------------------------------------------- procedural flat-cel structural mounts
/** Forged riveted iron wall arm (wall plate + jib beam + diagonal knee brace + tip shackle). */
export function drawWallArm(
  c: Pen,
  wallX: number,
  tipX: number,
  armY: number,
  dir: -1 | 1, // -1 means wall is on the left, +1 means wall is on the right
  pal: HangPalette = DEFAULT_PAL,
  heavy = false,
) {
  const reach = Math.abs(tipX - wallX);
  if (reach < 4) return;
  const out = -dir; // direction from wall toward tip
  const plateH = heavy ? 56 : 44;
  const braceDrop = Math.min(heavy ? 64 : 50, Math.max(24, reach * 0.45));
  const braceReach = Math.min(reach * 0.72, heavy ? 110 : 78);
  const beamH = heavy ? 10 : 7.5;

  c.save();
  // 1. Diagonal knee brace beneath the jib beam.
  const bx1 = wallX + out * 4;
  const by1 = armY + braceDrop;
  const bx2 = wallX + out * braceReach;
  const by2 = armY + beamH * 0.5;
  const thick = heavy ? 4.8 : 3.6;
  const dx = bx2 - bx1;
  const dy = by2 - by1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = (-dy / len) * thick;
  const ny = (dx / len) * thick;
  const brace = path((p) =>
    poly(p, [
      [bx1 + nx, by1 + ny],
      [bx2 + nx, by2 + ny],
      [bx2 - nx, by2 - ny],
      [bx1 - nx, by1 - ny],
    ]),
  );
  paint(c, brace, pal.shade, 2.2, "", pal.ink);
  // Lit upper-left edge of brace.
  c.strokeStyle = pal.lit;
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(bx1 + nx * 0.55, by1 + ny * 0.55);
  c.lineTo(bx2 + nx * 0.55, by2 + ny * 0.55);
  c.stroke();

  // 2. Horizontal jib beam with subtle hand-forged taper.
  const beam = path((p) =>
    poly(p, [
      [wallX, armY - beamH * 0.5],
      [tipX + out * 5, armY - beamH * 0.36],
      [tipX + out * 5, armY + beamH * 0.36],
      [wallX, armY + beamH * 0.55],
    ]),
  );
  paint(c, beam, pal.body, 2.2, "", pal.ink);
  c.fillStyle = pal.shade;
  c.fill(
    path((p) =>
      poly(p, [
        [wallX, armY + 0.5],
        [tipX + out * 4, armY + 0.5],
        [tipX + out * 4, armY + beamH * 0.36],
        [wallX, armY + beamH * 0.55],
      ]),
    ),
  );
  c.fillStyle = pal.lit;
  c.fillRect(Math.min(wallX, tipX), armY - beamH * 0.42, reach, 2);
  c.strokeStyle = pal.ink;
  c.lineWidth = 2;
  c.stroke(beam);

  // 3. Riveted vertical wall mounting plate.
  const pw = heavy ? 12 : 10;
  const px0 = dir < 0 ? wallX - 2 : wallX - pw + 2;
  const plate = path((p) =>
    poly(p, [
      [px0, armY - 14],
      [px0 + pw, armY - 12],
      [px0 + pw, armY + plateH - 12],
      [px0, armY + plateH - 10],
    ]),
  );
  paint(c, plate, pal.body, 2.2, "", pal.ink);
  c.fillStyle = pal.shade;
  c.fillRect(px0 + pw * 0.5, armY - 12, pw * 0.5, plateH - 2);
  c.fillStyle = pal.lit;
  c.fillRect(px0 + 1.5, armY - 11, 2.4, plateH - 6);
  c.strokeStyle = pal.ink;
  c.lineWidth = 2;
  c.stroke(plate);
  for (const ry of [armY - 5, armY + plateH - 20]) {
    c.fillStyle = pal.ink;
    c.beginPath();
    c.arc(px0 + pw * 0.5, ry, 2.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = pal.brass;
    c.beginPath();
    c.arc(px0 + pw * 0.5, ry, 1.1, 0, Math.PI * 2);
    c.fill();
  }

  // 4. Tip forged iron pulley / eye collar.
  c.fillStyle = pal.ink;
  c.beginPath();
  c.arc(tipX, armY, heavy ? 6.5 : 5.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = pal.brass;
  c.beginPath();
  c.arc(tipX, armY, heavy ? 3.5 : 2.8, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** Forged riveted iron floor stanchion supporting a track, rail, or elevated platform down to solid rock. */
export function drawFloorStanchion(
  c: Pen,
  x: number,
  topY: number,
  floorY: number,
  pal: HangPalette = DEFAULT_PAL,
  slender = false,
) {
  const h = floorY - topY;
  if (h < 4) return;
  const topW = slender ? 4.2 : 5.6;
  const footW = slender ? Math.min(9.5, 5.8 + h * 0.018) : Math.min(14, 8 + h * 0.05);
  c.save();
  // Tapered riveted iron post.
  const post = path((p) =>
    poly(p, [
      [x - topW, topY],
      [x + topW, topY],
      [x + footW * 0.78, floorY - 5],
      [x - footW * 0.78, floorY - 5],
    ]),
  );
  paint(c, post, pal.body, 2.1, "", pal.ink);
  c.save();
  c.clip(post);
  c.fillStyle = pal.shade;
  c.fillRect(x, topY, footW, h);
  c.fillStyle = pal.lit;
  c.fillRect(x - footW, topY, footW * 0.62, h);
  // Cross-rivet collars along tall stanchions.
  if (h > 36) {
    c.strokeStyle = pal.ink;
    c.lineWidth = 1.6;
    const step = slender ? 30 : 22;
    for (let ry = topY + 20; ry < floorY - 14; ry += step) {
      c.beginPath();
      c.moveTo(x - footW, ry);
      c.lineTo(x + footW, ry);
      c.stroke();
    }
  }
  c.restore();
  c.strokeStyle = pal.ink;
  c.lineWidth = 2;
  c.stroke(post);

  // Bolted base shoe resting flush on the floor.
  const shoeW = slender ? footW + 3 : footW + 4;
  const shoe = path((p) =>
    poly(p, [
      [x - shoeW, floorY + 2],
      [x - shoeW + 2, floorY - 6.5],
      [x + shoeW - 2, floorY - 6.5],
      [x + shoeW, floorY + 2],
    ]),
  );
  paint(c, shoe, pal.body, 2.1, "", pal.ink);
  c.fillStyle = pal.lit;
  c.fillRect(x - shoeW + 3, floorY - 5.5, shoeW, 2.2);
  for (const bx of [x - shoeW + 4.5, x + shoeW - 4.5]) {
    c.fillStyle = pal.ink;
    c.beginPath();
    gDot(c, bx, floorY - 2.2, 1.9);
    c.fill();
    c.fillStyle = pal.brass;
    c.beginPath();
    gDot(c, bx, floorY - 2.2, 0.9);
    c.fill();
  }
  c.restore();
}

/** Slender forged iron signpost for elevated waymarker arrows. */
export function drawSignPost(
  c: Pen,
  x: number,
  topY: number,
  floorY: number,
  pal: HangPalette = DEFAULT_PAL,
) {
  const h = floorY - topY;
  if (h < 4) return;
  c.save();
  const shaft = path((p) =>
    poly(p, [
      [x - 3.6, topY],
      [x + 3.6, topY],
      [x + 5.2, floorY - 6],
      [x - 5.2, floorY - 6],
    ]),
  );
  paint(c, shaft, pal.body, 2, "", pal.ink);
  c.save();
  c.clip(shaft);
  c.fillStyle = pal.shade;
  c.fillRect(x + 0.3, topY, 6, h);
  c.fillStyle = pal.lit;
  c.fillRect(x - 5, topY, 2.4, h);
  c.restore();
  c.strokeStyle = pal.ink;
  c.lineWidth = 2;
  c.stroke(shaft);
  // Decorative forged iron ring collar mid-post & bolted foot flange.
  if (h > 64) {
    const my = topY + h * 0.48;
    const collar = path((p) => poly(p, [[x - 6, my - 2.5], [x + 6, my - 2.5], [x + 6, my + 2.5], [x - 6, my + 2.5]]));
    paint(c, collar, pal.shade, 1.8, "", pal.ink);
  }
  const foot = path((p) =>
    poly(p, [
      [x - 11, floorY + 2],
      [x - 9, floorY - 6],
      [x + 9, floorY - 6],
      [x + 11, floorY + 2],
    ]),
  );
  paint(c, foot, pal.body, 2, "", pal.ink);
  c.fillStyle = pal.lit;
  c.fillRect(x - 8, floorY - 5, 10, 2);
  for (const bx of [x - 6.5, x + 6.5]) {
    c.fillStyle = pal.ink;
    c.beginPath(); gDot(c, bx, floorY - 2, 1.6); c.fill();
    c.fillStyle = pal.brass;
    c.beginPath(); gDot(c, bx, floorY - 2, 0.8); c.fill();
  }
  c.restore();
}

/** Rigid vertical iron ceiling strut bolting the top of a saw track straight into overhead rock. */
export function drawCeilingStrut(
  c: Pen,
  x: number,
  ceilY: number,
  botY: number,
  pal: HangPalette = DEFAULT_PAL,
) {
  const h = botY - ceilY;
  if (h < 2) return;
  c.save();
  const post = path((p) =>
    poly(p, [
      [x - 7.5, ceilY + 2],
      [x + 7.5, ceilY + 2],
      [x + 5.5, botY],
      [x - 5.5, botY],
    ]),
  );
  paint(c, post, pal.body, 2.2, "", pal.ink);
  c.save();
  c.clip(post);
  c.fillStyle = pal.shade;
  c.fillRect(x, ceilY, 9, h + 4);
  c.fillStyle = pal.lit;
  c.fillRect(x - 8, ceilY, 3.2, h + 4);
  c.restore();
  c.strokeStyle = pal.ink;
  c.lineWidth = 2;
  c.stroke(post);
  c.translate(x, ceilY + 2);
  stamp(c, ceilingPlateCel(pal));
  c.restore();
}

/** Bolted recessed iron floor-slot housing drawn over floor-flush horizontal saw tracks. */
export function drawFloorSlotHousing(
  c: Pen,
  lx: number,
  rx: number,
  floorY: number,
  pal: HangPalette = DEFAULT_PAL,
) {
  const pad = 20;
  const x0 = lx - pad;
  const x1 = rx + pad;
  const w = x1 - x0;
  c.save();
  // Heavy riveted base flange plate bolted onto the deck with a recessed blade channel and machined iron front lip.
  const plate = path((p) =>
    poly(p, [
      [x0 - 4, floorY + 8],
      [x0, floorY - 5],
      [x1, floorY - 5],
      [x1 + 4, floorY + 8],
    ]),
  );
  paint(c, plate, pal.body, 2.2, "", pal.ink);
  c.fillStyle = pal.shade;
  c.fillRect(x0, floorY + 2, w, 6);
  // Dark recessed blade channel cut right along the floor surface.
  c.fillStyle = "#050308";
  c.fillRect(lx - 4, floorY - 4.5, rx - lx + 8, 5.5);
  // Crisp machined iron front lip catching upper-left light below the dark slot.
  c.fillStyle = pal.lit;
  c.fillRect(lx - 4, floorY + 1, rx - lx + 8, 2.2);
  c.strokeStyle = pal.ink;
  c.lineWidth = 2;
  c.stroke(plate);
  // Rivet studs spaced unevenly along the lower flange plate.
  for (let rxp = lx + 14; rxp < rx - 14; rxp += 42) {
    c.fillStyle = pal.ink;
    c.beginPath(); gDot(c, rxp, floorY + 5, 1.8); c.fill();
    c.fillStyle = pal.lit;
    c.beginPath(); gDot(c, rxp - 0.4, floorY + 4.6, 0.8); c.fill();
  }

  // Left and right bolted end-stop bumper housings.
  for (const ex of [lx - 11, rx + 11]) {
    const cap = path((p) =>
      poly(p, [
        [ex - 9, floorY + 7],
        [ex - 7, floorY - 12],
        [ex + 7, floorY - 12],
        [ex + 9, floorY + 7],
      ]),
    );
    paint(c, cap, pal.body, 2.1, "", pal.ink);
    c.fillStyle = pal.shade;
    c.fillRect(ex + 1, floorY - 11, 7, 17);
    c.fillStyle = pal.lit;
    c.fillRect(ex - 6, floorY - 11, 6, 3.2);
    c.strokeStyle = pal.ink;
    c.lineWidth = 2;
    c.stroke(cap);
    c.fillStyle = pal.ink;
    c.beginPath();
    gDot(c, ex, floorY - 2, 3.2);
    c.fill();
    c.fillStyle = pal.brass;
    c.beginPath();
    gDot(c, ex, floorY - 2, 1.7);
    c.fill();
  }
  c.restore();
}

function gDot(c: Pen, x: number, y: number, r: number) {
  c.arc(x, y, r, 0, Math.PI * 2);
}

/** Palette helper tinted gently to a biome's theme while keeping forged iron readable. */
export function ironPalette(deep: string, stone: string, mid: string): HangPalette {
  return {
    ink: tone(deep, -0.45),
    body: tone(stone, 0.08),
    shade: tone(deep, -0.05),
    lit: tone(mid, 0.22),
    brass: "#c8994f",
  };
}

/** Deterministic hand-cut wobble helper. */
export function hangSeed(x: number, y: number) {
  return rnd(x * 0.031 + y * 0.017);
}

/** Taut forged chain running from a bolted ceiling/deck plate down to an optional bottom shackle. */
export function drawBoltedChain(
  c: Pen,
  x: number,
  topY: number,
  botY: number,
  opts: { pal?: HangPalette; shackle?: boolean; winch?: boolean; alpha?: number; plate?: boolean } = {},
) {
  const pal = opts.pal ?? DEFAULT_PAL;
  const plate = opts.plate !== false;
  const startY = plate ? topY + 10 : topY;
  const len = Math.max(4, botY - startY);
  const seed = Math.abs(Math.round(x * 0.19 + topY * 0.11));
  drawCurveLinks(c, x, startY, x, startY + len * 0.5, x, botY, len, opts.alpha ?? 0.9, 0, 1, 0, seed);
  if (plate) {
    c.save();
    c.translate(x, topY + 2);
    stamp(c, opts.winch ? winchPlateCel(pal) : ceilingPlateCel(pal));
    c.restore();
  }
  if (opts.shackle) {
    c.save();
    c.translate(x, botY - 1);
    stamp(c, shackleCel(pal));
    c.restore();
  }
}

/** Forged iron floor mooring standard holding a grapple ring from solid floor below. */
export function drawRingPost(
  c: Pen,
  x: number,
  topY: number,
  floorY: number,
  pal: HangPalette = DEFAULT_PAL,
) {
  drawFloorStanchion(c, x, topY + 4, floorY, pal, true);
  // Top forked saddle collar cradling the underside of the golden ring.
  c.save();
  const saddle = path((p) =>
    poly(p, [
      [x - 10, topY - 1],
      [x - 7, topY + 8],
      [x + 7, topY + 8],
      [x + 10, topY - 1],
      [x + 6, topY - 1],
      [x + 4, topY + 4],
      [x - 4, topY + 4],
      [x - 6, topY - 1],
    ]),
  );
  paint(c, saddle, pal.body, 2, "", pal.ink);
  c.fillStyle = pal.brass;
  c.beginPath();
  gDot(c, x, topY + 5, 2.2);
  c.fill();
  c.restore();
}

/** Recessed angled corbel / knee-brace bracket supporting a ledge from the nearest wall (never flush with the walkable lip). */
export function drawRecessedBracket(
  c: Pen,
  x: number,
  y: number,
  meta: BracketMeta,
  biome: Biome,
  pal: HangPalette,
) {
  const { dir, wallX, reach, span } = meta;
  const out = -dir; // direction from wall out under the platform
  const underX = x + out * Math.min(span, 74);
  const recessY = y + 18; // strictly recessed below the bright walkable top cap!
  const wallTopY = y + 19; // stays recessed below the lip without pitching downhill
  const drop = Math.min(104, 48 + Math.abs(reach) * 0.42);
  const wallBotY = wallTopY + drop;
  const iron = biome === "alert" || biome === "mirror" || meta.plat?.style === "truss";
  const wood = biome === "dock" || biome === "gates";

  c.save();
  if (iron) {
    // Riveted steel gusset wall plate + recessed horizontal ledger + steep angled knee-brace strut.
    const bw = Math.abs(underX - wallX);
    if (bw > 4) {
      const ledger = path((p) =>
        poly(p, [
          [wallX, wallTopY],
          [underX, recessY],
          [underX, recessY + 9],
          [wallX, wallTopY + 10],
        ]),
      );
      paint(c, ledger, pal.shade, 2.2, "", pal.ink);
    }
    const dx = underX - wallX;
    const dy = recessY + 4 - wallBotY;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = (-dy / len) * 5;
    const ny = (dx / len) * 5;
    const strut = path((p) =>
      poly(p, [
        [wallX + nx, wallBotY + ny],
        [underX + nx * 0.85, recessY + 4 + ny * 0.85],
        [underX - nx * 0.85, recessY + 4 - ny * 0.85],
        [wallX - nx, wallBotY - ny],
      ]),
    );
    paint(c, strut, pal.body, 2.2, "", pal.ink);
    c.strokeStyle = pal.lit;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(wallX + nx * 0.45, wallBotY + ny * 0.45);
    c.lineTo(underX + nx * 0.45, recessY + 4 + ny * 0.45);
    c.stroke();
    const px = dir < 0 ? wallX - 2 : wallX - 9;
    const plate = path((p) =>
      poly(p, [
        [px, wallTopY - 2],
        [px + 11, wallTopY - 1],
        [px + 11, wallBotY + 10],
        [px, wallBotY + 11],
      ]),
    );
    paint(c, plate, pal.body, 2.2, "", pal.ink);
    for (const ry of [wallTopY + 6, wallBotY + 2]) {
      c.fillStyle = pal.ink;
      c.beginPath();
      gDot(c, px + 5.5, ry, 2.2);
      c.fill();
      c.fillStyle = pal.brass;
      c.beginPath();
      gDot(c, px + 5.5, ry, 1.1);
      c.fill();
    }
    c.restore();
    return;
  }

  // Carved stone or heavy timber recessed corbel arch tucked strictly under the platform lip.
  const bodyCol = wood ? "#5a3b2c" : pal.shade;
  const shadeCol = wood ? "#342019" : tone(pal.shade, -0.18);
  const midCol = wood ? "#704a36" : pal.body;
  const midX = wallX + (underX - wallX) * 0.4;
  const midY = wallTopY + drop * 0.36;
  const corbel = path((p) => {
    p.moveTo(wallX, wallTopY);
    p.lineTo(underX, recessY);
    p.lineTo(underX - out * 8, recessY + 10);
    p.quadraticCurveTo(midX, midY, wallX + out * 10, wallBotY);
    p.lineTo(wallX, wallBotY + 4);
    p.closePath();
  });
  paint(c, corbel, bodyCol, 2.3, "", pal.ink);
  c.save();
  c.clip(corbel);
  // Subtle recessed underside arch thickness (no bright top rim so it never reads as walkable!).
  c.fillStyle = midCol;
  c.fillRect(Math.min(wallX, underX), wallTopY, Math.abs(underX - wallX), 8);
  c.fillStyle = shadeCol;
  c.beginPath();
  c.moveTo(wallX, wallBotY + 6);
  c.quadraticCurveTo(midX + out * 6, midY - 6, underX + out * 4, recessY + 5);
  c.lineTo(underX + out * 4, wallBotY + 12);
  c.closePath();
  c.fill();
  // Carved stone voussoir joint lines or timber cross-brace seam.
  if (Math.abs(underX - wallX) > 40) {
    c.strokeStyle = pal.ink;
    c.lineWidth = 1.6;
    const jx = wallX + (underX - wallX) * 0.48;
    c.beginPath();
    c.moveTo(jx, recessY);
    c.lineTo(jx - out * 8, midY + 12);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = pal.ink;
  c.lineWidth = 2.2;
  c.lineJoin = "round";
  c.stroke(corbel);

  // Wall-mounted corbel anchor shoe.
  const px = dir < 0 ? wallX - 3 : wallX - 9;
  const shoe = path((p) =>
    poly(p, [
      [px, wallTopY - 1],
      [px + 12, wallTopY + 1],
      [px + 11, wallBotY + 8],
      [px, wallBotY + 10],
    ]),
  );
  paint(c, shoe, shadeCol, 2.2, "", pal.ink);
  c.restore();
}

/** Draw complete forged-iron mounts & brackets for a sawblade track (called before spinning blade). */
export function drawSawMount(c: Pen, hz: Hazard, pal: HangPalette = DEFAULT_PAL) {
  const m = sawMounts.get(hz);
  if (!m) return;
  c.save();
  if (m.horizontal) {
    const { lx, rx, y } = m;
    if (m.mode === "floorSlot") {
      // Floor-level saw: no overhead chains; recessed iron floor housing is drawn over rock in post-rock pass.
      c.restore();
      return;
    }
    if (m.mode === "stanchions") {
      drawFloorStanchion(c, lx, y + 8, m.floorL, pal);
      drawFloorStanchion(c, rx, y + 8, m.floorR, pal);
    } else if (m.mode === "wallBoth") {
      drawWallArm(c, m.wallL, lx, y, -1, pal, true);
      drawWallArm(c, m.wallR, rx, y, 1, pal, true);
    } else if (m.mode === "wallCantilever") {
      const tip = m.dir < 0 ? lx : rx;
      drawWallArm(c, m.wallX, tip, y, m.dir, pal, true);
    } else if (m.mode === "hang") {
      m.ends.forEach((end, idx) => {
        const ex = idx === 0 ? lx : rx;
        if (end.kind === "stanchion") {
          drawFloorStanchion(c, end.x, y + 8, end.floorY, pal);
        } else if (end.kind === "wallArm") {
          drawWallArm(c, end.wallX, ex, end.armY, end.dir, pal, false);
          drawBoltedChain(c, ex, end.armY + 4, y - 8, { pal, plate: false, shackle: true });
        } else {
          drawBoltedChain(c, end.x, end.topY, y - 8, { pal, plate: true, shackle: true });
        }
      });
    }
    c.restore();
    return;
  }

  // Vertical saw track mounts.
  const { x, ty, by, top, bot } = m;
  if (top.kind === "strut") {
    drawCeilingStrut(c, x, top.ceilY, ty - 8, pal);
  } else if (top.kind === "wallArm") {
    drawWallArm(c, top.wallX, x, ty, top.dir, pal, true);
  } else if (top.kind === "chain") {
    drawBoltedChain(c, x, top.topY, ty - 8, { pal, plate: true, shackle: true });
  }

  if (bot.kind === "pedestal") {
    drawFloorStanchion(c, x, by + 8, bot.floorY, pal);
  } else if (bot.kind === "wallArm") {
    drawWallArm(c, bot.wallX, x, by, bot.dir, pal, true);
  } else if (bot.kind === "lavaStop") {
    if (bot.wall) drawWallArm(c, bot.wall.wallX, x, by - 4, bot.wall.dir, pal, false);
  } else {
    c.save();
    c.translate(x, by + 6);
    stamp(c, counterweightCel(pal));
    c.restore();
  }
  c.restore();
}

/** Draw forged iron end brackets (or lava heat-shield stop) right over the saw track terminals. */
export function drawSawEndCaps(c: Pen, hz: Hazard, pal: HangPalette = DEFAULT_PAL) {
  const m = sawMounts.get(hz);
  if (!m) return;
  if (m.horizontal) {
    if (m.mode === "floorSlot") return;
    for (const ex of [m.lx, m.rx]) {
      c.save();
      c.translate(ex, m.y);
      stamp(c, sawEndBracketCel(pal));
      c.restore();
    }
    return;
  }
  c.save();
  c.translate(m.x, m.ty);
  stamp(c, sawEndBracketCel(pal));
  c.restore();
  c.save();
  c.translate(m.x, m.by);
  stamp(c, m.bot.kind === "lavaStop" ? lavaStopCel(pal) : sawEndBracketCel(pal));
  c.restore();
}
