import { landDistance } from "../sim/land";
import { ARENA, CURRENTS, GATES, ISLES, SEA_NAMES, WHIRLS, WORLD } from "../sim/map";
import type { Sea } from "../sim/sea";
import type { Isle, Vec } from "../sim/types";

const INK = "#4a2c18";
const RED = "#c42f2a";
let paper: HTMLCanvasElement | null = null;

/** The whole world on parchment, one pixel per unit, drawn once. */
function base() {
  if (paper) return paper;
  const c = document.createElement("canvas");
  c.width = WORLD.width;
  c.height = WORLD.height;
  const g = c.getContext("2d")!;
  const img = g.createImageData(c.width, c.height);
  const p = img.data;
  const tint = [[233, 214, 164], [226, 205, 158], [214, 190, 160]];
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const d = landDistance(x, y);
      const sea = tint[x < 418 ? 0 : x < 838 ? 1 : 2];
      let [r, gg, b] = sea;
      if (d < -1.6) [r, gg, b] = [178, 138, 84];
      else if (d < 0.9) [r, gg, b] = [74, 44, 24];
      else if (d < 9 && d % 4 < 1.1) { r -= 34; gg -= 36; b -= 34; }
      const i = (y * c.width + x) * 4;
      p[i] = r; p[i + 1] = gg; p[i + 2] = b; p[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  g.strokeStyle = "#8a5c3a66";
  g.lineWidth = 2;
  g.lineCap = "round";
  for (const w of WHIRLS) {
    g.beginPath();
    for (let a = 0; a < 16; a += 0.2) g.lineTo(w.x + Math.cos(a) * a * (w.r / 18), w.y + Math.sin(a) * a * (w.r / 18));
    g.stroke();
  }
  for (const k of CURRENTS) {
    const a = Math.atan2(k.b.y - k.a.y, k.b.x - k.a.x);
    for (let t = 0.15; t < 1; t += 0.23) {
      const x = k.a.x + (k.b.x - k.a.x) * t;
      const y = k.a.y + (k.b.y - k.a.y) * t;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.beginPath();
      g.moveTo(-7, -6); g.lineTo(2, 0); g.lineTo(-7, 6);
      g.stroke();
      g.restore();
    }
  }
  paper = c;
  return c;
}

function gates(g: CanvasRenderingContext2D, sea: Sea, width: number) {
  for (const gate of GATES) {
    g.setLineDash(sea.gates[gate.id] ? [2, 8] : []);
    g.strokeStyle = sea.gates[gate.id] ? "#4a2c1888" : RED;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(gate.a.x, gate.a.y);
    g.lineTo(gate.b.x, gate.b.y);
    g.stroke();
  }
  g.setLineDash([]);
}
function arrow(g: CanvasRenderingContext2D, at: Vec, a: number, r: number) {
  g.save();
  g.translate(at.x, at.y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(r * 1.3, 0); g.lineTo(-r, r * 0.9); g.lineTo(-r * 0.5, 0); g.lineTo(-r, -r * 0.9);
  g.closePath();
  g.lineJoin = "round";
  g.lineWidth = r * 0.5;
  g.strokeStyle = "#101c37";
  g.stroke();
  g.fillStyle = "#ffd54b";
  g.fill();
  g.restore();
}
function cross(g: CanvasRenderingContext2D, at: Vec, r: number) {
  g.strokeStyle = RED;
  g.lineWidth = r * 0.5;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(at.x - r, at.y - r); g.lineTo(at.x + r, at.y + r);
  g.moveTo(at.x + r, at.y - r); g.lineTo(at.x - r, at.y + r);
  g.stroke();
}

/** The round log pose in the corner: the water around the ship. */
export function drawPose(canvas: HTMLCanvasElement, sea: Sea) {
  const size = canvas.clientWidth;
  if (!size) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(size * ratio)) canvas.width = canvas.height = Math.round(size * ratio);
  const g = canvas.getContext("2d")!;
  const span = 190;
  const k = (size * ratio) / span;
  const h = sea.hero;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#b28a54";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(k, 0, 0, k, (span / 2 - h.x) * k, (span / 2 - h.y) * k);
  g.drawImage(base(), 0, 0);
  gates(g, sea, 4);
  g.fillStyle = RED;
  for (const f of sea.foes) {
    if (f.dead || !f.mind.awake) continue;
    g.beginPath();
    g.arc(f.x, f.y, f.boss ? 7 : 4, 0, 7);
    g.fill();
  }
  g.fillStyle = "#1f7a55";
  for (const i of ISLES) if (i.kind === "port") { g.beginPath(); g.arc(i.x, i.y, 6, 0, 7); g.fill(); }
  const goal = sea.goal.at;
  const d = Math.hypot(goal.x - h.x, goal.y - h.y);
  const reach = span / 2 - 14;
  const at = d > reach ? { x: h.x + ((goal.x - h.x) / d) * reach, y: h.y + ((goal.y - h.y) / d) * reach } : goal;
  cross(g, at, 6);
  arrow(g, h, h.a, 7);
}

export type ChartHit = { isle: Isle; x: number; y: number };
/** The full chart. Isles nobody has seen yet keep their secret. */
export function drawChart(canvas: HTMLCanvasElement, sea: Sea, chosen: Isle["id"] | null) {
  const wide = canvas.clientWidth;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(wide * ratio);
  canvas.height = Math.round((wide * WORLD.height * ratio) / WORLD.width);
  const g = canvas.getContext("2d")!;
  const k = canvas.width / WORLD.width;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.imageSmoothingQuality = "high";
  g.drawImage(base(), 0, 0);
  // Lettering keeps one size on every screen
  const px = 1 / (k / ratio);
  g.textAlign = "center";
  g.fillStyle = "#4a2c1870";
  g.font = `italic 700 ${Math.max(30, 13 * px)}px Georgia, serif`;
  ([[210, 610], [628, 610], [1040, 610]] as const).forEach(([x, y], i) => g.fillText(SEA_NAMES[i], x, y));
  gates(g, sea, 6);
  const goal = sea.goal.at;
  g.setLineDash([10, 9]);
  g.strokeStyle = RED;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(sea.hero.x, sea.hero.y);
  g.lineTo(goal.x, goal.y);
  g.stroke();
  g.setLineDash([]);
  for (const i of ISLES) {
    const known = sea.visited.has(i.id) || sea.captured.has(i.id);
    // Above the isle in the south, clear of the name of the sea, and away from the ship when it is moored below
    const under = i.y < 470 && !(px < 1.6 && sea.hero.y > i.y && Math.hypot(sea.hero.x - i.x, sea.hero.y - i.y) < i.scale * 9 + 34);
    const y = under ? i.y + i.scale * 9 + Math.max(16, 11 * px) : i.y - i.scale * 9 - Math.max(9, 5 * px);
    if (i.id === chosen) {
      g.strokeStyle = RED;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(i.x, i.y, i.scale * 9 + 9, 0, 7);
      g.stroke();
    }
    g.font = `800 ${Math.max(17, 10.5 * px)}px Georgia, serif`;
    g.lineWidth = 5;
    g.strokeStyle = "#ead7a4";
    g.lineJoin = "round";
    const label = known ? i.name : "?";
    const half = g.measureText(label).width / 2 + 16;
    const x = Math.min(WORLD.width - half, Math.max(half, i.x));
    g.strokeText(label, x, y);
    g.fillStyle = known ? INK : "#4a2c1899";
    g.fillText(label, x, y);
  }
  if (sea.captured.has("marineford")) cross(g, ARENA, 12);
  else cross(g, goal, 11);
  arrow(g, sea.hero, sea.hero.a, Math.max(12, 8 * px));
}
export function isleAt(canvas: HTMLCanvasElement, px: number, py: number): Isle["id"] | null {
  const k = WORLD.width / canvas.clientWidth;
  const x = px * k;
  const y = py * k;
  let best: Isle["id"] | null = null;
  let near = 60;
  for (const i of ISLES) {
    const d = Math.hypot(i.x - x, i.y - y);
    if (d < near) { near = d; best = i.id; }
  }
  return best;
}
