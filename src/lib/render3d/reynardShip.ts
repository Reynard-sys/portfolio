import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { buildFoxCabin } from "./foxCabin";
import { TAIL_AT, bellAt, buildBell, buildTailRing, dressFox, foxFigure, foxTails } from "./foxFigure";
import { buildFoxHull } from "./foxHull";
import { HALF_BEAM, HALF_LENGTH, PAINT } from "./foxLines";
import { buildFoxRig, flagGrid, flagPoint, sailGeometry } from "./foxRig";
import { Fittings, patch } from "./goingMerry";
import { createSurface } from "./surfaces";
import type { RenderTracker } from "./tracker";

const { sin } = Math;
const { lerp } = THREE.MathUtils;

const CUSTOM_JOLLY_ROGER_SRC = "/images/player-one/flag-hat.webp?v=2";

/* ============================================================================
   CUSTOM JOLLY ROGER SAIL & FLAG TEXTURES
   Paints the project's customized Jolly Roger (flag-hat.webp) onto crimson
   tattered sails and the dark plum-black swallowtail flag.
   ============================================================================ */

type FoxClothKind = "sail" | "flag";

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
  } else {
    // Hero mainsail (about 7.1 across, 5.0 along the billow)
    const uvStretch = 1.42;
    const drawW = 372;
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

/** Reynard's sail or flag, painted. The emblem is added when its image arrives, then `onReady` is called. */
export function foxCloth(kind: FoxClothKind, size: number, onReady?: () => void): HTMLCanvasElement {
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
  if (!rogerReady && onReady) readyCallbacks.add(onReady);
  return canvas;
}

function foxClothTexture(
  tracker: RenderTracker,
  kind: FoxClothKind,
  onReady?: () => void
): THREE.CanvasTexture {
  const tier = getDetailTier();
  const size = kind === "flag" ? (tier === "high" ? 512 : 256) : tier === "high" ? 1024 : 512;
  const canvas = foxCloth(kind, size, onReady);
  const map = tracker.trackTex(new THREE.CanvasTexture(canvas));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = tier === "low" ? 2 : 4;
  if (!rogerReady) waitingTextures.add(map);
  return map;
}

/** Her four finishes. Everything but the glass takes its colour from the vertices. */
export function foxPaints(tracker: RenderTracker) {
  const painted = { vertexColors: true, side: THREE.DoubleSide } as const;
  return {
    wood: createSurface(tracker, "paintedWood", { ...painted, grain: "x", detailBump: 0.005, roughness: 0.68 }),
    paint: createSurface(tracker, "skin", { ...painted, detailBump: 0.001, roughness: 0.55 }),
    gilt: createSurface(tracker, "gold", { ...painted, metalness: 0.55, roughness: 0.32 }),
    glass: tracker.trackMat(
      new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffa629, roughness: 0.25 })
    ),
  };
}

export type AddPart = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material) => THREE.Mesh;

/** Adds finished parts to `group`, tracked and named. */
export const partsOf =
  (tracker: RenderTracker, group: THREE.Group): AddPart =>
  (name, geo, mat) => {
    const mesh = new THREE.Mesh(tracker.trackGeo(geo), mat);
    mesh.name = name;
    group.add(mesh);
    return mesh;
  };

/** Bakes her fittings into one mesh per finish. */
export function addFittings(add: AddPart, paints: ReturnType<typeof foxPaints>, fittings: Fittings, glazing: Fittings) {
  add("Gilt fittings", fittings.bake((t) => t === PAINT.gold), paints.gilt);
  add("Painted trim", fittings.bake((t) => t === PAINT.cream || t === PAINT.fur), paints.paint);
  if (!fittings.empty) add("Hull, deck and rigging", fittings.bake(), paints.wood);
  if (!glazing.empty) add("Windows and lanterns", glazing.bake(), paints.glass);
}

/** The tails, each hung on its own foot. */
export const addTails = (add: AddPart, paint: THREE.Material) =>
  foxTails().map((geo) => {
    const tail = add("Tail", geo, paint);
    tail.position.copy(TAIL_AT);
    return tail;
  });

/** The middle brush leads and the outer two follow. `spread` fans the outer two apart, `lean` tips all three toward the bow. */
export function swayTails(tails: THREE.Mesh[], time: number, spread = 0, lean = 0) {
  tails.forEach((tail, i) => {
    const t = time * 0.85 - (i ? 0.7 : 0);
    const fan = i ? (i === 1 ? -spread : spread) : 0;
    tail.rotation.set(fan + 0.05 * sin(t), 0.04 * sin(t * 0.7 + i), 0.028 * sin(t * 1.3 + i * 0.9) - lean);
  });
}

/** Mainsail and flag with the Jolly Roger painted on. */
export function addCanvas(tracker: RenderTracker, add: AddPart, onTextureReady?: () => void) {
  const cloth = (kind: FoxClothKind, glow: number, detailBump: number, matte: boolean) => {
    const map = foxClothTexture(tracker, kind, onTextureReady);
    return createSurface(tracker, "cloth", {
      map,
      side: THREE.DoubleSide,
      emissive: 0xffffff,
      emissiveMap: map,
      emissiveIntensity: glow,
      detailBump,
      detailScale: 0.4,
      matte,
    });
  };
  const sailMat = cloth("sail", 0.16, 0.004, true);
  const flagMat = cloth("flag", 0.18, 0.003, false);
  const main = add("Mainsail", sailGeometry(), sailMat);
  const [cols, rows] = flagGrid();
  const flag = add("Flag", patch(cols, rows, (u, v) => flagPoint(u, v)), flagMat);
  return {
    main,
    flag,
    fly(time: number) {
      const p = flag.geometry.attributes.position;
      const stride = cols + 1;
      for (let i = 0; i < p.count; i++) {
        const q = flagPoint((i % stride) / cols, Math.floor(i / stride) / rows, time * 4.2);
        p.setXYZ(i, q.x, q.y, q.z);
      }
      p.needsUpdate = true;
      flag.geometry.computeVertexNormals();
    },
    setNight(night: number) {
      sailMat.emissiveIntensity = lerp(0.16, 0.12, night);
      flagMat.emissiveIntensity = lerp(0.18, 0.15, night);
    },
  };
}

/**
 * Captain Reynard's Fox Ship: a fox leaping out of her own bow, one great
 * crimson sail with his Jolly Roger, and three tails for a mizzen.
 * Bow faces +X, waterline is y = 0.
 *
 * `deckView` is for standing on the foredeck: whatever is behind the reader is left out.
 */
export function createReynardFoxShip(
  tracker: RenderTracker,
  { deckView = false, onTextureReady }: { deckView?: boolean; onTextureReady?: () => void } = {}
) {
  const group = new THREE.Group();
  group.name = "Reynard Fox Ship";
  const fittings = new Fittings();
  const glazing = new Fittings();
  buildFoxHull(fittings, glazing);
  buildFoxRig(fittings, !deckView);
  dressFox(fittings);
  if (!deckView) {
    buildFoxCabin(fittings, glazing);
    buildTailRing(fittings);
  }

  const paints = foxPaints(tracker);
  const add = partsOf(tracker, group);
  addFittings(add, paints, fittings, glazing);
  add("Fox", foxFigure(), paints.paint);

  const chime = new Fittings();
  buildBell(chime);
  const bell = add("Bell", chime.bake(), paints.gilt);
  bell.position.copy(bellAt());

  const tails = deckView ? [] : addTails(add, paints.paint);
  const canvas = addCanvas(tracker, add, onTextureReady);
  if (deckView) canvas.flag.visible = false;

  return {
    group,
    main: canvas.main,
    halfLength: HALF_LENGTH,
    halfBeam: HALF_BEAM,
    /** Sways the tails, swings the bell and flies the flag. `spread` and `lean` pose the tails. */
    update(time: number, spread = 0, lean = 0) {
      bell.rotation.set(0.13 * sin(time * 1.9), 0, 0.05 * sin(time * 1.4 + 1));
      if (deckView) return;
      swayTails(tails, time, spread, lean);
      canvas.fly(time);
    },
    setNight(night: number) {
      paints.glass.emissiveIntensity = lerp(0.35, 3.6, night);
      canvas.setNight(night);
    },
  };
}
