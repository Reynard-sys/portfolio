import { loaded, type Pen } from "../cel";
import { inkFlow, type Inked } from "./inkFlow";
import { S } from "./taleArt";

/**
 * The open sea: eight drawings, stacked in one column and tileable sideways. Lava and venom are inked in inkFlow.ts. `surf` is where the
 * surface lies in a drawing, `order` the run of drawings that follow on from each other, and `at`
 * where the big swell stands in each, so it travels at one speed while its shape changes.
 */
const liquids = {
  sea: { sheet: "sea", surf: 112, rate: 5, order: [0, 1, 2, 1], at: [0, 24, 26, 24], deep: "#13294b", dim: "#0b1836" },
} as const;
export type Liquid = keyof typeof liquids | Inked;

/** Filled in by the story props, which fetch the sheets with everything else. */
export const liquidArt: Partial<Record<(typeof liquids)["sea"]["sheet"], HTMLImageElement>> = {};

const dimmed = new Map<string, HTMLCanvasElement>();
const MAX_DIMMED = 4;
function inShade(img: HTMLImageElement, color: string) {
  let copy = dimmed.get(img.src);
  if (copy) {
    dimmed.delete(img.src);
    dimmed.set(img.src, copy);
    return copy;
  }
  copy = document.createElement("canvas");
  copy.width = img.naturalWidth;
  copy.height = img.naturalHeight;
  const g = copy.getContext("2d")!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = 0.5;
  g.fillStyle = color;
  g.fillRect(0, 0, copy.width, copy.height);
  if (dimmed.size >= MAX_DIMMED) {
    const oldKey = dimmed.keys().next().value!;
    dimmed.delete(oldKey);
  }
  dimmed.set(img.src, copy);
  return copy;
}

type Span = {
  left: number;
  right: number;
  /** The surface, and how far down the liquid goes. */
  y: number;
  bottom: number;
  t: number;
  /** 1 in the story scenes. Smaller where the hero has to read the ledges above it. */
  scale?: number;
  /** A shallow pit has no room for the near row. */
  shallow?: boolean;
  /** Width of the slices the surface is bent in. */
  strip?: number;
};

/** A far row in shadow, the main swell, and a near row. The drawings change on their own beat while the surface rolls under them. */
export function flow(c: Pen, kind: Liquid, { left, right, y: level, bottom, t, scale = 1, shallow = false, strip = 6 }: Span) {
  if (kind !== "sea") return inkFlow(c, kind, { left, right, y: level, bottom, t, scale, shallow });
  const { sheet, surf, rate, order, at, deep, dim } = liquids[kind];
  const img = liquidArt[sheet];
  if (right <= left) return;
  c.fillStyle = deep;
  if (!loaded(img)) {
    c.fillRect(left, level, right - left, bottom - level);
    return;
  }
  const tw = img.naturalWidth, th = img.naturalHeight / 8;
  const rows = [
    { y: level - 15 * scale, size: 0.74 * scale, speed: 16, beat: 3, from: inShade(img, dim) },
    { y: level + 8 * scale, size: scale, speed: 34, beat: 0, from: img },
    { y: level + 92 * scale, size: 1.36 * scale, speed: 62, beat: 2, from: img },
  ];
  if (shallow) rows.pop();
  rows.forEach(({ y, size, speed, beat, from }, l) => {
    const i = (Math.floor(t * rate) + beat) % order.length, cel = order[i];
    const roll = t * speed * scale - at[i] * size + l * 211;
    const under = y + (th - surf) * size - 10 * scale;
    c.fillStyle = l ? deep : dim;
    if (bottom > under) c.fillRect(left, under, right - left, bottom - under);
    for (let x = left; x < right; x += strip) {
      // Crests bunch up and stretch as each long wave passes through.
      const u = (x - roll + S((x * 0.017) / scale - t * 1.9 + l * 2) * 7 * scale) / size;
      const from0 = ((u % tw) + tw) % tw, wide = Math.min((strip + 1) / size, tw - from0);
      const lift = (S((x * 0.011) / scale - t * 1.5 + l * 2.2) * 7 + S((x * 0.027) / scale - t * 2.3 + l) * 3) * size;
      const top = y - surf * size + lift, tall = th * size + 12 * scale;
      c.drawImage(from, from0, cel * th + 1, wide, th - 2, x, top, wide * size, tall);
      if (wide * size < strip)
        c.drawImage(from, 0, cel * th + 1, strip / size - wide + 1, th - 2, x + wide * size - 0.5, top, strip - wide * size + 1.5, tall);
    }
  });
  if (shallow) return;
  const depth = c.createLinearGradient(0, level + 60 * scale, 0, level + 330 * scale);
  depth.addColorStop(0, dim + "00");
  depth.addColorStop(1, dim);
  c.fillStyle = depth;
  c.fillRect(left, level + 60 * scale, right - left, bottom - level - 60 * scale);
}
