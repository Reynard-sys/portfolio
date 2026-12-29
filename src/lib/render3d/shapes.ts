import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";

/** Unit mesa with ledges and gullies, scaled per instance. */
export function createCliffGeometry(): THREE.BufferGeometry {
  const tier = getDetailTier();
  const radial = tier === "high" ? 96 : tier === "medium" ? 64 : 44;
  const height = tier === "high" ? 40 : tier === "medium" ? 28 : 18;
  const geo = new THREE.CylinderGeometry(0.62, 1.05, 1, radial, height);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  // Sedimentary strata, darker in the gullies
  const tint = new Float32Array(pos.count * 3).fill(1);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = Math.hypot(v.x, v.z);
    if (r < 1e-3) continue;
    const a = Math.atan2(v.z, v.x);
    const h = v.y + 0.5;
    const gully =
      Math.abs(Math.sin(a * 5 + Math.sin(a * 2) * 1.4)) * 0.13 +
      Math.abs(Math.sin(a * 13 + h * 1.6)) * 0.055 +
      Math.sin(a * 3 + 0.7) * 0.09;
    const ledge = (Math.floor(h * 6) / 6 - h) * 0.32;
    const k = (1 + gully - 0.1 + ledge) * (h > 0.995 ? 0.94 : 1);
    const warp = h + Math.sin(a * 4) * 0.012 + Math.sin(a * 11) * 0.006;
    const band =
      Math.sin(warp * 46) * 0.1 +
      Math.sin(warp * 21 + 1.3) * 0.13 +
      Math.sin(warp * 97) * 0.05;
    const shade = 0.86 + band - (0.2 - gully) * 0.5;
    const o = i * 3;
    tint[o] = shade * 1.06;
    tint[o + 1] = shade;
    tint[o + 2] = shade * 0.96;
    pos.setXYZ(
      i,
      v.x * k,
      v.y + (h > 0.9 ? Math.sin(a * 7) * 0.02 : 0),
      v.z * k
    );
  }
  geo.setAttribute("color", new THREE.BufferAttribute(tint, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Soft cumulus lump: overlapping spherical lobes pushed out of one sphere. */
export function createCloudPuffGeometry(seed = 1, fine?: number): THREE.BufferGeometry {
  const tier = getDetailTier();
  const detail = fine ?? (tier === "high" ? 8 : tier === "medium" ? 6 : 4);
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const lobes = Array.from({ length: 18 }, (_, i) => {
    const y = 1 - (i / 17) * 1.5;
    const a = i * 2.39996 + seed;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const normals = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let bump = 0;
    normal.copy(v);
    for (let j = 0; j < lobes.length; j++) {
      const l = lobes[j];
      const d = Math.max(0, v.dot(l) - 0.78) / 0.22;
      if (d > 0) {
        const s = Math.sqrt(d);
        if (s > bump) bump = s;
        normal.addScaledVector(n.copy(v).sub(l), 1.1 * d);
      }
    }
    normal.normalize();
    const k = 0.84 + bump * 0.24;
    pos.setXYZ(i, v.x * k, v.y * k * (v.y < 0 ? 0.55 : 1), v.z * k);
    const o = i * 3;
    normals[o] = normal.x;
    normals[o + 1] = normal.y;
    normals[o + 2] = normal.z;
  }
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  return geo;
}
