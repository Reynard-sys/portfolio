import { at, gold, ink, oval, path, white, type Pen, type Point } from "./cel";
import { clamp, easeOutCubic, lerp } from "./toonHelpers";

export interface Scene {
  w: number;
  h: number;
  ms: number;
  dark: boolean;
  barY: number;
  barW: number;
  barH: number;
  fill: number;
  start: number;
  floor: number;
  unit: number;
}
export const beat = (ms: number, from: number, to: number) => clamp((ms - from) / (to - from));
const bell = (x: number) => Math.exp(-x * x);
export const squash = (t: number) => Math.sin(Math.PI * beat(t, 244, 490) ** 0.8);
export const dent = (s: Scene) => squash(s.ms) * s.unit * 38;
const release = (t: number) => beat(t, 2520, 2806);

// The contact point drives both the feet and the surface. Short waves travel
// left on each push. Their energy collects in a breaker that races back under him.
function displacement({ ms: t, start, w, unit }: Scene, x: number) {
  const u = x / start;
  const spread = Math.min(start * 0.26, unit * 105);
  const settle = beat(t, 490, 1050);
  const landing = beat(t, 1430, 1800);
  const run = beat(t, 1646, 2520);
  const snap = release(t);
  const pass = beat(t, 2806, 3210);
  const pull = run ** 0.78 * (1 - snap);
  const hit = (x - start) / spread;
  let y = -32 * (1 - settle) * Math.cos(12 * settle - (Math.hypot(x - w / 2, spread * 0.4) / spread) * 2);
  y += 31 * Math.sin(landing * Math.PI * 2) * (1 - landing) ** 2 * bell(hit * 0.72);
  y += pull * (24 * bell(hit) - 9 * bell(hit - 1.5)) + 6 * Math.sin(9 * Math.PI * run) * bell(hit);
  for (let i = 0; i < 3; i++) {
    const travel = clamp((run - i * 0.21) / 0.52);
    const crest = 1 - (0.89 - i * 0.225) * travel;
    const strength = Math.sin(Math.PI * travel) ** 0.7 * (1 - snap);
    y -= strength * (23 + 45 * travel) * bell((u - crest) / (0.11 + travel * 0.055));
  }
  // The main wave leans into the launch, then runs out of the frame.
  const peak = 0.115 + 0.885 * snap ** 1.29 + pass * (w / start + 0.4);
  const force = beat(run, 0.21, 0.99) ** 1.2 * (1 - pass) ** 1.5;
  const d = (u - peak) / (0.15 + snap * 0.14);
  const summit = lerp(bell(d), bell(d * d * 0.86), snap * snap);
  y -= force * ((120 + 24 * Math.sin(run * Math.PI * 3)) * summit - 24 * bell(d - 1.3));
  y -= 80 * pull * bell((u - 0.408) / 0.128) + 39 * pull * bell((u - 0.666) / 0.095);
  return y * unit;
}
export function ground(s: Scene, x: number) {
  if (s.ms < 490)
    return s.barY + dent(s) - lerp(s.barH * 0.5, 5, Math.max(squash(s.ms), beat(s.ms, 425, 490)));
  return lerp(s.barY, s.floor + displacement(s, x), easeOutCubic(beat(s.ms, 490, 745)));
}

function trampoline(c: Pen, s: Scene) {
  const { w, barY, barW, barH, dark, fill, ms } = s;
  const k = squash(ms),
    bow = dent(s),
    width = barW * (1 + 0.31 * k);
  const r = lerp(barH * 0.5, 5, Math.max(k, beat(ms, 425, 490)));
  const half = width / 2 - r;
  at(c, w / 2, barY);
  const edge = (h: number) => `M${-half} ${h} Q0 ${bow * 2 + h} ${half} ${h}`;
  const pill = new Path2D(
    edge(-r) + `a${r} ${r} 0 0 1 0 ${2 * r} Q0 ${bow * 2 + r} ${-half} ${r} a${r} ${r} 0 0 1 0 ${-2 * r}Z`,
  );
  c.save();
  c.translate(6, 6);
  c.fillStyle = dark ? "#4c1d95" : "#c4b5fd";
  c.fill(pill);
  c.restore();
  c.save();
  c.clip(pill);
  c.fillStyle = white;
  c.fill(pill);
  const end = (lerp(fill, 1, k) - 0.5) * width;
  c.fillStyle = dark ? "#f59e0b" : "#d91b7a";
  c.fillRect(-width, -r, width + end, bow + 2 * r);
  c.strokeStyle = ink;
  c.lineWidth = 3.5;
  c.strokeRect(-width, -r, width + end, bow + 2 * r);
  c.beginPath();
  c.rect(-width, -r, width + end, bow + 2 * r);
  c.clip();
  c.lineWidth = 9;
  c.strokeStyle = dark ? "#a855f7" : gold;
  c.stroke(new Path2D(edge(-r + 7)));
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.stroke(new Path2D(edge(-r + 12)));
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.stroke(pill);
  c.restore();
}

export function runway(c: Pen, s: Scene) {
  const { ms: t, w, h, unit, start, dark } = s;
  if (t < 490) {
    trampoline(c, s);
    return;
  }
  const expand = easeOutCubic(beat(t, 490, 840));
  const depth = lerp(10, Math.min(h * 0.2, unit * 91), expand);
  const width = lerp(s.barW, w * 1.45 + depth * 2, expand);
  const left = (w - width) / 2;
  const right = w - left;
  const lip = unit * 12 * expand;
  const strain = beat(t, 1646, 2520) * (1 - release(t));
  const slip = beat(t, 1646, 2520) ** 1.45 * unit * 220 - release(t) ** 2 * unit * 220;
  // Sample once per column, then map every stripe, block and seam through it.
  const count = Math.ceil(width / 7);
  const nodes = Array.from({ length: count + 1 }, (_, i) => {
    const x = lerp(left, right, i / count);
    const y = ground(s, x);
    return { x, y, bulge: (s.floor - y) * 0.11 };
  });
  const reach = depth * 0.6 + unit * 30;
  function project(x: number, v: number): Point {
    const f = clamp((x - left) / width) * count;
    const i = Math.min(count - 1, Math.floor(f));
    const a = nodes[i],
      b = nodes[i + 1];
    const bend = ((v - 0.5) * expand) / (1 + Math.abs(b.y - a.y) * 0.22);
    return [
      x + bend * ((x - w * 0.45) * 0.062 - depth * 0.19 + lerp(a.bulge, b.bulge, f - i)),
      lerp(a.y, b.y, f - i) + (v - 0.5) * depth * (1 - 0.19 * strain * bell((x - start) / (unit * 86))),
    ];
  }
  function patch(from: number, to: number, back: number, front: number, color: string, offset = 0) {
    // The track runs far past both edges; only what is in frame gets drawn
    from = Math.max(from, -reach);
    to = Math.min(to, w + reach);
    if (from >= to) return;
    const steps = Math.max(1, Math.ceil((to - from) / 9));
    c.beginPath();
    for (let i = 0; i <= steps; i++) c.lineTo(...project(lerp(from, to, i / steps), back));
    for (let i = steps; i >= 0; i--) {
      const [x, y] = project(lerp(from, to, i / steps), front);
      c.lineTo(x, y + offset);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function stripe(v: number, weight: number, color: string, dy = 0) {
    c.beginPath();
    for (const n of nodes) {
      if (n.x < -reach || n.x > w + reach) continue;
      const [x, y] = project(n.x, v);
      c.lineTo(x, y + dy);
    }
    c.lineWidth = weight;
    c.strokeStyle = color;
    c.stroke();
  }
  const rubber = dark ? "#8d46d7" : "#f64055";
  patch(left, right, 0, 1, ink, lip + 3);
  patch(left, right, 0.98, 1, dark ? "#45288d" : "#a32b57", lip);
  patch(left, right, 0, 1, rubber);
  if (expand > 0.1) {
    patch(left, right, 0, 0.32, dark ? "#7534be" : "#df2556");
    patch(left, right, 0.68, 0.98, dark ? "#af64ee" : "#ff634d");
    // Hard-edged planes on the lee side of the rubber folds.
    let shadowStart = left;
    for (let i = 1; i <= count; i++) {
      if (nodes[i].y - nodes[i - 1].y > 1.4 && i < count) continue;
      if (nodes[i].x - shadowStart > 10) patch(shadowStart, nodes[i].x, 0, 1, "#4414514d");
      shadowStart = nodes[i].x;
    }
    for (const v of [0.32, 0.68]) stripe(v, Math.max(1, depth * 0.032), white);
    const pitch = unit * 69;
    const drag = (x: number) => x - slip * (0.34 + 0.66 * bell((x - start) / (unit * 260)));
    for (let x = left; x < right + pitch * 4; x += pitch) {
      for (const v of [0.08, 0.88]) patch(drag(x), drag(x + pitch * 0.58), v, v + 0.04, white);
    }
    const finish = start + unit * 94 + (t < 1646 ? 0 : Math.sin((t - 1646) * 0.025)) * strain * unit * 8;
    const cell = depth / 8;
    patch(finish - 2, finish + cell * 2 + 2, 0, 1, ink);
    for (let i = 0; i < 8; i++) {
      const x = finish + (i % 2) * cell;
      patch(x, x + cell, i / 8, (i + 1) / 8, white);
    }
    const mark = finish + unit * 64;
    for (let i = 0; i < 2; i++) {
      const [x, y] = project(mark + i * unit * 24, 0.5);
      at(c, x, y, 0, unit * expand);
      path(c, "M-11 -10 H0 L13 0 -3 10 H-14 L1 0Z", white, 0);
      c.restore();
    }
  }
  stripe(0, 6, ink);
  stripe(1, 6, ink);
  stripe(0.03, 4, gold);
  stripe(0.97, 4, gold);
  stripe(1, 3, ink, lip);
  if (expand < 0.88)
    for (const [x, dir] of [
      [left, -1],
      [right, 1],
    ]) {
      const r = unit * (1 - expand) * 34;
      at(c, x, ground(s, x), 0, (dir * r) / 30, r / 30);
      oval(c, 0, 0, 27, 32, gold, 3);
      path(c, "M-27 1 Q-28 -26 -4 -26 C26 -26 28 18 4 18 C-19 18 -12 -9 0 -9 Q11 -8 6 3", undefined, 4);
      c.restore();
    }
}
