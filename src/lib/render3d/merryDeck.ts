import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { Fittings, V, facing, iron, merryPaints, oak, patch, pine, white } from "./goingMerry";
import { createSurface } from "./surfaces";
import type { RenderTracker } from "./tracker";

const { sin, cos, PI, abs } = Math;
const plankCanvasCache = new Map<number, HTMLCanvasElement>();

/** Bow is +Z, the deck is y = 0 and the middle of the ship is the origin. */
export const DECK_HALF = 14;
export const DECK_BEAM = 4.1;
const RAIL = 0.98;

/** Half the width of the deck at `z`. */
export function deckEdge(z: number): number {
  return DECK_BEAM * Math.sqrt(Math.max(0, 1 - abs(z / DECK_HALF) ** 2.6));
}

/** Oak planks with caulked seams, staggered ends and iron nails. */
function paintPlanks(tracker: RenderTracker) {
  const tier = getDetailTier();
  const size = tier === "high" ? 1024 : 512;
  let canvas = plankCanvasCache.get(size);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(size / 1024, size / 1024);
    const tones = ["#cf9458", "#c4884e", "#d79e63", "#bd8049", "#ca8f55", "#d2985c", "#b97c46", "#c88b51"];
    const w = 128;
    for (let i = 0; i < 8; i++) {
      const seam = (i * 389) % 1024;
      [seam, seam + 512].forEach((y, end) => {
        ctx.fillStyle = tones[(i * 3 + end * 5) % 8];
        ctx.fillRect(i * w, y % 1024, w, 512);
        if (y % 1024 > 512) ctx.fillRect(i * w, 0, w, (y % 1024) - 512);
      });
      ctx.fillStyle = "rgba(48,24,12,.8)";
      ctx.fillRect(i * w, 0, 5, 1024);
      for (const y of [seam, (seam + 512) % 1024]) {
        ctx.fillStyle = "rgba(48,24,12,.8)";
        ctx.fillRect(i * w, y, w, 5);
        ctx.fillStyle = "rgba(40,28,26,.85)";
        for (const [dx, dy] of [[34, 26], [98, 26], [34, -20], [98, -20]]) {
          ctx.beginPath();
          ctx.arc(i * w + dx, (y + dy + 1024) % 1024, 5, 0, PI * 2);
          ctx.fill();
        }
      }
    }
    plankCanvasCache.set(size, canvas);
  }
  const map = tracker.trackTex(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = tier === "low" ? 2 : 4;
  return map;
}

/** The Merry's deck at walking scale, railed in the same white as the ship in the hero. */
export function createMerryDeck(tracker: RenderTracker) {
  const tier = getDetailTier();
  const group = new THREE.Group();
  const map = paintPlanks(tracker);
  const deckRows = tier === "high" ? 56 : tier === "medium" ? 36 : 24;
  const floor = tracker.trackGeo(
    facing(
      patch(8, deckRows, (u, v) => {
        const z = (v * 2 - 1) * DECK_HALF;
        return V((u * 2 - 1) * deckEdge(z), 0, z);
      }),
      () => V(0, 1)
    )
  );
  const { position, uv } = floor.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 3.4, position.getZ(i) / 9);
  group.add(
    new THREE.Mesh(
      floor,
      createSurface(tracker, "wood", { map, bumpMap: map, bumpScale: 1.6, grain: "x", detailBump: 0.008, roughness: 0.62 })
    )
  );

  const f = new Fittings();
  const at = (a: number, y: number, side: number, out = 0) => {
    const z = DECK_HALF * cos(a);
    return V(side * (deckEdge(z) + out), y, z);
  };
  const STEPS = tier === "high" ? 56 : tier === "medium" ? 40 : 28;
  const railSegs = Math.round(STEPS * 1.5);
  for (const s of [-1, 1]) {
    const line = (y: number, out = 0) =>
      Array.from({ length: STEPS + 1 }, (_, i) => at((i / STEPS) * PI, y, s, out));
    const plank = (lo: number, hi: number, out: number, color: number) =>
      f.add(
        facing(patch(STEPS, 1, (u, v) => at(u * PI, hi + (lo - hi) * v, s, out)), (p) => V(p.x, 0)),
        color
      );
    // Hull side, black gun strake and white sill, as on the hero's ship
    plank(-2.6, -0.62, 0.02, 0xb87347);
    plank(-0.62, -0.12, 0.05, 0x211a24);
    plank(-0.14, 0.16, 0.09, white);
    f.curve(line(0.16), white, 0.085, railSegs);
    f.curve(line(RAIL), white, 0.095, railSegs);
    f.curve(line(0.62), white, 0.042, railSegs);
    for (let i = 1; i < 34; i++) {
      const a = (i / 34) * PI;
      f.rod(at(a, 0.1, s), at(a, RAIL, s), white, 0.05);
      if (i % 4 === 0) {
        f.rod(at(a, 0.1, s), at(a, RAIL + 0.1, s), white, 0.1, 0.09, 12);
        f.ball(at(a, RAIL + 0.2, s), white, 0.13, 0.13, 0.13, 14);
      }
    }
  }

  // Pin rail at the foot of the mast
  for (const s of [-1, 1]) {
    f.rod(V(s * 0.75, 0, -6.4), V(s * 0.75, 0.82, -6.4), pine, 0.07);
    f.ball(V(s * 0.75, 0.86, -6.4), pine, 0.1);
  }
  f.rod(V(-0.95, 0.68, -6.4), V(0.95, 0.68, -6.4), pine, 0.06);
  for (let i = -3; i <= 3; i++) f.rod(V(i * 0.24, 0.5, -6.36), V(i * 0.24, 0.9, -6.36), oak, 0.026);
  // Two coils of line, laid flat
  const torusRad = tier === "high" ? 8 : tier === "medium" ? 6 : 5;
  const torusTub = tier === "high" ? 24 : tier === "medium" ? 18 : 14;
  for (let i = 0; i < 8; i++) {
    const [r, y] = i < 5 ? [0.52 - i * 0.085, 0.045] : [0.49 - (i - 5) * 0.085, 0.12];
    f.add(new THREE.TorusGeometry(r, 0.044, torusRad, torusTub).rotateX(PI / 2).translate(-2.3, y, -3.5), i % 2 ? 0x8d6a48 : 0x7d5b3c);
  }

  // Lanterns on the rail
  const glow = new Fittings();
  const lamps = [-1, 1].map((s) => {
    const z = -0.3;
    const x = s * deckEdge(z);
    f.rod(V(x, RAIL, z), V(x, RAIL + 0.42, z), iron, 0.035);
    f.rod(V(x, RAIL + 0.42, z), V(x, RAIL + 0.48, z), iron, 0.17, 0.17, 14);
    f.rod(V(x, RAIL + 0.86, z), V(x, RAIL + 1.02, z), iron, 0.2, 0.05, 14);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      const p = (y: number) => V(x + 0.15 * cos(a), y, z + 0.15 * sin(a));
      f.rod(p(RAIL + 0.46), p(RAIL + 0.88), iron, 0.014);
    }
    glow.rod(V(x, RAIL + 0.49, z), V(x, RAIL + 0.85, z), white, 0.12, 0.12, 14);
    return V(x, RAIL + 0.68, z);
  });

  const { wood, paint } = merryPaints(tracker);
  group.add(new THREE.Mesh(tracker.trackGeo(f.bake((tint) => tint === white)), paint));
  group.add(new THREE.Mesh(tracker.trackGeo(f.bake()), wood));
  const flame = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa53a, roughness: 0.4 })
  );
  group.add(new THREE.Mesh(tracker.trackGeo(glow.bake()), flame));
  const lights = lamps.map((p) => {
    const light = new THREE.PointLight(0xffa53a, 0, 13, 1.7);
    light.position.copy(p);
    group.add(light);
    return light;
  });

  return {
    group,
    setNight(night: number, flicker = 1) {
      flame.emissiveIntensity = 0.15 + night * 3.4 * flicker;
      lights.forEach((l) => (l.intensity = night * 17 * flicker));
    },
  };
}
