"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import gsap from "gsap";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Moon,
  Play,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  ResourceTracker,
  createScreentonePortalMaterial,
  createToonGradientMap,
  fillRoundRect,
  supportsWebGL,
  wrapCanvasText,
} from "./nakama-mockups/goingMerry3DKit";

/* ============================================================================
   THOUSAND SUNNY SOLDIER DOCK × ETERNAL LOG POSE · GRAND LINE ARCADE 3D STAGE
   Reynard's #2 3D Showcase engineered specifically for playable browser games:
   - Water 7 Golden Sunset (Light/Gear 5) <-> Onigashima Full Moon (Dark) GLSL Sky
   - Circular Thousand Sunny Soldier Dock Emerald Turf & Brass Gear Turntable
   - Monumental 3D Cel-Shaded Eternal Log Pose Astrolabe + Lion-Mane Sun Crest
     housing a live 3D Magnetic Needle locking onto the front Game Cartridge
   - Orbital Ring of High-Res (1024×1320) Wanted-Poster × Real Game Cover Art
     Monoliths with GPU Manga Halftone Screentone -> Warm Parchment Color Reveal
     & Carved Crimson/Gold Road Poneglyph Backplates
   - Drifting Paper Sky Lanterns + Water 7 Sakura Petals / Onigashima Embers +
     Distant Harbor Torii & Water 7 Arch Silhouettes
   - Signature COUP DE BURST! Random Game Roulette Overdrive with Volumetric 3D
     Conqueror's Haki Lightning Ribbons + 90ms Kuro-Koma B&W Impact Cut!
   ============================================================================ */

export interface ArcadeGameItem {
  id: string;
  channelNumber: string;
  title: string;
  genre: string;
  bountyStamp: string;
  detail: string;
  art: string;
  artMode: "king" | "escape" | "davy" | "cover";
  scoreKey: string;
  record: (score: number) => string;
  tags: readonly string[];
  accentHex: string;
  accentSoft: string;
  mangaKanji: string;
  shoutText: string;
}

export interface SunnyGameDockStageProps {
  games: readonly ArcadeGameItem[];
  scores: number[];
  isDark: boolean;
  selectedIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  onHoverReadout?: (text: string) => void;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function normalizeRad(rad: number): number {
  const twoPi = Math.PI * 2;
  let a = mod(rad + Math.PI, twoPi) - Math.PI;
  if (a <= -Math.PI) a += twoPi;
  return a;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

/**
 * Dynamic 3–15 game geometry scaling:
 * - For n = 3: monumental Wanted-Poster Game Monoliths (`ringRadius ≈ 5.1`,
 *   `cardW ≈ 4.55`, `cardH ≈ 5.85`, `camZ ≈ 14.0..16.2`, `camY = 3.85`, `lookY = 3.35`)
 *   so the active front game commands the stage while the two flankers shine
 *   dramatically in B&W manga halftone on left & right, with the Eternal Log Pose
 *   astrolabe glowing unobstructed below!
 * - Scales cleanly up to 15 games if more arcade titles are added in the future.
 */
function computeGameRotundaMetrics(count: number) {
  const n = Math.max(3, Math.min(15, count));
  const aspect = 1320 / 1024; // exact 1024×1320 Wanted-Poster aspect ratio

  if (n === 3) {
    const cardW = 3.88;
    const cardH = cardW * aspect; // ~5.00 — generous top headroom + clear Eternal Log Pose astrolabe below
    return {
      ringRadiusX: 5.85,
      ringRadiusZ: 4.95,
      cardW,
      cardH,
      drumY: 4.88,
      turntableRadius: 5.35,
      camY: 3.72,
      lookY: 3.1,
      camDistDesktop: 16.4,
      camDistTablet: 17.4,
      camDistMobile: 19.2,
      useFrontArcYaw: true,
    };
  }

  if (n === 4) {
    const cardW = 3.85;
    const cardH = cardW * aspect;
    return {
      ringRadiusX: 5.85,
      ringRadiusZ: 5.2,
      cardW,
      cardH,
      drumY: 4.82,
      turntableRadius: 5.3,
      camY: 3.7,
      lookY: 3.2,
      camDistDesktop: 15.0,
      camDistTablet: 16.0,
      camDistMobile: 17.8,
      useFrontArcYaw: true,
    };
  }

  const ringRadius = clamp(4.7 + (n - 5) * 0.36, 4.7, 8.3);
  const cardW = n <= 6 ? 3.05 : n <= 10 ? 2.65 : 2.28;
  const cardH = cardW * aspect;
  return {
    ringRadiusX: ringRadius,
    ringRadiusZ: ringRadius,
    cardW,
    cardH,
    drumY: 3.7 + cardH * 0.28,
    turntableRadius: clamp(ringRadius * 0.92, 4.3, 6.4),
    camY: 3.55,
    lookY: 3.0,
    camDistDesktop: ringRadius + 9.6,
    camDistTablet: ringRadius + 10.4,
    camDistMobile: ringRadius + 11.8,
    useFrontArcYaw: false,
  };
}

/** Smooth C1 periodic yaw curve so n=3..4 flankers display FRONT manga halftone artwork while spinning past rear shows Road Poneglyph backplate! */
function computeFrontArcWorldYaw(worldTheta: number): number {
  const u = clamp(worldTheta / Math.PI, -1, 1);
  const a = Math.abs(u);
  return Math.sign(u) * Math.PI * (0.15 * a + 0.85 * Math.pow(a, 7));
}

/* ============================================================================
   SELF-CONTAINED PROCEDURAL WEB AUDIO (BRASS DETENT + COUP DE BURST CANNON)
   Guarded .resume().catch(() => {}) for zero console errors in headless browsers!
   ============================================================================ */

class SunnyDockAudio {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private ensureCtx(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf && this.noiseBuf.sampleRate === ctx.sampleRate) {
      return this.noiseBuf;
    }
    const len = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.992 * b0 + w * 0.04;
      b1 = 0.96 * b1 + w * 0.07;
      data[i] = clamp((b0 + b1 + w * 0.22) * 1.2, -1, 1);
    }
    this.noiseBuf = buffer;
    return buffer;
  }

  public playDetentTick(pitch = 1, gainPeak = 0.075) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(215 * pitch, now + 0.03);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playDockLock(pitch = 1) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(170 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(56 * pitch, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);

    const chime = ctx.createOscillator();
    const cGain = ctx.createGain();
    chime.type = "sine";
    chime.frequency.setValueAtTime(523.25 * pitch, now + 0.02);
    cGain.gain.setValueAtTime(0.0001, now + 0.02);
    cGain.gain.linearRampToValueAtTime(0.055, now + 0.045);
    cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    chime.connect(cGain).connect(ctx.destination);
    chime.start(now + 0.02);
    chime.stop(now + 0.36);
  }

  public playCoupDeBurstLaunch() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Pressurized cola jet blast whoosh
    const blast = ctx.createBufferSource();
    blast.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.26);
    filter.Q.setValueAtTime(1.4, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    blast.connect(filter).connect(gain).connect(ctx.destination);
    blast.start(now, 0, 0.5);

    this.playDockLock(1.18);
  }

  public playCoupDeBurstClimax() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playDockLock(0.86);

    const boom = ctx.createBufferSource();
    boom.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(360, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + 0.85);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.linearRampToValueAtTime(0.28, now + 0.05);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    boom.connect(lp).connect(bGain).connect(ctx.destination);
    boom.start(now, 0, 1.0);

    [392.0, 587.33, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      const t0 = now + 0.06 + i * 0.045;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.065, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72);
      osc.connect(g).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.76);
    });
  }

  public dispose() {
    if (this.ctx) {
      const c = this.ctx;
      this.ctx = null;
      void c.close().catch(() => {});
    }
  }
}

/* ============================================================================
   CUSTOM GLSL SKY DOME: WATER 7 GOLDEN SUNSET <-> ONIGASHIMA GIANT FULL MOON
   ============================================================================ */

const SUNNY_SKY_VS = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SUNNY_SKY_FS = `
  uniform float uTime;
  uniform float uMoon;   // 0 = Water 7 Golden Sunset, 1 = Onigashima Giant Full Moon
  uniform float uBurst;  // 0..1 Coup de Burst crimson-gold overdrive flush
  varying vec3 vDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec3 dir = normalize(vDir);
    float up = clamp(dir.y, 0.0, 1.0);

    // Water 7 Golden Sunset Palette
    vec3 sunHoriz  = vec3(1.00, 0.78, 0.42);
    vec3 sunMid    = vec3(0.92, 0.36, 0.34);
    vec3 sunZenith = vec3(0.16, 0.14, 0.38);
    vec3 sunsetCol = mix(sunHoriz, sunMid, smoothstep(0.0, 0.28, up));
    sunsetCol = mix(sunsetCol, sunZenith, smoothstep(0.22, 0.80, up));

    // Onigashima Giant Full Moon Night Palette
    vec3 moonHoriz  = vec3(0.46, 0.12, 0.34);
    vec3 moonMid    = vec3(0.16, 0.06, 0.28);
    vec3 moonZenith = vec3(0.04, 0.02, 0.10);
    vec3 nightCol = mix(moonHoriz, moonMid, smoothstep(0.0, 0.30, up));
    nightCol = mix(nightCol, moonZenith, smoothstep(0.24, 0.82, up));

    vec3 col = mix(sunsetCol, nightCol, uMoon);

    // Iconic Giant Celestial Disc behind the Soldier Dock (-Z)
    vec3 orbDir = normalize(vec3(0.0, mix(0.22, 0.30, uMoon), -1.0));
    float orbDot = max(dot(dir, orbDir), 0.0);
    float discSize = mix(0.968, 0.962, uMoon);
    float disc = smoothstep(discSize, discSize + 0.0055, orbDot);
    float halo = pow(orbDot, 11.0) * mix(0.68, 0.52, uMoon);

    vec2 orbLocal = (dir.xy - orbDir.xy) * 14.0;
    float crater = noise(orbLocal * 2.2) * 0.16 * uMoon;

    vec3 sunDiscCol  = vec3(1.00, 0.95, 0.72);
    vec3 moonDiscCol = vec3(0.99, 0.96, 0.84) - vec3(crater * 0.55, crater * 0.5, crater * 0.28);
    vec3 orbCol = mix(sunDiscCol, moonDiscCol, uMoon);

    vec3 haloCol = mix(vec3(1.0, 0.68, 0.28), vec3(0.86, 0.42, 0.96), uMoon);
    col += haloCol * halo;
    col = mix(col, orbCol, disc);

    // Stylized 2-Band Anime Cloud Ribbons
    vec2 cUv = dir.xz / (abs(dir.y) + 0.32) * 1.1 + vec2(uTime * 0.022, -uTime * 0.01);
    float cn = noise(cUv * 1.5) * 0.65 + noise(cUv * 3.2 + 2.4) * 0.35;
    float cMask = smoothstep(0.46, 0.55, cn) * smoothstep(0.02, 0.24, up) * smoothstep(0.75, 0.35, up);
    vec3 cSunset = vec3(1.0, 0.72, 0.56);
    vec3 cNight  = vec3(0.28, 0.10, 0.36);
    col = mix(col, mix(cSunset, cNight, uMoon), cMask * mix(0.55, 0.68, uMoon));

    // Twinkling stars in upper Onigashima night sky
    if (uMoon > 0.05 && up > 0.22) {
      vec2 starGrid = floor(dir.xz / (dir.y + 0.4) * 42.0);
      float sRand = hash(starGrid);
      float twinkle = 0.6 + 0.4 * sin(uTime * 3.0 + sRand * 50.0);
      float star = step(0.992, sRand) * twinkle * smoothstep(0.22, 0.48, up) * (1.0 - disc);
      col += vec3(1.0, 0.95, 0.85) * star * uMoon;
    }

    // Coup de Burst Crimson-Gold Energy Flush
    col = mix(col, col * vec3(1.18, 0.68, 0.76) + vec3(0.28, 0.05, 0.08), uBurst * 0.62);

    gl_FragColor = vec4(col, 1.0);
  }
`;

/* ============================================================================
   HIGH-RES 1024×1320 WANTED-POSTER × REAL GAME ARTWORK TEXTURE
   Draws crisp cel-shaded fallback immediately (never blank on frame 0),
   then swaps in real game artwork on image load AND redraws on bestScore update!
   ============================================================================ */

function drawCoverAnchored(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  anchorX: number,
  anchorY: number,
  zoom = 1
) {
  const baseScale = Math.max(dw / img.width, dh / img.height) * zoom;
  const sw = dw / baseScale;
  const sh = dh / baseScale;
  const sx = clamp((img.width - sw) * anchorX, 0, Math.max(0, img.width - sw));
  const sy = clamp((img.height - sh) * anchorY, 0, Math.max(0, img.height - sh));
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawDavySkewedPanels(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  winX: number,
  winY: number,
  winW: number,
  winH: number
) {
  // 4×4 sprite sheet of 16 pirate portraits; slice portraits 4, 0, 15 into 3 skewed manga panels!
  ctx.fillStyle = "#180F30";
  ctx.fillRect(winX, winY, winW, winH);

  const cellW = img.width / 4;
  const cellH = img.height / 4;
  const skewShift = 72;
  const panelSpecs = [
    { id: 4, x0: winX - 24, x1: winX + winW * 0.365, center: false },
    { id: 15, x0: winX + winW * 0.635, x1: winX + winW + 24, center: false },
    { id: 0, x0: winX + winW * 0.315, x1: winX + winW * 0.685, center: true },
  ];

  panelSpecs.forEach(({ id, x0, x1, center }) => {
    const col = id % 4;
    const row = Math.floor(id / 4);
    const sx = col * cellW;
    const sy = row * cellH;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0 + skewShift * 0.5, winY);
    ctx.lineTo(x1 + skewShift * 0.5, winY);
    ctx.lineTo(x1 - skewShift * 0.5, winY + winH);
    ctx.lineTo(x0 - skewShift * 0.5, winY + winH);
    ctx.closePath();
    ctx.clip();

    const boxX = x0 - skewShift * 0.5;
    const boxW = x1 - x0 + skewShift;
    const scale = Math.max(boxW / cellW, winH / cellH) * 1.06;
    const dw = cellW * scale;
    const dh = cellH * scale;
    const drawX = boxX + (boxW - dw) * 0.5;
    const drawY = winY + (winH - dh) * 0.38;
    ctx.drawImage(img, sx, sy, cellW, cellH, drawX, drawY, dw, dh);
    ctx.restore();

    // Crisp manga panel dividers (white inner accent on center panel 0, dark ink outer)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0 + skewShift * 0.5, winY);
    ctx.lineTo(x1 + skewShift * 0.5, winY);
    ctx.lineTo(x1 - skewShift * 0.5, winY + winH);
    ctx.lineTo(x0 - skewShift * 0.5, winY + winH);
    ctx.closePath();
    if (center) {
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.strokeStyle = "#180F30";
      ctx.lineWidth = 6;
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#180F30";
      ctx.lineWidth = 8;
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawFallbackCelArt(
  ctx: CanvasRenderingContext2D,
  game: ArcadeGameItem,
  winX: number,
  winY: number,
  winW: number,
  winH: number
) {
  const g = ctx.createLinearGradient(winX, winY, winX, winY + winH);
  if (game.artMode === "king") {
    g.addColorStop(0, "#0284C7");
    g.addColorStop(0.58, "#38BDF8");
    g.addColorStop(0.62, "#0C4A6E");
    g.addColorStop(1, "#082F49");
  } else if (game.artMode === "escape") {
    g.addColorStop(0, "#1E293B");
    g.addColorStop(0.5, "#312E81");
    g.addColorStop(1, "#0F172A");
  } else {
    g.addColorStop(0, "#4C0519");
    g.addColorStop(0.5, "#881337");
    g.addColorStop(1, "#180F30");
  }
  ctx.fillStyle = g;
  ctx.fillRect(winX, winY, winW, winH);

  // Sunburst rays behind cel silhouette
  ctx.save();
  ctx.translate(winX + winW * 0.5, winY + winH * 0.45);
  ctx.fillStyle = "rgba(253, 224, 71, 0.22)";
  for (let i = 0; i < 12; i++) {
    ctx.rotate((Math.PI * 2) / 12);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-28, -420);
    ctx.lineTo(28, -420);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Bold emblem silhouette so frame 0 reads vividly even before WebP decodes
  ctx.save();
  ctx.translate(winX + winW * 0.5, winY + winH * 0.5);
  ctx.fillStyle = game.accentHex;
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#FDE047";
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 84px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(game.mangaKanji, 0, 4);
  ctx.restore();
}

function drawTrophyIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#FDE047";
  ctx.strokeStyle = "#FDE047";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-size * 0.45, -size * 0.45);
  ctx.lineTo(size * 0.45, -size * 0.45);
  ctx.lineTo(size * 0.3, size * 0.08);
  ctx.quadraticCurveTo(0, size * 0.28, -size * 0.3, size * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, size * 0.18);
  ctx.lineTo(0, size * 0.44);
  ctx.moveTo(-size * 0.32, size * 0.44);
  ctx.lineTo(size * 0.32, size * 0.44);
  ctx.stroke();
  ctx.restore();
}

function createWantedGamePosterTexture(
  game: ArcadeGameItem,
  index: number,
  initialBestScore: number,
  maxAnisotropy: number,
  tracker: ResourceTracker
): { texture: THREE.CanvasTexture; redraw: (bestScore: number) => void } {
  const W = 1024;
  const H = 1320;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  let loadedImg: HTMLImageElement | undefined;
  let currentScore = initialBestScore;

  const drawPoster = (bestScore: number) => {
    currentScore = bestScore;
    ctx.clearRect(0, 0, W, H);

    // 1. Warm Aged One Piece Wanted-Poster Parchment Canvas
    const parch = ctx.createLinearGradient(0, 0, W, H);
    parch.addColorStop(0, "#F9EED3");
    parch.addColorStop(0.5, "#F2DFB8");
    parch.addColorStop(1, "#E5CB96");
    ctx.fillStyle = parch;
    ctx.fillRect(0, 0, W, H);

    // Subtle vintage paper fiber grain
    ctx.fillStyle = "rgba(120, 74, 24, 0.065)";
    for (let i = 0; i < 64; i++) {
      ctx.fillRect((i * 113) % W, (i * 67) % H, 34 + (i % 5) * 16, 2.5);
    }

    // Double Crisp Ink + Bronze Bounty Border
    ctx.strokeStyle = "#261308";
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, W - 16, H - 16);
    ctx.strokeStyle = "#8C5A2B";
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    // 2. TOP HEADER: WANTED · SOLDIER DOCK #01
    ctx.fillStyle = "#6B3A14";
    ctx.font = "900 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `WANTED  ·  SOLDIER DOCK #${game.channelNumber}`,
      W / 2,
      62
    );

    ctx.fillStyle = "#261308";
    ctx.font = "900 76px Georgia, 'Times New Roman', serif";
    ctx.fillText("W A N T E D", W / 2, 126);

    // Left Dock Channel Pill
    fillRoundRect(ctx, 48, 88, 132, 56, 12);
    ctx.fillStyle = game.accentHex;
    ctx.fill();
    ctx.strokeStyle = "#261308";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 26px ui-monospace, monospace";
    ctx.fillText(`CH ${String(index + 1).padStart(2, "0")}`, 114, 117);

    // Right Kanji Seal
    fillRoundRect(ctx, W - 180, 88, 132, 56, 12);
    ctx.fillStyle = "#261308";
    ctx.fill();
    ctx.fillStyle = "#FDE047";
    ctx.font = "900 28px system-ui, sans-serif";
    ctx.fillText(game.mangaKanji, W - 114, 117);

    // 3. HUGE REAL GAME ARTWORK WINDOW
    const winX = 52;
    const winY = 178;
    const winW = W - 104; // 920
    const winH = 616;

    ctx.save();
    ctx.beginPath();
    ctx.rect(winX, winY, winW, winH);
    ctx.clip();

    if (loadedImg) {
      if (game.artMode === "davy") {
        drawDavySkewedPanels(ctx, loadedImg, winX, winY, winW, winH);
      } else if (game.artMode === "king") {
        // Golden ship & skull sail framing
        drawCoverAnchored(ctx, loadedImg, winX, winY, winW, winH, 0.78, 0.42, 1.04);
      } else if (game.artMode === "escape") {
        // Top-aligned breakout composition: prison tower + golden sunburst + Gear 5 leap
        drawCoverAnchored(ctx, loadedImg, winX, winY, winW, winH, 0.68, 0.0, 1.04);
      } else {
        drawCoverAnchored(ctx, loadedImg, winX, winY, winW, winH, 0.5, 0.5, 1.0);
      }

      // Subtle inner vignette rim to seat artwork inside parchment frame
      const vig = ctx.createLinearGradient(0, winY, 0, winY + winH);
      vig.addColorStop(0, "rgba(18, 9, 30, 0.22)");
      vig.addColorStop(0.14, "rgba(18, 9, 30, 0)");
      vig.addColorStop(0.8, "rgba(18, 9, 30, 0)");
      vig.addColorStop(1, "rgba(18, 9, 30, 0.36)");
      ctx.fillStyle = vig;
      ctx.fillRect(winX, winY, winW, winH);
    } else {
      drawFallbackCelArt(ctx, game, winX, winY, winW, winH);
    }

    // Manga Shout Sticker top-right inside art window
    ctx.save();
    ctx.translate(winX + winW - 24, winY + 46);
    ctx.rotate(-0.045);
    ctx.font = "900 24px system-ui, -apple-system, sans-serif";
    const sW = ctx.measureText(game.shoutText).width + 38;
    fillRoundRect(ctx, -sW, -22, sW, 44, 11);
    ctx.fillStyle = "#FDE047";
    ctx.fill();
    ctx.strokeStyle = "#1B1136";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = "#1B1136";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(game.shoutText, -18, 1);
    ctx.restore();

    // Personal Best Trophy Ribbon inside bottom-left of artwork window if bestScore > 0!
    if (bestScore > 0) {
      const bestLabel = `BEST · ${game.record(bestScore)}`;
      ctx.font = "800 24px ui-monospace, SFMono-Regular, Menlo, monospace";
      const badgeW = Math.min(winW - 44, ctx.measureText(bestLabel).width + 78);
      const bx = winX + 20;
      const by = winY + winH - 70;

      fillRoundRect(ctx, bx, by, badgeW, 50, 12);
      ctx.fillStyle = "#140B26";
      ctx.fill();
      ctx.strokeStyle = "#FDE047";
      ctx.lineWidth = 3.5;
      ctx.stroke();

      drawTrophyIcon(ctx, bx + 28, by + 25, 24);
      ctx.fillStyle = "#FEF9C3";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(bestLabel, bx + 52, by + 26);
    }

    ctx.restore();

    // Heavy ink border around artwork window
    ctx.strokeStyle = "#261308";
    ctx.lineWidth = 8;
    ctx.strokeRect(winX, winY, winW, winH);

    // 4. GENRE STAMP + MONUMENTAL GAME TITLE + FEATURE TAGS
    ctx.fillStyle = "#6B3A14";
    ctx.font = "900 24px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `✦  ${game.bountyStamp}  ·  PLAYABLE CARTRIDGE  ✦`,
      W / 2,
      834
    );

    // Auto-fit bold serif Game Title
    const titleUpper = game.title.toUpperCase();
    let titleSize = 72;
    ctx.font = `900 ${titleSize}px Georgia, 'Times New Roman', serif`;
    while (ctx.measureText(titleUpper).width > W - 116 && titleSize > 44) {
      titleSize -= 4;
      ctx.font = `900 ${titleSize}px Georgia, 'Times New Roman', serif`;
    }
    ctx.fillStyle = "#1D0E05";
    ctx.fillText(titleUpper, W / 2, 910);

    // Ornate Divider Rule
    ctx.strokeStyle = "#8C5A2B";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(92, 964);
    ctx.lineTo(W / 2 - 42, 964);
    ctx.moveTo(W / 2 + 42, 964);
    ctx.lineTo(W - 92, 964);
    ctx.stroke();
    ctx.fillStyle = game.accentHex;
    ctx.font = "900 28px Georgia, serif";
    ctx.fillText("★", W / 2, 965);

    // Short Feature Tags Row
    const tagLine = game.tags.join("   ·   ");
    ctx.font = "900 24px ui-monospace, SFMono-Regular, Menlo, monospace";
    const tagBoxW = Math.min(W - 104, ctx.measureText(tagLine).width + 58);
    fillRoundRect(ctx, (W - tagBoxW) / 2, 996, tagBoxW, 56, 14);
    ctx.fillStyle = "#261308";
    ctx.fill();
    ctx.strokeStyle = game.accentHex;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = "#FDE047";
    ctx.fillText(tagLine, W / 2, 1025);

    // Detail Subtitle
    ctx.fillStyle = "#3E2210";
    ctx.font = "700 28px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "top";
    const detailLines = wrapCanvasText(ctx, game.detail, W - 140, 2);
    detailLines.forEach((ln, li) => {
      ctx.fillText(ln, W / 2, 1076 + li * 38);
    });

    // Bottom Cartridge Action Strip
    const stripY = 1196;
    fillRoundRect(ctx, 56, stripY, W - 112, 74, 16);
    ctx.fillStyle = "#1A0D2B";
    ctx.fill();
    ctx.strokeStyle = "#261308";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#FDE68A";
    ctx.font = "800 22px ui-monospace, monospace";
    ctx.fillText("TS + HTML5 CANVAS  ·  INSTANT PLAY", 84, stripY + 38);

    fillRoundRect(ctx, W - 302, stripY + 11, 222, 52, 11);
    ctx.fillStyle = "#F59E0B";
    ctx.fill();
    ctx.fillStyle = "#1B1136";
    ctx.font = "900 24px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("▶ LAUNCH GAME", W - 191, stripY + 38);
  };

  drawPoster(initialBestScore);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;

  if (game.art && typeof window !== "undefined") {
    const img = new window.Image();
    img.onload = () => {
      loadedImg = img;
      drawPoster(currentScore);
      tex.needsUpdate = true;
    };
    img.src = game.art;
  }

  tracker.trackTex(tex);

  return {
    texture: tex,
    redraw: (nextBestScore: number) => {
      if (nextBestScore === currentScore) return;
      drawPoster(nextBestScore);
      tex.needsUpdate = true;
    },
  };
}

/* ============================================================================
   CUSTOM 640×825 CRIMSON & GOLD ROAD PONEGLYPH CARTRIDGE BACKPLATE
   ============================================================================ */

function createPoneglyphGameBackTexture(
  game: ArcadeGameItem,
  index: number,
  maxAnisotropy: number,
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const W = 640;
  const H = 825;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#4C0C18");
  bg.addColorStop(0.5, "#6E1324");
  bg.addColorStop(1, "#3A0812");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Carved Ancient Road Poneglyph Glyph Grid
  ctx.strokeStyle = "rgba(253, 224, 71, 0.16)";
  ctx.lineWidth = 2.4;
  for (let gx = 48; gx < W - 40; gx += 58) {
    for (let gy = 54; gy < H - 48; gy += 58) {
      ctx.strokeRect(gx, gy, 36, 36);
      if ((gx + gy) % 3 === 0) {
        ctx.beginPath();
        ctx.moveTo(gx + 8, gy + 18);
        ctx.lineTo(gx + 28, gy + 18);
        ctx.moveTo(gx + 18, gy + 8);
        ctx.lineTo(gx + 18, gy + 28);
        ctx.stroke();
      }
    }
  }

  // Ornate Double Gold & Obsidian Border
  ctx.strokeStyle = "#16070B";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 5;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Header metadata
  ctx.fillStyle = "#FDE047";
  ctx.font = "900 22px ui-monospace, monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(`SOLDIER DOCK #${String(index + 1).padStart(2, "0")}`, 44, 42);
  ctx.textAlign = "right";
  ctx.fillText(game.mangaKanji, W - 44, 42);

  // Thousand Sunny Sunburst Medallion Center
  ctx.save();
  ctx.translate(W / 2, H / 2 - 48);
  ctx.fillStyle = "#F59E0B";
  for (let r = 0; r < 12; r++) {
    ctx.save();
    ctx.rotate((r * Math.PI) / 6);
    ctx.beginPath();
    ctx.moveTo(0, -138);
    ctx.lineTo(22, -82);
    ctx.lineTo(-22, -82);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 84, 0, Math.PI * 2);
  ctx.fillStyle = "#24070D";
  ctx.fill();
  ctx.strokeStyle = "#FDE047";
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = "#FDE047";
  ctx.font = "900 54px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`#${game.channelNumber}`, 0, 2);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFBEB";
  ctx.font = "900 40px Georgia, serif";
  ctx.textBaseline = "middle";
  ctx.fillText(game.title.toUpperCase(), W / 2, H / 2 + 140);

  ctx.fillStyle = "#FDE68A";
  ctx.font = "800 20px ui-monospace, monospace";
  ctx.fillText(`${game.bountyStamp}  ·  ROAD PONEGLYPH`, W / 2, H / 2 + 196);

  ctx.fillStyle = "rgba(253, 224, 71, 0.78)";
  ctx.font = "800 18px ui-monospace, monospace";
  ctx.fillText("GRAND LINE ARCADE · CLICK TO SPIN", W / 2, H - 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(6, maxAnisotropy);
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

/* ============================================================================
   1024×1024 THOUSAND SUNNY SOLDIER DOCK EMERALD TURF & BRASS TURNTABLE
   ============================================================================ */

function createSoldierDockTurntableTexture(
  games: readonly ArcadeGameItem[],
  maxAnisotropy: number,
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const S = 1024;
  const cx = S / 2;
  const cy = S / 2;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d")!;

  ctx.clearRect(0, 0, S, S);

  // Outer Ink + Crimson Thousand Sunny Hull Ring
  ctx.beginPath();
  ctx.arc(cx, cy, 494, 0, Math.PI * 2);
  ctx.fillStyle = "#241428";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 488, 0, Math.PI * 2);
  ctx.fillStyle = "#991B1B";
  ctx.fill();

  // Forged Brass Gear Track Ring
  ctx.beginPath();
  ctx.arc(cx, cy, 456, 0, Math.PI * 2);
  ctx.fillStyle = "#D97706";
  ctx.fill();

  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = "#1E0F24";
    ctx.fillRect(-5, 434, 10, 22);
    ctx.restore();
  }

  // Signature Thousand Sunny Emerald Grass Lawn Ring
  ctx.beginPath();
  ctx.arc(cx, cy, 424, 0, Math.PI * 2);
  const turf = ctx.createRadialGradient(cx, cy, 240, cx, cy, 424);
  turf.addColorStop(0, "#15803D");
  turf.addColorStop(0.65, "#166534");
  turf.addColorStop(1, "#14532D");
  ctx.fillStyle = turf;
  ctx.fill();

  // Inner Warm Ivory/Sand Compass Stone Deck
  ctx.beginPath();
  ctx.arc(cx, cy, 316, 0, Math.PI * 2);
  const stone = ctx.createRadialGradient(cx, cy, 60, cx, cy, 316);
  stone.addColorStop(0, "#FEF3C7");
  stone.addColorStop(0.65, "#E8D2A6");
  stone.addColorStop(1, "#C5A065");
  ctx.fillStyle = stone;
  ctx.fill();

  // Radial Soldier Dock Sector Dividers
  const n = Math.max(1, games.length);
  const step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const midAngle = i * step + step * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(midAngle) * 140, cy + Math.cos(midAngle) * 140);
    ctx.lineTo(cx + Math.sin(midAngle) * 424, cy + Math.cos(midAngle) * 424);
    ctx.strokeStyle = "#1F1229";
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = "rgba(253, 224, 71, 0.6)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Thousand Sunny 12-Ray Golden Sun Emblem radiating from center pedestal
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 6);
    ctx.beginPath();
    ctx.moveTo(0, 290);
    ctx.lineTo(24, 148);
    ctx.lineTo(-24, 148);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? "#F59E0B" : "#EA580C";
    ctx.fill();
    ctx.strokeStyle = "#2A1408";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Concentric Brass Ring Trim
  [488, 456, 424, 316, 152].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? "#1B0E24" : "#FDE047";
    ctx.lineWidth = idx === 0 ? 10 : 5;
    ctx.stroke();
  });

  // Glowing Numbered Soldier Dock Channel Medallions
  const slotR = 370;
  const badgeR = n > 10 ? 28 : 38;
  games.forEach((game, idx) => {
    const theta = idx * step;
    const bx = cx + Math.sin(theta) * slotR;
    const by = cy + Math.cos(theta) * slotR;

    ctx.beginPath();
    ctx.arc(bx, by, badgeR + 6, 0, Math.PI * 2);
    ctx.fillStyle = "#160D28";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = game.accentHex;
    ctx.fill();
    ctx.strokeStyle = "#FEF08A";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-theta);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `900 ${n > 10 ? 22 : 28}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(game.channelNumber, 0, 1);
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

/* ============================================================================
   SCENE RIG TYPES
   ============================================================================ */

type MotionMode = "idle" | "dragging" | "coasting" | "spring" | "roulette";

interface GameMonolithRig {
  game: ArcadeGameItem;
  index: number;
  baseTheta: number;
  group: THREE.Group;
  frontMat: THREE.ShaderMaterial;
  backMat: THREE.MeshBasicMaterial;
  slabMat: THREE.MeshToonMaterial;
  trimMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
  redrawPoster: (bestScore: number) => void;
  hoverAmount: number;
}

interface BurstPuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface FloatingParticle {
  mesh: THREE.Mesh;
  angle: number;
  radius: number;
  y: number;
  speedY: number;
  speedA: number;
  phase: number;
}

/* ============================================================================
   MAIN COMPONENT: SunnyGameDockStage
   ============================================================================ */

export function SunnyGameDockStage({
  games,
  scores,
  isDark,
  selectedIndex,
  onActiveIndexChange,
  onHoverReadout,
}: SunnyGameDockStageProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const hudCardRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<SunnyDockAudio | null>(null);
  const timersRef = useRef<number[]>([]);
  const posterRedrawersRef = useRef<Array<(score: number) => void>>([]);
  const lastEmittedIndexRef = useRef<number>(selectedIndex ?? 0);

  const [activeIndex, setActiveIndex] = useState(selectedIndex ?? 0);
  const [moonNight, setMoonNight] = useState(isDark);
  const [hoveredGameId, setHoveredGameId] = useState<string | null>(null);
  const [hoveredCore, setHoveredCore] = useState(false);
  const [rouletteActive, setRouletteActive] = useState(false);
  const [impactCut, setImpactCut] = useState(false);
  const [jetLockBanner, setJetLockBanner] = useState<string | null>(null);
  const [shoutStamp, setShoutStamp] = useState<{
    id: number;
    text: string;
    katakana?: string;
  } | null>(null);
  const [sfxEnabled, setSfxEnabled] = useState(false);
  const [webglStatus, setWebglStatus] = useState<"ready" | "fallback">("ready");

  const count = games.length;
  const safeActiveIndex = count > 0 ? clamp(activeIndex, 0, count - 1) : 0;
  const activeGame = games[safeActiveIndex] ?? games[0];
  const activeBestScore = scores[safeActiveIndex] ?? 0;
  const gamesKey = useMemo(() => games.map((g) => g.id).join("|"), [games]);

  // Automatically sync Water 7 Sunset (Light) <-> Onigashima Full Moon (Dark) with isDark prop
  useEffect(() => {
    setMoonNight(isDark);
  }, [isDark]);

  const moonRef = useRef(moonNight);
  moonRef.current = moonNight;
  const sfxRef = useRef(sfxEnabled);
  sfxRef.current = sfxEnabled;
  const gamesRef = useRef(games);
  gamesRef.current = games;
  const scoresRef = useRef(scores);
  scoresRef.current = scores;
  const activeIndexRef = useRef(safeActiveIndex);
  activeIndexRef.current = safeActiveIndex;
  const reducedMotionRef = useRef(false);
  const onActiveIndexChangeRef = useRef(onActiveIndexChange);
  onActiveIndexChangeRef.current = onActiveIndexChange;
  const onHoverReadoutRef = useRef(onHoverReadout);
  onHoverReadoutRef.current = onHoverReadout;

  const simActionsRef = useRef<{
    spinToIndex: (
      idx: number,
      opts?: { direction?: 1 | -1; instant?: boolean; forcePulse?: boolean }
    ) => void;
    step: (dir: 1 | -1) => void;
    triggerCoupDeBurst: () => void;
  } | null>(null);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const flashShout = useCallback(
    (text: string, katakana?: string, durationMs = 1450) => {
      setShoutStamp((prev) => ({
        id: (prev?.id ?? 0) + 1,
        text,
        katakana,
      }));
      scheduleTimer(() => {
        setShoutStamp((curr) => (curr && curr.text === text ? null : curr));
      }, durationMs);
    },
    [scheduleTimer]
  );

  const launchGame = useCallback(
    (gameId: string) => {
      try {
        window.history.replaceState(window.history.state, "", "#gl-arcade");
      } catch {
        // ignore history errors in restricted contexts
      }
      router.push(`/play/${gameId}`);
    },
    [router]
  );

  const launchGameRef = useRef(launchGame);
  launchGameRef.current = launchGame;

  const emitIndexChange = useCallback((idx: number) => {
    lastEmittedIndexRef.current = idx;
    setActiveIndex(idx);
    onActiveIndexChangeRef.current?.(idx);
  }, []);

  const onSlotPreviewRef = useRef<(idx: number) => void>(() => {});
  const onCommitLockRef = useRef<
    (idx: number, opts: { fromRoulette: boolean }) => void
  >(() => {});
  const onRouletteStateRef = useRef<(active: boolean) => void>(() => {});
  const onLockImpactRef = useRef<
    (payload: { idx: number; loud: boolean; gameTitle: string }) => void
  >(() => {});

  useEffect(() => {
    onSlotPreviewRef.current = (idx: number) => {
      emitIndexChange(idx);
    };
    onRouletteStateRef.current = (active: boolean) => {
      setRouletteActive(active);
    };
    onCommitLockRef.current = (idx: number, { fromRoulette }) => {
      const game = gamesRef.current[idx];
      if (!game) return;
      emitIndexChange(idx);
      if (!fromRoulette) {
        flashShout(game.shoutText, game.mangaKanji, 1250);
      }
    };
    onLockImpactRef.current = ({ idx, loud, gameTitle }) => {
      const reduced = reducedMotionRef.current;
      if (sfxRef.current) {
        if (!audioRef.current) audioRef.current = new SunnyDockAudio();
        if (loud) {
          audioRef.current.playCoupDeBurstClimax();
        } else {
          audioRef.current.playDockLock(1.0 + (idx % 4) * 0.06);
        }
      }
      if (loud) {
        if (!reduced) {
          setImpactCut(true);
          scheduleTimer(() => setImpactCut(false), 90);
        }
        setJetLockBanner(gameTitle);
        flashShout("JET LOCK-ON!!", "クードバースト!!", 1700);
        scheduleTimer(() => setJetLockBanner(null), 2000);
      }
    };
  }, [emitIndexChange, flashShout, scheduleTimer]);

  // Sync external selectedIndex changes (e.g. clicking a quick-launch card below the 3D dock)
  useEffect(() => {
    if (
      typeof selectedIndex !== "number" ||
      selectedIndex < 0 ||
      selectedIndex >= count
    ) {
      return;
    }
    if (selectedIndex === lastEmittedIndexRef.current) return;
    lastEmittedIndexRef.current = selectedIndex;
    if (simActionsRef.current) {
      simActionsRef.current.spinToIndex(selectedIndex, { forcePulse: true });
    } else {
      setActiveIndex(selectedIndex);
    }
  }, [selectedIndex, count]);

  // Redraw 3D Wanted-Poster textures in-place whenever live localStorage scores update
  useEffect(() => {
    posterRedrawersRef.current.forEach((redraw, idx) => {
      redraw(scores[idx] ?? 0);
    });
  }, [scores]);

  useEffect(() => {
    return () => {
      clearTimers();
      audioRef.current?.dispose();
    };
  }, [clearTimers]);

  /* ==========================================================================
     THREE.JS THOUSAND SUNNY SOLDIER DOCK × ETERNAL LOG POSE GAME ENGINE
     ========================================================================== */
  useEffect(() => {
    const host = canvasHostRef.current;
    const container = containerRef.current;
    if (!host || !container || games.length === 0) return;

    if (!supportsWebGL()) {
      setWebglStatus("fallback");
      return;
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = motionQuery.matches;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    motionQuery.addEventListener("change", handleMotionChange);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      motionQuery.removeEventListener("change", handleMotionChange);
      setWebglStatus("fallback");
      return;
    }

    setWebglStatus("ready");
    const tracker = new ResourceTracker();

    const initW = Math.max(280, host.clientWidth || 960);
    const initH = Math.max(360, host.clientHeight || 680);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "pan-y";
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const n = games.length;
    const stepRad = (Math.PI * 2) / n;
    const metrics = computeGameRotundaMetrics(n);
    const {
      ringRadiusX,
      ringRadiusZ,
      cardW,
      cardH,
      drumY,
      turntableRadius,
      camY,
      lookY,
      useFrontArcYaw,
    } = metrics;

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x4c2139, 0.0115);
    scene.fog = fog;

    const getBaseFov = (w: number) => (w < 640 ? 54 : 50);
    const getBaseCamDist = (w: number) =>
      w < 640
        ? metrics.camDistMobile
        : w < 960
          ? metrics.camDistTablet
          : metrics.camDistDesktop;

    let baseFov = getBaseFov(initW);
    let baseCamDist = getBaseCamDist(initW);

    const camera = new THREE.PerspectiveCamera(
      baseFov,
      initW / initH,
      0.1,
      170
    );
    const lookTarget = new THREE.Vector3(0, lookY, 0);
    camera.position.set(0, camY, baseCamDist);
    camera.lookAt(lookTarget);
    scene.add(camera);

    const fovRig = { fov: baseFov };
    let fovTween: gsap.core.Tween | gsap.core.Timeline | null = null;

    // Warm Water 7 Sunset / Onigashima Full Moon Anime Lighting
    const hemiLight = new THREE.HemisphereLight(0xffdfaa, 0x3b1548, 0.98);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1cc, 1.55);
    keyLight.position.set(6, 12, 9);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfb923c, 1.2);
    rimLight.position.set(0, 7, -15);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0xfbbf24, 2.5, 18, 1.35);
    coreLight.position.set(0, 2.1, 0.8);
    scene.add(coreLight);

    const toonGradient = createToonGradientMap(tracker);
    const inkMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x160b24, side: THREE.BackSide })
    );

    /* ------------------------------------------------------------------------
       1. WATER 7 GOLDEN SUNSET <-> ONIGASHIMA FULL MOON GLSL SKY DOME
       ------------------------------------------------------------------------ */
    const skyUniforms = {
      uTime: { value: 0 },
      uMoon: { value: moonRef.current ? 1 : 0 },
      uBurst: { value: 0 },
    };
    const skyDome = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(84, 36, 22)),
      tracker.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: SUNNY_SKY_VS,
          fragmentShader: SUNNY_SKY_FS,
          uniforms: skyUniforms,
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
        })
      )
    );
    scene.add(skyDome);

    /* ------------------------------------------------------------------------
       2. DISTANT WATER 7 ARCHES & CRIMSON TORII SILHOUETTES + HARBOR SHEEN
       ------------------------------------------------------------------------ */
    const horizonGroup = new THREE.Group();
    scene.add(horizonGroup);

    const silhouetteMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0x3c1e3b,
        gradientMap: toonGradient,
      })
    );
    const crimsonToriiMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0xb91c1c,
        gradientMap: toonGradient,
      })
    );
    const goldMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0xf59e0b,
        gradientMap: toonGradient,
      })
    );
    const brassMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0x92400e,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.85,
      })
    );

    const harborMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x1c2548 })
    );
    const harborDisk = new THREE.Mesh(
      tracker.trackGeo(new THREE.CircleGeometry(74, 48)),
      harborMat
    );
    harborDisk.rotation.x = -Math.PI / 2;
    harborDisk.position.y = -2.2;
    horizonGroup.add(harborDisk);

    const buildToriiGate = (x: number, z: number, rotY: number, scale: number) => {
      const g = new THREE.Group();
      g.position.set(x, -2.2, z);
      g.rotation.y = rotY;
      g.scale.setScalar(scale);

      const pillarGeo = tracker.trackGeo(
        new THREE.CylinderGeometry(0.28, 0.36, 7.6, 10)
      );
      [-2.1, 2.1].forEach((px) => {
        const p = new THREE.Mesh(pillarGeo, crimsonToriiMat);
        p.position.set(px, 3.8, 0);
        g.add(p);
      });
      const topBeam = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(6.8, 0.56, 0.65)),
        crimsonToriiMat
      );
      topBeam.position.set(0, 7.6, 0);
      g.add(topBeam);
      const topCap = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(7.3, 0.26, 0.78)),
        silhouetteMat
      );
      topCap.position.set(0, 7.98, 0);
      g.add(topCap);
      const subBeam = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(5.6, 0.38, 0.44)),
        crimsonToriiMat
      );
      subBeam.position.set(0, 6.3, 0);
      g.add(subBeam);
      const centerPlaque = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(0.62, 1.05, 0.48)),
        goldMat
      );
      centerPlaque.position.set(0, 6.95, 0);
      g.add(centerPlaque);
      horizonGroup.add(g);
    };
    buildToriiGate(-18.5, -26, 0.42, 1.45);
    buildToriiGate(18.5, -26, -0.42, 1.45);

    // Sculpted Water 7 Dock Arch Spires flanking the distant bay
    const buildWater7Arch = (x: number, z: number, rotY: number) => {
      const ag = new THREE.Group();
      ag.position.set(x, -2.2, z);
      ag.rotation.y = rotY;
      const archRing = new THREE.Mesh(
        tracker.trackGeo(new THREE.TorusGeometry(4.2, 0.52, 8, 22, Math.PI)),
        silhouetteMat
      );
      archRing.position.y = 4.6;
      ag.add(archRing);
      const legGeo = tracker.trackGeo(new THREE.BoxGeometry(1.15, 5.2, 1.15));
      [-4.2, 4.2].forEach((lx) => {
        const leg = new THREE.Mesh(legGeo, silhouetteMat);
        leg.position.set(lx, 2.6, 0);
        ag.add(leg);
      });
      horizonGroup.add(ag);
    };
    buildWater7Arch(-28, -36, 0.38);
    buildWater7Arch(28, -36, -0.38);

    /* ------------------------------------------------------------------------
       3. THOUSAND SUNNY SOLDIER DOCK EMERALD TURF & BRASS GEAR TURNTABLE
       ------------------------------------------------------------------------ */
    const dockGroup = new THREE.Group();
    scene.add(dockGroup);

    const outerRimR = Math.max(turntableRadius + 0.95, 6.4);
    const outerBaseMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0x26142c, gradientMap: toonGradient })
    );
    const sunnyCrimsonMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0xb91c1c, gradientMap: toonGradient })
    );
    const sunnyIvoryMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0xfef3c7, gradientMap: toonGradient })
    );

    const outerFloor = new THREE.Mesh(
      tracker.trackGeo(
        new THREE.CylinderGeometry(outerRimR + 0.5, outerRimR + 0.85, 1.45, 56)
      ),
      outerBaseMat
    );
    outerFloor.position.y = -0.84;
    dockGroup.add(outerFloor);

    // Bold Red & Ink Thousand Sunny Bulkhead Collar Ring
    const collarTorus = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(outerRimR + 0.15, 0.24, 10, 64)),
      sunnyCrimsonMat
    );
    collarTorus.rotation.x = Math.PI / 2;
    collarTorus.position.y = 0.08;
    dockGroup.add(collarTorus);

    const collarOut = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(outerRimR + 0.15, 0.28, 10, 64)),
      inkMat
    );
    collarOut.rotation.x = Math.PI / 2;
    collarOut.position.y = 0.08;
    dockGroup.add(collarOut);

    // 10 Glowing Thousand Sunny Warm Uplight Pylons
    const pylonBeaconMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      })
    );
    for (let p = 0; p < 10; p++) {
      const a = -Math.PI * 0.78 + (p / 9) * Math.PI * 1.56;
      const px = Math.sin(a) * (outerRimR + 0.12);
      const pz = -Math.cos(a) * (outerRimR + 0.12);

      const pylon = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 0.7, 10)),
        sunnyIvoryMat
      );
      pylon.position.set(px, 0.36, pz);
      dockGroup.add(pylon);

      const cap = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10)),
        goldMat
      );
      cap.position.set(px, 0.75, pz);
      dockGroup.add(cap);

      const orb = new THREE.Mesh(
        tracker.trackGeo(new THREE.SphereGeometry(0.12, 10, 8)),
        pylonBeaconMat
      );
      orb.position.set(px, 0.91, pz);
      dockGroup.add(orb);
    }

    // Counter-Rotating Forged Brass Clockwork Gear Ring
    const gearRingGroup = new THREE.Group();
    gearRingGroup.position.y = -0.02;
    dockGroup.add(gearRingGroup);

    const gearTorus = new THREE.Mesh(
      tracker.trackGeo(
        new THREE.TorusGeometry(turntableRadius + 0.28, 0.095, 8, 60)
      ),
      brassMat
    );
    gearTorus.rotation.x = Math.PI / 2;
    gearRingGroup.add(gearTorus);

    const toothGeo = tracker.trackGeo(new THREE.BoxGeometry(0.26, 0.12, 0.34));
    for (let t = 0; t < 28; t++) {
      const a = (t / 28) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, brassMat);
      tooth.position.set(
        Math.sin(a) * (turntableRadius + 0.44),
        0,
        Math.cos(a) * (turntableRadius + 0.44)
      );
      tooth.rotation.y = a;
      gearRingGroup.add(tooth);
    }

    // Spinning Soldier Dock Channel Turntable
    const turntablePivot = new THREE.Group();
    turntablePivot.position.y = 0.02;
    dockGroup.add(turntablePivot);

    const dockTex = createSoldierDockTurntableTexture(
      games,
      maxAnisotropy,
      tracker
    );
    const dockDiskGeo = tracker.trackGeo(
      new THREE.CircleGeometry(turntableRadius, 64)
    );
    dockDiskGeo.rotateX(-Math.PI / 2);
    const dockDiskMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ map: dockTex })
    );
    turntablePivot.add(new THREE.Mesh(dockDiskGeo, dockDiskMat));

    const dockRimMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.88,
      })
    );
    const dockRimTorus = new THREE.Mesh(
      tracker.trackGeo(
        new THREE.TorusGeometry(turntableRadius * 0.99, 0.056, 8, 64)
      ),
      dockRimMat
    );
    dockRimTorus.rotation.x = Math.PI / 2;
    dockRimTorus.position.y = 0.03;
    turntablePivot.add(dockRimTorus);

    // Fixed Front-Lock Golden Arrow Pointer at Front Center (+Z)
    const ptrShape = new THREE.Shape();
    ptrShape.moveTo(0, 0.42);
    ptrShape.lineTo(0.32, -0.2);
    ptrShape.lineTo(0, -0.05);
    ptrShape.lineTo(-0.32, -0.2);
    ptrShape.closePath();
    const ptrGeo = tracker.trackGeo(new THREE.ShapeGeometry(ptrShape));
    ptrGeo.rotateX(-Math.PI / 2);
    const ptrInk = new THREE.Mesh(
      ptrGeo,
      tracker.trackMat(
        new THREE.MeshBasicMaterial({ color: 0x160b24, side: THREE.DoubleSide })
      )
    );
    ptrInk.position.set(0, 0.055, turntableRadius + 0.24);
    ptrInk.scale.setScalar(1.26);
    dockGroup.add(ptrInk);

    const ptrMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
    );
    const ptrMesh = new THREE.Mesh(ptrGeo, ptrMat);
    ptrMesh.position.set(0, 0.06, turntableRadius + 0.24);
    dockGroup.add(ptrMesh);

    /* ------------------------------------------------------------------------
       4. MONUMENTAL 3D CEL-SHADED ETERNAL LOG POSE CRYSTAL ASTROLABE PEDESTAL
          Lion-Mane Sun Crest Collar + Counter-Rotating Armillary Rings + Live
          3D Magnetic Needle locking onto the active front Game Cartridge!
       ------------------------------------------------------------------------ */
    const logPoseRoot = new THREE.Group();
    logPoseRoot.position.set(0, 0.03, 0);
    dockGroup.add(logPoseRoot);

    const plinthBase = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(1.26, 1.48, 0.36, 24)),
      sunnyCrimsonMat
    );
    plinthBase.position.y = 0.18;
    logPoseRoot.add(plinthBase);
    const plinthBaseOut = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(1.3, 1.52, 0.38, 24)),
      inkMat
    );
    plinthBaseOut.position.y = 0.18;
    logPoseRoot.add(plinthBaseOut);

    const plinthCollar = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.98, 1.12, 0.4, 24)),
      brassMat
    );
    plinthCollar.position.y = 0.54;
    logPoseRoot.add(plinthCollar);

    // Thousand Sunny Lion-Mane Sun Crest Petals
    const petalGeo = tracker.trackGeo(new THREE.ConeGeometry(0.25, 0.66, 6));
    petalGeo.rotateX(Math.PI / 2);
    const maneGroup = new THREE.Group();
    maneGroup.position.y = 0.44;
    logPoseRoot.add(maneGroup);
    for (let m = 0; m < 12; m++) {
      const a = (m / 12) * Math.PI * 2;
      const petal = new THREE.Mesh(
        petalGeo,
        m % 2 === 0 ? goldMat : sunnyCrimsonMat
      );
      petal.position.set(Math.sin(a) * 1.32, 0, Math.cos(a) * 1.32);
      petal.rotation.y = a;
      maneGroup.add(petal);
      const pOut = new THREE.Mesh(petalGeo, inkMat);
      pOut.position.copy(petal.position);
      pOut.rotation.copy(petal.rotation);
      pOut.scale.setScalar(1.12);
      maneGroup.add(pOut);
    }

    // Glowing Game Channel Gems around the pedestal collar
    const gemSlots: Array<{
      gameId: string;
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
    }> = [];
    const gemGeo = tracker.trackGeo(
      new THREE.OctahedronGeometry(n <= 4 ? 0.14 : 0.1, 0)
    );
    games.forEach((game, idx) => {
      const a = (idx / n) * Math.PI * 2;
      const gMat = tracker.trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(game.accentHex),
          emissive: new THREE.Color(game.accentHex),
          emissiveIntensity: 0.45,
          roughness: 0.18,
          metalness: 0.3,
        })
      );
      const gm = new THREE.Mesh(gemGeo, gMat);
      gm.position.set(Math.sin(a) * 1.0, 0.82, Math.cos(a) * 1.0);
      logPoseRoot.add(gm);
      gemSlots.push({ gameId: game.id, mesh: gm, mat: gMat });
    });

    // Hovering Eternal Log Pose Crystal Astrolabe + Armillary Rings + Live Needle
    const astrolabeGroup = new THREE.Group();
    astrolabeGroup.position.y = 1.48;
    logPoseRoot.add(astrolabeGroup);

    const armillaryOuter = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(0.98, 0.048, 10, 40)),
      brassMat
    );
    armillaryOuter.rotation.x = 0.55;
    astrolabeGroup.add(armillaryOuter);

    const armillaryInner = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(0.8, 0.038, 10, 36)),
      goldMat
    );
    armillaryInner.rotation.y = 0.7;
    astrolabeGroup.add(armillaryInner);

    const domeMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.36,
        transparent: true,
        opacity: 0.4,
        roughness: 0.08,
        metalness: 0.15,
      })
    );
    astrolabeGroup.add(
      new THREE.Mesh(
        tracker.trackGeo(new THREE.SphereGeometry(0.62, 24, 18)),
        domeMat
      )
    );

    const innerRing = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(0.62, 0.026, 8, 36)),
      brassMat
    );
    innerRing.rotation.x = Math.PI / 2;
    astrolabeGroup.add(innerRing);

    const needlePivot = new THREE.Group();
    astrolabeGroup.add(needlePivot);
    const needleNorth = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(0.12, 0.56, 6)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xe11d48,
          emissiveIntensity: 1.35,
        })
      )
    );
    needleNorth.rotation.x = Math.PI / 2;
    needleNorth.position.z = 0.28;
    const needleSouth = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(0.095, 0.44, 6)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.95,
        })
      )
    );
    needleSouth.rotation.x = -Math.PI / 2;
    needleSouth.position.z = -0.23;
    const needleHub = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.13, 12, 10)),
      brassMat
    );
    needlePivot.add(needleNorth, needleSouth, needleHub);

    const coreHitMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(1.25, 1.35, 2.35, 16)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    coreHitMesh.position.y = 1.18;
    coreHitMesh.userData = { kind: "core" };
    logPoseRoot.add(coreHitMesh);

    /* ------------------------------------------------------------------------
       5. VOLUMETRIC 3D HAKI LIGHTNING RIBBONS + COUP DE BURST SHOCK RINGS
          (100% Volumetric 3D Box Segments — ZERO thin 1px Three.Line!)
       ------------------------------------------------------------------------ */
    const vfxGroup = new THREE.Group();
    scene.add(vfxGroup);

    const shockGeo = tracker.trackGeo(
      new THREE.TorusGeometry(1.0, 0.085, 10, 48)
    );
    shockGeo.rotateX(Math.PI / 2);
    const shockRings: Array<{
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      life: number;
      maxLife: number;
      maxScale: number;
      active: boolean;
    }> = [];
    for (let i = 0; i < 6; i++) {
      const mat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfde047,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(shockGeo, mat);
      mesh.visible = false;
      vfxGroup.add(mesh);
      shockRings.push({
        mesh,
        mat,
        life: 0,
        maxLife: 0.72,
        maxScale: 6.8,
        active: false,
      });
    }

    // 10 Volumetric 3D Conqueror's Haki Black-Core Lightning Ribbons
    const hakiSegGeo = tracker.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const hakiBolts: Array<{
      group: THREE.Group;
      outerSegs: THREE.Mesh[];
      innerSegs: THREE.Mesh[];
      outerMat: THREE.MeshBasicMaterial;
      innerMat: THREE.MeshBasicMaterial;
      life: number;
      maxLife: number;
      active: boolean;
    }> = [];
    for (let i = 0; i < 10; i++) {
      const bg = new THREE.Group();
      bg.visible = false;
      const outerMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0,
        })
      );
      const innerMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x09040f,
          transparent: true,
          opacity: 0,
        })
      );
      const outerSegs: THREE.Mesh[] = [];
      const innerSegs: THREE.Mesh[] = [];
      for (let s = 0; s < 6; s++) {
        const om = new THREE.Mesh(hakiSegGeo, outerMat);
        const im = new THREE.Mesh(hakiSegGeo, innerMat);
        bg.add(om, im);
        outerSegs.push(om);
        innerSegs.push(im);
      }
      vfxGroup.add(bg);
      hakiBolts.push({
        group: bg,
        outerSegs,
        innerSegs,
        outerMat,
        innerMat,
        life: 0,
        maxLife: 0.44,
        active: false,
      });
    }

    // 32 Pooled 3D Coup-de-Burst Cola Steam Clouds rising off the turntable & core
    const puffGeo = tracker.trackGeo(new THREE.SphereGeometry(0.28, 10, 8));
    const burstPuffs: BurstPuff[] = [];
    for (let i = 0; i < 32; i++) {
      const pm = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfef3c7,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(puffGeo, pm);
      mesh.visible = false;
      scene.add(mesh);
      burstPuffs.push({
        mesh,
        mat: pm,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.75,
        active: false,
      });
    }

    const spawnBurstPuff = (boost = 1, warmGold = false) => {
      const slot = burstPuffs.find((p) => !p.active);
      if (!slot) return;
      const a = Math.random() * Math.PI * 2;
      const r = 0.35 + Math.random() * 1.1;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.55 + Math.random() * 0.45;
      slot.pos.set(
        Math.cos(a) * r,
        0.55 + Math.random() * 0.9,
        Math.sin(a) * r
      );
      slot.vel.set(
        Math.cos(a) * (0.9 + Math.random() * 1.2) * boost,
        (2.4 + Math.random() * 2.0) * boost,
        Math.sin(a) * (0.9 + Math.random() * 1.2) * boost
      );
      slot.mat.color.set(warmGold ? "#FDE68A" : "#FFD1DC");
      slot.mesh.position.copy(slot.pos);
      slot.mesh.scale.setScalar(0.5);
      slot.mat.opacity = 0.68;
      slot.mesh.visible = true;
    };

    const spawnVolumetricHakiBurst = (
      colorHex: string,
      loud: boolean,
      crimson: boolean
    ) => {
      if (reducedMotionRef.current) return;
      const boltCount = loud ? 10 : 4;
      const tmpA = new THREE.Vector3();
      const tmpB = new THREE.Vector3();
      const tmpMid = new THREE.Vector3();
      const tmpDir = new THREE.Vector3();
      const xAxis = new THREE.Vector3(1, 0, 0);
      const tmpQ = new THREE.Quaternion();

      for (let b = 0; b < boltCount; b++) {
        const bolt = hakiBolts[b];
        bolt.active = true;
        bolt.life = 0;
        bolt.maxLife = (loud ? 0.5 : 0.32) + Math.random() * 0.1;
        bolt.outerMat.color.set(
          crimson
            ? b % 2 === 0
              ? "#F43F5E"
              : "#FDE047"
            : b % 2 === 0
              ? "#FBBF24"
              : colorHex
        );
        bolt.outerMat.opacity = 1;
        bolt.innerMat.opacity = 1;

        const baseAng =
          (b / boltCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const reach = (loud ? 5.8 : 3.4) + Math.random() * 1.4;
        const elev = (Math.random() - 0.05) * 2.4;
        const pts: THREE.Vector3[] = [];
        for (let s = 0; s <= 6; s++) {
          const frac = s / 6;
          const j = s === 0 ? 0 : (Math.random() - 0.5) * 0.72;
          const jY = s === 0 ? 0 : (Math.random() - 0.5) * 0.52;
          pts.push(
            new THREE.Vector3(
              Math.cos(baseAng) * reach * frac + Math.sin(baseAng) * j,
              1.5 + elev * frac + jY,
              Math.sin(baseAng) * reach * frac - Math.cos(baseAng) * j
            )
          );
        }
        for (let s = 0; s < 6; s++) {
          tmpA.copy(pts[s]);
          tmpB.copy(pts[s + 1]);
          const segLen = tmpA.distanceTo(tmpB);
          tmpMid.addVectors(tmpA, tmpB).multiplyScalar(0.5);
          tmpDir.subVectors(tmpB, tmpA).normalize();
          tmpQ.setFromUnitVectors(xAxis, tmpDir);
          const thick = (loud ? 0.135 : 0.09) * (1 - s * 0.12);
          bolt.outerSegs[s].position.copy(tmpMid);
          bolt.outerSegs[s].quaternion.copy(tmpQ);
          bolt.outerSegs[s].scale.set(segLen * 1.06, thick, thick);
          bolt.innerSegs[s].position.copy(tmpMid);
          bolt.innerSegs[s].position.z += 0.02;
          bolt.innerSegs[s].quaternion.copy(tmpQ);
          bolt.innerSegs[s].scale.set(
            segLen * 1.03,
            thick * 0.48,
            thick * 1.25
          );
        }
        bolt.group.visible = true;
      }
    };

    const triggerCorePulseVFX = (
      colorHex: string,
      loud: boolean,
      crimson: boolean
    ) => {
      gsap.killTweensOf(logPoseRoot.scale);
      gsap
        .timeline()
        .to(logPoseRoot.scale, {
          x: loud ? 1.2 : 1.1,
          y: loud ? 0.82 : 0.91,
          z: loud ? 1.2 : 1.1,
          duration: 0.08,
          ease: "power2.out",
        })
        .to(logPoseRoot.scale, {
          x: 1,
          y: 1,
          z: 1,
          duration: 0.46,
          ease: "elastic.out(1, 0.45)",
        });

      const ringConfigs = loud
        ? [
            {
              y: 0.16,
              maxScale: 8.2,
              maxLife: 0.95,
              color: crimson ? "#F43F5E" : "#FDE047",
            },
            { y: 1.48, maxScale: 6.2, maxLife: 0.74, color: "#FFFFFF" },
            { y: 1.48, maxScale: 4.8, maxLife: 0.58, color: colorHex },
          ]
        : [
            { y: 0.16, maxScale: 5.5, maxLife: 0.65, color: colorHex },
            { y: 1.48, maxScale: 3.6, maxLife: 0.52, color: "#FDE047" },
          ];
      let ri = 0;
      for (let i = 0; i < shockRings.length && ri < ringConfigs.length; i++) {
        const sr = shockRings[i];
        if (sr.active && i < shockRings.length - ringConfigs.length) continue;
        const cfg = ringConfigs[ri++];
        sr.active = true;
        sr.life = 0;
        sr.maxLife = cfg.maxLife;
        sr.maxScale = cfg.maxScale;
        sr.mat.color.set(cfg.color);
        sr.mat.opacity = 0.94;
        sr.mesh.position.set(0, cfg.y, 0);
        sr.mesh.scale.set(0.85, 1, 0.85);
        sr.mesh.visible = true;
      }

      spawnVolumetricHakiBurst(colorHex, loud, crimson);
    };

    /* ------------------------------------------------------------------------
       6. ORBITAL WANTED-POSTER × REAL GAME ARTWORK MONOLITH RING
       ------------------------------------------------------------------------ */
    const drumAnchor = new THREE.Group();
    drumAnchor.position.set(0, drumY, 0);
    scene.add(drumAnchor);

    const drumGroup = new THREE.Group();
    drumAnchor.add(drumGroup);

    const slabGeo = tracker.trackGeo(
      new THREE.BoxGeometry(cardW + 0.18, cardH + 0.18, 0.14)
    );
    const outlineGeo = tracker.trackGeo(
      new THREE.BoxGeometry(cardW + 0.28, cardH + 0.28, 0.22)
    );
    const trimGeo = tracker.trackGeo(
      new THREE.BoxGeometry(cardW + 0.22, cardH + 0.22, 0.088)
    );
    const glowGeo = tracker.trackGeo(
      new THREE.PlaneGeometry(cardW + 0.62, cardH + 0.62)
    );
    const faceGeo = tracker.trackGeo(new THREE.PlaneGeometry(cardW, cardH));

    // Soft radial halo behind locked front monolith
    const haloCanvas = document.createElement("canvas");
    haloCanvas.width = 256;
    haloCanvas.height = 256;
    const hctx = haloCanvas.getContext("2d")!;
    const hgrad = hctx.createRadialGradient(128, 128, 52, 128, 128, 126);
    hgrad.addColorStop(0, "rgba(255,255,255,0)");
    hgrad.addColorStop(0.62, "rgba(255,255,255,0.78)");
    hgrad.addColorStop(0.84, "rgba(255,255,255,0.32)");
    hgrad.addColorStop(1, "rgba(255,255,255,0)");
    hctx.fillStyle = hgrad;
    hctx.fillRect(0, 0, 256, 256);
    const haloTex = tracker.trackTex(new THREE.CanvasTexture(haloCanvas));
    haloTex.colorSpace = THREE.SRGBColorSpace;

    const cardRigs: GameMonolithRig[] = [];
    const raycastTargets: THREE.Object3D[] = [coreHitMesh];
    const redrawers: Array<(score: number) => void> = [];

    games.forEach((game, idx) => {
      const baseTheta = idx * stepRad;
      const cardGroup = new THREE.Group();
      cardGroup.position.set(
        Math.sin(baseTheta) * ringRadiusX,
        0,
        Math.cos(baseTheta) * ringRadiusZ
      );
      cardGroup.rotation.y = baseTheta;
      drumGroup.add(cardGroup);

      const slabMat = tracker.trackMat(
        new THREE.MeshToonMaterial({
          color: 0x26140c,
          gradientMap: toonGradient,
          transparent: true,
          opacity: 1,
        })
      );
      cardGroup.add(new THREE.Mesh(slabGeo, slabMat));
      cardGroup.add(new THREE.Mesh(outlineGeo, inkMat));

      const trimMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(game.accentHex),
          transparent: true,
          opacity: 0.94,
        })
      );
      const trimMesh = new THREE.Mesh(trimGeo, trimMat);
      trimMesh.position.z = 0.028;
      cardGroup.add(trimMesh);

      const glowMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          map: haloTex,
          color: new THREE.Color(game.accentHex),
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const glowMesh = new THREE.Mesh(glowGeo, glowMat);
      glowMesh.position.z = -0.026;
      cardGroup.add(glowMesh);

      // Front Face: 1024×1320 Wanted-Poster Game Cartridge with GPU Manga Screentone Shader
      const { texture: frontTex, redraw } = createWantedGamePosterTexture(
        game,
        idx,
        scoresRef.current[idx] ?? 0,
        maxAnisotropy,
        tracker
      );
      redrawers.push(redraw);

      const frontMat = createScreentonePortalMaterial(
        frontTex,
        game.accentHex,
        tracker
      );
      const frontMesh = new THREE.Mesh(faceGeo, frontMat);
      frontMesh.position.z = 0.082;
      frontMesh.userData = { kind: "card", index: idx, gameId: game.id };
      cardGroup.add(frontMesh);

      // Back Face: Crimson & Gold Carved Road Poneglyph Backplate
      const backTex = createPoneglyphGameBackTexture(
        game,
        idx,
        maxAnisotropy,
        tracker
      );
      const backMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          map: backTex,
          transparent: true,
          opacity: 0.95,
          side: THREE.FrontSide,
        })
      );
      const backMesh = new THREE.Mesh(faceGeo, backMat);
      backMesh.position.z = -0.082;
      backMesh.rotation.y = Math.PI;
      backMesh.userData = { kind: "card", index: idx, gameId: game.id };
      cardGroup.add(backMesh);

      raycastTargets.push(frontMesh, backMesh);

      cardRigs.push({
        game,
        index: idx,
        baseTheta,
        group: cardGroup,
        frontMat,
        backMat,
        slabMat,
        trimMat,
        glowMat,
        redrawPoster: redraw,
        hoverAmount: 0,
      });
    });

    posterRedrawersRef.current = redrawers;

    /* ------------------------------------------------------------------------
       7. DRIFTING PAPER SKY LANTERNS + WATER 7 SAKURA / ONIGASHIMA EMBERS
       ------------------------------------------------------------------------ */
    const lanternGroup = new THREE.Group();
    scene.add(lanternGroup);
    const lanternGeo = tracker.trackGeo(
      new THREE.CylinderGeometry(0.2, 0.15, 0.38, 8)
    );
    const lanternMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.9,
      })
    );
    const lanterns: FloatingParticle[] = [];
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(lanternGeo, lanternMat);
      lanternGroup.add(m);
      lanterns.push({
        mesh: m,
        angle: (i / 20) * Math.PI * 2 + Math.random() * 0.4,
        radius: 14 + Math.random() * 14,
        y: -0.5 + Math.random() * 12,
        speedY: 0.22 + Math.random() * 0.24,
        speedA: (Math.random() > 0.5 ? 1 : -1) * (0.04 + Math.random() * 0.04),
        phase: Math.random() * Math.PI * 2,
      });
    }

    const sakuraPetalGeo = tracker.trackGeo(new THREE.PlaneGeometry(0.15, 0.085));
    const petalMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbcfe8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    const petals: FloatingParticle[] = [];
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(sakuraPetalGeo, petalMat);
      scene.add(m);
      petals.push({
        mesh: m,
        angle: Math.random() * Math.PI * 2,
        radius: 2.6 + Math.random() * 11,
        y: Math.random() * 9.5,
        speedY: -(0.35 + Math.random() * 0.42),
        speedA: 0.18 + Math.random() * 0.25,
        phase: Math.random() * Math.PI * 2,
      });
    }

    /* ------------------------------------------------------------------------
       8. PHYSICS ENGINE (1:1 DRAG, MAGNETIC DETENTS & COUP DE BURST ROULETTE)
       ------------------------------------------------------------------------ */
    const initialIdx = clamp(activeIndexRef.current, 0, n - 1);
    let drumRad = -initialIdx * stepRad;
    let drumVel = 0;
    let mode: MotionMode = "idle";
    let springTarget = drumRad;
    let springStiffness = 215;
    let springDamping = 29.5;
    let lastSlot = initialIdx;
    let burstIntensity = 0;
    let camShake = 0;
    let puffAccum = 0;
    let hakiArcAccum = 0;
    let needleCurAngle = 0;

    const roulette = {
      startRad: 0,
      targetRad: 0,
      targetIdx: 0,
      startTime: 0,
      duration: 2150,
    };

    const playDetentTick = (pitch = 1, gainPeak = 0.075) => {
      if (!sfxRef.current) return;
      if (!audioRef.current) audioRef.current = new SunnyDockAudio();
      audioRef.current.playDetentTick(pitch, gainPeak);
    };

    const commitLock = (idx: number, fromRoulette: boolean) => {
      const game = gamesRef.current[idx] ?? games[idx];
      if (!game) return;
      onCommitLockRef.current(idx, { fromRoulette });
      onLockImpactRef.current({
        idx,
        loud: fromRoulette,
        gameTitle: game.title,
      });
      triggerCorePulseVFX(game.accentHex, fromRoulette, fromRoulette);
      if (!reducedMotionRef.current) {
        camShake = fromRoulette ? 0.22 : 0.06;
      }
    };

    const syncSlotCrossing = (rad: number, previewActive: boolean) => {
      const slot = Math.round(-rad / stepRad);
      if (slot !== lastSlot) {
        lastSlot = slot;
        const speedNorm = clamp(Math.abs(drumVel) / 14, 0, 1);
        const pitch =
          mode === "roulette"
            ? 0.94 + speedNorm * 0.65
            : 0.92 + speedNorm * 0.25;
        playDetentTick(pitch, mode === "roulette" ? 0.095 : 0.07);
        if (previewActive) {
          const frontIdx = mod(slot, n);
          if (frontIdx !== activeIndexRef.current) {
            onSlotPreviewRef.current(frontIdx);
          }
        }
      }
    };

    const cancelFovPunch = () => {
      if (fovTween) {
        fovTween.kill();
        fovTween = null;
      }
      if (Math.abs(fovRig.fov - baseFov) > 0.05) {
        fovTween = gsap.to(fovRig, {
          fov: baseFov,
          duration: 0.35,
          ease: "power2.out",
          onUpdate: () => {
            camera.fov = fovRig.fov;
            camera.updateProjectionMatrix();
          },
        });
      }
    };

    const spinToIndexIn3D = (
      targetIdx: number,
      opts?: { direction?: 1 | -1; instant?: boolean; forcePulse?: boolean }
    ) => {
      const clampedIdx = mod(targetIdx, n);
      if (mode === "roulette") {
        onRouletteStateRef.current(false);
        cancelFovPunch();
      }

      const desiredBase = -clampedIdx * stepRad;
      let delta = normalizeRad(desiredBase - drumRad);
      if (opts?.direction === 1 && delta > 0) delta -= Math.PI * 2;
      if (opts?.direction === -1 && delta < 0) delta += Math.PI * 2;

      if (Math.abs(delta) < 0.015 && opts?.forcePulse) {
        commitLock(clampedIdx, false);
        return;
      }

      const nextTarget = drumRad + delta;
      if (opts?.instant || reducedMotionRef.current) {
        drumRad = nextTarget;
        drumVel = 0;
        mode = "idle";
        lastSlot = Math.round(-nextTarget / stepRad);
        commitLock(clampedIdx, false);
        return;
      }

      springTarget = nextTarget;
      springStiffness = 215;
      springDamping = 29.5;
      mode = "spring";
    };

    const stepIn3D = (dir: 1 | -1) => {
      const currentSlot = mod(Math.round(-drumRad / stepRad), n);
      spinToIndexIn3D(currentSlot + dir, { direction: dir });
    };

    const triggerCoupDeBurstIn3D = () => {
      if (n <= 1) return;
      const currentIdx = mod(Math.round(-drumRad / stepRad), n);
      const candidates = Array.from({ length: n }, (_, i) => i).filter(
        (i) => i !== currentIdx
      );
      const winnerIdx =
        candidates[Math.floor(Math.random() * candidates.length)] ?? 0;

      if (reducedMotionRef.current) {
        drumRad = -winnerIdx * stepRad;
        drumVel = 0;
        mode = "idle";
        lastSlot = winnerIdx;
        commitLock(winnerIdx, true);
        return;
      }

      const startRad = drumRad;
      const currentNorm = mod(-startRad, Math.PI * 2);
      const winnerNorm = winnerIdx * stepRad;
      let forwardDelta = mod(winnerNorm - currentNorm, Math.PI * 2);
      if (forwardDelta < stepRad * 0.5) forwardDelta += Math.PI * 2;

      const extraRevs = (2 + (Math.random() > 0.45 ? 1 : 0)) * Math.PI * 2;
      const totalSpin = -(extraRevs + forwardDelta);

      roulette.startRad = startRad;
      roulette.targetRad = startRad + totalSpin;
      roulette.targetIdx = winnerIdx;
      roulette.startTime = performance.now();
      roulette.duration = 2150;

      mode = "roulette";
      onRouletteStateRef.current(true);

      if (sfxRef.current) {
        if (!audioRef.current) audioRef.current = new SunnyDockAudio();
        audioRef.current.playCoupDeBurstLaunch();
      }
      triggerCorePulseVFX("#F59E0B", false, true);
      for (let i = 0; i < 10; i++) spawnBurstPuff(1.3, i % 2 === 0);

      if (fovTween) fovTween.kill();
      fovTween = gsap
        .timeline()
        .to(fovRig, {
          fov: baseFov + 10.5,
          duration: 0.34,
          ease: "power2.out",
          onUpdate: () => {
            camera.fov = fovRig.fov;
            camera.updateProjectionMatrix();
          },
        })
        .to(
          fovRig,
          {
            fov: baseFov,
            duration: 0.7,
            ease: "power3.out",
            onUpdate: () => {
              camera.fov = fovRig.fov;
              camera.updateProjectionMatrix();
            },
          },
          1.36
        );
    };

    simActionsRef.current = {
      spinToIndex: spinToIndexIn3D,
      step: stepIn3D,
      triggerCoupDeBurst: triggerCoupDeBurstIn3D,
    };

    /* ------------------------------------------------------------------------
       9. POINTER DRAG, RAYCAST CLICK & STRICT HORIZONTAL-ONLY WHEEL
       ------------------------------------------------------------------------ */
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    let cachedRect = renderer.domElement.getBoundingClientRect();
    let lastHoverMs = 0;
    let hoveredGameIdNow: string | null = null;
    let hoveredCoreNow = false;

    const drag = {
      active: false,
      captured: false,
      pointerId: -1,
      startX: 0,
      startY: 0,
      startRad: 0,
      moved: false,
      samples: [] as Array<{ rad: number; t: number }>,
    };

    const pickTarget = (clientX: number, clientY: number) => {
      pointerNDC.x =
        ((clientX - cachedRect.left) / Math.max(1, cachedRect.width)) * 2 - 1;
      pointerNDC.y =
        -((clientY - cachedRect.top) / Math.max(1, cachedRect.height)) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      if (hits.length === 0) return null;
      return hits[0].object.userData as {
        kind?: "card" | "core";
        index?: number;
        gameId?: string;
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      cachedRect = renderer.domElement.getBoundingClientRect();
      if (mode === "roulette") {
        onRouletteStateRef.current(false);
        cancelFovPunch();
      }
      mode = "dragging";
      drumVel = 0;
      drag.active = true;
      drag.captured = false;
      drag.pointerId = e.pointerId;
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      drag.startRad = drumRad;
      drag.moved = false;
      drag.samples = [{ rad: drumRad, t: performance.now() }];
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!drag.active) {
        if (e.pointerType === "mouse") {
          const nowMs = performance.now();
          if (nowMs - lastHoverMs < 32) return;
          lastHoverMs = nowMs;
          const hit = pickTarget(e.clientX, e.clientY);
          const nextGame = hit?.kind === "card" ? (hit.gameId ?? null) : null;
          const nextCore = hit?.kind === "core";
          if (nextGame !== hoveredGameIdNow) {
            hoveredGameIdNow = nextGame;
            setHoveredGameId(nextGame);
            if (nextGame) {
              const g = gamesRef.current.find((item) => item.id === nextGame);
              if (g) {
                onHoverReadoutRef.current?.(
                  `SOLDIER DOCK #${g.channelNumber} · ${g.title.toUpperCase()} (${g.bountyStamp})`
                );
              }
            }
          }
          if (nextCore !== hoveredCoreNow) {
            hoveredCoreNow = nextCore;
            setHoveredCore(nextCore);
            if (nextCore) {
              onHoverReadoutRef.current?.(
                "ETERNAL LOG POSE · CLICK TO CYCLE SOLDIER DOCK"
              );
            }
          }
          renderer.domElement.style.cursor =
            nextGame || nextCore ? "pointer" : "grab";
        }
        return;
      }

      if (e.pointerId !== drag.pointerId) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 6) return;
        if (e.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx) * 1.15) {
          drag.active = false;
          mode = "idle";
          return;
        }
        drag.moved = true;
        if (!drag.captured) {
          try {
            renderer.domElement.setPointerCapture(e.pointerId);
            drag.captured = true;
          } catch {
            // ignore
          }
        }
        renderer.domElement.style.cursor = "grabbing";
      }

      const radPerPx = 2.7 / Math.max(260, cachedRect.width * 0.72);
      const nextRad = drag.startRad + dx * radPerPx;
      const now = performance.now();
      drag.samples.push({ rad: nextRad, t: now });
      while (drag.samples.length > 6 && now - drag.samples[0].t > 95) {
        drag.samples.shift();
      }
      if (drag.samples.length >= 2) {
        const first = drag.samples[0];
        const last = drag.samples[drag.samples.length - 1];
        const dtSec = Math.max(0.008, (last.t - first.t) / 1000);
        drumVel = clamp((last.rad - first.rad) / dtSec, -24, 24);
      }
      drumRad = nextRad;
      syncSlotCrossing(drumRad, true);
    };

    const finishDrag = (e: PointerEvent) => {
      if (!drag.active || e.pointerId !== drag.pointerId) return;
      drag.active = false;
      if (drag.captured) {
        try {
          if (renderer.domElement.hasPointerCapture(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
        drag.captured = false;
      }
      renderer.domElement.style.cursor =
        hoveredGameIdNow || hoveredCoreNow ? "pointer" : "grab";

      if (!drag.moved) {
        mode = "idle";
        const hit = pickTarget(e.clientX, e.clientY);
        if (hit?.kind === "card" && typeof hit.index === "number") {
          const clickedGame = gamesRef.current[hit.index];
          const frontIdxNow = mod(Math.round(-drumRad / stepRad), n);
          if (hit.index === frontIdxNow && clickedGame) {
            triggerCorePulseVFX(clickedGame.accentHex, false, false);
            launchGameRef.current(clickedGame.id);
          } else {
            spinToIndexIn3D(hit.index, { forcePulse: true });
          }
          return;
        }
        if (hit?.kind === "core") {
          stepIn3D(1);
          return;
        }
        const nearestSlot = Math.round(-drumRad / stepRad);
        const nearestRad = -nearestSlot * stepRad;
        if (Math.abs(drumRad - nearestRad) > 0.015) {
          springTarget = nearestRad;
          springStiffness = 215;
          springDamping = 29;
          mode = "spring";
        }
        return;
      }

      const now = performance.now();
      const recent = drag.samples.filter((s) => now - s.t <= 110);
      let releaseVel = 0;
      if (recent.length >= 2) {
        const first = recent[0];
        const last = recent[recent.length - 1];
        const dtSec = Math.max(0.008, (last.t - first.t) / 1000);
        releaseVel = clamp((last.rad - first.rad) / dtSec, -24, 24);
      }
      drumVel = releaseVel;

      if (reducedMotionRef.current) {
        const nearestSlot = Math.round(-drumRad / stepRad);
        spinToIndexIn3D(mod(nearestSlot, n), { instant: true });
        return;
      }

      if (Math.abs(releaseVel) >= 4.2) {
        mode = "coasting";
        return;
      }

      const currentNearest = Math.round(-drumRad / stepRad);
      let targetSlot = currentNearest;
      const startSlot = Math.round(-drag.startRad / stepRad);
      if (targetSlot === startSlot && Math.abs(releaseVel) > 1.2) {
        targetSlot += releaseVel < 0 ? 1 : -1;
      }
      springTarget = -targetSlot * stepRad;
      springStiffness = 195;
      springDamping = 21;
      mode = "spring";
    };

    const onPointerLeave = () => {
      if (!drag.active) {
        hoveredGameIdNow = null;
        hoveredCoreNow = false;
        setHoveredGameId(null);
        setHoveredCore(false);
      }
    };

    let wheelSettleTimer = 0;
    // CRITICAL UX RULE: NEVER hijack vertical page scroll! Only handle strict horizontal wheel.
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.3) return;
      e.preventDefault();
      if (mode === "roulette") {
        onRouletteStateRef.current(false);
        cancelFovPunch();
      }
      mode = "idle";
      const radDelta = clamp(-e.deltaX * 0.0044, -0.55, 0.55);
      drumRad += radDelta;
      drumVel = radDelta * 18;
      syncSlotCrossing(drumRad, true);

      window.clearTimeout(wheelSettleTimer);
      wheelSettleTimer = window.setTimeout(() => {
        const targetSlot = Math.round(-drumRad / stepRad);
        springTarget = -targetSlot * stepRad;
        springStiffness = 210;
        springDamping = 28;
        mode = "spring";
      }, 115);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglStatus("fallback");
    };
    const onContextRestored = () => setWebglStatus("ready");

    const domEl = renderer.domElement;
    domEl.addEventListener("pointerdown", onPointerDown);
    domEl.addEventListener("pointermove", onPointerMove);
    domEl.addEventListener("pointerup", finishDrag);
    domEl.addEventListener("pointercancel", finishDrag);
    domEl.addEventListener("pointerleave", onPointerLeave);
    domEl.addEventListener("wheel", onWheel, { passive: false });
    domEl.addEventListener("webglcontextlost", onContextLost);
    domEl.addEventListener("webglcontextrestored", onContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      baseFov = getBaseFov(w);
      baseCamDist = getBaseCamDist(w);
      if (mode !== "roulette") {
        fovRig.fov = baseFov;
        camera.fov = baseFov;
      }
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      cachedRect = domEl.getBoundingClientRect();
    });
    resizeObserver.observe(host);

    /* ------------------------------------------------------------------------
       10. REAL-TIME 60/120FPS ANIMATION LOOP
       ------------------------------------------------------------------------ */
    let isVisible = true;
    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let moonProgress = moonRef.current ? 1 : 0;

    const cFogSunset = new THREE.Color(0x6b2f45);
    const cFogMoon = new THREE.Color(0x1f0b2e);
    const cBurstRed = new THREE.Color(0x9f1239);
    const cHarborSun = new THREE.Color(0x283558);
    const cHarborMoon = new THREE.Color(0x130824);
    const cPetalSun = new THREE.Color(0xfbcfe8);
    const cPetalMoon = new THREE.Color(0xfde047);
    const cKeySun = new THREE.Color(0xfff1cc);
    const cKeyMoon = new THREE.Color(0xe0d4ff);
    const cRimSun = new THREE.Color(0xfb923c);
    const cRimMoon = new THREE.Color(0xc084fc);
    const cCrimson = new THREE.Color(0xe11d48);
    const cRose = new THREE.Color(0xfda4af);
    const cGold = new THREE.Color(0xfbbf24);
    const tmpCol = new THREE.Color();

    const animate = (now: number) => {
      if (!isVisible || document.hidden) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(animate);

      const dt = Math.min(0.045, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const reduced = reducedMotionRef.current;
      elapsed += reduced ? dt * 0.16 : dt;

      // 1. Physics integration
      if (mode === "roulette") {
        const t = clamp((now - roulette.startTime) / roulette.duration, 0, 1);
        const eased = easeOutQuint(t);
        const prevRad = drumRad;
        drumRad =
          roulette.startRad + (roulette.targetRad - roulette.startRad) * eased;
        drumVel = (drumRad - prevRad) / dt;
        burstIntensity =
          t < 0.14
            ? t / 0.14
            : t < 0.78
              ? 1
              : Math.max(0.18, 1 - ((t - 0.78) / 0.22) * 0.82);
        syncSlotCrossing(drumRad, false);

        if (t >= 1) {
          drumRad = roulette.targetRad;
          drumVel = 0;
          mode = "idle";
          burstIntensity = 0;
          onRouletteStateRef.current(false);
          lastSlot = Math.round(-drumRad / stepRad);
          commitLock(roulette.targetIdx, true);
        }
      } else if (mode === "coasting") {
        drumVel *= Math.exp(-3.1 * dt);
        drumRad += drumVel * dt;
        burstIntensity = Math.max(0, burstIntensity - dt * 3.5);
        syncSlotCrossing(drumRad, true);
        if (Math.abs(drumVel) < 3.8) {
          const projected = drumRad + drumVel * 0.11;
          const targetSlot = Math.round(-projected / stepRad);
          springTarget = -targetSlot * stepRad;
          springStiffness = 195;
          springDamping = 21;
          mode = "spring";
        }
      } else if (mode === "spring") {
        const substeps = Math.max(1, Math.ceil(dt / 0.004));
        const h = dt / substeps;
        for (let s = 0; s < substeps; s++) {
          const disp = drumRad - springTarget;
          const acc = -springStiffness * disp - springDamping * drumVel;
          drumVel += acc * h;
          drumRad += drumVel * h;
        }
        burstIntensity = Math.max(0, burstIntensity - dt * 4.2);
        syncSlotCrossing(drumRad, true);
        if (Math.abs(drumRad - springTarget) < 0.004 && Math.abs(drumVel) < 0.06) {
          drumRad = springTarget;
          drumVel = 0;
          mode = "idle";
          const slot = Math.round(-drumRad / stepRad);
          lastSlot = slot;
          commitLock(mod(slot, n), false);
        }
      } else {
        burstIntensity = Math.max(0, burstIntensity - dt * 4.5);
        if (mode === "idle") drumVel *= Math.exp(-10 * dt);
      }

      // 2. Smooth Water 7 Golden Sunset <-> Onigashima Full Moon Transition
      const targetMoon = moonRef.current ? 1 : 0;
      moonProgress +=
        (targetMoon - moonProgress) * (reduced ? 1 : 1 - Math.exp(-3.2 * dt));
      skyUniforms.uTime.value = elapsed;
      skyUniforms.uMoon.value = moonProgress;
      skyUniforms.uBurst.value = burstIntensity;

      fog.color.lerpColors(cFogSunset, cFogMoon, moonProgress);
      if (burstIntensity > 0.01) fog.color.lerp(cBurstRed, burstIntensity * 0.3);
      harborMat.color.lerpColors(cHarborSun, cHarborMoon, moonProgress);
      petalMat.color.lerpColors(cPetalSun, cPetalMoon, moonProgress);

      keyLight.color.lerpColors(cKeySun, cKeyMoon, moonProgress);
      rimLight.color.lerpColors(cRimSun, cRimMoon, moonProgress);
      if (burstIntensity > 0.01) rimLight.color.lerp(cCrimson, burstIntensity * 0.78);

      // 3. Spin Soldier Dock Turntable & Counter-Rotating Brass Gear Ring
      drumGroup.rotation.y = drumRad;
      turntablePivot.rotation.y = drumRad;
      gearRingGroup.rotation.y =
        -drumRad * 0.68 - (reduced ? 0 : elapsed * 0.14);

      const frontGame = games[activeIndexRef.current] ?? games[0];
      if (burstIntensity > 0.05) {
        dockRimMat.color.copy(cCrimson).lerp(cGold, 0.35);
        ptrMat.color.copy(cRose);
        coreLight.color.copy(cCrimson);
        coreLight.intensity = 3.4 + burstIntensity * 2.6;
      } else {
        dockRimMat.color
          .set(frontGame ? frontGame.accentHex : "#FBBF24")
          .lerp(cGold, 0.52);
        ptrMat.color.copy(cGold);
        coreLight.color
          .set(frontGame ? frontGame.accentHex : "#FBBF24")
          .lerp(cGold, 0.5);
        coreLight.intensity = 2.4;
      }

      // 4. Animate Eternal Log Pose Astrolabe & Live 3D Magnetic Needle
      if (!reduced) {
        astrolabeGroup.position.y = 1.48 + Math.sin(elapsed * 1.9) * 0.055;
        const spinMult = 1 + burstIntensity * 7.0;
        armillaryOuter.rotation.y += 0.55 * spinMult * dt;
        armillaryOuter.rotation.z += 0.22 * spinMult * dt;
        armillaryInner.rotation.x -= 0.72 * spinMult * dt;
        armillaryInner.rotation.y -= 0.4 * spinMult * dt;
        maneGroup.rotation.y = drumRad * 0.5;
      }

      // Live Magnetic Needle points straight at the active front Game Cartridge (+Z) and whips during overdrive!
      if (mode === "roulette" || Math.abs(drumVel) > 2.4) {
        needleCurAngle += (drumVel * 1.45 + (mode === "roulette" ? 17 : 0)) * dt;
      } else {
        const activeRig = cardRigs[activeIndexRef.current];
        const activeWorldTheta = activeRig
          ? normalizeRad(activeRig.baseTheta + drumRad)
          : 0;
        const targetNeedle = activeWorldTheta + Math.sin(elapsed * 2.2) * 0.045;
        const nd = normalizeRad(targetNeedle - needleCurAngle);
        needleCurAngle += nd * (1 - Math.exp(-9 * dt));
      }
      needlePivot.rotation.y = needleCurAngle;

      // Pedestal Channel Gems
      const activeIdNow = games[activeIndexRef.current]?.id ?? "";
      gemSlots.forEach((gs) => {
        const isAct = gs.gameId === activeIdNow;
        const targetEm = isAct ? 2.5 : 0.45;
        gs.mat.emissiveIntensity +=
          (targetEm - gs.mat.emissiveIntensity) * (1 - Math.exp(-9 * dt));
        if (!reduced) {
          gs.mesh.rotation.y += (isAct ? 2.8 : 0.9) * dt;
        }
      });

      // 5. Update Orbital Wanted-Poster Game Monoliths (B&W Manga Screentone -> Vibrant Color!)
      for (let i = 0; i < cardRigs.length; i++) {
        const rig = cardRigs[i];
        const worldTheta = normalizeRad(rig.baseTheta + drumRad);
        const cos = Math.cos(worldTheta);
        const depth = (cos + 1) * 0.5;
        const focus = Math.pow(Math.max(0, cos), 4);

        // Keep elliptical orbit cleanly oriented in world space for n=3..4 so flankers show FRONT manga halftone!
        if (useFrontArcYaw) {
          const worldX = Math.sin(worldTheta) * ringRadiusX;
          const worldZ = Math.cos(worldTheta) * ringRadiusZ;
          const cosD = Math.cos(-drumRad);
          const sinD = Math.sin(-drumRad);
          rig.group.position.x = worldX * cosD + worldZ * sinD;
          rig.group.position.z = -worldX * sinD + worldZ * cosD;
          rig.group.rotation.y = computeFrontArcWorldYaw(worldTheta) - drumRad;
        }

        const isHovered = rig.game.id === hoveredGameIdNow;
        rig.hoverAmount +=
          ((isHovered ? 1 : 0) - rig.hoverAmount) * (1 - Math.exp(-12 * dt));

        // Flanking / side games render in crisp manga B&W halftone -> front locked game transitions to full warm color!
        const colorProgress = clamp((depth - 0.72) / 0.24, 0, 1);
        const mono = 1 - Math.max(colorProgress, rig.hoverAmount * 0.85);
        const opacity = clamp(
          0.74 + depth * 0.26 + rig.hoverAmount * 0.18,
          0.74,
          1
        );

        rig.frontMat.uniforms.uMono.value = mono;
        rig.frontMat.uniforms.uOpacity.value = opacity;
        rig.frontMat.uniforms.uGear2.value = burstIntensity;
        rig.backMat.opacity = opacity;
        rig.slabMat.opacity = opacity;
        rig.trimMat.opacity = opacity;

        const targetScale =
          (n <= 4 ? 0.92 : 0.88) +
          depth * 0.08 +
          focus * (n <= 4 ? 0.05 : 0.12) +
          rig.hoverAmount * 0.045;
        rig.group.scale.setScalar(targetScale);
        rig.group.position.y =
          focus * 0.14 +
          rig.hoverAmount * 0.16 +
          (reduced ? 0 : Math.sin(elapsed * 1.3 + i * 1.1) * 0.03);

        tmpCol.set(rig.game.accentHex);
        if (burstIntensity > 0.1) {
          tmpCol.lerp(cCrimson, burstIntensity * 0.72);
        } else if (focus > 0.45) {
          tmpCol.lerp(cGold, focus * 0.55);
        }
        rig.trimMat.color.copy(tmpCol);
        rig.glowMat.color.copy(tmpCol);
        rig.glowMat.opacity = clamp(
          focus * 0.92 + rig.hoverAmount * 0.45 + burstIntensity * depth * 0.45,
          0,
          1
        );
      }

      // 6. Floating Paper Sky Lanterns & Drifting Sakura Petals / Onigashima Embers
      if (!reduced) {
        lanterns.forEach((l) => {
          l.y += l.speedY * dt;
          l.angle += l.speedA * dt;
          if (l.y > 12.2) l.y = -0.5;
          l.mesh.position.set(
            Math.sin(l.angle) * l.radius,
            l.y + Math.sin(elapsed * 1.4 + l.phase) * 0.18,
            Math.cos(l.angle) * l.radius - 4
          );
        });
        petals.forEach((p) => {
          p.y += p.speedY * dt;
          p.angle += p.speedA * dt;
          if (p.y < -0.5) p.y = 9.5;
          p.mesh.position.set(
            Math.sin(p.angle) * p.radius,
            p.y,
            Math.cos(p.angle) * p.radius
          );
          p.mesh.rotation.x += 1.4 * dt;
          p.mesh.rotation.y += 1.8 * dt;
        });
      }

      // 7. Coup de Burst Volumetric Steam Puffs & Continuous Volumetric Haki Lightning Crackles
      if (!reduced && burstIntensity > 0.12) {
        puffAccum += dt * (18 + burstIntensity * 30);
        while (puffAccum >= 1) {
          puffAccum -= 1;
          spawnBurstPuff(0.95 + burstIntensity * 0.65, Math.random() > 0.45);
        }
        hakiArcAccum += dt;
        if (hakiArcAccum > 0.24) {
          hakiArcAccum = 0;
          spawnVolumetricHakiBurst("#F59E0B", false, true);
        }
      }
      for (let i = 0; i < burstPuffs.length; i++) {
        const sp = burstPuffs[i];
        if (!sp.active) continue;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sp.active = false;
          sp.mesh.visible = false;
          continue;
        }
        const prog = sp.life / sp.maxLife;
        sp.pos.addScaledVector(sp.vel, dt);
        sp.mesh.position.copy(sp.pos);
        sp.mesh.scale.setScalar(0.5 + prog * 1.45);
        sp.mat.opacity = Math.sin(prog * Math.PI) * 0.58;
      }

      // 8. Coup de Burst Shockwave Rings & Volumetric 3D Haki Lightning Decay
      for (let i = 0; i < shockRings.length; i++) {
        const sr = shockRings[i];
        if (!sr.active) continue;
        sr.life += dt;
        const p = sr.life / sr.maxLife;
        if (p >= 1) {
          sr.active = false;
          sr.mesh.visible = false;
          continue;
        }
        const easeOut = 1 - Math.pow(1 - p, 3);
        const sc = THREE.MathUtils.lerp(0.85, sr.maxScale, easeOut);
        sr.mesh.scale.set(sc, Math.max(0.05, 1 - p), sc);
        sr.mat.opacity = (1 - p) * 0.92;
      }
      for (let i = 0; i < hakiBolts.length; i++) {
        const b = hakiBolts[i];
        if (!b.active) continue;
        b.life += dt;
        if (b.life >= b.maxLife) {
          b.active = false;
          b.group.visible = false;
          continue;
        }
        const rem = 1 - b.life / b.maxLife;
        b.outerMat.opacity = Math.min(1, rem * 1.4);
        b.innerMat.opacity = Math.min(1, rem * 1.4);
        for (let s = 0; s < b.outerSegs.length; s++) {
          b.outerSegs[s].scale.y *= 1 - dt * 1.85;
          b.innerSegs[s].scale.y *= 1 - dt * 1.85;
        }
      }

      // 9. Camera Impact Shake
      let sx = 0;
      let sy = 0;
      if (camShake > 0.002 && !reduced) {
        sx = (Math.random() - 0.5) * camShake;
        sy = (Math.random() - 0.5) * camShake;
        camShake *= Math.exp(-14 * dt);
      } else {
        camShake = 0;
      }
      camera.position.set(sx, camY + sy, baseCamDist);
      camera.lookAt(lookTarget);

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (!rafId && isVisible && !document.hidden) {
        lastNow = performance.now();
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) startLoop();
        else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    const onVis = () => {
      if (!document.hidden && isVisible) startLoop();
      else if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    document.addEventListener("visibilitychange", onVis);

    startLoop();

    return () => {
      simActionsRef.current = null;
      posterRedrawersRef.current = [];
      if (rafId) window.cancelAnimationFrame(rafId);
      if (fovTween) fovTween.kill();
      window.clearTimeout(wheelSettleTimer);
      io.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      motionQuery.removeEventListener("change", handleMotionChange);
      domEl.removeEventListener("pointerdown", onPointerDown);
      domEl.removeEventListener("pointermove", onPointerMove);
      domEl.removeEventListener("pointerup", finishDrag);
      domEl.removeEventListener("pointercancel", finishDrag);
      domEl.removeEventListener("pointerleave", onPointerLeave);
      domEl.removeEventListener("wheel", onWheel);
      domEl.removeEventListener("webglcontextlost", onContextLost);
      domEl.removeEventListener("webglcontextrestored", onContextRestored);
      tracker.disposeAll();
      scene.clear();
      renderer.dispose();
      if (domEl.parentNode === host) host.removeChild(domEl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gamesKey]);

  // Subtle GSAP transition on active game dossier HUD card
  useEffect(() => {
    const el = hudCardRef.current;
    if (!el || reducedMotionRef.current) return;
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { y: 8, opacity: 0.55 },
      { y: 0, opacity: 1, duration: 0.28, ease: "power3.out" }
    );
  }, [safeActiveIndex]);

  const hoveredGame = useMemo(
    () =>
      hoveredGameId
        ? games.find((g) => g.id === hoveredGameId) ?? null
        : null,
    [games, hoveredGameId]
  );

  if (!activeGame || count === 0) return null;

  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      window.history.replaceState(window.history.state, "", "#gl-arcade");
    }
  };

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Thousand Sunny Soldier Dock Eternal Log Pose Arcade Showcase"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          simActionsRef.current?.step(1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          simActionsRef.current?.step(-1);
        }
      }}
      className={`relative h-full w-full overflow-hidden rounded-[24px] border-[3px] border-border-ink bg-[#1A0D26] text-white shadow-[7px_8px_0_var(--color-shadow-cel)] transition-[filter] duration-75 focus:outline-none focus-visible:ring-4 focus-visible:ring-punch/40 ${
        impactCut ? "invert contrast-150" : ""
      }`}
    >
      <div className="relative h-full w-full overflow-hidden">
        {webglStatus === "ready" ? (
          <div
            ref={canvasHostRef}
            className="h-full w-full select-none"
            aria-label="Interactive 3D Thousand Sunny Soldier Dock with spinning Wanted-Poster playable game cartridges and Eternal Log Pose astrolabe"
          />
        ) : (
          /* Sleek Non-WebGL Fallback using real <Image> game artwork cards */
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#3A1634] via-[#220E28] to-[#120718] p-5 text-center text-white sm:p-8">
            <span className="op-sfx-stamp text-2xl sm:text-3xl">
              SUNNY SOLDIER DOCK
            </span>
            <p className="mt-2 max-w-md text-xs text-amber-100/90 sm:text-sm">
              3D WebGL stage unavailable on this display — pick any game
              cartridge below to jump straight into play.
            </p>
            <div className="mt-5 grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-3">
              {games.map((g, idx) => {
                const sc = scores[idx] ?? 0;
                const isSel = idx === safeActiveIndex;
                return (
                  <div
                    key={g.id}
                    onClick={() => emitIndexChange(idx)}
                    className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border-[2.5px] bg-[#140A20] text-left transition ${
                      isSel
                        ? "border-amber-300 shadow-[0_0_0_2px_rgba(253,224,71,0.35)]"
                        : "border-white/20 hover:border-amber-300/60"
                    }`}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-white/15 bg-[#0C1936]">
                      {g.artMode === "davy" ? (
                        <div className="flex h-full w-full items-center justify-center bg-[#180F30]">
                          {[4, 0, 15].map((pid, pIdx) => (
                            <div
                              key={pid}
                              className={`relative h-full w-[42%] shrink-0 overflow-hidden -skew-x-10 border-x-2 border-[#180F30] ${
                                pIdx === 1
                                  ? "z-10 -mx-2 ring-2 ring-white"
                                  : ""
                              }`}
                            >
                              <Image
                                src={g.art}
                                alt=""
                                width={1100}
                                height={1100}
                                sizes="240px"
                                style={{
                                  position: "absolute",
                                  width: "400%",
                                  height: "400%",
                                  maxWidth: "none",
                                  left: `-${(pid % 4) * 100}%`,
                                  top: `-${Math.floor(pid / 4) * 100}%`,
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <Image
                          src={g.art}
                          fill
                          alt={g.title}
                          sizes="(max-width: 640px) 90vw, 30vw"
                          className="object-cover"
                          style={{
                            objectPosition:
                              g.artMode === "escape" ? "65% top" : "78% 42%",
                          }}
                        />
                      )}
                      {sc > 0 && (
                        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-[#12091E]/95 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                          <Trophy className="h-3 w-3" />
                          {g.record(sc)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-3">
                      <span className="font-mono text-[10px] font-extrabold text-amber-300">
                        DOCK #{g.channelNumber} · {g.bountyStamp}
                      </span>
                      <h3 className="mt-0.5 font-display text-base font-extrabold text-white">
                        {g.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-300">
                        {g.detail}
                      </p>
                      <Link
                        prefetch={false}
                        href={`/play/${g.id}`}
                        data-game={g.id}
                        onClick={handleLinkClick}
                        className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-lg border-2 border-[#1B1136] bg-[#F59E0B] px-3 py-1.5 font-display text-xs font-extrabold text-[#1B1136]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Play {g.title}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TOP HUD BAR (ZERO backdrop-blur over WebGL canvas) */}
        <div className="pointer-events-none absolute top-3 right-3 left-3 z-20 flex flex-wrap items-start justify-between gap-2 sm:top-4 sm:right-4 sm:left-4">
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-amber-300/40 bg-[#0B0718]/94 px-3 py-1.5 font-mono text-[10px] font-extrabold tracking-wider text-amber-50 sm:text-[11px]">
              <Compass className="h-3.5 w-3.5 text-amber-300" />
              <span>THOUSAND SUNNY SOLDIER DOCK × ETERNAL LOG POSE</span>
            </div>

            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-[#0B0718]/94 px-3 py-1 font-mono text-[10.5px] font-extrabold text-amber-300">
              <span className="tabular-nums">
                DOCK #{activeGame.channelNumber} /{" "}
                {String(count).padStart(2, "0")}
              </span>
              <span className="text-white/35">·</span>
              <span className="text-amber-100/90">
                DRAG OR CLICK CARTRIDGE
              </span>
              {rouletteActive && (
                <span className="inline-flex items-center gap-1 text-[#FDA4AF]">
                  <Flame className="h-3 w-3" />
                  OVERDRIVE
                </span>
              )}
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            {/* Signature COUP DE BURST! Random Game Roulette CTA */}
            <button
              type="button"
              onClick={() => simActionsRef.current?.triggerCoupDeBurst()}
              disabled={rouletteActive || count <= 1}
              className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-[2.5px] border-[#1B1136] px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wide text-white shadow-[3px_4px_0_#1B1136] transition disabled:cursor-wait ${
                rouletteActive
                  ? "bg-[#9F1239]"
                  : "bg-gradient-to-r from-[#E11D48] via-[#F43F5E] to-[#F59E0B] hover:brightness-110"
              }`}
            >
              <Zap
                className={`h-3.5 w-3.5 fill-[#FDE047] text-[#FDE047] ${
                  rouletteActive ? "animate-spin" : ""
                }`}
              />
              <span>
                {rouletteActive ? "COUP DE BURST..." : "Coup de Burst!"}
              </span>
            </button>

            {/* Water 7 Sunset <-> Onigashima Full Moon Sky Toggle */}
            <button
              type="button"
              onClick={() => setMoonNight((prev) => !prev)}
              title={
                moonNight
                  ? "Switch to Water 7 Golden Sunset"
                  : "Switch to Onigashima Full Moon"
              }
              className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-[11px] font-extrabold transition ${
                moonNight
                  ? "border-purple-300/75 bg-[#0B0718]/94 text-purple-200 hover:border-amber-300"
                  : "border-amber-300/80 bg-[#0B0718]/94 text-amber-200 hover:border-amber-300"
              }`}
            >
              {moonNight ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-amber-300" />
                  <span className="hidden sm:inline">Onigashima Moon</span>
                  <span className="sm:hidden">Moon</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  <span className="hidden sm:inline">Water 7 Sunset</span>
                  <span className="sm:hidden">Sunset</span>
                </>
              )}
            </button>

            {/* Sound Toggle (Default OFF until user enables) */}
            <button
              type="button"
              onClick={() => setSfxEnabled((v) => !v)}
              aria-pressed={sfxEnabled}
              title={sfxEnabled ? "Mute Soldier Dock SFX" : "Enable Soldier Dock SFX"}
              className="rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/25 bg-[#0B0718]/94 px-2.5 py-1.5 font-mono text-[11px] font-bold text-slate-100 transition hover:border-amber-300 hover:text-amber-200"
            >
              {sfxEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span className="hidden sm:inline">
                SFX {sfxEnabled ? "On" : "Off"}
              </span>
            </button>
          </div>
        </div>

        {/* JET LOCK-ON!! / COUP DE BURST!! MANGA BANNER */}
        {jetLockBanner && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-x-0 top-20 z-30 flex flex-col items-center gap-1 px-4"
          >
            <div className="animate-g5-boing inline-flex items-center gap-2 rounded-2xl border-[3px] border-[#1B1136] bg-[#FDE047] px-4 py-1.5 font-display text-sm font-extrabold text-[#1B1136] shadow-[5px_5px_0_#E11D48] sm:text-base">
              <Sparkles className="h-4 w-4 text-[#E11D48]" />
              <span>JET LOCK-ON!! {jetLockBanner}</span>
              <span className="hidden font-mono text-xs font-black text-[#9F1239] sm:inline">
                クードバースト!!
              </span>
            </div>
          </div>
        )}

        {/* TRANSIENT ONE PIECE SHOUT STAMP */}
        {shoutStamp && !jetLockBanner && (
          <div
            key={shoutStamp.id}
            aria-live="polite"
            className="pointer-events-none absolute top-20 left-1/2 z-20 -translate-x-1/2 text-center"
          >
            <span className="op-sfx-stamp animate-g5-boing inline-block -rotate-2 text-2xl whitespace-nowrap sm:text-4xl">
              {shoutStamp.text}
            </span>
          </div>
        )}

        {/* RAYCAST HOVER CALLOUT */}
        {(hoveredGame || hoveredCore) && !rouletteActive && (
          <div className="pointer-events-none absolute bottom-[174px] left-1/2 z-20 hidden -translate-x-1/2 sm:block lg:bottom-[156px]">
            {hoveredGame ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-[#0B0718]/94 px-3.5 py-1 font-mono text-[11px] font-bold text-amber-50 shadow-md">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: hoveredGame.accentHex }}
                />
                <span>
                  {hoveredGame.id === activeGame.id
                    ? `Click Wanted Poster to Launch ${hoveredGame.title} ▶`
                    : `Click Wanted Poster to spin ${hoveredGame.title} to front!`}
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-[#0B0718]/94 px-3.5 py-1 font-mono text-[11px] font-extrabold text-amber-200 shadow-md">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>Click Eternal Log Pose to Cycle Next Game!</span>
              </div>
            )}
          </div>
        )}

        {/* BOTTOM DOCKED HUD (ZERO backdrop-blur over WebGL canvas) */}
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-20 flex flex-col gap-2.5 sm:right-4 sm:bottom-4 sm:left-4 lg:flex-row lg:items-end lg:justify-between">
          {/* Bottom-Left Active Game Dossier Card */}
          <div
            ref={hudCardRef}
            className="pointer-events-auto w-full rounded-2xl border-2 border-amber-300/35 bg-[#0B0718]/94 p-3.5 text-white shadow-[0_12px_32px_rgba(0,0,0,0.52)] lg:max-w-[490px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white"
                  style={{ backgroundColor: activeGame.accentHex }}
                >
                  DOCK #{activeGame.channelNumber} · {activeGame.bountyStamp}
                </span>
                {activeBestScore > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/45 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-amber-200">
                    <Trophy className="h-3 w-3 text-amber-300" />
                    Best · {activeGame.record(activeBestScore)}
                  </span>
                )}
              </div>
              <span className="font-mono text-[11px] font-bold text-amber-300">
                {activeGame.mangaKanji}
              </span>
            </div>

            <h3 className="mt-1.5 font-display text-xl font-extrabold tracking-tight text-amber-50 sm:text-2xl">
              {activeGame.title}
            </h3>

            <p className="mt-0.5 line-clamp-2 text-xs leading-snug font-medium text-amber-100/90 sm:text-sm">
              {activeGame.detail}
            </p>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {activeGame.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-amber-300/25 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-100"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Bottom-Right Primary Launch CTA + Steppers + Game Selector Dock Pills */}
          <div className="pointer-events-auto flex min-w-0 flex-col gap-2 rounded-2xl border-2 border-amber-300/35 bg-[#0B0718]/94 p-3 text-white shadow-[0_12px_32px_rgba(0,0,0,0.52)] lg:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                prefetch={false}
                href={`/play/${activeGame.id}`}
                data-game={activeGame.id}
                onClick={handleLinkClick}
                className="rubber-pill inline-flex flex-1 items-center justify-center gap-2 rounded-xl border-[2.5px] border-[#1B1136] bg-[#F59E0B] px-5 py-2.5 font-display text-sm font-extrabold text-[#1B1136] shadow-[3px_4px_0_#1B1136] transition hover:bg-[#FBBF24] lg:flex-none"
              >
                <Play className="h-4 w-4 shrink-0 fill-current" />
                <span>Play {activeGame.title}</span>
              </Link>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => simActionsRef.current?.step(-1)}
                  aria-label="Spin to previous game"
                  className="rubber-pill grid h-10 w-10 cursor-pointer place-items-center rounded-xl border border-white/25 bg-white/10 text-white transition hover:border-amber-300"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[4.2ch] text-center font-mono text-[11px] font-bold tabular-nums text-amber-100">
                  {String(safeActiveIndex + 1).padStart(2, "0")}/
                  {String(count).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={() => simActionsRef.current?.step(1)}
                  aria-label="Spin to next game"
                  className="rubber-pill grid h-10 w-10 cursor-pointer place-items-center rounded-xl border border-white/25 bg-white/10 text-white transition hover:border-amber-300"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Compact Game Selector Dock Pills */}
            <div
              role="tablist"
              aria-label="Select playable game cartridge on Soldier Dock"
              className="flex flex-wrap items-center gap-1.5"
            >
              {games.map((g, i) => {
                const isSelected = i === safeActiveIndex;
                return (
                  <button
                    key={g.id}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    data-game={g.id}
                    onClick={() =>
                      simActionsRef.current
                        ? simActionsRef.current.spinToIndex(i, {
                            forcePulse: true,
                          })
                        : emitIndexChange(i)
                    }
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10.5px] font-extrabold whitespace-nowrap transition ${
                      isSelected
                        ? "border-amber-300 bg-[#FDE047] text-[#1B1136]"
                        : "border-white/20 bg-white/10 text-slate-200 hover:border-amber-300/65 hover:text-white"
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: g.accentHex }}
                    />
                    <span>
                      #{g.channelNumber} {g.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
