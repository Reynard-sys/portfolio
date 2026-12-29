import type { Pen } from "../cel";
import { looped, reelOf, stamp as stampReel, stepped } from "./frameArt";
import { roomBiome, roomOf } from "./ink";
import {
  ceilingPlateCel,
  driftingBracketCel,
  drawWallArm,
  findOverhead,
  findSideWall,
  hitsSawSegment,
  registerSpikeCollar,
  shackleCel,
  winchPlateCel,
} from "./hang";
import { lick, paint, path, stamp, TAU } from "./shotArt";
import { drawCurveLinks } from "./sway";
import { hazardPos, world, type Hazard } from "./world";

/** How long one keeps wobbling after a sandal lands on it. Matches the pulse the run gives it. */
const WOBBLE = 0.42;
/** From the middle of the snail down to the underside of its lamp. */
const SEAT = 31;
const MAX_CHAIN = 700;

type SnailMount =
  | { kind: "chain"; anchorY: number; moving: boolean }
  | { kind: "tandem"; upper: Hazard }
  | { kind: "wallArm"; dir: -1 | 1; wallX: number; armY: number }
  | { kind: "drift" };

const snailMounts = new WeakMap<Hazard, SnailMount>();

function resolveSnailMount(hz: Hazard): SnailMount {
  // If another watch-snail hangs directly above this one, link cleanly to a forged underside ring on it.
  let upper: Hazard | undefined;
  for (const o of world.hazards) {
    if (o === hz || o.type !== "watchSnail") continue;
    if (Math.abs(o.x - hz.x) < 28 && o.y < hz.y && hz.y - o.y < 360) {
      if (!upper || o.y > upper.y) upper = o;
    }
  }
  if (upper) return { kind: "tandem", upper };

  const topY = Math.min(hz.y, hz.y2 ?? hz.y);
  const moving = (hz.y2 ?? hz.y) !== hz.y;
  const ov = findOverhead(hz.x, topY - 24, MAX_CHAIN);
  if (ov && !hitsSawSegment(hz.x, ov.y, topY - 24)) {
    if (ov.spiked) registerSpikeCollar(hz.x, ov.y);
    return { kind: "chain", anchorY: ov.y, moving };
  }
  const armY = topY - 40;
  const side = findSideWall(hz.x, armY, 255);
  if (side) {
    return { kind: "wallArm", dir: side.dir, wallX: side.wallX, armY };
  }
  return { kind: "drift" };
}

// Register overhead spike collars eagerly so ceiling spikes part cleanly around snail plates.
for (const hz of world.hazards) {
  if (hz.type === "watchSnail") snailMounts.set(hz, resolveSnailMount(hz));
}

function mountOf(hz: Hazard): SnailMount {
  let m = snailMounts.get(hz);
  if (!m) {
    m = resolveSnailMount(hz);
    snailMounts.set(hz, m);
  }
  return m;
}

/**
 * A surveillance Den Den Mushi, hung on a chain, wall arm or drifting yoke to watch the drop.
 * It cannot be hurt, only stamped on or clawed, which makes it the prison's best stepping stone.
 */
export function drawWatchSnail(c: Pen, hz: Hazard, time: number, reduce: boolean, pulse = 0) {
  const reel = reelOf("snail");
  if (!reel) return;
  const at = hazardPos(hz, time);
  const hit = Math.max(0, Math.min(1, pulse / WOBBLE));
  const u = 1 - hit;
  const rawSway = reduce ? 0 : Math.sin(time * 1.5 + hz.x * 0.02) * 0.028 + Math.sin(u * 19) * hit * 0.1;
  const dip = Math.sin(Math.min(1, u * 2.4) * Math.PI) * (hit > 0 ? 9 : 0);
  const mount = mountOf(hz);
  const seed = Math.abs(Math.round(hz.x * 0.17 + hz.y * 0.11));

  c.save();
  if (mount.kind === "chain") {
    const chainTop = mount.anchorY + 8;
    const endY = at.y - 26 + dip;
    const len = Math.max(24, endY - chainTop);
    // Keep horizontal swing compact so long chains stay anchored without pulling the snail off its hitbox.
    const ang = rawSway * Math.min(1, 140 / len);
    const endX = at.x + Math.sin(ang) * Math.min(len, 180);
    const bowX = at.x + (endX - at.x) * 0.45;
    const bowY = chainTop + (endY - chainTop) * 0.54;
    drawCurveLinks(c, at.x, chainTop, bowX, bowY, endX, endY, len, 0.92, 0, 1, 0, seed);
    c.save();
    c.translate(at.x, mount.anchorY + 2);
    stamp(c, mount.moving ? winchPlateCel() : ceilingPlateCel());
    c.restore();

    c.translate(endX, endY + 26);
    c.rotate(rawSway * 0.55);
    c.save();
    c.translate(0, -28);
    stamp(c, shackleCel());
    c.restore();
  } else if (mount.kind === "tandem") {
    const upAt = hazardPos(mount.upper, time);
    const lugY = upAt.y + SEAT - 1;
    const chainTop = lugY + 7;
    const endY = at.y - 26 + dip;
    const len = Math.max(16, endY - chainTop);
    const endX = at.x + Math.sin(rawSway) * Math.min(len, 18);
    drawCurveLinks(c, upAt.x, chainTop, (upAt.x + endX) * 0.5, (chainTop + endY) * 0.5, endX, endY, len, 0.92, 0, 1, 0, seed);
    // Deliberate forged iron ring lug bolted beneath the upper snail's bell base.
    c.save();
    c.translate(upAt.x, lugY + 3);
    c.scale(1, -1);
    stamp(c, shackleCel());
    c.restore();
    c.translate(endX, endY + 26);
    c.rotate(rawSway * 0.65);
    c.save();
    c.translate(0, -28);
    stamp(c, shackleCel());
    c.restore();
  } else if (mount.kind === "wallArm") {
    drawWallArm(c, mount.wallX, at.x, mount.armY, mount.dir);
    const chainTop = mount.armY + 4;
    const endY = at.y - 26 + dip;
    const len = Math.max(12, endY - chainTop);
    const endX = at.x + Math.sin(rawSway) * Math.min(len, 24);
    drawCurveLinks(c, at.x, chainTop, (at.x + endX) * 0.5, (chainTop + endY) * 0.5, endX, endY, len, 0.92, 0, 1, 0, seed);
    c.translate(endX, endY + 26);
    c.rotate(rawSway * 0.65);
    c.save();
    c.translate(0, -28);
    stamp(c, shackleCel());
    c.restore();
  } else {
    const bob = reduce ? 0 : Math.sin(time * 2.1 + hz.x * 0.03) * 2.5;
    c.translate(at.x, at.y + dip + bob);
    c.rotate(rawSway * 0.8);
    stamp(c, driftingBracketCel());
  }

  // A few inked ticks jump off it when it's stamped
  if (hit > 0.08 && !reduce) {
    const b = roomBiome(), ri = b ? roomOf(b).ink : [0.06, 0.04, 0.1];
    const edge = `rgb(${Math.round(ri[0] * 255)},${Math.round(ri[1] * 255)},${Math.round(ri[2] * 255)})`;
    const f = Math.floor(u * 6), out = 26 + f * 6, len = Math.max(4, 15 - f * 2.2), wide = Math.max(1.2, 3.6 - f * 0.45);
    paint(c, path((p) => {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + 0.3 + (k % 2) * 0.14;
        lick(p, Math.cos(a) * out, Math.sin(a) * out * 0.82, a, len * (k % 2 ? 0.72 : 1), wide, 0, 0.25);
      }
    }), "#fff2c6", 1.5, "", edge);
  }
  c.translate(0, SEAT);
  const { idle, hurt } = reel.clips;
  stampReel(c, "snail", hit > 0 ? stepped(hurt!.f!, u) : looped(idle!.f!, reduce ? 0 : time * 6 + hz.x * 0.13), 1);
  c.restore();
}
