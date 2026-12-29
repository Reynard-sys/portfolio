import * as THREE from "three";
import { Fittings, V } from "@/lib/render3d/goingMerry";
import { buildFoxCabin } from "@/lib/render3d/foxCabin";
import { TAIL_AT, bellAt, buildBell, buildTailRing, dressFox, foxFigure, foxTails } from "@/lib/render3d/foxFigure";
import { buildFoxHull } from "@/lib/render3d/foxHull";
import { BAND, MAST_X, PAINT, hullPoint, sides } from "@/lib/render3d/foxLines";
import { buildFoxRig } from "@/lib/render3d/foxRig";
import { CELL } from "./ship-atlas";
import { resample, type Kit } from "./ship-kit";
import { weld } from "./ship-merry";

/**
 * Brings the site's own fox ship into the fleet for Captain Reynard. The fleet measures ten units
 * at the waterline: she is let out to that, her rig is cut short so it covers less of the sea, and
 * the fox grows a little so its face reads from the camera above.
 */
const SCALE = 1.1, FOX = 1.16;
type Part = "hull" | "glass" | "rig" | "fox";

function fit(g: THREE.BufferGeometry, part: Part) {
  if (part === "fox") return g.translate(-4.1, -1.5, 0).scale(FOX, FOX, FOX).translate(4.1, 1.5, 0).scale(SCALE, SCALE, SCALE);
  const p = g.attributes.position;
  if (part === "rig") for (let i = 0; i < p.count; i++) p.setY(i, rigY(p.getY(i)));
  return g.scale(SCALE, SCALE, SCALE);
}
const rigY = (y: number) => (y > 3 ? 3 + (y - 3) * 0.68 : y);

// Takes each piece before the close-up merges it. Ropes, plank seams and small fittings are under a
// pixel wide in play.
class ArcadeFittings extends Fittings {
  constructor(private kit: Kit, private part: Part) {
    super();
  }
  override rod(a: THREE.Vector3, b: THREE.Vector3, color: number, r: number, end = r) {
    if (color === PAINT.rope || r < 0.045) return;
    super.rod(a, b, color, r, end, r > 0.3 ? 14 : r > 0.1 ? 8 : 5);
  }
  override ball(p: THREE.Vector3, color: number, x: number, y = x, z = x) {
    super.ball(p, color, x, y, z, x > 0.2 ? 12 : 6);
  }
  override curve(points: THREE.Vector3[], color: number, radius: number, segments = 24) {
    if (radius < 0.045 && this.part !== "fox") return;
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.ceil(segments / (this.part === "fox" ? 2.5 : 3)), Math.max(radius, 0.03), 4), color);
  }
  override add(source: THREE.BufferGeometry, color: number) {
    let g = source;
    if (color === PAINT.rope) return source.dispose();
    if (source instanceof THREE.PlaneGeometry) {
      const { widthSegments: w, heightSegments: h } = source.parameters;
      g = resample(source, Math.min(w, 18), Math.min(h, 5));
      // Some patches were turned outwards by facing()
      if (source.index!.getX(0) !== 0) {
        const index = g.index!;
        for (let i = 0; i < index.count; i += 3) {
          const a = index.getX(i);
          index.setX(i, index.getX(i + 1));
          index.setX(i + 1, a);
        }
      }
      g.computeVertexNormals();
      source.dispose();
    }
    g.computeBoundingBox();
    const box = g.boundingBox!, size = box.getSize(V(0, 0));
    const [, middle, long] = [size.x, size.y, size.z].sort((a, b) => a - b);
    if (box.max.y < -0.4 || (this.part !== "fox" && (long < 0.24 || (middle < 0.09 && long < 1.2)))) return g.dispose();
    // Turned posts, rings and barrels are far rounder than the game can show
    if (!(source instanceof THREE.PlaneGeometry || source instanceof THREE.TubeGeometry) && g.index!.count > 180) {
      const round = g;
      g = weld(round.attributes.position as THREE.BufferAttribute, round.index!.array, Math.max(0.065, middle * 0.21));
      round.dispose();
      if (!g.index!.count) return g.dispose();
    }
    // The sail brings its own yard, which has to swing with it
    if (this.part === "rig" && box.min.y > 7.6 && box.max.y < 8.8) return g.dispose();
    this.kit.add(fit(g, this.part), color, {
      heat: this.part === "glass" ? 2 : 0,
      line: this.part === "glass" ? 0 : long > 1.3 ? 0.75 : long > 0.55 ? 0.35 : 0,
    });
  }
}

export function addReynard(kit: Kit) {
  const hull = new ArcadeFittings(kit, "hull"), glass = new ArcadeFittings(kit, "glass");
  buildFoxHull(hull, glass);
  buildFoxCabin(hull, glass);
  buildTailRing(hull);
  // Guns in her ports: the muzzles heat up before she fires
  const f = (BAND.gold + BAND.crimson) / 2;
  for (const side of sides) for (const s of [-0.52, -0.2, 0.12, 0.42])
    kit.cannon(hullPoint(s, f, side).multiplyScalar(SCALE), V(0, 0.08, side), 0.17, 0.62, PAINT.iron, PAINT.gold);

  dressFox(new ArcadeFittings(kit, "fox"));
  const chime = new Fittings();
  buildBell(chime);
  const bell = chime.bake();
  bell.translate(...bellAt().toArray());
  kit.add(fit(bell, "fox"), PAINT.gold, { line: 0.4 });
  kit.painted(fit(foxFigure(0.19), "fox"), { line: 0.9 });
  for (const tail of foxTails(0.32)) kit.painted(tail.translate(TAIL_AT.x, TAIL_AT.y, 0).scale(SCALE, SCALE, SCALE), { line: 0.9 });

  buildFoxRig(new ArcadeFittings(kit, "rig"), false);
  // The site's sail hangs too steeply for a camera overhead: lead the foot so his emblem faces the sky
  kit.sail(MAST_X * SCALE, rigY(8.2) * SCALE, 3.7, 3.35, CELL.fox, { belly: 0.55, rake: 2.1, yard: PAINT.mast });
  kit.flag(MAST_X * SCALE, rigY(10.85) * SCALE, 2.5, 1.2, CELL.foxFlag, 0xffffff, 0.45);
}
