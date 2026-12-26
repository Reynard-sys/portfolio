import { clamp, ease, mix, sat } from "./bout";

export type Pen = CanvasRenderingContext2D;
export type Rect = { x: number; y: number; w: number; h: number };
export type Inset = { top: number; right: number; bottom: number; left: number };
export const ink = "#12162f";
export const paper = "#fff9dc";
export const gold = "#ffdc4b";
export const red = "#fa4035";
export const blue = "#1f8ef1";

/** Camera, shake, slow motion and flashes. Holds no game state. */
export class Stage {
  pen: Pen;
  /** Canvas size in CSS pixels. */
  w = 1;
  h = 1;
  dpr = 1;
  /** World units to CSS pixels. */
  scale = 1;
  x = 0;
  y = 0;
  /** Part of the screen the HUD and touch controls leave free. */
  /** What the two buttons are called on the device in hand: J and K, A and B, or Red and Blue. */
  names = { a: "J", b: "K" };
  /** Write {A} and {B} in any text and the player reads the right button. */
  keyed(text: string) {
    return text.replace(/\{A\}/g, this.names.a).replace(/\{B\}/g, this.names.b);
  }
  inset: Inset = { top: 0, right: 0, bottom: 0, left: 0 };
  /** Seconds of presentation time. Never stops for hit-stop. */
  now = 0;
  private trauma = 0;
  private punch = 0;
  private flashFor = 0;
  private flashedAt = -9;
  private flashColor = paper;
  private settled = false;
  /** Visible world bounds, bleed included. Backgrounds should fill these. */
  left = 0;
  right = 0;
  top = 0;
  bottom = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    public calm: boolean,
  ) {
    this.pen = canvas.getContext("2d", { alpha: false })!;
  }
  /** Sharpest picture this machine has kept up with. Shared, so the next duel starts there. */
  private static most = 2;
  resize(w: number, h: number, dpr: number) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.dpr = Math.min(dpr, Stage.most);
    dpr = this.dpr;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.settled = false;
  }
  soften() {
    if (this.dpr <= 1.25) return;
    Stage.most = this.dpr = Math.max(1.25, this.dpr - 0.375);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }
  shake(amount: number) {
    if (!this.calm) this.trauma = Math.min(1, this.trauma + amount);
  }
  /** Quick push-in that eases back out. */
  kick(amount: number) {
    if (!this.calm) this.punch = Math.max(this.punch, amount);
  }
  flash(color = paper, seconds = 0.05) {
    // Never more than about two full-screen flashes a second.
    if (this.calm || this.now - this.flashedAt < 0.45) return;
    this.flashedAt = this.now;
    this.flashFor = seconds;
    this.flashColor = color;
  }
  /** Frame a world rectangle inside the free part of the screen. */
  follow(focus: Rect, dt: number, rate = 7) {
    this.now += dt;
    const freeW = Math.max(60, this.w - this.inset.left - this.inset.right),
      freeH = Math.max(60, this.h - this.inset.top - this.inset.bottom);
    const scale = Math.min(freeW / focus.w, freeH / focus.h);
    // Aim so the focus sits in the free area, not the middle of the whole canvas.
    const x = focus.x + focus.w / 2 - (this.inset.left - this.inset.right) / 2 / scale,
      y = focus.y + focus.h / 2 - (this.inset.top - this.inset.bottom) / 2 / scale;
    if (!this.settled) {
      this.scale = scale;
      this.x = x;
      this.y = y;
      this.settled = true;
    } else {
      this.scale = ease(this.scale, scale, rate, dt);
      this.x = ease(this.x, x, rate, dt);
      this.y = ease(this.y, y, rate, dt);
    }
    this.trauma = Math.max(0, this.trauma - 1.9 * dt);
    this.punch = ease(this.punch, 0, 8, dt);
    this.flashFor -= dt;
  }
  /** World transform on. Everything until `close` is in world units. */
  open() {
    page.top = (this.inset.top + 34) * (this.pen.canvas.height / Math.max(1, this.h));
    page.wide = this.pen.canvas.width;
    const { pen: c } = this;
    const s = this.trauma * this.trauma,
      t = this.now * 34;
    const zoom = this.scale * (1 + this.punch);
    const dx = s * 13 * Math.sin(t * 1.13 + 1) * Math.cos(t * 0.37),
      dy = s * 10 * Math.sin(t * 0.97 + 4),
      roll = s * 0.022 * Math.sin(t * 0.71);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.translate(this.w / 2 + dx, this.h / 2 + dy);
    c.rotate(roll);
    c.scale(zoom, zoom);
    c.translate(-this.x, -this.y);
    const bleed = 30 / zoom;
    this.left = this.x - this.w / 2 / zoom - bleed;
    this.right = this.x + this.w / 2 / zoom + bleed;
    this.top = this.y - this.h / 2 / zoom - bleed;
    this.bottom = this.y + this.h / 2 / zoom + bleed;
    c.lineJoin = c.lineCap = "round";
  }
  close() {
    const { pen: c } = this;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.flashFor > 0) {
      c.globalAlpha = 0.5;
      c.fillStyle = this.flashColor;
      c.fillRect(0, 0, this.w, this.h);
      c.globalAlpha = 1;
    }
  }
  /** Screen point to world, for pointer aiming. */
  world(px: number, py: number) {
    return { x: this.x + (px - this.w / 2) / this.scale, y: this.y + (py - this.h / 2) / this.scale };
  }
}

/** Flat fill and a clean ink line: the only way anything solid gets drawn. */
export function shape(c: Pen, fill: string | null, line: number, path: () => void, edge = ink) {
  c.beginPath();
  path();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = edge;
    c.stroke();
  }
}
export function poly(c: Pen, points: readonly (readonly [number, number])[], close = true) {
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
}
/** Soft-cornered blob through points, for clouds, foam and smoke. */
export function puffPath(c: Pen, x: number, y: number, r: number, lumps: number, turn = 0) {
  for (let i = 0; i <= lumps; i++) {
    const a = turn + (i / lumps) * Math.PI * 2,
      before = turn + ((i - 0.5) / lumps) * Math.PI * 2;
    const px = x + Math.cos(a) * r,
      py = y + Math.sin(a) * r;
    if (!i) c.moveTo(px, py);
    else c.quadraticCurveTo(x + Math.cos(before) * r * 1.42, y + Math.sin(before) * r * 1.42, px, py);
  }
  c.closePath();
}

let heavy = "Impact, sans-serif";
let plain = "sans-serif";
/** Canvas cannot read CSS variables, so the page hands over the real font names once. */
export function useFonts(root: Element) {
  const css = getComputedStyle(root);
  heavy = css.getPropertyValue("--font-dela").trim() || heavy;
  plain = css.getPropertyValue("--font-bricolage").trim() || plain;
}
export function lettering(
  c: Pen,
  text: string,
  x: number,
  y: number,
  size: number,
  fill = paper,
  { edge = ink, rim = 0.2, align = "center" as CanvasTextAlign, bold = true, tilt = 0 } = {},
) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.font = bold ? `400 ${size}px ${heavy}` : `800 ${size}px ${plain}`;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.lineWidth = size * rim;
  c.strokeStyle = edge;
  if (rim) c.strokeText(text, 0, 0);
  c.fillStyle = fill;
  c.fillText(text, 0, 0);
  c.restore();
}

/** Device pixels words must stay inside, so a shout never lands on the clock or off the glass. */
const page = { top: 0, wide: 0 };

type Bit = {
  kind: "star" | "puff" | "shard" | "ring" | "streak" | "drop" | "confetti" | "word" | "slash" | "ghost";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  turn: number;
  spin: number;
  fall: number;
  fill: string;
  shade: string;
  text?: string;
  points?: number;
  draw?: (c: Pen, k: number) => void;
};

/**
 * Drawn effects. House rules: two flat tones and an ink line, no glow, no blur, and
 * things leave by shrinking or thinning, never by fading.
 */
export class Effects {
  bits: Bit[] = [];
  constructor(public calm: boolean) {}
  private add(bit: Partial<Bit> & Pick<Bit, "kind" | "x" | "y">) {
    if (this.bits.length > 260) this.bits.shift();
    this.bits.push({
      vx: 0, vy: 0, size: 10, age: 0, life: 0.4, turn: 0, spin: 0, fall: 0,
      fill: paper, shade: gold, ...bit,
    });
  }
  /** Impact star. The one to use on the frame something connects. */
  star(x: number, y: number, size: number, fill = paper, shade = gold) {
    this.add({ kind: "star", x, y, size, life: 0.2 + size / 900, turn: Math.random() * 6, points: size > 60 ? 11 : 8, fill, shade });
  }
  ring(x: number, y: number, size: number, fill = paper) {
    this.add({ kind: "ring", x, y, size, life: 0.34, fill });
  }
  slash(x: number, y: number, size: number, turn: number, fill = paper, shade = "#9fdcff") {
    this.add({ kind: "slash", x, y, size, turn, life: 0.16, fill, shade });
  }
  puff(x: number, y: number, count: number, size: number, speed = 90, fill = paper, shade = "#e3cf9e") {
    for (let i = 0; i < (this.calm ? Math.ceil(count / 3) : count); i++) {
      const a = Math.random() * Math.PI * 2;
      this.add({
        kind: "puff", x, y, vx: Math.cos(a) * speed * (0.4 + Math.random()),
        vy: Math.sin(a) * speed * 0.5 - speed * 0.3, size: size * (0.6 + Math.random() * 0.7),
        life: 0.35 + Math.random() * 0.3, spin: Math.random() * 2 - 1, fill, shade,
      });
    }
  }
  shards(x: number, y: number, count: number, speed: number, fill = gold, shade = ink, toward = 0, spread = Math.PI * 2) {
    for (let i = 0; i < (this.calm ? Math.ceil(count / 3) : count); i++) {
      const a = toward + (Math.random() - 0.5) * spread,
        v = speed * (0.45 + Math.random() * 0.8);
      this.add({
        kind: "shard", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 5 + Math.random() * 9,
        life: 0.3 + Math.random() * 0.35, turn: a, spin: (Math.random() - 0.5) * 16, fall: 700, fill, shade,
      });
    }
  }
  drops(x: number, y: number, count: number, speed: number, fill = "#b9f3ff", shade = "#2fa9d6") {
    for (let i = 0; i < (this.calm ? Math.ceil(count / 3) : count); i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7,
        v = speed * (0.4 + Math.random() * 0.8);
      this.add({
        kind: "drop", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 4 + Math.random() * 9,
        life: 0.5 + Math.random() * 0.4, fall: 900, fill, shade,
      });
    }
  }
  streaks(x: number, y: number, count: number, turn: number, size: number, fill = paper) {
    if (this.calm) return;
    for (let i = 0; i < count; i++) {
      const off = (Math.random() - 0.5) * size;
      this.add({
        kind: "streak", x: x - Math.sin(turn) * off, y: y + Math.cos(turn) * off,
        vx: Math.cos(turn) * 260, vy: Math.sin(turn) * 260, size: size * (0.4 + Math.random() * 0.6),
        turn, life: 0.14 + Math.random() * 0.12, fill,
      });
    }
  }
  confetti(x: number, y: number, count: number) {
    if (this.calm) count = Math.ceil(count / 4);
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4,
        v = 260 + Math.random() * 460;
      this.add({
        kind: "confetti", x: x + (Math.random() - 0.5) * 60, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        size: 7 + Math.random() * 7, life: 1.4 + Math.random() * 0.8, turn: Math.random() * 6,
        spin: (Math.random() - 0.5) * 14, fall: 520, fill: [gold, red, "#28c7d9", paper, "#bc81ff"][i % 5],
      });
    }
  }
  word(text: string, x: number, y: number, size: number, fill = paper, life = 0.7) {
    // Two shouts in the same place: the newer one takes it, and a bigger one clears a smaller one nearby.
    const wide = (n: string, at: number) => n.length * at * 0.36;
    const near = this.bits.filter((b) => b.kind === "word" && Math.abs(b.x - x) < wide(b.text!, b.size) + wide(text, size) && Math.abs(b.y - y) < (b.size + size) * 0.62);
    const rival = near.find((b) => b.size > size * 1.4 && b.age < b.life * 0.7);
    if (rival) y = rival.y + (rival.size + size) * 0.7;
    this.bits = this.bits.filter((b) => !near.includes(b) || b === rival);
    this.add({ kind: "word", text, x, y, vy: -46, size, life, fill, turn: (Math.random() - 0.5) * 0.16 });
  }
  /** A held drawing that thins out: used for after-images. `draw` gets 1 down to 0. */
  ghost(x: number, y: number, life: number, draw: (c: Pen, k: number) => void) {
    if (!this.calm) this.add({ kind: "ghost", x, y, life, draw });
  }
  step(dt: number) {
    for (const b of this.bits) {
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += b.fall * dt;
      const drag = Math.exp(-dt * (b.kind === "puff" ? 5 : b.kind === "confetti" ? 1.6 : b.kind === "word" ? 4 : 1.2));
      b.vx *= drag;
      if (b.kind !== "drop") b.vy *= drag;
      b.turn += b.spin * dt;
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
  }
  draw(c: Pen) {
    for (const b of this.bits) {
      const k = sat(b.age / b.life),
        left = 1 - k;
      c.save();
      c.translate(b.x, b.y);
      if (b.kind === "word") {
        const pop = k < 0.12 ? mix(0.4, 1.25, k / 0.12) : k < 0.22 ? mix(1.25, 1, (k - 0.12) / 0.1) : k > 0.8 ? sat(left / 0.2) : 1;
        const m = c.getTransform(),
          half = b.size * 0.36 * b.text!.length + 6;
        const x = m.a > 0 && half * m.a * 2 < page.wide ? Math.max(half * m.a, Math.min(page.wide - half * m.a, m.e)) : m.e;
        if (m.a > 0) c.translate((x - m.e) / m.a, Math.max(0, page.top + b.size * 0.75 * m.d - m.f) / m.d);
        c.scale(pop, pop);
        lettering(c, b.text!, 0, 0, b.size, b.fill, { tilt: b.turn });
        c.restore();
        continue;
      }
      if (b.kind === "ghost") {
        b.draw!(c, left);
        c.restore();
        continue;
      }
      c.rotate(b.turn);
      if (b.kind === "star") {
        const n = b.points! * 2;
        for (const [grow, fill, line] of [[1, b.shade, 4], [0.62, b.fill, 0]] as const) {
          const out = b.size * grow * mix(0.55, 1.1, Math.min(1, k * 4)) * Math.min(1, left * 1.7);
          shape(c, fill, line, () => {
            for (let i = 0; i < n; i++) {
              const r = i % 2 ? out * 0.42 : out * (0.75 + 0.35 * ((i * 7) % 5) / 5),
                a = (i / n) * Math.PI * 2;
              if (i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
              else c.moveTo(r, 0);
            }
            c.closePath();
          });
        }
      } else if (b.kind === "ring") {
        const r = b.size * (0.3 + 0.7 * Math.sqrt(k));
        c.lineWidth = b.size * 0.24 * left + 4 * left;
        c.strokeStyle = ink;
        c.beginPath();
        c.arc(0, 0, r, 0, 7);
        c.stroke();
        c.lineWidth = b.size * 0.24 * left;
        c.strokeStyle = b.fill;
        c.stroke();
      } else if (b.kind === "slash") {
        const w = b.size * 0.3 * left;
        for (const [grow, fill, line] of [[1, b.shade, 3], [0.55, b.fill, 0]] as const)
          shape(c, fill, line, () => {
            c.moveTo(-b.size, 0);
            c.quadraticCurveTo(0, -w * 1.6 * grow, b.size, 0);
            c.quadraticCurveTo(0, w * 0.4 * grow, -b.size, 0);
          });
      } else if (b.kind === "puff") {
        const r = b.size * (k < 0.2 ? mix(0.5, 1, k / 0.2) : left * 1.25);
        shape(c, b.shade, 3, () => puffPath(c, 0, 0, r, 6));
        shape(c, b.fill, 0, () => puffPath(c, -r * 0.14, -r * 0.18, r * 0.74, 6));
      } else if (b.kind === "shard") {
        const s = b.size * left;
        shape(c, b.fill, 2.5, () => poly(c, [[s * 1.5, 0], [0, s * 0.6], [-s, 0], [0, -s * 0.5]]), b.shade);
      } else if (b.kind === "drop") {
        const s = b.size * (0.35 + 0.65 * left);
        c.rotate(Math.atan2(b.vy, b.vx));
        shape(c, b.fill, 2, () => {
          c.moveTo(-s * 1.7, 0);
          c.quadraticCurveTo(0, -s, s, 0);
          c.quadraticCurveTo(0, s, -s * 1.7, 0);
        }, b.shade);
      } else if (b.kind === "streak") {
        c.fillStyle = b.fill;
        c.beginPath();
        poly(c, [[-b.size, 0], [0, -2.6 * left], [b.size * 0.4, 0], [0, 2.6 * left]]);
        c.fill();
      } else {
        const flip = Math.cos(b.age * 11 + b.size);
        c.fillStyle = b.fill;
        c.fillRect(-b.size / 2, (-b.size / 2) * flip * 0.6, b.size * Math.min(1, left * 4), b.size * 0.6 * Math.abs(flip) + 1);
      }
      c.restore();
    }
  }
}
export const wave = (t: number, x: number, size: number, length: number) =>
  Math.sin((x / length) * Math.PI * 2 + t) * size;
export { clamp, ease, mix, sat };
