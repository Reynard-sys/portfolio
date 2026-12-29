import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { buildHexLantern } from "./foxCabin";
import { TAIL_AT, buildTailRing } from "./foxFigure";
import { turned } from "./foxHull";
import { DECK, MAST_X, PAINT, detail, sides } from "./foxLines";
import { YARD_TIPS, buildFoxRig } from "./foxRig";
import { Fittings, V, facing, patch } from "./goingMerry";
import { addCanvas, addFittings, addTails, foxPaints, partsOf, swayTails } from "./reynardShip";
import { createSurface } from "./surfaces";
import type { RenderTracker } from "./tracker";

/* ============================================================================
   ON BOARD THE FOX SHIP
   Her deck at walking scale, for scenes that stand on it: the same rail, rig
   and tails as the ship in the hero, with room for the crew.
   ============================================================================ */

const { sin, cos, PI, abs } = Math;
const plankCanvasCache = new Map<number, HTMLCanvasElement>();

/** Bow is +Z, the deck is y = 0 and the middle of the ship is the origin. */
export const DECK_HALF = 14;
export const DECK_BEAM = 4.1;
const RAIL = 0.98;
/** Size of the tails against the ship in the hero. */
const STERN = 1.5;
/** Opens the outer tails, or the mainsail would hide them. */
const TAIL_SPREAD = 0.45;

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
    const tones = ["#c07c46", "#b3713f", "#c78850", "#ab6a3a", "#bc7843", "#c4844c", "#a56536", "#b87440"];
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

/**
 * The deck, looking aft: mast at `mastZ`, then the tails over the stern.
 * `raise` lifts the rig, so there is headroom under the sail.
 */
export function createFoxDeck(
  tracker: RenderTracker,
  { mastZ, raise, onTextureReady }: { mastZ: number; raise: number; onTextureReady?: () => void }
) {
  const tier = getDetailTier();
  const group = new THREE.Group();
  group.name = "Fox ship, on deck";
  const paints = foxPaints(tracker);
  const add = partsOf(tracker, group);

  const map = paintPlanks(tracker);
  const floor = facing(
    patch(8, detail(56), (u, v) => {
      const z = (v * 2 - 1) * DECK_HALF;
      return V((u * 2 - 1) * deckEdge(z), 0, z);
    }),
    () => V(0, 1)
  );
  const { position, uv } = floor.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 3.4, position.getZ(i) / 9);
  add(
    "Deck",
    floor,
    createSurface(tracker, "wood", { map, bumpMap: map, bumpScale: 1.6, grain: "x", detailBump: 0.008, roughness: 0.62 })
  );

  const f = new Fittings();
  const glazing = new Fittings();
  const at = (a: number, y: number, side: number, out = 0) => {
    const z = DECK_HALF * cos(a);
    return V(side * (deckEdge(z) + out), y, z);
  };
  const steps = detail(56);
  for (const s of sides) {
    const line = (y: number, out = 0) => Array.from({ length: steps + 1 }, (_, i) => at((i / steps) * PI, y, s, out));
    const strake = (lo: number, hi: number, out: number, color: number) =>
      f.add(
        facing(patch(steps, 1, (u, v) => at(u * PI, hi + (lo - hi) * v, s, out)), (p) => V(p.x, 0)),
        color
      );
    // Topsides, wale and cap as on the ship in the hero
    strake(-2.6, -1.02, 0.02, PAINT.plum);
    strake(-0.86, -0.1, 0.03, PAINT.crimson);
    f.curve(line(-0.94, 0.03), PAINT.gold, 0.11, steps);
    f.curve(line(-0.48, 0.02), PAINT.crimsonDark, 0.028, steps);
    strake(-0.12, 0.16, 0.1, PAINT.cream);
    f.curve(line(0.16), PAINT.cream, 0.1, steps);
    f.curve(line(RAIL), PAINT.cream, 0.115, steps * 2);

    // Turned balusters at an even pitch, with a gold-capped newel every sixth
    const rail = new THREE.CatmullRomCurve3(line(0));
    const count = Math.round(rail.getLength() / 0.62);
    for (let i = 1; i < count; i++) {
      const p = rail.getPointAt(i / count);
      if (i % 6 === 0) {
        const up = (h: number) => p.clone().setY(h);
        f.rod(up(0.1), up(RAIL + 0.12), PAINT.cream, 0.15, 0.13, 16);
        f.rod(up(RAIL + 0.1), up(RAIL + 0.19), PAINT.gold, 0.17, 0.17, 18);
        f.ball(up(RAIL + 0.27), PAINT.gold, 0.125, 0.125, 0.125, 16);
      } else if (tier === "low") {
        f.rod(p.clone().setY(0.2), p.clone().setY(0.93), PAINT.cream, 0.08, 0.07, 5);
      } else {
        turned(f, p, PAINT.cream, [
          [0.105, 0.2], [0.105, 0.29], [0.07, 0.33], [0.058, 0.4], [0.092, 0.54],
          [0.08, 0.64], [0.05, 0.78], [0.095, 0.83], [0.095, 0.93],
        ], 8);
      }
    }
  }

  // Pin rail at the foot of the mast, and a coil of line on deck
  const pinZ = mastZ + 0.6;
  for (const s of sides) {
    f.rod(V(s * 0.75, 0, pinZ), V(s * 0.75, 0.82, pinZ), PAINT.teakDark, 0.07);
    f.ball(V(s * 0.75, 0.87, pinZ), PAINT.gold, 0.1);
  }
  f.rod(V(-0.95, 0.68, pinZ), V(0.95, 0.68, pinZ), PAINT.teakDark, 0.06);
  for (let i = -3; i <= 3; i++) f.rod(V(i * 0.24, 0.5, pinZ + 0.04), V(i * 0.24, 0.9, pinZ + 0.04), PAINT.teak, 0.026);
  for (let i = 0; i < 8; i++) {
    const [r, y] = i < 5 ? [0.52 - i * 0.085, 0.045] : [0.49 - (i - 5) * 0.085, 0.12];
    f.add(
      new THREE.TorusGeometry(r, 0.044, detail(8, 5), detail(24, 14)).rotateX(PI / 2).translate(-2.3, y, -3.5),
      i % 2 ? 0x8d6a48 : 0x7d5b3c
    );
  }

  // Her gold lanterns, one on each rail
  const lampZ = -0.3;
  const lamps = sides.map((s) => {
    const x = s * deckEdge(lampZ);
    f.rod(V(x, RAIL, lampZ), V(x, RAIL + 0.36, lampZ), PAINT.gold, 0.06, 0.045, 12);
    buildHexLantern(f, glazing, {
      cx: x, glassCenterY: RAIL + 0.66, cz: lampZ, glassH: 0.38, rBot: 0.13, rTop: 0.165, hanging: false,
    });
    return V(x, RAIL + 0.66, lampZ);
  });
  addFittings(add, paints, f, glazing);

  // Tails over the stern. The mast and the crew's card hide her cabin, so it is not built.
  // Bow is +X on the ship and +Z here.
  const stern = new THREE.Group();
  stern.scale.setScalar(STERN);
  stern.rotation.y = -PI / 2;
  stern.position.set(0, -DECK.aft * STERN, 0.5 - DECK_HALF - TAIL_AT.x * STERN);
  const addAft = partsOf(tracker, stern);
  buildTailRing(f);
  addFittings(addAft, paints, f, glazing);
  const tails = addTails(addAft, paints.paint);

  // The rig, turned a little so the sail is not seen dead square
  const rig = new THREE.Group();
  rig.rotation.y = -PI / 2 + 0.12;
  rig.position.set(0, raise, mastZ).sub(V(MAST_X, 0).applyEuler(rig.rotation));
  rig.updateMatrix();
  const toRig = rig.matrix.clone().invert();
  const onRail = (dz: number, y: number, side: number, out: number) =>
    V(side * (deckEdge(mastZ + dz) + out), y, mastZ + dz).applyMatrix4(toRig);
  buildFoxRig(f, true, {
    foot: -raise,
    shroud: (u, s) => onRail(-2.4 + u * 1.9, 0.95, s, 0.12),
    strap: (u, s) => onRail(-2.4 + u * 1.9, -0.4, s, 0.05),
    cleat: (s) => onRail(2.4, RAIL + 0.08, s, 0),
    quarter: (s) => onRail(-4.6, RAIL + 0.08, s, 0),
  });
  const addAloft = partsOf(tracker, rig);
  addFittings(addAloft, paints, f, glazing);
  const canvas = addCanvas(tracker, addAloft, onTextureReady);
  // Full sun on the white bones would pass the bloom threshold and fog the emblem
  (canvas.main.material as THREE.MeshStandardMaterial).color.setScalar(0.82);
  // Turned across the wind about the mast, so the emblem can be read from the deck
  const staff = new THREE.Group();
  staff.position.x = MAST_X;
  staff.rotation.y = -1.05;
  canvas.flag.position.x = -MAST_X;
  staff.add(canvas.flag);
  rig.add(staff);
  group.add(stern, rig);

  const lights = lamps.map((p) => {
    const light = new THREE.PointLight(0xffa53a, 0, 13, 1.7);
    light.position.copy(p);
    group.add(light);
    return light;
  });

  return {
    group,
    /** World position of a yard end: 0 port, 1 starboard. */
    yardarm: (i: number, out: THREE.Vector3) => rig.localToWorld(out.copy(YARD_TIPS[i])),
    /** Fills the sail, flies the flag and sways the tails. */
    update(time: number) {
      const fill = 1 + 0.045 * sin(time * 0.9) + 0.02 * sin(time * 2.3 + 1);
      canvas.main.scale.x = fill;
      canvas.main.position.x = MAST_X * (1 - fill);
      canvas.fly(time);
      swayTails(tails, time, TAIL_SPREAD);
    },
    setNight(night: number, flicker = 1) {
      paints.glass.emissiveIntensity = 0.35 + night * 3.25 * flicker;
      canvas.setNight(night);
      lights.forEach((l) => (l.intensity = night * 17 * flicker));
    },
  };
}
