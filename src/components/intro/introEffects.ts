import { at, glint, gold, ink, oval, path, rad, white, type Pen } from "./cel";
import { beat, type Scene } from "./rubberRunwayHelper";
import { lerp } from "./toonHelpers";

export function sky(c: Pen, s: Scene) {
  const { w, h, ms: t, dark } = s;
  c.fillStyle = dark ? "#08050e" : "#fcfbf8";
  c.fillRect(0, 0, w, h);
  const reveal = beat(t, 244, 530);
  if (!reveal) return;
  c.save();
  if (reveal < 1) {
    c.beginPath();
    c.ellipse(w / 2, s.barY, w * 0.86 * reveal, h * 1.21 * reveal, 0, 0, Math.PI * 2);
    c.clip();
  }
  c.fillStyle = dark ? "#292261" : "#6cd9ff";
  c.fillRect(0, 0, w, h);
  const ray = dark ? "#373086" : "#92edff";
  const wind = beat(t, 1646, 2806) ** 2 * 184 + beat(t, 2806, 3240) * w;
  const radius = Math.hypot(w, h);
  at(c, w * 0.5, s.floor * 0.84, t * 0.004);
  for (let i = 0; i < 22; i++) {
    c.rotate(Math.PI / 11);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(radius, -radius * (i % 2 ? 0.15 : 0.06));
    c.lineTo(radius, radius * 0.035);
    c.fillStyle = ray;
    c.fill();
  }
  c.restore();
  // Sky islands of halftone, with a staggered screen that falls away toward the character.
  c.fillStyle = dark ? "#514391" : "#4dc7f6";
  c.beginPath();
  for (let y = 0; y < h * 0.32; y += 12) {
    const fraction = 1 - y / (h * 0.32);
    for (let x = (y % 24) / 2; x < w; x += 12) {
      const r = 3.3 * fraction * Math.abs(1 - (2 * x) / w);
      if (r < 0.6) continue;
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  c.fill();
  for (let layer = 0; layer < 2; layer++) {
    const step = layer ? 220 : 140;
    const y0 = h * (layer ? 0.85 : 0.72);
    const scroll = (t * 0.021 + wind) * (layer ? 1.3 : 0.63);
    at(c, -scroll % step, y0);
    for (let i = -1; i < w / step + 3; i++) {
      const x = i * step;
      const y = Math.sin(((x - (scroll % step)) / w) * Math.PI) * h * 0.135;
      at(c, x, y, 0, step / 210, Math.min(h * 0.002, 1.45));
      path(
        c,
        "M-135 300 L-135 0 C-117 -52 -70 -52 -55 -35 C-53 -98 35 -119 59 -58 Q98 -72 103 -39 Q150 -40 153 0 L153 300Z",
        dark ? (layer ? "#7661ca" : "#5745a6") : layer ? white : "#d4f6ff",
        0,
      );
      if (layer)
        path(
          c,
          "M-52 -40 C-52 -98 28 -95 31 -58 Q11 -84 -16 -66 Q-7 -73 1 -60 Q-30 -71 -52 -40",
          dark ? "#9588ed" : "#e2eeff",
          0,
        );
      c.restore();
    }
    c.restore();
  }
  c.restore();
}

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
        path(c, `M0 -155 L${i % 4 === 0 ? 4 : 1.5} 0 L0 29Z`, i % 3 ? ink : gold, 0);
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
      path(c, `M${edge} 0 L${w + h} ${i % 3 ? 9 : 35} L${w + h} -2Z`, i % 4 ? white : color, 0);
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

// Clip the sky, road and character on the same rolling edge, exposing the live page.
export function wipe(c: Pen, s: Scene, paint: boolean) {
  const { ms: t, w, h } = s;
  if (t < 2566) return;
  const k = beat(t, 2566, 3350);
  const x = lerp(-210, w + 330, k ** 1.65);
  const edge = new Path2D();
  edge.moveTo(x, -70);
  const step = h / 9;
  for (let i = -1; i <= 9; i++) {
    const y = step * i;
    const reach = 50 + Math.sin(i * 17 + t * 0.021) * 36;
    edge.bezierCurveTo(x - reach, y, x - reach * 1.45, y + 0.84 * step, x, y + step);
    edge.lineTo(x - 64 * (i % 2 === 0 ? 2 : 1), y + step + 2);
    edge.lineTo(x, y + step + 4);
  }
  if (paint) {
    for (const [width, color] of [
      [64, ink],
      [57, "#a9a1ed"],
      [40, white],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(edge);
    }
  }
  edge.lineTo(w + 400, h + 150);
  edge.lineTo(w + 400, -70);
  edge.closePath();
  c.clip(edge);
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
