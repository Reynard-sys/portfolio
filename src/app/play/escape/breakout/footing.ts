import type { Pen } from "../cel";
import type { Run } from "./run";
import type { Biome, Platform, Point } from "./world";

export type Surface = "wood" | "stone" | "iron" | "steel" | "ice" | "snow" | "moss";

export function surface(biome: Biome, p?: Platform): Surface {
  if (p?.kind === "ice" || p?.style === "crystal") return "ice";
  if (p?.kind === "lift" || p?.kind === "flip" || p?.style === "truss") return "iron";
  if (p?.kind === "crumble") return "stone";
  if (p?.style === "archBridge" || p?.style === "cantilever" || p?.style === "outcrop") {
    return biome === "beast" && p.style !== "archBridge" ? "moss" : "stone";
  }
  if (biome === "freezing") return "snow";
  if (biome === "beast") return "moss";
  if (biome === "dock" || biome === "gates" || biome === "newkama") return "wood";
  if (biome === "alert" || biome === "mirror") return "iron";
  return "stone";
}

type Mark = Point & {
  deck?: Platform;
  wall: number;
  power: number;
  material: Surface;
  at: number;
  direction: number;
};

const colors: Record<Surface, readonly [string, string]> = {
  wood: ["#ffdc95", "#b57446"],
  iron: ["#fff9d9", "#ffab55"],
  steel: ["#fff9d9", "#ffab55"],
  ice: ["#ecffff", "#73dafb"],
  snow: ["#f5fcff", "#b7dceb"],
  moss: ["#c4e3a3", "#587846"],
  stone: ["#f2ddbf", "#ae8f82"],
};
const LIFE = 0.32;

/** A push-off belongs to the last thing touched, even during coyote time. */
export class Footfalls {
  marks: Mark[] = [];
  floor?: Point & { w: number };
  wall?: Point;
  material: Surface = "stone";

  mark(g: Run, power: number, direction = 0, wall = 0) {
    const deck = wall ? undefined : g.on;
    const floor = this.floor;
    const x = wall ? this.wall?.x ?? g.x + wall * 16
      : floor ? Math.min(floor.x + floor.w, Math.max(floor.x, g.x - 9 * direction)) : g.x;
    const y = wall ? this.wall?.y ?? g.y - 24 : floor?.y ?? g.y;
    // Keep the contact on the same plank through platform interpolation.
    this.marks.push({
      x: x - (deck?.x ?? 0), y: y - (deck?.y ?? 0), deck, wall, direction,
      power, at: g.time, material: wall ? surface(g.zone.biome) : this.material,
    });
  }

  settle(now: number) {
    while (this.marks.length && now - this.marks[0].at >= LIFE) this.marks.shift();
  }
}

function spray(c: Pen, mark: Mark, age: number) {
  const { power, material, wall, direction, deck } = mark;
  const [light, dark] = colors[material];
  const t = age / LIFE, out = 1 - (1 - t) ** 3, fade = 1 - t * t;
  c.save();
  c.translate(mark.x + (deck?.x ?? 0), mark.y + (deck?.y ?? 0));
  if (wall) c.rotate(-wall * Math.PI / 2);
  c.scale(power, power);
  for (const side of [-1, 1]) {
    if (direction === side) continue;
    c.save();
    c.scale(side, 1);
    // A compressed curl peels away from the foot. Bare metal sheds sparks instead.
    if (material !== "iron" && material !== "steel") {
      c.save();
      c.translate(3 + out * 28, -t * t * 14);
      c.scale(0.4 + out * 0.7, fade * (0.4 + out * 0.8));
      c.globalAlpha = fade * 0.62;
      c.fillStyle = light;
      c.beginPath();
      c.moveTo(-24, 0);
      c.quadraticCurveTo(-7, -2, 1, -10);
      c.bezierCurveTo(4, -15, 11, -15, 12, -9);
      c.bezierCurveTo(20, -13, 24, -3, 16, -1);
      c.quadraticCurveTo(10, 0, -24, 0);
      c.fill();
      c.restore();
    }
    // Flakes turn edge-on as they fall. Iron streaks travel faster and die sooner.
    const spark = material === "iron" || material === "steel";
    for (let i = 0; i < 4; i++) {
      const u = t * (1 + i * 0.11);
      if (u >= 1) break;
      const lift = 52 + ((i * 31 + side * 9 + 17) % 71);
      const run = 26 + i * 17 + side * 4;
      c.save();
      c.translate(5 + u * run, -u * (1 - u) * lift);
      c.rotate(spark ? Math.atan2((2 * u - 1) * lift, run) : i + u * (i % 2 ? -6 : 4));
      c.globalAlpha = 1 - u * u;
      c.fillStyle = i % 2 ? dark : light;
      const r = spark ? 10 * (1 - u) : material === "wood" ? 5 : 3.5;
      const h = spark || material === "wood" ? 1.1 : 2.3;
      c.beginPath();
      c.moveTo(-r, 0);
      c.lineTo(r * 0.4, -h);
      c.lineTo(r, 0);
      c.lineTo(0, h);
      c.fill();
      c.restore();
    }
    c.restore();
  }
  c.restore();
}

export function drawFooting(c: Pen, g: Run, x: number, y: number, reduce: boolean) {
  // The hero already casts a contact shadow while standing. Extend it into the
  // air on real landings only, clipping the ellipse at either edge of the lip.
  const floor = g.shadow;
  if (floor && !g.onGround) {
    const near = 1 - Math.max(0, floor.y - y) / 210;
    const r = 12 + 16 * near;
    const l = Math.max(floor.x, x - r), right = Math.min(floor.x + floor.w, x + r);
    if (right > l && near > 0) {
      c.save();
      c.globalAlpha = 0.16 * near + 0.52 * near * near;
      c.fillStyle = "#090716";
      c.beginPath();
      c.ellipse((l + right) / 2, floor.y + 1, (right - l) / 2, 2.2 + 2 * near, 0, 0, 2 * Math.PI);
      c.fill();
      c.restore();
    }
  }
  if (!reduce) for (const m of g.footfalls.marks) spray(c, m, g.time - m.at);
}
