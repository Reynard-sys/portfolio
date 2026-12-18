// Haki Radio activations. Card clicks keep their separate action feedback.
export const HAKI_ACTIVATIONS = {
  pulse: { duration: 850, reveal: 0.42 },
  ink: { duration: 720, reveal: 0.48 },
} as const;

export type HakiActivation = keyof typeof HAKI_ACTIVATIONS;
export type HakiTargets = { origin: Point; cards: Point[] };

// Restrict the effect to visible card areas below the sticky masthead.
export function measureHakiTargets(w: number, h: number): HakiTargets {
  const headerBottom = 76;
  const center = (node: Element) => {
    const rect = node.getBoundingClientRect();
    const top = Math.max(headerBottom, rect.top);
    const bottom = Math.min(h, rect.bottom);
    const left = Math.max(0, rect.left);
    const right = Math.min(w, rect.right);
    if (bottom - top < 56 || right - left < 56) return null;
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  };
  const portrait = document.querySelector("[data-dominion-portrait]");
  const origin = (portrait && center(portrait)) || { x: w / 2, y: h / 2 };
  const cards: Point[] = [];
  document
    .querySelectorAll('.gear-reactive-frame:not([data-dominion="poster"])')
    .forEach((node) => {
      const point = center(node);
      if (point) cards.push(point);
    });
  return { origin, cards };
}

type Frame = { c: Brush; w: number; h: number; t: number } & HakiTargets;
type Brush = CanvasRenderingContext2D;
type Point = { x: number; y: number };
const ink = "#0f081d",
  red = "#ff1654",
  gold = "#ffba37",
  purple = "#9856ff";
const tau = 2 * Math.PI;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const phase = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const out = (t: number) => 1 - (1 - t) ** 3;

const noise = (n: number) => {
  const v = Math.sin(n * 78.233 + 6.425) * 43758.5453;
  return v - Math.floor(v);
};
function polygon(c: Brush, fill: string | CanvasGradient, ...coords: number[]) {
  c.beginPath();
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
function ring(
  c: Brush,
  x: number,
  y: number,
  r: number,
  color: string,
  width = 0,
) {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, tau);
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}
function glint(c: Brush, x: number, y: number, size: number, color: string) {
  c.save();
  c.translate(x, y);
  const r = size * 0.43;
  const light = c.createRadialGradient(0, 0, 0, 0, 0, r);
  light.addColorStop(0, "#fff");
  light.addColorStop(0.22, color);
  light.addColorStop(1, color + "00");
  c.fillStyle = light;
  c.fillRect(-r, -r, r * 2, r * 2);
  for (let i = 0; i < 4; i++) {
    polygon(
      c,
      "#fff",
      -size,
      0,
      -size * 0.08,
      -3,
      0,
      -size * 0.045,
      0,
      size * 0.045,
    );
    c.rotate(Math.PI / 2);
    if (!i) size *= 0.52;
  }
  c.restore();
}
function sparks(c: Brush, p: Point, t: number, radius: number, color = gold) {
  if (t <= 0 || t >= 1) return;
  c.save();
  c.globalAlpha *= 1 - t * t;
  c.translate(p.x, p.y + t * t * 48);
  for (let i = 0; i < 55; i++) {
    c.rotate(0.1 + noise(i) * 0.15);
    const x = (radius * noise(i + 13) + 45) * out(t);
    const y = 1 + noise(i + 27) * 6 * (1 - t);
    polygon(
      c,
      i % 3 ? color : "#fff",
      x - y * 8,
      0,
      x,
      -y,
      x + y * 2,
      0,
      x,
      y * 0.6,
    );
  }
  c.restore();
}
export function renderPulse({ c, w, h, origin: p, cards, t }: Frame) {
  const reach = Math.max(
    w,
    h,
    Math.hypot(Math.max(p.x, w - p.x), Math.max(p.y, h - p.y)),
  );
  c.globalAlpha = 1 - phase(t, 0.72, 1);
  c.save();
  c.globalAlpha *= 0.67 * phase(t, 0, 0.09);
  c.fillStyle = ink;
  c.fillRect(0, 0, w, h);
  c.restore();
  for (let j = 0; j < 3; j++) {
    const r = reach * phase(t, 0.09 * j, 0.8 + 0.09 * j);
    if (!r) continue;
    const grad = c.createRadialGradient(p.x, p.y, r * 0.67, p.x, p.y, r);
    grad.addColorStop(0, "#ff367000");
    grad.addColorStop(1, "#ff16543b");
    c.fillStyle = grad;
    c.beginPath();
    c.arc(p.x, p.y, r, 0, tau);
    c.fill();
    ring(c, p.x, p.y, r, j === 0 ? "#fff" : red, 3 - j);
    c.setLineDash([1, 7]);
    ring(c, p.x, p.y, r * 0.97, red, 7);
    c.setLineDash([]);
  }
  [p, ...cards].forEach((q) => {
    if (q !== p && Math.hypot(q.x - p.x, q.y - p.y) < 48) return;
    const d = (Math.hypot(q.x - p.x, q.y - p.y) / reach) * 0.8;
    const n = phase(t, d, d + 0.3);
    if (!n) return;
    ring(c, q.x, q.y, 9, red);
    ring(c, q.x, q.y, 12 + n * 34, "#ff4f84", 3);
    glint(c, q.x, q.y, 25 + Math.sin(n * Math.PI) * 100, red);
  });
}
export function renderInk({ c, w, h, t, cards }: Frame) {
  // Keep both diagonal edges outside the viewport during the reveal.
  const width = w + Math.max(260, h * 0.22);
  c.save();
  // Leave room for long ink strokes on narrow screens at both ends of the cut.
  const margin = Math.max(width * 0.2, 260 + h * 0.085);
  const edge = t * (width * 2 + margin * 2) - margin;
  c.transform(1, 0, -0.17, 1, h * 0.085, 0);
  const steel = c.createLinearGradient(edge - width, 0, edge, 0);
  [ink, "#23163a", "#6e4ca5", "#362351", "#0a0614", "#271440", ink].forEach(
    (color, i) => steel.addColorStop(i / 6, color),
  );
  c.fillStyle = steel;
  c.fillRect(edge - width, -1, width, h + 2);
  for (let j = 0; j < 2; j++) {
    const x = edge - width * j;
    const sign = j ? -1 : 1;
    for (let i = 0; i < 68; i++) {
      const y = (h * i) / 66,
        len = sign * (noise(i) ** 3 * 190 + 24),
        thick = h / 65;
      polygon(
        c,
        i % 4 ? ink : purple,
        x - sign * 12,
        y - thick,
        x + len,
        y - 4,
        x + len * 0.6,
        y + 3,
        x - sign * 12,
        y + thick,
      );
      polygon(c, j ? gold : "#c290ff", x, y, x + len * 1.2, y - 9, x, y + 3);
    }
    glint(c, x, h * (0.2 + 0.6 * t), 130, j ? gold : purple);
  }
  for (let i = 0; i < 45; i++) {
    const x = edge - noise(i) * width,
      y = noise(i + 8) * h;
    polygon(c, "#ffffff55", x, y, x - 100, y + 1, x - 145, y - 2);
  }
  c.restore();
  cards.forEach((q) => sparks(c, q, phase(t, 0.68, 1), 130));
}
