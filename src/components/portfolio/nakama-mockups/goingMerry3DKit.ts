"use client";

import * as THREE from "three";
import type { NakamaFriend } from "./nakamaMockData";

/* ============================================================================
   SHARED ONE PIECE CEL-SHADED 3D ENGINE KIT
   Powering Finalists 01 (Going Merry Amphitheater), 02 (3D Rotunda x Gear 2),
   and 03 (Knock-Up Stream Sea Helix).
   - 4-band anime cel shading + crisp inverted-hull manga ink outlines
   - Custom GLSL Cel-Shaded Grand Line Ocean (Storm <-> Dawn, Light <-> Dark,
     optional Knock-Up Vortex swirl, CPU-synced Gerstner waves for ship roll!)
   - Custom GLSL Sky Dome + distant Red Line cliffs + sunbeams + 3D seagulls
   - Going Merry Deck + Swinging Lanterns + Distant Aft Mast w/ Straw Hat Sail
     (positioned far back at z = -10.8 so it NEVER blocks a single card!)
   - Cel-Shaded 3D Oak Oath Barrel (burned Jolly Roger, iron hoops, 5-15 gems)
   - True 3D One Piece Episode 61 Pirate Stomp Rig (Luffy Straw Zori Sandal <->
     Zoro Pirate Boot + 3D Haki Lightning + Spiky Starburst + Splash Crown!)
   - Ultra-Crisp 768x512 Portfolio Card Fronts + One Piece Sea Chart Backplates
     + GPU GLSL B&W Manga Halftone Screentone -> Color transition material!
   ============================================================================ */

export class ResourceTracker {
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];

  public trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }
  public trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }
  public trackTex<T extends THREE.Texture>(t: T): T {
    this.texs.push(t);
    return t;
  }
  public disposeAll() {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.texs.forEach((t) => t.dispose());
    this.geos = [];
    this.mats = [];
    this.texs = [];
  }
}

export function supportsWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = words[i];
      if (lines.length >= maxLines - 1) {
        const rest = words.slice(i).join(" ");
        let trimmed = rest;
        while (
          trimmed.length > 3 &&
          ctx.measureText(`${trimmed}…`).width > maxWidth
        ) {
          trimmed = trimmed.slice(0, -1);
        }
        lines.push(trimmed === rest ? rest : `${trimmed}…`);
        return lines;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Crisp 4-band anime cel-shading gradient map for THREE.MeshToonMaterial */
export function createToonGradientMap(
  tracker: ResourceTracker
): THREE.DataTexture {
  const data = new Uint8Array([
    74, 74, 74, 255,
    144, 144, 144, 255,
    214, 214, 214, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

/* ============================================================================
   1. ULTRA-CRISP 768x512 PORTFOLIO FRONT & ONE PIECE SEA CHART BACK TEXTURES
   ============================================================================ */

export function createHighResPortfolioFrontTexture(
  friend: NakamaFriend,
  maxAnisotropy: number,
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const W = 768;
  const H = 512;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const drawCanvas = (loadedImg?: HTMLImageElement) => {
    ctx.clearRect(0, 0, W, H);

    // 1. Crisp Mini Browser Chrome Bar
    const chromeH = 52;
    ctx.fillStyle = "#100C1C";
    ctx.fillRect(0, 0, W, chromeH);

    const dots = ["#FB7185", "#FBBF24", "#4ADE80"];
    dots.forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(28 + i * 22, 26, 7, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    });

    fillRoundRect(ctx, 114, 10, 446, 32, 9);
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.fill();
    ctx.fillStyle = "#4ADE80";
    ctx.beginPath();
    ctx.arc(134, 26, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`https://${friend.domainLabel}`, 150, 26);

    fillRoundRect(ctx, W - 114, 12, 92, 28, 14);
    ctx.fillStyle = friend.accentHex;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 14px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("LIVE ↗", W - 68, 26);
    ctx.textAlign = "left";

    ctx.fillStyle = "#08050E";
    ctx.fillRect(0, chromeH - 3, W, 3);

    // 2. Site Viewport Area
    const bodyY = chromeH;
    const bodyH = 382;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, bodyY, W, bodyH);
    ctx.clip();

    if (loadedImg) {
      const scale = Math.max(W / loadedImg.width, bodyH / loadedImg.height);
      const dw = loadedImg.width * scale;
      const dh = loadedImg.height * scale;
      ctx.drawImage(loadedImg, (W - dw) / 2, bodyY, dw, dh);
    } else {
      drawSimulatedPortfolioHero(ctx, friend, 0, bodyY, W, bodyH);
    }
    ctx.restore();

    // Floating Manga Shout Corner Sticker
    ctx.save();
    ctx.translate(W - 22, bodyY + 36);
    ctx.rotate(-0.05);
    ctx.font = "900 18px system-ui, -apple-system, sans-serif";
    const shoutW = ctx.measureText(friend.oathShout).width + 28;
    fillRoundRect(ctx, -shoutW, -18, shoutW, 36, 9);
    ctx.fillStyle = "#FDE047";
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "#1B1136";
    ctx.stroke();
    ctx.fillStyle = "#1B1136";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(friend.oathShout, -14, 1);
    ctx.restore();

    // 3. Bold Manga Identity Footer Strip
    const footY = bodyY + bodyH;
    const footH = H - footY;
    ctx.fillStyle = "#140D26";
    ctx.fillRect(0, footY, W, footH);
    ctx.fillStyle = friend.accentHex;
    ctx.fillRect(0, footY, W, 6);

    ctx.font = "800 16px ui-monospace, monospace";
    const roleLabel = `${friend.crewRole.toUpperCase()} · ${friend.mangaKanji}`;
    const roleW = ctx.measureText(roleLabel).width + 26;
    fillRoundRect(ctx, 22, footY + 21, roleW, 38, 19);
    ctx.fillStyle = friend.accentHex;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(roleLabel, 35, footY + 40);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(friend.name, 38 + roleW, footY + 40);

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "700 17px ui-monospace, monospace";
    ctx.textAlign = "right";
    ctx.fillText(friend.handle, W - 22, footY + 40);
    ctx.textAlign = "left";

    // Crisp Manga Ink Outer Frame
    ctx.strokeStyle = "#090512";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);
  };

  drawCanvas();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;

  if (friend.previewImageUrl) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      drawCanvas(img);
      tex.needsUpdate = true;
    };
    img.src = friend.previewImageUrl;
  }

  return tracker.trackTex(tex);
}

function drawSimulatedPortfolioHero(
  ctx: CanvasRenderingContext2D,
  friend: NakamaFriend,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const pad = 34;
  ctx.textBaseline = "top";

  const isLight =
    friend.previewStyle === "ai-editorial" ||
    friend.previewStyle === "swiss-design" ||
    friend.previewStyle === "mobile-craft" ||
    friend.previewStyle === "fintech-ledger" ||
    friend.previewStyle === "creative-brutalist";

  // Styled Background Palette per previewStyle
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  switch (friend.previewStyle) {
    case "webgl-studio":
      g.addColorStop(0, "#061121");
      g.addColorStop(1, "#0B2447");
      break;
    case "systems-terminal":
      g.addColorStop(0, "#07120B");
      g.addColorStop(1, "#0D2418");
      break;
    case "ai-editorial":
      g.addColorStop(0, "#FAF7FF");
      g.addColorStop(1, "#EFE5FF");
      break;
    case "cloud-telemetry":
      g.addColorStop(0, "#170F0B");
      g.addColorStop(1, "#2A180E");
      break;
    case "swiss-design":
      g.addColorStop(0, "#FFF9FB");
      g.addColorStop(1, "#FCE9F2");
      break;
    case "mobile-craft":
      g.addColorStop(0, "#FFF9EA");
      g.addColorStop(1, "#FDE8B3");
      break;
    case "audio-synth":
      g.addColorStop(0, "#1E0817");
      g.addColorStop(1, "#310E28");
      break;
    case "sec-audit":
      g.addColorStop(0, "#071818");
      g.addColorStop(1, "#0D292A");
      break;
    case "game-voxel":
      g.addColorStop(0, "#0B112B");
      g.addColorStop(1, "#1A2B66");
      break;
    case "data-constellation":
      g.addColorStop(0, "#051923");
      g.addColorStop(1, "#0A2E3F");
      break;
    case "hardware-pcb":
      g.addColorStop(0, "#111A0E");
      g.addColorStop(1, "#1E2D18");
      break;
    case "motion-reel":
      g.addColorStop(0, "#24072C");
      g.addColorStop(1, "#4B0A56");
      break;
    case "fintech-ledger":
      g.addColorStop(0, "#F3FBF7");
      g.addColorStop(1, "#DCFCE7");
      break;
    case "devtools-ide":
      g.addColorStop(0, "#0D0D26");
      g.addColorStop(1, "#191B47");
      break;
    case "creative-brutalist":
      g.addColorStop(0, "#FFF5E8");
      g.addColorStop(1, "#FDE4CF");
      break;
  }
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);

  // Subtle decorative architectural visual on right half
  ctx.save();
  if (friend.previewStyle === "webgl-studio" || friend.previewStyle === "data-constellation") {
    ctx.translate(x + w - 138, y + h - 122);
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.fillStyle = `${friend.accentHex}38`;
    ctx.fill();
    ctx.strokeStyle = friend.accentSoft;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 108, 42, 0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 44, 108, -0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fillStyle = friend.accentSoft;
    ctx.fill();
  } else if (friend.previewStyle === "audio-synth" || friend.previewStyle === "motion-reel") {
    const wave = [32, 72, 100, 56, 88, 118, 66, 98, 48, 84, 60];
    wave.forEach((bh, i) => {
      fillRoundRect(ctx, x + w - 252 + i * 20, y + h - 54 - bh * 1.45, 13, bh * 1.45, 6);
      ctx.fillStyle = i % 2 === 0 ? friend.accentHex : "#FBBF24";
      ctx.fill();
    });
  } else if (friend.previewStyle === "swiss-design" || friend.previewStyle === "creative-brutalist") {
    ctx.fillStyle = friend.accentHex;
    ctx.beginPath();
    ctx.arc(x + w - 114, y + 150, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#1B1136";
    ctx.stroke();
    fillRoundRect(ctx, x + w - 184, y + 228, 132, 54, 12);
    ctx.fillStyle = "#FDE047";
    ctx.fill();
    ctx.stroke();
  } else {
    // Crisp Bento Telemetry Blocks
    for (let b = 0; b < 3; b++) {
      fillRoundRect(ctx, x + w - 238, y + 84 + b * 86, 202, 70, 14);
      ctx.fillStyle = isLight ? "rgba(27,17,54,0.06)" : "rgba(255,255,255,0.07)";
      ctx.fill();
      ctx.strokeStyle = friend.accentHex;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = isLight ? friend.accentHex : friend.accentSoft;
      ctx.font = "800 13px ui-monospace, monospace";
      ctx.fillText(friend.stack[b] ?? "CRAFT", x + w - 218, y + 100 + b * 86);
      ctx.fillStyle = isLight ? "#1B1136" : "#FFFFFF";
      ctx.font = "800 18px system-ui, sans-serif";
      ctx.fillText(
        b === 0 ? "99.98% LIVE" : b === 1 ? "SHIPPED" : "READY",
        x + w - 218,
        y + 124 + b * 86
      );
    }
  }
  ctx.restore();

  // Top nav strip inside site
  ctx.fillStyle = isLight ? "#594A82" : "rgba(226, 232, 240, 0.72)";
  ctx.font = "800 15px ui-monospace, monospace";
  ctx.fillText(`${friend.domainLabel.toUpperCase()}  ·  WORK · LAB · ABOUT`, x + pad, y + 24);

  // Discipline Pill
  const pillTxt = friend.discipline.toUpperCase();
  ctx.font = "800 15px ui-monospace, monospace";
  const pillW = Math.min(430, ctx.measureText(pillTxt).width + 32);
  fillRoundRect(ctx, x + pad, y + 66, pillW, 34, 17);
  ctx.fillStyle = friend.accentHex;
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "middle";
  ctx.fillText(pillTxt, x + pad + 16, y + 83);
  ctx.textBaseline = "top";

  // Hero Headline (Large & Ultra-Legible at 3D Distance!)
  ctx.fillStyle = isLight ? "#1B1136" : "#FFFFFF";
  ctx.font = "900 44px system-ui, -apple-system, sans-serif";
  const headLines = wrapCanvasText(ctx, friend.previewHeadline, 470, 2);
  headLines.forEach((ln, idx) => {
    ctx.fillText(ln, x + pad, y + 118 + idx * 50);
  });

  // Tagline
  ctx.fillStyle = isLight ? "#4B3B73" : "rgba(226, 232, 240, 0.88)";
  ctx.font = "600 19px system-ui, sans-serif";
  const tagLines = wrapCanvasText(ctx, friend.previewTagline, 455, 2);
  tagLines.forEach((ln, idx) => {
    ctx.fillText(ln, x + pad, y + 232 + idx * 27);
  });

  // Stack Badges along bottom left
  let sx = x + pad;
  friend.stack.forEach((tech) => {
    ctx.font = "800 15px ui-monospace, monospace";
    const tw = ctx.measureText(tech).width + 26;
    fillRoundRect(ctx, sx, y + h - 62, tw, 36, 10);
    ctx.fillStyle = isLight ? "rgba(27,17,54,0.09)" : "rgba(255,255,255,0.12)";
    ctx.fill();
    ctx.strokeStyle = isLight ? "rgba(27,17,54,0.28)" : "rgba(255,255,255,0.26)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = isLight ? "#1B1136" : "#F8FAFC";
    ctx.textBaseline = "middle";
    ctx.fillText(tech, sx + 13, y + h - 44);
    sx += tw + 12;
  });
}

/**
 * Custom One Piece Grand Line Sea Chart / Nakama Emblem Backplate Texture
 * so card backs NEVER look like flat colored rectangles!
 */
export function createOnePieceCardBackTexture(
  friend: NakamaFriend,
  index: number,
  maxAnisotropy: number,
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const W = 512;
  const H = 340;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Rich Deep Marine Sea-Chart Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#120C22");
  bg.addColorStop(0.5, "#1A1233");
  bg.addColorStop(1, "#0E0A1B");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle nautical latitude/longitude lines
  ctx.strokeStyle = "rgba(251, 191, 36, 0.14)";
  ctx.lineWidth = 1.4;
  for (let gx = 64; gx < W; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 64; gy < H; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Ornate Central Grand Line Compass Rose
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.strokeStyle = friend.accentHex;
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = "#FBBF24";
  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // 8 compass rays
  for (let r = 0; r < 8; r++) {
    const a = (r * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
    ctx.lineTo(Math.cos(a) * (r % 2 === 0 ? 124 : 84), Math.sin(a) * (r % 2 === 0 ? 124 : 84));
    ctx.strokeStyle = r % 2 === 0 ? "rgba(253,224,71,0.4)" : "rgba(255,255,255,0.16)";
    ctx.lineWidth = r % 2 === 0 ? 2.5 : 1.5;
    ctx.stroke();
  }
  ctx.restore();

  // Outer Gold + Ink Double Sea-Chart Border
  ctx.strokeStyle = "#FBBF24";
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = "#090512";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Header metadata
  ctx.fillStyle = "#FDE047";
  ctx.font = "800 15px ui-monospace, monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(`NAKAMA #${String(index + 1).padStart(2, "0")}`, 30, 26);
  ctx.textAlign = "right";
  ctx.fillText(friend.mangaKanji, W - 30, 26);

  // Center Straw Hat Jolly Roger Crest + Crew Name
  ctx.save();
  ctx.translate(W / 2, H / 2 - 22);
  ctx.fillStyle = friend.accentHex;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#FDE047";
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 26px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(friend.initials, 0, 2);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 24px system-ui, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText(friend.name, W / 2, H / 2 + 28);

  ctx.fillStyle = friend.accentSoft;
  ctx.font = "800 14px ui-monospace, monospace";
  ctx.fillText(`${friend.crewRole.toUpperCase()} · ${friend.domainLabel}`, W / 2, H / 2 + 60);

  // Bottom Grand Line Seal
  ctx.fillStyle = "rgba(253, 224, 71, 0.72)";
  ctx.font = "700 12px ui-monospace, monospace";
  ctx.fillText("GRAND LINE CREW OATH · CLICK TO INSPECT", W / 2, H - 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(6, maxAnisotropy);
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

/**
 * Custom GPU GLSL Material for Finalist 02:
 * Seamlessly morphs each portfolio card between authentic B&W Manga Halftone
 * Screentone (side/rear cards) and 100% vibrant crisp color (front spotlight)!
 */
const SCREENTONE_VS = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SCREENTONE_FS = `
  uniform sampler2D uMap;
  uniform float uMono;
  uniform float uOpacity;
  uniform float uGear2;
  uniform vec3 uAccent;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    vec3 col = tex.rgb;

    // Authentic Shonen Jump B&W Manga Screentone conversion
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    float highContrast = clamp((lum - 0.5) * 1.48 + 0.5, 0.0, 1.0);

    // Angled 45-deg halftone dot matrix
    vec2 rotUv = vec2(
      vUv.x * 0.7071 - vUv.y * 0.7071,
      vUv.x * 0.7071 + vUv.y * 0.7071
    ) * vec2(74.0, 50.0);
    vec2 cell = fract(rotUv) - 0.5;
    float dotDist = length(cell);
    float dotThreshold = (1.0 - highContrast) * 0.58;
    float dotMask = smoothstep(dotThreshold - 0.06, dotThreshold + 0.06, dotDist);

    // Paper white + crisp dark ink screentone
    vec3 paperTone = vec3(0.95, 0.93, 0.98);
    vec3 inkTone   = vec3(0.08, 0.05, 0.14);
    vec3 mangaCol  = mix(inkTone, paperTone, mix(highContrast, dotMask, 0.48));

    vec3 outCol = mix(col, mangaCol, clamp(uMono, 0.0, 1.0));

    // Subtle crimson energy tint during Gear 2 overdrive
    outCol = mix(outCol, outCol * vec3(1.16, 0.92, 0.98) + vec3(0.08, 0.01, 0.03), uGear2 * 0.45);

    // Subtle crisp edge rim highlight
    float edgeX = smoothstep(0.46, 0.5, abs(vUv.x - 0.5));
    float edgeY = smoothstep(0.46, 0.5, abs(vUv.y - 0.5));
    float edge = max(edgeX, edgeY);
    outCol = mix(outCol, mix(uAccent, vec3(1.0, 0.9, 0.45), 0.35), edge * (1.0 - uMono) * 0.55);

    gl_FragColor = vec4(outCol, tex.a * uOpacity);
  }
`;

export function createScreentonePortalMaterial(
  frontMap: THREE.Texture,
  accentHex: string,
  tracker: ResourceTracker
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: SCREENTONE_VS,
    fragmentShader: SCREENTONE_FS,
    uniforms: {
      uMap: { value: frontMap },
      uMono: { value: 0 },
      uOpacity: { value: 1 },
      uGear2: { value: 0 },
      uAccent: { value: new THREE.Color(accentHex) },
    },
    transparent: true,
    side: THREE.FrontSide,
  });
  return tracker.trackMat(mat);
}

/* ============================================================================
   2. CUSTOM GLSL CEL-SHADED ANIME GRAND LINE OCEAN (CPU-SYNCED GERSTNER WAVES)
   ============================================================================ */

export interface OceanSample {
  y: number;
  pitch: number; // rotation around X
  roll: number; // rotation around Z
  surgeZ: number; // subtle rhythmic fore/aft wave push
}

/**
 * Deterministic wave height & slope sampler synced 1:1 with the GLSL Ocean Vertex Shader!
 * Used to rock, pitch, roll, and heave the entire Going Merry ship on the waves!
 */
export function sampleOceanWave(
  x: number,
  z: number,
  t: number,
  amp: number
): OceanSample {
  const a1 = x * 0.19 + z * 0.08 + t * 1.65;
  const a2 = z * 0.22 - x * 0.09 - t * 1.32;
  const a3 = (x - z) * 0.27 + t * 2.15;

  const y =
    (Math.sin(a1) * 0.58 + Math.cos(a2) * 0.46 + Math.sin(a3) * 0.24) * amp;

  const dydx =
    (Math.cos(a1) * 0.58 * 0.19 +
      Math.sin(a2) * 0.46 * 0.09 +
      Math.cos(a3) * 0.24 * 0.27) *
    amp;
  const dydz =
    (Math.cos(a1) * 0.58 * 0.08 -
      Math.sin(a2) * 0.46 * 0.22 -
      Math.cos(a3) * 0.24 * 0.27) *
    amp;

  return {
    y,
    pitch: THREE.MathUtils.clamp(dydz * 0.62, -0.14, 0.14),
    roll: THREE.MathUtils.clamp(-dydx * 0.68, -0.16, 0.16),
    surgeZ: Math.sin(t * 1.35) * 0.22 * amp,
  };
}

const OCEAN_VS = `
  uniform float uTime;
  uniform float uAmp;
  uniform float uVortex;
  varying vec3 vWorldPos;
  varying float vWaveH;
  varying vec3 vNormalApprox;
  varying float vRadial;

  void main() {
    vec3 p = position;
    float r = length(p.xz);
    vRadial = r;

    // Optional Knock-Up Stream vortex swirl pull (guard atan(0,0) NaN on center vertex!)
    float swirl = uVortex * exp(-r * 0.055) * 2.4;
    float ang = r > 0.001 ? (atan(p.z, p.x) + swirl - uTime * uVortex * 0.45) : 0.0;
    vec2 sp = mix(p.xz, vec2(cos(ang), sin(ang)) * r, uVortex * 0.42);

    float a1 = sp.x * 0.19 + sp.y * 0.08 + uTime * 1.65;
    float a2 = sp.y * 0.22 - sp.x * 0.09 - uTime * 1.32;
    float a3 = (sp.x - sp.y) * 0.27 + uTime * 2.15;
    float a4 = (sp.x * 0.48 + sp.y * 0.42) - uTime * 2.75;

    float h = (sin(a1) * 0.58 + cos(a2) * 0.46 + sin(a3) * 0.24 + cos(a4) * 0.11) * uAmp;

    // Vortex funnel lip rises slightly near the center for Finalist 03
    float funnelDip = uVortex * (-1.35 * exp(-r * 0.24) + 0.55 * exp(-pow((r - 5.2) * 0.22, 2.0)));
    p.y += h + funnelDip;

    float dydx = (cos(a1) * 0.1102 + sin(a2) * 0.0414 + cos(a3) * 0.0648) * uAmp;
    float dydz = (cos(a1) * 0.0464 - sin(a2) * 0.1012 - cos(a3) * 0.0648) * uAmp;
    vNormalApprox = normalize(vec3(-dydx, 1.0, -dydz));
    vWaveH = h / max(0.25, uAmp);

    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OCEAN_FS = `
  uniform float uTime;
  uniform float uDawn;
  uniform float uDark;
  uniform float uFlash;
  uniform float uWakeRadius;
  uniform float uVortex;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying float vWaveH;
  varying vec3 vNormalApprox;
  varying float vRadial;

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
    vec3 N = normalize(vNormalApprox);
    vec3 L = normalize(vec3(0.35, 0.82, -0.55));
    float ndl = clamp(dot(N, L), 0.0, 1.0);

    // 3-band crisp anime cel-water lighting step!
    float celBand = step(0.45, ndl) * 0.5 + step(0.76, ndl) * 0.5;
    float heightNorm = clamp(vWaveH * 0.45 + 0.5, 0.0, 1.0);

    // Storm palettes (Deep One Piece Reverse Mountain indigo-teal vs Blackbeard Abyss)
    vec3 stormDeepLight  = vec3(0.035, 0.105, 0.26);
    vec3 stormMidLight   = vec3(0.075, 0.245, 0.46);
    vec3 stormCrestLight = vec3(0.18, 0.47, 0.68);

    vec3 stormDeepDark   = vec3(0.035, 0.02, 0.11);
    vec3 stormMidDark    = vec3(0.11, 0.06, 0.28);
    vec3 stormCrestDark  = vec3(0.28, 0.16, 0.52);

    // Dawn palettes (Sunlit Grand Line Turquoise vs Blackbeard Sovereign Violet-Gold Sea)
    vec3 dawnDeepLight   = vec3(0.03, 0.26, 0.48);
    vec3 dawnMidLight    = vec3(0.07, 0.50, 0.69);
    vec3 dawnCrestLight  = vec3(0.22, 0.78, 0.85);

    vec3 dawnDeepDark    = vec3(0.07, 0.03, 0.18);
    vec3 dawnMidDark     = vec3(0.20, 0.08, 0.40);
    vec3 dawnCrestDark   = vec3(0.55, 0.26, 0.72);

    vec3 deepCol  = mix(mix(stormDeepLight, stormDeepDark, uDark), mix(dawnDeepLight, dawnDeepDark, uDark), uDawn);
    vec3 midCol   = mix(mix(stormMidLight, stormMidDark, uDark), mix(dawnMidLight, dawnMidDark, uDark), uDawn);
    vec3 crestCol = mix(mix(stormCrestLight, stormCrestDark, uDark), mix(dawnCrestLight, dawnCrestDark, uDark), uDawn);

    vec3 col = mix(deepCol, midCol, clamp(celBand * 0.6 + heightNorm * 0.5, 0.0, 1.0));
    col = mix(col, crestCol, smoothstep(0.56, 0.86, heightNorm + celBand * 0.18));

    // Hand-drawn stylized anime wave foam bands & wind-whipped sea streaks
    vec2 foamUv = vWorldPos.xz * 0.26 + vec2(uTime * 0.32, -uTime * 0.24);
    float fNoise = noise(foamUv * 2.1) * 0.65 + noise(foamUv * 4.8 - uTime * 0.4) * 0.35;
    float crestFoam = smoothstep(0.73, 0.86, heightNorm + fNoise * 0.22);

    // Sweeping anime horizontal white foam streaks across swells
    float streakNoise = noise(vec2(vWorldPos.x * 0.18 + uTime * 0.55, vWorldPos.z * 0.85));
    float streaks = smoothstep(0.76, 0.84, streakNoise) * smoothstep(0.42, 0.72, heightNorm) * 0.65;

    // Foaming Hull Wake Ring crashing around Going Merry (or Knock-Up Vortex spiral!)
    float wakeDist = abs(vRadial - uWakeRadius);
    float wakeWave = sin(vRadial * 2.6 - uTime * 4.4) * 0.5 + 0.5;
    float hullWake = smoothstep(2.2, 0.0, wakeDist) * smoothstep(0.32, 0.74, wakeWave * 0.6 + fNoise * 0.55);

    // Spiral Knock-Up Stream vortex foam ribbons when uVortex > 0 (crisp anime streaks, NaN-safe!)
    float vAng = vRadial > 0.001 ? atan(vWorldPos.z, vWorldPos.x) : 0.0;
    float spiralVal = sin(vAng * 6.0 + vRadial * 1.15 - uTime * 3.8);
    float vortexFoam = uVortex * smoothstep(16.0, 2.2, vRadial) * smoothstep(0.66, 0.88, spiralVal * 0.52 + fNoise * 0.56);

    float totalFoam = clamp(crestFoam + streaks + hullWake * 0.88 + vortexFoam * 0.88, 0.0, 1.0);

    vec3 foamCol = mix(
      mix(vec3(0.86, 0.95, 1.0), vec3(0.76, 0.72, 1.0), uDark * 0.65),
      mix(vec3(0.98, 0.99, 0.94), vec3(0.68, 0.84, 1.0), uDark * 0.78),
      uDawn
    );
    col = mix(col, foamCol, totalFoam);

    // Sunlit golden shimmer path across the Dawn horizon (-Z), suppressed inside vortex eye
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 sunDir = normalize(vec3(0.0, 0.22, -1.0));
    vec3 H = normalize(V + sunDir);
    float spec = pow(max(dot(N, H), 0.0), 48.0);
    float vortexSpecMask = mix(1.0, smoothstep(2.8, 7.5, vRadial), uVortex);
    float celSpec = step(0.42, spec) * uDawn * vortexSpecMask;
    col += mix(vec3(1.0, 0.92, 0.58), vec3(0.98, 0.72, 0.25), uDark) * celSpec * mix(0.75, 0.32, uDark);

    // Storm lightning sheen across wet wave tops
    col += mix(vec3(0.75, 0.9, 1.0), vec3(0.75, 0.55, 1.0), uDark) * uFlash * (0.25 + celBand * 0.45);

    // Atmospheric distance fog matching the sky dome seamlessly
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

export interface AnimeOceanRig {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uAmp: { value: number };
    uDawn: { value: number };
    uDark: { value: number };
    uFlash: { value: number };
    uWakeRadius: { value: number };
    uVortex: { value: number };
    uFogColor: { value: THREE.Color };
    uFogDensity: { value: number };
  };
}

export function createAnimeOcean(
  tracker: ResourceTracker,
  opts?: { y?: number; wakeRadius?: number; vortex?: number }
): AnimeOceanRig {
  const geo = tracker.trackGeo(new THREE.PlaneGeometry(118, 118, 64, 64));
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uAmp: { value: 0.75 },
    uDawn: { value: 0 },
    uDark: { value: 0 },
    uFlash: { value: 0 },
    uWakeRadius: { value: opts?.wakeRadius ?? 6.9 },
    uVortex: { value: opts?.vortex ?? 0 },
    uFogColor: { value: new THREE.Color(0x162448) },
    uFogDensity: { value: 0.021 },
  };

  const mat = tracker.trackMat(
    new THREE.ShaderMaterial({
      vertexShader: OCEAN_VS,
      fragmentShader: OCEAN_FS,
      uniforms,
    })
  );

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = opts?.y ?? -1.55;
  return { mesh, uniforms };
}

/* ============================================================================
   3. GRAND LINE SKY DOME + RED LINE CLIFFS + SUNBEAMS + FLAPPING 3D SEAGULLS
   ============================================================================ */

const SKY_VS = `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FS = `
  uniform float uTime;
  uniform float uDawn;
  uniform float uFlash;
  uniform float uDark;
  uniform float uGear2;
  varying vec3 vWorldDir;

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
    vec3 dir = normalize(vWorldDir);
    float up = clamp(dir.y, 0.0, 1.0);

    vec3 stormZenith = mix(vec3(0.045, 0.078, 0.21), vec3(0.028, 0.014, 0.07), uDark);
    vec3 stormHoriz  = mix(vec3(0.145, 0.235, 0.45), vec3(0.12, 0.06, 0.24), uDark);
    vec3 stormCol    = mix(stormHoriz, stormZenith, pow(up, 0.62));

    vec3 dawnZenith  = mix(vec3(0.11, 0.42, 0.85), vec3(0.08, 0.03, 0.22), uDark);
    vec3 dawnMid     = mix(vec3(0.96, 0.62, 0.34), vec3(0.42, 0.13, 0.60), uDark);
    vec3 dawnHoriz   = mix(vec3(1.0, 0.90, 0.56), vec3(0.96, 0.64, 0.14), uDark);

    vec3 dawnCol = mix(dawnHoriz, dawnMid, smoothstep(0.0, 0.32, up));
    dawnCol = mix(dawnCol, dawnZenith, smoothstep(0.25, 0.82, up));

    vec3 col = mix(stormCol, dawnCol, uDawn);

    // Puffy 2-band One Piece anime cumulus clouds drifting across sky
    vec2 cloudUV = dir.xz / (abs(dir.y) + 0.34) * 1.4 + vec2(uTime * 0.035, -uTime * 0.02);
    float c1 = noise(cloudUV * 1.35);
    float c2 = noise(cloudUV * 2.85 + 3.7);
    float cloudVal = c1 * 0.65 + c2 * 0.35;
    float cloudBase = smoothstep(0.40, 0.48, cloudVal) * smoothstep(0.02, 0.20, up);
    float cloudRim  = smoothstep(0.56, 0.64, cloudVal) * smoothstep(0.04, 0.22, up);

    vec3 cStormBase = mix(vec3(0.09, 0.14, 0.30), vec3(0.07, 0.03, 0.15), uDark);
    vec3 cStormRim  = mix(vec3(0.24, 0.34, 0.56), vec3(0.22, 0.12, 0.42), uDark);
    vec3 cDawnBase  = mix(vec3(0.94, 0.87, 0.82), vec3(0.45, 0.20, 0.68), uDark);
    vec3 cDawnRim   = mix(vec3(1.0, 0.99, 0.94), vec3(0.98, 0.74, 0.26), uDark);

    col = mix(col, mix(cStormBase, cDawnBase, uDawn), cloudBase * mix(0.68, 0.44, uDawn));
    col = mix(col, mix(cStormRim, cDawnRim, uDawn), cloudRim * mix(0.45, 0.62, uDawn));

    // Grand Line Rising Sun / Blackbeard Eclipse Corona behind horizon (-Z)
    vec3 sunDir = normalize(vec3(0.0, 0.22, -1.0));
    float sunDot = max(dot(dir, sunDir), 0.0);
    float sunDisc = smoothstep(0.986, 0.994, sunDot);
    float sunHalo = pow(sunDot, 10.0) * 0.72;
    vec3 sunColor = mix(vec3(1.0, 0.95, 0.72), vec3(1.0, 0.72, 0.16), uDark);
    col += sunColor * (sunHalo + sunDisc * 1.15) * uDawn;

    float eclipseCore = smoothstep(0.9935, 0.9972, sunDot) * uDark * uDawn;
    col = mix(col, vec3(0.03, 0.012, 0.06), eclipseCore);

    // Gear 2 Crimson Sky Heat Flush (used in Finalist 02 Roulette!)
    col = mix(col, col * vec3(1.15, 0.68, 0.76) + vec3(0.26, 0.02, 0.07), uGear2 * 0.62);

    // Storm lightning illumination across upper clouds
    float flashGlow = uFlash * (0.35 + cloudBase * 0.85) * smoothstep(-0.05, 0.45, dir.y);
    vec3 flashTint = mix(vec3(0.76, 0.90, 1.0), vec3(0.78, 0.58, 1.0), uDark);
    col += flashTint * flashGlow;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export interface GrandLineSkyRig {
  group: THREE.Group;
  uniforms: {
    uTime: { value: number };
    uDawn: { value: number };
    uFlash: { value: number };
    uDark: { value: number };
    uGear2: { value: number };
  };
  update: (elapsed: number, dt: number, dawn: number, dark: number, reduced: boolean) => void;
}

export function createGrandLineSkySystem(
  tracker: ResourceTracker,
  toonGradient: THREE.DataTexture
): GrandLineSkyRig {
  const group = new THREE.Group();

  const uniforms = {
    uTime: { value: 0 },
    uDawn: { value: 0 },
    uFlash: { value: 0 },
    uDark: { value: 0 },
    uGear2: { value: 0 },
  };
  const skyMat = tracker.trackMat(
    new THREE.ShaderMaterial({
      vertexShader: SKY_VS,
      fragmentShader: SKY_FS,
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  group.add(
    new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(72, 32, 20)), skyMat)
  );

  // Distant Reverse Mountain / Red Line Flat-Topped Mesa Cliffs on Port & Starboard Horizon
  const cliffMat = tracker.trackMat(
    new THREE.MeshToonMaterial({
      color: 0x5c2e2c,
      gradientMap: toonGradient,
    })
  );
  const cliffSpecs = [
    { x: -38, z: -40, sx: 14, sy: 10.5, sz: 9, ry: 0.25 },
    { x: -27, z: -45, sx: 10.5, sy: 6.8, sz: 7.5, ry: -0.18 },
    { x: 38, z: -40, sx: 15, sy: 11.2, sz: 9.5, ry: -0.28 },
    { x: 26, z: -45, sx: 10, sy: 7.2, sz: 7.5, ry: 0.22 },
  ];
  // Sculpted tapered Red Line mesa crags (flat-topped plateau instead of pointed pyramids!)
  const cliffGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.54, 1.08, 1, 9));
  cliffSpecs.forEach((c) => {
    const m = new THREE.Mesh(cliffGeo, cliffMat);
    m.position.set(c.x, c.sy * 0.34 - 2.4, c.z);
    m.scale.set(c.sx, c.sy, c.sz);
    m.rotation.y = c.ry;
    group.add(m);
  });

  // Volumetric Dawn Sunbeam Shafts fanning high across the sky (never clipping ocean base!)
  const sunbeamGroup = new THREE.Group();
  sunbeamGroup.position.set(0, 12.2, -18.5);
  group.add(sunbeamGroup);

  const sunbeamMats: THREE.MeshBasicMaterial[] = [];
  const beamSpecs = [
    { x: -4.2, rotZ: -0.36, topR: 0.55, botR: 2.6, len: 19 },
    { x: -1.4, rotZ: -0.14, topR: 0.72, botR: 3.0, len: 19.5 },
    { x: 1.5, rotZ: 0.14, topR: 0.68, botR: 2.9, len: 19.5 },
    { x: 4.3, rotZ: 0.36, topR: 0.55, botR: 2.5, len: 19 },
  ];
  beamSpecs.forEach((b) => {
    const m = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      })
    );
    sunbeamMats.push(m);
    const cone = new THREE.Mesh(
      tracker.trackGeo(
        new THREE.CylinderGeometry(b.topR, b.botR, b.len, 12, 1, true)
      ),
      m
    );
    cone.position.set(b.x, 0, 0);
    cone.rotation.z = b.rotZ;
    cone.rotation.x = 0.2;
    sunbeamGroup.add(cone);
  });

  // 7 Flapping 3D Grand Line Seagulls gliding in Dawn / Sunlit Sea!
  const gullGroup = new THREE.Group();
  group.add(gullGroup);
  const gullMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  const wingGeo = tracker.trackGeo(new THREE.PlaneGeometry(0.46, 0.14));
  wingGeo.translate(0.23, 0, 0);

  const gulls: Array<{
    root: THREE.Group;
    leftW: THREE.Mesh;
    rightW: THREE.Mesh;
    orbitR: number;
    baseY: number;
    speed: number;
    phase: number;
  }> = [];

  for (let i = 0; i < 7; i++) {
    const root = new THREE.Group();
    const leftW = new THREE.Mesh(wingGeo, gullMat);
    leftW.rotation.x = -Math.PI / 2;
    const rightW = new THREE.Mesh(wingGeo, gullMat);
    rightW.rotation.x = -Math.PI / 2;
    rightW.rotation.y = Math.PI;
    root.add(leftW, rightW);
    gullGroup.add(root);
    gulls.push({
      root,
      leftW,
      rightW,
      orbitR: 13 + (i % 3) * 4.5,
      baseY: 5.5 + (i % 4) * 1.35,
      speed: 0.24 + (i % 3) * 0.07,
      phase: (i / 7) * Math.PI * 2,
    });
  }

  const cBeamLight = new THREE.Color(0xfde68a);
  const cBeamDark = new THREE.Color(0xf59e0b);
  const cCliffStorm = new THREE.Color(0x281e38);
  const cCliffDawn = new THREE.Color(0x7c3b2e);
  const cCliffDark = new THREE.Color(0x1f1230);
  const tmpCol = new THREE.Color();

  const update = (
    elapsed: number,
    _dt: number,
    dawn: number,
    dark: number,
    reduced: boolean
  ) => {
    uniforms.uTime.value = elapsed;
    uniforms.uDawn.value = dawn;
    uniforms.uDark.value = dark;

    tmpCol.lerpColors(cCliffStorm, cCliffDawn, dawn);
    cliffMat.color.lerpColors(tmpCol, cCliffDark, dark * 0.65);

    sunbeamGroup.rotation.z = Math.sin(elapsed * 0.28) * 0.035;
    tmpCol.lerpColors(cBeamLight, cBeamDark, dark);
    sunbeamMats.forEach((m, idx) => {
      m.color.copy(tmpCol);
      m.opacity = dawn * (0.14 + Math.sin(elapsed * 0.9 + idx * 1.4) * 0.035);
    });

    gullMat.opacity = THREE.MathUtils.clamp((dawn - 0.15) * 1.15, 0, 0.92);
    gullGroup.visible = gullMat.opacity > 0.02;
    if (gullGroup.visible) {
      gulls.forEach((g) => {
        const a = g.phase + elapsed * g.speed * (reduced ? 0.2 : 1);
        g.root.position.set(
          Math.sin(a) * g.orbitR,
          g.baseY + Math.sin(elapsed * 1.2 + g.phase) * 0.45,
          -14 - Math.cos(a) * 5.5
        );
        g.root.rotation.y = -a + Math.PI / 2;
        const flap = reduced ? 0.12 : Math.sin(elapsed * 6.5 + g.phase * 3) * 0.48;
        g.leftW.rotation.z = flap;
        g.rightW.rotation.z = -flap;
      });
    }
  };

  return { group, uniforms, update };
}

/* ============================================================================
   4. PROCEDURAL GOING MERRY DECK, OAK BARREL & STRAW HAT SAIL TEXTURES
   ============================================================================ */

function createDeckPlanksTexture(tracker: ResourceTracker): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#5B3B24";
  ctx.fillRect(0, 0, 1024, 1024);

  const plankRows = 16;
  const rowH = 1024 / plankRows;
  const tones = ["#6C472D", "#5E3D26", "#744E32", "#563620", "#654229", "#6F4A2F"];

  for (let r = 0; r < plankRows; r++) {
    const y = r * rowH;
    const offset = (r % 3) * 280 + 110;
    const splits = [0, offset % 1024, (offset + 512) % 1024, 1024].sort(
      (a, b) => a - b
    );
    for (let s = 0; s < splits.length - 1; s++) {
      const x0 = splits[s];
      const w = splits[s + 1] - x0;
      ctx.fillStyle = tones[(r * 3 + s) % tones.length];
      ctx.fillRect(x0, y, w, rowH);

      ctx.fillStyle = "rgba(186, 230, 253, 0.11)";
      ctx.fillRect(x0, y + 6, w, 12);

      ctx.strokeStyle = "rgba(28, 15, 7, 0.28)";
      ctx.lineWidth = 1.6;
      for (let g = 0; g < 3; g++) {
        ctx.beginPath();
        ctx.moveTo(x0, y + 16 + g * 18);
        ctx.bezierCurveTo(
          x0 + w * 0.33,
          y + 10 + g * 18,
          x0 + w * 0.66,
          y + 22 + g * 18,
          x0 + w,
          y + 16 + g * 18
        );
        ctx.stroke();
      }

      if (x0 > 0) {
        ctx.fillStyle = "#1B0E06";
        ctx.fillRect(x0 - 2, y, 4, rowH);
      }
    }
    ctx.fillStyle = "#1B0E06";
    ctx.fillRect(0, y, 1024, 4.5);
  }

  for (let p = 0; p < 8; p++) {
    const px = 140 + ((p * 277) % 740);
    const py = 140 + ((p * 331) % 740);
    const pr = 95 + (p % 3) * 45;
    const grad = ctx.createRadialGradient(px, py, 10, px, py, pr);
    grad.addColorStop(0, "rgba(186, 230, 253, 0.2)");
    grad.addColorStop(0.6, "rgba(125, 211, 252, 0.08)");
    grad.addColorStop(1, "rgba(125, 211, 252, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 2.4);
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

/** Iconic Going Merry Straw Hat Jolly Roger Sail Canvas Texture */
function createJollyRogerSailTexture(
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#FAF5E8";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle stitched canvas sail panels
  ctx.strokeStyle = "rgba(120, 96, 68, 0.24)";
  ctx.lineWidth = 2;
  for (let y = 64; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Straw Hat Pirate Jolly Roger centered on the sail!
  ctx.save();
  ctx.translate(256, 266);

  // Crossbones
  ctx.strokeStyle = "#161124";
  ctx.lineWidth = 22;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-124, -84);
  ctx.lineTo(124, 92);
  ctx.moveTo(124, -84);
  ctx.lineTo(-124, 92);
  ctx.stroke();

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 11;
  ctx.stroke();

  // Skull cranium + grin jaw
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#161124";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, 12, 66, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  fillRoundRect(ctx, -44, 54, 88, 42, 14);
  ctx.fill();
  ctx.stroke();

  // Teeth lines
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-42, 74);
  ctx.lineTo(42, 74);
  ctx.moveTo(-18, 56);
  ctx.lineTo(-18, 94);
  ctx.moveTo(0, 56);
  ctx.lineTo(0, 94);
  ctx.moveTo(18, 56);
  ctx.lineTo(18, 94);
  ctx.stroke();

  // Eyes & Nose
  ctx.fillStyle = "#161124";
  ctx.beginPath();
  ctx.arc(-24, 14, 15, 0, Math.PI * 2);
  ctx.arc(24, 14, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 38, 7, 0, Math.PI * 2);
  ctx.fill();

  // Golden Straw Hat + Crimson Band!
  ctx.fillStyle = "#F59E0B";
  ctx.strokeStyle = "#161124";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, -34, 68, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Red Hat Band
  ctx.fillStyle = "#DC2626";
  ctx.fillRect(-66, -46, 132, 18);
  ctx.strokeRect(-66, -46, 132, 18);

  // Wide Straw Hat Brim
  ctx.fillStyle = "#FBBF24";
  ctx.beginPath();
  ctx.ellipse(0, -28, 108, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

/** High-Detail Cel-Shaded Weathered Oak Barrel + Burned Straw Hat Jolly Roger + Iron Hoops */
export function createCelBarrelSideTexture(
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const staves = 18;
  const staveW = 1024 / staves;
  const tones = ["#9A5B2C", "#8A4F23", "#A86634", "#7E451E", "#945628", "#844B21"];

  for (let i = 0; i < staves; i++) {
    const x = i * staveW;
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(x, 0, staveW, 512);

    ctx.fillStyle = "rgba(255, 224, 178, 0.14)";
    ctx.fillRect(x + 4, 0, 7, 512);

    ctx.strokeStyle = "rgba(44, 21, 8, 0.3)";
    ctx.lineWidth = 1.6;
    for (let g = 0; g < 4; g++) {
      const gx = x + 10 + g * 11;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      for (let y = 0; y <= 512; y += 32) {
        ctx.lineTo(gx + Math.sin(y * 0.025 + i * 1.5 + g) * 2.5, y);
      }
      ctx.stroke();
    }

    ctx.fillStyle = "#231006";
    ctx.fillRect(x, 0, 3.5, 512);
  }

  const vertGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vertGrad.addColorStop(0, "rgba(20, 9, 4, 0.44)");
  vertGrad.addColorStop(0.18, "rgba(0,0,0,0)");
  vertGrad.addColorStop(0.82, "rgba(0,0,0,0)");
  vertGrad.addColorStop(1, "rgba(18, 8, 3, 0.5)");
  ctx.fillStyle = vertGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Burned Straw Hat Jolly Roger Emblem on front & back of the oak barrel!
  [256, 768].forEach((cx) => {
    ctx.save();
    ctx.translate(cx, 256);
    ctx.strokeStyle = "#2A1206";
    ctx.fillStyle = "rgba(42, 18, 6, 0.34)";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-66, -44);
    ctx.lineTo(66, 46);
    ctx.moveTo(66, -44);
    ctx.lineTo(-66, 46);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 10, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    fillRoundRect(ctx, -22, 30, 44, 24, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1E0C04";
    ctx.beginPath();
    ctx.arc(-12, 10, 8, 0, Math.PI * 2);
    ctx.arc(12, 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -14, 54, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -16, 34, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  });

  // 4 Forged Iron Hoops with Cel Specular Band & Rivets
  const hoops = [42, 144, 344, 448];
  hoops.forEach((hy) => {
    ctx.fillStyle = "rgba(16, 8, 4, 0.52)";
    ctx.fillRect(0, hy + 32, 1024, 7);
    ctx.fillStyle = "#262638";
    ctx.fillRect(0, hy, 1024, 32);
    ctx.fillStyle = "#4F5272";
    ctx.fillRect(0, hy + 4, 1024, 8);
    ctx.fillStyle = "#0E0C18";
    ctx.fillRect(0, hy, 1024, 3.5);
    ctx.fillRect(0, hy + 28.5, 1024, 3.5);

    for (let r = 0; r < 18; r++) {
      const rx = r * (1024 / 18) + 28;
      const ry = hy + 16;
      ctx.beginPath();
      ctx.arc(rx, ry, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#100E1A";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rx - 1, ry - 1, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = "#8B90B5";
      ctx.fill();
    }
  });

  // Wet rain sheen streaks
  ctx.fillStyle = "rgba(186, 230, 253, 0.14)";
  for (let w = 0; w < 18; w++) {
    ctx.fillRect((w * 59 + 15) % 1000, (w * 73) % 340, 3, 85 + (w % 3) * 35);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

export function createCelBarrelLidTexture(
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const planks = 7;
  const plankH = 512 / planks;
  const tones = ["#9F6132", "#8B5126", "#AA6B3A", "#93572A"];
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(0, i * plankH, 512, plankH);
    ctx.fillStyle = "#2A1408";
    ctx.fillRect(0, i * plankH, 512, 3.5);
  }

  const puddle = ctx.createRadialGradient(256, 256, 18, 256, 256, 224);
  puddle.addColorStop(0, "rgba(186, 230, 253, 0.25)");
  puddle.addColorStop(0.55, "rgba(56, 189, 248, 0.08)");
  puddle.addColorStop(1, "rgba(22, 10, 4, 0.44)");
  ctx.fillStyle = puddle;
  ctx.fillRect(0, 0, 512, 512);

  // Carved Grand Line Compass Rose on Barrel Lid
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = "rgba(42, 18, 6, 0.78)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 134, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 120, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    const len = i % 2 === 0 ? 104 : 66;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, len * 0.22);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fillStyle =
      i % 2 === 0 ? "rgba(251, 191, 36, 0.42)" : "rgba(42, 18, 6, 0.45)";
    ctx.fill();
    ctx.strokeStyle = "rgba(35, 16, 6, 0.65)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

/* ============================================================================
   5. CEL-SHADED GOING MERRY SHIP (MAST FAR BACK @ z = -10.8 -> NEVER BLOCKS!)
      + SWINGING BRASS LANTERNS + BILLOWING JOLLY ROGER SAIL + DECK RIPPLES
      + ANIMATED PORT/STARBOARD WAVE-CUTTING OAR/SPRAY SURGE!
   ============================================================================ */

export interface GoingMerryShipRig {
  shipGroup: THREE.Group;
  inkOutlineMat: THREE.MeshBasicMaterial;
  sailMesh: THREE.Mesh;
  update: (
    elapsed: number,
    dt: number,
    dawn: number,
    dark: number,
    oceanAmp: number,
    reduced: boolean
  ) => OceanSample;
}

export function createGoingMerryShip(
  tracker: ResourceTracker,
  toonGradient: THREE.DataTexture,
  opts?: { mastZ?: number; includeSail?: boolean; includeOars?: boolean }
): GoingMerryShipRig {
  const shipGroup = new THREE.Group();
  const mastZ = opts?.mastZ ?? -10.8;

  const inkOutlineMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x1b1136,
      side: THREE.BackSide,
    })
  );

  // 1. Wide Wet Planked Quarter-Deck (radius 6.8)
  const deckTex = createDeckPlanksTexture(tracker);
  const deckMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ map: deckTex, gradientMap: toonGradient })
  );
  const deckRadius = 6.8;
  const deckTop = new THREE.Mesh(
    tracker.trackGeo(
      new THREE.CylinderGeometry(deckRadius, deckRadius + 0.14, 0.38, 48)
    ),
    deckMat
  );
  deckTop.position.y = -0.19;
  shipGroup.add(deckTop);

  // Extended aft spar/mast bridge platform connecting to the far-back Main Mast (z = mastZ)
  const aftBridge = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(5.6, 0.42, Math.abs(mastZ) - 4.5)),
    deckMat
  );
  aftBridge.position.set(0, -0.22, -(4.5 + (Math.abs(mastZ) - 4.5) * 0.5));
  shipGroup.add(aftBridge);

  // Wet deck puddle highlight beneath the central barrel
  const puddleMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    })
  );
  const deckPuddle = new THREE.Mesh(
    tracker.trackGeo(new THREE.CircleGeometry(2.4, 36)),
    puddleMat
  );
  deckPuddle.rotation.x = -Math.PI / 2;
  deckPuddle.position.y = 0.012;
  shipGroup.add(deckPuddle);

  // Wooden Hull descending deeply into the ocean swells
  const hullMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0x5c351c, gradientMap: toonGradient })
  );
  const hullLower = new THREE.Mesh(
    tracker.trackGeo(
      new THREE.CylinderGeometry(deckRadius + 0.16, deckRadius - 0.7, 2.8, 42)
    ),
    hullMat
  );
  hullLower.position.y = -1.75;
  shipGroup.add(hullLower);

  const merryWhiteMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0xf5f0e4, gradientMap: toonGradient })
  );
  const merryTrimMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0x7a421e, gradientMap: toonGradient })
  );
  const goldAccentMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap: toonGradient })
  );
  const ironMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0x262538, gradientMap: toonGradient })
  );

  // Iconic Going Merry white outer hull sheer stripe
  const whiteStripe = new THREE.Mesh(
    tracker.trackGeo(
      new THREE.CylinderGeometry(
        deckRadius + 0.2,
        deckRadius + 0.18,
        0.34,
        44,
        1,
        true
      )
    ),
    merryWhiteMat
  );
  whiteStripe.position.y = -0.54;
  shipGroup.add(whiteStripe);

  // Raised wooden deck gunwale curb
  const railRadius = 6.32;
  const curbMesh = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(railRadius, 0.22, 10, 56)),
    merryTrimMat
  );
  curbMesh.rotation.x = Math.PI / 2;
  curbMesh.position.y = 0.08;
  shipGroup.add(curbMesh);

  // 2. Curved Arc of Carved Classical White Balusters + Mahogany Rail
  const railArcSpan = Math.PI * 1.44;
  const railStart = -railArcSpan / 2;
  const balusterPts = [
    new THREE.Vector2(0.095, 0.0),
    new THREE.Vector2(0.095, 0.12),
    new THREE.Vector2(0.056, 0.21),
    new THREE.Vector2(0.09, 0.4),
    new THREE.Vector2(0.094, 0.54),
    new THREE.Vector2(0.05, 0.74),
    new THREE.Vector2(0.084, 0.88),
    new THREE.Vector2(0.088, 1.04),
  ];
  const balGeo = tracker.trackGeo(new THREE.LatheGeometry(balusterPts, 10));
  const balOutGeo = tracker.trackGeo(
    new THREE.LatheGeometry(
      balusterPts.map((p) => new THREE.Vector2(p.x + 0.022, p.y)),
      10
    )
  );

  const balusterCount = 28;
  const lanternPosts: Array<{ pos: THREE.Vector3; angle: number }> = [];

  for (let i = 0; i <= balusterCount; i++) {
    const t = i / balusterCount;
    const a = railStart + t * railArcSpan;
    const bx = Math.sin(a) * railRadius;
    const bz = -Math.cos(a) * railRadius;

    const isMajorPost =
      i === 0 ||
      i === balusterCount ||
      i === 7 ||
      i === 21 ||
      i === Math.floor(balusterCount / 2);

    if (isMajorPost) {
      const post = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(0.155, 0.175, 1.28, 12)),
        merryWhiteMat
      );
      post.position.set(bx, 0.64, bz);
      shipGroup.add(post);

      const postOut = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 1.31, 12)),
        inkOutlineMat
      );
      postOut.position.copy(post.position);
      shipGroup.add(postOut);

      const finial = new THREE.Mesh(
        tracker.trackGeo(new THREE.SphereGeometry(0.16, 12, 10)),
        goldAccentMat
      );
      finial.position.set(bx, 1.35, bz);
      shipGroup.add(finial);

      if (i === 7 || i === 21 || i === 2 || i === balusterCount - 2) {
        lanternPosts.push({ pos: new THREE.Vector3(bx, 1.36, bz), angle: a });
      }
    } else {
      const bal = new THREE.Mesh(balGeo, merryWhiteMat);
      bal.position.set(bx, 0.12, bz);
      shipGroup.add(bal);

      const balOut = new THREE.Mesh(balOutGeo, inkOutlineMat);
      balOut.position.set(bx, 0.12, bz);
      shipGroup.add(balOut);
    }
  }

  // Smooth curved handrail atop balusters
  const railCurvePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 36; i++) {
    const a = railStart + (i / 36) * railArcSpan;
    railCurvePts.push(
      new THREE.Vector3(Math.sin(a) * railRadius, 1.18, -Math.cos(a) * railRadius)
    );
  }
  const railCurve = new THREE.CatmullRomCurve3(railCurvePts);
  shipGroup.add(
    new THREE.Mesh(
      tracker.trackGeo(new THREE.TubeGeometry(railCurve, 48, 0.135, 10, false)),
      merryTrimMat
    )
  );
  shipGroup.add(
    new THREE.Mesh(
      tracker.trackGeo(new THREE.TubeGeometry(railCurve, 48, 0.168, 10, false)),
      inkOutlineMat
    )
  );

  // 3. Swinging Warm Brass Pirate Deck Lanterns (Pendulum Lag with Ship Roll!)
  const lanternGlassMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    })
  );
  const swingingLanterns: Array<{ pivot: THREE.Group; phase: number }> = [];
  lanternPosts.forEach((lp, idx) => {
    // Curved iron davit hook rising above rail post
    const hook = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.032, 0.04, 0.72, 8)),
      ironMat
    );
    hook.position.set(lp.pos.x, lp.pos.y + 0.34, lp.pos.z);
    shipGroup.add(hook);

    const pivot = new THREE.Group();
    pivot.position.set(lp.pos.x * 0.94, lp.pos.y + 0.65, lp.pos.z * 0.94);
    shipGroup.add(pivot);

    const cap = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(0.16, 0.15, 8)),
      ironMat
    );
    cap.position.y = -0.14;
    pivot.add(cap);

    const bulb = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.24, 8)),
      lanternGlassMat
    );
    bulb.position.y = -0.32;
    pivot.add(bulb);

    const base = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.13, 0.11, 0.07, 8)),
      ironMat
    );
    base.position.y = -0.46;
    pivot.add(base);

    swingingLanterns.push({ pivot, phase: idx * 1.4 });
  });

  // 4. Distant Towering Going Merry Main Mast + Billowing Straw Hat Jolly Roger Sail!
  // Positioned FAR BACK at z = mastZ (-10.8) so it frames the horizon epicly & NEVER blocks cards!
  const mastGroup = new THREE.Group();
  mastGroup.position.set(0, 0, mastZ);
  shipGroup.add(mastGroup);

  const mastMesh = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.28, 0.54, 17.5, 16)),
    merryWhiteMat
  );
  mastMesh.position.y = 8.4;
  mastGroup.add(mastMesh);

  const mastOut = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.33, 0.6, 17.55, 16)),
    inkOutlineMat
  );
  mastOut.position.y = 8.4;
  mastGroup.add(mastOut);

  [1.8, 4.2, 6.8, 9.4].forEach((my) => {
    const band = new THREE.Mesh(
      tracker.trackGeo(
        new THREE.CylinderGeometry(0.5 - my * 0.015, 0.51 - my * 0.015, 0.22, 16)
      ),
      ironMat
    );
    band.position.y = my;
    mastGroup.add(band);
  });

  const yardarm = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 11.4, 12)),
    merryTrimMat
  );
  yardarm.rotation.z = Math.PI / 2;
  yardarm.position.set(0, 9.6, 0.45);
  mastGroup.add(yardarm);

  // Billowing Mainsail painted with the Straw Hat Jolly Roger!
  const sailGeo = tracker.trackGeo(new THREE.PlaneGeometry(8.6, 5.6, 14, 10));
  const sailBasePos = Float32Array.from(
    (sailGeo.attributes.position as THREE.BufferAttribute).array as Float32Array
  );
  const sailTex = createJollyRogerSailTexture(tracker);
  const sailMat = tracker.trackMat(
    new THREE.MeshToonMaterial({
      map: sailTex,
      gradientMap: toonGradient,
      side: THREE.DoubleSide,
    })
  );
  const sailMesh = new THREE.Mesh(sailGeo, sailMat);
  sailMesh.position.set(0, 6.75, 0.52);
  sailMesh.visible = opts?.includeSail !== false;
  mastGroup.add(sailMesh);

  // Iconic Crow's Nest Lookout Tub atop the Mast
  const crowsNest = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(1.05, 0.8, 1.15, 16)),
    merryWhiteMat
  );
  crowsNest.position.y = 11.4;
  mastGroup.add(crowsNest);
  const crowsNestRim = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(1.05, 0.1, 8, 20)),
    merryTrimMat
  );
  crowsNestRim.rotation.x = Math.PI / 2;
  crowsNestRim.position.y = 11.98;
  mastGroup.add(crowsNestRim);

  // Shroud Ropes running from the far-back mast to the far-back hull sides (NEVER crossing cards!)
  const ropeMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0x3b2618 }));
  const ropeAnchors: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(-0.34, 10.6, mastZ), new THREE.Vector3(-4.2, 1.15, mastZ + 2.8)],
    [new THREE.Vector3(0.34, 10.6, mastZ), new THREE.Vector3(4.2, 1.15, mastZ + 2.8)],
    [new THREE.Vector3(-0.32, 9.2, mastZ), new THREE.Vector3(-5.1, 1.15, mastZ + 4.0)],
    [new THREE.Vector3(0.32, 9.2, mastZ), new THREE.Vector3(5.1, 1.15, mastZ + 4.0)],
  ];
  ropeAnchors.forEach(([a, b]) => {
    const curve = new THREE.LineCurve3(a, b);
    shipGroup.add(
      new THREE.Mesh(
        tracker.trackGeo(new THREE.TubeGeometry(curve, 2, 0.03, 6, false)),
        ropeMat
      )
    );
  });

  // 5. Animated Port & Starboard Rowing Oars + Hull-Side Ocean Foam Spray!
  const oarRigs: Array<{ pivot: THREE.Group; side: number; idx: number }> = [];
  if (opts?.includeOars !== false) {
    const shaftGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 4.6, 8));
    shaftGeo.rotateZ(Math.PI / 2);
    shaftGeo.translate(2.2, 0, 0);
    const bladeGeo = tracker.trackGeo(new THREE.BoxGeometry(1.25, 0.08, 0.36));
    bladeGeo.translate(4.35, 0, 0);

    [-1, 1].forEach((side) => {
      [-2.1, 0.2, 2.5].forEach((oz, idx) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * (deckRadius - 0.15), -0.32, oz);
        const oarGroup = new THREE.Group();
        if (side < 0) oarGroup.rotation.y = Math.PI;
        const shaft = new THREE.Mesh(shaftGeo, merryTrimMat);
        const blade = new THREE.Mesh(bladeGeo, merryWhiteMat);
        oarGroup.add(shaft, blade);
        pivot.add(oarGroup);
        shipGroup.add(pivot);
        oarRigs.push({ pivot, side, idx });
      });
    });
  }

  // 6. Live Wet Deck Raindrop Splash Ripple Rings (16 pooled rings pattering on oak planks!)
  const rippleGeo = tracker.trackGeo(new THREE.RingGeometry(0.1, 0.15, 16));
  rippleGeo.rotateX(-Math.PI / 2);
  const deckRipples: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    life: number;
    maxLife: number;
  }> = [];
  for (let i = 0; i < 16; i++) {
    const rMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const rm = new THREE.Mesh(rippleGeo, rMat);
    const a = Math.random() * Math.PI * 2;
    const rad = 1.4 + Math.random() * 4.4;
    rm.position.set(Math.cos(a) * rad, 0.025, Math.sin(a) * rad);
    shipGroup.add(rm);
    deckRipples.push({
      mesh: rm,
      mat: rMat,
      life: Math.random(),
      maxLife: 0.55 + Math.random() * 0.45,
    });
  }

  // 7. Smooth Anime Sea-Spray Foam Mist Plumes hugging the waterline outside the hull!
  const sprayGeo = tracker.trackGeo(new THREE.SphereGeometry(0.18, 10, 8));
  const sprayMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    })
  );
  const flankSprays: Array<{
    group: THREE.Group;
    baseAngle: number;
    phase: number;
    speed: number;
  }> = [];
  for (let i = 0; i < 12; i++) {
    const cluster = new THREE.Group();
    const p1 = new THREE.Mesh(sprayGeo, sprayMat);
    const p2 = new THREE.Mesh(sprayGeo, sprayMat);
    p2.position.set(0.15, 0.14, 0.06);
    p2.scale.setScalar(0.68);
    const p3 = new THREE.Mesh(sprayGeo, sprayMat);
    p3.position.set(-0.14, 0.09, -0.06);
    p3.scale.setScalar(0.55);
    cluster.add(p1, p2, p3);
    shipGroup.add(cluster);
    flankSprays.push({
      group: cluster,
      baseAngle: (i % 2 === 0 ? -1 : 1) * (0.85 + (i % 5) * 0.18),
      phase: Math.random() * Math.PI * 2,
      speed: 1.85 + Math.random() * 1.05,
    });
  }

  const cOutlineLight = new THREE.Color(0x1b1136);
  const cOutlineDark = new THREE.Color(0x07040d);

  const update = (
    elapsed: number,
    dt: number,
    dawn: number,
    dark: number,
    oceanAmp: number,
    reduced: boolean
  ): OceanSample => {
    inkOutlineMat.color.lerpColors(cOutlineLight, cOutlineDark, dark);

    // Sample a slow, heavy, dignified wooden ship swell (zero seasickness / jitter!)
    const wave = sampleOceanWave(0, 0, elapsed * 0.42, oceanAmp);

    if (!reduced) {
      // Gentle, grounded caravel buoyancy: subtle slow roll/pitch/heave so deck feels alive without dizziness
      const stormFactor = THREE.MathUtils.lerp(1.0, 0.48, dawn);
      const targetRoll = THREE.MathUtils.clamp(wave.roll * 0.28 * stormFactor, -0.042, 0.042);
      const targetPitch = THREE.MathUtils.clamp(wave.pitch * 0.22 * stormFactor, -0.03, 0.03);
      const targetY = THREE.MathUtils.clamp(wave.y * 0.14 * stormFactor, -0.15, 0.15);

      shipGroup.position.y = THREE.MathUtils.lerp(
        shipGroup.position.y,
        targetY,
        1 - Math.exp(-3.2 * dt)
      );
      shipGroup.position.z = 0;
      shipGroup.rotation.z = THREE.MathUtils.lerp(
        shipGroup.rotation.z,
        targetRoll,
        1 - Math.exp(-3.2 * dt)
      );
      shipGroup.rotation.x = THREE.MathUtils.lerp(
        shipGroup.rotation.x,
        targetPitch,
        1 - Math.exp(-3.2 * dt)
      );
    } else {
      shipGroup.position.set(0, 0, 0);
      shipGroup.rotation.set(0, 0, 0);
    }

    // Gentle pendulum-lag swinging deck lanterns!
    lanternGlassMat.emissiveIntensity = THREE.MathUtils.lerp(
      2.1 + dark * 0.7,
      1.15,
      dawn
    );
    swingingLanterns.forEach((l) => {
      if (reduced) {
        l.pivot.rotation.set(0, 0, 0);
      } else {
        l.pivot.rotation.z =
          -shipGroup.rotation.z * 2.2 + Math.sin(elapsed * 1.35 + l.phase) * 0.08;
        l.pivot.rotation.x =
          -shipGroup.rotation.x * 1.8 + Math.cos(elapsed * 1.1 + l.phase) * 0.05;
      }
    });

    // Calm, heavy rhythmic rowing oar strokes through the swells
    if (oarRigs.length > 0 && !reduced) {
      oarRigs.forEach((oar) => {
        const strokePhase = elapsed * 0.95 + oar.idx * 0.38;
        const sweepY = Math.sin(strokePhase) * 0.34 * oar.side;
        const dipZ = (-0.28 + Math.cos(strokePhase) * 0.18) * oar.side;
        oar.pivot.rotation.y = sweepY;
        oar.pivot.rotation.z = dipZ;
      });
    }

    // Billowing Straw Hat Mainsail breathing in the Grand Line wind!
    if (sailMesh.visible && !reduced) {
      const attr = sailGeo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const windForce = THREE.MathUtils.lerp(1.1, 0.75, dawn);
      for (let v = 0; v < attr.count; v++) {
        const bx = sailBasePos[v * 3];
        const by = sailBasePos[v * 3 + 1];
        const nx = bx / 4.3;
        const ny = by / 2.8;
        const belly = Math.max(0, (1 - nx * nx * 0.65) * (1 - ny * ny * 0.72));
        const flutter =
          Math.sin(elapsed * 3.8 + bx * 0.9 + by * 0.6) * 0.16 * windForce;
        arr[v * 3 + 2] = belly * (1.15 + flutter);
      }
      attr.needsUpdate = true;
      sailGeo.computeVertexNormals();
    }

    // Wet Deck Raindrop Ripples (active during Storm, vanish in Dawn)
    const rainVis = (1 - dawn) * (reduced ? 0.25 : 0.72);
    deckRipples.forEach((r) => {
      if (rainVis < 0.04) {
        r.mesh.visible = false;
        return;
      }
      r.mesh.visible = true;
      if (!reduced) {
        r.life += dt;
        if (r.life >= r.maxLife) {
          r.life = 0;
          const a = Math.random() * Math.PI * 2;
          const rad = 1.4 + Math.random() * 4.5;
          r.mesh.position.set(Math.cos(a) * rad, 0.025, Math.sin(a) * rad);
        }
      }
      const p = r.life / r.maxLife;
      const s = 0.5 + p * 3.2;
      r.mesh.scale.set(s, 1, s);
      r.mat.opacity = (1 - p) * rainVis * 0.65;
    });

    // Flank Crashing Wave-Spray Foam Clusters along waterline!
    const sprayAmp = THREE.MathUtils.lerp(1.0, 0.38, dawn);
    sprayMat.opacity = THREE.MathUtils.lerp(0.62, 0.34, dawn);
    flankSprays.forEach((sp) => {
      if (reduced) {
        sp.group.visible = false;
        return;
      }
      const cycle = ((elapsed * sp.speed + sp.phase) % (Math.PI * 2)) / (Math.PI * 2);
      const arc = Math.sin(cycle * Math.PI);
      const r = railRadius + 1.05 - cycle * 0.45;
      sp.group.visible = arc > 0.1;
      sp.group.position.set(
        Math.sin(sp.baseAngle) * r,
        -0.85 + arc * 1.45 * sprayAmp,
        -Math.cos(sp.baseAngle) * r
      );
      const sc = Math.max(0.05, arc * (0.65 + sprayAmp * 0.45));
      sp.group.scale.set(sc * 1.15, sc * 0.88, sc * 1.15);
    });

    return wave;
  };

  return { shipGroup, inkOutlineMat, sailMesh, update };
}

/* ============================================================================
   6. CEL-SHADED 3D GOING MERRY OAK OATH BARREL (SUPPORTS 5-15 GLOWING GEMS)
   ============================================================================ */

export interface BarrelGemSlot {
  friendId: string;
  accentHex: string;
  gemMesh: THREE.Mesh;
  gemMat: THREE.MeshStandardMaterial;
  haloMat: THREE.MeshBasicMaterial;
  baseY: number;
  worldAnchor: THREE.Vector3;
}

export interface CelOathBarrelRig {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  height: number;
  gems: BarrelGemSlot[];
  triggerSquash: (loud?: boolean) => void;
  update: (
    elapsed: number,
    dt: number,
    activeId: string,
    pledgedSet: Set<string>,
    dawn: number,
    reduced: boolean
  ) => void;
}

export function createCelOathBarrel(
  tracker: ResourceTracker,
  toonGradient: THREE.DataTexture,
  inkOutlineMat: THREE.Material,
  crew: NakamaFriend[],
  opts?: { height?: number; radius?: number }
): CelOathBarrelRig {
  const group = new THREE.Group();
  const barrelH = opts?.height ?? 1.66;
  const baseR = opts?.radius ?? 0.78;

  const profile: THREE.Vector2[] = [];
  const segs = 16;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t * barrelH;
    const r = baseR + Math.sin(t * Math.PI) * (baseR * 0.26);
    profile.push(new THREE.Vector2(r, y));
  }

  const sideTex = createCelBarrelSideTexture(tracker);
  const sideMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ map: sideTex, gradientMap: toonGradient })
  );
  const bodyMesh = new THREE.Mesh(
    tracker.trackGeo(new THREE.LatheGeometry(profile, 34)),
    sideMat
  );
  bodyMesh.userData = { kind: "barrel" };
  group.add(bodyMesh);

  // Crisp Black Inverted-Hull Anime Outline
  const outlineProfile = profile.map(
    (p, i) =>
      new THREE.Vector2(
        p.x + 0.044,
        i === 0 ? p.y - 0.01 : i === segs ? p.y + 0.032 : p.y
      )
  );
  group.add(
    new THREE.Mesh(
      tracker.trackGeo(new THREE.LatheGeometry(outlineProfile, 34)),
      inkOutlineMat
    )
  );

  // Raised 3D Forged Iron Hoops
  const ironMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0x262538, gradientMap: toonGradient })
  );
  [0.18, 0.56, 1.09, 1.47].forEach((hyFrac) => {
    const hy = (hyFrac / 1.66) * barrelH;
    const t = hy / barrelH;
    const r = baseR + Math.sin(t * Math.PI) * (baseR * 0.26) + 0.018;
    const hoop = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(r, 0.034, 8, 34)),
      ironMat
    );
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    group.add(hoop);
  });

  // Recessed Compass-Carved Oak Lid
  const lidTex = createCelBarrelLidTexture(tracker);
  const lidMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ map: lidTex, gradientMap: toonGradient })
  );
  const lidMesh = new THREE.Mesh(
    tracker.trackGeo(
      new THREE.CylinderGeometry(baseR * 0.94, baseR * 0.94, 0.08, 34)
    ),
    lidMat
  );
  lidMesh.position.y = barrelH - 0.05;
  lidMesh.userData = { kind: "barrel" };
  group.add(lidMesh);

  const rimMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0x7c431f, gradientMap: toonGradient })
  );
  const lidRim = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(baseR * 0.96, 0.052, 10, 34)),
    rimMat
  );
  lidRim.rotation.x = Math.PI / 2;
  lidRim.position.y = barrelH - 0.01;
  group.add(lidRim);

  // Generous invisible raycast hit cylinder
  const hitMesh = new THREE.Mesh(
    tracker.trackGeo(
      new THREE.CylinderGeometry(baseR * 1.32, baseR * 1.32, barrelH + 0.25, 16)
    ),
    tracker.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitMesh.position.y = barrelH * 0.55;
  hitMesh.userData = { kind: "barrel" };
  group.add(hitMesh);

  // Up to 15 Glowing Oath Gems arrayed cleanly around the barrel lid rim!
  const gems: BarrelGemSlot[] = [];
  const n = crew.length;
  const gemGeo = tracker.trackGeo(
    new THREE.OctahedronGeometry(n > 10 ? 0.082 : 0.105, 0)
  );
  const socketGeo = tracker.trackGeo(
    new THREE.CylinderGeometry(
      n > 10 ? 0.075 : 0.1,
      n > 10 ? 0.092 : 0.12,
      0.07,
      10
    )
  );
  const haloGeo = tracker.trackGeo(
    new THREE.RingGeometry(n > 10 ? 0.085 : 0.11, n > 10 ? 0.14 : 0.18, 14)
  );
  const socketMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0x3b3454, gradientMap: toonGradient })
  );

  crew.forEach((friend, idx) => {
    const dualRing = n > 10;
    const isInner = dualRing && idx % 2 === 1;
    const ringCount = dualRing
      ? isInner
        ? Math.floor(n / 2)
        : Math.ceil(n / 2)
      : n;
    const ringPos = dualRing ? Math.floor(idx / 2) : idx;
    const angle =
      (ringPos / Math.max(1, ringCount)) * Math.PI * 2 +
      (isInner ? Math.PI / Math.max(1, ringCount) : 0);
    const gemR = dualRing
      ? isInner
        ? baseR * 0.45
        : baseR * 0.78
      : baseR * 0.74;
    const gx = Math.sin(angle) * gemR;
    const gz = -Math.cos(angle) * gemR;
    const gemBaseY = barrelH + 0.08;

    const sock = new THREE.Mesh(socketGeo, socketMat);
    sock.position.set(gx, barrelH - 0.01, gz);
    group.add(sock);

    const gemMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(friend.accentHex),
        emissive: new THREE.Color(friend.accentHex),
        emissiveIntensity: 0.18,
        roughness: 0.2,
        metalness: 0.3,
      })
    );
    const gemMesh = new THREE.Mesh(gemGeo, gemMat);
    gemMesh.position.set(gx, gemBaseY, gz);
    group.add(gemMesh);

    const haloMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(friend.accentHex),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(gx, barrelH + 0.04, gz);
    group.add(halo);

    gems.push({
      friendId: friend.id,
      accentHex: friend.accentHex,
      gemMesh,
      gemMat,
      haloMat,
      baseY: gemBaseY,
      worldAnchor: new THREE.Vector3(gx, barrelH + 0.08, gz),
    });
  });

  // Spring squash physics state
  let sY = 1;
  let velY = 0;
  let tiltX = 0;
  let tiltZ = 0;

  const cGold = new THREE.Color(0xfbbf24);
  const tmpCol = new THREE.Color();

  const triggerSquash = (loud = false) => {
    sY = loud ? 0.72 : 0.8;
    velY = loud ? 2.9 : 2.1;
    tiltX = (Math.random() - 0.5) * (loud ? 0.16 : 0.1);
    tiltZ = (Math.random() - 0.5) * (loud ? 0.16 : 0.1);
  };

  const update = (
    elapsed: number,
    dt: number,
    activeId: string,
    pledgedSet: Set<string>,
    dawn: number,
    reduced: boolean
  ) => {
    if (!reduced) {
      const force = (1 - sY) * 235 - velY * 12.2;
      velY += force * dt;
      sY = THREE.MathUtils.clamp(sY + velY * dt, 0.7, 1.24);
      const sXZ = THREE.MathUtils.clamp(1 + (1 - sY) * 1.08, 0.82, 1.32);
      group.scale.set(sXZ, sY, sXZ);
      tiltX *= Math.exp(-10 * dt);
      tiltZ *= Math.exp(-10 * dt);
      group.rotation.x = tiltX;
      group.rotation.z = tiltZ;
    } else {
      group.scale.set(1, 1, 1);
      group.rotation.set(0, 0, 0);
    }

    gems.forEach((g, idx) => {
      const isActive = g.friendId === activeId;
      const isPledged = pledgedSet.has(g.friendId);
      tmpCol.set(g.accentHex).lerp(cGold, dawn * 0.72);
      g.gemMat.color.copy(tmpCol);
      g.gemMat.emissive.copy(tmpCol);
      const targetEm = isActive ? 2.4 : isPledged ? 1.45 + dawn * 0.6 : 0.14;
      g.gemMat.emissiveIntensity +=
        (targetEm - g.gemMat.emissiveIntensity) * (1 - Math.exp(-9 * dt));
      const lift = isPledged
        ? (isActive ? 0.14 : 0.06) +
          (reduced ? 0 : Math.sin(elapsed * 2.8 + idx) * 0.025)
        : 0;
      g.gemMesh.position.y = g.baseY + lift;
      if (isPledged && !reduced) {
        g.gemMesh.rotation.y += (isActive ? 2.6 : 1.1) * dt;
      }
      g.haloMat.color.copy(tmpCol);
      g.haloMat.opacity = isActive ? 0.88 : isPledged ? 0.45 : 0;
    });
  };

  return { group, hitMesh, height: barrelH, gems, triggerSquash, update };
}

/* ============================================================================
   7. TRUE 3D ONE PIECE EPISODE 61 PIRATE STOMP / KICK + CONQUEROR'S HAKI VFX!
      Alternates Luffy's Rolled Denim + Red-Strap Straw Zori Sandal (left)
      and Zoro's Green Trouser + Buckled Black Pirate Boot (right)!
   ============================================================================ */

export interface OnePieceStompRig {
  group: THREE.Group;
  triggerStomp: (opts: {
    side: "left" | "right";
    colorHex: string;
    loud?: boolean;
    crimson?: boolean;
    onImpact?: () => void;
  }) => void;
  update: (dt: number, reduced: boolean) => void;
}

export function createOnePieceStompRig(
  tracker: ResourceTracker,
  toonGradient: THREE.DataTexture,
  inkOutlineMat: THREE.Material,
  barrelHeight = 1.66
): OnePieceStompRig {
  const group = new THREE.Group();

  // Helper to add a cel-shaded mesh + matching inverted-hull manga ink outline
  const addCelPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    outlineScale = 1.07
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(m);
    const out = new THREE.Mesh(geo, inkOutlineMat);
    out.position.copy(m.position);
    out.rotation.copy(m.rotation);
    out.scale.setScalar(outlineScale);
    parent.add(out);
    return m;
  };

  // --- A. LUFFY STRAW ZORI SANDAL + ROLLED DENIM CUFF LEG (Left Wing!) ---
  const luffyLeg = new THREE.Group();
  luffyLeg.visible = false;
  group.add(luffyLeg);

  const skinMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0xf7c59f, gradientMap: toonGradient })
  );
  const denimMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0x2563eb, gradientMap: toonGradient })
  );
  const furCuffMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGradient })
  );
  const strawSoleMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0xd9a04e, gradientMap: toonGradient })
  );
  const redStrapMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: toonGradient })
  );

  // Sole sits right at y = 0 in local leg coordinates!
  addCelPart(
    luffyLeg,
    tracker.trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.92)),
    strawSoleMat,
    [0, 0.05, 0.16]
  );
  // Foot arch
  addCelPart(
    luffyLeg,
    tracker.trackGeo(new THREE.BoxGeometry(0.36, 0.2, 0.72)),
    skinMat,
    [0, 0.18, 0.1]
  );
  // Iconic Red V-Strap across Luffy's Straw Zori Sandal
  addCelPart(
    luffyLeg,
    tracker.trackGeo(new THREE.TorusGeometry(0.22, 0.042, 8, 16, Math.PI)),
    redStrapMat,
    [0, 0.14, 0.26],
    [0.32, 0, 0],
    1.09
  );
  // Muscular Shin
  addCelPart(
    luffyLeg,
    tracker.trackGeo(new THREE.CylinderGeometry(0.21, 0.16, 1.35, 14)),
    skinMat,
    [0, 0.88, -0.14],
    [-0.14, 0, 0]
  );
  // Fluffy White Rolled Short Cuff
  addCelPart(
    luffyLeg,
    tracker.trackGeo(new THREE.TorusGeometry(0.26, 0.095, 10, 18)),
    furCuffMat,
    [0, 1.48, -0.23],
    [Math.PI / 2 - 0.14, 0, 0],
    1.06
  );
  // Blue Denim Shorts Upper Leg
  addCelPart(
    luffyLeg,
    tracker.trackGeo(new THREE.CylinderGeometry(0.29, 0.26, 0.68, 14)),
    denimMat,
    [0, 1.84, -0.29],
    [-0.14, 0, 0]
  );

  // --- B. ZORO BUCKLED BLACK PIRATE COMBAT BOOT LEG (Right Wing!) ---
  const zoroLeg = new THREE.Group();
  zoroLeg.visible = false;
  group.add(zoroLeg);

  const bootLeatherMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0x1e1d2b, gradientMap: toonGradient })
  );
  const bootSoleMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0x0f0e17, gradientMap: toonGradient })
  );
  const brassMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0xfbbf24, gradientMap: toonGradient })
  );
  const zoroPantMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0x164e38, gradientMap: toonGradient })
  );

  // Heavy Treaded Pirate Boot Sole at y = 0
  addCelPart(
    zoroLeg,
    tracker.trackGeo(new THREE.BoxGeometry(0.46, 0.13, 0.96)),
    bootSoleMat,
    [0, 0.065, 0.16]
  );
  // Boot Toe & Vamp
  addCelPart(
    zoroLeg,
    tracker.trackGeo(new THREE.BoxGeometry(0.42, 0.28, 0.82)),
    bootLeatherMat,
    [0, 0.22, 0.12]
  );
  // Brass Ankle Buckle Strap
  addCelPart(
    zoroLeg,
    tracker.trackGeo(new THREE.BoxGeometry(0.47, 0.1, 0.16)),
    brassMat,
    [0, 0.34, 0.18],
    [0, 0, 0],
    1.06
  );
  // Tall Pirate Boot Shaft
  addCelPart(
    zoroLeg,
    tracker.trackGeo(new THREE.CylinderGeometry(0.25, 0.21, 1.15, 14)),
    bootLeatherMat,
    [0, 0.82, -0.14],
    [-0.14, 0, 0]
  );
  // Folded Pirate Boot Cuff
  addCelPart(
    zoroLeg,
    tracker.trackGeo(new THREE.CylinderGeometry(0.3, 0.27, 0.3, 14)),
    bootLeatherMat,
    [0, 1.38, -0.22],
    [-0.14, 0, 0]
  );
  // Dark Green Trouser Upper Leg
  addCelPart(
    zoroLeg,
    tracker.trackGeo(new THREE.CylinderGeometry(0.29, 0.26, 0.72, 14)),
    zoroPantMat,
    [0, 1.84, -0.29],
    [-0.14, 0, 0]
  );

  // --- C. 3D ANIME SPEED-SMEAR ARC BEHIND SLAMMING LEG ---
  const smearMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const smearMesh = new THREE.Mesh(
    tracker.trackGeo(new THREE.PlaneGeometry(1.15, 2.5)),
    smearMat
  );
  smearMesh.visible = false;
  group.add(smearMesh);

  // --- D. TWO-TONE SPIKY TOEI ANIME 3D IMPACT STARBURST DIRECTLY UNDER SOLE! ---
  const buildStarShape = (outerR: number, innerR: number, spikes: number) => {
    const sh = new THREE.Shape();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
    sh.closePath();
    return sh;
  };
  const starGroup = new THREE.Group();
  starGroup.position.set(0, barrelHeight + 0.07, 0);
  starGroup.rotation.x = -Math.PI / 2;
  starGroup.visible = false;
  group.add(starGroup);

  const starOuterMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const starInnerMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const starOuter = new THREE.Mesh(
    tracker.trackGeo(new THREE.ShapeGeometry(buildStarShape(1.55, 0.56, 12))),
    starOuterMat
  );
  const starInner = new THREE.Mesh(
    tracker.trackGeo(new THREE.ShapeGeometry(buildStarShape(1.02, 0.36, 12))),
    starInnerMat
  );
  starInner.position.z = 0.03;
  starGroup.add(starOuter, starInner);

  // --- E. 10 VOLUMETRIC 3D CONQUEROR'S HAKI (HAOSHOKU) JAGGED RIBBON BOLTS! ---
  // Uses true 3D ribbon meshes (NOT 1px Metal-clamped WebGL Lines!) so black-core + gold/crimson
  // Wano-style Conqueror's Haki lightning arcs POP crisply at full thickness!
  const hakiSegGeo = tracker.trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const hakiBoltPool: Array<{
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
    const bGroup = new THREE.Group();
    bGroup.visible = false;
    const outerMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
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
    for (let s = 0; s < 5; s++) {
      const om = new THREE.Mesh(hakiSegGeo, outerMat);
      const im = new THREE.Mesh(hakiSegGeo, innerMat);
      bGroup.add(om, im);
      outerSegs.push(om);
      innerSegs.push(im);
    }
    group.add(bGroup);
    hakiBoltPool.push({
      group: bGroup,
      outerSegs,
      innerSegs,
      outerMat,
      innerMat,
      life: 0,
      maxLife: 0.36,
      active: false,
    });
  }

  // --- F. 36 CEL-SHADED 3D RAINWATER SPLASH DROPLETS (SHRINK TO EXIT!) ---
  const dropletGeo = tracker.trackGeo(new THREE.SphereGeometry(0.09, 8, 8));
  const dropletMat = tracker.trackMat(
    new THREE.MeshToonMaterial({ color: 0xbae6fd, gradientMap: toonGradient })
  );
  const droplets: Array<{
    mesh: THREE.Mesh;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
    active: boolean;
  }> = [];
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(dropletGeo, dropletMat);
    m.visible = false;
    group.add(m);
    droplets.push({
      mesh: m,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 0.72,
      active: false,
    });
  }

  // --- G. 6 EXPANDING 3D TORUS SHOCKWAVE RINGS ---
  const shockGeo = tracker.trackGeo(new THREE.TorusGeometry(1.0, 0.068, 10, 44));
  shockGeo.rotateX(Math.PI / 2);
  const shockwaves: Array<{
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
        color: 0xfbbf24,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(shockGeo, mat);
    mesh.visible = false;
    group.add(mesh);
    shockwaves.push({
      mesh,
      mat,
      life: 0,
      maxLife: 0.7,
      maxScale: 5.2,
      active: false,
    });
  }

  // Active 4-Beat Stomp Timeline State
  let stompActive = false;
  let stompT = 0;
  let stompSide: "left" | "right" = "left";
  let stompColor = "#FBBF24";
  let stompLoud = false;
  let stompCrimson = false;
  let impactFired = false;
  let impactCb: (() => void) | undefined;

  const fireImpactBursts = (reduced: boolean) => {
    impactCb?.();

    // Expanding 3D Shockwave Rings on wet deck + barrel lid
    const specs = stompLoud
      ? [
          { y: 0.06, maxScale: 6.6, maxLife: 0.92, color: stompCrimson ? "#F43F5E" : "#FBBF24" },
          { y: 0.14, maxScale: 5.0, maxLife: 0.72, color: "#FFFFFF" },
          { y: barrelHeight + 0.04, maxScale: 4.1, maxLife: 0.64, color: stompColor },
        ]
      : [
          { y: 0.06, maxScale: 4.8, maxLife: 0.68, color: stompColor },
          { y: barrelHeight + 0.04, maxScale: 2.9, maxLife: 0.52, color: "#FFFFFF" },
        ];
    let rIdx = 0;
    for (let i = 0; i < shockwaves.length && rIdx < specs.length; i++) {
      const sw = shockwaves[i];
      if (sw.active && i < shockwaves.length - specs.length) continue;
      const sp = specs[rIdx++];
      sw.active = true;
      sw.life = 0;
      sw.maxLife = sp.maxLife;
      sw.maxScale = sp.maxScale;
      sw.mat.color.set(sp.color);
      sw.mat.opacity = 0.95;
      sw.mesh.position.set(0, sp.y, 0);
      sw.mesh.scale.set(0.65, 1, 0.65);
      sw.mesh.visible = true;
    }

    if (reduced) return;

    // 3D Spiky Impact Starburst under sole!
    starOuterMat.color.set(stompCrimson ? "#F43F5E" : stompLoud ? "#FBBF24" : stompColor);
    starGroup.visible = true;
    starGroup.scale.setScalar(0.35);

    // 3D Jagged Volumetric Conqueror's Haki Lightning Ribbons erupting outward!
    const boltCount = stompLoud ? 10 : 6;
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const tmpMid = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const upAxis = new THREE.Vector3(1, 0, 0);
    const tmpQuat = new THREE.Quaternion();

    for (let b = 0; b < boltCount; b++) {
      const bolt = hakiBoltPool[b];
      bolt.active = true;
      bolt.life = 0;
      bolt.maxLife = (stompLoud ? 0.44 : 0.32) + Math.random() * 0.08;
      bolt.outerMat.color.set(
        stompCrimson
          ? b % 2 === 0
            ? "#F43F5E"
            : "#FDE047"
          : b % 2 === 0
            ? "#FBBF24"
            : stompColor
      );
      bolt.outerMat.opacity = 1;
      bolt.innerMat.opacity = 1;

      const baseAng = (b / boltCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const reach = (stompLoud ? 4.4 : 2.9) + Math.random() * 1.3;
      const elev = (Math.random() - 0.08) * 1.9;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 5; s++) {
        const frac = s / 5;
        const j = s === 0 ? 0 : (Math.random() - 0.5) * 0.65;
        const jY = s === 0 ? 0 : (Math.random() - 0.5) * 0.45;
        pts.push(
          new THREE.Vector3(
            Math.cos(baseAng) * reach * frac + Math.sin(baseAng) * j,
            barrelHeight + 0.1 + elev * frac + jY,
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
        tmpQuat.setFromUnitVectors(upAxis, tmpDir);

        const taper = 1 - s * 0.14;
        const thick = (stompLoud ? 0.11 : 0.075) * taper;
        const om = bolt.outerSegs[s];
        om.position.copy(tmpMid);
        om.quaternion.copy(tmpQuat);
        om.scale.set(segLen * 1.06, thick, thick);

        const im = bolt.innerSegs[s];
        im.position.copy(tmpMid);
        im.position.z += 0.015;
        im.quaternion.copy(tmpQuat);
        im.scale.set(segLen * 1.04, thick * 0.52, thick * 1.25);
      }
      bolt.group.visible = true;
    }

    // 3D Cel Rainwater Droplet Splash Crown!
    const spawnTotal = stompLoud ? 36 : 22;
    for (let i = 0; i < spawnTotal; i++) {
      const d = droplets[i];
      const a = (i / spawnTotal) * Math.PI * 2 + Math.random() * 0.3;
      const spd = (stompLoud ? 3.5 : 2.3) + Math.random() * 2.4;
      d.active = true;
      d.life = 0;
      d.maxLife = (stompLoud ? 0.88 : 0.66) + Math.random() * 0.22;
      d.pos.set(
        Math.cos(a) * (0.28 + Math.random() * 0.36),
        barrelHeight + 0.06,
        Math.sin(a) * (0.28 + Math.random() * 0.36)
      );
      d.vel.set(
        Math.cos(a) * spd,
        (stompLoud ? 5.2 : 3.6) + Math.random() * 2.4,
        Math.sin(a) * spd
      );
      d.mesh.position.copy(d.pos);
      d.mesh.scale.setScalar(1);
      d.mesh.visible = true;
    }
  };

  const triggerStomp: OnePieceStompRig["triggerStomp"] = ({
    side,
    colorHex,
    loud = false,
    crimson = false,
    onImpact,
  }) => {
    stompActive = true;
    stompT = 0;
    stompSide = side;
    stompColor = colorHex;
    stompLoud = loud;
    stompCrimson = crimson;
    impactFired = false;
    impactCb = onImpact;

    luffyLeg.visible = side === "left";
    zoroLeg.visible = side === "right";
  };

  const update = (dt: number, reduced: boolean) => {
    // 1. Update 4-Beat 3D Pirate Foot Stomp Animation!
    if (stompActive) {
      if (reduced) {
        if (!impactFired) {
          impactFired = true;
          fireImpactBursts(true);
        }
        stompActive = false;
        luffyLeg.visible = false;
        zoroLeg.visible = false;
        smearMesh.visible = false;
        starGroup.visible = false;
      } else {
        stompT += dt;
        const activeLeg = stompSide === "left" ? luffyLeg : zoroLeg;
        const dir = stompSide === "left" ? -1 : 1;
        const contactTime = 0.082;
        const holdEnd = stompLoud ? 0.48 : 0.38;
        const endTime = holdEnd + 0.16;

        if (stompT < contactTime) {
          // BEAT 0: High anime wind-up -> blistering downward slam!
          const p = stompT / contactTime;
          const easeIn = p * p * p;
          activeLeg.position.set(
            THREE.MathUtils.lerp(dir * 1.45, dir * 0.14, easeIn),
            THREE.MathUtils.lerp(barrelHeight + 2.45, barrelHeight + 0.02, easeIn),
            THREE.MathUtils.lerp(0.65, 0.08, easeIn)
          );
          activeLeg.rotation.set(
            THREE.MathUtils.lerp(-0.42, 0.04, easeIn),
            dir * -0.45,
            THREE.MathUtils.lerp(dir * -0.34, 0, easeIn)
          );
          activeLeg.scale.set(1, 1 + (1 - p) * 0.16, 1);

          smearMesh.visible = true;
          smearMesh.position.set(dir * 0.72, barrelHeight + 1.4, 0.3);
          smearMesh.rotation.z = dir * -0.45;
          smearMat.opacity = 0.78 * (1 - p * 0.4);
        } else {
          if (!impactFired) {
            impactFired = true;
            fireImpactBursts(false);
          }
          smearMesh.visible = false;

          if (stompT < holdEnd) {
            // BEAT 1-2: Heroic diagonal Episode 61 Planted Oath Hold riding oak barrel rebound!
            const hp = (stompT - contactTime) / (holdEnd - contactTime);
            const bounceY = Math.sin(hp * Math.PI * 2.2) * Math.exp(-hp * 5) * -0.14;
            activeLeg.position.set(
              dir * 0.18,
              barrelHeight + 0.01 + bounceY,
              0.12
            );
            activeLeg.rotation.set(0.08, dir * -0.52, dir * -0.22);
            activeLeg.scale.set(
              1 + Math.max(0, 0.14 - hp * 0.6),
              1 - Math.max(0, 0.12 - hp * 0.5),
              1
            );
          } else if (stompT < endTime) {
            // BEAT 3: Crisp anime retreat off barrel lid!
            const rp = (stompT - holdEnd) / (endTime - holdEnd);
            const easeOut = rp * rp;
            activeLeg.position.set(
              THREE.MathUtils.lerp(dir * 0.14, dir * 1.55, easeOut),
              THREE.MathUtils.lerp(barrelHeight + 0.02, barrelHeight + 2.6, easeOut),
              THREE.MathUtils.lerp(0.08, 0.75, easeOut)
            );
            activeLeg.rotation.set(
              THREE.MathUtils.lerp(0.03, -0.38, easeOut),
              dir * -0.42,
              THREE.MathUtils.lerp(0, dir * -0.32, easeOut)
            );
            activeLeg.scale.setScalar(1);
          } else {
            stompActive = false;
            luffyLeg.visible = false;
            zoroLeg.visible = false;
          }
        }

        // Update Two-Tone Spiky Starburst (expands fast then SHRINKS to exit!)
        if (starGroup.visible) {
          const st = stompT - contactTime;
          if (st < 0.08) {
            const k = Math.max(0, st / 0.08);
            const peak = stompLoud ? 1.55 : 1.18;
            starGroup.scale.setScalar(0.35 + k * (peak - 0.35));
          } else if (st < 0.24) {
            const k = (st - 0.08) / 0.16;
            const peak = stompLoud ? 1.55 : 1.18;
            starGroup.scale.setScalar(Math.max(0.02, peak * (1 - k * k)));
          } else {
            starGroup.visible = false;
          }
          starGroup.rotation.z += dt * 4.5;
        }
      }
    }

    // 2. Update 3D Volumetric Conqueror's Haki Bolts (thin out to exit!)
    for (let i = 0; i < hakiBoltPool.length; i++) {
      const b = hakiBoltPool[i];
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

    // 3. Update 3D Rainwater Splash Droplets (Shrink to Exit!)
    for (let i = 0; i < droplets.length; i++) {
      const d = droplets[i];
      if (!d.active) continue;
      d.life += dt;
      if (d.life >= d.maxLife || d.pos.y < 0.03) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      d.vel.y -= 15.2 * dt;
      d.pos.addScaledVector(d.vel, dt);
      d.mesh.position.copy(d.pos);
      const rem = 1 - d.life / d.maxLife;
      const sc = Math.max(0.04, Math.min(1.15, rem * 1.45));
      d.mesh.scale.set(sc * 0.85, sc * 1.3, sc * 0.85);
    }

    // 4. Update Expanding 3D Shockwave Torus Rings
    for (let i = 0; i < shockwaves.length; i++) {
      const sw = shockwaves[i];
      if (!sw.active) continue;
      sw.life += dt;
      const p = sw.life / sw.maxLife;
      if (p >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const easeOut = 1 - Math.pow(1 - p, 3);
      const sc = THREE.MathUtils.lerp(0.65, sw.maxScale, easeOut);
      sw.mesh.scale.set(sc, Math.max(0.04, 1 - p), sc);
      sw.mat.opacity = (1 - p) * 0.92;
    }
  };

  return { group, triggerStomp, update };
}

/* ============================================================================
   8. TORRENTIAL 3D RAIN + SEA MIST + BRANCHING LIGHTNING + GOLDEN DAWN SPARKS
   ============================================================================ */

function createGlowDotTexture(tracker: ResourceTracker): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.35, "rgba(253, 224, 71, 0.92)");
  grad.addColorStop(0.7, "rgba(245, 158, 11, 0.35)");
  grad.addColorStop(1, "rgba(245, 158, 11, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

export interface StormAtmosphereRig {
  group: THREE.Group;
  flashIntensity: () => number;
  triggerLightning: () => void;
  update: (
    elapsed: number,
    dt: number,
    dawn: number,
    dark: number,
    reduced: boolean
  ) => number;
}

export function createStormAtmosphere(
  tracker: ResourceTracker,
  opts?: { rainCount?: number }
): StormAtmosphereRig {
  const group = new THREE.Group();

  // 1. Dense Slanted 3D Torrential Storm Rain (1,050 streaks with depth velocity!)
  const rainCount = opts?.rainCount ?? 1050;
  const rainPos = new Float32Array(rainCount * 2 * 3);
  const rainSpeeds = new Float32Array(rainCount);
  const spread = 30;
  const topY = 17;

  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * spread;
    const ry = Math.random() * topY;
    const rz = (Math.random() - 0.5) * spread;
    rainSpeeds[i] = 18 + Math.random() * 12;
    const idx = i * 6;
    rainPos[idx] = rx;
    rainPos[idx + 1] = ry;
    rainPos[idx + 2] = rz;
    rainPos[idx + 3] = rx - 0.24;
    rainPos[idx + 4] = ry - 0.92;
    rainPos[idx + 5] = rz + 0.1;
  }
  const rainGeo = tracker.trackGeo(new THREE.BufferGeometry());
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainMat = tracker.trackMat(
    new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  );
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  group.add(rainLines);

  // 2. Wind-Blown Ocean Sea-Spray Mist Particles drifting across deck
  const mistCount = 160;
  const mistPos = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i++) {
    mistPos[i * 3] = (Math.random() - 0.5) * 22;
    mistPos[i * 3 + 1] = -0.5 + Math.random() * 6.5;
    mistPos[i * 3 + 2] = (Math.random() - 0.5) * 18;
  }
  const mistGeo = tracker.trackGeo(new THREE.BufferGeometry());
  mistGeo.setAttribute("position", new THREE.BufferAttribute(mistPos, 3));
  const sparkTex = createGlowDotTexture(tracker);
  const mistMat = tracker.trackMat(
    new THREE.PointsMaterial({
      size: 0.22,
      map: sparkTex,
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  const seaMist = new THREE.Points(mistGeo, mistMat);
  group.add(seaMist);

  // 3. Branching 3D Storm Lightning Bolt (Main Trunk + Fork!)
  const boltSegs = 12;
  const boltGeo = tracker.trackGeo(new THREE.BufferGeometry());
  boltGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array((boltSegs + 1) * 3), 3)
  );
  const forkGeo = tracker.trackGeo(new THREE.BufferGeometry());
  forkGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(6 * 3), 3)
  );
  const boltMat = tracker.trackMat(
    new THREE.LineBasicMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0,
      fog: false,
    })
  );
  const boltMain = new THREE.Line(boltGeo, boltMat);
  const boltFork = new THREE.Line(forkGeo, boltMat);
  group.add(boltMain, boltFork);

  // 4. Rising Golden Grand Line Dawn Embers / Sparks
  const sparkCount = 260;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkSpeed = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.8 + Math.random() * 9.5;
    sparkPos[i * 3] = Math.cos(a) * r;
    sparkPos[i * 3 + 1] = Math.random() * 10;
    sparkPos[i * 3 + 2] = Math.sin(a) * r;
    sparkSpeed[i] = 0.75 + Math.random() * 1.15;
  }
  const sparkGeo = tracker.trackGeo(new THREE.BufferGeometry());
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = tracker.trackMat(
    new THREE.PointsMaterial({
      size: 0.3,
      map: sparkTex,
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const dawnSparks = new THREE.Points(sparkGeo, sparkMat);
  group.add(dawnSparks);

  let lightningTimer = 2.6;
  let lightningFlash = 0;

  const spawnLightning = () => {
    const bx = (Math.random() - 0.5) * 28;
    const bz = -24 - Math.random() * 10;
    const attr = boltGeo.attributes.position as THREE.BufferAttribute;
    const fAttr = forkGeo.attributes.position as THREE.BufferAttribute;
    let cx = bx;
    let forkX = bx;
    let forkY = 12;
    for (let i = 0; i <= boltSegs; i++) {
      const frac = i / boltSegs;
      const y = 21 - frac * 18;
      cx += (Math.random() - 0.5) * (i === 0 ? 0 : 2.9);
      attr.setXYZ(i, cx, y, bz);
      if (i === 5) {
        forkX = cx;
        forkY = y;
      }
    }
    for (let f = 0; f < 6; f++) {
      forkX += (Math.random() > 0.3 ? 1 : -1) * (f === 0 ? 0 : 1.4);
      forkY -= f === 0 ? 0 : 1.7;
      fAttr.setXYZ(f, forkX, forkY, bz);
    }
    attr.needsUpdate = true;
    fAttr.needsUpdate = true;
  };

  const triggerLightning = () => {
    lightningFlash = 1.0;
    spawnLightning();
  };

  const update = (
    elapsed: number,
    dt: number,
    dawn: number,
    dark: number,
    reduced: boolean
  ): number => {
    // Rain streaks
    const rainAlpha = (1 - dawn) * (reduced ? 0.16 : 0.54);
    rainMat.opacity = rainAlpha;
    rainMat.color.setHex(dark > 0.5 ? 0xc4b5fd : 0xdbeafe);
    rainLines.visible = rainAlpha > 0.015;
    if (rainLines.visible && !reduced) {
      const attr = rainGeo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const windX = -0.26 + Math.sin(elapsed * 0.7) * 0.07;
      const windZ = 0.1;
      const streakLen = 0.94;
      for (let i = 0; i < rainCount; i++) {
        const idx = i * 6;
        const spd = rainSpeeds[i] * dt;
        let rx = arr[idx] + windX * spd;
        let ry = arr[idx + 1] - spd;
        let rz = arr[idx + 2] + windZ * spd;
        if (ry < -1.5) {
          rx = (Math.random() - 0.5) * spread;
          ry = topY + Math.random() * 2;
          rz = (Math.random() - 0.5) * spread;
        }
        arr[idx] = rx;
        arr[idx + 1] = ry;
        arr[idx + 2] = rz;
        arr[idx + 3] = rx + windX * streakLen;
        arr[idx + 4] = ry - streakLen;
        arr[idx + 5] = rz + windZ * streakLen;
      }
      attr.needsUpdate = true;
    }

    // Drifting wind-driven sea mist
    mistMat.opacity = THREE.MathUtils.lerp(0.32, 0.12, dawn);
    if (!reduced) {
      const mAttr = mistGeo.attributes.position as THREE.BufferAttribute;
      const mArr = mAttr.array as Float32Array;
      for (let i = 0; i < mistCount; i++) {
        const idx = i * 3;
        mArr[idx] -= 2.4 * dt;
        mArr[idx + 1] += Math.sin(elapsed * 1.4 + i) * 0.28 * dt;
        if (mArr[idx] < -11) mArr[idx] = 11;
      }
      mAttr.needsUpdate = true;
    }

    // Periodic Storm Lightning
    if (!reduced && dawn < 0.45) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        triggerLightning();
        lightningTimer = 3.8 + Math.random() * 4.8;
      }
    }
    if (lightningFlash > 0.005) {
      lightningFlash *= Math.exp(-10.5 * dt);
      boltMat.opacity = Math.min(1, lightningFlash * 1.45) * (1 - dawn);
    } else {
      lightningFlash = 0;
      boltMat.opacity = 0;
    }

    // Golden Dawn Sparks
    sparkMat.opacity = dawn * (reduced ? 0.35 : 0.92);
    dawnSparks.visible = dawn > 0.02;
    if (dawnSparks.visible && !reduced) {
      const sAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      const sArr = sAttr.array as Float32Array;
      for (let i = 0; i < sparkCount; i++) {
        const idx = i * 3;
        sArr[idx + 1] += sparkSpeed[i] * dt;
        sArr[idx] += Math.sin(elapsed * 1.15 + i) * 0.18 * dt;
        if (sArr[idx + 1] > 11) sArr[idx + 1] = 0.2;
      }
      sAttr.needsUpdate = true;
    }

    return lightningFlash * (1 - dawn);
  };

  return {
    group,
    flashIntensity: () => lightningFlash,
    triggerLightning,
    update,
  };
}
