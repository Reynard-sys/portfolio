import type { Side } from "../core/bout";
import { castNames, type CelName } from "../core/cast";
import { cels } from "../core/cels";
import { Pen, gold, ink, shape } from "../core/stage";

/** Skin, sleeve and trim of each pirate, light tone then shade, for limbs drawn in code. */
type Look = { skin: string; dark: string; sleeve: string; fold: string; trim: string; bare?: boolean };
const looks: Look[] = [
  { skin: "#f8c69c", dark: "#dc9468", sleeve: "#2b2c46", fold: "#1a1b30", trim: gold },
  { skin: "#f2bb8c", dark: "#cf8b5c", sleeve: "#fbf6e8", fold: "#cfc9bf", trim: "#e23a35" },
  { skin: "#f3c391", dark: "#cf9260", sleeve: "#8b8a3f", fold: "#5f5f2a", trim: "#7a4a2c" },
  { skin: "#f9d0a8", dark: "#dc9c70", sleeve: "#2c3a78", fold: "#1d2654", trim: gold },
  { skin: "#79aee2", dark: "#4a7fbb", sleeve: "#a92d3c", fold: "#761c2c", trim: gold },
  { skin: "#fbf4df", dark: "#cfc3a4", sleeve: "#7b2a68", fold: "#531a47", trim: gold },
  { skin: "#e8a874", dark: "#bd7a4a", sleeve: "#8a5a3a", fold: "#5d3a26", trim: "#d9c6a4" },
  { skin: "#fbd6b8", dark: "#dda383", sleeve: "#fbfaf4", fold: "#c9ccd8", trim: "#e5484d" },
  { skin: "#e6ab7c", dark: "#b97b50", sleeve: "#e6ab7c", fold: "#b97b50", trim: "#8d93a3", bare: true },
  { skin: "#f6cfb4", dark: "#d69a80", sleeve: "#5b2f83", fold: "#3b1d5b", trim: gold },
  { skin: "#f59b3c", dark: "#c76a1c", sleeve: "#2f2a35", fold: "#1c1822", trim: gold },
  { skin: "#c1825a", dark: "#935a38", sleeve: "#c1825a", fold: "#935a38", trim: gold, bare: true },
  { skin: "#f5838d", dark: "#c9525f", sleeve: "#2b2c46", fold: "#1a1b30", trim: gold },
  { skin: "#fbd9b6", dark: "#dba47c", sleeve: "#2b2c46", fold: "#1a1b30", trim: gold },
  { skin: "#f5cda0", dark: "#cf9868", sleeve: "#e9e0d4", fold: "#b3a89e", trim: "#8d93a3" },
  { skin: "#e2a47e", dark: "#b27452", sleeve: "#7a2036", fold: "#521325", trim: gold },
];
export const look = (id: number) => looks[id] ?? looks[0];

/** Not every pirate has every drawing. Falls back to the closest one that exists. */
const stand: Partial<Record<CelName, CelName>> = {
  crouch: "coil", ram: "coil", brace: "guard", reach: "strike",
  run0: "idle0", run1: "idle1", run2: "coil", run3: "coil", run4: "idle2", run5: "idle3", run6: "coil", run7: "coil",
};
export const celFor = (id: number, name: CelName): CelName =>
  cels[castNames[id]]?.frames[name] ? name : (stand[name] ?? "idle0");

type Limb = { bend?: number; wide?: number; hand?: "open" | "fist"; sleeve?: number; flash?: boolean };
/**
 * A sleeve, a cuff, a forearm and a hand from shoulder to wrist. `bend` pushes the elbow
 * sideways in world units; `sleeve` is how far down the arm the cloth reaches, 0 to 1.
 */
export function limb(c: Pen, id: number, x0: number, y0: number, x1: number, y1: number, { bend = 0, wide = 26, hand = "open", sleeve = 0.55, flash = false }: Limb = {}) {
  const l = look(id),
    far = Math.hypot(x1 - x0, y1 - y0) || 1,
    ux = (x1 - x0) / far,
    uy = (y1 - y0) / far,
    ex = (x0 + x1) / 2 - uy * bend,
    ey = (y0 + y1) / 2 + ux * bend;
  const at = (t: number) => [
    (1 - t) ** 2 * x0 + 2 * t * (1 - t) * ex + t * t * x1,
    (1 - t) ** 2 * y0 + 2 * t * (1 - t) * ey + t * t * y1,
  ];
  const run = (from: number, to: number, width: number, color: string, off = 0) => {
    c.beginPath();
    for (let i = 0; i <= 8; i++) {
      const [x, y] = at(from + ((to - from) * i) / 8);
      if (i) c.lineTo(x, y + off);
      else c.moveTo(x, y + off);
    }
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  };
  c.lineCap = c.lineJoin = "round";
  run(0, 1, wide * 0.78 + 7, ink);
  run(0, 1, wide * 0.78, flash ? "#fff9dc" : l.dark);
  run(0, 1, wide * 0.52, flash ? "#fff9dc" : l.skin, -wide * 0.12);
  if (!l.bare) {
    run(0, sleeve, wide + 7, ink);
    run(0, sleeve, wide, l.fold);
    run(0, sleeve, wide * 0.62, l.sleeve, -wide * 0.17);
  }
  const [cx, cy] = at(sleeve),
    [nx, ny] = at(sleeve + 0.05),
    turn = Math.atan2(ny - cy, nx - cx);
  c.save();
  c.translate(cx, cy);
  c.rotate(turn);
  shape(c, l.trim, 3.5, () => c.roundRect(-wide * 0.18, -wide * 0.62, wide * 0.4, wide * 1.24, 5));
  c.restore();
  const [hx, hy] = at(0.92);
  c.save();
  c.translate(x1, y1);
  c.rotate(Math.atan2(y1 - hy, x1 - hx));
  if (x1 < x0) c.scale(1, -1);
  palm(c, id, wide * 0.62, hand, flash);
  c.restore();
}
/** A hand at the origin, pointing along +x, thumb up. `r` is about half its width. */
export function palm(c: Pen, id: number, r: number, hand: "open" | "fist", flash = false) {
  const l = look(id),
    fill = flash ? "#fff9dc" : l.skin;
  if (hand === "open") {
    for (const [turn, len] of [[-0.42, 1.5], [-0.12, 1.75], [0.16, 1.7], [0.46, 1.4]]) {
      c.beginPath();
      c.moveTo(r * 0.3, turn * r * 1.2);
      c.lineTo(r * (0.3 + Math.cos(turn) * len), Math.sin(turn) * r * len + turn * r * 0.7);
      c.lineWidth = r * 0.56 + 6;
      c.strokeStyle = ink;
      c.stroke();
      c.lineWidth = r * 0.56;
      c.strokeStyle = fill;
      c.stroke();
    }
    shape(c, fill, 3.5, () => c.ellipse(r * 0.2, 0, r * 1.05, r * 0.95, 0, 0, 7));
    c.beginPath();
    c.ellipse(r * 0.55, 0, r * 0.95, r * 0.72, 0, 0, 7);
    c.fillStyle = fill;
    c.fill();
    shape(c, fill, 3.5, () => c.ellipse(r * 0.35, -r * 0.95, r * 0.62, r * 0.32, -0.7, 0, 7));
  } else {
    shape(c, fill, 3.5, () => c.roundRect(-r * 0.7, -r * 0.95, r * 2, r * 1.95, r * 0.7));
    c.strokeStyle = ink;
    c.lineWidth = 2.5;
    c.beginPath();
    for (const y of [-0.42, 0.05, 0.5]) {
      c.moveTo(r * 0.62, y * r);
      c.lineTo(r * 1.2, y * r);
    }
    c.stroke();
    shape(c, fill, 3, () => c.roundRect(-r * 0.2, -r * 1.12, r * 1.1, r * 0.55, r * 0.28));
  }
}
export const tint = (side: Side) => (side ? "#7fb7ff" : "#ffb09b");
