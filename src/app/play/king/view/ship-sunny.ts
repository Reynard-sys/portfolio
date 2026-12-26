import * as THREE from "three";
import { Fittings, V, pine, rope } from "@/lib/render3d/goingMerry";
import { buildSunnyDeck } from "@/lib/render3d/sunnyDeck";
import { buildSunnyHull, red } from "@/lib/render3d/sunnyHull";
import { buildLion } from "@/lib/render3d/sunnyLion";
import { aft, fore, sunnyMasts, sunnySails } from "@/lib/render3d/sunnyRig";
import { CELL, type Cell } from "./ship-atlas";
import { resample, type Kit } from "./ship-kit";

// The arcade fleet measures ten units at the waterline. Shorten the rig so it
// doesn't cover nearby hazards and tip the lion toward the overhead camera.
const scale = 0.84;
function fit(g: THREE.BufferGeometry, lion = false) {
  if (lion) g.translate(-4.91, -2.77, 0).scale(1.14, 1.14, 1.14).rotateZ(0.34).translate(5.02, 3, 0);
  g.scale(scale, 0.74, 0.9);
  return g;
}

// Collect each piece before the portfolio model merges it. Small fittings are
// below a pixel in play. Retain the hull outlines and the lion's face.
class ArcadeFittings extends Fittings {
  constructor(private kit: Kit, private part: "hull" | "lion" | "glass" | "rig") {
    super();
  }
  override rod(a: THREE.Vector3, b: THREE.Vector3, color: number, r: number, end = r) {
    if (color === rope || r < 0.044 || (r < 0.075 && a.distanceTo(b) < 0.63)) return;
    super.rod(a, b, color, r, end, r > 0.7 ? 32 : r > 0.3 ? 16 : r > 0.1 ? 12 : 6);
  }
  override ball(p: THREE.Vector3, color: number, x: number, y = x, z = x) {
    if (this.part !== "lion" && x < 0.13) return;
    super.ball(p, color, x, y, z, x > 0.7 ? 26 : x > 0.26 ? 12 : 6);
  }
  override curve(points: THREE.Vector3[], color: number, radius: number, segments = 24) {
    if (radius < 0.052 && this.part !== "lion") return;
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.ceil(segments / 3), radius, 4), color);
  }
  override add(source: THREE.BufferGeometry, color: number) {
    const lion = this.part === "lion";
    let g = source;
    if (source instanceof THREE.TorusGeometry) { source.dispose(); return; }
    if (source instanceof THREE.PlaneGeometry) {
      const { widthSegments: w, heightSegments: h } = source.parameters;
      g = resample(source, Math.min(w, lion ? 12 : 16), Math.min(h, lion ? 6 : 4));
      // Some port/starboard patches were turned outwards by facing().
      if (source.index!.getX(0) !== 0) {
        const idx = g.index!;
        for (let i = 0; i < idx.count; i += 3) {
          const a = idx.getX(i);
          idx.setX(i, idx.getX(i + 1));
          idx.setX(i + 1, a);
        }
      }
      g.computeVertexNormals();
      source.dispose();
    }
    g.computeBoundingBox();
    const box = g.boundingBox!;
    const size = box.getSize(V(0, 0));
    const long = Math.max(size.x, size.y, size.z);
    if (box.max.y < -0.38 || (!lion && long < 0.25)) { g.dispose(); return; }
    const yard = this.part === "rig" && color === pine && size.z > 5;
    const mast = yard ? (box.min.x > -1 ? fore : aft) * scale : undefined;
    this.kit.add(fit(g, lion), this.part === "glass" ? 0x45cdeb : color, {
      mast, line: long > 1.3 ? 0.72 : long > 0.56 ? 0.35 : 0,
    });
  }
}

export function addSunny(kit: Kit) {
  const hull = new ArcadeFittings(kit, "hull");
  buildSunnyHull(hull);
  buildSunnyDeck(hull, new ArcadeFittings(kit, "glass"));
  buildLion(new ArcadeFittings(kit, "lion"));
  const rig = new ArcadeFittings(kit, "rig");
  sunnyMasts(rig);
  const { main, top, stripes } = sunnySails(rig);
  const sheet = (source: THREE.BufferGeometry, cell: Cell, tint: number, mast?: number) => {
    const g = fit(resample(source, mast === undefined ? 2 : 14, 7));
    g.computeVertexNormals();
    kit.sheet(g, cell, mast, tint);
    g.dispose();
    source.dispose();
  };
  sheet(main, CELL.main, 0xfff7e2, fore * scale);
  sheet(top, CELL.white, 0xfff7e2, aft * scale);
  stripes.forEach((stripe, i) => sheet(stripe, CELL.white, i % 2 ? 0x432331 : red));
  kit.flag(fore * scale, 10.91 * 0.74, 1.51, 0.83, CELL.pennant);
  kit.flag(aft * scale, 12.84 * 0.74, 1.51, 0.83, CELL.pennant);
}
