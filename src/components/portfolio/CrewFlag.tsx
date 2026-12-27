"use client";

import { memo, useEffect, useRef } from "react";
import type { PreviewStyleKind } from "./nakama-mockups/nakamaCrew";

/* ============================================================================
   CREW FLAG
   Every friend's own Jolly Roger: one skull, dressed for their craft, so the
   crew reads as a family of flags.
   ============================================================================ */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const INK = "#14101f";
const BONE = "#fffdf6";

export type Mark =
  | "goggles"
  | "blades"
  | "scholar"
  | "wrenches"
  | "pencils"
  | "chef"
  | "headphones"
  | "medic"
  | "horns"
  | "captain"
  | "compass"
  | "sniper"
  | "spyglass"
  | "megaphone"
  | "crown";
const MARKS: Partial<Record<PreviewStyleKind, Mark>> = {
  "webgl-studio": "goggles",
  "motion-reel": "goggles",
  "systems-terminal": "blades",
  "devtools-ide": "blades",
  "ai-editorial": "scholar",
  "data-constellation": "scholar",
  "fintech-ledger": "scholar",
  "cloud-telemetry": "wrenches",
  "hardware-pcb": "wrenches",
  "swiss-design": "pencils",
  "creative-brutalist": "pencils",
  "mobile-craft": "chef",
  "audio-synth": "headphones",
  "sec-audit": "medic",
  "game-voxel": "horns",
};

export function flagOf(friend: { previewStyle?: PreviewStyleKind; flag?: Mark }): Mark {
  return friend.flag ?? (friend.previewStyle ? MARKS[friend.previewStyle] : undefined) ?? "goggles";
}

const shape = (ctx: Ctx, d: string | Path2D, fill: string | null) => {
  const p = new Path2D(d);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(p);
  }
  ctx.stroke(p);
};
const round = (x: number, y: number, w: number, h: number, r: number) => {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
};
const disc = (x: number, y: number, rx: number, ry = rx) => {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0, TAU);
  return p;
};

/** One long thing lying along x, drawn twice as a cross behind the skull. */
const CROSSED: Record<"bone" | "blade" | "wrench" | "pencil" | "ladle" | "quill" | "anchor" | "arrow", (ctx: Ctx) => void> = {
  bone: (ctx) =>
    shape(ctx, "M-150-15C-160-46-206-44-204-12C-226 0-214 36-184 30C-170 42-154 32-150 15H150C154 32 170 42 184 30C214 36 226 0 204-12C206-44 160-46 150-15Z", BONE),
  blade: (ctx) => {
    shape(ctx, "M-112-9H168Q200-8 216 8Q190 14 168 10H-112Z", "#dfe8f2");
    shape(ctx, round(-128, -28, 16, 56, 6), "#f2c230");
    shape(ctx, round(-204, -12, 76, 24, 9), "#2b2140");
  },
  wrench: (ctx) => shape(ctx, "M-140-15C-154-52-208-48-214-22L-176-14V14L-214 22C-208 48-154 52-140 15H140C154 52 208 48 214 22L176 14V-14L214-22C208-48 154-52 140-15Z", "#c9d4e0"),
  pencil: (ctx) => {
    shape(ctx, "M-176-18H140L204 0L140 18H-176Z", "#ffce33");
    shape(ctx, "M140-18L204 0L140 18Z", "#f5dfbb");
    shape(ctx, "M182-7L204 0L182 7Z", INK);
    shape(ctx, round(-206, -18, 32, 36, 8), "#ff7d9c");
  },
  ladle: (ctx) => {
    shape(ctx, round(-206, -9, 340, 18, 9), "#d8b07a");
    shape(ctx, disc(168, 0, 46, 32), "#e9c792");
  },
  quill: (ctx) => shape(ctx, "M-200 0H-60C10-54 130-54 212-14C140-10 150 2 196 14C120 46 10 40-60 6H-200Z", BONE),
  anchor: (ctx) => {
    shape(ctx, round(-186, -11, 376, 22, 9), "#b8c7d8");
    shape(ctx, round(166, -34, 18, 68, 7), "#d8a657");
    shape(ctx, disc(204, 0, 22), "#b8c7d8");
    shape(ctx, disc(204, 0, 7), "#1a1328");
    shape(ctx, "M-192-12C-188-42-160-56-130-50L-114-34L-144-32C-158-32-170-22-172-10V10C-170 22-158 32-144 32L-114 34L-130 50C-160 56-188 42-192 12C-204 8-204-8-192-12Z", "#b8c7d8");
  },
  arrow: (ctx) => {
    shape(ctx, "M-142-8L-160-28H-210L-190-8Z", "#f2c230");
    shape(ctx, "M-142 8L-160 28H-210L-190 8Z", "#f2c230");
    shape(ctx, round(-192, -8, 344, 16, 6), "#d4a26a");
    shape(ctx, "M138 0L156-26L214 0L156 26Z", "#dfe8f2");
  },
};
const BEHIND: Record<Mark, keyof typeof CROSSED> = {
  goggles: "bone",
  blades: "blade",
  scholar: "quill",
  wrenches: "wrench",
  pencils: "pencil",
  chef: "ladle",
  headphones: "bone",
  medic: "bone",
  horns: "bone",
  captain: "blade",
  compass: "anchor",
  sniper: "arrow",
  spyglass: "anchor",
  megaphone: "bone",
  crown: "blade",
};

/** The friend's flag, centred on 0,0 and about 430 x 400 units. */
function paintFlag(ctx: Ctx, mark: Mark, accent: string) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.lineJoin = ctx.lineCap = "round";

  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(0, 26);
    ctx.scale(s, 1);
    ctx.rotate(-0.66);
    CROSSED[BEHIND[mark]](ctx);
    ctx.restore();
  }
  if (mark === "horns") {
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      shape(ctx, "M96-92C160-92 190-130 180-186C226-140 214-54 112-44Z", BONE);
      ctx.restore();
    }
  }

  // Jaw, then skull
  shape(ctx, "M-66 66C-76 100-74 126-64 142C-44 164 44 164 64 142C74 126 76 100 66 66Z", BONE);
  ctx.lineWidth = 7;
  shape(ctx, "M-68 106Q0 126 68 106M-34 88L-38 152M0 94V158M34 88L38 152", null);
  ctx.lineWidth = 9;
  shape(ctx, "M-126-20C-126-100-74-140 0-140C74-140 126-100 126-20C126 44 80 86 0 86C-80 86-126 44-126-20Z", BONE);
  ctx.fillStyle = INK;
  if (mark !== "goggles") {
    ctx.fill(disc(-50, 4, 33, 35));
    ctx.fill(disc(50, 4, 33, 35));
  }
  ctx.fill(new Path2D("M0 38L15 62H-15Z"));

  switch (mark) {
    case "goggles":
      shape(ctx, "M-130-34H130V8H-130Z", accent);
      for (const s of [-1, 1]) {
        shape(ctx, disc(s * 54, -8, 48), "#f2c230");
        shape(ctx, disc(s * 54, -8, 32), "#8fe3ff");
        shape(ctx, `M${s * 54 - 14}-16l12-12`, null);
      }
      break;
    case "blades":
      shape(ctx, "M-128-40C-124-110-76-150 0-150C76-150 124-110 128-40Q0-74-128-40Z", accent);
      shape(ctx, "M118-66C160-96 196-84 210-52C186-60 170-56 160-44C184-36 192-16 186 10C168-20 146-34 116-36Z", accent);
      ctx.save();
      ctx.lineWidth = 7;
      shape(ctx, "M66-46L40 52", null);
      ctx.restore();
      break;
    case "scholar":
      ctx.save();
      ctx.lineWidth = 11;
      ctx.strokeStyle = "#e0a526";
      shape(ctx, disc(-52, 4, 47), null);
      shape(ctx, disc(52, 4, 47), null);
      shape(ctx, "M-8 0Q0-8 8 0", null);
      ctx.restore();
      shape(ctx, "M0-206L160-150L0-96L-160-150Z", accent);
      shape(ctx, "M118-134V-74M118-74l-13 28h26Z", "#ffce33");
      break;
    case "wrenches":
      shape(ctx, "M-122-66C-122-150-66-186 0-186C66-186 122-150 122-66Z", "#ffce33");
      shape(ctx, "M-24-184H24V-66H-24Z", accent);
      shape(ctx, round(-150, -76, 300, 26, 13), "#ffce33");
      break;
    case "pencils":
      shape(ctx, "M-138-74C-176-140-90-196 16-186C120-178 172-128 134-76C60-98-60-98-138-74Z", accent);
      shape(ctx, "M10-186Q8-206 24-216", null);
      break;
    case "chef":
      shape(ctx, "M-92-118C-152-128-146-206-88-200C-70-246 14-250 30-212C96-240 152-160 92-118V-70H-92Z", BONE);
      shape(ctx, "M-96-96H96V-64H-96Z", accent);
      break;
    case "headphones":
      ctx.save();
      ctx.lineWidth = 38;
      shape(ctx, "M-138 0C-150-130-76-172 0-172C76-172 150-130 138 0", null);
      ctx.lineWidth = 21;
      ctx.strokeStyle = accent;
      shape(ctx, "M-138 0C-150-130-76-172 0-172C76-172 150-130 138 0", null);
      ctx.restore();
      for (const s of [-1, 1]) shape(ctx, round(s * 144 - 27, -46, 54, 100, 24), accent);
      break;
    case "medic":
      shape(ctx, "M-124-52C-118-134-70-176 0-176C70-176 118-134 124-52Q0-86-124-52Z", accent);
      shape(ctx, "M-14-156H14V-130H40V-102H14V-76H-14V-102H-40V-130H-14Z", BONE);
      break;
    case "horns":
      shape(ctx, "M-128-40C-124-126-72-168 0-168C72-168 124-126 128-40Z", accent);
      shape(ctx, "M-18-166H18V-40H-18Z", "#f2c230");
      shape(ctx, round(-140, -58, 280, 28, 12), "#f2c230");
      break;
    case "captain":
      shape(ctx, "M-130-66C-168-86-206-118-200-152C-164-136-126-140-88-162C-52-206 52-206 88-162C126-140 164-136 200-152C206-118 168-86 130-66Q0-92-130-66Z", accent);
      shape(ctx, "M-200-152C-164-136-126-140-88-162C-52-206 52-206 88-162C126-140 164-136 200-152C176-124 132-122 88-144C50-182-50-182-88-144C-132-122-176-124-200-152Z", "#f2c230");
      ctx.save();
      ctx.lineWidth = 6;
      shape(ctx, round(-12, -110, 24, 15, 5), "#f2c230");
      shape(ctx, disc(0, -126, 22, 19), "#f2c230");
      ctx.fillStyle = INK;
      ctx.fill(disc(-8, -126, 5));
      ctx.fill(disc(8, -126, 5));
      ctx.restore();
      break;
    case "compass":
      shape(ctx, disc(56, -84, 17), "#f2c230");
      shape(ctx, disc(56, 4, 74), "#f2c230");
      shape(ctx, disc(56, 4, 55), BONE);
      ctx.save();
      ctx.lineWidth = 6;
      ctx.translate(56, 4);
      ctx.rotate(0.6);
      shape(ctx, "M-17 0L0-48L17 0Z", accent);
      shape(ctx, "M-17 0L0 48L17 0Z", INK);
      shape(ctx, disc(0, 0, 8), "#f2c230");
      ctx.restore();
      break;
    case "sniper":
      shape(ctx, "M-128-44C-124-114-76-152 0-152C76-152 124-114 128-44Q0-74-128-44Z", accent);
      shape(ctx, "M-118-66C-160-96-196-84-210-52C-186-60-170-56-160-44C-184-36-192-16-186 10C-168-20-146-34-116-36Z", accent);
      shape(ctx, round(90, -10, 44, 24, 6), "#2b2140");
      shape(ctx, round(45, -62, 22, 22, 5), "#c9d4e0");
      shape(ctx, round(106, -9, 28, 26, 6), "#c9d4e0");
      shape(ctx, disc(56, 4, 52), "#2b2140");
      shape(ctx, disc(56, 4, 42), "#c9d4e0");
      shape(ctx, disc(56, 4, 34), "#d8f8ff");
      ctx.save();
      ctx.lineWidth = 7;
      shape(ctx, "M56-34V42M18 4H94", null);
      ctx.lineWidth = 5;
      shape(ctx, disc(56, 4, 10), accent);
      ctx.restore();
      break;
    case "spyglass":
      ctx.save();
      ctx.translate(46, 4);
      ctx.rotate(-0.22);
      shape(ctx, round(-30, -26, 30, 52, 8), "#d99b26");
      shape(ctx, round(-2, -20, 58, 40, 6), "#f2c230");
      shape(ctx, round(50, -26, 68, 52, 7), accent);
      shape(ctx, round(112, -31, 44, 62, 7), "#f2c230");
      shape(ctx, round(144, -37, 22, 74, 8), "#d99b26");
      shape(ctx, disc(164, 0, 12, 31), "#8fe3ff");
      ctx.restore();
      break;
    case "megaphone":
      ctx.save();
      ctx.translate(36, 104);
      ctx.rotate(-0.18);
      shape(ctx, "M26 16L18 54Q18 62 28 62H42Q50 62 52 52L56 22Z", "#2b2140");
      shape(ctx, round(-16, -20, 26, 40, 8), "#2b2140");
      shape(ctx, "M6-18L116-54V54L6 18Z", accent);
      shape(ctx, disc(118, 0, 19, 56), BONE);
      shape(ctx, disc(121, 0, 9, 34), "#2b2140");
      ctx.lineWidth = 22;
      shape(ctx, "M146-32L174-50M150 0L180 0M146 32L172 48", null);
      ctx.lineWidth = 9;
      ctx.strokeStyle = "#ffce33";
      shape(ctx, "M146-32L174-50M150 0L180 0M146 32L172 48", null);
      ctx.restore();
      break;
    case "crown":
      shape(ctx, "M-116-62L-146-162L-64-116L0-186L64-116L146-162L116-62Q0-86-116-62Z", accent);
      shape(ctx, "M-120-58L-126-90Q0-112 126-90L120-58Q0-80-120-58Z", "#f2c230");
      shape(ctx, disc(-148, -168, 15), "#f2c230");
      shape(ctx, disc(0, -192, 16), "#f2c230");
      shape(ctx, disc(148, -168, 15), "#f2c230");
      ctx.save();
      ctx.lineWidth = 6;
      shape(ctx, "M0-108L18-86L0-64L-18-86Z", "#8fe3ff");
      shape(ctx, disc(-68, -78, 13), accent);
      shape(ctx, disc(68, -78, 13), accent);
      shape(ctx, disc(0, -138, 10), "#f2c230");
      ctx.restore();
      break;
  }
  ctx.restore();
}

const flagCache = new Map<string, HTMLCanvasElement>();

function getCachedFlag(mark: Mark, accent: string): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = `${mark}:${accent}`;
  const existing = flagCache.get(key);
  if (existing) return existing;
  const offscreen = document.createElement("canvas");
  offscreen.width = 160;
  offscreen.height = 128;
  const ctx = offscreen.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#1a1328";
  ctx.fillRect(0, 0, 160, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 116, 160, 12);
  ctx.translate(80, 63);
  ctx.scale(0.29, 0.29);
  paintFlag(ctx, mark, accent);
  flagCache.set(key, offscreen);
  return offscreen;
}

export const CrewFlag = memo(function CrewFlag({
  friend,
  flag,
  className,
}: {
  friend: { accentHex: string; previewStyle?: PreviewStyleKind; flag?: Mark };
  flag?: Mark;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const mark = flag ?? flagOf(friend);
  const accent = friend.accentHex;
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const cached = getCachedFlag(mark, accent);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (cached) {
      ctx.drawImage(cached, 0, 0);
      return;
    }
    ctx.fillStyle = "#1a1328";
    ctx.fillRect(0, 0, 160, 128);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 116, 160, 12);
    ctx.translate(80, 63);
    ctx.scale(0.29, 0.29);
    paintFlag(ctx, mark, accent);
  }, [mark, accent]);
  return <canvas ref={ref} width={160} height={128} aria-hidden="true" className={className} />;
});
