import type { BossId, Escape } from "./engine";
import { ramp } from "./prisonArt";

type Pen = CanvasRenderingContext2D;

// Phase accents are also used by the boss silhouette and sky cracks.
const colors: Record<BossId, [string, string]> = {
  blugori: ["#60f6ff", "#ff4d6d"],
  garmr: ["#aef6ff", "#8adfff"],
  rhino: ["#ffbe44", "#ff4a24"],
  manticore: ["#ffe283", "#ff9934"],
  minotaurus: ["#9bf060", "#ff3856"],
  hannyabal: ["#ff653c", "#ff481d"],
  magellan: ["#ce6fff", "#ff315f"],
};

export function phaseColor(g: Escape) {
  const { id, accent } = g.activeBossConfig;
  return colors[id][g.bossLastPhase - 2] ?? accent;
}

// Tint the color plate once per phase. Keep the brightest whites for
// attack silhouettes, even where a diving enemy crosses the window.
let plate: { art: HTMLImageElement; color: string; canvas: HTMLCanvasElement; halo: HTMLCanvasElement } | undefined;

const mistStops = [
  [0, "#05091b"],
  [1, "#05091b00"],
] as const;

function tintedPlate(art: HTMLImageElement, color: string) {
  if (plate?.art === art && plate.color === color) return plate;
  const canvas = document.createElement("canvas");
  canvas.width = art.naturalWidth;
  canvas.height = art.naturalHeight;
  const c = canvas.getContext("2d", { alpha: false });
  if (!c) return;
  c.drawImage(art, 0, 0);
  c.globalCompositeOperation = "multiply";
  c.globalAlpha = .10;
  c.fillStyle = color;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
  const wash = c.createLinearGradient(0, 0, 0, canvas.height);
  wash.addColorStop(0, "#06091b66");
  wash.addColorStop(0.38, "#07112b1f");
  wash.addColorStop(0.79, "#090d2366");
  wash.addColorStop(1, "#05071a");
  c.fillStyle = wash;
  c.fillRect(0, 0, canvas.width, canvas.height);
  const halo = document.createElement("canvas");
  halo.width = halo.height = 192;
  const light = halo.getContext("2d");
  if (!light) return;
  const glow = light.createRadialGradient(96, 96, 0, 96, 96, 96);
  glow.addColorStop(0, color);
  glow.addColorStop(1, color + "00");
  light.fillStyle = glow;
  light.fillRect(0, 0, 192, 192);
  plate = { art, color, canvas, halo };
  return plate;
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
  const tinted = tintedPlate(art, phaseColor(g));
  const bg = tinted?.canvas ?? art;
  const scale = Math.max(w / bg.width, h * .68 / bg.height);
  c.save();
  c.globalAlpha = blend;
  const dy = h - bg.height * scale;
  if (dy > 0) {
    c.fillStyle = "#05091b";
    c.fillRect(0, 0, w, h);
  }
  c.drawImage(bg, (w - bg.width * scale) / 2, dy * (dy > 0 ? .12 : .18), bg.width * scale, bg.height * scale);

  if (dy > 0) {
    const mist = ramp("y", mistStops);
    if (mist) c.drawImage(mist, 0, dy * 0.12 - 1, w, h * 0.23 + 1);
  }

  // Backlight through the lock responds to the phase change.
  const x = w / 2,
    y = h * 0.28;
  const intensity = g.bossLastPhase === 3 ? .34 : g.bossLastPhase === 2 ? .22 : .146;
  c.globalAlpha = blend * (intensity + .025 * Math.sin(t * 1.9) + g.bossRoar * .32);
  const r = Math.min(h, w) * .59;
  if (tinted) c.drawImage(tinted.halo, x - r, y - r, r * 2, r * 2);
  c.restore();
}

// A low, broken silhouette separates the distant cells from the playable deck.
export function drawRail(c: Pen, g: Escape, blend: number, t: number) {
  const a = g.activeArena;
  if (!a) return;
  const color = phaseColor(g);
  const span = a.w / 8;
  c.save();
  c.translate(a.x, a.floorY);
  c.globalAlpha = blend * 0.8;
  c.strokeStyle = "#080b1d";
  c.lineWidth = 4;
  c.setLineDash([6, 1.5]);
  c.beginPath();
  c.fillStyle = "#070b1d";
  for (let i = 0; i <= 8; i++) {
    const x = span * i;
    if (i) c.quadraticCurveTo(x - span / 2, -4, x, -40);
    else c.moveTo(x, -40);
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
    if (plate?.color === color) {
      c.save();
      c.globalAlpha *= .6;
      c.drawImage(plate.halo, -76, -88, 152, 152);
      c.restore();
    }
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
