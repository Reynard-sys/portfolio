import type { Gear5PhysicsActor } from "./physics";
import { ACTION_TIMING } from "./actionTiming";
import type { LuffyPose } from "./types";

// The companion still uses four of the original intro sheets.
// prettier-ignore
const introBounds = {
  drop: [
    [69,41,308,283],[454,43,278,265],[838,38,259,254],[1241,13,171,326],
    [125,348,163,324],[446,377,279,285],[816,399,285,261],[1176,429,302,235],
    [51,752,311,248],[460,733,243,265],[818,692,280,289],[1227,706,232,256],
  ],
  spring: [
    [45,42,294,265],[458,41,251,259],[853,36,220,268],[1242,4,186,330],
    [84,413,219,242],[428,381,289,268],[795,367,326,289],[1225,343,233,320],
    [48,713,278,277],[379,708,343,286],[741,707,387,289],[1226,702,250,313],
  ],
  flip: [
    [95,3,233,309],[470,23,231,239],[856,17,214,262],[1251,15,208,270],
    [84,361,240,253],[455,356,273,273],[805,353,304,272],[1162,350,322,273],
    [34,695,303,296],[377,692,366,294],[842,695,267,302],[1227,673,225,339],
  ],
  charge: [
    [65,9,276,326],[448,12,263,323],[819,13,270,323],[1182,20,313,317],
    [27,363,329,306],[429,360,300,310],[831,361,259,314],[1204,368,290,308],
    [59,701,284,317],[430,701,284,312],[802,714,296,298],[1168,715,344,293],
  ],
} as const;

export const COMPANION_BOUNDS = {
  idle_walk: [
    [87, 34, 205, 298], [459, 60, 204, 271], [852, 20, 215, 314], [1240, 26, 198, 307],
    [81, 371, 225, 298], [449, 360, 245, 313], [836, 364, 227, 307], [1222, 369, 241, 284],
    [95, 717, 200, 282], [463, 702, 207, 308], [848, 699, 208, 310], [1253, 709, 177, 296],
  ],
  combat_haki: [
    [89, 40, 228, 284], [435, 42, 272, 281], [812, 41, 332, 276], [1213, 36, 266, 288],
    [92, 359, 221, 323], [427, 352, 270, 330], [779, 370, 361, 284], [1228, 354, 224, 306],
    [102, 682, 186, 336], [401, 682, 304, 320], [866, 737, 188, 248], [1184, 708, 286, 305],
  ],
  toon_gags: [
    [86, 46, 222, 258], [474, 44, 234, 257], [838, 40, 234, 241], [1238, 30, 218, 295],
    [64, 385, 266, 270], [440, 386, 273, 270], [817, 370, 287, 284], [1207, 390, 275, 260],
    [93, 711, 213, 301], [507, 713, 191, 299], [855, 699, 219, 313], [1206, 692, 300, 318],
  ],
  stride: [
    [72, 29, 249, 285], [492, 33, 162, 286], [854, 23, 165, 301], [1208, 18, 230, 260],
    [69, 360, 254, 303], [481, 365, 188, 297], [849, 365, 193, 298], [1196, 364, 288, 265],
    [78, 692, 213, 320], [466, 703, 221, 289], [845, 688, 199, 321], [1235, 695, 214, 291],
  ],
  impact: [
    [47, 15, 259, 311], [432, 16, 259, 310], [784, 23, 369, 303], [1200, 15, 289, 310],
    [69, 378, 245, 281], [392, 356, 365, 303], [836, 356, 245, 302], [1222, 350, 246, 309],
    [70, 727, 245, 282], [457, 689, 238, 318], [829, 677, 238, 333], [1227, 695, 242, 312],
  ],
  cymbal: [
    [85, 4, 1366, 252], [193, 259, 1148, 253], [565, 514, 404, 251], [625, 769, 282, 251],
  ],
  reach: [
    [53, 8, 437, 240], [701, 10, 811, 238], [53, 264, 437, 240], [701, 266, 811, 238],
    [53, 520, 445, 240], [701, 521, 818, 239], [53, 776, 445, 240], [729, 765, 380, 220],
  ],
  attack_anim: [
    [83, 45, 235, 271], [457, 42, 203, 276], [815, 46, 309, 272], [1215, 34, 248, 286],
    [85, 418, 214, 222], [450, 376, 249, 271], [798, 371, 320, 283], [1227, 354, 226, 306],
    [24, 717, 337, 283], [423, 714, 296, 276], [866, 723, 209, 276], [1255, 692, 217, 320],
  ],
} as const;

export type CompanionSheetId =
  | keyof typeof COMPANION_BOUNDS
  | "spring"
  | "drop"
  | "flip"
  | "charge";

export type LoadedCompanionAtlas = Partial<Record<CompanionSheetId, HTMLImageElement>>;

const SHEET_URLS: Record<CompanionSheetId, string> = {
  idle_walk: "/images/gear5-companion/idle_walk.webp",
  combat_haki: "/images/gear5-companion/combat_haki.webp",
  toon_gags: "/images/gear5-companion/toon_gags.webp",
  stride: "/images/gear5-companion/stride.webp",
  impact: "/images/gear5-companion/impact.webp",
  cymbal: "/images/gear5-companion/cymbal.webp",
  reach: "/images/gear5-companion/reach.webp",
  attack_anim: "/images/gear5-companion/attack_anim.webp",
  spring: "/images/intro-luffy/cels/spring.webp",
  drop: "/images/intro-luffy/cels/drop.webp",
  flip: "/images/intro-luffy/cels/flip.webp",
  charge: "/images/intro-luffy/cels/charge.webp",
};

const ALL_BOUNDS: Record<CompanionSheetId, readonly (readonly [number, number, number, number])[]> = {
  ...COMPANION_BOUNDS,
  ...introBounds,
};

let atlasPromise: Promise<LoadedCompanionAtlas> | null = null;

function decodeImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    img
      .decode()
      .then(() => resolve(img))
      .catch(() => resolve(null));
  });
}

export function loadCompanionAtlas(): Promise<LoadedCompanionAtlas> {
  if (atlasPromise) return atlasPromise;
  const entries = Object.entries(SHEET_URLS) as Array<[CompanionSheetId, string]>;
  atlasPromise = Promise.all(
    entries.map(async ([id, url]) => [id, await decodeImage(url)] as const)
  ).then((results) => {
    const loaded: LoadedCompanionAtlas = {};
    for (const [id, img] of results) {
      if (img) loaded[id] = img;
    }
    return loaded;
  });
  return atlasPromise;
}

// Each exposure is a complete drawing. X registers the hips relative to the
// trimmed image center and lift is the distance of the soles above the floor.
type Cel = {
  at: number;
  sheet: CompanionSheetId;
  index: number;
  height: number;
  x: number;
  lift: number;
  mirror: boolean;
};

function cel(at: number, sheet: CompanionSheetId, index: number, height: number, x = 0, lift = 0, mirror = false): Cel {
  return { at, sheet, index, height, x, lift, mirror };
}

type Clip = { frames: Cel[]; loop?: number; stride?: boolean };
const CLAW_GRIP = cel(0.15, "reach", 6, 98);

// Times are seconds from entering the pose, or fractions of a stride for gaits.
const CLIPS: Record<LuffyPose, Clip> = {
  idle: { loop: 2.2, frames: [
    cel(0, "idle_walk", 0, 103), cel(0.54, "idle_walk", 1, 94),
    cel(0.69, "idle_walk", 3, 105, 1, 2), cel(0.80, "idle_walk", 2, 108, 2, 7),
    cel(1.02, "idle_walk", 3, 105, 1, 3), cel(1.18, "idle_walk", 1, 93),
    cel(1.31, "idle_walk", 0, 103),
  ] },
  walk: { stride: true, frames: [
    cel(0, "idle_walk", 4, 100), cel(0.13, "stride", 1, 96),
    cel(0.25, "stride", 2, 102, -1), cel(0.39, "stride", 3, 95, -2, 6),
    cel(0.5, "idle_walk", 6, 101), cel(0.63, "stride", 5, 97),
    cel(0.75, "stride", 6, 101, -2), cel(0.89, "idle_walk", 5, 103),
  ] },
  run: { stride: true, frames: [
    cel(0, "stride", 0, 99), cel(0.12, "stride", 1, 95),
    cel(0.25, "stride", 2, 101, -2), cel(0.37, "stride", 3, 91, -4, 14),
    cel(0.5, "stride", 4, 99), cel(0.62, "stride", 5, 95),
    cel(0.75, "stride", 6, 99, -2, 2), cel(0.87, "stride", 7, 91, 0, 14),
  ] },
  wheelRun: { stride: true, frames: [
    cel(0, "charge", 7, 103), cel(0.14, "charge", 8, 105),
    cel(0.29, "charge", 9, 104), cel(0.43, "charge", 10, 100),
    cel(0.57, "charge", 11, 96), cel(0.71, "charge", 10, 100),
    cel(0.85, "charge", 9, 104),
  ] },
  jump: { frames: [
    cel(0, "spring", 5, 89), cel(0.04, "spring", 6, 99),
    cel(0.09, "spring", 7, 110), cel(0.16, "flip", 0, 104),
    cel(0.25, "flip", 1, 88, 0, 8), cel(0.34, "spring", 2, 92, 0, 6),
  ] },
  doubleJump: { frames: [
    cel(0, "flip", 1, 89, 0, 6), cel(0.045, "flip", 2, 85, 0, 9),
    cel(0.10, "flip", 3, 82, 0, 12), cel(0.18, "flip", 4, 87, 0, 9),
    cel(0.23, "flip", 5, 92, 0, 6, true), cel(0.28, "flip", 6, 92, 0, 5, true),
    cel(0.34, "flip", 7, 92, 0, 5, true),
  ] },
  fall: { frames: [
    cel(0, "spring", 1, 88, 0, 7), cel(0.075, "spring", 0, 90, 0, 5),
    cel(0.14, "drop", 2, 93), cel(0.23, "drop", 1, 96),
    cel(0.32, "drop", 0, 99), cel(0.45, "drop", 1, 96),
    cel(0.54, "drop", 2, 94), cel(0.64, "drop", 5, 101),
  ] },
  landSquash: { frames: [
    cel(0, "drop", 7, 82), cel(0.035, "drop", 8, 80),
    cel(0.075, "drop", 9, 91), cel(0.12, "idle_walk", 1, 97),
  ] },
  balloon: { loop: 0.56, frames: [
    cel(0, "toon_gags", 6, 106), cel(0.14, "toon_gags", 7, 101, 0, 4),
    cel(0.33, "toon_gags", 6, 110, 0, 2),
  ] },
  wallCling: { loop: 0.9, frames: [
    cel(0, "idle_walk", 8, 99, -8), cel(0.56, "stride", 8, 104, -8),
  ] },
  wallSlide: { loop: 0.48, frames: [
    cel(0, "stride", 8, 105, -8), cel(0.18, "idle_walk", 8, 97, -8),
    cel(0.32, "stride", 9, 94, -9),
  ] },
  wallClimb: { stride: true, frames: [
    cel(0, "stride", 8, 106, -8), cel(0.23, "stride", 9, 96, -10, 3),
    cel(0.46, "stride", 10, 105, -7), cel(0.74, "idle_walk", 9, 101, -8, 2),
  ] },
  mantle: { frames: [
    cel(0, "stride", 10, 104, -9), cel(0.05, "stride", 9, 96, -6),
    cel(0.10, "idle_walk", 11, 96), cel(0.15, "stride", 11, 92),
    cel(0.19, "idle_walk", 1, 93),
  ] },
  starGun: { frames: [
    cel(0, "attack_anim", 0, 94, -5), cel(0.038, "impact", 0, 101, -7),
    cel(0.072, "impact", 1, 101), cel(0.095, "reach", 0, 100),
    cel(ACTION_TIMING.starGun.contact, "reach", 1, 100),
    cel(0.239, "reach", 0, 100), cel(0.31, "impact", 2, 100, 20),
    cel(0.345, "attack_anim", 3, 98, 8), cel(0.385, "impact", 3, 97, 6),
    cel(0.435, "idle_walk", 1, 95),
  ] },
  clawline: { frames: [
    cel(0, "spring", 8, 97, 2, 0, true), cel(0.035, "reach", 4, 98),
    cel(ACTION_TIMING.clawline.contact, "reach", 5, 98),
    CLAW_GRIP, cel(ACTION_TIMING.clawline.reel, "reach", 7, 89, 19, 7),
    cel(0.25, "flip", 10, 98, 0, 1, true), cel(0.32, "flip", 7, 93, 0, 4, true),
    cel(0.39, "flip", 6, 92, 0, 5, true), cel(0.46, "flip", 5, 90, 0, 5, true),
  ] },
  cymbal: { frames: [
    cel(0, "impact", 4, 88), cel(0.032, "impact", 5, 96),
    cel(0.063, "cymbal", 0, 98), cel(0.146, "cymbal", 1, 98),
    cel(0.208, "cymbal", 2, 99), cel(ACTION_TIMING.cymbal.contact, "cymbal", 3, 92),
    cel(0.326, "impact", 7, 99), cel(0.405, "combat_haki", 7, 106),
    cel(0.49, "impact", 4, 90), cel(0.555, "idle_walk", 1, 95),
  ] },
  groundPeel: { frames: [
    cel(0, "attack_anim", 10, 90), cel(0.07, "impact", 8, 86),
    cel(ACTION_TIMING.groundPeel.contact, "impact", 9, 97), cel(0.24, "impact", 10, 114),
    cel(0.35, "spring", 7, 110), cel(ACTION_TIMING.groundPeel.slam, "impact", 8, 80), cel(0.56, "impact", 11, 97),
    cel(0.77, "idle_walk", 1, 94),
  ] },
  conquerorBlast: { frames: [
    cel(0, "impact", 11, 96), cel(0.048, "attack_anim", 4, 78),
    cel(0.085, "attack_anim", 5, 91), cel(ACTION_TIMING.conquerorBlast.contact, "attack_anim", 6, 101),
    cel(0.185, "attack_anim", 8, 103), cel(0.27, "spring", 7, 113),
    cel(0.39, "attack_anim", 7, 108), cel(0.56, "toon_gags", 3, 102),
    cel(0.65, "idle_walk", 1, 94),
  ] },
};

type AnimationState = Pick<Gear5PhysicsActor,
  "x" | "y" | "pose" | "poseTimer" | "stride" | "action" | "face" | "squashX" | "squashY" | "grounded"
>;

function smooth(start: number, end: number, time: number) {
  const p = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return p * p * (3 - 2 * p);
}

// Coordinates inside each trimmed drawing, in source pixels. Only stretches
// of uninterrupted forearm ink can change length. All other pixels travel intact.
const HIP_X = 120;
const CUFF_X = 251;
const REACH_INK = [
  { wrist: 374, center: 407 }, { wrist: 672, center: 753 }, // punch
  { wrist: 374, center: 407 }, { wrist: 672, center: 753 }, // armament
  { wrist: 338, center: 394 }, { wrist: 658, center: 738 }, // open palm
  { wrist: 365, center: 407 }, // grip
];

type StretchBand = { from: number; to: number; delta: number };

export function sampleCompanion(actor: AnimationState) {
  const { pose, poseTimer: time, action } = actor;
  const clip = CLIPS[pose];
  const clock = clip.stride ? actor.stride : clip.loop ? time % clip.loop : time;
  let frame = clip.frames[0];
  for (const next of clip.frames) {
    if (next.at > clock) break;
    frame = next;
  }

  const face = action?.face ?? actor.face;
  let angle = 0;
  let advance = 0;
  let rise = 0;
  const bands: StretchBand[] = [];

  // Hold the entire grip drawing (including its orientation and foot anchor)
  // until the body is close enough for the regular recovery drawings.
  const aimed = action?.kind === "starGun" || action?.kind === "clawline";
  const dx = aimed ? (action.tx - actor.x) * face : 0;
  const dy = aimed ? action.ty - (actor.y - 56) : 0;
  const distance = aimed ? Math.hypot(dx, dy) : 0;
  if (action?.kind === "clawline" && time >= ACTION_TIMING.clawline.reel && distance > 120) {
    frame = CLAW_GRIP;
  }
  const { sheet } = frame;
  let { index, x, height } = frame;
  if (aimed) {
    const punch = action.kind === "starGun";
    const contact = ACTION_TIMING[action.kind].contact;
    const extend = smooth(punch ? 0.095 : 0.035, contact, time);
    const release = punch ? smooth(0.21, 0.31, time)
      : frame === CLAW_GRIP ? 0 : smooth(ACTION_TIMING.clawline.reel, 0.31, time);
    angle = Math.atan2(dy, dx) * smooth(punch ? 0.065 : 0, contact, time) * (1 - release);

    if (sheet === "reach" && index < 7) {
      if (action.kind === "starGun" && action.armament) index += 2;
      const [, , w, h] = ALL_BOUNDS.reach[index];
      const scale = height / h;
      const { wrist, center } = REACH_INK[index];
      const progress = extend * (punch ? 1 - release : 1);
      const desired = 84 + (distance - 84) * progress;
      const original = (center - HIP_X) * scale;
      const minimumDelta = 4 - (wrist - CUFF_X);
      const delta = Math.max(minimumDelta, Math.round((desired - original) / scale));
      bands.push({ from: CUFF_X, to: wrist, delta });
      x = ((w + delta) / 2 - HIP_X) * scale;

      // For point-blank strikes only, recoil enough to fit the sleeve and knuckles.
      const recoil = desired - (original + minimumDelta * scale);
      if (recoil < 0) {
        advance = recoil * Math.cos(angle);
        rise = recoil * Math.sin(angle);
      }
    }
  } else if (action?.kind === "cymbal") {
    const { left, right, top, bottom, width } = action.platform;
    const gather = smooth(0, 0.14, time) * (1 - smooth(0.33, 0.55, time));
    advance = ((left + right) / 2 - actor.x) * face * gather;
    // Stay on top of the supporting card. For a remote target, meet at
    // the same point as its compression and impact ring.
    if (Math.abs(top - actor.y) > 2 || actor.x < left || actor.x > right) {
      rise = ((top + bottom) / 2 - actor.y + 50) * gather;
    }
    if (sheet === "cymbal") {
      // A little growth through contact carries the size of the attack
      // into the closed pose, even when the palms have already met.
      height *= 1 + Math.min(0.32, width / 2700) * gather;
      if (index <= 1) {
        const [, , w, h] = ALL_BOUNDS.cymbal[index];
        const scale = height / h;
        const spread = smooth(0.063, 0.14, time) * (1 - smooth(0.155, 0.21, time));
        const wrist = index === 0 ? 222 : 76;
        const cuff = w / 2 - 148;
        // Width is sampled before the card squashes. Keep the palms outside its edges.
        const span = width + (index === 0 ? 190 : 78) * scale;
        const delta = Math.max(4 - (cuff - wrist), Math.round((span * spread / scale - w) / 2));
        bands.push({ from: wrist, to: cuff, delta }, { from: w - cuff, to: w - wrist, delta });
      }
    }
  } else if (pose === "doubleJump") {
    angle = 2 * Math.PI * smooth(0.015, 0.275, time);
  }

  const [, , w, h] = ALL_BOUNDS[sheet][index];
  const sourceWidth = bands.reduce((n, band) => n + band.delta, w);
  const width = sourceWidth * height / h;
  return { sheet, index, height, width, x, lift: frame.lift, angle, advance, rise, face, mirror: frame.mirror, bands, sourceWidth };
}

// Resize the uninterrupted ink in the original cel on integer boundaries.
// Rotating or glowing the strips separately would leave hairline seams.
const buffers = new WeakMap<CanvasRenderingContext2D, CanvasRenderingContext2D>();

function resizeCel(ctx: CanvasRenderingContext2D, img: HTMLImageElement, frame: ReturnType<typeof sampleCompanion>) {
  const [bx, by, bw, bh] = ALL_BOUNDS[frame.sheet][frame.index];
  const source = { img, bx, by, bw, bh };
  if (!frame.bands.length) return source;
  const scratch = buffers.get(ctx) ?? ctx.canvas.ownerDocument.createElement("canvas").getContext("2d");
  if (!scratch) return source;
  buffers.set(ctx, scratch);

  const width = frame.sourceWidth;
  const { canvas } = scratch;
  if (canvas.width < width) canvas.width = Math.ceil(width / 512) * 512;
  if (canvas.height < bh) canvas.height = bh;
  scratch.clearRect(0, 0, width + 1, bh + 1);
  let src = 0;
  let dest = 0;
  const strip = (end: number, delta = 0) => {
    const size = end - src;
    scratch.drawImage(img, bx + src, by, size, bh, dest, 0, size + delta, bh);
    dest += size + delta;
    src = end;
  };
  for (const band of frame.bands) {
    strip(band.from);
    strip(band.to, band.delta);
  }
  strip(bw);
  return { img: canvas, bx: 0, by: 0, bw: width, bh };
}

export function drawLuffyActor(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedCompanionAtlas,
  actor: AnimationState,
  view: { x: number; y: number; isDark: boolean; conquerorGlow: boolean; armamentGlow: boolean }
) {
  let frame = sampleCompanion(actor);
  if (!atlas[frame.sheet]) {
    frame = sampleCompanion({ ...actor, action: null, pose: "idle", poseTimer: 0 });
  }
  const img = atlas[frame.sheet];
  if (!img) return;
  const source = resizeCel(ctx, img, frame);
  const { x, y, isDark, conquerorGlow, armamentGlow } = view;

  ctx.save();
  ctx.translate(x, y);
  if (actor.grounded && Math.abs(frame.advance) < 65 && Math.abs(frame.rise) < 30) {
    ctx.fillStyle = isDark ? "rgba(168, 85, 247, 0.48)" : "rgba(27, 17, 54, 0.22)";
    ctx.beginPath();
    ctx.ellipse(0, -1, 26 * actor.squashX, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (isDark || conquerorGlow || armamentGlow) {
    ctx.shadowColor = conquerorGlow ? "rgba(255, 23, 68, 0.85)"
      : armamentGlow ? "rgba(168, 85, 247, 0.85)" : "rgba(255, 255, 255, 0.88)";
    ctx.shadowBlur = isDark ? 18 : 12;
  }

  ctx.scale(frame.face, 1);
  if (!actor.action) {
    // The drawings already compress on landing. Keep only a little secondary bounce.
    const weight = actor.pose === "landSquash" ? 0.28 : 0.5;
    ctx.scale(1 + (actor.squashX - 1) * weight, 1 + (actor.squashY - 1) * weight);
  }
  ctx.translate(frame.advance, frame.rise - 56);
  ctx.rotate(frame.angle);
  ctx.translate(frame.x, 58 - frame.height - frame.lift);
  if (frame.mirror) ctx.scale(-1, 1);
  ctx.drawImage(source.img, source.bx, source.by, source.bw, source.bh,
    -frame.width / 2, 0, frame.width, frame.height);
  ctx.restore();
  return frame;
}
