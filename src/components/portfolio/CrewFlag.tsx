"use client";

import { memo, useEffect, useRef } from "react";
import type { NakamaFriend, PreviewStyleKind } from "./nakama-mockups/nakamaMockData";

/* ============================================================================
   CREW FLAG
   Every friend's own Jolly Roger: one skull, dressed for their craft, so the
   crew reads as a family of flags.
   ============================================================================ */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const INK = "#14101f";
const BONE = "#fffdf6";

type Mark = "goggles" | "blades" | "scholar" | "wrenches" | "pencils" | "chef" | "headphones" | "medic" | "horns";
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
const CROSSED: Record<"bone" | "blade" | "wrench" | "pencil" | "ladle" | "quill", (ctx: Ctx) => void> = {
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
};

/** The friend's flag, centred on 0,0 and about 430 x 400 units. */
function paintFlag(ctx: Ctx, friend: NakamaFriend) {
  const mark = MARKS[friend.previewStyle] ?? "goggles";
  const accent = friend.accentHex;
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
  }
  ctx.restore();
}

const flagCache = new Map<string, HTMLCanvasElement>();

function getCachedFlag(friend: NakamaFriend): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = `${friend.previewStyle}:${friend.accentHex}`;
  const existing = flagCache.get(key);
  if (existing) return existing;
  const offscreen = document.createElement("canvas");
  offscreen.width = 160;
  offscreen.height = 128;
  const ctx = offscreen.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#1a1328";
  ctx.fillRect(0, 0, 160, 128);
  ctx.fillStyle = friend.accentHex;
  ctx.fillRect(0, 116, 160, 12);
  ctx.translate(80, 63);
  ctx.scale(0.29, 0.29);
  paintFlag(ctx, friend);
  flagCache.set(key, offscreen);
  return offscreen;
}

export const CrewFlag = memo(function CrewFlag({
  friend,
  className,
}: {
  friend: NakamaFriend;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const cached = getCachedFlag(friend);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (cached) {
      ctx.drawImage(cached, 0, 0);
      return;
    }
    ctx.fillStyle = "#1a1328";
    ctx.fillRect(0, 0, 160, 128);
    ctx.fillStyle = friend.accentHex;
    ctx.fillRect(0, 116, 160, 12);
    ctx.translate(80, 63);
    ctx.scale(0.29, 0.29);
    paintFlag(ctx, friend);
  }, [friend]);
  return <canvas ref={ref} width={160} height={128} aria-hidden="true" className={className} />;
});
