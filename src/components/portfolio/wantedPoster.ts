import type { ArcadeGame } from "./arcadeGames";

const W = 1024;
const H = 1320;
export const POSTER_ASPECT = H / W;

const INK = "#2a170b";
const ART = { x: 72, y: 246, w: W - 144, h: 640 };

function displayFont() {
  const face = getComputedStyle(document.body)
    .getPropertyValue("--font-bricolage")
    .trim();
  return `${face || "Georgia"}, Georgia, serif`;
}

/** Largest size that keeps a line inside `width`. */
function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  size: number,
  width: number,
  spacing = 0
) {
  let px = size;
  do {
    ctx.font = `800 ${px}px ${displayFont()}`;
    ctx.letterSpacing = `${spacing * px}px`;
    px -= 2;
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

/** Draws a game's wanted poster: art, name and best record, nothing else. */
export function createWantedPoster(
  game: ArcadeGame,
  initialScore: number,
  onChange: () => void
) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  let art: HTMLImageElement | null = null;
  let score = initialScore;

  const draw = () => {
    const paper = ctx.createLinearGradient(0, 0, W * 0.6, H);
    paper.addColorStop(0, "#f8ecd2");
    paper.addColorStop(0.55, "#f1dfb9");
    paper.addColorStop(1, "#e2c794");
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(120, 74, 24, 0.06)";
    for (let i = 0; i < 90; i++) {
      ctx.fillRect((i * 113) % W, (i * 211) % H, 30 + (i % 5) * 18, 2);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.strokeRect(30, 30, W - 60, H - 60);

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = INK;
    fit(ctx, "WANTED", 200, ART.w - 30, 0.1);
    ctx.fillText("WANTED", W / 2 + 10, 204);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ART.x, ART.y, ART.w, ART.h);
    ctx.clip();
    ctx.fillStyle = game.accent;
    ctx.fillRect(ART.x, ART.y, ART.w, ART.h);
    if (art && game.portraits) {
      drawPortraits(ctx, art, game.portraits);
    } else if (art) {
      const scale = Math.max(ART.w / art.width, ART.h / art.height);
      const sw = ART.w / scale;
      const sh = ART.h / scale;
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

    fit(ctx, "DEAD OR ALIVE", 58, ART.w, 0.16);
    ctx.fillText("DEAD OR ALIVE", W / 2 + 4, 968);
    const name = game.title.toUpperCase();
    fit(ctx, name, 124, ART.w, -0.02);
    ctx.fillText(name, W / 2, 1092);

    ctx.setLineDash([16, 12]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ART.x, 1140);
    ctx.lineTo(ART.x + ART.w, 1140);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#7a2413";
    const line = score > 0 ? game.record(score) : game.genre;
    fit(ctx, line, 64, ART.w - 40, 0.01);
    ctx.fillText(line, W / 2, 1222);
    ctx.letterSpacing = "0px";
    onChange();
  };

  draw();
  const img = new window.Image();
  img.onload = () => {
    art = img;
    draw();
  };
  img.src = game.art;
  // The first pass may run before the web font has arrived
  void document.fonts.load(`800 40px ${displayFont()}`).then(draw, () => {});

  return {
    canvas,
    setScore: (next: number) => {
      if (next === score) return;
      score = next;
      draw();
    },
  };
}
