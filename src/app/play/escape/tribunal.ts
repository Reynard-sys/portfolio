import type { Escape } from "./engine";

type Pen = CanvasRenderingContext2D;

// Tint the monochrome plate once per floor. Keep the brightest whites for
// attack silhouettes, even where a diving enemy crosses the window.
let plate: { art: HTMLImageElement; color: string; canvas: HTMLCanvasElement } | undefined;

function tintedPlate(art: HTMLImageElement, color: string) {
  if (plate?.art === art && plate.color === color) return plate.canvas;
  const canvas = document.createElement("canvas");
  canvas.width = art.naturalWidth;
  canvas.height = art.naturalHeight;
  const c = canvas.getContext("2d", { alpha: false });
  if (!c) return art;
  c.drawImage(art, 0, 0);
  c.globalCompositeOperation = "multiply";
  c.fillStyle = color;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.globalCompositeOperation = "source-over";
  const wash = c.createLinearGradient(0, 0, 0, canvas.height);
  wash.addColorStop(0, "#06091b99");
  wash.addColorStop(0.38, "#07112b52");
  wash.addColorStop(0.79, "#090d23a6");
  wash.addColorStop(1, "#05071a");
  c.fillStyle = wash;
  c.fillRect(0, 0, canvas.width, canvas.height);
  plate = { art, color, canvas };
  return canvas;
}

export function drawTribunal(
  c: Pen,
  g: Escape,
  art: HTMLImageElement,
  w: number,
  h: number,
  blend: number,
  t: number,
) {
  const color = g.activeBossConfig.id === "magellan" && g.phase === 3 ? "#ff4969" : g.activeBossConfig.accent;
  const bg = tintedPlate(art, color);
  const scale = Math.max(w / bg.width, h / bg.height);
  c.save();
  c.globalAlpha = blend;
  c.drawImage(bg, (w - bg.width * scale) / 2, (h - bg.height * scale) * 0.26, bg.width * scale, bg.height * scale);

  // Backlight through the lock responds to the phase change.
  const x = w / 2,
    y = h * 0.28;
  const halo = c.createRadialGradient(x, y, 0, x, y, h * 0.59);
  halo.addColorStop(0, color);
  halo.addColorStop(1, color + "00");
  c.globalAlpha = blend * (0.1 + g.phase * 0.046 + 0.025 * Math.sin(t * 1.9) + g.bossRoar * 0.32);
  c.fillStyle = halo;
  c.fillRect(0, 0, w, h);
  c.restore();
}

// A low, broken silhouette separates the distant cells from the playable deck.
export function drawRail(c: Pen, g: Escape, blend: number, t: number) {
  const a = g.activeArena;
  if (!a) return;
  const color = g.activeBossConfig.accent;
  const span = a.w / 8;
  c.save();
  c.translate(a.x, a.floorY);
  c.globalAlpha = blend * 0.8;
  c.strokeStyle = "#080b1d";
  c.lineWidth = 4;
  c.setLineDash([6, 1.5]);
  c.beginPath();
  for (let i = 0; i <= 8; i++) {
    const x = span * i;
    if (i) c.quadraticCurveTo(x - span / 2, -4, x, -40);
    else c.moveTo(x, -40);
    c.fillStyle = "#070b1d";
    c.fillRect(x - 5, -45, 10, 48);
    c.fillRect(x - 8, -44, 16, 5);
    c.fillRect(x - 9, -11, 18, 12);
  }
  c.stroke();
  c.setLineDash([]);
  for (const x of [span, a.w - span]) {
    c.save();
    c.translate(x, -86);
    c.fillStyle = "#090c20";
    c.fillRect(-6, 0, 12, 56);
    c.beginPath();
    c.moveTo(-19, 0);
    c.lineTo(19, 0);
    c.lineTo(8, 13);
    c.lineTo(-8, 13);
    c.fill();
    const glow = c.createRadialGradient(0, -12, 0, 0, -12, 76);
    glow.addColorStop(0, color + "98");
    glow.addColorStop(1, color + "00");
    c.fillStyle = glow;
    c.fillRect(-76, -88, 152, 152);
    for (let i = 0; i < 2; i++) {
      const sway = Math.sin(t * 8 + x + i) * 6;
      c.fillStyle = i ? "#fff7d4" : color;
      c.beginPath();
      c.moveTo(-10, 0);
      c.bezierCurveTo(-18, -16, sway, -22, sway - 3, -40 + sway);
      c.quadraticCurveTo(18, -15, 10, 0);
      c.fill();
      c.scale(0.53, 0.58);
    }
    c.restore();
  }
  c.restore();
}
