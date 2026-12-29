import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { Fittings, V, facing, patch } from "./goingMerry";
import { DECK_BEAM, DECK_HALF, deckEdge } from "./merryDeck";
import { createSurface } from "./surfaces";
import type { RenderTracker } from "./tracker";

const { sin, cos, PI, max } = Math;
const { lerp, clamp, smoothstep } = THREE.MathUtils;

/* Palette matching Captain Reynard's Fox Ship in King of the Seas (ship-models.ts) */
const KEEL = 0x15101d;
const CRIMSON = 0xb3152b;
const CRIMSON_DARK = 0x7d0d22;
const GOLD = 0xf7b51e;
const BLACK = 0x231a2e;
const DECK = 0x8a5233;
const DECK_SEAM = 0x5c341f;
const FUR = 0xe5592b;
const FUR_DEEP = 0xc9421c;
const BONE = 0xfff1dc;
const MAST = 0x3a2430;
const IRON = 0x35303f;
const ROPE = 0x4b3228;
const LANTERN_FRAME = 0xb97a1c;
const GLOW_AMBER = 0xffb52e;
const GLOW_ORANGE = 0xff9a2a;
const GLOW_GOLD = 0xffd84a;

const HALF_LENGTH = 4.7;
const HALF_BEAM = 1.65;
const SIDES = [-1, 1] as const;

const CUSTOM_JOLLY_ROGER_SRC = "/images/player-one/flag-hat.webp?v=2";

function tierScale(): number {
  const tier = getDetailTier();
  return tier === "high" ? 1 : tier === "medium" ? 0.72 : 0.52;
}

function seg(n: number, min = 4): number {
  return Math.max(min, Math.round(n * tierScale()));
}

/** Hull sheer curve: high stern (2.2), dipped waist (1.15), rising bow (1.75). */
function sheer(t: number): number {
  return t < 0.45
    ? lerp(2.2, 1.15, smoothstep(t, 0.05, 0.42))
    : lerp(1.15, 1.75, smoothstep(t, 0.5, 1));
}

/** Surface point of the Reynard hull: t = 0 (stern) to 1 (bow), f = 0 (keel) to 1 (rail). */
function hullPoint(t: number, f: number, side: number, out = 0): THREE.Vector3 {
  const shoulder = 0.5;
  const w =
    t < shoulder
      ? lerp(0.82, 1, sin((t / shoulder) * PI * 0.5))
      : max(0, 1 - ((t - shoulder) / (1 - shoulder)) ** 2) ** 0.8;
  const y = lerp(-1.15, sheer(t), f);
  const flare = lerp(0.66, 1, smoothstep(f, 0, 0.8));
  const lean = 1.4 * (f - 0.45) * clamp((t - 0.55) / 0.45, 0, 1) ** 2;
  const aft = -0.35 * f * clamp((0.2 - t) / 0.2, 0, 1);
  return V(-5 + t * 9.4 + lean + aft, y, (w * flare * HALF_BEAM + (w > 0 ? out : 0)) * side);
}

function deckHeight(t: number): number {
  return sheer(t) - 0.32;
}

/* ============================================================================
   CUSTOM JOLLY ROGER SAIL & FLAG TEXTURES
   Paints the project's customized Jolly Roger (flag-hat.webp) onto crimson
   tattered sails and the dark plum-black swallowtail flag.
   ============================================================================ */

type FoxClothKind = "sail" | "flag" | "deckSail";

const foxCanvasCache = new Map<string, HTMLCanvasElement>();
const waitingTextures = new Set<THREE.CanvasTexture>();
const waitingCanvases = new Map<
  string,
  { canvas: HTMLCanvasElement; kind: FoxClothKind; size: number }
>();
const readyCallbacks = new Set<() => void>();

let rogerImg: HTMLImageElement | null = null;
let rogerReady = false;

function drawClothBase(ctx: CanvasRenderingContext2D, kind: FoxClothKind, size: number) {
  ctx.save();
  ctx.setTransform(size / 512, 0, 0, size / 512, 0, 0);
  if (kind === "flag") {
    ctx.fillStyle = "#1d1424";
    ctx.fillRect(0, 0, 512, 512);
  } else {
    ctx.fillStyle = "#c4172c";
    ctx.fillRect(0, 0, 512, 512);
    // Subtle vertical canvas panel seams & stitched hem
    ctx.fillStyle = "#8e0f27";
    for (let i = 1; i < 6; i++) {
      ctx.fillRect((512 / 6) * i - 2, 0, 4, 512);
    }
    ctx.strokeStyle = "rgba(42, 13, 28, 0.38)";
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 504);
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "rgba(25, 8, 18, 0.14)");
    grad.addColorStop(0.24, "rgba(0, 0, 0, 0)");
    grad.addColorStop(0.84, "rgba(0, 0, 0, 0)");
    grad.addColorStop(1, "rgba(25, 8, 18, 0.24)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  ctx.restore();
}

function paintCustomRogerOnCloth(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  kind: FoxClothKind,
  size: number
) {
  drawClothBase(ctx, kind, size);

  ctx.save();
  ctx.setTransform(size / 512, 0, 0, size / 512, 0, 0);
  const aspect = (img.naturalWidth || 880) / (img.naturalHeight || 678);

  if (kind === "flag") {
    // Swallowtail flag is wide (~2.55 x 1.2), shifted slightly toward hoist so the fork stays clean
    const uvStretch = 2.05 / 1.15;
    const drawW = 310;
    const drawH = drawW / (aspect / uvStretch);
    ctx.drawImage(img, 222 - drawW / 2, 254 - drawH / 2, drawW, drawH);
  } else if (kind === "deckSail") {
    // Walking-scale main sail on /crew (width ~8.36, drop ~5.47 -> aspect ~1.53)
    const uvStretch = 1.96 / 1.3;
    const drawW = 375;
    const drawH = drawW / (aspect / uvStretch);
    ctx.drawImage(img, 256 - drawW / 2, 250 - drawH / 2, drawW, drawH);
  } else {
    // Three-masted square sails (width ~4.5-5.3, drop ~3.0-3.35 -> aspect ~1.52)
    const uvStretch = 1.54;
    const drawW = 368;
    const drawH = drawW / (aspect / uvStretch);
    ctx.drawImage(img, 256 - drawW / 2, 244 - drawH / 2, drawW, drawH);
  }
  ctx.restore();

  if (kind !== "flag") {
    // Subtle translucent seam lines over the painted emblem so it reads as painted cloth
    ctx.save();
    ctx.setTransform(size / 512, 0, 0, size / 512, 0, 0);
    ctx.fillStyle = "rgba(62, 12, 22, 0.16)";
    for (let i = 1; i < 6; i++) {
      ctx.fillRect((512 / 6) * i - 1.5, 0, 3, 512);
    }
    ctx.restore();
  }
}

function ensureRogerLoaded() {
  if (typeof window === "undefined" || rogerImg) return;
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    rogerReady = true;
    for (const { canvas, kind, size } of waitingCanvases.values()) {
      const ctx = canvas.getContext("2d");
      if (ctx) paintCustomRogerOnCloth(ctx, img, kind, size);
    }
    waitingCanvases.clear();
    for (const tex of waitingTextures) {
      tex.needsUpdate = true;
    }
    waitingTextures.clear();
    for (const cb of readyCallbacks) cb();
    readyCallbacks.clear();
  };
  img.src = CUSTOM_JOLLY_ROGER_SRC;
  rogerImg = img;
}

function foxClothTexture(
  tracker: RenderTracker,
  kind: FoxClothKind,
  onReady?: () => void
): THREE.CanvasTexture {
  const tier = getDetailTier();
  const size = kind === "flag" ? (tier === "high" ? 512 : 256) : tier === "high" ? 1024 : 512;
  const key = `${kind}:${size}`;
  let canvas = foxCanvasCache.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ensureRogerLoaded();
    if (rogerReady && rogerImg) {
      paintCustomRogerOnCloth(ctx, rogerImg, kind, size);
    } else {
      drawClothBase(ctx, kind, size);
      waitingCanvases.set(key, { canvas, kind, size });
    }
    foxCanvasCache.set(key, canvas);
  }
  const map = tracker.trackTex(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = tier === "low" ? 2 : 4;
  if (!rogerReady) {
    waitingTextures.add(map);
    if (onReady) readyCallbacks.add(onReady);
  }
  return map;
}

/* ============================================================================
   HULL, STERN CASTLE, FOX FIGUREHEAD & RIGGING
   ============================================================================ */

function addHull(wood: Fittings, metal: Fittings, ironParts: Fittings) {
  const cols = seg(34, 18);
  const bands: [number, number, Fittings][] = [
    [0.46, KEEL, wood],
    [0.6, CRIMSON, wood],
    [0.7, GOLD, metal],
    [1.0, BLACK, wood],
  ];

  const outward = (side: number) => (p: THREE.Vector3) => V(p.x * 0.08, 0, side);
  let low = 0;
  for (const [high, color, target] of bands) {
    const from = low;
    const outset = color === GOLD ? 0.025 : 0;
    for (const side of SIDES) {
      target.add(
        facing(
          patch(cols, 3, (u, v) => hullPoint(u, lerp(high, from, v), side, outset)),
          outward(side)
        ),
        color
      );
    }
    // Stern transom plate for each band
    const a = hullPoint(0, from, -1);
    const b = hullPoint(0, from, 1);
    const c = hullPoint(0, high, 1);
    const d = hullPoint(0, high, -1);
    target.add(
      facing(
        patch(4, 2, (u, v) =>
          a.clone().lerp(b, u).lerp(d.clone().lerp(c, u), 1 - v)
        ),
        () => V(-1, 0, 0)
      ),
      color
    );
    low = high;
  }

  // Crimson gunwale rails, bulwark inner lining & mahogany deck
  const thick = 0.17;
  const inner = (t: number, side: number, drop: number) => {
    const p = hullPoint(t, 1, side);
    p.z = side * max(0, Math.abs(p.z) - thick);
    p.x -= smoothstep(t, 0.8, 1) * thick;
    p.y -= drop;
    return p;
  };
  for (const side of SIDES) {
    wood.add(
      facing(
        patch(cols, 2, (u, v) => {
          const p = hullPoint(u, lerp(1, 0.96, v), side, 0.075);
          if (v === 0) p.y += 0.07;
          return p;
        }),
        outward(side)
      ),
      CRIMSON
    );
    wood.add(
      facing(
        patch(cols, 1, (u, v) => {
          const outerP = hullPoint(u, 1, side, 0.075);
          outerP.y += 0.07;
          const innerP = inner(u, side, -0.07);
          return outerP.lerp(innerP, v);
        }),
        () => V(0, 1, 0)
      ),
      CRIMSON
    );
    wood.add(
      facing(
        patch(cols, 1, (u, v) => inner(u, side, lerp(-0.07, 0.32, v))),
        () => V(0, 0, -side)
      ),
      CRIMSON_DARK
    );
    wood.add(
      facing(
        patch(cols, 1, (u, v) => {
          const edge = inner(u, side, 0.32);
          return V(edge.x, edge.y, edge.z * (1 - v));
        }),
        () => V(0, 1, 0)
      ),
      DECK
    );
  }
  const sl = hullPoint(0, 1, -1, 0.075);
  const sr = hullPoint(0, 1, 1, 0.075);
  wood.box(V(sl.x + 0.06, sl.y + 0.03, 0), CRIMSON, 0.22, 0.2, sr.z - sl.z);

  const waistY = deckHeight(0.42) + 0.02;
  for (const z of [-0.95, -0.52, -0.1, 0.32, 0.74]) {
    wood.box(V(-0.3, waistY, z), DECK_SEAM, 4.4, 0.025, 0.04);
  }
  wood.box(V(0.45, waistY + 0.08, 0), DECK_SEAM, 1.05, 0.16, 1.0);
  for (const z of [-0.28, 0, 0.28]) {
    wood.box(V(0.45, waistY + 0.17, z), 0xb87643, 0.88, 0.035, 0.12);
  }

  // Seven broadside gun ports per side: crimson frames, dark iron barrels, gold muzzle rings
  const portCount = 7;
  for (const side of SIDES) {
    for (let i = 0; i < portCount; i++) {
      const t = lerp(0.26, 0.72, i / (portCount - 1));
      const p = hullPoint(t, 0.74, side, 0.02);
      wood.box(V(p.x, p.y, p.z), CRIMSON, 0.44, 0.44, 0.12);
      wood.box(V(p.x, p.y, p.z + side * 0.03), KEEL, 0.32, 0.32, 0.08);
      const dir = V(0, 0.08, side).normalize();
      const barrelStart = p.clone().addScaledVector(dir, -0.15);
      const barrelMid = p.clone().addScaledVector(dir, 0.48);
      const barrelEnd = p.clone().addScaledVector(dir, 0.62);
      ironParts.rod(barrelStart, barrelMid, IRON, 0.17, 0.135, 10);
      metal.rod(barrelMid, barrelEnd, GOLD, 0.185, 0.185, 10);
      ironParts.rod(
        barrelEnd,
        barrelEnd.clone().addScaledVector(dir, 0.02),
        KEEL,
        0.11,
        0.11,
        8
      );
    }
  }
}

function addSternCastle(wood: Fittings, metal: Fittings, glow: Fittings) {
  const t0 = 0;
  const t1 = 0.28;
  const y0 = Math.min(deckHeight(t0), deckHeight(t1)) - 0.08;
  const y1 = y0 + 1.0;
  const castleCols = seg(12, 6);

  for (const side of SIDES) {
    const edge = (u: number, y: number, grow = 0) => {
      const p = hullPoint(lerp(t0, t1, u), 1, side);
      const z = side * max(0.08, Math.abs(p.z) - 0.06 + grow);
      return V(p.x, y, z);
    };
    wood.add(
      facing(
        patch(castleCols, 1, (u, v) => edge(u, lerp(y1, y0, v))),
        () => V(0, 0, side)
      ),
      CRIMSON
    );
    metal.add(
      facing(
        patch(castleCols, 1, (u, v) => edge(u, lerp(y1 + 0.16, y1, v), 0.06)),
        () => V(0, 0, side)
      ),
      GOLD
    );
    wood.add(
      facing(
        patch(castleCols, 1, (u, v) => {
          const e = edge(u, y1 + 0.16, -0.02);
          return V(e.x, e.y, e.z * (1 - v));
        }),
        () => V(0, 1, 0)
      ),
      DECK
    );
  }
  const fL = hullPoint(t1, 1, -1);
  const fR = hullPoint(t1, 1, 1);
  wood.box(V(fL.x, (y0 + y1) / 2, 0), CRIMSON, 0.14, y1 - y0, fR.z - fL.z - 0.12);
  metal.box(V(fL.x, y1 + 0.08, 0), GOLD, 0.2, 0.16, fR.z - fL.z);

  const aL = hullPoint(t0, 1, -1);
  const aR = hullPoint(t0, 1, 1);
  wood.box(V(aL.x, (y0 + y1) / 2, 0), CRIMSON, 0.14, y1 - y0, aR.z - aL.z - 0.12);
  metal.box(V(aL.x, y1 + 0.08, 0), GOLD, 0.2, 0.16, aR.z - aL.z);

  const low = y1 + 0.18;

  wood.box(V(-4.05, low + 0.5, 0), BLACK, 1.35, 1.0, 2.02);
  metal.box(V(-4.05, low + 1.06, 0), GOLD, 1.65, 0.18, 2.34);

  for (const z of [-0.6, 0, 0.6]) {
    metal.box(V(-3.36, low + 0.5, z), GOLD, 0.06, 0.58, 0.42);
    glow.box(V(-3.34, low + 0.5, z), GLOW_AMBER, 0.06, 0.48, 0.32);
  }
  for (const side of SIDES) {
    for (const x of [-4.32, -3.78]) {
      metal.box(V(x, low + 0.52, side * 1.01), GOLD, 0.38, 0.46, 0.06);
      glow.box(V(x, low + 0.52, side * 1.03), GLOW_AMBER, 0.28, 0.36, 0.06);
    }
  }
  for (const z of [-0.55, 0, 0.55]) {
    metal.box(V(-4.73, low + 0.5, z), GOLD, 0.06, 0.52, 0.38);
    glow.box(V(-4.75, low + 0.5, z), GLOW_AMBER, 0.06, 0.42, 0.28);
  }

  const addLantern = (p: THREE.Vector3, r: number, color: number) => {
    metal.rod(V(p.x, low + 1.0, p.z), p.clone().add(V(0, -r * 1.3, 0)), LANTERN_FRAME, 0.055, 0.055, 8);
    metal.rod(p.clone().add(V(0, -r * 1.45, 0)), p.clone().add(V(0, -r * 1.2, 0)), GOLD, r * 1.05, r * 1.05, 8);
    glow.rod(p.clone().add(V(0, -r * 1.2, 0)), p.clone().add(V(0, r * 0.95, 0)), color, r * 0.92, r * 0.82, 8);
    metal.rod(p.clone().add(V(0, r * 0.95, 0)), p.clone().add(V(0, r * 1.85, 0)), GOLD, r * 1.16, 0.03, 8);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      const dx = cos(a) * r * 0.94;
      const dz = sin(a) * r * 0.94;
      metal.rod(
        p.clone().add(V(dx, -r * 1.25, dz)),
        p.clone().add(V(dx, r * 0.98, dz)),
        LANTERN_FRAME,
        0.02,
        0.02,
        5
      );
    }
  };
  for (const side of SIDES) {
    addLantern(V(-4.95, low + 1.65, side * 0.95), 0.3, GLOW_ORANGE);
  }
  addLantern(V(-4.95, low + 2.15, 0), 0.38, GLOW_GOLD);
}

/** Tapered smooth organic tube along a curve, used for the fox neck and twin curling tails. */
function taperedCurve(
  target: Fittings,
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  color: number,
  tubularSegs = 16,
  radialSegs = 10
) {
  const curve = new THREE.CatmullRomCurve3(points);
  const tSeg = seg(tubularSegs, 8);
  const rSeg = seg(radialSegs, 6);
  const g = new THREE.TubeGeometry(curve, tSeg, rStart, rSeg, false);
  const pos = g.attributes.position;
  const v = V(0, 0);
  const m = V(0, 0);
  const stride = rSeg + 1;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.floor(i / stride) / tSeg);
    curve.getPointAt(t, m);
    const k = lerp(1, rEnd / rStart, t);
    v.fromBufferAttribute(pos, i).sub(m).multiplyScalar(k).add(m);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  target.add(g, color);
}

function addFoxSculpture(sculpture: Fittings, glow: Fittings) {
  // === BOW FOX FIGUREHEAD ===
  taperedCurve(
    sculpture,
    [V(3.45, 1.12, 0), V(4.28, 1.66, 0), V(4.74, 2.52, 0)],
    0.78,
    0.66,
    FUR,
    16,
    14
  );
  sculpture.ball(V(4.56, 1.88, 0), BONE, 0.44, 0.56, 0.54, 16);
  sculpture.ball(V(4.84, 2.76, 0), FUR, 0.98, 0.74, 0.92, 20);
  sculpture.ball(V(5.38, 2.84, 0), FUR, 0.56, 0.44, 0.52, 14);
  const muzzle = new THREE.ConeGeometry(0.62, 1.92, seg(18, 10))
    .rotateZ(-PI / 2 - 0.1)
    .scale(1, 0.72, 0.88)
    .translate(5.98, 2.58, 0);
  sculpture.add(muzzle, FUR);
  const lowerJaw = new THREE.ConeGeometry(0.5, 1.56, seg(16, 8))
    .rotateZ(-PI / 2 - 0.06)
    .scale(1, 0.44, 0.8)
    .translate(5.84, 2.38, 0);
  sculpture.add(lowerJaw, BONE);
  sculpture.ball(V(6.88, 2.48, 0), BLACK, 0.2, 0.17, 0.18, 14);

  for (const side of SIDES) {
    const earOuter = new THREE.ConeGeometry(0.42, 1.65, seg(12, 6))
      .rotateX(side * 0.32)
      .rotateZ(0.42)
      .translate(4.32, 3.74, side * 0.58);
    sculpture.add(earOuter, FUR);

    const earInner = new THREE.ConeGeometry(0.24, 1.02, seg(10, 5))
      .rotateX(side * 0.32)
      .rotateZ(0.42)
      .translate(4.5, 3.64, side * 0.58);
    sculpture.add(earInner, BLACK);

    const cheek = new THREE.ConeGeometry(0.46, 1.48, seg(12, 6))
      .rotateX(side * 1.85)
      .rotateY(side * 0.55)
      .translate(4.68, 2.4, side * 0.95);
    sculpture.add(cheek, BONE);

    const upperTuft = new THREE.ConeGeometry(0.3, 1.0, seg(10, 5))
      .rotateX(side * 1.62)
      .rotateY(side * 0.38)
      .translate(4.92, 2.64, side * 0.88);
    sculpture.add(upperTuft, FUR_DEEP);

    const eyeMask = new THREE.SphereGeometry(1, seg(12, 6), seg(8, 5))
      .scale(0.32, 0.14, 0.14)
      .rotateZ(-0.22)
      .rotateY(side * 0.28)
      .translate(5.38, 2.94, side * 0.54);
    sculpture.add(eyeMask, BLACK);

    const eyeGlow = new THREE.SphereGeometry(1, seg(10, 6), seg(8, 5))
      .scale(0.21, 0.085, 0.11)
      .rotateZ(-0.22)
      .rotateY(side * 0.28)
      .translate(5.42, 2.93, side * 0.57);
    glow.add(eyeGlow, GLOW_GOLD);

    // === TWIN CURLING FOX TAILS AT THE STERN QUARTERS ===
    taperedCurve(
      sculpture,
      [
        V(-4.55, 1.28, side * 1.44),
        V(-5.35, 1.52, side * 1.88),
        V(-5.98, 2.18, side * 1.82),
        V(-6.34, 2.84, side * 1.58),
      ],
      0.44,
      0.34,
      FUR,
      16,
      12
    );
    const tailTip = new THREE.ConeGeometry(0.4, 0.96, seg(12, 6))
      .rotateZ(0.32)
      .rotateX(-side * 0.25)
      .translate(-6.45, 3.22, side * 1.48);
    sculpture.add(tailTip, BONE);
    sculpture.ball(V(-6.34, 2.94, side * 1.56), BONE, 0.37, 0.44, 0.37, 14);
  }
}

interface MastSpec {
  x: number;
  sailTop: number;
  sailDrop: number;
  halfWidth: number;
  mastTop: number;
  nestY: number;
}

const MASTS: readonly MastSpec[] = [
  { x: 1.75, sailTop: 6.25, sailDrop: 3.1, halfWidth: 2.15, mastTop: 7.2, nestY: 6.45 },
  { x: -0.68, sailTop: 7.35, sailDrop: 3.35, halfWidth: 2.65, mastTop: 8.35, nestY: 7.52 },
  { x: -2.85, sailTop: 6.45, sailDrop: 2.95, halfWidth: 1.9, mastTop: 7.35, nestY: 6.62 },
];

function addRigging(wood: Fittings, metal: Fittings, forestay: boolean, deckView: boolean) {
  MASTS.forEach((m, idx) => {
    // In first-person foredeck view (SeaCrossing), leave out the foremast directly in front of the lens
    if (deckView && idx === 0) return;

    wood.rod(V(m.x, 0.85, 0), V(m.x, m.mastTop, 0), MAST, 0.18, 0.105, 14);
    for (let y = 1.6; y < m.sailTop; y += 1.15) {
      wood.rod(V(m.x, y, 0), V(m.x, y + 0.06, 0), ROPE, 0.19 - y * 0.009, 0.19 - y * 0.009, 12);
    }
    wood.rod(V(m.x, m.nestY, 0), V(m.x, m.nestY + 0.46, 0), CRIMSON, 0.36, 0.54, 16);
    metal.rod(V(m.x, m.nestY + 0.44, 0), V(m.x, m.nestY + 0.51, 0), GOLD, 0.56, 0.56, 16);

    const yardW = m.halfWidth + 0.38;
    const yardX = (z: number) => m.x + 0.24 - 0.16 * z;
    wood.rod(V(yardX(-yardW), m.sailTop + 0.06, -yardW), V(yardX(yardW), m.sailTop + 0.06, yardW), MAST, 0.1, 0.08, 12);
    for (const side of SIDES) {
      const z0 = side * (yardW - 0.08);
      const z1 = side * (yardW + 0.08);
      metal.rod(V(yardX(z0), m.sailTop + 0.06, z0), V(yardX(z1), m.sailTop + 0.06, z1), GOLD, 0.095, 0.06, 8);
    }
    const tHull = clamp((m.x + 5) / 9.4, 0.12, 0.86);
    for (const side of SIDES) {
      const top = V(m.x, m.nestY - 0.05, side * 0.12);
      const f0 = hullPoint(clamp(tHull - 0.07, 0.08, 0.88), 1, side, 0.02);
      const f1 = hullPoint(tHull, 1, side, 0.02);
      const f2 = hullPoint(clamp(tHull + 0.07, 0.08, 0.88), 1, side, 0.02);
      for (const foot of [f0, f1, f2]) {
        wood.rod(foot, top, ROPE, 0.02, 0.02, 6);
      }
      for (let i = 1; i < 9; i++) {
        const k = i / 11;
        wood.rod(f0.clone().lerp(top, k), f2.clone().lerp(top, k), ROPE, 0.012, 0.012, 5);
      }
    }
  });

  const main = MASTS[1];
  wood.rod(V(main.x, main.mastTop - 0.15, 0), V(main.x, 9.35, 0), BLACK, 0.075, 0.055, 10);
  metal.ball(V(main.x, 9.4, 0), GOLD, 0.11, 0.11, 0.11, 10);

  if (forestay && !deckView) {
    wood.rod(V(MASTS[0].x, MASTS[0].nestY, 0), V(4.2, 2.05, 0), ROPE, 0.02, 0.02, 6);
    wood.rod(V(MASTS[1].x, MASTS[1].nestY, 0), V(MASTS[0].x, MASTS[0].nestY, 0), ROPE, 0.02, 0.02, 6);
  }
  wood.rod(V(MASTS[2].x, MASTS[2].nestY, 0), V(MASTS[1].x, MASTS[1].nestY, 0), ROPE, 0.02, 0.02, 6);
  wood.rod(V(MASTS[2].x, MASTS[2].nestY, 0), V(-4.7, 3.05, 0), ROPE, 0.018, 0.018, 6);
}

/** Billowing tattered square sail surface, matching reynard()'s crimson ragged sails. */
function buildFoxSailGeo(m: MastSpec, cols: number, rows: number): THREE.BufferGeometry {
  const belly = 0.92;
  const rag = 0.85;
  const rake = 0.35;
  return patch(cols, rows, (u, v) => {
    const s = 1 - 2 * u;
    const z = s * m.halfWidth * lerp(1, 1.08, v);
    const arch = 0.18 * m.sailDrop * (1 - s * s) * v ** 3;
    const tear = rag * v ** 6 * (0.5 + 0.5 * sin(u * 38)) * (0.6 + 0.4 * sin(u * 13 + 1));
    const x =
      m.x +
      0.26 -
      0.16 * z +
      sin(v * PI * 0.88) * belly * (1 - 0.42 * s * s) +
      rake * v;
    const y = m.sailTop - m.sailDrop * v + arch + tear;
    return V(x, y, z);
  });
}

/** Swallowtail / forked pirate flag flying aft from the main masthead. */
function buildFoxFlagGeo(
  x: number,
  y: number,
  w: number,
  h: number,
  cols: number,
  rows: number,
  phase = 0
) {
  const fork = 0.45;
  return patch(cols, rows, (u, v) => {
    const notch = fork * u ** 4 * (1 - Math.abs(v * 2 - 1)) * w;
    const fx = x - w * u + notch;
    const fy = y - h * (v * (1 - 0.22 * u) + 0.1 * u) - 0.07 * sin(u * 5.2 - phase);
    const fz = w * (0.065 * sin(u * PI * 2.1 - phase) - 0.18 * u);
    return V(fx, fy, fz);
  });
}

/**
 * Captain Reynard's customized Fox Ship — built with the portfolio's PBR showcase
 * pipeline (grained wood, sculpted fox prow & twin tails, gleaming gold trim,
 * crimson tattered sails bearing Reynard's custom Jolly Roger, glowing stern lanterns).
 * Bow faces +X, waterline is y = 0.
 */
export function createReynardFoxShip(
  tracker: RenderTracker,
  {
    forestay = true,
    deckView = false,
    onTextureReady,
  }: { forestay?: boolean; deckView?: boolean; onTextureReady?: () => void } = {}
) {
  const tier = getDetailTier();
  const group = new THREE.Group();
  group.name = "Reynard Fox Ship";

  const woodFittings = new Fittings();
  const metalFittings = new Fittings();
  const ironFittings = new Fittings();
  const sculptureFittings = new Fittings();
  const glowFittings = new Fittings();

  addHull(woodFittings, metalFittings, ironFittings);
  addSternCastle(woodFittings, metalFittings, glowFittings);
  addFoxSculpture(sculptureFittings, glowFittings);
  addRigging(woodFittings, metalFittings, forestay, deckView);

  const woodMat = createSurface(tracker, "paintedWood", {
    vertexColors: true,
    side: THREE.DoubleSide,
    grain: "x",
    detailBump: 0.004,
    roughness: 0.68,
  });
  const sculptureMat = createSurface(tracker, "skin", {
    vertexColors: true,
    side: THREE.DoubleSide,
    detailBump: 0.002,
    roughness: 0.5,
  });
  const goldMat = createSurface(tracker, "gold", {
    vertexColors: true,
    side: THREE.DoubleSide,
    metalness: 0.62,
    roughness: 0.3,
  });
  const ironMat = createSurface(tracker, "iron", {
    vertexColors: true,
    side: THREE.DoubleSide,
    metalness: 0.72,
    roughness: 0.48,
  });
  const glowMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: 0xffa629,
      emissiveIntensity: 0.55,
      roughness: 0.22,
    })
  );

  group.add(new THREE.Mesh(tracker.trackGeo(woodFittings.bake()), woodMat));
  group.add(new THREE.Mesh(tracker.trackGeo(sculptureFittings.bake()), sculptureMat));
  group.add(new THREE.Mesh(tracker.trackGeo(metalFittings.bake()), goldMat));
  group.add(new THREE.Mesh(tracker.trackGeo(ironFittings.bake()), ironMat));
  group.add(new THREE.Mesh(tracker.trackGeo(glowFittings.bake()), glowMat));

  // Crimson sails painted with the customized Jolly Roger
  const sailMap = foxClothTexture(tracker, "sail", onTextureReady);
  const sailMat = createSurface(tracker, "cloth", {
    map: sailMap,
    side: THREE.DoubleSide,
    emissive: 0xffffff,
    emissiveMap: sailMap,
    emissiveIntensity: 0.16,
    detailBump: 0.004,
    detailScale: 0.4,
    matte: true,
  });
  const sailCols = tier === "high" ? 36 : tier === "medium" ? 26 : 18;
  const sailRows = tier === "high" ? 16 : tier === "medium" ? 12 : 10;
  let mainSailMesh!: THREE.Mesh;
  MASTS.forEach((m, i) => {
    const mesh = new THREE.Mesh(
      tracker.trackGeo(buildFoxSailGeo(m, sailCols, sailRows)),
      sailMat
    );
    if (deckView && i === 0) mesh.visible = false;
    if (i === 1) mainSailMesh = mesh;
    group.add(mesh);
  });

  // Dark swallowtail flag painted with the customized Jolly Roger
  const flagMap = foxClothTexture(tracker, "flag", onTextureReady);
  const flagMat = createSurface(tracker, "cloth", {
    map: flagMap,
    side: THREE.DoubleSide,
    emissive: 0xffffff,
    emissiveMap: flagMap,
    emissiveIntensity: 0.18,
    detailBump: 0.003,
    detailScale: 0.4,
  });
  const flagCols = tier === "high" ? 22 : tier === "medium" ? 16 : 12;
  const flagRows = tier === "high" ? 8 : tier === "medium" ? 6 : 5;
  const mainMast = MASTS[1];
  const flagMesh = new THREE.Mesh(
    tracker.trackGeo(buildFoxFlagGeo(mainMast.x, 9.28, 2.55, 1.2, flagCols, flagRows)),
    flagMat
  );
  group.add(flagMesh);

  return {
    group,
    main: mainSailMesh,
    halfLength: HALF_LENGTH,
    halfBeam: HALF_BEAM,
    setNight(night: number) {
      glowMat.emissiveIntensity = lerp(0.55, 4.2, night);
      sailMat.emissiveIntensity = lerp(0.16, 0.12, night);
      flagMat.emissiveIntensity = lerp(0.18, 0.15, night);
    },
  };
}

/* ============================================================================
   WALKING-SCALE DECK & MAIN MAST (used on /crew Nakama stage)
   Matches the exact DECK_HALF / DECK_BEAM / yardarm coordinates of nakamaSeaScene
   so crew sails hang cleanly from the Reynard Fox Ship's dark & gold yardarms.
   ============================================================================ */

const mahoganyCanvasCache = new Map<number, HTMLCanvasElement>();

function paintMahoganyPlanks(tracker: RenderTracker) {
  const tier = getDetailTier();
  const size = tier === "high" ? 1024 : 512;
  let canvas = mahoganyCanvasCache.get(size);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(size / 1024, size / 1024);
    const tones = ["#8f5536", "#834b2f", "#985d3c", "#7b462b", "#8a5233", "#945938", "#784228", "#884f31"];
    const w = 128;
    for (let i = 0; i < 8; i++) {
      const seam = (i * 389) % 1024;
      [seam, seam + 512].forEach((y, end) => {
        ctx.fillStyle = tones[(i * 3 + end * 5) % 8];
        ctx.fillRect(i * w, y % 1024, w, 512);
        if (y % 1024 > 512) ctx.fillRect(i * w, 0, w, (y % 1024) - 512);
      });
      ctx.fillStyle = "rgba(28,14,10,.82)";
      ctx.fillRect(i * w, 0, 5, 1024);
      for (const y of [seam, (seam + 512) % 1024]) {
        ctx.fillStyle = "rgba(28,14,10,.82)";
        ctx.fillRect(i * w, y, w, 5);
        ctx.fillStyle = "rgba(24,16,20,.88)";
        for (const [dx, dy] of [[34, 26], [98, 26], [34, -20], [98, -20]]) {
          ctx.beginPath();
          ctx.arc(i * w + dx, (y + dy + 1024) % 1024, 5, 0, PI * 2);
          ctx.fill();
        }
      }
    }
    mahoganyCanvasCache.set(size, canvas);
  }
  const map = tracker.trackTex(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = tier === "low" ? 2 : 4;
  return map;
}

/** Walking-scale deck of Captain Reynard's Fox Ship: mahogany planks, crimson & gold rails, warm brass lanterns. */
export function createReynardDeck(tracker: RenderTracker) {
  const tier = getDetailTier();
  const group = new THREE.Group();
  const map = paintMahoganyPlanks(tracker);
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
      createSurface(tracker, "wood", {
        map,
        bumpMap: map,
        bumpScale: 1.6,
        grain: "x",
        detailBump: 0.008,
        roughness: 0.64,
      })
    )
  );

  const wood = new Fittings();
  const metal = new Fittings();
  const RAIL = 0.98;
  const at = (a: number, y: number, side: number, out = 0) => {
    const z = DECK_HALF * cos(a);
    return V(side * (deckEdge(z) + out), y, z);
  };
  const STEPS = tier === "high" ? 56 : tier === "medium" ? 40 : 28;
  const railSegs = Math.round(STEPS * 1.5);
  for (const s of SIDES) {
    const line = (y: number, out = 0) =>
      Array.from({ length: STEPS + 1 }, (_, i) => at((i / STEPS) * PI, y, s, out));
    const plank = (lo: number, hi: number, out: number, color: number, target = wood) =>
      target.add(
        facing(patch(STEPS, 1, (u, v) => at(u * PI, hi + (lo - hi) * v, s, out)), (p) => V(p.x, 0)),
        color
      );
    // Obsidian-black lower hull, gold stripe, crimson gunwale & turned rails
    plank(-2.6, -0.78, 0.02, BLACK);
    plank(-0.78, -0.45, 0.055, GOLD, metal);
    plank(-0.45, -0.1, 0.05, BLACK);
    plank(-0.12, 0.16, 0.09, CRIMSON);
    wood.curve(line(0.16), CRIMSON, 0.085, railSegs);
    wood.curve(line(RAIL), CRIMSON, 0.098, railSegs);
    metal.curve(line(0.62), GOLD, 0.04, railSegs);
    for (let i = 1; i < 34; i++) {
      const a = (i / 34) * PI;
      wood.rod(at(a, 0.1, s), at(a, RAIL, s), BLACK, 0.05);
      if (i % 4 === 0) {
        wood.rod(at(a, 0.1, s), at(a, RAIL + 0.1, s), CRIMSON, 0.1, 0.09, 12);
        metal.ball(at(a, RAIL + 0.21, s), GOLD, 0.13, 0.13, 0.13, 14);
      }
    }
  }

  // Dark timber pin rail at the foot of the mast
  for (const s of SIDES) {
    wood.rod(V(s * 0.75, 0, -6.4), V(s * 0.75, 0.82, -6.4), MAST, 0.07);
    metal.ball(V(s * 0.75, 0.86, -6.4), GOLD, 0.1);
  }
  wood.rod(V(-0.95, 0.68, -6.4), V(0.95, 0.68, -6.4), MAST, 0.06);
  for (let i = -3; i <= 3; i++) wood.rod(V(i * 0.24, 0.5, -6.36), V(i * 0.24, 0.9, -6.36), CRIMSON, 0.026);

  // Coils of line laid on deck
  const torusRad = tier === "high" ? 8 : tier === "medium" ? 6 : 5;
  const torusTub = tier === "high" ? 24 : tier === "medium" ? 18 : 14;
  for (let i = 0; i < 8; i++) {
    const [r, y] = i < 5 ? [0.52 - i * 0.085, 0.045] : [0.49 - (i - 5) * 0.085, 0.12];
    wood.add(
      new THREE.TorusGeometry(r, 0.044, torusRad, torusTub).rotateX(PI / 2).translate(-2.3, y, -3.5),
      i % 2 ? 0x8d6a48 : 0x7d5b3c
    );
  }

  // Brass & amber lanterns on the crimson rail
  const glow = new Fittings();
  const lamps = SIDES.map((s) => {
    const z = -0.3;
    const x = s * deckEdge(z);
    metal.rod(V(x, RAIL, z), V(x, RAIL + 0.42, z), LANTERN_FRAME, 0.035);
    metal.rod(V(x, RAIL + 0.42, z), V(x, RAIL + 0.48, z), GOLD, 0.17, 0.17, 14);
    metal.rod(V(x, RAIL + 0.86, z), V(x, RAIL + 1.04, z), GOLD, 0.21, 0.05, 14);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      const p = (y: number) => V(x + 0.15 * cos(a), y, z + 0.15 * sin(a));
      metal.rod(p(RAIL + 0.46), p(RAIL + 0.88), LANTERN_FRAME, 0.015);
    }
    glow.rod(V(x, RAIL + 0.49, z), V(x, RAIL + 0.85, z), GLOW_GOLD, 0.12, 0.12, 14);
    return V(x, RAIL + 0.68, z);
  });

  const woodMat = createSurface(tracker, "paintedWood", {
    vertexColors: true,
    side: THREE.DoubleSide,
    grain: "x",
    detailBump: 0.004,
    roughness: 0.68,
  });
  const goldMat = createSurface(tracker, "gold", {
    vertexColors: true,
    side: THREE.DoubleSide,
    metalness: 0.62,
    roughness: 0.3,
  });
  group.add(new THREE.Mesh(tracker.trackGeo(wood.bake()), woodMat));
  group.add(new THREE.Mesh(tracker.trackGeo(metal.bake()), goldMat));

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
      flame.emissiveIntensity = 0.2 + night * 3.5 * flicker;
      lights.forEach((l) => (l.intensity = night * 17 * flicker));
    },
  };
}

interface DeckMastFit {
  foot: number;
  sheet: (side: number) => THREE.Vector3;
  shroud: (i: number, side: number) => THREE.Vector3;
}

const DECK_MAST_X = 0.46;
const DECK_YARD_Y = 8.4;
const deckYard = (z: number) => V(DECK_MAST_X + 0.24 - 0.21 * z, DECK_YARD_Y, z);

function deckMainSailPoint(u: number, v: number) {
  const w = 2 * u - 1;
  const z = -w * 4.18 * (1 - 0.025 * v - 0.37 * v ** 4);
  const p = deckYard(z);
  const belly = Math.sin(v * PI);
  p.x += 0.08 + 1.49 * belly * (1 - 0.34 * w * w) + 0.44 * v * (1 - w * w);
  p.x += 0.022 * cos(u * 28 * PI) * (1 - 0.73 * belly) * (1 - v ** 4);
  // Subtle ragged lower hem matching Reynard's crimson sails
  const tear = 0.42 * v ** 6 * (0.5 + 0.5 * sin(u * 38)) * (0.6 + 0.4 * sin(u * 13 + 1));
  p.y -= 0.15 + 5.47 * v - 0.72 * (1 - w * w) * v ** 3 - tear;
  return p;
}

/** Reynard Fox Ship's main mast, crimson Jolly Roger mainsail, and swallowtail flag for the /crew deck scene. */
export function createReynardMast(tracker: RenderTracker, fit: DeckMastFit) {
  const tier = getDetailTier();
  const group = new THREE.Group();
  const rig = new THREE.Group();
  rig.position.x = -DECK_MAST_X;
  group.add(rig);

  const wood = new Fittings();
  const metal = new Fittings();
  const shift = (p: THREE.Vector3) => p.add(V(DECK_MAST_X, 0));

  // Dark timber mast & rope lashings
  wood.rod(V(DECK_MAST_X, fit.foot), V(DECK_MAST_X, 9.19), MAST, 0.217, 0.108, 20);
  for (const y of [1.32, 1.56, 2.33, 3.15, 4.7, 6, 7.66, 8.21]) {
    const r = 0.25 - y * 0.013;
    wood.rod(V(DECK_MAST_X, y), V(DECK_MAST_X, y + 0.068), ROPE, r, r, 18);
  }
  // Dark yardarm with gleaming gold end caps
  wood.rod(deckYard(-4.66), deckYard(4.66), MAST, 0.098, 0.098, 14);
  for (const s of SIDES) {
    metal.rod(deckYard(s * 4.52), deckYard(s * 4.74), GOLD, 0.108, 0.072, 10);
  }
  for (let i = 0; i <= 14; i++) {
    const z = (i / 14 - 0.5) * 8.36;
    wood.rod(deckYard(z - 0.033), deckYard(z + 0.033), ROPE, 0.113);
    wood.rod(deckYard(z), deckMainSailPoint(0.5 - z / 8.36, 0.007), ROPE, 0.025);
  }

  // Crimson & gold crow's nest
  wood.rod(V(DECK_MAST_X, 8.76), V(DECK_MAST_X, 9.36), CRIMSON, 0.5, 0.68, 24);
  for (let i = 0; i < 20; i++) {
    const a = (i * PI) / 10;
    const p = (r: number, y: number) => V(DECK_MAST_X + r * cos(a), y, r * sin(a));
    wood.rod(p(0.5, 8.76), p(0.68, 9.36), CRIMSON_DARK, 0.012);
    if (i % 5 === 0) wood.rod(p(0.68, 9.36), V(DECK_MAST_X, 9.91), ROPE, 0.022);
  }
  for (const [y, r] of [[8.75, 0.53], [9.33, 0.71]]) {
    metal.rod(V(DECK_MAST_X, y), V(DECK_MAST_X, y + 0.066), GOLD, r, r, 28);
  }
  wood.rod(V(DECK_MAST_X, 9.38), V(DECK_MAST_X, 10.87), BLACK, 0.07, 0.054);
  metal.ball(V(DECK_MAST_X, 10.92), GOLD, 0.11, 0.11, 0.11, 10);

  for (const s of SIDES) {
    wood.rod(deckMainSailPoint(s > 0 ? 0 : 1, 1), shift(fit.sheet(s)), ROPE, 0.022);
    const top = V(DECK_MAST_X, 8.68, s * 0.13);
    const foot = (i: number) => shift(fit.shroud(i, s));
    for (let i = 0; i < 4; i++) {
      wood.rod(foot(i), top, ROPE, 0.019);
      wood.ball(foot(i), IRON, 0.084);
    }
    for (let i = 1; i < 16; i++) {
      wood.rod(foot(0).lerp(top, i / 20), foot(3).lerp(top, i / 20), ROPE, 0.012);
    }
  }

  const woodMat = createSurface(tracker, "paintedWood", {
    vertexColors: true,
    side: THREE.DoubleSide,
    grain: "x",
    detailBump: 0.004,
    roughness: 0.68,
  });
  const goldMat = createSurface(tracker, "gold", {
    vertexColors: true,
    side: THREE.DoubleSide,
    metalness: 0.62,
    roughness: 0.3,
  });
  rig.add(new THREE.Mesh(tracker.trackGeo(wood.bake()), woodMat));
  rig.add(new THREE.Mesh(tracker.trackGeo(metal.bake()), goldMat));

  const sailCols = tier === "high" ? 72 : tier === "medium" ? 50 : 38;
  const sailRows = tier === "high" ? 22 : tier === "medium" ? 16 : 12;
  const sailMap = foxClothTexture(tracker, "deckSail");
  const sailMat = createSurface(tracker, "cloth", {
    map: sailMap,
    side: THREE.DoubleSide,
    emissive: 0xffffff,
    emissiveMap: sailMap,
    emissiveIntensity: 0.18,
    detailBump: 0.004,
    detailScale: 0.4,
    matte: true,
  });
  const sail = new THREE.Mesh(tracker.trackGeo(patch(sailCols, sailRows, deckMainSailPoint)), sailMat);
  sail.material.color.setScalar(0.84);
  rig.add(sail);

  const cols = tier === "high" ? 24 : tier === "medium" ? 18 : 14;
  const rows = tier === "high" ? 8 : tier === "medium" ? 6 : 5;
  const flagMap = foxClothTexture(tracker, "flag");
  const flagMat = createSurface(tracker, "cloth", {
    map: flagMap,
    side: THREE.DoubleSide,
    emissive: 0xffffff,
    emissiveMap: flagMap,
    emissiveIntensity: 0.2,
    detailBump: 0.003,
    detailScale: 0.4,
  });
  const flag = new THREE.Mesh(
    tracker.trackGeo(buildFoxFlagGeo(0, 10.74, 2.2, 1.18, cols, rows)),
    flagMat
  );
  flag.rotation.y = -1.05;
  group.add(flag);

  return {
    group,
    flag,
    update(time: number) {
      sail.scale.x = 1 + 0.045 * sin(time * 0.9) + 0.02 * sin(time * 2.3 + 1);
      sail.position.x = DECK_MAST_X * (1 - sail.scale.x);
      const phase = time * 4.4;
      const w = 2.2;
      const h = 1.18;
      const fork = 0.45;
      const p = flag.geometry.attributes.position;
      const stride = cols + 1;
      for (let i = 0; i < p.count; i++) {
        const u = (i % stride) / cols;
        const v = Math.floor(i / stride) / rows;
        const notch = fork * u ** 4 * (1 - Math.abs(v * 2 - 1)) * w;
        const fx = -w * u + notch;
        const fy = 10.74 - h * (v * (1 - 0.22 * u) + 0.1 * u) - 0.07 * sin(u * 5.2 - phase);
        const fz = w * (0.065 * sin(u * PI * 2.1 - phase) - 0.18 * u);
        p.setXYZ(i, fx, fy, fz);
      }
      p.needsUpdate = true;
      flag.geometry.computeVertexNormals();
    },
    setNight(night: number) {
      sail.material.emissiveIntensity = lerp(0.18, 0.22, night);
      flagMat.emissiveIntensity = lerp(0.2, 0.24, night);
    },
  };
}
