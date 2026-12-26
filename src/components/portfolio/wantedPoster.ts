import { getDetailTier } from "@/lib/perfProfile";
import type { ArcadeGame } from "./arcadeGames";

const BASE_W = 1024;
const BASE_H = 1320;
export const POSTER_ASPECT = BASE_H / BASE_W;

const INK = "#2a170b";
const ART = { x: 72, y: 246, w: BASE_W - 144, h: 640 };

let cachedFont: string | null = null;
function displayFont() {
  if (cachedFont) return cachedFont;
  const face = getComputedStyle(document.body)
    .getPropertyValue("--font-bricolage")
    .trim();
  cachedFont = `${face || "Georgia"}, Georgia, serif`;
  return cachedFont;
}

/** Largest size that keeps a line inside `width`. */
function fit(
  ctx: CanvasRenderingContext2D,
  fontFamily: string,
  text: string,
  size: number,
  width: number,
  spacing = 0
) {
  let px = size;
  do {
    ctx.font = `800 ${px}px ${fontFamily}`;
    ctx.letterSpacing = `${spacing * px}px`;
    px -= 4;
  } while (ctx.measureText(text).width > width && px > 24);
}

function drawPortraits(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cells: readonly [number, number, number]
) {
  const cell = img.width / 4;
  const lean = 36;
  const third = ART.w / 3;
  // Centre panel last so its white frame overlaps both neighbours
  [0, 2, 1].forEach((slot) => {
    const left = ART.x + third * slot - (slot === 1 ? 26 : 60);
    const right = ART.x + third * (slot + 1) + (slot === 1 ? 26 : 60);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left + lean, ART.y);
    ctx.lineTo(right + lean, ART.y);
    ctx.lineTo(right - lean, ART.y + ART.h);
    ctx.lineTo(left - lean, ART.y + ART.h);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    const size = Math.max(right - left + lean * 2, ART.h);
    const id = cells[slot];
    ctx.drawImage(
      img,
      (id % 4) * cell,
      Math.floor(id / 4) * cell,
      cell,
      cell,
      (left + right - size) / 2,
      ART.y,
      size,
      size
    );
    ctx.restore();
    if (slot === 1) {
      ctx.lineWidth = 14;
      ctx.strokeStyle = "#fffaf0";
      ctx.stroke();
    }
    ctx.restore();
  });
}

// Reuse decoded arcade images across mounts so `/` <-> `/play` never re-decodes them.
const imageCache = new Map<string, HTMLImageElement>();

// Stagger poster repaints to at most 1 poster per animation frame so 3 posters
// never stack 3x drawImage + 3x texSubImage2D into a single blocking frame.
const posterQueue: Array<() => void> = [];
let posterQueueRaf = 0;
function enqueuePosterPaint(fn: () => void) {
  if (posterQueue.includes(fn)) return;
  posterQueue.push(fn);
  if (posterQueueRaf) return;
  const step = () => {
    posterQueueRaf = 0;
    const next = posterQueue.shift();
    if (next) next();
    if (posterQueue.length) posterQueueRaf = requestAnimationFrame(step);
  };
  posterQueueRaf = requestAnimationFrame(step);
}

/** Draws a game's wanted poster: art, name and best record, nothing else. */
export function createWantedPoster(
  game: ArcadeGame,
  initialScore: number,
  onChange: () => void
) {
  const tier = getDetailTier();
  // Keep crisp detail while slashing texSubImage2D upload bytes 2x-4x on medium/low devices
  const scale = tier === "low" ? 0.5 : tier === "medium" ? 0.625 : 0.75;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(BASE_W * scale);
  canvas.height = Math.round(BASE_H * scale);
  const ctx = canvas.getContext("2d")!;
  let art: HTMLImageElement | null = imageCache.get(game.art) ?? null;
  let score = initialScore;

  const drawNow = () => {
    const fontFamily = displayFont();
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    const paper = ctx.createLinearGradient(0, 0, BASE_W * 0.6, BASE_H);
    paper.addColorStop(0, "#f8ecd2");
    paper.addColorStop(0.55, "#f1dfb9");
    paper.addColorStop(1, "#e2c794");
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, BASE_W, BASE_H);
    ctx.fillStyle = "rgba(120, 74, 24, 0.06)";
    for (let i = 0; i < 64; i++) {
      ctx.fillRect((i * 113) % BASE_W, (i * 211) % BASE_H, 30 + (i % 5) * 18, 2);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.strokeRect(30, 30, BASE_W - 60, BASE_H - 60);

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = INK;
    fit(ctx, fontFamily, "WANTED", 200, ART.w - 30, 0.1);
    ctx.fillText("WANTED", BASE_W / 2 + 10, 204);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ART.x, ART.y, ART.w, ART.h);
    ctx.clip();
    ctx.fillStyle = game.accent;
    ctx.fillRect(ART.x, ART.y, ART.w, ART.h);
    if (art && game.portraits) {
      drawPortraits(ctx, art, game.portraits);
    } else if (art) {
      const imgScale = Math.max(ART.w / art.width, ART.h / art.height);
      const sw = ART.w / imgScale;
      const sh = ART.h / imgScale;
      const [fx, fy] = game.focus ?? [0.5, 0.5];
      ctx.drawImage(
        art,
        (art.width - sw) * fx,
        (art.height - sh) * fy,
        sw,
        sh,
        ART.x,
        ART.y,
        ART.w,
        ART.h
      );
    }
    ctx.restore();
    ctx.lineWidth = 9;
    ctx.strokeRect(ART.x, ART.y, ART.w, ART.h);

    fit(ctx, fontFamily, "DEAD OR ALIVE", 58, ART.w, 0.16);
    ctx.fillText("DEAD OR ALIVE", BASE_W / 2 + 4, 968);
    const name = game.title.toUpperCase();
    fit(ctx, fontFamily, name, 124, ART.w, -0.02);
    ctx.fillText(name, BASE_W / 2, 1092);

    ctx.setLineDash([16, 12]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ART.x, 1140);
    ctx.lineTo(ART.x + ART.w, 1140);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#7a2413";
    const line = score > 0 ? game.record(score) : game.genre;
    fit(ctx, fontFamily, line, 64, ART.w - 40, 0.01);
    ctx.fillText(line, BASE_W / 2, 1222);
    ctx.letterSpacing = "0px";
    ctx.restore();
    onChange();
  };

  // Coalesce & stagger repaints (1 poster per rAF) so 3 posters never stall one frame
  const scheduleDraw = () => enqueuePosterPaint(drawNow);

  drawNow();

  if (!art) {
    const img = new window.Image();
    img.decoding = "async";
    img.onload = () => {
      imageCache.set(game.art, img);
      art = img;
      scheduleDraw();
    };
    img.src = game.art;
  }

  // Only re-paint after font load if the display web font wasn't already ready
  const fontSpec = `800 40px ${displayFont()}`;
  if (typeof document !== "undefined" && document.fonts && !document.fonts.check(fontSpec)) {
    void document.fonts.load(fontSpec).then(scheduleDraw, () => {});
  }

  return {
    canvas,
    setScore: (next: number) => {
      if (next === score) return;
      score = next;
      scheduleDraw();
    },
  };
}
