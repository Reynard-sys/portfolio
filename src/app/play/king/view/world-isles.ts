import * as THREE from "three";
import type { IsleModel } from "../sim/types";
import { shade, type Shaded } from "./world-mesh";

/** Tip of a flagpole in model units and how wide its flag may be. */
export type Pole = { x: number; y: number; z: number; w: number };
type BakedIsle = Shaded & { poles: Pole[] };

async function unzip(res: Response) {
  const raw = await res.arrayBuffer();
  const sig = new Uint8Array(raw, 0, 2);
  // Some servers unpack gzip on the way out
  if (sig[0] !== 0x1f || sig[1] !== 0x8b) return raw;
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

/** Reads a file made by scripts/bake-isles.mjs. */
function decodeIsle(buffer: ArrayBuffer): BakedIsle {
  const v = new DataView(buffer);
  if (v.getUint32(0, true) !== 0x4b495345) throw new Error("Not an island file");
  const nv = v.getUint32(4, true);
  const nt = v.getUint32(8, true);
  const np = v.getUint32(12, true);
  const box = Array.from({ length: 6 }, (_, i) => v.getFloat32(16 + i * 4, true));
  const runs = Array.from({ length: 6 }, (_, i) => v.getUint32(40 + i * 4, true));
  const poles = Array.from({ length: v.getUint32(64, true) }, (_, i) => {
    const [x, y, z, w] = [0, 1, 2, 3].map((k) => v.getFloat32(68 + i * 16 + k * 4, true));
    return { x, y, z, w };
  });
  const bytes = new Uint8Array(buffer);
  let at = 68 + poles.length * 16;
  const c = new THREE.Color();
  const palette = new Float32Array(np * 4);
  for (let i = 0; i < np; i++, at += 4) {
    c.setRGB(bytes[at] / 255, bytes[at + 1] / 255, bytes[at + 2] / 255, THREE.SRGBColorSpace);
    palette.set([c.r, c.g, c.b, bytes[at + 3]], i * 4);
  }
  // 16-bit numbers are stored as all low bytes, then all high bytes
  const words = (n: number) => {
    const out = new Uint16Array(n);
    for (let i = 0; i < n; i++) out[i] = bytes[at + i] | (bytes[at + n + i] << 8);
    at += n * 2;
    return out;
  };
  const position = new Float32Array(nv * 3);
  for (let a = 0; a < 3; a++) {
    const d = words(nv);
    let u = 0;
    for (let i = 0; i < nv; i++) {
      u += (d[i] >> 1) ^ -(d[i] & 1);
      position[i * 3 + a] = box[a] + (u / 16383) * (box[a + 3] - box[a]);
    }
  }
  const codes = words(nt * 3);
  const index = new Uint32Array(nt * 3);
  let high = 0;
  for (let i = 0; i < codes.length; i++) index[i] = codes[i] ? high - codes[i] : high++;
  const color = new Float32Array(nt * 3);
  const fx = new Uint8Array(nt);
  const crease = new Uint8Array(nt);
  let t = 0;
  runs.forEach((n, r) => {
    for (let i = 0; i < n; i++, t++) {
      const p = bytes[at + t] * 4;
      color[t * 3] = palette[p];
      color[t * 3 + 1] = palette[p + 1];
      color[t * 3 + 2] = palette[p + 2];
      fx[t] = palette[p + 3];
      crease[t] = r % 3;
    }
  });
  return { ...shade({ position, index, color, fx, crease, inked: runs[0] + runs[1] + runs[2] }), poles };
}

export async function loadIsle(id: IsleModel, signal?: AbortSignal) {
  const res = await fetch(`/arcade/king/isles/${id}.bin`, { signal });
  if (!res.ok) throw new Error(`${id}: ${res.status}`);
  return decodeIsle(await unzip(res));
}
