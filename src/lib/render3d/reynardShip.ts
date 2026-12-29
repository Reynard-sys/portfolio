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

  const painted = { vertexColors: true, side: THREE.DoubleSide } as const;
  const wood = createSurface(tracker, "paintedWood", { ...painted, grain: "x", detailBump: 0.005, roughness: 0.68 });
  const paint = createSurface(tracker, "skin", { ...painted, detailBump: 0.001, roughness: 0.55 });
  const gilt = createSurface(tracker, "gold", { ...painted, metalness: 0.55, roughness: 0.32 });
  const glass = tracker.trackMat(
    new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffa629, roughness: 0.25 })
  );
  const add = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(tracker.trackGeo(geo), mat);
    mesh.name = name;
    group.add(mesh);
    return mesh;
  };
  add("Gilt fittings", fittings.bake((t) => t === PAINT.gold), gilt);
  add("Painted trim", fittings.bake((t) => t === PAINT.cream || t === PAINT.fur), paint);
  add("Hull, deck and rigging", fittings.bake(), wood);
  if (!glazing.empty) add("Windows and lanterns", glazing.bake(), glass);
  add("Fox", foxFigure(), paint);

  const chime = new Fittings();
  buildBell(chime);
  const bell = add("Bell", chime.bake(), gilt);
  bell.position.copy(bellAt());

  const tails = deckView
    ? []
    : foxTails().map((geo) => {
        const tail = add("Tail", geo, paint);
        tail.position.copy(TAIL_AT);
        return tail;
      });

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
  const main = add("Mainsail", sailGeometry(), sailMat);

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
  const [cols, rows] = flagGrid();
  const flag = add("Flag", patch(cols, rows, (u, v) => flagPoint(u, v)), flagMat);
  if (deckView) flag.visible = false;

  return {
    group,
    main,
    halfLength: HALF_LENGTH,
    halfBeam: HALF_BEAM,
    /** Sways the tails, swings the bell and flies the flag. */
    update(time: number) {
      bell.rotation.set(0.13 * sin(time * 1.9), 0, 0.05 * sin(time * 1.4 + 1));
      if (deckView) return;
      tails.forEach((tail, i) => {
        // The middle brush leads and the outer two follow
        const t = time * 0.85 - (i ? 0.7 : 0);
        tail.rotation.set(0.05 * sin(t), 0.04 * sin(t * 0.7 + i), 0.028 * sin(t * 1.3 + i * 0.9));
      });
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
      glass.emissiveIntensity = lerp(0.35, 3.6, night);
      sailMat.emissiveIntensity = lerp(0.16, 0.12, night);
      flagMat.emissiveIntensity = lerp(0.18, 0.15, night);
    },
  };
}
