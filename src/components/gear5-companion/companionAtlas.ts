import { bounds as introBounds } from "@/components/intro/celBounds";
import type { LuffyPose } from "./types";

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
  attack_hands: [
    [55, 96, 264, 168], [417, 97, 310, 167], [784, 39, 350, 283], [1203, 76, 274, 209],
    [33, 396, 322, 240], [416, 402, 322, 230], [831, 372, 225, 282], [1193, 412, 294, 223],
    [29, 749, 327, 210], [434, 771, 279, 188], [815, 764, 283, 191], [1186, 728, 316, 261],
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
  attack_hands: "/images/gear5-companion/attack_hands.webp",
  attack_anim: "/images/gear5-companion/attack_anim.webp",
  spring: "/images/intro-luffy/cels/spring.webp",
  drop: "/images/intro-luffy/cels/drop.webp",
  flip: "/images/intro-luffy/cels/flip.webp",
  charge: "/images/intro-luffy/cels/charge.webp",
};

const ALL_BOUNDS: Record<CompanionSheetId, readonly (readonly [number, number, number, number])[]> = {
  idle_walk: COMPANION_BOUNDS.idle_walk,
  combat_haki: COMPANION_BOUNDS.combat_haki,
  toon_gags: COMPANION_BOUNDS.toon_gags,
  attack_hands: COMPANION_BOUNDS.attack_hands,
  attack_anim: COMPANION_BOUNDS.attack_anim,
  spring: introBounds.spring,
  drop: introBounds.drop,
  flip: introBounds.flip,
  charge: introBounds.charge,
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

interface ClipSpec {
  sheet: CompanionSheetId;
  frames: readonly number[];
  fps: number;
  loop: boolean;
  height: number;
  soleOffsetY?: number;
}

const POSE_CLIPS: Record<LuffyPose, ClipSpec> = {
  idle: { sheet: "idle_walk", frames: [0, 1, 2, 3], fps: 5.5, loop: true, height: 102, soleOffsetY: 5 },
  walk: { sheet: "idle_walk", frames: [4, 5, 6, 7], fps: 10, loop: true, height: 102, soleOffsetY: 5 },
  run: { sheet: "flip", frames: [6, 7, 8, 9], fps: 13.5, loop: true, height: 104, soleOffsetY: 4 },
  wheelRun: { sheet: "charge", frames: [4, 5, 6, 7, 8, 9, 10, 11], fps: 22, loop: true, height: 108, soleOffsetY: 6 },
  jump: { sheet: "spring", frames: [6, 7, 11], fps: 14, loop: false, height: 106, soleOffsetY: 4 },
  doubleJump: { sheet: "flip", frames: [0, 1, 2, 3], fps: 16, loop: true, height: 96, soleOffsetY: 4 },
  fall: { sheet: "drop", frames: [0, 1, 2], fps: 10, loop: true, height: 102, soleOffsetY: 4 },
  landSquash: { sheet: "drop", frames: [7, 8, 9], fps: 18, loop: false, height: 92, soleOffsetY: 5 },
  balloon: { sheet: "toon_gags", frames: [6, 7], fps: 7, loop: true, height: 112, soleOffsetY: 6 },
  wallCling: { sheet: "idle_walk", frames: [8], fps: 10, loop: true, height: 102, soleOffsetY: 4 },
  wallClimb: { sheet: "idle_walk", frames: [9, 10], fps: 11, loop: true, height: 104, soleOffsetY: 4 },
  wallSlide: { sheet: "idle_walk", frames: [8], fps: 10, loop: true, height: 102, soleOffsetY: 4 },
  mantle: { sheet: "idle_walk", frames: [11], fps: 12, loop: false, height: 104, soleOffsetY: 5 },
  starGun: { sheet: "attack_anim", frames: [0, 1, 3], fps: 12, loop: false, height: 110, soleOffsetY: 5 },
  clawline: { sheet: "attack_anim", frames: [1, 2], fps: 14, loop: false, height: 108, soleOffsetY: 5 },
  conquerorBlast: { sheet: "attack_anim", frames: [4, 5, 6, 7], fps: 7.5, loop: false, height: 114, soleOffsetY: 5 },
  groundPeel: { sheet: "attack_anim", frames: [10, 11], fps: 7, loop: false, height: 112, soleOffsetY: 5 },
  cymbal: { sheet: "combat_haki", frames: [6, 7], fps: 7, loop: false, height: 110, soleOffsetY: 5 },
};

function applyAura(
  ctx: CanvasRenderingContext2D,
  isDark: boolean,
  conquerorGlow: boolean,
  armamentGlow: boolean
) {
  if (isDark || conquerorGlow || armamentGlow) {
    ctx.shadowColor = conquerorGlow
      ? "rgba(255, 23, 68, 0.85)"
      : armamentGlow
      ? "rgba(168, 85, 247, 0.85)"
      : "rgba(255, 255, 255, 0.88)";
    ctx.shadowBlur = isDark ? 18 : 12;
  }
}

export function drawLuffyActor(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedCompanionAtlas,
  opts: {
    x: number;
    y: number;
    face: 1 | -1;
    pose: LuffyPose;
    poseTimer: number;
    animTime: number;
    squashX: number;
    squashY: number;
    grounded: boolean;
    wallSide: -1 | 0 | 1;
    isDark: boolean;
    conquerorGlow: boolean;
    armamentGlow: boolean;
  }
) {
  const clip = POSE_CLIPS[opts.pose] ?? POSE_CLIPS.idle;
  const img = atlas[clip.sheet] ?? atlas.spring;

  if (opts.grounded) {
    ctx.save();
    ctx.fillStyle = opts.isDark ? "rgba(168, 85, 247, 0.48)" : "rgba(27, 17, 54, 0.22)";
    ctx.beginPath();
    ctx.ellipse(opts.x, opts.y - 1, 26 * opts.squashX, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (!img) return;

  const rawIndex = Math.floor((clip.loop ? opts.animTime : opts.poseTimer) * clip.fps);
  const frameIndex = clip.loop
    ? clip.frames[rawIndex % clip.frames.length]
    : clip.frames[Math.min(clip.frames.length - 1, rawIndex)];

  const [bx, by, bw, bh] = ALL_BOUNDS[clip.sheet][frameIndex];
  const scale = clip.height / bh;
  const dw = bw * scale;
  const dh = clip.height;
  const soleY = clip.soleOffsetY ?? 4;

  ctx.save();
  ctx.translate(opts.x + opts.wallSide * 8, opts.y + soleY);
  applyAura(ctx, opts.isDark, opts.conquerorGlow, opts.armamentGlow);
  ctx.scale(opts.face * opts.squashX, opts.squashY);
  ctx.drawImage(img, bx, by, bw, bh, -dw / 2, -dh, dw, dh);
  ctx.restore();
}

/**
 * TRUE SPRITE-SPLICED STRETCHING ARM RENDERER (for White Star Gun & Cursor Clawline)!
 *
 * Slices `combat_haki[2]` at its exact measured pixel boundaries (body: 0..205,
 * pure drawn forearm: 205..258, drawn fist: 258..332) so Luffy's OWN REAL ARM
 * stretches seamlessly straight out of his white sleeve with ZERO duplicate limbs!
 */
export function drawLuffyStretchPunchSprite(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedCompanionAtlas,
  opts: {
    x: number;
    y: number;
    face: 1 | -1;
    targetX: number;
    targetY: number;
    /** 0..1 extension progress along shoulder -> target */
    reach: number;
    /** Fist inflation scale (1.0 normal, up to 2.0 colossal White Star Gun!) */
    fistScale: number;
    /** "fist" uses combat_haki[2]'s own drawn fist; "grab-open" / "grab-closed" uses Clawline hand; "armament" uses obsidian Haki fist */
    handKind: "fist" | "armament" | "grab-open" | "grab-closed";
    coil: boolean;
    squashX: number;
    squashY: number;
    grounded: boolean;
    isDark: boolean;
    conquerorGlow: boolean;
    armamentGlow: boolean;
  }
) {
  const chImg = atlas.combat_haki;
  if (!chImg) return;

  if (opts.grounded) {
    ctx.save();
    ctx.fillStyle = opts.isDark ? "rgba(168, 85, 247, 0.48)" : "rgba(27, 17, 54, 0.22)";
    ctx.beginPath();
    ctx.ellipse(opts.x, opts.y - 1, 28 * opts.squashX, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Exact pixel measurements of combat_haki[2] ([812, 41, 332, 276]):
  // - Body + white sleeve cuff: local x = 0..205 (arm exits sleeve cleanly at local x=205, y=89)
  // - Pure straight forearm slice: local x = 205..258, y = 68..112 (height 44, center y = 89)
  // - Actual drawn fist: local x = 258..332, y = 58..122 (width 74, height 64, wrist center at x=258, y=89)
  const [fx, fy, , fh] = COMPANION_BOUNDS.combat_haki[2];
  const bodyW = 205;
  const targetH = 110;
  const scale = targetH / fh;
  const soleY = 5;

  // Body pivot centered at spine (~local x=135)
  const spineLocalX = 135;
  const bodyDrawX = -spineLocalX * scale;
  const bodyDrawW = bodyW * scale;
  const bodyDrawH = targetH;

  // World/screen coordinate of Luffy's EXACT sleeve exit pixel (local x=204, y=89)
  const sleeveOffsetX = (204 - spineLocalX) * scale * opts.squashX * opts.face;
  const sleeveOffsetY = (-targetH + 89 * scale) * opts.squashY;
  const sx = opts.x + sleeveOffsetX;
  const sy = opts.y + soleY + sleeveOffsetY;

  const endX = sx + (opts.targetX - sx) * opts.reach;
  const endY = sy + (opts.targetY - sy) * opts.reach;
  const dx = endX - sx;
  const dy = endY - sy;
  const armLen = Math.hypot(dx, dy);
  const armAngle = Math.atan2(dy, dx);
  const flipHandY = Math.cos(armAngle) < 0;

  // 1. Draw Luffy's ACTUAL body cleanly clipped right at his sleeve exit (x=0..205)!
  ctx.save();
  ctx.translate(opts.x, opts.y + soleY);
  applyAura(ctx, opts.isDark, opts.conquerorGlow, opts.armamentGlow);
  ctx.scale(opts.face * opts.squashX, opts.squashY);
  ctx.drawImage(chImg, fx, fy, bodyW, fh, bodyDrawX, -bodyDrawH, bodyDrawW, bodyDrawH);
  ctx.restore();

  // 2. Stretch Luffy's ACTUAL DRAWN FOREARM PIXELS (x=205..258, y=68..112) straight out of the sleeve!
  const forearmH = 44 * scale * (0.84 + 0.16 * Math.min(1.5, opts.fistScale));
  const wristOverlap = 6;
  const stretchLen = Math.max(8, armLen + wristOverlap);

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(armAngle);
  if (flipHandY) ctx.scale(1, -1);
  applyAura(ctx, opts.isDark, opts.conquerorGlow, opts.armamentGlow);

  // Draw the exact forearm pixels from combat_haki[2] stretched smoothly along the attack angle!
  ctx.drawImage(
    chImg,
    fx + 205,
    fy + 68,
    53,
    44,
    -4,
    -forearmH * 0.48,
    stretchLen,
    forearmH
  );

  // Optional animated White Star Gun spiral tension wind-rings coiled around the real stretched arm!
  if (opts.coil && stretchLen > 40) {
    ctx.strokeStyle = opts.handKind === "armament" ? "#FF2E93" : "#FFFFFF";
    ctx.lineWidth = 2.6;
    for (const frac of [0.28, 0.52, 0.74]) {
      ctx.beginPath();
      ctx.ellipse(stretchLen * frac, 0, 5, forearmH * 0.75, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 3. Draw Luffy's ACTUAL FIST (or matching cel Clawline / Armament hand) plugged seamlessly onto the forearm wrist!
  const fistDrawX = stretchLen - wristOverlap - 2;
  if (opts.handKind === "fist") {
    const fw = 74 * scale * opts.fistScale;
    const fhDraw = 64 * scale * opts.fistScale;
    ctx.drawImage(
      chImg,
      fx + 258,
      fy + 58,
      74,
      64,
      fistDrawX,
      -fhDraw * 0.48,
      fw,
      fhDraw
    );
  } else {
    const handsImg = atlas.attack_hands;
    if (handsImg) {
      const idx =
        opts.handKind === "armament" ? 10 : opts.handKind === "grab-open" ? 8 : 9;
      const [hbx, hby, hbw, hbh] = COMPANION_BOUNDS.attack_hands[idx];
      const hHeight = 56 * opts.fistScale;
      const hScale = hHeight / hbh;
      const hWidth = hbw * hScale;
      ctx.drawImage(
        handsImg,
        hbx,
        hby,
        hbw,
        hbh,
        fistDrawX - hWidth * 0.22,
        -hHeight * 0.5,
        hWidth,
        hHeight
      );
    }
  }
  ctx.restore();
}

/**
 * TRUE SPRITE-SPLICED DAWN CYMBAL RENDERER!
 *
 * Slices `combat_haki[6]` (wide arms spread!) cleanly at its exact left/right sleeves
 * (`leftHand: 0..68`, `leftArm: 64..84`, `centerBody: 76..280`, `rightArm: 272..294`, `rightHand: 292..361`)
 * so LUFFY'S OWN TWO ARMS & GIANT HANDS stretch out from his real sprite sleeves to both
 * sides of the target card, inflate huge, and SMASH together — ZERO duplicate limbs!
 */
export function drawLuffyDawnCymbalSprite(
  ctx: CanvasRenderingContext2D,
  atlas: LoadedCompanionAtlas,
  opts: {
    x: number;
    y: number;
    leftTargetX: number;
    rightTargetX: number;
    targetMidY: number;
    /** 0..1 how wide the hands stretch toward target card edges */
    spread: number;
    handScale: number;
    squashX: number;
    squashY: number;
    grounded: boolean;
    isDark: boolean;
    conquerorGlow: boolean;
    armamentGlow: boolean;
  }
) {
  const chImg = atlas.combat_haki;
  if (!chImg) return;

  if (opts.grounded) {
    ctx.save();
    ctx.fillStyle = opts.isDark ? "rgba(168, 85, 247, 0.48)" : "rgba(27, 17, 54, 0.22)";
    ctx.beginPath();
    ctx.ellipse(opts.x, opts.y - 1, 30 * opts.squashX, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Exact pixel measurements of combat_haki[6] ([779, 370, 361, 284]):
  const [fx, fy, , fh] = COMPANION_BOUNDS.combat_haki[6];
  const targetH = 110;
  const scale = targetH / fh;
  const soleY = 5;

  const bodyLeftX = 82;
  const bodyRightX = 276;
  const bodyW = bodyRightX - bodyLeftX; // 194px
  const centerLocalX = (bodyLeftX + bodyRightX) / 2; // 179px

  // Sleeve exit screen coordinates (exact real sleeves on combat_haki[6]!)
  const leftSleeveX = opts.x + (bodyLeftX - centerLocalX) * scale * opts.squashX;
  const leftSleeveY = opts.y + soleY + (-targetH + 96 * scale) * opts.squashY;
  const rightSleeveX = opts.x + (bodyRightX - centerLocalX) * scale * opts.squashX;
  const rightSleeveY = opts.y + soleY + (-targetH + 92 * scale) * opts.squashY;

  // Draw stretched real arms + real giant open hands BEFORE body or layered cleanly on sleeves
  const drawSideArm = (
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    isLeft: boolean
  ) => {
    const ex = sx + (tx - sx) * opts.spread;
    const ey = sy + (ty - sy) * opts.spread;
    const dx = ex - sx;
    const dy = ey - sy;
    const len = Math.max(12, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const armH = 34 * scale * (0.9 + 0.1 * opts.handScale);

    ctx.save();
    ctx.translate(sx, sy);
    applyAura(ctx, opts.isDark, opts.conquerorGlow, opts.armamentGlow);

    if (isLeft) {
      // Original left arm/hand in combat_haki[6] already points LEFT (-X) with thumb UP (-Y).
      // Rotating by atan2(-dy, -dx) aligns local -X straight along (dx, dy) while keeping thumb upright!
      const leftAng = Math.atan2(-dy, -dx);
      ctx.rotate(leftAng);
      if (dx > 0) ctx.scale(1, -1);
      ctx.drawImage(chImg, fx + 64, fy + 78, 22, 34, -len - 4, -armH * 0.5, len + 8, armH);
      const hw = 68 * scale * opts.handScale;
      const hh = 88 * scale * opts.handScale;
      ctx.drawImage(chImg, fx + 0, fy + 58, 68, 88, -len - hw + 6, -hh * 0.5, hw, hh);
    } else {
      ctx.rotate(ang);
      if (dx < 0) ctx.scale(1, -1);
      ctx.drawImage(chImg, fx + 272, fy + 74, 22, 34, -4, -armH * 0.5, len + 8, armH);
      const hw = 69 * scale * opts.handScale;
      const hh = 90 * scale * opts.handScale;
      ctx.drawImage(chImg, fx + 292, fy + 46, 69, 90, len - 6, -hh * 0.5, hw, hh);
    }
    ctx.restore();
  };

  drawSideArm(leftSleeveX, leftSleeveY, opts.leftTargetX, opts.targetMidY, true);
  drawSideArm(rightSleeveX, rightSleeveY, opts.rightTargetX, opts.targetMidY, false);

  // Draw Luffy's ACTUAL center body cleanly over the sleeve seams (zero gaps, zero extra arms!)
  ctx.save();
  ctx.translate(opts.x, opts.y + soleY);
  applyAura(ctx, opts.isDark, opts.conquerorGlow, opts.armamentGlow);
  ctx.scale(opts.squashX, opts.squashY);
  ctx.drawImage(
    chImg,
    fx + bodyLeftX,
    fy,
    bodyW,
    fh,
    -(bodyW * scale) / 2,
    -targetH,
    bodyW * scale,
    targetH
  );
  ctx.restore();
}
