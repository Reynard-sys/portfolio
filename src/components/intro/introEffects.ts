import { at, glint, gold, ink, path, rad, white, type Pen } from "./cel";
import { beat, type Scene } from "./rubberRunwayHelper";
import { lerp } from "./toonHelpers";

export function speed(c: Pen, s: Scene, x: number, y: number) {
  const { w, h, ms: t, dark } = s;
  const dive = 1 - beat(t, 240, 330);
  const race = beat(t, 1700, 2740);
  const pulse = Math.max(
    1 - beat(t, 244, 435),
    Math.sin(beat(t, 1400, 1610) * Math.PI),
    beat(t, 2650, 2806) * (1 - beat(t, 2806, 3160)),
  );
  const color = dark ? "#b597ff" : "#168ed6";
  const frame = t * 0.03;
  if (dive || race)
    for (let i = 0; i < 42; i++) {
      const q = ((i * 97) % 43) / 43;
      const f = ((frame * 71 + i * 113) % 541) / 541;
      if (dive) {
        const dx = (q - 0.5) * s.unit * 330;
        const top = y - (0.2 + f) * h * 0.8;
        at(c, x + dx, top, 8, 1, dive);
        path(c, i % 4 === 0 ? "M0 -155 L4 0 L0 29Z" : "M0 -155 L1.5 0 L0 29Z", i % 3 ? ink : gold, 0);
        c.restore();
      } else if (q < 0.23 || q > 0.83 || t > 2806) {
        at(c, (1.2 - f * 1.5) * w, q * h, 0, (race * (1 + f) * w) / 1000, race);
        path(c, "M-190 1 L-15 -2 L51 0Z", i % 3 ? white : color, 0);
        c.restore();
      }
    }
  if (!dive && pulse > 0.02) {
    const dist = Math.min(h, w) * 0.38;
    at(c, x, y);
    for (let i = 0; i < 54; i++) {
      c.rotate((360 / 54) * rad);
      const edge = dist * (1.4 - (0.32 + 0.27 * Math.sin(i * 37 + frame * 0.27)) * pulse);
      c.beginPath();
      c.moveTo(edge, 0);
      c.lineTo(w + h, i % 3 ? 9 : 35);
      c.lineTo(w + h, -2);
      c.fillStyle = i % 4 ? white : color;
      c.fill();
    }
    c.restore();
  }
}

export function dust(c: Pen, x: number, y: number, r: number, dir = 1) {
  if (r < 1) return;
  at(c, x, y, 0, (r * dir) / 26, r / 26);
  path(
    c,
    "M38 11 Q20 8 22 -4 Q22 -14 12 -14 C3 -34 -26 -21 -21 -6 C-41 4 -20 25 -9 17 Q-1 29 14 16 Q24 10 38 11Z",
    white,
    1.7,
  );
  path(c, "M-26 3 Q-22 16 -7 8 Q-1 19 10 10 L22 10 Q8 15 4 19 Q-3 22 -9 15 Q-27 20 -26 3", "#c6c9f0", 0);
  path(c, "M-20 -5 C-16 -16 0 -12 -4 -3 Q-7 3 -13 -2 Q-13 -6 -9 -5 M13 -13 Q8 -12 8 -7", undefined, 1);
  c.restore();
}
export function pop(c: Pen, x: number, y: number, k: number, size: number) {
  if (k <= 0 || k >= 1) return;
  const a = 1 - (1 - k) ** 3;
  at(c, x, y, 0, size);
  for (let i = 0; i < 14; i++) {
    c.rotate(Math.PI / 7);
    const len = (i % 2 ? 90 : 137) * (1 - k);
    at(c, 24 + a * (i % 3 ? 87 : 123), 0, 0, len / 84, 1 - k);
    path(c, "M0 0 L46 -8 L38 -3 L88 0 L29 5 L35 1Z", i % 3 ? gold : white, 1.6);
    c.restore();
  }
  c.restore();
}
export function roadDust(c: Pen, s: Scene, ground: number) {
  const { unit: u, start: x, ms: t } = s;
  const squash = beat(t, 244, 532),
    land = beat(t, 1430, 1700);
  for (const dir of [-1, 1]) {
    for (const k of [squash, land]) {
      dust(
        c,
        (k === squash ? s.w / 2 : x) + dir * u * (55 + 104 * k),
        ground - 26 * k * u,
        Math.sin(k * Math.PI) * u * 25,
        -dir,
      );
    }
  }
  if (t < 1646) return;
  for (let i = 0; i < 6; i++) {
    const age = ((t - 1646 - i * 77) % 462) / 462;
    if (age < 0 || t - age * 462 > 2810) continue;
    const origin = ground + (s.floor - ground) * Math.min(1, age * 4);
    const r = (0.55 + 0.45 * Math.sin(i * 23) ** 2) * Math.sin(age * Math.PI);
    dust(c, x - (58 + age * 137) * u, origin - u * (8 + age ** 2 * (20 + i * 11)), r * 32 * u);
    if (i % 2 === 0) glint(c, x - u * (66 + age * 106), origin - u * age * 47, r * 14 * u);
  }
}

/** Where the storm he kicks up has got to. Everything behind it is the live page. */
export function frontier({ ms: t, w }: Scene) {
  return t < WIPE_FROM ? -999 : lerp(-w * 0.12 - 150, w * 1.14 + 330, beat(t, WIPE_FROM, 3350) ** 1.7);
}
const WIPE_FROM = 2566;

function swirl(c: Pen, x: number, y: number, r: number, hand: number) {
  c.moveTo(x + r * 0.62 * hand, y);
  for (let i = 1; i <= 26; i++) {
    const k = i / 26;
    const a = k * 7.4;
    const q = r * 0.62 * (1 - k * 0.82);
    c.lineTo(x + Math.cos(a) * q * hand, y - Math.sin(a) * q);
  }
}

/** A wall of thunderclouds in three depths, rolling with the runner. */
export function stormFront(c: Pen, s: Scene) {
  const { w, h, ms: t, dark } = s;
  if (t < WIPE_FROM) return;
  const edge = frontier(s);
  const base = Math.max(46, Math.min(w, h) * 0.105);
  const tones = dark
    ? (["#4c1d95", "#6d3fc0", "#8d6be0"] as const)
    : (["#b9a7f7", "#e6defe", "#ffffff"] as const);
  const lows = dark ? (["#38126f", "#4c1d95", "#6d3fc0"] as const) : (["#9f8bee", "#c9bbfa", "#d8ccf8"] as const);
  for (let layer = 0; layer < 3; layer++) {
    const size = base * (1.18 - layer * 0.13);
    const x = edge + (1 - layer) * base * 0.92 - layer * base * 0.35;
    const gap = size * 0.92;
    const n = Math.ceil(h / gap) + 2;
    const puffs: [number, number, number][] = [];
    for (let i = -1; i < n; i++) {
      const roll = t * 0.0052 * (layer % 2 ? 1 : -1) + i * 2.1 + layer;
      puffs.push([
        x + Math.sin(i * 7.3 + layer * 3) * size * 0.5 + Math.cos(roll) * size * 0.12,
        i * gap + ((layer * 0.37) % 1) * gap + Math.sin(roll) * size * 0.12,
        size * (0.62 + 0.72 * Math.sin(i * 12.9 + layer * 1.7) ** 2),
      ]);
      // A solid heart behind the lobes keeps the wall one mass, not a rope of beads.
      puffs.push([x + size * 0.5, i * gap, size * 0.82]);
      // Torn scraps trail off the last layer and shrink away.
      if (layer === 2 && i % 2 === 0) {
        const away = (t * 0.0016 + i * 0.37) % 1;
        const y = i * gap + size * (0.4 - away * 0.5);
        for (const [dx, dy, r] of [[0, 0, 0.44], [0.42, 0.14, 0.32], [-0.4, 0.16, 0.26]] as const)
          puffs.push([x - size * (0.8 + away * 1.5 - dx * (1 - away)), y + size * dy * (1 - away), size * r * (1 - away) ** 0.7]);
      }
    }
    const mass = (grow: number, dx: number, dy: number, color: string) => {
      c.beginPath();
      for (const [px, py, r] of puffs) {
        if (r + grow <= 0) continue;
        c.moveTo(px + dx + r + grow, py + dy);
        c.arc(px + dx, py + dy, Math.max(0, r + grow), 0, Math.PI * 2);
      }
      c.fillStyle = color;
      c.fill();
    };
    mass(4.5, 0, 0, ink);
    mass(0, 0, 0, lows[layer]);
    mass(-size * 0.15, -size * 0.09, -size * 0.17, tones[layer]);
    c.beginPath();
    puffs.forEach(([px, py, r], i) => {
      if (r > size * 0.98 && i % 3) swirl(c, px, py - r * 0.1, r * 0.8, i % 4 < 2 ? 1 : -1);
    });
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.stroke();
  }
}

// A single impact drawing held across the instant the road snaps. The ink
// breaks into ribbons on the exit instead of flashing the whole screen.
export function snapInk(c: Pen, s: Scene, x: number, y: number) {
  const k = beat(s.ms, 2778, 2960);
  if (k === 0 || k === 1) return;
  const power = Math.min(1, k * 5) * (1 - beat(k, 0.38, 1) ** 2);
  at(c, x, y, -12, s.unit);
  for (let i = 0; i < 17; i++) {
    const reach = (i % 2 ? 188 : 258) + k * 125;
    at(c, 0, 0, i * 21 + Math.sin(i) * 7, reach / 215, power * (i % 2 ? 0.54 : 1));
    path(c, "M-15 0 L94 -13 L77 -7 L214 -6 L123 1 L145 4 L47 10 L55 17Z", i % 3 ? ink : "#ef225c", 0);
    path(c, "M0 0 L63 -6 L54 -3 L151 -4 L72 3 L93 4 L17 9Z", white, 0);
    path(c, "M93 12 L186 8 L127 12 L141 13Z", ink, 0);
    c.restore();
  }
  for (let i = 0; i < 3; i++) {
    const r = 24 + i * 25 + 98 * k;
    at(c, 0, 0, k * 150 + i * 130, r / 90, (power * r) / 90);
    path(c, "M-90 0 C-85 -98 62 -132 95 -8 C56 -91 -47 -84 -90 0", ["#14e1ff", gold, "#f93671"][i], 1.6);
    c.restore();
  }
  c.restore();
}
