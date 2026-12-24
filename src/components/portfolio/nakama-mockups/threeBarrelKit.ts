"use client";

import * as THREE from "three";
import type { NakamaFriend } from "./nakamaMockData";

/* ============================================================================
   SHARED THREE.JS STUDIO KIT
   High-res 640x420 portfolio textures, museum-grade procedural oak + iron +
   Straw Hat burn-brand barrel geometry, PMREM studio reflection lighting,
   and safe WebGL feature detection.
   ============================================================================ */

export function supportsWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    return Boolean(gl);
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

/**
 * Procedural PMREM studio environment map (softboxes + warm gold & cool violet rims)
 * so physical oak, brushed iron, and crystal glass gleam like 6g-studio.com.
 */
export function createStudioEnvMap(
  renderer: THREE.WebGLRenderer,
  isDark: boolean
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isDark ? 0x0b0718 : 0xebe6fb);

  const panelGeo = new THREE.PlaneGeometry(14, 7);
  const addSoftbox = (
    color: number,
    pos: [number, number, number],
    look: [number, number, number] = [0, 0, 0]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(look[0], look[1], look[2]);
    envScene.add(mesh);
    return mat;
  };

  const mats = [
    // Overhead cool white key light
    addSoftbox(isDark ? 0xe0d4ff : 0xffffff, [0, 10, 2]),
    // Warm golden amber left rim light
    addSoftbox(isDark ? 0xf59e0b : 0xfde68a, [-11, 3, 5]),
    // Electric violet/magenta right rim light
    addSoftbox(isDark ? 0xa855f7 : 0xc4b5fd, [11, 2, 4]),
    // Deep ocean fill below
    addSoftbox(isDark ? 0x1e113a : 0x93c5fd, [0, -9, 0]),
    // Bright back highlight
    addSoftbox(isDark ? 0xfef08a : 0xffffff, [0, 4, -12]),
  ];

  const rt = pmrem.fromScene(envScene, 0.04);
  panelGeo.dispose();
  mats.forEach((m) => m.dispose());
  pmrem.dispose();

  return rt.texture;
}

/**
 * High-resolution 640x420 crisp browser portfolio preview texture for 3D planes & curved monoliths.
 * Supports all 8 `previewStyle` layouts AND auto-upgrades when a live `previewImageUrl` is provided.
 */
export function createHighResPortfolioTexture(
  friend: NakamaFriend,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const W = 640;
  const H = 420;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // 1. Sleek Top Browser Bar
  const chromeH = 38;
  ctx.fillStyle = "#110D1D";
  ctx.fillRect(0, 0, W, chromeH);

  // Window traffic dots
  const dots = ["#FB7185", "#FBBF24", "#4ADE80"];
  dots.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(20 + i * 16, chromeH / 2, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // URL pill
  fillRoundRect(ctx, 82, 8, W - 164, 22, 6);
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fill();
  ctx.fillStyle = "#E2E8F0";
  ctx.font = "700 12px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`https://${friend.domainLabel}`, W / 2, chromeH / 2 + 1);

  // Live dot
  ctx.fillStyle = "#4ADE80";
  ctx.beginPath();
  ctx.arc(W - 52, chromeH / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#94A3B8";
  ctx.font = "700 10px monospace";
  ctx.textAlign = "left";
  ctx.fillText("LIVE", W - 43, chromeH / 2 + 1);

  // 2. Site Viewport Area
  const bodyY = chromeH;
  const bodyH = H - chromeH;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, bodyY, W, bodyH);
  ctx.clip();

  const isLightSite =
    friend.previewStyle === "ai-editorial" ||
    friend.previewStyle === "swiss-design" ||
    friend.previewStyle === "mobile-craft";

  // Styled Site Background Gradients
  const bg = ctx.createLinearGradient(0, bodyY, W, H);
  switch (friend.previewStyle) {
    case "webgl-studio":
      bg.addColorStop(0, "#071326");
      bg.addColorStop(1, "#0B2447");
      break;
    case "systems-terminal":
      bg.addColorStop(0, "#08120C");
      bg.addColorStop(1, "#0D1F15");
      break;
    case "ai-editorial":
      bg.addColorStop(0, "#FAF7FF");
      bg.addColorStop(1, "#F2EAFF");
      break;
    case "cloud-telemetry":
      bg.addColorStop(0, "#160F0B");
      bg.addColorStop(1, "#26170F");
      break;
    case "swiss-design":
      bg.addColorStop(0, "#FFF9FB");
      bg.addColorStop(1, "#FCEEF4");
      break;
    case "mobile-craft":
      bg.addColorStop(0, "#FFF9EC");
      bg.addColorStop(1, "#FEF0C7");
      break;
    case "audio-synth":
      bg.addColorStop(0, "#1E0916");
      bg.addColorStop(1, "#2D0E26");
      break;
    case "sec-audit":
      bg.addColorStop(0, "#071717");
      bg.addColorStop(1, "#0D2426");
      break;
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, bodyY, W, bodyH);

  // Subtle decorative grid / visual flourish per style
  ctx.save();
  if (friend.previewStyle === "webgl-studio") {
    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W - 115, bodyY + bodyH - 85, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(W - 115, bodyY + bodyH - 85, 96, 38, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(W - 115, bodyY + bodyH - 85, 40, 96, -0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
    ctx.beginPath();
    ctx.arc(W - 115, bodyY + bodyH - 85, 28, 0, Math.PI * 2);
    ctx.fill();
  } else if (friend.previewStyle === "audio-synth") {
    const bars = [32, 74, 110, 56, 92, 128, 68, 102, 54, 86, 48, 72];
    bars.forEach((bh, i) => {
      ctx.fillStyle = i % 2 === 0 ? "#FB7185" : "#FBBF24";
      fillRoundRect(ctx, W - 220 + i * 16, bodyY + bodyH - 34 - bh, 10, bh, 5);
      ctx.fill();
    });
  } else if (friend.previewStyle === "ai-editorial") {
    const heights = [44, 62, 54, 80, 94, 116, 132];
    heights.forEach((bh, i) => {
      ctx.fillStyle = i >= 5 ? "#7C3AED" : "#C4B5FD";
      fillRoundRect(ctx, W - 205 + i * 24, bodyY + bodyH - 36 - bh, 16, bh, 4);
      ctx.fill();
    });
  } else if (friend.previewStyle === "swiss-design") {
    ctx.fillStyle = "#D91B7A";
    ctx.beginPath();
    ctx.arc(W - 92, bodyY + 115, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1B1136";
    ctx.lineWidth = 4;
    ctx.stroke();
    fillRoundRect(ctx, W - 150, bodyY + 178, 108, 44, 10);
    ctx.fillStyle = "#FDE047";
    ctx.fill();
    ctx.stroke();
  } else {
    // Crisp Bento Telemetry Blocks on right side
    for (let b = 0; b < 3; b++) {
      fillRoundRect(ctx, W - 196, bodyY + 62 + b * 82, 162, 66, 12);
      ctx.fillStyle = isLightSite
        ? "rgba(27,17,54,0.06)"
        : "rgba(255,255,255,0.06)";
      ctx.fill();
      ctx.strokeStyle = friend.accentHex;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = friend.accentHex;
      ctx.font = "800 11px monospace";
      ctx.textAlign = "left";
      ctx.fillText(friend.stack[b] ?? "SYSTEM", W - 178, bodyY + 88 + b * 82);
      ctx.fillStyle = isLightSite ? "#1B1136" : "#F8FAFC";
      ctx.font = "700 14px system-ui, sans-serif";
      ctx.fillText(
        b === 0 ? "99.98% LIVE" : b === 1 ? "04 SHIPPED" : "READY",
        W - 178,
        bodyY + 110 + b * 82
      );
    }
  }
  ctx.restore();

  // Top nav strip inside site
  ctx.fillStyle = isLightSite ? "#594A82" : "rgba(255,255,255,0.65)";
  ctx.font = "800 12px monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(friend.domainLabel.toUpperCase(), 30, bodyY + 24);
  ctx.textAlign = "right";
  ctx.fillText("WORK · ABOUT · CONTACT", W - 30, bodyY + 24);

  // Role Pill
  ctx.textAlign = "left";
  const pillText = `${friend.crewRole.toUpperCase()} · ${friend.discipline.toUpperCase()}`;
  ctx.font = "800 12px monospace";
  const pillW = Math.min(340, ctx.measureText(pillText).width + 28);
  fillRoundRect(ctx, 30, bodyY + 66, pillW, 28, 14);
  ctx.fillStyle = friend.accentHex;
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, 44, bodyY + 80);

  // Hero Headline
  ctx.fillStyle = isLightSite ? "#1B1136" : "#FFFFFF";
  ctx.font = "900 36px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "top";
  const headLines = wrapCanvasText(ctx, friend.previewHeadline, 390, 2);
  headLines.forEach((ln, idx) => {
    ctx.fillText(ln, 30, bodyY + 112 + idx * 42);
  });

  // Tagline
  ctx.fillStyle = isLightSite ? "#594A82" : "rgba(226, 232, 240, 0.85)";
  ctx.font = "500 15px system-ui, sans-serif";
  const tagLines = wrapCanvasText(ctx, friend.previewTagline, 370, 2);
  tagLines.forEach((ln, idx) => {
    ctx.fillText(ln, 30, bodyY + 210 + idx * 22);
  });

  // Stack Pills along bottom left
  let sx = 30;
  friend.stack.forEach((tech) => {
    ctx.font = "700 12px monospace";
    const tw = ctx.measureText(tech).width + 22;
    fillRoundRect(ctx, sx, H - 56, tw, 28, 8);
    ctx.fillStyle = isLightSite
      ? "rgba(27,17,54,0.08)"
      : "rgba(255,255,255,0.1)";
    ctx.fill();
    ctx.strokeStyle = isLightSite
      ? "rgba(27,17,54,0.22)"
      : "rgba(255,255,255,0.22)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = isLightSite ? "#1B1136" : "#F8FAFC";
    ctx.textBaseline = "middle";
    ctx.fillText(tech, sx + 11, H - 42);
    sx += tw + 10;
  });

  // Friend Name Watermark Footer Right
  ctx.fillStyle = friend.accentHex;
  ctx.font = "800 13px monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(friend.name.toUpperCase(), W - 30, H - 42);

  ctx.restore();

  // Outer Crisp Manga Ink Frame
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.needsUpdate = true;

  // Auto-upgrade if a real screenshot URL is configured later
  if (friend.previewImageUrl) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      ctx.drawImage(img, 0, bodyY, W, bodyH);
      texture.needsUpdate = true;
    };
    img.src = friend.previewImageUrl;
  }

  return texture;
}

/**
 * High-detail procedural Oak Barrel Stave + Forged Iron Hoop + Burned Straw Hat Jolly Roger texture.
 */
export function createStudioBarrelTextures(): {
  sideMap: THREE.CanvasTexture;
  lidMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const sideCanvas = document.createElement("canvas");
  sideCanvas.width = 1024;
  sideCanvas.height = 512;
  const ctx = sideCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = 1024;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext("2d")!;
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, 1024, 512);

  // 18 weathered oak staves
  const staves = 18;
  const staveW = 1024 / staves;
  const tones = ["#8E552B", "#7E4822", "#9A5E31", "#73401D", "#895027", "#794520"];

  for (let i = 0; i < staves; i++) {
    const x = i * staveW;
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(x, 0, staveW, 512);

    // Subtle organic vertical grain lines
    for (let g = 0; g < 16; g++) {
      const gx = x + 3 + ((g * 19 + i * 7) % Math.max(4, staveW - 6));
      ctx.fillStyle = g % 2 === 0 ? "rgba(32, 14, 4, 0.22)" : "rgba(255, 224, 178, 0.08)";
      ctx.fillRect(gx, 0, 1.8, 512);
      bCtx.fillStyle = g % 2 === 0 ? "#666666" : "#999999";
      bCtx.fillRect(gx, 0, 1.8, 512);
    }

    // Deep stave seam shadow
    ctx.fillStyle = "#2A1408";
    ctx.fillRect(x, 0, 3.2, 512);
    bCtx.fillStyle = "#181818";
    bCtx.fillRect(x, 0, 4, 512);
  }

  // Subtle wet darkening toward top & bottom rims
  const rimShade = ctx.createLinearGradient(0, 0, 0, 512);
  rimShade.addColorStop(0, "rgba(18, 8, 3, 0.42)");
  rimShade.addColorStop(0.18, "rgba(0,0,0,0)");
  rimShade.addColorStop(0.82, "rgba(0,0,0,0)");
  rimShade.addColorStop(1, "rgba(12, 6, 3, 0.5)");
  ctx.fillStyle = rimShade;
  ctx.fillRect(0, 0, 1024, 512);

  // Burned Straw Hat Jolly Roger Brand Emblem on Front Center (x=512, y=256)
  ctx.save();
  ctx.translate(512, 256);
  ctx.strokeStyle = "#2A1206";
  ctx.fillStyle = "rgba(42, 18, 6, 0.35)";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  // Crossbones
  ctx.beginPath();
  ctx.moveTo(-64, -44);
  ctx.lineTo(64, 46);
  ctx.moveTo(64, -44);
  ctx.lineTo(-64, 46);
  ctx.stroke();
  // Skull + jaw
  ctx.beginPath();
  ctx.arc(0, 10, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  fillRoundRect(ctx, -22, 30, 44, 24, 8);
  ctx.fill();
  ctx.stroke();
  // Eyes
  ctx.fillStyle = "#200D04";
  ctx.beginPath();
  ctx.arc(-12, 10, 8, 0, Math.PI * 2);
  ctx.arc(12, 10, 8, 0, Math.PI * 2);
  ctx.fill();
  // Straw hat dome & brim
  ctx.beginPath();
  ctx.ellipse(0, -14, 52, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -16, 34, Math.PI, 0);
  ctx.stroke();
  ctx.restore();

  // 4 Forged Dark Iron Hoops + Metallic Rivets
  const hoopYs = [46, 132, 350, 434];
  hoopYs.forEach((hy) => {
    const grad = ctx.createLinearGradient(0, hy, 0, hy + 30);
    grad.addColorStop(0, "#475569");
    grad.addColorStop(0.35, "#64748B");
    grad.addColorStop(0.75, "#1E293B");
    grad.addColorStop(1, "#0F172A");
    ctx.fillStyle = grad;
    ctx.fillRect(0, hy, 1024, 30);

    ctx.strokeStyle = "#090710";
    ctx.lineWidth = 3;
    ctx.strokeRect(0, hy, 1024, 30);

    bCtx.fillStyle = "#D4D4D4";
    bCtx.fillRect(0, hy, 1024, 30);

    // Iron rivets
    for (let r = 0; r < 16; r++) {
      const rx = 32 + r * 64;
      ctx.fillStyle = "#94A3B8";
      ctx.beginPath();
      ctx.arc(rx, hy + 15, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 2;
      ctx.stroke();

      bCtx.fillStyle = "#FFFFFF";
      bCtx.beginPath();
      bCtx.arc(rx, hy + 15, 5, 0, Math.PI * 2);
      bCtx.fill();
    }
  });

  // Top Oak Lid Texture with Subtle Carved Compass Ring
  const lidCanvas = document.createElement("canvas");
  lidCanvas.width = 512;
  lidCanvas.height = 512;
  const lCtx = lidCanvas.getContext("2d")!;
  lCtx.fillStyle = "#9A5E31";
  lCtx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 7; p++) {
    const py = p * (512 / 7);
    lCtx.fillStyle = p % 2 === 0 ? "#A56737" : "#8B5228";
    lCtx.fillRect(0, py, 512, 512 / 7);
    lCtx.fillStyle = "#2E1508";
    lCtx.fillRect(0, py, 512, 3.5);
  }
  // Etched Grand Line compass ring
  lCtx.strokeStyle = "rgba(42, 18, 6, 0.52)";
  lCtx.lineWidth = 4;
  lCtx.beginPath();
  lCtx.arc(256, 256, 170, 0, Math.PI * 2);
  lCtx.stroke();
  lCtx.beginPath();
  lCtx.arc(256, 256, 118, 0, Math.PI * 2);
  lCtx.stroke();

  const sideMap = new THREE.CanvasTexture(sideCanvas);
  sideMap.colorSpace = THREE.SRGBColorSpace;
  sideMap.wrapS = THREE.RepeatWrapping;

  const lidMap = new THREE.CanvasTexture(lidCanvas);
  lidMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;

  return { sideMap, lidMap, bumpMap };
}

/**
 * Builds a high-craft LatheGeometry Going Merry Oak Barrel with beveled forged iron rings.
 * Returns mesh references so callers can swap Oak <-> Crystal Glass materials or squash on stomp.
 */
export function buildStudioBarrelGeometry(height = 1.68, radius = 0.72) {
  const pts: THREE.Vector2[] = [];
  const segs = 16;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = (t - 0.5) * height;
    const bulge = Math.sin(t * Math.PI);
    const r = radius * (0.81 + 0.19 * bulge);
    pts.push(new THREE.Vector2(r, y));
  }
  const bodyGeo = new THREE.LatheGeometry(pts, 36);
  bodyGeo.computeVertexNormals();

  const lidGeo = new THREE.CylinderGeometry(radius * 0.79, radius * 0.79, 0.06, 36);
  const rimTorusGeo = new THREE.TorusGeometry(radius * 0.81, 0.042, 12, 36);
  const midHoopGeo = new THREE.TorusGeometry(radius * 0.965, 0.036, 10, 36);

  return { bodyGeo, lidGeo, rimTorusGeo, midHoopGeo };
}
