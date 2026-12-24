"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import gsap from "gsap";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Github,
  Moon,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import type { NakamaFriend } from "./nakamaMockData";
import { PortfolioSitePreview } from "./PortfolioSitePreview";
import { barrelOathAudio } from "./barrelOathAudio";
import {
  ResourceTracker,
  createScreentonePortalMaterial,
  createToonGradientMap,
  fillRoundRect,
  supportsWebGL,
  wrapCanvasText,
} from "./goingMerry3DKit";

/* ============================================================================
   FINALIST 02 · THOUSAND SUNNY SOLDIER DOCK × ETERNAL LOG POSE ROTUNDA
   100% distinct One Piece world & visual identity from 01 (Going Merry storm)
   and 03 (Knock-Up Stream ocean geyser):
   - Water 7 Golden Sunset <-> Onigashima Giant Full Moon GLSL Sky Dome
   - Circular Thousand Sunny Soldier Dock Mechanical Brass Turntable & Gears
   - Monumental 3D Cel-Shaded Eternal Log Pose Astrolabe + Lion-Mane Sun Crest
     housing a live 3D Magnetic Needle that tracks & locks onto the active card!
   - 360° Orbital Ring of Wanted-Poster × Live Portfolio Monoliths (5–15 crew!)
     with GPU B&W Manga Screentone -> Warm Parchment & Vibrant Color Reveal,
     backed by Crimson & Gold Road Poneglyph Stone Slabs!
   - Drifting Paper Sky Lanterns + Cherry Blossom Petals / Onigashima Embers
   - Signature 3D Gear 2 × Coup de Burst Roulette Overdrive + 3D Haki Lightning
     + 90ms Kuro-Koma B&W Impact Cut + JET LOCK-ON!!
   ============================================================================ */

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

/** Dynamic 5–15 crew sizing so front Wanted-Poster monolith stays hero-scaled & unclipped */
function computeRotundaMetrics(count: number) {
  const n = Math.max(5, Math.min(15, count));
  const ringRadius = clamp(3.95 + (n - 5) * 0.34, 3.95, 7.35);
  const cardW = n <= 6 ? 2.48 : n <= 10 ? 2.22 : 1.98;
  const cardH = cardW * 0.72; // Tall Wanted-Poster × Portfolio aspect ratio!
  const turntableRadius = clamp(ringRadius * 0.9, 3.6, 5.9);
  return { ringRadius, cardW, cardH, turntableRadius };
}

/* ============================================================================
   PROCEDURAL BRASS RATCHET DETENT AUDIO (ZERO EXTERNAL ASSETS)
   ============================================================================ */

class BrassDetentAudio {
  private ctx: AudioContext | null = null;

  public playTick(pitch = 1, gainPeak = 0.08) {
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(210 * pitch, now + 0.03);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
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
  uniform float uMoon;   // 0 = Water 7 Golden Sunset, 1 = Onigashima Crimson/Violet Full Moon
  uniform float uGear2;  // 0..1 Gear 2 Crimson Soru Heat Flush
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

    // 1. Water 7 Golden Sunset Palette (Coral Apricot Horizon -> Crimson Rose -> Deep Marine Zenith)
    vec3 sunHoriz  = vec3(1.00, 0.78, 0.42);
    vec3 sunMid    = vec3(0.92, 0.36, 0.34);
    vec3 sunZenith = vec3(0.16, 0.14, 0.38);
    vec3 sunsetCol = mix(sunHoriz, sunMid, smoothstep(0.0, 0.28, up));
    sunsetCol = mix(sunsetCol, sunZenith, smoothstep(0.22, 0.80, up));

    // 2. Onigashima Night Full Moon Palette (Crimson-Violet Mist -> Obsidian Indigo Starry Zenith)
    vec3 moonHoriz  = vec3(0.46, 0.12, 0.34);
    vec3 moonMid    = vec3(0.16, 0.06, 0.28);
    vec3 moonZenith = vec3(0.04, 0.02, 0.10);
    vec3 nightCol = mix(moonHoriz, moonMid, smoothstep(0.0, 0.30, up));
    nightCol = mix(nightCol, moonZenith, smoothstep(0.24, 0.82, up));

    vec3 col = mix(sunsetCol, nightCol, uMoon);

    // 3. Giant Iconic One Piece Celestial Disc directly behind the Rotunda (-Z)!
    // Sunset = Radiant Golden Setting Sun; Onigashima = Colossal Pale-Gold Wano Full Moon!
    vec3 orbDir = normalize(vec3(0.0, mix(0.22, 0.30, uMoon), -1.0));
    float orbDot = max(dot(dir, orbDir), 0.0);
    float discSize = mix(0.968, 0.962, uMoon);
    float disc = smoothstep(discSize, discSize + 0.0055, orbDot);
    float halo = pow(orbDot, 11.0) * mix(0.68, 0.52, uMoon);

    // Subtle hand-painted anime moon craters when in Onigashima Moon mode
    vec2 orbLocal = (dir.xy - orbDir.xy) * 14.0;
    float crater = noise(orbLocal * 2.2) * 0.16 * uMoon;

    vec3 sunDiscCol  = vec3(1.00, 0.95, 0.72);
    vec3 moonDiscCol = vec3(0.99, 0.96, 0.84) - vec3(crater * 0.55, crater * 0.5, crater * 0.28);
    vec3 orbCol = mix(sunDiscCol, moonDiscCol, uMoon);

    vec3 haloCol = mix(vec3(1.0, 0.68, 0.28), vec3(0.86, 0.42, 0.96), uMoon);
    col += haloCol * halo;
    col = mix(col, orbCol, disc);

    // 4. Stylized 2-Band Anime Cloud Ribbons drifting across the Giant Sun / Moon!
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

    // 5. Gear 2 Crimson Soru Heat Flush
    col = mix(col, col * vec3(1.18, 0.62, 0.74) + vec3(0.30, 0.02, 0.09), uGear2 * 0.66);

    gl_FragColor = vec4(col, 1.0);
  }
`;

/* ============================================================================
   CUSTOM 768x554 WANTED-POSTER × LIVE PORTFOLIO FRONT TEXTURE
   Warm One Piece Bounty Parchment Framing + Crisp Live Site Preview Window!
   ============================================================================ */

function createWantedPosterPortfolioTexture(
  friend: NakamaFriend,
  index: number,
  maxAnisotropy: number,
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const W = 768;
  const H = 554;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const isLightSite =
    friend.previewStyle === "ai-editorial" ||
    friend.previewStyle === "swiss-design" ||
    friend.previewStyle === "mobile-craft" ||
    friend.previewStyle === "fintech-ledger" ||
    friend.previewStyle === "creative-brutalist";

  const drawPoster = (loadedImg?: HTMLImageElement) => {
    ctx.clearRect(0, 0, W, H);

    // 1. Authentic Warm Aged One Piece Wanted-Poster Parchment Canvas
    const parch = ctx.createLinearGradient(0, 0, W, H);
    parch.addColorStop(0, "#F7E9CB");
    parch.addColorStop(0.5, "#F2DFB8");
    parch.addColorStop(1, "#E7CF9E");
    ctx.fillStyle = parch;
    ctx.fillRect(0, 0, W, H);

    // Subtle vintage paper fiber grain
    ctx.fillStyle = "rgba(120, 74, 24, 0.06)";
    for (let i = 0; i < 48; i++) {
      ctx.fillRect((i * 97) % W, (i * 53) % H, 28 + (i % 4) * 14, 2);
    }

    // Double Crisp Ink + Gold Bounty Border
    ctx.strokeStyle = "#2A160A";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.strokeStyle = "#8C5A2B";
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, W - 36, H - 36);

    // 2. ICONIC "WANTED" HEADER BAND
    ctx.fillStyle = "#2B170A";
    ctx.font = "900 44px Georgia, 'Times New Roman', serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("W A N T E D", W / 2, 52);

    // Left Channel Badge ("CH 01") & Right Kanji Seal
    const chLabel = `CH ${String(index + 1).padStart(2, "0")}`;
    fillRoundRect(ctx, 32, 32, 92, 38, 8);
    ctx.fillStyle = friend.accentHex;
    ctx.fill();
    ctx.strokeStyle = "#2A160A";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 20px ui-monospace, monospace";
    ctx.fillText(chLabel, 78, 52);

    fillRoundRect(ctx, W - 134, 32, 102, 38, 8);
    ctx.fillStyle = "#2A160A";
    ctx.fill();
    ctx.fillStyle = "#FDE047";
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.fillText(friend.mangaKanji, W - 83, 52);

    // 3. INSET LIVE PORTFOLIO PREVIEW WINDOW (inside the classic bounty photo frame!)
    const winX = 34;
    const winY = 82;
    const winW = W - 68;
    const winH = 312;

    // Browser bar inside photo frame
    ctx.save();
    ctx.beginPath();
    ctx.rect(winX, winY, winW, winH);
    ctx.clip();

    const chromeH = 40;
    ctx.fillStyle = "#120D1F";
    ctx.fillRect(winX, winY, winW, chromeH);

    ["#FB7185", "#FBBF24", "#4ADE80"].forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(winX + 22 + i * 18, winY + 20, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    });

    fillRoundRect(ctx, winX + 90, winY + 7, 370, 26, 7);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    ctx.fillStyle = "#4ADE80";
    ctx.beginPath();
    ctx.arc(winX + 106, winY + 20, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 15px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`https://${friend.domainLabel}`, winX + 118, winY + 20);

    fillRoundRect(ctx, winX + winW - 96, winY + 8, 80, 24, 12);
    ctx.fillStyle = friend.accentHex;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 12px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("LIVE ↗", winX + winW - 56, winY + 20);
    ctx.textAlign = "left";

    const vpY = winY + chromeH;
    const vpH = winH - chromeH;

    if (loadedImg) {
      const sc = Math.max(winW / loadedImg.width, vpH / loadedImg.height);
      const dw = loadedImg.width * sc;
      const dh = loadedImg.height * sc;
      ctx.drawImage(loadedImg, winX + (winW - dw) / 2, vpY, dw, dh);
    } else {
      const bg = ctx.createLinearGradient(winX, vpY, winX + winW, vpY + vpH);
      if (isLightSite) {
        bg.addColorStop(0, "#FFFDF9");
        bg.addColorStop(1, friend.accentSoft);
      } else {
        bg.addColorStop(0, "#0A1024");
        bg.addColorStop(0.55, "#151D3D");
        bg.addColorStop(1, "#0B0D20");
      }
      ctx.fillStyle = bg;
      ctx.fillRect(winX, vpY, winW, vpH);

      // Stylized site motif right side
      ctx.save();
      ctx.translate(winX + winW - 115, vpY + vpH * 0.52);
      ctx.fillStyle = friend.accentHex;
      ctx.globalAlpha = isLightSite ? 0.25 : 0.35;
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = isLightSite ? "#1B1136" : friend.accentSoft;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 68, 25, 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 68, -0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Discipline Pill
      ctx.font = "900 17px ui-monospace, monospace";
      const dTxt = friend.discipline.toUpperCase();
      const dW = Math.min(420, ctx.measureText(dTxt).width + 28);
      fillRoundRect(ctx, winX + 26, vpY + 22, dW, 34, 17);
      ctx.fillStyle = friend.accentHex;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textBaseline = "middle";
      ctx.fillText(dTxt, winX + 40, vpY + 39);

      // Bold Headline
      ctx.fillStyle = isLightSite ? "#140B29" : "#FFFFFF";
      ctx.font = "900 42px system-ui, -apple-system, sans-serif";
      ctx.textBaseline = "top";
      const hLines = wrapCanvasText(ctx, friend.previewHeadline, 455, 2);
      hLines.forEach((ln, idx) => {
        ctx.fillText(ln, winX + 26, vpY + 72 + idx * 48);
      });

      // Tagline
      ctx.fillStyle = isLightSite ? "#4C3A72" : "rgba(226, 232, 240, 0.85)";
      ctx.font = "600 18px system-ui, sans-serif";
      const tLines = wrapCanvasText(ctx, friend.previewTagline, 450, 2);
      tLines.forEach((ln, idx) => {
        ctx.fillText(ln, winX + 26, vpY + 178 + idx * 24);
      });
    }

    // Manga Shout Sticker top-right of site viewport
    ctx.save();
    ctx.translate(winX + winW - 18, vpY + 28);
    ctx.rotate(-0.05);
    ctx.font = "900 16px system-ui, sans-serif";
    const sW = ctx.measureText(friend.oathShout).width + 24;
    fillRoundRect(ctx, -sW, -15, sW, 30, 8);
    ctx.fillStyle = "#FDE047";
    ctx.fill();
    ctx.strokeStyle = "#1B1136";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#1B1136";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(friend.oathShout, -12, 1);
    ctx.restore();

    ctx.restore();

    // Heavy ink border around inset portfolio window
    ctx.strokeStyle = "#2A160A";
    ctx.lineWidth = 6;
    ctx.strokeRect(winX, winY, winW, winH);

    // 4. CLASSIC BOUNTY FOOTER: "DEAD OR ALIVE" -> CREW ROLE + HUGE NAME + STACK TAGS
    ctx.fillStyle = "#5A3316";
    ctx.font = "900 17px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `✦  ${friend.crewRole.toUpperCase()}  ·  GRAND LINE NAKAMA  ✦`,
      W / 2,
      416
    );

    ctx.fillStyle = "#1F0F06";
    ctx.font = "900 44px Georgia, 'Times New Roman', serif";
    ctx.fillText(friend.name.toUpperCase(), W / 2, 460);

    // Bottom Bounty Stack Pills & Berry Mark
    const stackText = friend.stack.join("   •   ");
    ctx.fillStyle = "#3E2210";
    ctx.font = "800 20px ui-monospace, monospace";
    ctx.fillText(`฿  ${stackText}  ·  ${friend.domainLabel}`, W / 2, 508);
  };

  drawPoster();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;

  if (friend.previewImageUrl) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      drawPoster(img);
      tex.needsUpdate = true;
    };
    img.src = friend.previewImageUrl;
  }

  return tracker.trackTex(tex);
}

/* ============================================================================
   CUSTOM 512x370 CRIMSON & GOLD ROAD PONEGLYPH BACKPLATE TEXTURE
   Unmistakably One Piece — ancient red Road Poneglyph stone with golden runes!
   ============================================================================ */

function createPoneglyphCardBackTexture(
  friend: NakamaFriend,
  index: number,
  maxAnisotropy: number,
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const W = 512;
  const H = 370;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Deep Crimson Road Poneglyph Carved Stone Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#4C0C18");
  bg.addColorStop(0.5, "#6E1324");
  bg.addColorStop(1, "#3A0812");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Carved Ancient Geometric Poneglyph Glyph Grid
  ctx.strokeStyle = "rgba(253, 224, 71, 0.16)";
  ctx.lineWidth = 2;
  for (let gx = 42; gx < W - 30; gx += 46) {
    for (let gy = 42; gy < H - 30; gy += 46) {
      ctx.strokeRect(gx, gy, 30, 30);
      if ((gx + gy) % 3 === 0) {
        ctx.beginPath();
        ctx.moveTo(gx + 6, gy + 15);
        ctx.lineTo(gx + 24, gy + 15);
        ctx.moveTo(gx + 15, gy + 6);
        ctx.lineTo(gx + 15, gy + 24);
        ctx.stroke();
      }
    }
  }

  // Ornate Double Gold & Obsidian Border
  ctx.strokeStyle = "#16070B";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  // Sunny Sunburst Medallion Center
  ctx.save();
  ctx.translate(W / 2, H / 2 - 18);
  ctx.fillStyle = "#F59E0B";
  for (let r = 0; r < 12; r++) {
    ctx.save();
    ctx.rotate((r * Math.PI) / 6);
    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(13, -44);
    ctx.lineTo(-13, -44);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fillStyle = "#24070D";
  ctx.fill();
  ctx.strokeStyle = "#FDE047";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = "#FDE047";
  ctx.font = "900 30px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(friend.initials, 0, 2);
  ctx.restore();

  // Channel & Name Carved in Gold
  ctx.fillStyle = "#FDE047";
  ctx.font = "900 16px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`DOCK CH ${String(index + 1).padStart(2, "0")}`, 32, 30);
  ctx.textAlign = "right";
  ctx.fillText(friend.mangaKanji, W - 32, 30);

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFBEB";
  ctx.font = "900 26px Georgia, serif";
  ctx.fillText(friend.name, W / 2, H / 2 + 64);

  ctx.fillStyle = "#FDE68A";
  ctx.font = "800 14px ui-monospace, monospace";
  ctx.fillText(
    `${friend.crewRole.toUpperCase()} · ROAD PONEGLYPH · CLICK TO SPIN`,
    W / 2,
    H - 46
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(6, maxAnisotropy);
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

/* ============================================================================
   HIGH-RES 1024x1024 THOUSAND SUNNY SOLDIER DOCK TURNTABLE TEXTURE
   Emerald Grass Ring + Crimson-Gold Mechanical Channel Wedges + Lion Sun Rays!
   ============================================================================ */

function createSoldierDockTurntableTexture(
  crew: NakamaFriend[],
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

  // 1. Base Thousand Sunny Circular Mechanical Deck (Warm Ivory-Stone + Crimson Trim + Lush Emerald Lawn Ring!)
  ctx.beginPath();
  ctx.arc(cx, cy, 494, 0, Math.PI * 2);
  ctx.fillStyle = "#241428";
  ctx.fill();

  // Outer Crimson-Red Thousand Sunny Hull Ring
  ctx.beginPath();
  ctx.arc(cx, cy, 488, 0, Math.PI * 2);
  ctx.fillStyle = "#991B1B";
  ctx.fill();

  // Brushed Gold Brass Gear Track Ring
  ctx.beginPath();
  ctx.arc(cx, cy, 456, 0, Math.PI * 2);
  ctx.fillStyle = "#D97706";
  ctx.fill();

  // Gear tooth notches around the brass ring
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = "#1E0F24";
    ctx.fillRect(-5, 434, 10, 22);
    ctx.restore();
  }

  // Signature Thousand Sunny Emerald Grass Lawn Ring!
  ctx.beginPath();
  ctx.arc(cx, cy, 424, 0, Math.PI * 2);
  const turf = ctx.createRadialGradient(cx, cy, 240, cx, cy, 424);
  turf.addColorStop(0, "#15803D");
  turf.addColorStop(0.65, "#166534");
  turf.addColorStop(1, "#14532D");
  ctx.fillStyle = turf;
  ctx.fill();

  // Inner Warm Ivory/Sand Compass Stone Floor
  ctx.beginPath();
  ctx.arc(cx, cy, 316, 0, Math.PI * 2);
  const stone = ctx.createRadialGradient(cx, cy, 60, cx, cy, 316);
  stone.addColorStop(0, "#FEF3C7");
  stone.addColorStop(0.65, "#E8D2A6");
  stone.addColorStop(1, "#C5A065");
  ctx.fillStyle = stone;
  ctx.fill();

  // Channel Radial Divider Spokes (1 per crew member!)
  const n = Math.max(1, crew.length);
  const step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const midAngle = i * step + step * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(midAngle) * 140, cy + Math.cos(midAngle) * 140);
    ctx.lineTo(cx + Math.sin(midAngle) * 424, cy + Math.cos(midAngle) * 424);
    ctx.strokeStyle = "#1F1229";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Thousand Sunny 12-Ray Golden Sun Emblem radiating from center pedestal!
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

  // Concentric Forged Brass Ring Trim
  [488, 456, 424, 316, 152].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? "#1B0E24" : "#FDE047";
    ctx.lineWidth = idx === 0 ? 10 : 5;
    ctx.stroke();
  });

  // Glowing Numbered Soldier Dock Channel Medallions (aligned 1:1 with every Wanted Poster!)
  const slotR = 370;
  const badgeR = n > 11 ? 26 : n > 8 ? 30 : 34;

  crew.forEach((friend, idx) => {
    const theta = idx * step;
    const bx = cx + Math.sin(theta) * slotR;
    const by = cy + Math.cos(theta) * slotR;

    ctx.beginPath();
    ctx.arc(bx, by, badgeR + 6, 0, Math.PI * 2);
    ctx.fillStyle = "#160D28";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = friend.accentHex;
    ctx.fill();
    ctx.strokeStyle = "#FEF08A";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-theta);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `900 ${n > 11 ? 21 : 24}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(idx + 1).padStart(2, "0"), 0, 1);
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

/* ============================================================================
   SCENE TYPES
   ============================================================================ */

type MotionMode = "idle" | "dragging" | "coasting" | "spring" | "roulette";

interface CardMonolithRig {
  friend: NakamaFriend;
  index: number;
  baseTheta: number;
  group: THREE.Group;
  frontMat: THREE.ShaderMaterial;
  backMat: THREE.MeshBasicMaterial;
  slabMat: THREE.MeshToonMaterial;
  trimMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
  hoverAmount: number;
}

interface WarpStreak {
  angle: number;
  radius: number;
  z: number;
  speed: number;
  len: number;
}

interface SteamPuff {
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
   MAIN COMPONENT: Barrel3DCarousel (Tab 02 · Sunny Dock × Log Pose Rotunda)
   ============================================================================ */

export function Barrel3DCarousel({
  crew,
  isDark,
}: {
  crew: NakamaFriend[];
  isDark: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const hudCardRef = useRef<HTMLDivElement | null>(null);
  const pillsScrollRef = useRef<HTMLDivElement | null>(null);
  const pillBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const detentAudioRef = useRef<BrassDetentAudio | null>(null);
  const timersRef = useRef<number[]>([]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [pledgedIds, setPledgedIds] = useState<string[]>(() =>
    crew[0] ? [crew[0].id] : []
  );
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [hoveredCore, setHoveredCore] = useState(false);
  const [moonOverride, setMoonOverride] = useState<boolean | null>(null);
  const [rouletteActive, setRouletteActive] = useState(false);
  const [impactCut, setImpactCut] = useState(false);
  const [jetLockBanner, setJetLockBanner] = useState<string | null>(null);
  const [shoutStamp, setShoutStamp] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [webglStatus, setWebglStatus] = useState<"ready" | "fallback">("ready");

  const count = crew.length;
  const safeActiveIndex = count > 0 ? clamp(activeIndex, 0, count - 1) : 0;
  const activeFriend = crew[safeActiveIndex] ?? crew[0];
  const crewKey = useMemo(() => crew.map((f) => f.id).join("|"), [crew]);
  // Light Mode defaults to Water 7 Golden Sunset; Dark Mode defaults to Onigashima Full Moon (user can toggle freely!)
  const moonNight = moonOverride !== null ? moonOverride : isDark;

  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const moonRef = useRef(moonNight);
  moonRef.current = moonNight;
  const sfxRef = useRef(sfxEnabled);
  sfxRef.current = sfxEnabled;
  const crewRef = useRef(crew);
  crewRef.current = crew;
  const activeIndexRef = useRef(safeActiveIndex);
  activeIndexRef.current = safeActiveIndex;
  const pledgedSetRef = useRef<Set<string>>(new Set(pledgedIds));
  pledgedSetRef.current = new Set(pledgedIds);
  const reducedMotionRef = useRef(false);

  const simActionsRef = useRef<{
    spinToIndex: (
      idx: number,
      opts?: { direction?: 1 | -1; instant?: boolean; forcePulse?: boolean }
    ) => void;
    step: (dir: 1 | -1) => void;
    triggerGear2Roulette: () => void;
  } | null>(null);

  const onSlotPreviewRef = useRef<(idx: number) => void>(() => {});
  const onCommitLockRef = useRef<
    (idx: number, opts: { fromRoulette: boolean }) => void
  >(() => {});
  const onRouletteStateRef = useRef<(active: boolean) => void>(() => {});
  const onLockImpactRef = useRef<
    (payload: { idx: number; loud: boolean; friendName: string }) => void
  >(() => {});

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
    (text: string, durationMs = 1400) => {
      setShoutStamp((prev) => ({ id: (prev?.id ?? 0) + 1, text }));
      scheduleTimer(() => {
        setShoutStamp((curr) => (curr && curr.text === text ? null : curr));
      }, durationMs);
    },
    [scheduleTimer]
  );

  useEffect(() => {
    onSlotPreviewRef.current = (idx: number) => {
      setActiveIndex(idx);
    };
    onRouletteStateRef.current = (active: boolean) => {
      setRouletteActive(active);
    };
    onCommitLockRef.current = (idx: number, { fromRoulette }) => {
      const friend = crewRef.current[idx];
      if (!friend) return;
      setActiveIndex(idx);
      setPledgedIds((prev) =>
        prev.includes(friend.id) ? prev : [...prev, friend.id]
      );
      if (!fromRoulette) {
        flashShout(friend.oathShout, 1300);
      }
    };
    onLockImpactRef.current = ({ idx, loud, friendName }) => {
      const reduced = reducedMotionRef.current;
      if (sfxRef.current) {
        if (loud) {
          barrelOathAudio.playGrandLineClimax();
        } else {
          barrelOathAudio.playBarrelStomp(1.0 + (idx % 5) * 0.05);
        }
      }
      if (loud) {
        if (!reduced) {
          setImpactCut(true);
          scheduleTimer(() => setImpactCut(false), 90);
        }
        setJetLockBanner(friendName);
        flashShout("JET LOCK-ON!!", 1600);
        scheduleTimer(() => setJetLockBanner(null), 1850);
      }
    };
  }, [flashShout, scheduleTimer]);

  // Reset cleanly on crew size changes (5–15)
  useEffect(() => {
    clearTimers();
    setRouletteActive(false);
    setJetLockBanner(null);
    setImpactCut(false);
    setActiveIndex((prev) => (crew.length > 0 ? clamp(prev, 0, crew.length - 1) : 0));
    setPledgedIds((prev) => {
      const valid = prev.filter((id) => crew.some((f) => f.id === id));
      return valid.length > 0 ? valid : crew[0] ? [crew[0].id] : [];
    });
    const raf = requestAnimationFrame(() => {
      if (pillsScrollRef.current) {
        pillsScrollRef.current.scrollLeft = 0;
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [crewKey, crew, clearTimers]);

  useEffect(() => {
    return () => {
      clearTimers();
      detentAudioRef.current?.dispose();
    };
  }, [clearTimers]);

  /* ==========================================================================
     THREE.JS CEL-SHADED THOUSAND SUNNY SOLDIER DOCK × ETERNAL LOG POSE ENGINE
     ========================================================================== */
  useEffect(() => {
    const host = canvasHostRef.current;
    const container = containerRef.current;
    if (!host || !container || crew.length === 0) return;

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
    const initH = Math.max(360, host.clientHeight || 620);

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
    const n = crew.length;
    const stepRad = (Math.PI * 2) / n;
    const { ringRadius, cardW, cardH, turntableRadius } = computeRotundaMetrics(n);
    const drumY = 3.26;

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x3a1c38, 0.014);
    scene.fog = fog;

    const getBaseFov = (w: number) => (w < 640 ? 52 : 47);
    const getBaseCamDist = (w: number) =>
      ringRadius + (w < 640 ? 7.85 : w < 900 ? 7.2 : 6.75);

    let baseFov = getBaseFov(initW);
    let baseCamDist = getBaseCamDist(initW);

    const camera = new THREE.PerspectiveCamera(
      baseFov,
      initW / initH,
      0.1,
      160
    );
    const lookTarget = new THREE.Vector3(0, 2.22, 0);
    camera.position.set(0, 3.1, baseCamDist);
    camera.lookAt(lookTarget);
    scene.add(camera);

    const fovRig = { fov: baseFov };
    let fovTween: gsap.core.Tween | gsap.core.Timeline | null = null;

    // Warm Golden Sunset / Moonlit Anime Lighting
    const hemiLight = new THREE.HemisphereLight(0xffdfaa, 0x3b1548, 0.96);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1cc, 1.5);
    keyLight.position.set(6, 11, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfb923c, 1.15);
    rimLight.position.set(0, 6, -14);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0xfbbf24, 2.4, 15, 1.4);
    coreLight.position.set(0, 2.0, 0.6);
    scene.add(coreLight);

    const toonGradient = createToonGradientMap(tracker);
    const inkMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x160b24, side: THREE.BackSide })
    );

    /* ------------------------------------------------------------------------
       1. CUSTOM GLSL SKY DOME (WATER 7 GOLDEN SUNSET <-> ONIGASHIMA FULL MOON!)
       ------------------------------------------------------------------------ */
    const skyUniforms = {
      uTime: { value: 0 },
      uMoon: { value: moonRef.current ? 1 : 0 },
      uGear2: { value: 0 },
    };
    const skyDome = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(76, 36, 22)),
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
       2. DISTANT WATER 7 AQUEDUCT ARCHES & WANO TORII SILHOUETTES ON HORIZON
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

    // Distant twilight harbor water sheen disk beneath the dock
    const harborMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x1c2548 })
    );
    const harborDisk = new THREE.Mesh(
      tracker.trackGeo(new THREE.CircleGeometry(68, 48)),
      harborMat
    );
    harborDisk.rotation.x = -Math.PI / 2;
    harborDisk.position.y = -2.2;
    horizonGroup.add(harborDisk);

    // Two iconic Crimson One Piece Wano/Water-7 Harbor Torii Gates flanking the Giant Sun/Moon!
    const buildToriiGate = (x: number, z: number, rotY: number, scale: number) => {
      const g = new THREE.Group();
      g.position.set(x, -2.2, z);
      g.rotation.y = rotY;
      g.scale.setScalar(scale);

      const pillarGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.28, 0.36, 7.6, 10));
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
    buildToriiGate(-15.5, -24, 0.45, 1.35);
    buildToriiGate(15.5, -24, -0.45, 1.35);

    // Distant sculpted Water 7 Fountain-City Spires & Mountain Pagoda silhouettes
    const spireGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.42, 1.15, 1, 8));
    [
      { x: -30, z: -34, sx: 6.5, sy: 10.5 },
      { x: -23, z: -37, sx: 5.0, sy: 7.5 },
      { x: 30, z: -34, sx: 6.8, sy: 11.0 },
      { x: 23, z: -37, sx: 5.2, sy: 7.8 },
    ].forEach((sp) => {
      const m = new THREE.Mesh(spireGeo, silhouetteMat);
      m.position.set(sp.x, sp.sy * 0.38 - 2.2, sp.z);
      m.scale.set(sp.sx, sp.sy, sp.sx);
      horizonGroup.add(m);
    });

    /* ------------------------------------------------------------------------
       3. THOUSAND SUNNY SOLDIER DOCK MECHANICAL TURNTABLE & BULKHEAD ARENA
          (ZERO Going Merry balusters or rocking waves — crisp architectural stage!)
       ------------------------------------------------------------------------ */
    const dockGroup = new THREE.Group();
    scene.add(dockGroup);

    // Fixed Outer Thousand Sunny Crimson & Ivory Circular Bulkhead Rim
    const outerRimR = Math.max(turntableRadius + 0.95, 6.2);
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
        new THREE.CylinderGeometry(outerRimR + 0.5, outerRimR + 0.8, 1.4, 56)
      ),
      outerBaseMat
    );
    outerFloor.position.y = -0.82;
    dockGroup.add(outerFloor);

    // Bold Red & Gold Thousand Sunny Bulkhead Collar Ring around the arena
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

    // 10 Glowing Thousand Sunny Warm Uplight Pylons spaced around the perimeter rim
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
        tracker.trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 0.68, 10)),
        sunnyIvoryMat
      );
      pylon.position.set(px, 0.36, pz);
      dockGroup.add(pylon);

      const cap = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10)),
        goldMat
      );
      cap.position.set(px, 0.74, pz);
      dockGroup.add(cap);

      const orb = new THREE.Mesh(
        tracker.trackGeo(new THREE.SphereGeometry(0.12, 10, 8)),
        pylonBeaconMat
      );
      orb.position.set(px, 0.9, pz);
      dockGroup.add(orb);
    }

    // Counter-Rotating Outer Forged Brass Clockwork Gear Ring (animated in opposite direction!)
    const gearRingGroup = new THREE.Group();
    gearRingGroup.position.y = -0.02;
    dockGroup.add(gearRingGroup);
    const gearTorus = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(turntableRadius + 0.28, 0.09, 8, 60)),
      brassMat
    );
    gearTorus.rotation.x = Math.PI / 2;
    gearRingGroup.add(gearTorus);
    const toothGeo = tracker.trackGeo(new THREE.BoxGeometry(0.24, 0.12, 0.32));
    for (let t = 0; t < 28; t++) {
      const a = (t / 28) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, brassMat);
      tooth.position.set(
        Math.sin(a) * (turntableRadius + 0.42),
        0,
        Math.cos(a) * (turntableRadius + 0.42)
      );
      tooth.rotation.y = a;
      gearRingGroup.add(tooth);
    }

    // Spinning Soldier Dock Channel Dial Turntable (rotates 1:1 with the 3D Wanted-Poster ring!)
    const turntablePivot = new THREE.Group();
    turntablePivot.position.y = 0.02;
    dockGroup.add(turntablePivot);

    const dockTex = createSoldierDockTurntableTexture(crew, maxAnisotropy, tracker);
    const dockDiskGeo = tracker.trackGeo(
      new THREE.CircleGeometry(turntableRadius, 64)
    );
    dockDiskGeo.rotateX(-Math.PI / 2);
    const dockDiskMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ map: dockTex })
    );
    const dockDiskMesh = new THREE.Mesh(dockDiskGeo, dockDiskMat);
    turntablePivot.add(dockDiskMesh);

    // Glowing Crimson/Gold Rim Halo around Turntable
    const dockRimMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.85,
      })
    );
    const dockRimTorus = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(turntableRadius * 0.99, 0.052, 8, 64)),
      dockRimMat
    );
    dockRimTorus.rotation.x = Math.PI / 2;
    dockRimTorus.position.y = 0.03;
    turntablePivot.add(dockRimTorus);

    // Fixed Front-Lock Golden Arrow Pointer pointing inward at the locked front channel!
    const ptrShape = new THREE.Shape();
    ptrShape.moveTo(0, 0.38);
    ptrShape.lineTo(0.28, -0.18);
    ptrShape.lineTo(0, -0.04);
    ptrShape.lineTo(-0.28, -0.18);
    ptrShape.closePath();
    const ptrGeo = tracker.trackGeo(new THREE.ShapeGeometry(ptrShape));
    ptrGeo.rotateX(-Math.PI / 2);
    const ptrInk = new THREE.Mesh(
      ptrGeo,
      tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0x160b24, side: THREE.DoubleSide }))
    );
    ptrInk.position.set(0, 0.055, turntableRadius + 0.22);
    ptrInk.scale.setScalar(1.25);
    dockGroup.add(ptrInk);

    const ptrMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
    );
    const ptrMesh = new THREE.Mesh(ptrGeo, ptrMat);
    ptrMesh.position.set(0, 0.06, turntableRadius + 0.22);
    dockGroup.add(ptrMesh);

    /* ------------------------------------------------------------------------
       4. MONUMENTAL 3D CEL-SHADED ETERNAL LOG POSE ASTROLABE PEDESTAL (CENTER!)
          Thousand Sunny Golden Lion-Mane Collar + Counter-Rotating Armillary Rings
          + Crystal Dome + Live Magnetic Log Pose Needle + 5–15 Channel Gems!
       ------------------------------------------------------------------------ */
    const logPoseRoot = new THREE.Group();
    logPoseRoot.position.set(0, 0.03, 0);
    dockGroup.add(logPoseRoot);

    // Tiered Thousand Sunny Crimson & Brass Pedestal Plinth
    const plinthBase = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(1.18, 1.38, 0.34, 24)),
      sunnyCrimsonMat
    );
    plinthBase.position.y = 0.17;
    logPoseRoot.add(plinthBase);
    const plinthBaseOut = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(1.22, 1.42, 0.36, 24)),
      inkMat
    );
    plinthBaseOut.position.y = 0.17;
    logPoseRoot.add(plinthBaseOut);

    const plinthCollar = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.92, 1.06, 0.38, 24)),
      brassMat
    );
    plinthCollar.position.y = 0.52;
    logPoseRoot.add(plinthCollar);

    // Thousand Sunny Iconic Golden Lion-Mane Sun Petals radiating around pedestal!
    const petalGeo = tracker.trackGeo(new THREE.ConeGeometry(0.24, 0.62, 6));
    petalGeo.rotateX(Math.PI / 2);
    const maneGroup = new THREE.Group();
    maneGroup.position.y = 0.42;
    logPoseRoot.add(maneGroup);
    for (let m = 0; m < 12; m++) {
      const a = (m / 12) * Math.PI * 2;
      const petal = new THREE.Mesh(
        petalGeo,
        m % 2 === 0 ? goldMat : sunnyCrimsonMat
      );
      petal.position.set(Math.sin(a) * 1.24, 0, Math.cos(a) * 1.24);
      petal.rotation.y = a;
      maneGroup.add(petal);
      const pOut = new THREE.Mesh(petalGeo, inkMat);
      pOut.position.copy(petal.position);
      pOut.rotation.copy(petal.rotation);
      pOut.scale.setScalar(1.12);
      maneGroup.add(pOut);
    }

    // 5–15 Glowing Crew Channel Gems studded around the pedestal collar
    const gemSlots: Array<{
      friendId: string;
      accentHex: string;
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
    }> = [];
    const gemGeo = tracker.trackGeo(
      new THREE.OctahedronGeometry(n > 10 ? 0.085 : 0.105, 0)
    );
    crew.forEach((friend, idx) => {
      const a = (idx / n) * Math.PI * 2;
      const gMat = tracker.trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(friend.accentHex),
          emissive: new THREE.Color(friend.accentHex),
          emissiveIntensity: 0.25,
          roughness: 0.2,
          metalness: 0.3,
        })
      );
      const gm = new THREE.Mesh(gemGeo, gMat);
      gm.position.set(Math.sin(a) * 0.94, 0.76, Math.cos(a) * 0.94);
      logPoseRoot.add(gm);
      gemSlots.push({
        friendId: friend.id,
        accentHex: friend.accentHex,
        mesh: gm,
        mat: gMat,
      });
    });

    // Hovering Eternal Log Pose Crystal Astrolabe Orb + Counter-Rotating Armillary Rings!
    const astrolabeGroup = new THREE.Group();
    astrolabeGroup.position.y = 1.38;
    logPoseRoot.add(astrolabeGroup);

    const armillaryOuter = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(0.92, 0.045, 10, 40)),
      brassMat
    );
    armillaryOuter.rotation.x = 0.55;
    astrolabeGroup.add(armillaryOuter);

    const armillaryInner = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(0.76, 0.036, 10, 36)),
      goldMat
    );
    armillaryInner.rotation.y = 0.7;
    astrolabeGroup.add(armillaryInner);

    // Translucent Cel Crystal Log Pose Dome
    const domeMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: 0.38,
        roughness: 0.08,
        metalness: 0.15,
      })
    );
    const crystalDome = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.58, 24, 18)),
      domeMat
    );
    astrolabeGroup.add(crystalDome);

    // Glowing Equatorial Compass Ring inside Dome
    const innerRing = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(0.58, 0.025, 8, 36)),
      brassMat
    );
    innerRing.rotation.x = Math.PI / 2;
    astrolabeGroup.add(innerRing);

    // Live 3D Magnetic Log Pose Needle inside the Crystal Orb!
    const needlePivot = new THREE.Group();
    astrolabeGroup.add(needlePivot);
    const needleNorth = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(0.11, 0.52, 6)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xe11d48,
          emissiveIntensity: 1.25,
        })
      )
    );
    needleNorth.rotation.x = Math.PI / 2;
    needleNorth.position.z = 0.26;
    const needleSouth = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(0.09, 0.42, 6)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.9,
        })
      )
    );
    needleSouth.rotation.x = -Math.PI / 2;
    needleSouth.position.z = -0.22;
    const needleHub = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.12, 12, 10)),
      brassMat
    );
    needlePivot.add(needleNorth, needleSouth, needleHub);

    // Generous Invisible Hit Target around Eternal Log Pose Pedestal
    const coreHitMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(1.15, 1.25, 2.2, 16)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    coreHitMesh.position.y = 1.1;
    coreHitMesh.userData = { kind: "core" };
    logPoseRoot.add(coreHitMesh);

    /* ------------------------------------------------------------------------
       5. 3D VOLUMETRIC CONQUEROR'S HAKI LIGHTNING + COUP DE BURST SHOCK RINGS!
       ------------------------------------------------------------------------ */
    const vfxGroup = new THREE.Group();
    scene.add(vfxGroup);

    // 4 Pooled Expanding Coup-de-Burst / Haki Torus Shockwaves
    const shockGeo = tracker.trackGeo(new THREE.TorusGeometry(1.0, 0.075, 10, 48));
    shockGeo.rotateX(Math.PI / 2);
    const shockRings: Array<{
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      life: number;
      maxLife: number;
      maxScale: number;
      active: boolean;
    }> = [];
    for (let i = 0; i < 5; i++) {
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
        maxScale: 6.4,
        active: false,
      });
    }

    // 8 Volumetric 3D Conqueror's Haki Black-Core Lightning Ribbon Bolts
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
    for (let i = 0; i < 8; i++) {
      const bg = new THREE.Group();
      bg.visible = false;
      const outerMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0 })
      );
      const innerMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({ color: 0x09040f, transparent: true, opacity: 0 })
      );
      const outerSegs: THREE.Mesh[] = [];
      const innerSegs: THREE.Mesh[] = [];
      for (let s = 0; s < 5; s++) {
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
        maxLife: 0.4,
        active: false,
      });
    }

    const triggerCorePulseVFX = (colorHex: string, loud: boolean, crimson: boolean) => {
      // Elastic squash & bounce on the Eternal Log Pose pedestal
      gsap.killTweensOf(logPoseRoot.scale);
      gsap
        .timeline()
        .to(logPoseRoot.scale, {
          x: loud ? 1.18 : 1.1,
          y: loud ? 0.84 : 0.91,
          z: loud ? 1.18 : 1.1,
          duration: 0.08,
          ease: "power2.out",
        })
        .to(logPoseRoot.scale, {
          x: 1,
          y: 1,
          z: 1,
          duration: 0.44,
          ease: "elastic.out(1, 0.45)",
        });

      const ringConfigs = loud
        ? [
            { y: 0.14, maxScale: 7.4, maxLife: 0.92, color: crimson ? "#F43F5E" : "#FDE047" },
            { y: 1.38, maxScale: 5.6, maxLife: 0.7, color: "#FFFFFF" },
            { y: 1.38, maxScale: 4.2, maxLife: 0.56, color: colorHex },
          ]
        : [
            { y: 0.14, maxScale: 5.2, maxLife: 0.65, color: colorHex },
            { y: 1.38, maxScale: 3.4, maxLife: 0.52, color: "#FDE047" },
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
        sr.mesh.scale.set(0.8, 1, 0.8);
        sr.mesh.visible = true;
      }

      if (reducedMotionRef.current) return;

      // Volumetric 3D Conqueror's Haki lightning crackling off the Log Pose orb!
      const boltCount = loud ? 8 : 4;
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
        bolt.maxLife = (loud ? 0.44 : 0.3) + Math.random() * 0.08;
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

        const baseAng = (b / boltCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const reach = (loud ? 4.6 : 2.9) + Math.random() * 1.2;
        const elev = (Math.random() - 0.1) * 1.6;
        const pts: THREE.Vector3[] = [];
        for (let s = 0; s <= 5; s++) {
          const frac = s / 5;
          const j = s === 0 ? 0 : (Math.random() - 0.5) * 0.6;
          const jY = s === 0 ? 0 : (Math.random() - 0.5) * 0.42;
          pts.push(
            new THREE.Vector3(
              Math.cos(baseAng) * reach * frac + Math.sin(baseAng) * j,
              1.38 + elev * frac + jY,
              Math.sin(baseAng) * reach * frac - Math.cos(baseAng) * j
            )
          );
        }
        for (let s = 0; s < 5; s++) {
          tmpA.copy(pts[s]);
          tmpB.copy(pts[s + 1]);
          const segLen = tmpA.distanceTo(tmpB);
          tmpMid.addVectors(tmpA, tmpB).multiplyScalar(0.5);
          tmpDir.subVectors(tmpB, tmpA).normalize();
          tmpQ.setFromUnitVectors(xAxis, tmpDir);
          const thick = (loud ? 0.11 : 0.075) * (1 - s * 0.14);
          bolt.outerSegs[s].position.copy(tmpMid);
          bolt.outerSegs[s].quaternion.copy(tmpQ);
          bolt.outerSegs[s].scale.set(segLen * 1.05, thick, thick);
          bolt.innerSegs[s].position.copy(tmpMid);
          bolt.innerSegs[s].position.z += 0.015;
          bolt.innerSegs[s].quaternion.copy(tmpQ);
          bolt.innerSegs[s].scale.set(segLen * 1.03, thick * 0.5, thick * 1.25);
        }
        bolt.group.visible = true;
      }
    };

    /* ------------------------------------------------------------------------
       6. 360° ORBITAL WANTED-POSTER × PORTFOLIO MONOLITH DRUM (5–15 CREW!)
       ------------------------------------------------------------------------ */
    const drumAnchor = new THREE.Group();
    drumAnchor.position.set(0, drumY, 0);
    scene.add(drumAnchor);

    const drumGroup = new THREE.Group();
    drumAnchor.add(drumGroup);

    const slabGeo = tracker.trackGeo(
      new THREE.BoxGeometry(cardW + 0.14, cardH + 0.14, 0.1)
    );
    const outlineGeo = tracker.trackGeo(
      new THREE.BoxGeometry(cardW + 0.22, cardH + 0.22, 0.17)
    );
    const trimGeo = tracker.trackGeo(
      new THREE.BoxGeometry(cardW + 0.18, cardH + 0.18, 0.068)
    );
    const glowGeo = tracker.trackGeo(
      new THREE.PlaneGeometry(cardW + 0.44, cardH + 0.44)
    );
    const faceGeo = tracker.trackGeo(new THREE.PlaneGeometry(cardW, cardH));

    // Soft radial border halo texture
    const haloCanvas = document.createElement("canvas");
    haloCanvas.width = 256;
    haloCanvas.height = 256;
    const hctx = haloCanvas.getContext("2d")!;
    const hgrad = hctx.createRadialGradient(128, 128, 52, 128, 128, 126);
    hgrad.addColorStop(0, "rgba(255,255,255,0)");
    hgrad.addColorStop(0.62, "rgba(255,255,255,0.75)");
    hgrad.addColorStop(0.84, "rgba(255,255,255,0.3)");
    hgrad.addColorStop(1, "rgba(255,255,255,0)");
    hctx.fillStyle = hgrad;
    hctx.fillRect(0, 0, 256, 256);
    const haloTex = tracker.trackTex(new THREE.CanvasTexture(haloCanvas));
    haloTex.colorSpace = THREE.SRGBColorSpace;

    const cardRigs: CardMonolithRig[] = [];
    const raycastTargets: THREE.Object3D[] = [coreHitMesh];

    crew.forEach((friend, idx) => {
      const baseTheta = idx * stepRad;
      const cardGroup = new THREE.Group();
      cardGroup.position.set(
        Math.sin(baseTheta) * ringRadius,
        0,
        Math.cos(baseTheta) * ringRadius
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
          color: new THREE.Color(friend.accentHex),
          transparent: true,
          opacity: 0.92,
        })
      );
      const trimMesh = new THREE.Mesh(trimGeo, trimMat);
      trimMesh.position.z = 0.022;
      cardGroup.add(trimMesh);

      const glowMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          map: haloTex,
          color: new THREE.Color(friend.accentHex),
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const glowMesh = new THREE.Mesh(glowGeo, glowMat);
      glowMesh.position.z = -0.02;
      cardGroup.add(glowMesh);

      // Front Face: Wanted-Poster × Live Portfolio with GPU Manga Screentone -> Vibrant Color!
      const frontTex = createWantedPosterPortfolioTexture(
        friend,
        idx,
        maxAnisotropy,
        tracker
      );
      const frontMat = createScreentonePortalMaterial(
        frontTex,
        friend.accentHex,
        tracker
      );
      const frontMesh = new THREE.Mesh(faceGeo, frontMat);
      frontMesh.position.z = 0.058;
      frontMesh.userData = { kind: "card", index: idx, friendId: friend.id };
      cardGroup.add(frontMesh);

      // Back Face: Crimson & Gold Road Poneglyph Stone Slab!
      const backTex = createPoneglyphCardBackTexture(
        friend,
        idx,
        maxAnisotropy,
        tracker
      );
      const backMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          map: backTex,
          transparent: true,
          opacity: 0.92,
          side: THREE.FrontSide,
        })
      );
      const backMesh = new THREE.Mesh(faceGeo, backMat);
      backMesh.position.z = -0.058;
      backMesh.rotation.y = Math.PI;
      backMesh.userData = { kind: "card", index: idx, friendId: friend.id };
      cardGroup.add(backMesh);

      raycastTargets.push(frontMesh, backMesh);

      cardRigs.push({
        friend,
        index: idx,
        baseTheta,
        group: cardGroup,
        frontMat,
        backMat,
        slabMat,
        trimMat,
        glowMat,
        hoverAmount: 0,
      });
    });

    /* ------------------------------------------------------------------------
       7. FLOATING PAPER SKY LANTERNS + DRIFTING CHERRY BLOSSOMS / MOON EMBERS
       ------------------------------------------------------------------------ */
    const lanternGroup = new THREE.Group();
    scene.add(lanternGroup);
    const lanternGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.34, 8));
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
        radius: 13 + Math.random() * 14,
        y: -0.5 + Math.random() * 11,
        speedY: 0.22 + Math.random() * 0.25,
        speedA: (Math.random() > 0.5 ? 1 : -1) * (0.04 + Math.random() * 0.04),
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Drifting Wano Sakura Petals (Sunset) / Glowing Violet-Gold Embers (Moon)
    const sakuraPetalGeo = tracker.trackGeo(new THREE.PlaneGeometry(0.14, 0.08));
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
        radius: 2.2 + Math.random() * 10.5,
        y: Math.random() * 8.5,
        speedY: -(0.35 + Math.random() * 0.45),
        speedA: 0.18 + Math.random() * 0.25,
        phase: Math.random() * Math.PI * 2,
      });
    }

    /* ------------------------------------------------------------------------
       8. 3D GEAR 2 SORU WARP SPEED-TUNNEL + 3D BILLOWING PINK STEAM PUFFS!
       ------------------------------------------------------------------------ */
    const warpCount = 120;
    const warpPositions = new Float32Array(warpCount * 2 * 3);
    const warpColors = new Float32Array(warpCount * 2 * 3);
    const warpStreaks: WarpStreak[] = [];
    const cCrimson = new THREE.Color(0xe11d48);
    const cRose = new THREE.Color(0xfda4af);
    const cWhite = new THREE.Color(0xffffff);
    const cGold = new THREE.Color(0xfbbf24);

    for (let i = 0; i < warpCount; i++) {
      warpStreaks.push({
        angle: (i / warpCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.06,
        radius: 2.0 + Math.random() * 4.4,
        z: -2.2 - Math.random() * 14.5,
        speed: 22 + Math.random() * 24,
        len: 1.8 + Math.random() * 3.2,
      });
      const tint = i % 5 === 0 ? cWhite : i % 2 === 0 ? cCrimson : cRose;
      const ci = i * 6;
      warpColors[ci] = tint.r;
      warpColors[ci + 1] = tint.g;
      warpColors[ci + 2] = tint.b;
      warpColors[ci + 3] = tint.r * 0.45;
      warpColors[ci + 4] = tint.g * 0.45;
      warpColors[ci + 5] = tint.b * 0.45;
    }
    const warpGeo = tracker.trackGeo(new THREE.BufferGeometry());
    warpGeo.setAttribute("position", new THREE.BufferAttribute(warpPositions, 3));
    warpGeo.setAttribute("color", new THREE.BufferAttribute(warpColors, 3));
    const warpMat = tracker.trackMat(
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const warpLines = new THREE.LineSegments(warpGeo, warpMat);
    warpLines.visible = false;
    warpLines.renderOrder = 80;
    camera.add(warpLines);

    // 36 Pooled 3D Billowing Gear 2 Pink Steam Clouds rising off the Log Pose Core
    const steamGeo = tracker.trackGeo(new THREE.SphereGeometry(0.24, 10, 8));
    const steamPuffs: SteamPuff[] = [];
    for (let i = 0; i < 36; i++) {
      const sm = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xffd1dc,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(steamGeo, sm);
      mesh.visible = false;
      scene.add(mesh);
      steamPuffs.push({
        mesh,
        mat: sm,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.75,
        active: false,
      });
    }

    const spawnSteamPuff = (boost = 1) => {
      const slot = steamPuffs.find((p) => !p.active);
      if (!slot) return;
      const a = Math.random() * Math.PI * 2;
      const r = 0.25 + Math.random() * 0.72;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.55 + Math.random() * 0.45;
      slot.pos.set(Math.cos(a) * r, 0.8 + Math.random() * 0.65, Math.sin(a) * r);
      slot.vel.set(
        Math.cos(a) * (0.6 + Math.random() * 0.9) * boost,
        (2.1 + Math.random() * 1.9) * boost,
        Math.sin(a) * (0.6 + Math.random() * 0.9) * boost
      );
      slot.mesh.position.copy(slot.pos);
      slot.mesh.scale.setScalar(0.5);
      slot.mat.opacity = 0.62;
      slot.mesh.visible = true;
    };

    /* ------------------------------------------------------------------------
       9. PHYSICS ENGINE (1:1 DRAG, INERTIA, MAGNETIC DETENTS & GEAR 2 ROULETTE!)
       ------------------------------------------------------------------------ */
    const initialIdx = clamp(activeIndexRef.current, 0, n - 1);
    let drumRad = -initialIdx * stepRad;
    let drumVel = 0;
    let mode: MotionMode = "idle";
    let springTarget = drumRad;
    let springStiffness = 215;
    let springDamping = 29.5;
    let lastSlot = initialIdx;
    let gear2Intensity = 0;
    let camShake = 0;
    let steamAccum = 0;
    let needleTargetAngle = 0;
    let needleCurAngle = 0;

    const roulette = {
      startRad: 0,
      targetRad: 0,
      targetIdx: 0,
      startTime: 0,
      duration: 2250,
    };

    const playDetentTick = (pitch = 1, gainPeak = 0.08) => {
      if (!sfxRef.current) return;
      if (!detentAudioRef.current) {
        detentAudioRef.current = new BrassDetentAudio();
      }
      detentAudioRef.current.playTick(pitch, gainPeak);
    };

    const commitLock = (idx: number, fromRoulette: boolean) => {
      const friend = crewRef.current[idx] ?? crew[idx];
      if (!friend) return;
      onCommitLockRef.current(idx, { fromRoulette });
      onLockImpactRef.current({ idx, loud: fromRoulette, friendName: friend.name });
      triggerCorePulseVFX(friend.accentHex, fromRoulette, fromRoulette);
      if (!reducedMotionRef.current) {
        camShake = fromRoulette ? 0.2 : 0.06;
      }
    };

    const syncSlotCrossing = (rad: number, previewActive: boolean) => {
      const slot = Math.round(-rad / stepRad);
      if (slot !== lastSlot) {
        lastSlot = slot;
        const speedNorm = clamp(Math.abs(drumVel) / 14, 0, 1);
        const pitch =
          mode === "roulette"
            ? 0.94 + speedNorm * 0.68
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

    const triggerGear2RouletteIn3D = () => {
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
      roulette.duration = 2250;

      mode = "roulette";
      onRouletteStateRef.current(true);

      if (sfxRef.current) {
        barrelOathAudio.playBarrelStomp(1.24);
      }
      triggerCorePulseVFX("#F43F5E", false, true);
      for (let i = 0; i < 10; i++) spawnSteamPuff(1.25);

      if (fovTween) fovTween.kill();
      fovTween = gsap
        .timeline()
        .to(fovRig, {
          fov: baseFov + 11.5,
          duration: 0.36,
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
            duration: 0.72,
            ease: "power3.out",
            onUpdate: () => {
              camera.fov = fovRig.fov;
              camera.updateProjectionMatrix();
            },
          },
          1.42
        );
    };

    simActionsRef.current = {
      spinToIndex: spinToIndexIn3D,
      step: stepIn3D,
      triggerGear2Roulette: triggerGear2RouletteIn3D,
    };

    /* ------------------------------------------------------------------------
       10. POINTER DRAG, RAYCAST CLICK & SHIFT/HORIZONTAL WHEEL
       ------------------------------------------------------------------------ */
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    let cachedRect = renderer.domElement.getBoundingClientRect();
    let lastHoverMs = 0;
    let hoveredCardIdNow: string | null = null;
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
        friendId?: string;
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
          const nextCard = hit?.kind === "card" ? (hit.friendId ?? null) : null;
          const nextCore = hit?.kind === "core";
          if (nextCard !== hoveredCardIdNow) {
            hoveredCardIdNow = nextCard;
            setHoveredCardId(nextCard);
          }
          if (nextCore !== hoveredCoreNow) {
            hoveredCoreNow = nextCore;
            setHoveredCore(nextCore);
          }
          renderer.domElement.style.cursor =
            nextCard || nextCore ? "pointer" : "grab";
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

      const radPerPx = 2.6 / Math.max(260, cachedRect.width * 0.72);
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
        hoveredCardIdNow || hoveredCoreNow ? "pointer" : "grab";

      if (!drag.moved) {
        mode = "idle";
        const hit = pickTarget(e.clientX, e.clientY);
        if (hit?.kind === "card" && typeof hit.index === "number") {
          spinToIndexIn3D(hit.index, { forcePulse: true });
          return;
        }
        if (hit?.kind === "core") {
          const list = crewRef.current;
          const nextUnpledgedIdx = list.findIndex(
            (f) => !pledgedSetRef.current.has(f.id)
          );
          if (nextUnpledgedIdx >= 0) {
            spinToIndexIn3D(nextUnpledgedIdx, { forcePulse: true });
          } else {
            stepIn3D(1);
          }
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
      springDamping = 20.5;
      mode = "spring";
    };

    const onPointerLeave = () => {
      if (!drag.active) {
        hoveredCardIdNow = null;
        hoveredCoreNow = false;
        setHoveredCardId(null);
        setHoveredCore(false);
      }
    };

    let wheelSettleTimer = 0;
    const onWheel = (e: WheelEvent) => {
      const isHorizontalIntent =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 || e.shiftKey;
      if (!isHorizontalIntent) return;
      e.preventDefault();
      if (mode === "roulette") {
        onRouletteStateRef.current(false);
        cancelFovPunch();
      }
      mode = "idle";
      const rawDelta =
        Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const radDelta = clamp(-rawDelta * 0.0042, -0.55, 0.55);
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
    domEl.addEventListener("pointerup", onPointerUp);
    domEl.addEventListener("pointercancel", finishDrag);
    domEl.addEventListener("pointerleave", onPointerLeave);
    domEl.addEventListener("wheel", onWheel, { passive: false });
    domEl.addEventListener("webglcontextlost", onContextLost);
    domEl.addEventListener("webglcontextrestored", onContextRestored);

    function onPointerUp(ev: PointerEvent) {
      finishDrag(ev);
    }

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
       11. 60/120FPS REAL-TIME ANIMATION LOOP (ROCK-STEADY · ZERO DIZZINESS!)
       ------------------------------------------------------------------------ */
    let isVisible = true;
    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let moonProgress = moonRef.current ? 1 : 0;

    const cFogSunset = new THREE.Color(0x6b2f45);
    const cFogMoon = new THREE.Color(0x1f0b2e);
    const cGear2Red = new THREE.Color(0x9f1239);
    const cHarborSun = new THREE.Color(0x283558);
    const cHarborMoon = new THREE.Color(0x130824);
    const cPetalSun = new THREE.Color(0xfbcfe8);
    const cPetalMoon = new THREE.Color(0xfde047);
    const cKeySun = new THREE.Color(0xfff1cc);
    const cKeyMoon = new THREE.Color(0xe0d4ff);
    const cRimSun = new THREE.Color(0xfb923c);
    const cRimMoon = new THREE.Color(0xc084fc);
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
        drumRad = roulette.startRad + (roulette.targetRad - roulette.startRad) * eased;
        drumVel = (drumRad - prevRad) / dt;
        gear2Intensity =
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
          gear2Intensity = 0;
          onRouletteStateRef.current(false);
          lastSlot = Math.round(-drumRad / stepRad);
          commitLock(roulette.targetIdx, true);
        }
      } else if (mode === "coasting") {
        drumVel *= Math.exp(-3.1 * dt);
        drumRad += drumVel * dt;
        gear2Intensity = Math.max(0, gear2Intensity - dt * 3.5);
        syncSlotCrossing(drumRad, true);
        if (Math.abs(drumVel) < 3.8) {
          const projected = drumRad + drumVel * 0.11;
          const targetSlot = Math.round(-projected / stepRad);
          springTarget = -targetSlot * stepRad;
          springStiffness = 195;
          springDamping = 20.5;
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
        gear2Intensity = Math.max(0, gear2Intensity - dt * 4.2);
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
        gear2Intensity = Math.max(0, gear2Intensity - dt * 4.5);
        if (mode === "idle") drumVel *= Math.exp(-10 * dt);
      }

      // 2. Smooth Water 7 Sunset <-> Onigashima Full Moon Transition
      const targetMoon = moonRef.current ? 1 : 0;
      moonProgress += (targetMoon - moonProgress) * (reduced ? 1 : 1 - Math.exp(-3.2 * dt));
      skyUniforms.uTime.value = elapsed;
      skyUniforms.uMoon.value = moonProgress;
      skyUniforms.uGear2.value = gear2Intensity;

      fog.color.lerpColors(cFogSunset, cFogMoon, moonProgress);
      if (gear2Intensity > 0.01) fog.color.lerp(cGear2Red, gear2Intensity * 0.3);
      harborMat.color.lerpColors(cHarborSun, cHarborMoon, moonProgress);
      petalMat.color.lerpColors(cPetalSun, cPetalMoon, moonProgress);

      keyLight.color.lerpColors(cKeySun, cKeyMoon, moonProgress);
      rimLight.color.lerpColors(cRimSun, cRimMoon, moonProgress);
      if (gear2Intensity > 0.01) rimLight.color.lerp(cCrimson, gear2Intensity * 0.8);

      // 3. Spin Soldier Dock Turntable & Counter-Rotating Brass Gear Ring!
      drumGroup.rotation.y = drumRad;
      turntablePivot.rotation.y = drumRad;
      gearRingGroup.rotation.y = -drumRad * 0.65 - (reduced ? 0 : elapsed * 0.12);

      const frontFriend = crew[activeIndexRef.current] ?? crew[0];
      if (gear2Intensity > 0.05) {
        dockRimMat.color.copy(cCrimson).lerp(cGold, 0.25);
        ptrMat.color.copy(cRose);
        coreLight.color.copy(cCrimson);
        coreLight.intensity = 3.2 + gear2Intensity * 2.5;
      } else {
        dockRimMat.color.set(frontFriend ? frontFriend.accentHex : "#FBBF24").lerp(cGold, 0.52);
        ptrMat.color.copy(cGold);
        coreLight.color.set(frontFriend ? frontFriend.accentHex : "#FBBF24").lerp(cGold, 0.5);
        coreLight.intensity = 2.2;
      }

      // 4. Animate Eternal Log Pose Astrolabe & Live Magnetic Compass Needle!
      if (!reduced) {
        astrolabeGroup.position.y = 1.38 + Math.sin(elapsed * 1.9) * 0.05;
        const spinMult = 1 + gear2Intensity * 6.5;
        armillaryOuter.rotation.y += 0.55 * spinMult * dt;
        armillaryOuter.rotation.z += 0.22 * spinMult * dt;
        armillaryInner.rotation.x -= 0.72 * spinMult * dt;
        armillaryInner.rotation.y -= 0.4 * spinMult * dt;
        maneGroup.rotation.y = drumRad * 0.5;
      }
      // Magnetic Needle spins wildly during Gear 2 / fast fling, then locks straight toward front-center (+Z)!
      if (mode === "roulette" || Math.abs(drumVel) > 2.5) {
        needleCurAngle += (drumVel * 1.4 + (mode === "roulette" ? 16 : 0)) * dt;
      } else {
        needleTargetAngle = Math.sin(elapsed * 2.2) * 0.06;
        const nd = normalizeRad(needleTargetAngle - needleCurAngle);
        needleCurAngle += nd * (1 - Math.exp(-8 * dt));
      }
      needlePivot.rotation.y = needleCurAngle;

      // Update 5–15 Pedestal Channel Gems
      const activeIdNow = crew[activeIndexRef.current]?.id ?? "";
      const pledgedNow = pledgedSetRef.current;
      gemSlots.forEach((gs) => {
        const isAct = gs.friendId === activeIdNow;
        const isPl = pledgedNow.has(gs.friendId);
        const targetEm = isAct ? 2.4 : isPl ? 1.2 : 0.22;
        gs.mat.emissiveIntensity +=
          (targetEm - gs.mat.emissiveIntensity) * (1 - Math.exp(-9 * dt));
        if (!reduced && (isAct || isPl)) {
          gs.mesh.rotation.y += (isAct ? 2.8 : 1.1) * dt;
        }
      });

      // 5. Update 360° Wanted-Poster Monoliths (Screentone -> Vibrant Color!)
      const velEnergy = clamp((Math.abs(drumVel) - 2.2) / 14, 0, 1);
      const speedTunnelEnergy = Math.max(gear2Intensity, velEnergy * 0.65);

      for (let i = 0; i < cardRigs.length; i++) {
        const rig = cardRigs[i];
        const worldTheta = normalizeRad(rig.baseTheta + drumRad);
        const cos = Math.cos(worldTheta);
        const depth = (cos + 1) * 0.5;
        const focus = Math.pow(Math.max(0, cos), 4);

        const isHovered = rig.friend.id === hoveredCardIdNow;
        rig.hoverAmount +=
          ((isHovered ? 1 : 0) - rig.hoverAmount) * (1 - Math.exp(-12 * dt));

        // B&W Manga Halftone Screentone on side/rear -> 100% Warm Parchment Color at dead-center front!
        const colorProgress = clamp((depth - 0.74) / 0.22, 0, 1);
        const mono = 1 - Math.max(colorProgress, rig.hoverAmount * 0.88);
        const opacity = clamp(0.58 + depth * 0.42 + rig.hoverAmount * 0.22, 0.58, 1);

        rig.frontMat.uniforms.uMono.value = mono;
        rig.frontMat.uniforms.uOpacity.value = opacity;
        rig.frontMat.uniforms.uGear2.value = gear2Intensity;
        rig.backMat.opacity = opacity;
        rig.slabMat.opacity = opacity;
        rig.trimMat.opacity = opacity;

        const targetScale = 0.88 + depth * 0.12 + focus * 0.14 + rig.hoverAmount * 0.07;
        rig.group.scale.setScalar(targetScale);
        rig.group.position.y =
          focus * 0.16 +
          rig.hoverAmount * 0.14 +
          (reduced ? 0 : Math.sin(elapsed * 1.3 + i * 0.9) * 0.025);

        tmpCol.set(rig.friend.accentHex);
        if (gear2Intensity > 0.1) {
          tmpCol.lerp(cCrimson, gear2Intensity * 0.75);
        } else if (focus > 0.45) {
          tmpCol.lerp(cGold, focus * 0.52);
        }
        rig.trimMat.color.copy(tmpCol);
        rig.glowMat.color.copy(tmpCol);
        rig.glowMat.opacity = clamp(
          focus * 0.9 + rig.hoverAmount * 0.45 + gear2Intensity * depth * 0.45,
          0,
          1
        );
      }

      // 6. Floating Paper Sky Lanterns & Drifting Petals / Embers
      if (!reduced) {
        lanterns.forEach((l) => {
          l.y += l.speedY * dt;
          l.angle += l.speedA * dt;
          if (l.y > 11.5) l.y = -0.5;
          l.mesh.position.set(
            Math.sin(l.angle) * l.radius,
            l.y + Math.sin(elapsed * 1.4 + l.phase) * 0.18,
            Math.cos(l.angle) * l.radius - 4
          );
        });
        petals.forEach((p) => {
          p.y += p.speedY * dt;
          p.angle += p.speedA * dt;
          if (p.y < -0.5) p.y = 8.5;
          p.mesh.position.set(
            Math.sin(p.angle) * p.radius,
            p.y,
            Math.cos(p.angle) * p.radius
          );
          p.mesh.rotation.x += 1.4 * dt;
          p.mesh.rotation.y += 1.8 * dt;
        });
      }

      // 7. 3D Gear 2 Soru Warp Speed-Tunnel & Pink Steam Puffs
      warpLines.visible = !reduced && speedTunnelEnergy > 0.04;
      if (warpLines.visible) {
        warpMat.opacity = clamp(speedTunnelEnergy * 0.88, 0, 0.9);
        const wAttr = warpGeo.attributes.position as THREE.BufferAttribute;
        const wArr = wAttr.array as Float32Array;
        const spdMult = 0.75 + speedTunnelEnergy * 2.1;
        for (let i = 0; i < warpCount; i++) {
          const st = warpStreaks[i];
          st.z += st.speed * spdMult * dt;
          if (st.z > -0.6) {
            st.z = -15.5 - Math.random() * 4;
            st.angle = Math.random() * Math.PI * 2;
            st.radius = 2.0 + Math.random() * 4.4;
          }
          const cosA = Math.cos(st.angle);
          const sinA = Math.sin(st.angle);
          const ci = i * 6;
          wArr[ci] = cosA * st.radius;
          wArr[ci + 1] = sinA * st.radius * 0.65;
          wArr[ci + 2] = st.z;
          wArr[ci + 3] = cosA * st.radius * 1.18;
          wArr[ci + 4] = sinA * st.radius * 0.65 * 1.18;
          wArr[ci + 5] = st.z - st.len * (0.65 + speedTunnelEnergy * 0.9);
        }
        wAttr.needsUpdate = true;
      }

      if (!reduced && gear2Intensity > 0.08) {
        steamAccum += dt * (20 + gear2Intensity * 34);
        while (steamAccum >= 1) {
          steamAccum -= 1;
          spawnSteamPuff(0.9 + gear2Intensity * 0.6);
        }
      }
      for (let i = 0; i < steamPuffs.length; i++) {
        const sp = steamPuffs[i];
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
        sp.mesh.scale.setScalar(0.45 + prog * 1.35);
        sp.mat.opacity = Math.sin(prog * Math.PI) * 0.56;
      }

      // 8. Update Coup-de-Burst Shockwave Rings & 3D Haki Bolts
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
        const sc = THREE.MathUtils.lerp(0.8, sr.maxScale, easeOut);
        sr.mesh.scale.set(sc, Math.max(0.05, 1 - p), sc);
        sr.mat.opacity = (1 - p) * 0.9;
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
          b.outerSegs[s].scale.y *= 1 - dt * 1.9;
          b.innerSegs[s].scale.y *= 1 - dt * 1.9;
        }
      }

      // 9. Camera Impact Shake (rock-steady otherwise!)
      let sx = 0;
      let sy = 0;
      if (camShake > 0.002 && !reduced) {
        sx = (Math.random() - 0.5) * camShake;
        sy = (Math.random() - 0.5) * camShake;
        camShake *= Math.exp(-14 * dt);
      } else {
        camShake = 0;
      }
      camera.position.set(sx, 3.1 + sy, baseCamDist);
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
      if (rafId) window.cancelAnimationFrame(rafId);
      if (fovTween) fovTween.kill();
      window.clearTimeout(wheelSettleTimer);
      io.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      motionQuery.removeEventListener("change", handleMotionChange);
      domEl.removeEventListener("pointerdown", onPointerDown);
      domEl.removeEventListener("pointermove", onPointerMove);
      domEl.removeEventListener("pointerup", onPointerUp);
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
  }, [crewKey]);

  // GSAP entrance for active Nakama oath card
  useEffect(() => {
    const el = hudCardRef.current;
    if (!el || reducedMotionRef.current) return;
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { y: 10, opacity: 0.45 },
      { y: 0, opacity: 1, duration: 0.3, ease: "power3.out" }
    );
  }, [safeActiveIndex]);

  // Auto-center active crew pill in bottom rail when user steps/spins
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const btn = pillBtnRefs.current[safeActiveIndex];
    if (btn && pillsScrollRef.current) {
      btn.scrollIntoView({
        behavior: reducedMotionRef.current ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [safeActiveIndex]);

  const hoveredFriend = useMemo(
    () =>
      hoveredCardId ? crew.find((f) => f.id === hoveredCardId) ?? null : null,
    [crew, hoveredCardId]
  );

  if (!activeFriend || count === 0) return null;

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Thousand Sunny Soldier Dock Eternal Log Pose Rotunda"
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
      className={`relative h-[calc(100svh-124px)] min-h-[580px] max-h-[840px] w-full overflow-hidden rounded-[26px] border-[3px] border-border-ink bg-[#1A0D26] text-ink shadow-[8px_9px_0_var(--color-shadow-cel)] transition-[filter] duration-75 focus:outline-none focus-visible:ring-4 focus-visible:ring-punch/40 ${
        impactCut ? "invert contrast-150" : ""
      }`}
    >
      <div className="relative h-full w-full overflow-hidden">
        {webglStatus === "ready" ? (
          <div
            ref={canvasHostRef}
            className="h-full w-full select-none"
            aria-label="Interactive 3D Thousand Sunny Soldier Dock with spinning Wanted-Poster monoliths and Eternal Log Pose astrolabe"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#3A1634] via-[#220E28] to-[#120718] p-6 text-center text-white">
            <span className="op-sfx-stamp text-2xl sm:text-3xl">
              SUNNY SOLDIER DOCK
            </span>
            <p className="mt-2 max-w-md text-sm text-slate-200">
              WebGL is unavailable on this display — pick any crew member below to inspect their bounty poster and portfolio.
            </p>
            <div className="mt-5 grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
              {crew.slice(0, 4).map((f, idx) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`cursor-pointer overflow-hidden rounded-xl border-2 text-left transition ${
                    idx === safeActiveIndex
                      ? "border-amber-400"
                      : "border-white/20 hover:border-white/50"
                  }`}
                >
                  <div className="h-20 w-full">
                    <PortfolioSitePreview friend={f} compact showChrome={false} />
                  </div>
                  <div className="bg-[#120C1F] px-2 py-1.5 font-mono text-[10px] font-bold text-white">
                    {f.firstName} · {f.domainLabel}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TOP HUD BAR */}
        <div className="pointer-events-none absolute top-3.5 right-3.5 left-3.5 z-20 flex flex-wrap items-start justify-between gap-2.5 sm:top-4 sm:right-4 sm:left-4">
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-amber-300/35 bg-[#12091E]/92 px-3 py-1.5 font-mono text-[10px] font-extrabold tracking-wider text-amber-50 sm:text-[11px]">
              <Compass className="h-3.5 w-3.5 text-amber-300" />
              <span>02 · SUNNY SOLDIER DOCK × ETERNAL LOG POSE</span>
            </div>

            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-[#12091E]/92 px-3 py-1 font-mono text-[10.5px] font-extrabold text-amber-300">
              <span className="tabular-nums">
                CH {String(safeActiveIndex + 1).padStart(2, "0")}/
                {String(count).padStart(2, "0")}
              </span>
              <span className="text-white/35">·</span>
              <span className="tabular-nums text-amber-100/90">
                {pledgedIds.length}/{count} LOG POSES LOCKED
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
            {/* Signature Gear 2 × Coup de Burst Roulette CTA */}
            <button
              type="button"
              onClick={() => simActionsRef.current?.triggerGear2Roulette()}
              disabled={rouletteActive}
              className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-[2.5px] border-[#1B1136] px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wide text-white shadow-[3px_4px_0_#1B1136] transition disabled:cursor-wait ${
                rouletteActive
                  ? "bg-[#9F1239]"
                  : "bg-gradient-to-r from-[#E11D48] via-[#F43F5E] to-[#FB7185] hover:brightness-110"
              }`}
            >
              <Zap
                className={`h-3.5 w-3.5 fill-[#FDE047] text-[#FDE047] ${
                  rouletteActive ? "animate-spin" : ""
                }`}
              />
              <span>
                {rouletteActive ? "SORU WARP..." : "Gear 2 Roulette Spin!"}
              </span>
            </button>

            {/* Water 7 Sunset <-> Onigashima Full Moon Sky Toggle */}
            <button
              type="button"
              onClick={() => setMoonOverride((prev) => !(prev ?? isDark))}
              title={
                moonNight
                  ? "Switch to Water 7 Golden Sunset"
                  : "Switch to Onigashima Full Moon"
              }
              className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-[11px] font-extrabold transition ${
                moonNight
                  ? "border-purple-300/75 bg-[#12091E]/94 text-purple-200 hover:border-amber-300"
                  : "border-amber-300/80 bg-[#12091E]/92 text-amber-200 hover:border-amber-300"
              }`}
            >
              {moonNight ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-amber-300" />
                  <span>Onigashima Moon</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  <span>Water 7 Sunset</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSfxEnabled((v) => !v)}
              aria-pressed={sfxEnabled}
              title={sfxEnabled ? "Mute Brass Detent SFX" : "Enable Brass Detent SFX"}
              className="rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/25 bg-[#12091E]/92 px-2.5 py-1.5 font-mono text-[11px] font-bold text-slate-100 transition hover:border-amber-300 hover:text-amber-200"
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

        {/* JET LOCK-ON!! MANGA BANNER */}
        {jetLockBanner && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-x-0 top-20 z-30 flex justify-center px-4"
          >
            <div className="animate-g5-boing inline-flex items-center gap-2 rounded-2xl border-[3px] border-[#1B1136] bg-[#FDE047] px-4 py-1.5 font-display text-sm font-extrabold text-[#1B1136] shadow-[5px_5px_0_#E11D48] sm:text-base">
              <Sparkles className="h-4 w-4 text-[#E11D48]" />
              <span>JET LOCK-ON!! {jetLockBanner}</span>
            </div>
          </div>
        )}

        {/* TRANSIENT ONE PIECE SHOUT */}
        {shoutStamp && !jetLockBanner && (
          <div
            key={shoutStamp.id}
            aria-live="polite"
            className="pointer-events-none absolute top-20 left-1/2 z-20 -translate-x-1/2"
          >
            <span className="op-sfx-stamp animate-g5-boing inline-block -rotate-2 text-center text-2xl whitespace-nowrap sm:text-4xl">
              {shoutStamp.text}
            </span>
          </div>
        )}

        {/* RAYCAST HOVER CALLOUT */}
        {(hoveredFriend || hoveredCore) && !rouletteActive && (
          <div className="pointer-events-none absolute bottom-[174px] left-1/2 z-20 hidden -translate-x-1/2 sm:block lg:bottom-[152px]">
            {hoveredFriend ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/45 bg-[#12091E]/94 px-3.5 py-1 font-mono text-[11px] font-bold text-amber-50 shadow-md">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: hoveredFriend.accentHex }}
                />
                <span>
                  {hoveredFriend.id === activeFriend.id
                    ? `Front-Locked Bounty: ${hoveredFriend.name} (${hoveredFriend.domainLabel})`
                    : `Click Wanted Poster to spin ${hoveredFriend.name} to front!`}
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-[#12091E]/94 px-3.5 py-1 font-mono text-[11px] font-extrabold text-amber-200 shadow-md">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>Click Eternal Log Pose to Lock Next Channel!</span>
              </div>
            )}
          </div>
        )}

        {/* SINGLE-VIEWPORT BOTTOM FLOATING DOCK */}
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-20 flex flex-col gap-2.5 sm:right-4 sm:bottom-4 sm:left-4 lg:flex-row lg:items-end lg:justify-between">
          {/* Bottom-Left Warm Parchment-Accented Bounty Dossier Card */}
          <div
            ref={hudCardRef}
            className="pointer-events-auto w-full rounded-2xl border border-amber-300/30 bg-[#140A20]/94 p-3.5 text-white shadow-[0_12px_32px_rgba(0,0,0,0.48)] lg:max-w-[440px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white"
                  style={{ backgroundColor: activeFriend.accentHex }}
                >
                  {activeFriend.crewRole} · {activeFriend.discipline}
                </span>
                <span className="font-mono text-[10.5px] font-semibold text-amber-100/80">
                  {activeFriend.handle}
                </span>
              </div>
              <span className="font-mono text-[10px] font-bold text-amber-300">
                {activeFriend.mangaKanji}
              </span>
            </div>

            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <h3 className="truncate font-display text-lg font-extrabold tracking-tight text-amber-50 sm:text-xl">
                {activeFriend.name}
              </h3>
              <span className="hidden font-mono text-[10.5px] text-amber-200/80 sm:inline">
                {activeFriend.domainLabel}
              </span>
            </div>

            <p className="mt-1 line-clamp-2 font-display text-xs leading-snug font-bold text-amber-100/95 sm:text-sm">
              &ldquo;{activeFriend.oathLine}&rdquo;
            </p>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {activeFriend.stack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded-md border border-amber-300/20 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-100"
                  >
                    {tech}
                  </span>
                ))}
              </div>
              <span className="hidden truncate font-mono text-[10px] text-slate-300/90 xl:inline">
                {activeFriend.collabNote}
              </span>
            </div>
          </div>

          {/* Bottom-Right Launch CTA + Steppers + Single-Row Scrollable 5–15 Channel Pills */}
          <div className="pointer-events-auto flex min-w-0 flex-col gap-2 rounded-2xl border border-amber-300/30 bg-[#140A20]/94 p-3 text-white shadow-[0_12px_32px_rgba(0,0,0,0.48)] lg:max-w-[54%] lg:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={activeFriend.portfolioUrl}
                target="_blank"
                rel="noreferrer"
                className="rubber-pill inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1B1136] bg-[#F59E0B] px-4 py-2 font-display text-xs font-extrabold text-[#1B1136] shadow-[3px_3px_0_#1B1136] transition hover:bg-[#FBBF24] lg:flex-none"
              >
                <span>Visit {activeFriend.domainLabel}</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </a>

              <a
                href={activeFriend.githubUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`${activeFriend.name} GitHub`}
                className="rubber-pill grid h-9 w-9 place-items-center rounded-xl border border-white/25 bg-white/10 text-white transition hover:border-amber-300 hover:text-amber-200"
              >
                <Github className="h-4 w-4" />
              </a>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => simActionsRef.current?.step(-1)}
                  aria-label="Spin to previous nakama"
                  className="rubber-pill grid h-9 w-9 cursor-pointer place-items-center rounded-xl border border-white/25 bg-white/10 text-white transition hover:border-amber-300"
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
                  aria-label="Spin to next nakama"
                  className="rubber-pill grid h-9 w-9 cursor-pointer place-items-center rounded-xl border border-white/25 bg-white/10 text-white transition hover:border-amber-300"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              ref={pillsScrollRef}
              role="tablist"
              aria-label="Jump to nakama channel on Soldier Dock"
              className="flex w-full max-w-full flex-nowrap items-center justify-start gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {crew.map((friend, i) => {
                const isSelected = i === safeActiveIndex;
                const isPledged = pledgedIds.includes(friend.id);
                return (
                  <button
                    key={friend.id}
                    ref={(el) => {
                      pillBtnRefs.current[i] = el;
                    }}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    onClick={() =>
                      simActionsRef.current?.spinToIndex(i, {
                        forcePulse: true,
                      })
                    }
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10.5px] font-bold whitespace-nowrap transition ${
                      isSelected
                        ? "border-amber-300 bg-[#FDE047] text-[#1B1136]"
                        : "border-white/20 bg-white/8 text-slate-200 hover:border-amber-300/65 hover:text-white"
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor: isPledged
                          ? friend.accentHex
                          : "rgba(255,255,255,0.3)",
                      }}
                    />
                    <span>
                      {String(i + 1).padStart(2, "0")} {friend.firstName}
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
