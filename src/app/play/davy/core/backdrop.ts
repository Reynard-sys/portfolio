import type { Cast } from "./cast";
import { Pen, Stage } from "./stage";

/**
 * Painted places, 1536 x 1024. `sky` and `floor` continue the picture past its top and
 * bottom edges on tall phones. `ground` is where feet go, as a fraction of its height.
 */
export const places = {
  deck: { sky: "#ff9d5c", floor: "#7a4526", ground: 0.8 },
  beach: { sky: "#5cc8f2", floor: "#f0cf8a", ground: 0.8 },
  harbour: { sky: "#6fd0ee", floor: "#a8693c", ground: 0.8 },
  tavern: { sky: "#3a2140", floor: "#5b3324", ground: 0.8 },
  hold: { sky: "#2a2036", floor: "#4b2f26", ground: 0.8 },
  storm: { sky: "#27365c", floor: "#33507a", ground: 0.8 },
  sea: { sky: "#7fdcf5", floor: "#1779b8", ground: 0.5 },
  arena: { sky: "#ffc65a", floor: "#d9974e", ground: 0.62 },
  mast: { sky: "#8fdcf7", floor: "#4fb3e0", ground: 0.9 },
  cave: { sky: "#1d2b45", floor: "#2d3a52", ground: 0.8 },
} as const;
export type Place = keyof typeof places;

/**
 * Lay a place behind the action. The plate's ground line sits at `groundY`; `width` is its
 * size in world units. `drift` below 1 makes it lag the camera, which is what reads as distance.
 */
export function backdrop(c: Pen, stage: Stage, cast: Cast, place: Place, groundY: number, width: number, centre: number, drift = 1) {
  const { sky, floor, ground } = places[place],
    art = cast.art("stages/" + place),
    height = (width * 2) / 3,
    top = groundY - height * ground;
  c.fillStyle = sky;
  c.fillRect(stage.left, stage.top, stage.right - stage.left, stage.bottom - stage.top);
  c.fillStyle = floor;
  c.fillRect(stage.left, groundY, stage.right - stage.left, stage.bottom - groundY);
  if (!art) return;
  const x = centre + (stage.x - centre) * (1 - drift) - width / 2;
  // Mirrored copies either side cover ultra-wide windows without a seam.
  for (const side of [-1, 1]) {
    if (side < 0 ? stage.left >= x : stage.right <= x + width) continue;
    c.save();
    c.translate(side < 0 ? x : x + width * 2, top);
    c.scale(-1, 1);
    c.drawImage(art, 0, 0, width + 1, height);
    c.restore();
  }
  c.drawImage(art, x, top, width, height);
  // Tall phones see past the painting: carry its last row of pixels on, so nothing ends in a bare band.
  const wide = art.width,
    from = stage.left,
    span = stage.right - stage.left;
  if (top > stage.top) c.drawImage(art, wide * 0.3, 1, wide * 0.4, 1, from, stage.top, span, top - stage.top + 1);
  if (top + height < stage.bottom) c.drawImage(art, wide * 0.3, art.height - 2, wide * 0.4, 1, from, top + height - 1, span, stage.bottom - top - height + 1);
}
