import { backdrop } from "../core/backdrop";
import type { Cast, CelName } from "../core/cast";
import { Pen, Stage, gold, ink, lettering, paper, poly, shape } from "../core/stage";

/** Shared furniture for the bouts played across a table. World is centred on x = 480. */
export const mid = 480;
/** Tall screens stack the talk above the heads; wide ones put it between them. */
export const tallScreen = (stage: Stage) => stage.w < stage.h;

export function tavern(c: Pen, stage: Stage, cast: Cast, edge: number, cloth: string, trim: string) {
  const { left, right, bottom } = stage,
    narrow = tallScreen(stage);
  backdrop(c, stage, cast, "tavern", edge + 60, narrow ? 1500 : 1240, mid, 0.85);
  return () => {
    // The table goes in front of whoever is sitting at it.
    shape(c, "#8d5230", 0, () => c.rect(left, edge, right - left, bottom - edge + 4));
    shape(c, "#74401f", 0, () => {
      for (let y = edge + 46; y < bottom; y += 58) c.rect(left, y, right - left, 4);
    });
    const half = narrow ? 304 : 392,
      deep = narrow ? 326 : 190;
    const mat = (grow: number) => poly(c, [[mid - half + 26 - grow, edge + 24 - grow], [mid + half - 26 + grow, edge + 24 - grow], [mid + half + grow, edge + deep + grow], [mid - half - grow, edge + deep + grow]]);
    shape(c, trim, 4.5, () => mat(0));
    shape(c, cloth, 0, () => mat(-8));
    shape(c, "#c07a45", 4.5, () => c.rect(left - 10, edge - 8, right - left + 20, 18));
    shape(c, "#dc9a5e", 0, () => c.rect(left, edge - 5, right - left, 5));
  };
}

/** A pirate at the table: big, cut off by its edge, leaning in or rocking back. */
export function sitter(c: Pen, cast: Cast, id: number, side: 0 | 1, cel: CelName, x: number, foot: number, tall: number, pose: { squash?: number; turn?: number; face?: number; tone?: string } = {}) {
  const h = pose.squash ?? 1;
  cast.draw(c, id, cel, x, foot, tall, { face: (pose.face ?? 1) * (side ? -1 : 1), sx: 1 / h, sy: h, turn: pose.turn, tone: pose.tone });
}

export function skull(c: Pen, x: number, y: number, r: number, fill = ink, hole = paper) {
  shape(c, fill, 0, () => c.ellipse(x, y - r * 0.12, r, r * 0.86, 0, 0, 7));
  shape(c, fill, 0, () => c.roundRect(x - r * 0.52, y + r * 0.35, r * 1.04, r * 0.6, r * 0.14));
  for (const k of [-1, 1]) shape(c, hole, 0, () => c.ellipse(x + k * r * 0.4, y - r * 0.08, r * 0.25, r * 0.29, 0, 0, 7));
  shape(c, hole, 0, () => poly(c, [[x, y + r * 0.2], [x - r * 0.13, y + r * 0.42], [x + r * 0.13, y + r * 0.42]]));
}

const spots: Record<number, readonly (readonly [number, number])[]> = {
  2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
/** Bone die, centred. Face 1 is the skull. */
export function die(c: Pen, x: number, y: number, size: number, face: number, { tone = paper, turn = 0, grow = 1 } = {}) {
  const s = size / 2;
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(grow, grow);
  shape(c, face === 1 && tone === paper ? "#ffcf46" : tone, Math.max(3, size * 0.075), () => c.roundRect(-s, -s, size, size, size * 0.2));
  shape(c, face === 1 && tone === paper ? "#d99a25" : "#d8c594", 0, () => c.roundRect(-s + size * 0.05, s - size * 0.17, size * 0.9, size * 0.12, size * 0.06));
  if (face === 1) skull(c, 0, -size * 0.05, size * 0.29, ink, tone === paper ? "#ffcf46" : tone);
  else for (const [px, py] of spots[face] ?? []) shape(c, ink, 0, () => c.arc(px * size * 0.25, py * size * 0.24 - size * 0.04, size * 0.093, 0, 7));
  c.restore();
}

/** Fat arrowhead for "the stick does this". `way` in radians, 0 points right. */
export function nudgeMark(c: Pen, x: number, y: number, size: number, way: number, fill = gold) {
  c.save();
  c.translate(x, y);
  c.rotate(way);
  shape(c, fill, 4, () => poly(c, [[-size * 0.5, -size * 0.7], [size * 0.6, 0], [-size * 0.5, size * 0.7]]));
  c.restore();
}

/** Speech bubble whose tail points down at whoever is talking. */
export function bubble(c: Pen, x: number, y: number, w: number, h: number, tail: { x: number; y: number }, fill = paper) {
  const near = Math.max(x - w / 2 + 34, Math.min(x + w / 2 - 34, tail.x));
  shape(c, fill, 5, () => {
    const l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2, k = 18;
    c.moveTo(l + k, t);
    c.lineTo(r - k, t);
    c.quadraticCurveTo(r, t, r, t + k);
    c.lineTo(r, b - k);
    c.quadraticCurveTo(r, b, r - k, b);
    c.lineTo(near + 17, b);
    c.lineTo(tail.x, tail.y);
    c.lineTo(near - 17, b);
    c.lineTo(l + k, b);
    c.quadraticCurveTo(l, b, l, b - k);
    c.lineTo(l, t + k);
    c.quadraticCurveTo(l, t, l + k, t);
    c.closePath();
  });
}
/** Body text on the canvas: no rim, brand sans. */
export const say = (c: Pen, text: string, x: number, y: number, size: number, fill = ink, align: CanvasTextAlign = "center") =>
  lettering(c, text, x, y, size, fill, { rim: 0, bold: false, align });
