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
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  Heart,
  MessageSquarePlus,
  Orbit,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { PortfolioComment } from "./commentsData";
import { barrelOathAudio } from "./nakama-mockups/barrelOathAudio";
import {
  ResourceTracker,
  createAnimeOcean,
  createCelBarrelLidTexture,
  createCelBarrelSideTexture,
  createGrandLineSkySystem,
  createStormAtmosphere,
  createToonGradientMap,
  fillRoundRect,
  supportsWebGL,
} from "./nakama-mockups/goingMerry3DKit";
import { fireGear5Pop } from "./sakugaHelpers";

/* ============================================================================
   CUSTOM GLSL: SWIRLING KNOCK-UP STREAM WATER FUNNEL (ANIME CEL-SHADED GEYSER)
   - Seamless radial wrap via 2*PI*vUv.x (zero UV seam)
   - Fresnel-hollowed eye-of-the-vortex so the Oak Barrel & Treasure Core read
     at 100% razor contrast inside the roaring spiraling turquoise column
   - ZERO orbiting rings or white foam torus rings around the funnel!
   ============================================================================ */

const KNOCKUP_FUNNEL_VS = `
  uniform float uTime;
  uniform float uSurge;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 p = position;
    float ang = uv.x * 6.2831853;
    float wave = sin(uv.y * 14.0 - uTime * 6.2 + ang * 3.0) * 0.085
               + cos(uv.y * 8.5 - uTime * 4.4 - ang * 2.0) * 0.05;
    float midMask = sin(uv.y * 3.14159265);
    float radialPush = (wave + uSurge * 0.24) * (0.35 + midMask * 0.65);
    vec2 dirXZ = normalize(p.xz + vec2(0.0001));
    p.xz += dirXZ * radialPush;

    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const KNOCKUP_FUNNEL_FS = `
  uniform float uTime;
  uniform float uDawn;
  uniform float uDark;
  uniform float uFlash;
  uniform float uSurge;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    float ang = vUv.x * 6.2831853;

    // Seamless upward-spiraling anime cel water bands
    float spiralA = sin(ang * 4.0 - vUv.y * 16.0 + uTime * 5.6);
    float spiralB = sin(ang * 7.0 - vUv.y * 24.0 + uTime * 8.1);
    float spiralC = cos(ang * 3.0 - vUv.y * 10.0 + uTime * 3.9);
    float swirl = spiralA * 0.5 + spiralB * 0.32 + spiralC * 0.18;

    // 3-step anime cel water bands
    float celMid = step(-0.1, swirl);
    float celBright = step(0.36, swirl);
    float foamRibbon = smoothstep(0.56, 0.72, spiralA * 0.55 + spiralB * 0.45);
    float baseFoam = smoothstep(0.24, 0.0, vUv.y) * smoothstep(-0.2, 0.4, spiralB);
    float crestFoam = smoothstep(0.76, 0.96, vUv.y) * smoothstep(-0.1, 0.45, spiralA);
    float foam = clamp(foamRibbon * 0.85 + baseFoam * 0.9 + crestFoam * 0.7, 0.0, 1.0);

    // Sunlit Jaya Turquoise vs Storm Teal vs Blackbeard Eclipse Bioluminescent Violet
    vec3 deepSunLight  = vec3(0.04, 0.42, 0.66);
    vec3 midSunLight   = vec3(0.11, 0.68, 0.84);
    vec3 highSunLight  = vec3(0.42, 0.90, 0.96);

    vec3 deepStorm     = vec3(0.05, 0.18, 0.38);
    vec3 midStorm      = vec3(0.12, 0.38, 0.60);
    vec3 highStorm     = vec3(0.32, 0.64, 0.82);

    vec3 deepDark      = vec3(0.10, 0.08, 0.32);
    vec3 midDark       = vec3(0.24, 0.24, 0.68);
    vec3 highDark      = vec3(0.36, 0.80, 0.96);

    vec3 cDeep = mix(mix(deepStorm, deepSunLight, uDawn), deepDark, uDark);
    vec3 cMid  = mix(mix(midStorm, midSunLight, uDawn), midDark, uDark);
    vec3 cHigh = mix(mix(highStorm, highSunLight, uDawn), highDark, uDark);

    vec3 waterCol = mix(cDeep, cMid, celMid);
    waterCol = mix(waterCol, cHigh, celBright * 0.75);

    vec3 foamCol = mix(
      vec3(0.92, 0.98, 1.0),
      vec3(0.78, 0.94, 1.0),
      uDark * 0.6
    );
    vec3 col = mix(waterCol, foamCol, foam);
    col += vec3(0.65, 0.88, 1.0) * (uFlash * 0.45 + uSurge * 0.22);

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormalW);
    float fresnel = pow(1.0 - abs(dot(N, V)), 1.55);

    float edgeFade = smoothstep(0.0, 0.10, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
    float eyeWindow = 1.0 - 0.48 * exp(-pow((vUv.y - 0.43) * 5.0, 2.0));
    float alpha = edgeFade * clamp(0.16 * eyeWindow + fresnel * 0.56 + foam * 0.34 + uSurge * 0.15, 0.0, 0.82);

    gl_FragColor = vec4(col, alpha);
  }
`;

export interface KnockUpCommentsStageProps {
  comments: PortfolioComment[];
  isDark: boolean;
  getCheersCount: (comment: PortfolioComment) => number;
  isCheered: (commentId: string) => boolean;
  onToggleCheer: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
  onOpenComposer: () => void;
  latestPostedId?: string | null;
  onClearLatestPosted?: () => void;
  onHoverReadout?: (text: string) => void;
}

interface HelixCardRig {
  comment: PortfolioComment;
  cheersCount: number;
  index: number;
  baseAngle: number;
  baseY: number;
  group: THREE.Group;
  frontMat: THREE.MeshBasicMaterial;
  backMat: THREE.MeshBasicMaterial;
  trimMat: THREE.MeshBasicMaterial;
  frontTex: THREE.CanvasTexture;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  hoverAmt: number;
  clearFade: number;
}

interface OakShardRig {
  mesh: THREE.Mesh;
  homePos: THREE.Vector3;
  homeRot: THREE.Euler;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
}

interface BurstChipRig {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface SeaKingRig {
  root: THREE.Group;
  head: THREE.Group;
  segments: THREE.Mesh[];
  orbitR: number;
  speed: number;
  phase: number;
  baseY: number;
}

/* ============================================================================
   HELPERS: INITIALS, SAFE MULTILINE WRAP, & 768x980 3D COMMENT CARD TEXTURES
   ============================================================================ */

function getAuthorInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "GL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function getFirstName(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return first || name;
}

function fitTextSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 2 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function wrapCommentParagraph(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";

  const pushWrappedToken = (token: string) => {
    let chunk = "";
    for (const ch of token) {
      if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
        lines.push(chunk);
        chunk = ch;
        if (lines.length >= maxLines - 1) return chunk;
      } else {
        chunk += ch;
      }
    }
    return chunk;
  };

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }

    if (line) {
      lines.push(line);
      line = "";
      if (lines.length >= maxLines - 1) {
        const rest = words.slice(i).join(" ");
        lines.push(fitTextSingleLine(ctx, rest, maxWidth));
        return lines;
      }
    }

    if (ctx.measureText(word).width > maxWidth) {
      line = pushWrappedToken(word);
      if (lines.length >= maxLines - 1) {
        const rest = [line, ...words.slice(i + 1)].filter(Boolean).join(" ");
        lines.push(fitTextSingleLine(ctx, rest, maxWidth));
        return lines;
      }
    } else {
      line = word;
    }
  }

  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function createSpraySparkTexture(tracker: ResourceTracker): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.4, "rgba(224, 247, 255, 0.92)");
  grad.addColorStop(0.75, "rgba(125, 211, 252, 0.35)");
  grad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

/**
 * Purpose-built 768x980 high-resolution curved 3D Comment Card Front Texture.
 * Engineered for effortless legibility directly inside the 3D Knock-Up Stream
 * BEFORE the visitor clicks a card.
 */
export function createCommentCardFrontTexture(
  comment: PortfolioComment,
  cheersCount: number,
  maxAnisotropy: number,
  tracker?: ResourceTracker
): THREE.CanvasTexture {
  const W = 768;
  const H = 980;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // 1. Crisp warm-ivory archival note surface for razor contrast over ocean/funnel
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#FFFDF8");
  bg.addColorStop(0.65, "#FAF7FF");
  bg.addColorStop(1, "#F3EEFF");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle top accent ribbon & warm corner tint
  ctx.fillStyle = comment.accentHex;
  ctx.fillRect(0, 0, W, 20);

  const cornerGlow = ctx.createRadialGradient(W - 80, 90, 12, W - 80, 90, 260);
  cornerGlow.addColorStop(0, `${comment.accentSoft}66`);
  cornerGlow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = cornerGlow;
  ctx.fillRect(0, 20, W, 320);

  // Subtle horizontal notebook rulings in body
  ctx.strokeStyle = "rgba(27, 17, 54, 0.055)";
  ctx.lineWidth = 2;
  for (let ly = 195; ly < 730; ly += 54) {
    ctx.beginPath();
    ctx.moveTo(46, ly);
    ctx.lineTo(W - 46, ly);
    ctx.stroke();
  }

  // 2. Top Identity Bar: Tag badge + optional NEW pill + Date + Warm Amber Cheers pill
  const topY = 52;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const tagText = comment.tag.toUpperCase();
  ctx.font = "800 22px ui-monospace, SFMono-Regular, Menlo, monospace";
  const tagW = ctx.measureText(tagText).width + 38;
  fillRoundRect(ctx, 44, topY, tagW, 46, 23);
  ctx.fillStyle = comment.accentHex;
  ctx.fill();
  ctx.strokeStyle = "#140B26";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(tagText, 63, topY + 24);

  if (comment.isUserPost) {
    const newX = 44 + tagW + 14;
    const newW = 86;
    fillRoundRect(ctx, newX, topY + 2, newW, 42, 21);
    ctx.fillStyle = "#FDE047";
    ctx.fill();
    ctx.strokeStyle = "#140B26";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#140B26";
    ctx.font = "900 20px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("NEW", newX + newW / 2, topY + 24);
    ctx.textAlign = "left";
  }

  // Right side: Cheers Pill (warm amber ★ count) + Date Label
  const cheersLabel = `★ ${cheersCount}`;
  ctx.font = "900 22px ui-monospace, SFMono-Regular, Menlo, monospace";
  const cheersW = ctx.measureText(cheersLabel).width + 34;
  const cheersX = W - 44 - cheersW;
  fillRoundRect(ctx, cheersX, topY, cheersW, 46, 23);
  ctx.fillStyle = "#FEF3C7";
  ctx.fill();
  ctx.strokeStyle = "#D97706";
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = "#92400E";
  ctx.textAlign = "center";
  ctx.fillText(cheersLabel, cheersX + cheersW / 2, topY + 24);

  ctx.textAlign = "right";
  ctx.fillStyle = "#5B4E7A";
  ctx.font = "800 21px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(comment.dateLabel, cheersX - 18, topY + 24);
  ctx.textAlign = "left";

  // Hairline header separator
  ctx.fillStyle = "rgba(20, 11, 38, 0.14)";
  ctx.fillRect(44, 120, W - 88, 3);

  // 3. Big Stylized Opening Quote Mark + Crisp High-Contrast Comment Quote
  ctx.save();
  ctx.fillStyle = comment.accentHex;
  ctx.globalAlpha = 0.24;
  ctx.font = "900 170px Georgia, 'Times New Roman', serif";
  ctx.textBaseline = "top";
  ctx.fillText("“", 34, 122);
  ctx.restore();

  const msg = comment.message.trim();
  const hasMention = Boolean(comment.projectMention?.trim());
  const msgLen = msg.length;
  let fontSize = 38;
  let lineHeight = 53;
  let maxLines = hasMention ? 8 : 9;

  if (msgLen > 185) {
    fontSize = 31;
    lineHeight = 44;
    maxLines = hasMention ? 9 : 10;
  } else if (msgLen > 125) {
    fontSize = 35;
    lineHeight = 49;
    maxLines = hasMention ? 8 : 9;
  }

  ctx.fillStyle = "#160E2C";
  ctx.font = `800 ${fontSize}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textBaseline = "top";
  const quoteLines = wrapCommentParagraph(ctx, `“${msg}”`, W - 104, maxLines);

  const quoteAreaTop = 184;
  const quoteAreaBottom = hasMention ? 664 : 746;
  const totalQuoteH = quoteLines.length * lineHeight;
  const startY = Math.max(
    quoteAreaTop,
    quoteAreaTop + Math.floor((quoteAreaBottom - quoteAreaTop - totalQuoteH) * 0.35)
  );

  quoteLines.forEach((ln, idx) => {
    ctx.fillText(ln, 52, startY + idx * lineHeight);
  });

  // 4. Optional Project Mention Chip (RE: AccessPulse, RE: SnappyStrip, etc.)
  if (hasMention && comment.projectMention) {
    const chipY = 696;
    const mentionLabel = `RE: ${comment.projectMention.trim()}`;
    ctx.font = "800 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    const chipText = fitTextSingleLine(ctx, mentionLabel, W - 160);
    const chipW = ctx.measureText(chipText).width + 58;

    fillRoundRect(ctx, 48, chipY, chipW, 50, 14);
    ctx.fillStyle = comment.accentSoft;
    ctx.fill();
    ctx.strokeStyle = "#140B26";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(74, chipY + 25, 8, 0, Math.PI * 2);
    ctx.fillStyle = comment.accentHex;
    ctx.fill();

    ctx.fillStyle = "#140B26";
    ctx.textBaseline = "middle";
    ctx.fillText(chipText, 94, chipY + 26);
  }

  // 5. Bold Manga Identity Author Footer Bar
  const footY = 776;
  const footH = H - footY;
  ctx.fillStyle = "#140D26";
  ctx.fillRect(0, footY, W, footH);
  ctx.fillStyle = comment.accentHex;
  ctx.fillRect(0, footY, W, 8);

  // Circular Initials Crest
  const crestCX = 98;
  const crestCY = footY + footH * 0.5 + 4;
  ctx.beginPath();
  ctx.arc(crestCX, crestCY, 46, 0, Math.PI * 2);
  ctx.fillStyle = comment.accentHex;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = comment.isUserPost ? "#FDE047" : "#FFFFFF";
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 34px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(getAuthorInitials(comment.author), crestCX, crestCY + 2);

  // Author Name, Role & Handle
  const textX = 166;
  const maxAuthorW = W - textX - 42;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 32px system-ui, -apple-system, sans-serif";
  ctx.fillText(fitTextSingleLine(ctx, comment.author, maxAuthorW), textX, footY + 34);

  ctx.fillStyle = comment.accentSoft;
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(fitTextSingleLine(ctx, comment.role, maxAuthorW), textX, footY + 78);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "700 21px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(fitTextSingleLine(ctx, comment.handle, maxAuthorW - 180), textX, footY + 122);

  // Read prompt micro-badge bottom right
  ctx.textAlign = "right";
  ctx.fillStyle = "#FDE047";
  ctx.font = "800 18px ui-monospace, monospace";
  ctx.fillText("CLICK TO READ ↗", W - 40, footY + 125);
  ctx.textAlign = "left";

  // Crisp Manga Ink Outer Frame (+ golden inner highlight for user's own notes)
  if (comment.isUserPost) {
    ctx.strokeStyle = "#FDE047";
    ctx.lineWidth = 10;
    ctx.strokeRect(13, 13, W - 26, H - 26);
  }
  ctx.strokeStyle = "#090512";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tracker ? tracker.trackTex(tex) : tex;
}

/**
 * Matching Portrait 512x654 Cel-Shaded Grand Line Sea Chart / Compass Rose Backplate
 */
function createCommentCardBackTexture(
  comment: PortfolioComment,
  index: number,
  maxAnisotropy: number,
  tracker: ResourceTracker
): THREE.CanvasTexture {
  const W = 512;
  const H = 654;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#120C22");
  bg.addColorStop(0.5, "#1C1338");
  bg.addColorStop(1, "#0E0A1B");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle nautical latitude/longitude grid
  ctx.strokeStyle = "rgba(251, 191, 36, 0.14)";
  ctx.lineWidth = 1.5;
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
  ctx.translate(W / 2, H / 2 - 24);
  ctx.strokeStyle = comment.accentHex;
  ctx.globalAlpha = 0.56;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 146, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = "#FBBF24";
  ctx.beginPath();
  ctx.arc(0, 0, 122, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let r = 0; r < 8; r++) {
    const a = (r * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.lineTo(
      Math.cos(a) * (r % 2 === 0 ? 172 : 112),
      Math.sin(a) * (r % 2 === 0 ? 172 : 112)
    );
    ctx.strokeStyle =
      r % 2 === 0 ? "rgba(253,224,71,0.45)" : "rgba(255,255,255,0.18)";
    ctx.lineWidth = r % 2 === 0 ? 3 : 1.6;
    ctx.stroke();
  }
  ctx.restore();

  // Double Gold + Ink Sea Chart Frame
  ctx.strokeStyle = comment.isUserPost ? "#FDE047" : "#FBBF24";
  ctx.lineWidth = 4.5;
  ctx.strokeRect(16, 16, W - 32, H - 32);
  ctx.strokeStyle = "#090512";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Header
  ctx.fillStyle = "#FDE047";
  ctx.font = "800 17px ui-monospace, monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(`NOTE #${String(index + 1).padStart(2, "0")}`, 34, 34);
  ctx.textAlign = "right";
  ctx.fillText(comment.tag.toUpperCase(), W - 34, 34);

  // Center Author Crest
  ctx.save();
  ctx.translate(W / 2, H / 2 - 24);
  ctx.fillStyle = comment.accentHex;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#FDE047";
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(getAuthorInitials(comment.author), 0, 2);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 28px system-ui, sans-serif";
  ctx.fillText(fitTextSingleLine(ctx, comment.author, W - 88), W / 2, H / 2 + 54);

  ctx.fillStyle = comment.accentSoft;
  ctx.font = "800 17px ui-monospace, monospace";
  ctx.fillText(fitTextSingleLine(ctx, comment.handle, W - 88), W / 2, H / 2 + 94);

  if (comment.projectMention) {
    ctx.fillStyle = "rgba(253, 224, 71, 0.9)";
    ctx.font = "700 15px ui-monospace, monospace";
    ctx.fillText(
      fitTextSingleLine(ctx, `RE: ${comment.projectMention}`, W - 88),
      W / 2,
      H / 2 + 128
    );
  }

  ctx.fillStyle = "rgba(253, 224, 71, 0.72)";
  ctx.font = "700 13px ui-monospace, monospace";
  ctx.fillText("GRAND LINE KNOCK-UP STREAM · CLICK TO READ", W / 2, H - 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(6, maxAnisotropy);
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

function getAdaptiveCommentHelixSpec(nCards: number, viewportW: number) {
  const mobilePad = viewportW < 640 ? 1.95 : 0;
  // Aspect ratio matches 768x980 (0.7837) portrait comment cards with zero overlap!
  if (nCards <= 6) {
    return {
      helixR: 4.95,
      turns: 1.0,
      vSpan: 1.9,
      cardW: 1.66,
      cardH: 2.12,
      baseCamDist: 10.9 + mobilePad,
    };
  }
  if (nCards <= 10) {
    return {
      helixR: 5.5,
      turns: 1.0,
      vSpan: 2.55,
      cardW: 1.56,
      cardH: 1.99,
      baseCamDist: 11.6 + mobilePad,
    };
  }
  return {
    helixR: 6.05,
    turns: 1.48,
    vSpan: 3.65,
    cardW: 1.42,
    cardH: 1.81,
    baseCamDist: 12.4 + mobilePad,
  };
}

/* ============================================================================
   GRAND LINE KNOCK-UP STREAM HELIX — COMMENTS FOR ME 3D STAGE
   ============================================================================ */

export function KnockUpCommentsStage({
  comments,
  isDark,
  getCheersCount,
  isCheered,
  onToggleCheer,
  onDeleteComment,
  onOpenComposer,
  latestPostedId = null,
  onClearLatestPosted,
  onHoverReadout,
}: KnockUpCommentsStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const inspectorRef = useRef<HTMLDivElement | null>(null);
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const timersRef = useRef<number[]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredBarrel, setHoveredBarrel] = useState(false);
  const [zeroG, setZeroG] = useState(false);
  const [seaState, setSeaState] = useState<"sunlit" | "storm">("sunlit");
  const [crackStage, setCrackStage] = useState(0); // 0..4 Haki fractures, 5 = Treasure Break!
  const [impactCut, setImpactCut] = useState(false);
  const [donFlash, setDonFlash] = useState(false);
  const [launchStamp, setLaunchStamp] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(false); // Muted by default!
  const [webglReady, setWebglReady] = useState(true);

  const zeroGRef = useRef(zeroG);
  zeroGRef.current = zeroG;
  const seaStateRef = useRef(seaState);
  seaStateRef.current = seaState;
  const crackRef = useRef(crackStage);
  crackRef.current = crackStage;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const sfxRef = useRef(sfxEnabled);
  sfxRef.current = sfxEnabled;
  const commentsRef = useRef(comments);
  commentsRef.current = comments;
  const getCheersRef = useRef(getCheersCount);
  getCheersRef.current = getCheersCount;
  const hoverReadoutRef = useRef(onHoverReadout);
  hoverReadoutRef.current = onHoverReadout;

  const actionsRef = useRef<{
    syncCards: (list: PortfolioComment[]) => void;
    focusCard: (commentId: string | null) => void;
    hitBarrel: () => void;
    reassembleBarrel: () => void;
    toggleZeroG: (next: boolean) => void;
    triggerStormFlash: () => void;
    celebrateLaunch: (commentId: string) => void;
    resetStream: () => void;
  } | null>(null);

  const selectedComment = useMemo(
    () => (selectedId ? comments.find((c) => c.id === selectedId) ?? null : null),
    [comments, selectedId]
  );
  const hoveredComment = useMemo(
    () => (hoveredId ? comments.find((c) => c.id === hoveredId) ?? null : null),
    [comments, hoveredId]
  );

  // Signature tracking comment list additions/removals AND individual cheers counts
  const cardsSyncSignature = useMemo(
    () =>
      comments
        .map((c) => `${c.id}:${getCheersCount(c)}`)
        .join("|"),
    [comments, getCheersCount]
  );

  // Keep selection valid if a user deletes their currently open comment
  useEffect(() => {
    if (selectedId && !comments.some((c) => c.id === selectedId)) {
      setSelectedId(null);
      actionsRef.current?.focusCard(null);
    }
  }, [comments, selectedId]);

  // Smoothly auto-scroll active author pill into view
  useEffect(() => {
    if (!selectedId) return;
    const btn = pillRefs.current[selectedId];
    if (btn) {
      btn.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [selectedId]);

  // GSAP floating right-side Comment Reader Drawer entrance
  useEffect(() => {
    const el = inspectorRef.current;
    if (!el || !selectedComment) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { x: 26, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.34, ease: "power3.out" }
    );
  }, [selectedComment]);

  // Escape closes Comment Reader Drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && selectedRef.current) {
        setSelectedId(null);
        actionsRef.current?.focusCard(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleSelectComment = useCallback((id: string | null) => {
    setSelectedId(id);
    actionsRef.current?.focusCard(id);
    if (id && sfxRef.current) {
      barrelOathAudio.playBarrelStomp(1.12);
    }
  }, []);

  const handleStepSelected = useCallback(
    (delta: 1 | -1) => {
      const list = commentsRef.current;
      if (!list.length) return;
      const cur = list.findIndex((c) => c.id === selectedRef.current);
      const nextIdx = cur < 0 ? 0 : (cur + delta + list.length) % list.length;
      const next = list[nextIdx];
      if (next) handleSelectComment(next.id);
    },
    [handleSelectComment]
  );

  const handleToggleZeroG = useCallback(() => {
    setZeroG((prev) => {
      const next = !prev;
      actionsRef.current?.toggleZeroG(next);
      if (sfxRef.current) {
        barrelOathAudio.playBarrelStomp(next ? 1.32 : 0.94);
      }
      return next;
    });
  }, []);

  const handleToggleSeaState = useCallback(() => {
    setSeaState((prev) => {
      const next = prev === "sunlit" ? "storm" : "sunlit";
      if (next === "storm") {
        actionsRef.current?.triggerStormFlash();
      }
      if (sfxRef.current) {
        barrelOathAudio.playBarrelStomp(next === "storm" ? 0.78 : 1.24);
      }
      return next;
    });
  }, []);

  const handleResetStream = useCallback(() => {
    setSelectedId(null);
    setZeroG(false);
    setCrackStage(0);
    actionsRef.current?.resetStream();
    if (sfxRef.current) {
      barrelOathAudio.playBarrelStomp(1.04);
    }
  }, []);

  // Main Full-Bleed One Piece Knock-Up Stream 3D Engine (mounts once per WebGL lifecycle)
  useEffect(() => {
    const host = canvasHostRef.current;
    const container = containerRef.current;
    if (!host || !container) return;

    if (!supportsWebGL()) {
      setWebglReady(false);
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const tracker = new ResourceTracker();
    let cardsTracker = new ResourceTracker();

    const initW = Math.max(1, host.clientWidth);
    const initH = Math.max(1, host.clientHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initW, initH);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x6bb8e8, 0.0145);
    scene.fog = fog;

    const toonGradient = createToonGradientMap(tracker);
    const inkOutlineMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x160d29,
        side: THREE.BackSide,
      })
    );

    let helixSpec = getAdaptiveCommentHelixSpec(
      Math.max(1, commentsRef.current.length),
      initW
    );

    const camera = new THREE.PerspectiveCamera(43, initW / initH, 0.1, 160);
    const camRig = {
      pitch: 0.14,
      dist: helixSpec.baseCamDist,
      panX: 0,
      targetY: 0.15,
      fov: 43,
      shake: 0,
    };

    /* ------------------------------------------------------------------------
       1. CEL-SHADED GRAND LINE LIGHTING RIG
       ------------------------------------------------------------------------ */
    const hemiLight = new THREE.HemisphereLight(0xcbeeff, 0x0b4b6e, 1.15);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5d6, 1.65);
    sunLight.position.set(7, 12, 8);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-8, 4, -9);
    scene.add(rimLight);

    const vortexBounceLight = new THREE.PointLight(0x38bdf8, 3.8, 16);
    vortexBounceLight.position.set(0, -1.9, 0);
    scene.add(vortexBounceLight);

    const treasureLight = new THREE.PointLight(0xfbbf24, 0.6, 12);
    treasureLight.position.set(0, 0.35, 0);
    scene.add(treasureLight);

    /* ------------------------------------------------------------------------
       2. FULL-BLEED GRAND LINE SKY + RED LINE CLIFFS + SUNBEAMS + OCEAN + STORM
       ------------------------------------------------------------------------ */
    const sky = createGrandLineSkySystem(tracker, toonGradient);
    scene.add(sky.group);

    const ocean = createAnimeOcean(tracker, {
      y: -3.1,
      wakeRadius: 2.8,
      vortex: 1.0,
    });
    scene.add(ocean.mesh);

    const storm = createStormAtmosphere(tracker, { rainCount: 820 });
    scene.add(storm.group);

    /* ------------------------------------------------------------------------
       3. TOWERING 3D KNOCK-UP STREAM WATER FUNNEL + RISING WATER SPRAY PARTICLES
          (STRICTLY ZERO ORBITING RINGS OR WHITE FOAM TORUS RINGS!)
       ------------------------------------------------------------------------ */
    const funnelProfile: THREE.Vector2[] = [];
    const funnelSegs = 26;
    const funnelMinY = -3.3;
    const funnelMaxY = 4.4;
    const sampleFunnelRadius = (t: number) => {
      const baseFlare = Math.pow(Math.max(0, 1 - t * 2.7), 2.1) * 1.85;
      const topFlare = Math.pow(Math.max(0, (t - 0.45) / 0.55), 1.75) * 0.78;
      const waist = 1.24 + Math.sin(t * Math.PI) * 0.12;
      return waist + baseFlare + topFlare;
    };
    for (let i = 0; i <= funnelSegs; i++) {
      const t = i / funnelSegs;
      const y = THREE.MathUtils.lerp(funnelMinY, funnelMaxY, t);
      funnelProfile.push(new THREE.Vector2(sampleFunnelRadius(t), y));
    }

    const funnelUniforms = {
      uTime: { value: 0 },
      uDawn: { value: seaStateRef.current === "sunlit" ? 1 : 0 },
      uDark: { value: isDarkRef.current ? 1 : 0 },
      uFlash: { value: 0 },
      uSurge: { value: 0 },
    };
    const funnelMat = tracker.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: KNOCKUP_FUNNEL_VS,
        fragmentShader: KNOCKUP_FUNNEL_FS,
        uniforms: funnelUniforms,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const funnelMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.LatheGeometry(funnelProfile, 44)),
      funnelMat
    );
    funnelMesh.renderOrder = 1;
    scene.add(funnelMesh);

    // Upward Rising Water Spray & Sparkling Foam Particles spiraling around the geyser
    const sprayCount = 190;
    const sprayPos = new Float32Array(sprayCount * 3);
    const sprayAngles = new Float32Array(sprayCount);
    const sprayRadii = new Float32Array(sprayCount);
    const spraySpeeds = new Float32Array(sprayCount);
    for (let i = 0; i < sprayCount; i++) {
      const y = THREE.MathUtils.lerp(-3.0, 4.7, Math.random());
      const normY = THREE.MathUtils.clamp((y + 3.0) / 7.7, 0, 1);
      const ang = Math.random() * Math.PI * 2;
      const rOff = 0.22 + Math.random() * 1.15;
      const r = sampleFunnelRadius(normY) + rOff;
      sprayAngles[i] = ang;
      sprayRadii[i] = rOff;
      spraySpeeds[i] = 1.65 + Math.random() * 2.15;
      sprayPos[i * 3] = Math.cos(ang) * r;
      sprayPos[i * 3 + 1] = y;
      sprayPos[i * 3 + 2] = Math.sin(ang) * r;
    }
    const sprayGeo = tracker.trackGeo(new THREE.BufferGeometry());
    sprayGeo.setAttribute("position", new THREE.BufferAttribute(sprayPos, 3));
    const sprayTex = createSpraySparkTexture(tracker);
    const sprayMat = tracker.trackMat(
      new THREE.PointsMaterial({
        size: 0.25,
        map: sprayTex,
        color: 0xe0f7ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sprayPoints = new THREE.Points(sprayGeo, sprayMat);
    sprayPoints.renderOrder = 2;
    scene.add(sprayPoints);

    /* ------------------------------------------------------------------------
       4. FLUFFY CEL-SHADED SKY ISLAND CUMULONIMBUS CLOUDS OVERHEAD
       ------------------------------------------------------------------------ */
    const skyCloudsGroup = new THREE.Group();
    scene.add(skyCloudsGroup);
    const cloudMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0xfffdf8,
        gradientMap: toonGradient,
      })
    );
    const puffGeo = tracker.trackGeo(new THREE.IcosahedronGeometry(1, 1));
    const cloudCount = 10;
    for (let c = 0; c < cloudCount; c++) {
      const cg = new THREE.Group();
      const ang = (c / cloudCount) * Math.PI * 2 + 0.28;
      const dist = 24 + (c % 3) * 5.2;
      const cy = 3.2 + (c % 4) * 1.9;
      cg.position.set(Math.sin(ang) * dist, cy, Math.cos(ang) * dist);
      cg.lookAt(0, cy, 0);

      const puffSpecs: Array<[number, number, number, number, number, number]> = [
        [0, 0.25, 0, 2.7, 1.55, 1.85],
        [-2.0, -0.15, 0.2, 1.95, 1.25, 1.45],
        [2.05, -0.1, -0.15, 2.1, 1.3, 1.5],
        [-0.85, 0.95, 0.1, 1.75, 1.25, 1.4],
        [0.95, 0.85, -0.1, 1.65, 1.15, 1.35],
      ];
      puffSpecs.forEach(([px, py, pz, sx, sy, sz]) => {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(px, py, pz);
        puff.scale.set(sx, sy, sz);
        cg.add(puff);
      });
      skyCloudsGroup.add(cg);
    }

    /* ------------------------------------------------------------------------
       5. DARK MODE (BLACKBEARD ECLIPSE): 3 CIRCLING 3D ABYSSAL SEA KINGS!
       ------------------------------------------------------------------------ */
    const seaKingsGroup = new THREE.Group();
    seaKingsGroup.visible = isDarkRef.current;
    scene.add(seaKingsGroup);

    const seaKingBodyMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0x160a2e,
        emissive: 0x3b1366,
        emissiveIntensity: 0.55,
        gradientMap: toonGradient,
      })
    );
    const seaKingFinMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4c1d95,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.65,
        roughness: 0.4,
      })
    );
    const seaKingEyeMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );

    const skSegGeo = tracker.trackGeo(new THREE.SphereGeometry(0.46, 10, 8));
    const skFinGeo = tracker.trackGeo(new THREE.ConeGeometry(0.18, 0.72, 5));
    const skHeadGeo = tracker.trackGeo(new THREE.ConeGeometry(0.56, 1.55, 7));
    skHeadGeo.rotateX(Math.PI / 2);
    const skHornGeo = tracker.trackGeo(new THREE.ConeGeometry(0.11, 0.78, 5));
    const skEyeGeo = tracker.trackGeo(new THREE.SphereGeometry(0.095, 8, 8));

    const seaKings: SeaKingRig[] = [];
    const skSpecs = [
      { orbitR: 10.0, speed: 0.22, phase: 0.3, baseY: -2.42, scale: 1.25 },
      { orbitR: 12.2, speed: -0.18, phase: 2.4, baseY: -2.35, scale: 1.42 },
      { orbitR: 14.0, speed: 0.15, phase: 4.5, baseY: -2.28, scale: 1.56 },
    ];
    skSpecs.forEach((sp) => {
      const root = new THREE.Group();
      seaKingsGroup.add(root);

      const head = new THREE.Group();
      head.scale.setScalar(sp.scale);
      const snout = new THREE.Mesh(skHeadGeo, seaKingBodyMat);
      head.add(snout);

      [-1, 1].forEach((side) => {
        const horn = new THREE.Mesh(skHornGeo, seaKingFinMat);
        horn.position.set(side * 0.28, 0.38, -0.25);
        horn.rotation.set(-0.62, 0, side * -0.45);
        head.add(horn);

        const eye = new THREE.Mesh(skEyeGeo, seaKingEyeMat);
        eye.position.set(side * 0.26, 0.14, 0.26);
        head.add(eye);
      });
      root.add(head);

      const segments: THREE.Mesh[] = [];
      for (let s = 0; s < 7; s++) {
        const seg = new THREE.Mesh(skSegGeo, seaKingBodyMat);
        const taper = (1 - s * 0.1) * sp.scale;
        seg.scale.set(taper * 0.9, taper * 1.15, taper * 1.25);
        const fin = new THREE.Mesh(skFinGeo, seaKingFinMat);
        fin.position.set(0, 0.56, 0);
        fin.rotation.x = -0.3;
        seg.add(fin);
        root.add(seg);
        segments.push(seg);
      }

      seaKings.push({
        root,
        head,
        segments,
        orbitR: sp.orbitR,
        speed: sp.speed,
        phase: sp.phase,
        baseY: sp.baseY,
      });
    });

    /* ------------------------------------------------------------------------
       6. CENTRAL WEATHERED OAK ONE PIECE BARREL + 5-STAGE HAKI TREASURE BREAK
       ------------------------------------------------------------------------ */
    const barrelRoot = new THREE.Group();
    scene.add(barrelRoot);

    const intactBarrel = new THREE.Group();
    barrelRoot.add(intactBarrel);

    const barrelH = 2.02;
    const baseR = 0.76;
    const bProfile: THREE.Vector2[] = [];
    const bSegs = 18;
    for (let i = 0; i <= bSegs; i++) {
      const t = i / bSegs;
      const y = (t - 0.5) * barrelH;
      const r = baseR + Math.sin(t * Math.PI) * 0.22;
      bProfile.push(new THREE.Vector2(r, y));
    }

    const sideTex = createCelBarrelSideTexture(tracker);
    const lidTex = createCelBarrelLidTexture(tracker);
    const oakSideMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ map: sideTex, gradientMap: toonGradient })
    );
    const oakLidMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ map: lidTex, gradientMap: toonGradient })
    );
    const ironHoopMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0x252438, gradientMap: toonGradient })
    );
    const ropeHempMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0xd4a353, gradientMap: toonGradient })
    );
    const oakRimMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0x7c431f, gradientMap: toonGradient })
    );

    const barrelBody = new THREE.Mesh(
      tracker.trackGeo(new THREE.LatheGeometry(bProfile, 36)),
      oakSideMat
    );
    barrelBody.userData = { kind: "barrel" };
    intactBarrel.add(barrelBody);

    const outlineProfile = bProfile.map(
      (p, i) =>
        new THREE.Vector2(
          p.x + 0.048,
          i === 0 ? p.y - 0.032 : i === bSegs ? p.y + 0.032 : p.y
        )
    );
    intactBarrel.add(
      new THREE.Mesh(
        tracker.trackGeo(new THREE.LatheGeometry(outlineProfile, 36)),
        inkOutlineMat
      )
    );

    const lidGeo = tracker.trackGeo(
      new THREE.CylinderGeometry(baseR * 0.96, baseR * 0.96, 0.08, 34)
    );
    const topLid = new THREE.Mesh(lidGeo, oakLidMat);
    topLid.position.y = barrelH * 0.5 - 0.04;
    topLid.userData = { kind: "barrel" };
    intactBarrel.add(topLid);

    const botLid = new THREE.Mesh(lidGeo, oakLidMat);
    botLid.position.y = -barrelH * 0.5 + 0.04;
    intactBarrel.add(botLid);

    [barrelH * 0.5 - 0.01, -barrelH * 0.5 + 0.01].forEach((ry) => {
      const rim = new THREE.Mesh(
        tracker.trackGeo(new THREE.TorusGeometry(baseR * 0.98, 0.048, 10, 34)),
        oakRimMat
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = ry;
      intactBarrel.add(rim);
    });

    [0.78, 0.34, -0.34, -0.78].forEach((hy) => {
      const t = (hy + barrelH * 0.5) / barrelH;
      const r = baseR + Math.sin(t * Math.PI) * 0.22 + 0.022;
      const hoop = new THREE.Mesh(
        tracker.trackGeo(new THREE.TorusGeometry(r, 0.036, 10, 36)),
        ironHoopMat
      );
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hy;
      intactBarrel.add(hoop);
    });

    const ropeGroup = new THREE.Group();
    ropeGroup.position.y = 0.54;
    intactBarrel.add(ropeGroup);
    [0.04, -0.04].forEach((ry, idx) => {
      const coil = new THREE.Mesh(
        tracker.trackGeo(new THREE.TorusGeometry(0.92, 0.044, 10, 34)),
        ropeHempMat
      );
      coil.rotation.x = Math.PI / 2 + (idx === 0 ? 0.04 : -0.04);
      coil.position.y = ry;
      ropeGroup.add(coil);
      const coilOut = new THREE.Mesh(
        tracker.trackGeo(new THREE.TorusGeometry(0.92, 0.058, 8, 34)),
        inkOutlineMat
      );
      coilOut.rotation.copy(coil.rotation);
      coilOut.position.copy(coil.position);
      ropeGroup.add(coilOut);
    });
    const knotMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.115, 10, 10)),
      ropeHempMat
    );
    knotMesh.position.set(0.42, 0, 0.85);
    ropeGroup.add(knotMesh);
    [-1, 1].forEach((side) => {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.42, 0, 0.85),
        new THREE.Vector3(0.46 + side * 0.09, -0.22, 0.94),
        new THREE.Vector3(0.42 + side * 0.16, -0.48, 0.92),
      ]);
      const tail = new THREE.Mesh(
        tracker.trackGeo(new THREE.TubeGeometry(tailCurve, 8, 0.034, 7, false)),
        ropeHempMat
      );
      ropeGroup.add(tail);
    });

    const barrelHitMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(1.12, 1.12, 2.25, 16)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    barrelHitMesh.userData = { kind: "barrel" };
    intactBarrel.add(barrelHitMesh);

    // 4 Progressive Conqueror's Haki Fracture Seam Webs
    const crackGroups: THREE.Group[] = [];
    const hakiCrackOuterMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.96,
      })
    );
    const hakiCrackCoreMat = tracker.trackMat(
      new THREE.LineBasicMaterial({
        color: 0x1a040e,
        transparent: true,
        opacity: 0.95,
      })
    );
    for (let stage = 0; stage < 4; stage++) {
      const cg = new THREE.Group();
      cg.visible = false;
      const baseAngle = (stage / 4) * Math.PI * 2 + 0.35;
      for (let b = 0; b < 5; b++) {
        const pts: THREE.Vector3[] = [];
        let a = baseAngle + (b - 2) * 0.24;
        let y = (stage % 2 === 0 ? 0.28 : -0.24) + (b - 2) * 0.16;
        for (let s = 0; s <= 5; s++) {
          const t = THREE.MathUtils.clamp((y + barrelH * 0.5) / barrelH, 0.06, 0.94);
          const r = baseR + Math.sin(t * Math.PI) * 0.22 + 0.056;
          pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
          a += Math.sin(stage * 9 + b * 5 + s * 3) * 0.5 * 0.34;
          y = THREE.MathUtils.clamp(
            y + Math.cos(stage * 7 + b * 4 + s * 6) * 0.34,
            -0.88,
            0.88
          );
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.Mesh(
          tracker.trackGeo(new THREE.TubeGeometry(curve, 12, 0.017, 5, false)),
          hakiCrackOuterMat
        );
        const coreLine = new THREE.Line(
          tracker.trackGeo(new THREE.BufferGeometry().setFromPoints(pts)),
          hakiCrackCoreMat
        );
        cg.add(tube, coreLine);
      }
      intactBarrel.add(cg);
      crackGroups.push(cg);
    }

    /* ------------------------------------------------------------------------
       7. LEGENDARY TREASURE CORE: GOLDEN STRAW HAT + ETERNAL LOG POSE COMPASS
       ------------------------------------------------------------------------ */
    const coreGroup = new THREE.Group();
    coreGroup.visible = false;
    barrelRoot.add(coreGroup);

    const goldTreasureMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.95,
        roughness: 0.2,
        metalness: 0.84,
      })
    );
    const hatStrawMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0xfacc15,
        emissive: 0xb45309,
        emissiveIntensity: 0.42,
        gradientMap: toonGradient,
      })
    );
    const hatRibbonMat = tracker.trackMat(
      new THREE.MeshToonMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.55,
        gradientMap: toonGradient,
      })
    );
    const logOrbMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.35,
        roughness: 0.14,
        metalness: 0.2,
        transparent: true,
        opacity: 0.78,
      })
    );
    const needleRedMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    const needleGoldMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );

    const poseBase = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.32, 0.46, 0.16, 20)),
      goldTreasureMat
    );
    poseBase.position.y = -0.68;
    const poseNeck = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.11, 0.18, 0.22, 16)),
      goldTreasureMat
    );
    poseNeck.position.y = -0.52;

    const gimbalOuter = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(0.48, 0.036, 10, 36)),
      goldTreasureMat
    );
    gimbalOuter.position.y = -0.14;
    const gimbalInner = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(0.39, 0.028, 10, 32)),
      goldTreasureMat
    );
    gimbalInner.position.y = -0.14;
    gimbalInner.rotation.y = Math.PI / 2;

    const logOrb = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.28, 20, 16)),
      logOrbMat
    );
    logOrb.position.y = -0.14;

    const needleGroup = new THREE.Group();
    needleGroup.position.y = -0.14;
    const needleNorth = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(0.055, 0.25, 6)),
      needleRedMat
    );
    needleNorth.rotation.x = Math.PI / 2;
    needleNorth.position.z = 0.12;
    const needleSouth = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(0.055, 0.25, 6)),
      needleGoldMat
    );
    needleSouth.rotation.x = -Math.PI / 2;
    needleSouth.position.z = -0.12;
    needleGroup.add(needleNorth, needleSouth);

    const strawHatGroup = new THREE.Group();
    strawHatGroup.position.set(0, 0.48, 0);
    strawHatGroup.rotation.set(0.14, 0, -0.12);

    const hatBrimGeo = tracker.trackGeo(
      new THREE.CylinderGeometry(0.68, 0.74, 0.055, 32)
    );
    const hatBrim = new THREE.Mesh(hatBrimGeo, hatStrawMat);
    const hatBrimOut = new THREE.Mesh(hatBrimGeo, inkOutlineMat);
    hatBrimOut.scale.set(1.045, 1.35, 1.045);

    const hatDomeGeo = tracker.trackGeo(
      new THREE.SphereGeometry(0.41, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2)
    );
    const hatDome = new THREE.Mesh(hatDomeGeo, hatStrawMat);
    hatDome.position.y = 0.02;
    const hatDomeOut = new THREE.Mesh(hatDomeGeo, inkOutlineMat);
    hatDomeOut.position.y = 0.02;
    hatDomeOut.scale.setScalar(1.06);

    const hatBand = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.422, 0.422, 0.115, 24)),
      hatRibbonMat
    );
    hatBand.position.y = 0.085;

    strawHatGroup.add(hatBrim, hatBrimOut, hatDome, hatDomeOut, hatBand);

    const starOrbitGroup = new THREE.Group();
    const starMeshes: THREE.Mesh[] = [];
    const starGeo = tracker.trackGeo(new THREE.OctahedronGeometry(0.095, 0));
    const starMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      const star = new THREE.Mesh(starGeo, starMat);
      star.position.set(
        Math.cos(a) * 1.24,
        Math.sin(a * 2) * 0.34,
        Math.sin(a) * 1.24
      );
      starOrbitGroup.add(star);
      starMeshes.push(star);
    }

    const coreHitMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(1.08, 12, 10)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    coreHitMesh.userData = { kind: "barrel" };

    coreGroup.add(
      poseBase,
      poseNeck,
      gimbalOuter,
      gimbalInner,
      logOrb,
      needleGroup,
      strawHatGroup,
      starOrbitGroup,
      coreHitMesh
    );

    /* ------------------------------------------------------------------------
       8. 48 OAK STAVE SPLINTERS & IRON HOOP SHARDS + WATER SPRAY BURST CHIPS
       ------------------------------------------------------------------------ */
    const shardGroup = new THREE.Group();
    shardGroup.visible = false;
    barrelRoot.add(shardGroup);

    const shards: OakShardRig[] = [];
    const oakStaveGeo = tracker.trackGeo(new THREE.BoxGeometry(0.18, 0.66, 0.075));
    const ironShardGeo = tracker.trackGeo(new THREE.BoxGeometry(0.32, 0.075, 0.065));
    const oakToneMats = [
      tracker.trackMat(
        new THREE.MeshToonMaterial({ color: 0x9a5b2c, gradientMap: toonGradient })
      ),
      tracker.trackMat(
        new THREE.MeshToonMaterial({ color: 0x7e451e, gradientMap: toonGradient })
      ),
      tracker.trackMat(
        new THREE.MeshToonMaterial({ color: 0xa86634, gradientMap: toonGradient })
      ),
    ];

    for (let i = 0; i < 48; i++) {
      const isIronHoop = i >= 34;
      const ang =
        (i / (isIronHoop ? 14 : 34)) * Math.PI * 2 +
        (isIronHoop ? 0.2 : (i % 3) * 0.14);
      const y = isIronHoop
        ? [-0.76, -0.32, 0.32, 0.76][i % 4]
        : (i / 34 - 0.5) * 1.72;
      const t = THREE.MathUtils.clamp((y + barrelH * 0.5) / barrelH, 0.08, 0.92);
      const r = baseR + Math.sin(t * Math.PI) * 0.22 + (isIronHoop ? 0.04 : 0);

      const mesh = new THREE.Mesh(
        isIronHoop ? ironShardGeo : oakStaveGeo,
        isIronHoop ? ironHoopMat : oakToneMats[i % oakToneMats.length]
      );
      if (!isIronHoop) {
        mesh.scale.set(
          0.75 + (i % 4) * 0.16,
          0.72 + ((i * 3) % 5) * 0.15,
          0.85 + (i % 3) * 0.18
        );
      } else {
        mesh.scale.set(0.95 + (i % 3) * 0.2, 1, 1);
      }

      const homePos = new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r);
      const homeRot = new THREE.Euler(0, ang, 0);
      mesh.position.copy(homePos);
      mesh.rotation.copy(homeRot);
      shardGroup.add(mesh);

      shards.push({
        mesh,
        homePos,
        homeRot,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
      });
    }

    const burstGroup = new THREE.Group();
    scene.add(burstGroup);
    const chipGeo = tracker.trackGeo(new THREE.BoxGeometry(0.13, 0.05, 0.05));
    const sprayDropGeo = tracker.trackGeo(new THREE.IcosahedronGeometry(0.085, 0));
    const sprayDropMat = tracker.trackMat(
      new THREE.MeshToonMaterial({ color: 0xbae6fd, gradientMap: toonGradient })
    );
    const burstChips: BurstChipRig[] = [];
    for (let i = 0; i < 30; i++) {
      const isWater = i % 2 === 0;
      const mesh = new THREE.Mesh(
        isWater ? sprayDropGeo : chipGeo,
        isWater ? sprayDropMat : oakToneMats[i % oakToneMats.length]
      );
      mesh.visible = false;
      burstGroup.add(mesh);
      burstChips.push({
        mesh,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.72,
        active: false,
      });
    }

    const shockSphereMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        wireframe: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const shockSphere = new THREE.Mesh(
      tracker.trackGeo(new THREE.IcosahedronGeometry(1.15, 2)),
      shockSphereMat
    );
    shockSphere.visible = false;
    scene.add(shockSphere);

    const spawnSmashChips = (count: number, boost = 1) => {
      if (reducedMotion) return;
      let spawned = 0;
      for (let i = 0; i < burstChips.length && spawned < count; i++) {
        const c = burstChips[i];
        if (c.active && i < burstChips.length - count) continue;
        const a = (spawned / count) * Math.PI * 2 + Math.random() * 0.45;
        const spd = (2.6 + Math.random() * 2.8) * boost;
        c.active = true;
        c.life = 0;
        c.maxLife = 0.56 + Math.random() * 0.34;
        c.pos.set(
          Math.cos(a) * 0.72,
          barrelRoot.position.y + (Math.random() - 0.5) * 1.1,
          Math.sin(a) * 0.72
        );
        c.vel.set(
          Math.cos(a) * spd,
          (2.4 + Math.random() * 3.1) * boost,
          Math.sin(a) * spd
        );
        c.rotVel.set(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        );
        c.mesh.position.copy(c.pos);
        c.mesh.scale.setScalar(1);
        c.mesh.visible = true;
        spawned++;
      }
    };

    /* ------------------------------------------------------------------------
       9. DYNAMIC ASCENDING COMMENT CARD HELIX (LIVE SYNC ON ADD/REMOVE/CHEER!)
       ------------------------------------------------------------------------ */
    const helixGroup = new THREE.Group();
    scene.add(helixGroup);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let cardRigs: HelixCardRig[] = [];
    let rayTargets: THREE.Object3D[] = [barrelHitMesh, coreHitMesh];
    let lastStructureKey = "";

    const buildHelixCards = (list: PortfolioComment[]) => {
      // Dispose previous card geometries, materials, and textures cleanly
      helixGroup.clear();
      cardsTracker.disposeAll();
      cardsTracker = new ResourceTracker();
      cardRigs = [];
      rayTargets = [barrelHitMesh, coreHitMesh];

      const nCards = Math.max(1, list.length);
      helixSpec = getAdaptiveCommentHelixSpec(nCards, Math.max(1, host.clientWidth));
      if (!selectedRef.current) {
        camRig.dist = helixSpec.baseCamDist;
      }

      const { cardW, cardH, helixR, turns, vSpan } = helixSpec;

      const frontGeo = cardsTracker.trackGeo(
        new THREE.PlaneGeometry(cardW, cardH, 12, 2)
      );
      const fAttr = frontGeo.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < fAttr.count; v++) {
        const vx = fAttr.getX(v);
        fAttr.setZ(v, -0.115 * (vx * vx));
      }
      frontGeo.computeVertexNormals();

      const backGeo = cardsTracker.trackGeo(
        new THREE.PlaneGeometry(cardW, cardH, 12, 2)
      );
      const bAttr = backGeo.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < bAttr.count; v++) {
        const vx = bAttr.getX(v);
        bAttr.setZ(v, 0.115 * (vx * vx));
      }
      backGeo.rotateY(Math.PI);
      backGeo.translate(0, 0, -0.036);
      backGeo.computeVertexNormals();

      const frameGeo = cardsTracker.trackGeo(
        new THREE.PlaneGeometry(cardW + 0.095, cardH + 0.095, 12, 2)
      );
      const frAttr = frameGeo.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < frAttr.count; v++) {
        const vx = frAttr.getX(v);
        frAttr.setZ(v, -0.115 * (vx * vx) - 0.018);
      }
      frameGeo.computeVertexNormals();

      list.forEach((comment, idx) => {
        const frac = nCards <= 1 ? 0.5 : idx / (nCards - 1);
        const baseAngle = (idx / nCards) * Math.PI * 2 * turns;
        const baseY = nCards <= 1 ? 0.2 : (frac - 0.5) * vSpan + 0.15;

        const g = new THREE.Group();
        g.position.set(
          Math.sin(baseAngle) * helixR,
          baseY,
          Math.cos(baseAngle) * helixR
        );
        g.lookAt(0, baseY * 0.45, 0);
        g.rotateY(Math.PI);
        helixGroup.add(g);

        const cheersCount = getCheersRef.current(comment);
        const frontTex = createCommentCardFrontTexture(
          comment,
          cheersCount,
          maxAniso,
          cardsTracker
        );
        const backTex = createCommentCardBackTexture(
          comment,
          idx,
          maxAniso,
          cardsTracker
        );

        const frontMat = cardsTracker.trackMat(
          new THREE.MeshBasicMaterial({
            map: frontTex,
            side: THREE.FrontSide,
            transparent: false,
            opacity: 1,
          })
        );
        const backMat = cardsTracker.trackMat(
          new THREE.MeshBasicMaterial({
            map: backTex,
            side: THREE.FrontSide,
            transparent: false,
            opacity: 1,
          })
        );
        const trimMat = cardsTracker.trackMat(
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(
              comment.isUserPost ? "#FDE047" : comment.accentHex
            ),
            side: THREE.DoubleSide,
            transparent: false,
            opacity: 1,
          })
        );

        const frontMesh = new THREE.Mesh(frontGeo, frontMat);
        frontMesh.renderOrder = 3;
        const backMesh = new THREE.Mesh(backGeo, backMat);
        backMesh.renderOrder = 3;
        const frameMesh = new THREE.Mesh(frameGeo, trimMat);
        frameMesh.renderOrder = 2;
        frameMesh.userData = {
          kind: "card",
          commentId: comment.id,
          rigIndex: idx,
        };

        g.add(frontMesh, backMesh, frameMesh);
        rayTargets.push(frameMesh);

        cardRigs.push({
          comment,
          cheersCount,
          index: idx,
          baseAngle,
          baseY,
          group: g,
          frontMat,
          backMat,
          trimMat,
          frontTex,
          vel: new THREE.Vector3(),
          rotVel: new THREE.Vector3(),
          hoverAmt: 0,
          clearFade: 0,
        });
      });

      if (zeroGRef.current) {
        cardRigs.forEach((rig) => {
          rig.vel.set(
            (Math.random() - 0.5) * 1.2,
            0.45 + Math.random() * 0.9,
            (Math.random() - 0.5) * 1.2
          );
          rig.rotVel.set(
            (Math.random() - 0.5) * 0.32,
            (Math.random() - 0.5) * 0.36,
            (Math.random() - 0.5) * 0.22
          );
        });
      }
    };

    const syncCards = (list: PortfolioComment[]) => {
      const nextStructureKey = list.map((c) => c.id).join("|");
      if (nextStructureKey !== lastStructureKey) {
        lastStructureKey = nextStructureKey;
        buildHelixCards(list);
        return;
      }
      // In-place live CanvasTexture refresh when only cheers counts change (zero flicker!)
      for (let i = 0; i < cardRigs.length; i++) {
        const rig = cardRigs[i];
        const nextComment = list[i];
        if (!nextComment) continue;
        const nextCheers = getCheersRef.current(nextComment);
        if (rig.cheersCount !== nextCheers) {
          const oldTex = rig.frontTex;
          const freshTex = createCommentCardFrontTexture(
            nextComment,
            nextCheers,
            maxAniso
          );
          rig.frontMat.map = freshTex;
          rig.frontMat.needsUpdate = true;
          rig.frontTex = freshTex;
          rig.cheersCount = nextCheers;
          rig.comment = nextComment;
          cardsTracker.trackTex(freshTex);
          oldTex.dispose();
        }
      }
    };

    syncCards(commentsRef.current);

    /* ------------------------------------------------------------------------
       10. INTERACTION: RAYCAST, 5-STAGE HAKI TREASURE BREAK & ZERO-G UPDRAFT
       ------------------------------------------------------------------------ */
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2(99, 99);
    const pointerWorld = new THREE.Vector3();
    const tmpWorldPos = new THREE.Vector3();
    const tmpToCard = new THREE.Vector3();
    const tmpLookTarget = new THREE.Vector3();
    const tmpFogTarget = new THREE.Color();
    const tmpCloudTarget = new THREE.Color();

    const cFogSunLight = new THREE.Color(0x6bbce8);
    const cFogStormLight = new THREE.Color(0x1b3058);
    const cFogSunDark = new THREE.Color(0x1e0e3c);
    const cFogStormDark = new THREE.Color(0x0b061d);

    const cCloudSunLight = new THREE.Color(0xfffdf6);
    const cCloudStormLight = new THREE.Color(0x475c82);
    const cCloudSunDark = new THREE.Color(0x6b4799);
    const cCloudStormDark = new THREE.Color(0x24173d);

    const cOutlineLight = new THREE.Color(0x160d29);
    const cOutlineDark = new THREE.Color(0x07040e);

    const cHemiSkySun = new THREE.Color(0xdbeeff);
    const cHemiSkyStorm = new THREE.Color(0x6b88b8);
    const cHemiSkyDark = new THREE.Color(0x7c5bc4);
    const cHemiGndLight = new THREE.Color(0x0e5e7d);
    const cHemiGndDark = new THREE.Color(0x1a0e38);
    const tmpColorA = new THREE.Color();
    const tmpColorB = new THREE.Color();

    let cachedRect = renderer.domElement.getBoundingClientRect();
    let lastRaycastMs = 0;
    let autoReassembleTid: number | null = null;

    let helixRotY = 0.32;
    let helixSpinVel = 0.1;
    let isDragging = false;
    let dragDist = 0;
    let lastX = 0;
    let lastY = 0;
    let shatteredNow = false;
    let shatterElapsed = 0;
    let hoveredCardIdNow: string | null = null;
    let dawnVal = seaStateRef.current === "sunlit" ? 1 : 0;
    let darkVal = isDarkRef.current ? 1 : 0;
    let funnelSurge = 0;

    const triggerTreasureBreak = () => {
      shatteredNow = true;
      shatterElapsed = 0;
      intactBarrel.visible = false;
      shardGroup.visible = true;
      coreGroup.visible = true;
      coreGroup.scale.setScalar(0.01);
      funnelSurge = 1.0;

      spawnSmashChips(26, 1.35);

      if (!reducedMotion) {
        setImpactCut(true);
        setDonFlash(true);
        timersRef.current.push(
          window.setTimeout(() => setImpactCut(false), 90),
          window.setTimeout(() => setDonFlash(false), 680)
        );

        shockSphere.visible = true;
        shockSphere.scale.setScalar(0.85);
        shockSphereMat.opacity = 0.9;
        shockSphereMat.color.setHex(isDarkRef.current ? 0xc084fc : 0x7dd3fc);
        gsap.killTweensOf(shockSphere.scale);
        gsap.killTweensOf(shockSphereMat);
        gsap.to(shockSphere.scale, {
          x: 6.8,
          y: 6.8,
          z: 6.8,
          duration: 0.78,
          ease: "power3.out",
        });
        gsap.to(shockSphereMat, {
          opacity: 0,
          duration: 0.78,
          ease: "power2.out",
          onComplete: () => {
            shockSphere.visible = false;
          },
        });

        camRig.shake = 0.32;
        gsap
          .timeline()
          .to(camRig, { fov: 54, duration: 0.11, ease: "power2.out" })
          .to(camRig, { fov: 43, duration: 0.65, ease: "power3.out" });
      }

      gsap.to(coreGroup.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.72,
        ease: "elastic.out(1, 0.46)",
      });

      shards.forEach((s) => {
        s.mesh.position.copy(s.homePos);
        s.mesh.rotation.copy(s.homeRot);
        const dir = s.homePos.clone().normalize();
        const speed = 3.8 + Math.random() * 4.8;
        s.vel.copy(dir).multiplyScalar(speed);
        s.vel.y += 0.9 + Math.random() * 2.6;
        s.rotVel.set(
          (Math.random() - 0.5) * 11,
          (Math.random() - 0.5) * 11,
          (Math.random() - 0.5) * 11
        );
      });

      if (sfxRef.current) barrelOathAudio.playGrandLineClimax();
      if (autoReassembleTid !== null) window.clearTimeout(autoReassembleTid);
      autoReassembleTid = window.setTimeout(() => {
        autoReassembleTid = null;
        reassembleBarrel();
      }, 3800);
      timersRef.current.push(autoReassembleTid);
    };

    const reassembleBarrel = () => {
      if (autoReassembleTid !== null) {
        window.clearTimeout(autoReassembleTid);
        autoReassembleTid = null;
      }
      if (!shatteredNow) {
        setCrackStage(0);
        crackGroups.forEach((cg) => {
          cg.visible = false;
        });
        return;
      }
      shatteredNow = false;
      setCrackStage(0);
      crackGroups.forEach((cg) => {
        cg.visible = false;
      });
      funnelSurge = 0.55;

      const tl = gsap.timeline({
        onComplete: () => {
          shardGroup.visible = false;
          coreGroup.visible = false;
          intactBarrel.visible = true;
          gsap.fromTo(
            intactBarrel.scale,
            { x: 1.16, y: 0.84, z: 1.16 },
            { x: 1, y: 1, z: 1, duration: 0.48, ease: "elastic.out(1, 0.44)" }
          );
        },
      });
      tl.to(coreGroup.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.28 }, 0);
      shards.forEach((s, i) => {
        tl.to(
          s.mesh.position,
          {
            x: s.homePos.x,
            y: s.homePos.y,
            z: s.homePos.z,
            duration: 0.66,
            ease: "power3.inOut",
          },
          (i % 12) * 0.014
        );
        tl.to(
          s.mesh.rotation,
          {
            x: s.homeRot.x,
            y: s.homeRot.y,
            z: s.homeRot.z,
            duration: 0.66,
            ease: "power3.inOut",
          },
          (i % 12) * 0.014
        );
      });
      if (sfxRef.current) barrelOathAudio.playBarrelStomp(1.18);
    };

    const hitBarrel = () => {
      if (shatteredNow) {
        reassembleBarrel();
        return;
      }
      const next = Math.min(5, crackRef.current + 1);
      setCrackStage(next);

      if (next < 5) {
        for (let i = 0; i < crackGroups.length; i++) {
          crackGroups[i].visible = i < next;
        }
        funnelSurge = Math.max(funnelSurge, 0.35 + next * 0.09);
        camRig.shake = 0.09 + next * 0.03;
        spawnSmashChips(10 + next * 3, 0.85 + next * 0.12);
        if (sfxRef.current) barrelOathAudio.playBarrelStomp(0.86 + next * 0.11);

        gsap.killTweensOf(intactBarrel.scale);
        gsap
          .timeline()
          .to(intactBarrel.scale, {
            x: 1.18,
            y: 0.81,
            z: 1.18,
            duration: 0.075,
            ease: "power2.out",
          })
          .to(intactBarrel.scale, {
            x: 1,
            y: 1,
            z: 1,
            duration: 0.46,
            ease: "elastic.out(1, 0.42)",
          });
      } else {
        triggerTreasureBreak();
      }
    };

    const focusCard = (commentId: string | null) => {
      gsap.killTweensOf(camRig);
      if (!commentId) {
        gsap.to(camRig, {
          panX: 0,
          targetY: 0.15,
          dist: helixSpec.baseCamDist,
          duration: 0.72,
          ease: "power3.out",
        });
        return;
      }
      const rig = cardRigs.find((r) => r.comment.id === commentId);
      if (!rig) return;
      const desiredRot = -rig.baseAngle;
      let delta = (desiredRot - helixRotY) % (Math.PI * 2);
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;

      const tweenObj = { r: helixRotY };
      gsap.to(tweenObj, {
        r: helixRotY + delta,
        duration: 0.82,
        ease: "power3.out",
        onUpdate: () => {
          helixRotY = tweenObj.r;
        },
      });
      gsap.to(camRig, {
        panX: host.clientWidth >= 1024 ? 1.55 : 0,
        targetY: zeroGRef.current ? 0.3 : rig.baseY,
        dist: helixSpec.baseCamDist - 1.15,
        duration: 0.82,
        ease: "power3.out",
      });
    };

    const toggleZeroG = (next: boolean) => {
      funnelSurge = 0.65;
      if (next) {
        spawnSmashChips(18, 1.15);
        cardRigs.forEach((rig) => {
          rig.vel.set(
            (Math.random() - 0.5) * 1.4,
            0.55 + Math.random() * 1.1,
            (Math.random() - 0.5) * 1.3
          );
          rig.rotVel.set(
            (Math.random() - 0.5) * 0.36,
            (Math.random() - 0.5) * 0.4,
            (Math.random() - 0.5) * 0.26
          );
        });
      } else {
        cardRigs.forEach((rig) => {
          rig.vel.set(0, 0, 0);
          rig.rotVel.set(0, 0, 0);
        });
      }
    };

    const celebrateLaunch = (commentId: string) => {
      funnelSurge = 1.0;
      spawnSmashChips(24, 1.3);
      focusCard(commentId);
      if (sfxRef.current) barrelOathAudio.playGrandLineClimax();
    };

    const resetStream = () => {
      toggleZeroG(false);
      reassembleBarrel();
      gsap.killTweensOf(camRig);
      gsap.to(camRig, {
        pitch: 0.14,
        panX: 0,
        targetY: 0.15,
        dist: helixSpec.baseCamDist,
        fov: 43,
        duration: 0.72,
        ease: "power3.out",
      });
      helixSpinVel = 0.22;
      funnelSurge = 0.4;
    };

    actionsRef.current = {
      syncCards,
      focusCard,
      hitBarrel,
      reassembleBarrel,
      toggleZeroG,
      triggerStormFlash: () => {
        if (!reducedMotion) storm.triggerLightning();
      },
      celebrateLaunch,
      resetStream,
    };

    const domEl = renderer.domElement;
    // Allow natural vertical page scroll on touch & NEVER capture vertical mouse wheel!
    domEl.style.touchAction = "pan-y";

    const updateNDC = (e: PointerEvent) => {
      pointerNDC.x =
        ((e.clientX - cachedRect.left) / Math.max(1, cachedRect.width)) * 2 - 1;
      pointerNDC.y =
        -((e.clientY - cachedRect.top) / Math.max(1, cachedRect.height)) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      cachedRect = domEl.getBoundingClientRect();
      isDragging = true;
      dragDist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      helixSpinVel = 0;
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNDC(e);
      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        dragDist += Math.hypot(dx, dy);
        helixRotY += dx * 0.0082;
        helixSpinVel = dx * 0.14;
        // Subtle pitch tilt only when dragging horizontally or deliberately on desktop
        if (e.pointerType !== "touch") {
          camRig.pitch = THREE.MathUtils.clamp(
            camRig.pitch + dy * 0.0036,
            -0.2,
            0.42
          );
        }
        lastX = e.clientX;
        lastY = e.clientY;
        return;
      }

      const nowMs = performance.now();
      if (nowMs - lastRaycastMs < 32) return;
      lastRaycastMs = nowMs;

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(rayTargets, false);
      const pickHit = () => {
        const top = hits[0]?.object;
        if (!top) return undefined;
        if (top.userData.kind === "card") {
          const rigIdx = Number(top.userData.rigIndex);
          const rig = cardRigs[rigIdx];
          if (rig && rig.clearFade > 0.45) {
            const barrelBehind = hits.find(
              (h) => h.object.userData.kind === "barrel"
            );
            if (barrelBehind) return barrelBehind.object;
          }
        }
        return top;
      };
      const first = pickHit();
      if (first?.userData.kind === "card") {
        const cid = String(first.userData.commentId);
        if (hoveredCardIdNow !== cid) {
          hoveredCardIdNow = cid;
          setHoveredId(cid);
          setHoveredBarrel(false);
          domEl.style.cursor = "pointer";
          const targetCmt = commentsRef.current.find((c) => c.id === cid);
          if (targetCmt) {
            hoverReadoutRef.current?.(
              `KNOCK-UP NOTE · ${targetCmt.author.toUpperCase()}`
            );
          }
        }
      } else if (first?.userData.kind === "barrel") {
        if (hoveredCardIdNow !== null) {
          hoveredCardIdNow = null;
          setHoveredId(null);
        }
        setHoveredBarrel(true);
        domEl.style.cursor = "pointer";
        hoverReadoutRef.current?.("OAK BARREL · HAKI TREASURE BREAK");
      } else {
        if (hoveredCardIdNow !== null) {
          hoveredCardIdNow = null;
          setHoveredId(null);
        }
        setHoveredBarrel(false);
        domEl.style.cursor = "grab";
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        domEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (dragDist < 8) {
        updateNDC(e);
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(rayTargets, false);
        let first = hits[0]?.object;
        if (first?.userData.kind === "card") {
          const rigIdx = Number(first.userData.rigIndex);
          const rig = cardRigs[rigIdx];
          if (rig && rig.clearFade > 0.45) {
            const barrelBehind = hits.find(
              (h) => h.object.userData.kind === "barrel"
            );
            if (barrelBehind) first = barrelBehind.object;
          }
        }
        if (first?.userData.kind === "barrel") {
          hitBarrel();
        } else if (first?.userData.kind === "card") {
          const cid = String(first.userData.commentId);
          setSelectedId(cid);
          focusCard(cid);
          if (sfxRef.current) barrelOathAudio.playBarrelStomp(1.1);
        } else if (zeroGRef.current) {
          // Clicking open sea/sky in Zero-G Adrift fires an upward Ocean Updraft Pulse!
          funnelSurge = 0.9;
          spawnSmashChips(18, 1.2);
          cardRigs.forEach((rig) => {
            tmpToCard.copy(rig.group.position).normalize();
            rig.vel.addScaledVector(tmpToCard, 1.15);
            rig.vel.y += 1.45 + Math.random() * 0.55;
          });
          if (sfxRef.current) barrelOathAudio.playBarrelStomp(1.36);
        }
      }
    };

    const onPointerLeave = () => {
      pointerNDC.set(99, 99);
      if (hoveredCardIdNow !== null) {
        hoveredCardIdNow = null;
        setHoveredId(null);
      }
      setHoveredBarrel(false);
    };

    domEl.addEventListener("pointerdown", onPointerDown);
    domEl.addEventListener("pointermove", onPointerMove);
    domEl.addEventListener("pointerup", onPointerUp);
    domEl.addEventListener("pointercancel", onPointerUp);
    domEl.addEventListener("pointerleave", onPointerLeave);

    let contextLost = false;
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    const onContextRestored = () => {
      contextLost = false;
      if (inView && !document.hidden && !rafId) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };
    domEl.addEventListener("webglcontextlost", onContextLost);
    domEl.addEventListener("webglcontextrestored", onContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      const nw = Math.max(1, host.clientWidth);
      const nh = Math.max(1, host.clientHeight);
      helixSpec = getAdaptiveCommentHelixSpec(
        Math.max(1, commentsRef.current.length),
        nw
      );
      if (!selectedRef.current) {
        camRig.dist = helixSpec.baseCamDist;
      }
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      cachedRect = domEl.getBoundingClientRect();
    });
    resizeObserver.observe(host);

    let rafId = 0;
    let inView = true;
    let lastNow = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      if (!inView || document.hidden || contextLost) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      if (Math.abs(camera.fov - camRig.fov) > 0.05) {
        camera.fov = camRig.fov;
        camera.updateProjectionMatrix();
      }

      const targetDawn = seaStateRef.current === "sunlit" ? 1 : 0;
      const targetDark = isDarkRef.current ? 1 : 0;
      const lerpAmt = 1 - Math.exp(-3.4 * dt);
      dawnVal += (targetDawn - dawnVal) * lerpAmt;
      darkVal += (targetDark - darkVal) * lerpAmt;
      funnelSurge *= Math.exp(-3.2 * dt);

      const flash = storm.update(elapsed, dt, dawnVal, darkVal, reducedMotion);

      sky.uniforms.uFlash.value = flash;
      sky.update(elapsed, dt, dawnVal, darkVal, reducedMotion);

      tmpColorA.lerpColors(cFogStormLight, cFogSunLight, dawnVal);
      tmpColorB.lerpColors(cFogStormDark, cFogSunDark, dawnVal);
      tmpFogTarget.lerpColors(tmpColorA, tmpColorB, darkVal);
      fog.color.copy(tmpFogTarget);
      fog.density = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.0195, 0.013, dawnVal),
        THREE.MathUtils.lerp(0.0215, 0.015, dawnVal),
        darkVal
      );

      ocean.uniforms.uTime.value = elapsed;
      ocean.uniforms.uAmp.value =
        THREE.MathUtils.lerp(1.12, 0.64, dawnVal) + funnelSurge * 0.35;
      ocean.uniforms.uDawn.value = dawnVal;
      ocean.uniforms.uDark.value = darkVal;
      ocean.uniforms.uFlash.value = flash;
      ocean.uniforms.uFogColor.value.copy(fog.color);
      ocean.uniforms.uFogDensity.value = fog.density;

      tmpColorA.lerpColors(cHemiSkyStorm, cHemiSkySun, dawnVal);
      hemiLight.color.lerpColors(tmpColorA, cHemiSkyDark, darkVal * 0.85);
      hemiLight.groundColor.lerpColors(cHemiGndLight, cHemiGndDark, darkVal);
      hemiLight.intensity =
        THREE.MathUtils.lerp(0.92, 1.24, dawnVal) + flash * 0.65;
      sunLight.intensity =
        THREE.MathUtils.lerp(0.95, 1.75, dawnVal) * (1 - darkVal * 0.25) +
        flash * 0.9;
      vortexBounceLight.color.setHex(darkVal > 0.5 ? 0x818cf8 : 0x38bdf8);
      vortexBounceLight.intensity =
        3.2 + funnelSurge * 3.5 + Math.sin(elapsed * 4.2) * 0.45;
      treasureLight.intensity = shatteredNow
        ? 4.6 + Math.sin(elapsed * 6.0) * 0.7
        : 0.4 + crackRef.current * 0.75;

      inkOutlineMat.color.lerpColors(cOutlineLight, cOutlineDark, darkVal);

      funnelUniforms.uTime.value = reducedMotion ? 0 : elapsed;
      funnelUniforms.uDawn.value = dawnVal;
      funnelUniforms.uDark.value = darkVal;
      funnelUniforms.uFlash.value = flash;
      funnelUniforms.uSurge.value = funnelSurge;

      // Update Upward Rising Water Spray & Sparkling Foam Particles
      sprayMat.color.setHex(darkVal > 0.5 ? 0xc4b5fd : 0xe0f7ff);
      sprayMat.opacity = 0.64 + funnelSurge * 0.26;
      if (!reducedMotion) {
        const sAttr = sprayGeo.attributes.position as THREE.BufferAttribute;
        const arr = sAttr.array as Float32Array;
        const surgeBoost = 1 + funnelSurge * 1.45;
        for (let i = 0; i < sprayCount; i++) {
          const idx = i * 3;
          let y = arr[idx + 1] + spraySpeeds[i] * surgeBoost * dt;
          if (y > 4.75) {
            y = -3.05;
            sprayAngles[i] = Math.random() * Math.PI * 2;
          }
          sprayAngles[i] += (1.15 + funnelSurge * 0.9) * dt;
          const normY = THREE.MathUtils.clamp((y + 3.05) / 7.8, 0, 1);
          const r =
            sampleFunnelRadius(normY) +
            sprayRadii[i] +
            Math.sin(elapsed * 3.0 + i) * 0.1;
          arr[idx] = Math.cos(sprayAngles[i]) * r;
          arr[idx + 1] = y;
          arr[idx + 2] = Math.sin(sprayAngles[i]) * r;
        }
        sAttr.needsUpdate = true;
      }

      // Sky Island Clouds
      tmpColorA.lerpColors(cCloudStormLight, cCloudSunLight, dawnVal);
      tmpColorB.lerpColors(cCloudStormDark, cCloudSunDark, dawnVal);
      tmpCloudTarget.lerpColors(tmpColorA, tmpColorB, darkVal);
      cloudMat.color.copy(tmpCloudTarget);
      if (!reducedMotion) {
        skyCloudsGroup.rotation.y += 0.014 * dt;
      }

      // Dark Mode 3D Circling Abyssal Sea Kings
      seaKingsGroup.visible = darkVal > 0.08;
      if (seaKingsGroup.visible) {
        seaKings.forEach((sk) => {
          const headAngle =
            sk.phase + (reducedMotion ? 0 : elapsed * sk.speed);
          const dirSign = sk.speed >= 0 ? 1 : -1;
          const headY =
            sk.baseY + Math.sin(elapsed * 2.2 + sk.phase) * 0.28;
          sk.head.position.set(
            Math.cos(headAngle) * sk.orbitR,
            headY,
            Math.sin(headAngle) * sk.orbitR
          );
          const aheadA = headAngle + dirSign * 0.12;
          tmpLookTarget.set(
            Math.cos(aheadA) * sk.orbitR,
            headY,
            Math.sin(aheadA) * sk.orbitR
          );
          sk.head.lookAt(tmpLookTarget);

          for (let s = 0; s < sk.segments.length; s++) {
            const seg = sk.segments[s];
            const segAngle = headAngle - dirSign * (s + 1) * 0.095;
            const waveBob =
              Math.sin(elapsed * 2.8 + sk.phase - s * 0.72) * 0.34;
            const radWiggle = Math.cos(elapsed * 2.4 - s * 0.65) * 0.22;
            const sr = sk.orbitR + radWiggle;
            seg.position.set(
              Math.cos(segAngle) * sr,
              sk.baseY - 0.06 + waveBob,
              Math.sin(segAngle) * sr
            );
            seg.rotation.y = -segAngle;
          }
        });
      }

      // Clamped Pointer NDC so the central Oak Barrel never tilts awkwardly before pointer entry
      const safePtrX = Math.abs(pointerNDC.x) <= 1 ? pointerNDC.x : 0;
      const safePtrY = Math.abs(pointerNDC.y) <= 1 ? pointerNDC.y : 0;

      if (!reducedMotion) {
        const waveIntensity = THREE.MathUtils.lerp(1.25, 0.85, dawnVal);
        barrelRoot.position.y =
          Math.sin(elapsed * 1.9) * 0.19 * waveIntensity + funnelSurge * 0.22;
        barrelRoot.rotation.y += (shatteredNow ? 0.72 : 0.34) * dt;
        barrelRoot.rotation.x = THREE.MathUtils.lerp(
          barrelRoot.rotation.x,
          safePtrY * 0.14 + Math.cos(elapsed * 1.4) * 0.06 * waveIntensity,
          1 - Math.exp(-5 * dt)
        );
        barrelRoot.rotation.z = THREE.MathUtils.lerp(
          barrelRoot.rotation.z,
          -safePtrX * 0.12 + Math.sin(elapsed * 1.6) * 0.08 * waveIntensity,
          1 - Math.exp(-5 * dt)
        );
      }

      if (shatteredNow) {
        shatterElapsed += dt;
        const slowMo = shatterElapsed < 0.36 ? 1 : 0.24;
        shards.forEach((s) => {
          s.mesh.position.addScaledVector(s.vel, dt * slowMo);
          s.vel.multiplyScalar(Math.exp(-1.05 * dt));
          s.mesh.rotation.x += s.rotVel.x * dt * slowMo;
          s.mesh.rotation.y += s.rotVel.y * dt * slowMo;
          s.mesh.rotation.z += s.rotVel.z * dt * slowMo;
        });
        coreGroup.rotation.y += 1.75 * dt;
        gimbalOuter.rotation.x += 1.4 * dt;
        gimbalInner.rotation.z -= 1.85 * dt;
        needleGroup.rotation.y =
          -coreGroup.rotation.y + Math.sin(elapsed * 4) * 0.08;
        starOrbitGroup.rotation.y -= 2.4 * dt;
        starMeshes.forEach((st, idx) => {
          const twinkle = 0.72 + Math.sin(elapsed * 7.5 + idx * 1.4) * 0.42;
          st.scale.setScalar(twinkle);
        });
      }

      for (let i = 0; i < burstChips.length; i++) {
        const c = burstChips[i];
        if (!c.active) continue;
        c.life += dt;
        if (c.life >= c.maxLife) {
          c.active = false;
          c.mesh.visible = false;
          continue;
        }
        c.vel.y -= 11.5 * dt;
        c.pos.addScaledVector(c.vel, dt);
        c.mesh.position.copy(c.pos);
        c.mesh.rotation.x += c.rotVel.x * dt;
        c.mesh.rotation.y += c.rotVel.y * dt;
        c.mesh.rotation.z += c.rotVel.z * dt;
        const rem = 1 - c.life / c.maxLife;
        c.mesh.scale.setScalar(Math.max(0.05, rem * 1.1));
      }

      if (!isDragging && !selectedRef.current && !reducedMotion) {
        helixRotY += (0.115 + helixSpinVel) * dt;
        helixSpinVel *= Math.exp(-3.4 * dt);
      } else if (!isDragging) {
        helixSpinVel *= Math.exp(-6 * dt);
      }
      helixGroup.rotation.y = helixRotY;

      pointerWorld.set(safePtrX * 5.2, safePtrY * 3.2, 2.2);

      // Update Curved 3D Comment Cards along the Knock-Up Stream Helix
      cardRigs.forEach((rig) => {
        const isHov = rig.comment.id === hoveredCardIdNow;
        const isSel = rig.comment.id === selectedRef.current;
        rig.hoverAmt +=
          ((isHov || isSel ? 1 : 0) - rig.hoverAmt) * (1 - Math.exp(-10 * dt));

        if (zeroGRef.current && !reducedMotion) {
          if (isSel) {
            rig.vel.multiplyScalar(Math.exp(-8 * dt));
            const targetLocalX = Math.sin(-helixRotY) * 4.25;
            const targetLocalZ = Math.cos(-helixRotY) * 4.25;
            rig.group.position.x = THREE.MathUtils.lerp(
              rig.group.position.x,
              targetLocalX,
              1 - Math.exp(-5.5 * dt)
            );
            rig.group.position.y = THREE.MathUtils.lerp(
              rig.group.position.y,
              0.3,
              1 - Math.exp(-5.5 * dt)
            );
            rig.group.position.z = THREE.MathUtils.lerp(
              rig.group.position.z,
              targetLocalZ,
              1 - Math.exp(-5.5 * dt)
            );
            rig.group.lookAt(camera.position);
          } else if (isHov) {
            rig.vel.multiplyScalar(Math.exp(-6.5 * dt));
            rig.group.lookAt(camera.position);
          } else {
            rig.vel.y += Math.sin(elapsed * 1.4 + rig.index) * 0.25 * dt;
            rig.group.position.addScaledVector(rig.vel, dt);
            rig.group.rotation.x += rig.rotVel.x * dt;
            rig.group.rotation.y += rig.rotVel.y * dt;
            rig.group.rotation.z += rig.rotVel.z * dt;
          }

          const radialXZ = Math.hypot(
            rig.group.position.x,
            rig.group.position.z
          );
          if (radialXZ > helixSpec.helixR + 1.35) {
            rig.vel.x -= rig.group.position.x * 0.36 * dt;
            rig.vel.z -= rig.group.position.z * 0.36 * dt;
          } else if (radialXZ < 2.8 && radialXZ > 0.01) {
            rig.vel.x += (rig.group.position.x / radialXZ) * 1.45 * dt;
            rig.vel.z += (rig.group.position.z / radialXZ) * 1.45 * dt;
          }
          if (rig.group.position.y < -1.45) {
            rig.vel.y += 2.2 * dt;
          } else if (rig.group.position.y > 3.55) {
            rig.vel.y -= 1.8 * dt;
          }

          if (!isHov && !isSel && Math.abs(pointerNDC.x) <= 1) {
            tmpToCard.copy(rig.group.position).sub(pointerWorld);
            const pd = tmpToCard.length();
            if (pd < 2.25 && pd > 0.01) {
              rig.vel.addScaledVector(tmpToCard.divideScalar(pd), 1.55 * dt);
            }
          }
          rig.vel.multiplyScalar(Math.exp(-0.28 * dt));
          rig.vel.clampLength(0, 2.6);
        } else {
          const bob = reducedMotion
            ? 0
            : Math.sin(elapsed * 1.45 + rig.index * 0.95) * 0.1;
          const shatterSpread = shatteredNow ? 1.35 : 0;
          const rNow = helixSpec.helixR + shatterSpread + rig.hoverAmt * 0.42;
          const tx = Math.sin(rig.baseAngle) * rNow;
          const tz = Math.cos(rig.baseAngle) * rNow;
          rig.group.position.x = THREE.MathUtils.lerp(
            rig.group.position.x,
            tx,
            1 - Math.exp(-7 * dt)
          );
          rig.group.position.y = THREE.MathUtils.lerp(
            rig.group.position.y,
            rig.baseY + bob + rig.hoverAmt * 0.18,
            1 - Math.exp(-7 * dt)
          );
          rig.group.position.z = THREE.MathUtils.lerp(
            rig.group.position.z,
            tz,
            1 - Math.exp(-7 * dt)
          );
          rig.group.lookAt(0, rig.baseY * 0.45, 0);
          rig.group.rotateY(Math.PI);
        }

        // Front-center sightline parting so the Oak Barrel & Treasure Core shine clearly
        rig.group.getWorldPosition(tmpWorldPos);
        const blocksBarrelCenter =
          !isSel &&
          !isHov &&
          tmpWorldPos.z > 1.8 &&
          Math.abs(tmpWorldPos.x - camRig.panX) < (shatteredNow ? 2.7 : 2.1) &&
          Math.abs(tmpWorldPos.y) < (shatteredNow ? 2.2 : 1.9);
        rig.clearFade +=
          ((blocksBarrelCenter ? 1 : 0) - rig.clearFade) *
          (1 - Math.exp(-9 * dt));
        const op = THREE.MathUtils.lerp(
          1,
          shatteredNow ? 0.16 : 0.22,
          rig.clearFade
        );
        const needTrans = op < 0.985;
        if (rig.frontMat.transparent !== needTrans) {
          rig.frontMat.transparent = needTrans;
          rig.backMat.transparent = needTrans;
          rig.trimMat.transparent = needTrans;
        }
        rig.frontMat.opacity = op;
        rig.backMat.opacity = op;
        rig.trimMat.opacity = op;

        rig.group.scale.setScalar(1 + rig.hoverAmt * 0.12);
      });

      camRig.shake *= Math.exp(-9 * dt);
      const sx =
        camRig.shake > 0.004 ? (Math.random() - 0.5) * camRig.shake : 0;
      const sy =
        camRig.shake > 0.004 ? (Math.random() - 0.5) * camRig.shake : 0;

      camera.position.set(
        camRig.panX + sx,
        camRig.targetY + Math.sin(camRig.pitch) * camRig.dist + sy,
        Math.cos(camRig.pitch) * camRig.dist
      );
      camera.lookAt(camRig.panX, camRig.targetY, 0);

      renderer.render(scene, camera);
    };

    const resumeIfReady = () => {
      if (inView && !document.hidden && !contextLost && !rafId) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else {
        resumeIfReady();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const io = new IntersectionObserver(
      (entries) => {
        inView = Boolean(entries[0]?.isIntersecting);
        if (inView) {
          resumeIfReady();
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    rafId = requestAnimationFrame(animate);

    return () => {
      actionsRef.current = null;
      cancelAnimationFrame(rafId);
      io.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      domEl.removeEventListener("pointerdown", onPointerDown);
      domEl.removeEventListener("pointermove", onPointerMove);
      domEl.removeEventListener("pointerup", onPointerUp);
      domEl.removeEventListener("pointercancel", onPointerUp);
      domEl.removeEventListener("pointerleave", onPointerLeave);
      domEl.removeEventListener("webglcontextlost", onContextLost);
      domEl.removeEventListener("webglcontextrestored", onContextRestored);
      gsap.killTweensOf(camRig);
      gsap.killTweensOf(intactBarrel.scale);
      gsap.killTweensOf(coreGroup.scale);
      gsap.killTweensOf(shockSphere.scale);
      gsap.killTweensOf(shockSphereMat);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      cardsTracker.disposeAll();
      tracker.disposeAll();
      scene.clear();
      renderer.dispose();
      if (domEl.parentNode === host) host.removeChild(domEl);
    };
  }, []);

  // Dynamically sync comment additions, deletions, and live cheer counts into the 3D scene
  useEffect(() => {
    actionsRef.current?.syncCards(comments);
  }, [comments, cardsSyncSignature]);

  // Auto-focus & celebrate newly submitted visitor comments!
  const lastCelebratedIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!latestPostedId) return;
    if (lastCelebratedIdRef.current === latestPostedId) return;
    if (!comments.some((c) => c.id === latestPostedId)) return;

    lastCelebratedIdRef.current = latestPostedId;
    setSelectedId(latestPostedId);
    setLaunchStamp(true);
    const tid = window.setTimeout(() => setLaunchStamp(false), 1850);
    timersRef.current.push(tid);
    actionsRef.current?.celebrateLaunch(latestPostedId);
    onClearLatestPosted?.();
  }, [latestPostedId, comments, onClearLatestPosted]);

  const integrityPct = Math.max(0, 100 - crackStage * 20);
  const isStorm = seaState === "storm";

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Grand Line Knock-Up Stream Helix Comments Showcase"
      className={`relative h-full w-full overflow-hidden rounded-[26px] border-[3px] border-border-ink shadow-[8px_9px_0_var(--color-shadow-cel)] ${
        impactCut ? "invert contrast-150" : ""
      } ${
        isDark
          ? "bg-[#0D0720] text-white"
          : isStorm
            ? "bg-[#15284A] text-white"
            : "bg-[#1972A4] text-white"
      }`}
    >
      {/* Top & Bottom Contrast Vignettes (Pure Linear Gradients — ZERO backdrop-blur!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24"
        style={{
          background:
            "linear-gradient(180deg, rgba(8,10,24,0.72) 0%, rgba(8,10,24,0.22) 60%, transparent 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-28"
        style={{
          background:
            "linear-gradient(0deg, rgba(6,10,24,0.86) 0%, rgba(6,10,24,0.32) 64%, transparent 100%)",
        }}
      />

      {/* Full-Bleed One Piece Grand Line WebGL Canvas (or Full Non-WebGL Fallback Grid) */}
      {webglReady ? (
        <div ref={canvasHostRef} className="h-full w-full select-none" />
      ) : (
        <div className="relative z-10 flex h-full w-full flex-col overflow-y-auto px-4 pt-24 pb-20 sm:px-6">
          <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {comments.map((comment) => {
              const cheersCount = getCheersCount(comment);
              const cheered = isCheered(comment.id);
              return (
                <article
                  key={comment.id}
                  className={`flex flex-col justify-between rounded-2xl border-[2.5px] border-border-ink bg-surface p-4 text-ink shadow-[5px_5px_0_var(--color-shadow-cel)] ${
                    comment.isUserPost ? "ring-2 ring-[#FDE047]" : ""
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white uppercase"
                          style={{ backgroundColor: comment.accentHex }}
                        >
                          {comment.tag}
                        </span>
                        {comment.isUserPost && (
                          <span className="rounded-full border border-border-ink bg-[#FDE047] px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-[#140B26]">
                            NEW
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10.5px] font-bold text-muted">
                        {comment.dateLabel}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed font-semibold text-ink">
                      &ldquo;{comment.message}&rdquo;
                    </p>

                    {comment.projectMention && (
                      <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-border-ink bg-surface-alt px-2.5 py-1 font-mono text-[10.5px] font-extrabold text-ink">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: comment.accentHex }}
                        />
                        RE: {comment.projectMention}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-border-ink font-display text-xs font-extrabold text-white"
                        style={{ backgroundColor: comment.accentHex }}
                      >
                        {getAuthorInitials(comment.author)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-extrabold text-ink">
                          {comment.author}
                        </p>
                        <p className="truncate font-mono text-[10px] font-bold text-muted">
                          {comment.role} · {comment.handle}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleCheer(comment.id)}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border-2 px-2.5 py-1 font-mono text-[11px] font-extrabold ${
                          cheered
                            ? "border-border-ink bg-[#FEF3C7] text-[#92400E]"
                            : "border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                        }`}
                      >
                        <Heart
                          className={`h-3 w-3 ${cheered ? "fill-amber-500 text-amber-600" : ""}`}
                        />
                        {cheersCount}
                      </button>
                      {comment.isUserPost && (
                        <button
                          type="button"
                          onClick={() => onDeleteComment(comment.id)}
                          aria-label="Remove my note"
                          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-border-subtle bg-surface-alt text-muted hover:border-red-500 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ANIME CLIMAX TREASURE BREAK STAMP (ドン!!) */}
      {donFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        >
          <span
            className="select-none font-display text-7xl font-black tracking-tighter text-[#FDE047] sm:text-8xl"
            style={{
              textShadow:
                "5px 6px 0 #140924, -3px -3px 0 #140924, 3px -3px 0 #140924, -3px 3px 0 #140924",
              transform: "rotate(-6deg)",
            }}
          >
            ドン!!
          </span>
        </div>
      )}

      {/* CELEBRATORY NEW COMMENT LAUNCH STAMP */}
      {launchStamp && !donFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-24 z-30 flex justify-center"
        >
          <div
            className="animate-g5-boing inline-flex flex-col items-center rounded-2xl border-[3px] border-[#140924] bg-[#FDE047] px-5 py-2.5 text-center shadow-[6px_6px_0_#140924]"
            style={{ transform: "rotate(-2deg)" }}
          >
            <span className="font-display text-2xl font-black tracking-tight text-[#140924] sm:text-3xl">
              ドォォン!!
            </span>
            <span className="font-mono text-[11px] font-extrabold tracking-widest text-[#7C2D12] uppercase">
              NOTE LAUNCHED INTO THE STREAM!
            </span>
          </div>
        </div>
      )}

      {/* TOP STAGE HUD */}
      <div className="pointer-events-none absolute top-3.5 right-3.5 left-3.5 z-20 flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="inline-flex w-fit items-center gap-2 rounded-2xl border border-white/25 bg-[#0B0718]/90 px-3 py-1 font-mono text-[10.5px] font-extrabold tracking-widest text-white uppercase">
            <span className="h-2 w-2 rounded-full bg-[#FDE047] shadow-[0_0_8px_#FDE047]" />
            <span>
              GRAND LINE KNOCK-UP STREAM · {comments.length}{" "}
              {comments.length === 1 ? "NOTE" : "NOTES"}
            </span>
          </div>

          {webglReady && (
            <button
              type="button"
              onClick={() =>
                crackStage >= 5
                  ? actionsRef.current?.reassembleBarrel()
                  : actionsRef.current?.hitBarrel()
              }
              className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-[#0B0718]/88 px-3 py-1 text-left transition hover:border-[#FDE047]/60"
            >
              <div className="h-2 w-20 overflow-hidden rounded-full border border-white/25 bg-[#140B24]">
                <div
                  className="h-full transition-[width,background-color] duration-200"
                  style={{
                    width: `${integrityPct}%`,
                    backgroundColor:
                      integrityPct === 0
                        ? "#FDE047"
                        : integrityPct <= 40
                          ? "#F97316"
                          : "#38BDF8",
                  }}
                />
              </div>
              <span className="font-mono text-[9.5px] font-extrabold tracking-wide text-white/95">
                {crackStage >= 5
                  ? "ドン!! STRAW HAT CORE EXPOSED"
                  : `BARREL ${integrityPct}% · HAKI SMASH (${crackStage}/5)`}
              </span>
            </button>
          )}
        </div>

        {/* Top-Right Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={(e) => {
              fireGear5Pop(e.currentTarget, { sfxText: "LAUNCH A NOTE!" });
              onOpenComposer();
            }}
            className="rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-border-ink bg-accent px-3.5 py-1.5 font-mono text-[11px] font-extrabold text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>Leave a Comment</span>
          </button>

          {webglReady && (
            <>
              <button
                type="button"
                onClick={handleToggleZeroG}
                className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 py-1.5 font-mono text-[11px] font-extrabold transition ${
                  zeroG
                    ? "border-border-ink bg-punch text-white shadow-[3px_3px_0_var(--color-shadow-cel)]"
                    : "border-border-ink bg-surface/96 text-ink hover:bg-surface-alt"
                }`}
              >
                <Orbit className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Zero-G Adrift</span>
                <span className="sm:hidden">Zero-G</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSeaState}
                className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 py-1.5 font-mono text-[11px] font-extrabold transition ${
                  isStorm
                    ? "border-border-ink bg-[#1E1B4B] text-[#FDE047] shadow-[3px_3px_0_var(--color-shadow-cel)]"
                    : "border-border-ink bg-[#FEF3C7] text-[#78350F] shadow-[3px_3px_0_var(--color-shadow-cel)]"
                }`}
              >
                {isStorm ? (
                  <>
                    <CloudLightning className="h-3.5 w-3.5" />
                    <span>Storm Squall</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span>Sunlit Sea</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetStream}
                aria-label="Reset Stream"
                title="Reset Stream"
                className="rubber-pill inline-flex cursor-pointer items-center gap-1 rounded-full border-2 border-border-ink bg-surface/96 px-2.5 py-1.5 font-mono text-[11px] font-extrabold text-ink hover:bg-surface-alt"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Reset Stream</span>
              </button>

              <button
                type="button"
                onClick={() => setSfxEnabled((s) => !s)}
                aria-label={sfxEnabled ? "Mute stream SFX" : "Enable stream SFX"}
                title={sfxEnabled ? "SFX On" : "SFX Muted"}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-2 border-border-ink bg-surface/96 text-ink"
              >
                {sfxEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 opacity-60" />
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* FLOATING NON-BLOCKING HOVER READOUT PILL */}
      {webglReady && (hoveredComment || hoveredBarrel) && !selectedComment && (
        <div className="pointer-events-none absolute bottom-20 left-1/2 z-20 -translate-x-1/2">
          <div className="inline-flex max-w-[90vw] items-center gap-2 rounded-full border-2 border-border-ink bg-surface/96 px-3.5 py-1 font-mono text-[11px] font-extrabold text-ink shadow-[3px_3px_0_var(--color-shadow-cel)]">
            {hoveredComment ? (
              <>
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: hoveredComment.accentHex }}
                />
                <span className="truncate">
                  {hoveredComment.author} · {hoveredComment.role} · Click to read
                </span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>
                  {crackStage >= 5
                    ? "Click Straw Hat Core to Reassemble Oak Barrel"
                    : crackStage >= 4
                      ? "1 MORE HAKI SMASH FOR TREASURE BREAK (ドン!!)!!"
                      : `Click Oak Barrel for Haki Smash (${crackStage}/5)`}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* RIGHT-SIDE GSAP COMMENT READER DRAWER */}
      {selectedComment && (
        <aside
          ref={inspectorRef}
          aria-label={`Comment from ${selectedComment.author}`}
          className="absolute top-24 right-3 bottom-20 left-3 z-30 flex flex-col justify-between overflow-hidden rounded-[22px] border-[2.5px] border-border-ink bg-surface/98 p-4 text-ink shadow-[8px_10px_0_var(--color-shadow-cel)] sm:top-20 sm:right-4 sm:left-auto sm:w-[376px]"
        >
          <div className="space-y-3.5 overflow-y-auto pr-0.5">
            {/* Drawer Header: Tag + Date + Prev/Next/Close */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white uppercase"
                  style={{ backgroundColor: selectedComment.accentHex }}
                >
                  {selectedComment.tag}
                </span>
                {selectedComment.isUserPost && (
                  <span className="rounded-full border border-border-ink bg-[#FDE047] px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-[#140B26]">
                    YOUR NOTE
                  </span>
                )}
                <span className="font-mono text-[10.5px] font-bold text-muted">
                  {selectedComment.dateLabel}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepSelected(-1)}
                  aria-label="Previous comment"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl border-2 border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepSelected(1)}
                  aria-label="Next comment"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl border-2 border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectComment(null)}
                  aria-label="Close comment reader"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-xl border-2 border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Project Badge */}
            {selectedComment.projectMention && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border-2 border-border-ink bg-surface-alt px-3 py-1 font-mono text-[11px] font-extrabold text-ink">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: selectedComment.accentHex }}
                />
                <span>RE: {selectedComment.projectMention}</span>
              </div>
            )}

            {/* Full Message Body */}
            <div
              className="rounded-2xl border-2 border-border-ink bg-surface-alt p-4"
              style={{
                borderLeftWidth: "6px",
                borderLeftColor: selectedComment.accentHex,
              }}
            >
              <p className="font-display text-[16px] leading-relaxed font-bold text-ink">
                &ldquo;{selectedComment.message}&rdquo;
              </p>
            </div>

            {/* Author Crest, Name, Role, Handle */}
            <div className="flex items-center gap-3 rounded-2xl border-2 border-border-subtle bg-surface-alt/70 p-3">
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-border-ink font-display text-sm font-black text-white shadow-[2px_2px_0_var(--color-shadow-cel)]"
                style={{ backgroundColor: selectedComment.accentHex }}
              >
                {getAuthorInitials(selectedComment.author)}
              </span>
              <div className="min-w-0">
                <h3 className="truncate font-display text-lg font-extrabold tracking-tight text-ink">
                  {selectedComment.author}
                </h3>
                <p className="truncate text-xs font-semibold text-muted">
                  {selectedComment.role}
                </p>
                <p className="truncate font-mono text-[11px] font-bold text-accent">
                  {selectedComment.handle}
                </p>
              </div>
            </div>
          </div>

          {/* Drawer Actions: Kampai! Cheers + Leave Own Comment + Optional Delete */}
          <div className="mt-3 space-y-2 border-t border-border-subtle pt-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  const willCheer = !isCheered(selectedComment.id);
                  onToggleCheer(selectedComment.id);
                  if (willCheer) {
                    fireGear5Pop(e.currentTarget, { sfxText: "KAMPAI!! ★" });
                    if (sfxRef.current) barrelOathAudio.playBarrelStomp(1.26);
                  }
                }}
                className={`rubber-pill inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-border-ink px-3.5 py-2 font-mono text-xs font-extrabold transition ${
                  isCheered(selectedComment.id)
                    ? "bg-[#FEF3C7] text-[#92400E] shadow-[3px_3px_0_var(--color-shadow-cel)]"
                    : "bg-surface-alt text-ink hover:bg-surface"
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${
                    isCheered(selectedComment.id)
                      ? "fill-amber-500 text-amber-600"
                      : ""
                  }`}
                />
                <span>
                  {isCheered(selectedComment.id)
                    ? `Kampai! (${getCheersCount(selectedComment)})`
                    : `Kampai! / Cheers (+1) · ${getCheersCount(selectedComment)}`}
                </span>
              </button>

              {selectedComment.isUserPost && (
                <button
                  type="button"
                  onClick={() => {
                    const idToDelete = selectedComment.id;
                    setSelectedId(null);
                    actionsRef.current?.focusCard(null);
                    onDeleteComment(idToDelete);
                  }}
                  title="Remove my note"
                  aria-label="Remove my note"
                  className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-xl border-2 border-border-subtle bg-surface-alt px-2.5 font-mono text-[10.5px] font-extrabold text-muted transition hover:border-red-500 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Remove</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenComposer}
              className="rubber-pill inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-border-ink bg-accent px-4 py-2 font-display text-xs font-extrabold text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
            >
              <MessageSquarePlus className="h-4 w-4" />
              Leave Your Own Comment
            </button>
          </div>
        </aside>
      )}

      {/* BOTTOM COMPACT HINT + SCROLLABLE QUICK-JUMP AUTHOR PILLS */}
      <div className="pointer-events-none absolute right-3.5 bottom-3 left-3.5 z-20 flex flex-col gap-1.5">
        <div className="flex items-center justify-center">
          <span className="rounded-full bg-[#0B0718]/78 px-3 py-0.5 font-mono text-[9.5px] font-extrabold tracking-wider text-white/92 uppercase">
            {zeroG
              ? "ZERO-G ADRIFT · CLICK SEA/SKY FOR UPDRAFT PULSE · HOVER CARD TO STABILIZE"
              : isDark
                ? "BLACKBEARD ECLIPSE ABYSS · DRAG HORIZONTALLY TO SPIN · CLICK OAK BARREL 5× FOR TREASURE BREAK"
                : "DRAG HORIZONTALLY TO SPIN STREAM · CLICK ANY NOTE TO READ · CLICK OAK BARREL 5× FOR HAKI BREAK"}
          </span>
        </div>

        <div
          className="pointer-events-auto flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Jump to comment note"
        >
          {comments.map((comment, i) => {
            const active = selectedId === comment.id;
            const numLabel = String(i + 1).padStart(2, "0");
            return (
              <button
                key={comment.id}
                ref={(el) => {
                  pillRefs.current[comment.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectComment(active ? null : comment.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 py-1 font-mono text-[10.5px] font-extrabold whitespace-nowrap transition ${
                  active
                    ? "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
                    : "border-border-subtle bg-surface/94 text-ink hover:border-border-ink"
                } ${
                  comment.isUserPost
                    ? "ring-2 ring-[#FDE047] shadow-[0_0_12px_rgba(253,224,71,0.55)]"
                    : ""
                }`}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: comment.accentHex }}
                />
                <span>
                  {numLabel} {getFirstName(comment.author)}
                </span>
                {comment.isUserPost && (
                  <span className="rounded bg-[#FDE047] px-1 py-0.2 text-[8.5px] font-black text-[#140B26]">
                    NEW
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
