import * as THREE from "three";

/** Unit mesa with ledges and gullies, scaled per instance. */
export function createCliffGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.62, 1.05, 1, 128, 56);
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
    tint.set([shade * 1.06, shade, shade * 0.96], i * 3);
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
export function createCloudPuffGeometry(seed = 1): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 12);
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
    lobes.forEach((l) => {
      const d = Math.max(0, v.dot(l) - 0.78) / 0.22;
      bump = Math.max(bump, Math.sqrt(d));
      if (d > 0) normal.addScaledVector(n.copy(v).sub(l), 1.1 * d);
    });
    normal.normalize();
    const k = 0.84 + bump * 0.24;
    pos.setXYZ(i, v.x * k, v.y * k * (v.y < 0 ? 0.55 : 1), v.z * k);
    normals.set([normal.x, normal.y, normal.z], i * 3);
  }
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  return geo;
}
