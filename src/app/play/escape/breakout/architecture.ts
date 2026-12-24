import { dot, type Pen } from "../cel";
import { pool } from "../prisonArt";
import type { Biome, Hazard, Landmark, Platform, Solid } from "./world";

export type BiomeTheme = {
  deep: string; // Deepest foreground solid silhouette (always darker than bg!)
  stone: string; // Sculpted stone bevel / relief tone
  mid: string; // Secondary stone / architectural highlight
  rim: string; // Crisp walkable edge & thin architectural catch-light
  bg: string; // Atmospheric fog backdrop
  haze: string; // Soft ambient depth mist
  glow: string; // Warm light source accent (lanterns, braziers, lava)
  cavern?: boolean;
  industrial?: boolean;
};

/**
 * Disciplined Hollow Knight / Silksong 4-band value palettes:
 * Solid foreground terrain is ALWAYS the richest dark silhouette, while
 * atmospheric midground arches recede quietly into the biome's mist.
 */
export const BIOME_THEME: Record<Biome, BiomeTheme> = {
  dock: {
    deep: "#0b111c",
    stone: "#182436",
    mid: "#2b3e57",
    rim: "#a8c7db",
    bg: "#12243d",
    haze: "#1b3659",
    glow: "#ffca72",
  },
  crimson: {
    deep: "#0c070e",
    stone: "#1e111b",
    mid: "#3b1e2c",
    rim: "#c97976",
    bg: "#1e0f1c",
    haze: "#361829",
    glow: "#ffae62",
    cavern: true,
  },
  beast: {
    deep: "#070e12",
    stone: "#112229",
    mid: "#224047",
    rim: "#74bfb5",
    bg: "#10242c",
    haze: "#1a3c45",
    glow: "#ffc972",
    cavern: true,
  },
  starvation: {
    deep: "#100b08",
    stone: "#261a11",
    mid: "#4a3320",
    rim: "#d9ae6c",
    bg: "#261910",
    haze: "#422b1a",
    glow: "#ffbc5e",
    industrial: true,
  },
  blazing: {
    deep: "#110706",
    stone: "#29120e",
    mid: "#4f2219",
    rim: "#e88b54",
    bg: "#2b120d",
    haze: "#521f14",
    glow: "#ff8038",
    industrial: true,
  },
  mirror: {
    deep: "#090b18",
    stone: "#181d38",
    mid: "#2d3763",
    rim: "#9beaff",
    bg: "#141a36",
    haze: "#232d5c",
    glow: "#ffe98c",
    industrial: true,
  },
  freezing: {
    deep: "#060e19",
    stone: "#10253b",
    mid: "#1f4466",
    rim: "#9ee8ff",
    bg: "#0e243d",
    haze: "#193f63",
    glow: "#a8f2ff",
    cavern: true,
  },
  newkama: {
    deep: "#100712",
    stone: "#261228",
    mid: "#4a224a",
    rim: "#f59ec8",
    bg: "#29122c",
    haze: "#471e4a",
    glow: "#ffd478",
    cavern: true,
  },
  eternal: {
    deep: "#080612",
    stone: "#17122b",
    mid: "#2d2352",
    rim: "#a890e0",
    bg: "#130e26",
    haze: "#241b45",
    glow: "#c7a3ff",
  },
  alert: {
    deep: "#0d060b",
    stone: "#22101a",
    mid: "#421b2b",
    rim: "#eb6f7a",
    bg: "#1f0c17",
    haze: "#3d1424",
    glow: "#ff5a68",
    industrial: true,
  },
  gates: {
    deep: "#0a1220",
    stone: "#192a42",
    mid: "#2d486b",
    rim: "#ffe088",
    bg: "#112642",
    haze: "#1d3d66",
    glow: "#ffe284",
  },
};

const INK = "#05040a";
const GOLD = "#ffdc87";
const MINT = "#89ffdc";

function box(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function line(c: Pen, x1: number, y1: number, x2: number, y2: number, color: string, w = 2) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

export function drawIronChain(c: Pen, x: number, y: number, h: number, alpha = 0.9) {
  c.save();
  c.globalAlpha = alpha;
  for (let i = 0; i < h; i += 16) {
    c.beginPath();
    c.ellipse(x, y + i, 4.5, 9.5, 0, 0, Math.PI * 2);
    c.lineWidth = 3.2;
    c.strokeStyle = "#090812";
    c.stroke();
    c.beginPath();
    c.ellipse(x, y + i, 3.5, 8.2, 0, 0, Math.PI * 2);
    c.lineWidth = 1.4;
    c.strokeStyle = "#5c5a73";
    c.stroke();
  }
  c.restore();
}

/**
 * Draw atmospheric vaulted Gothic prison arches receding quietly behind enclosed chambers
 * (low contrast so playable silhouettes always dominate!).
 */
export function drawCathedralBackdropArchRow(
  c: Pen,
  x1: number,
  x2: number,
  floorY: number,
  roomH: number,
  theme: BiomeTheme,
) {
  const archW = 240;
  const archH = Math.min(roomH - 48, 340);
  const startX = Math.floor(x1 / archW) * archW;
  c.save();
  for (let ax = startX; ax < x2; ax += archW) {
    const cx = ax + archW / 2;
    const topY = floorY - archH;
    // Recessed pointed Gothic alcove shadow
    c.fillStyle = "rgba(4, 3, 10, 0.42)";
    c.beginPath();
    c.moveTo(ax + 26, floorY);
    c.lineTo(ax + 26, topY + 96);
    c.quadraticCurveTo(ax + 26, topY + 26, cx, topY);
    c.quadraticCurveTo(ax + archW - 26, topY + 26, ax + archW - 26, topY + 96);
    c.lineTo(ax + archW - 26, floorY);
    c.closePath();
    c.fill();

    // Soft stone voussoir arch outline (low-contrast architectural relief)
    c.strokeStyle = theme.mid + "44";
    c.lineWidth = 5;
    c.stroke();

    // Subtle vertical iron bars inside recessed cell arches
    c.fillStyle = "rgba(7, 6, 14, 0.52)";
    for (let bx = ax + 54; bx < ax + archW - 44; bx += 26) {
      c.fillRect(bx, topY + 46, 4, archH - 46);
    }
    // Thin horizontal prison transom bar
    c.fillRect(ax + 32, topY + archH * 0.44, archW - 64, 4);
    c.fillRect(ax + 32, topY + archH * 0.72, archW - 64, 4);

    // Subtle dividing stone buttress between arches
    box(c, ax - 10, floorY - roomH, 20, roomH, theme.deep + "66");
    line(c, ax - 8, floorY - roomH, ax - 8, floorY, theme.mid + "26", 1.5);
  }
  c.restore();
}

/**
 * Draw cohesive hand-inked Hollow Knight / Silksong landmarks anchored strictly to
 * real ceilings, floors, walls, and room portals.
 */
export function drawLandmark(c: Pen, lm: Landmark, t: number, reduce: boolean) {
  const th = BIOME_THEME[lm.biome];
  c.save();

  if (lm.kind === "lightShaft") {
    const g = c.createLinearGradient(lm.x, lm.y, lm.x + lm.w * 0.55, lm.y + lm.h);
    const col = lm.glow ?? th.glow;
    g.addColorStop(0, col + "22");
    g.addColorStop(0.55, col + "0e");
    g.addColorStop(1, col + "00");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(lm.x, lm.y);
    c.lineTo(lm.x + lm.w * 0.55, lm.y);
    c.lineTo(lm.x + lm.w * 1.12, lm.y + lm.h);
    c.lineTo(lm.x + lm.w * 0.35, lm.y + lm.h);
    c.closePath();
    c.fill();
    c.restore();
    return;
  }

  if (lm.kind === "clockworkWheel") {
    const cx = lm.x + lm.w / 2;
    const cy = lm.y + lm.h / 2;
    const r = lm.w * 0.46;
    c.translate(cx, cy);
    c.rotate(reduce ? 0.3 : t * 0.14);
    c.globalAlpha = 0.42;
    // Outer dark iron gear teeth
    c.fillStyle = th.deep;
    c.strokeStyle = th.mid;
    c.lineWidth = 3;
    const teeth = 16;
    c.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.32) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.82) / teeth) * Math.PI * 2;
      c.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
      c.lineTo(Math.cos(a1) * (r + 16), Math.sin(a1) * (r + 16));
      c.lineTo(Math.cos(a2) * (r + 16), Math.sin(a2) * (r + 16));
      c.lineTo(Math.cos(a3) * r, Math.sin(a3) * r);
    }
    c.closePath();
    c.fill();
    c.stroke();
    // Hollow inner spokes
    c.globalCompositeOperation = "source-over";
    c.strokeStyle = th.stone;
    c.lineWidth = 14;
    c.beginPath();
    c.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      line(c, 0, 0, Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, th.stone, 10);
    }
    dot(c, 0, 0, r * 0.2, th.mid);
    dot(c, 0, 0, r * 0.1, th.deep);
    c.restore();
    return;
  }

  if (lm.kind === "gothicPillar") {
    const { x, y, w, h } = lm;
    c.globalAlpha = 0.62;
    // Stepped stone base & capital anchored solidly to floor & ceiling!
    box(c, x + 10, y, w - 20, h, th.deep);
    box(c, x + 14, y, w - 28, h, th.stone);
    // Subtle vertical fluting lines
    line(c, x + w * 0.36, y + 26, x + w * 0.36, y + h - 26, th.deep, 2.5);
    line(c, x + w * 0.64, y + 26, x + w * 0.64, y + h - 26, th.deep, 2.5);
    line(c, x + 14, y, x + 14, y + h, th.mid + "66", 2);
    // Carved top capital & floor plinth
    box(c, x, y, w, 24, th.stone);
    box(c, x + 6, y + 24, w - 12, 12, th.mid + "77");
    box(c, x, y + h - 26, w, 26, th.stone);
    box(c, x - 6, y + h - 10, w + 12, 10, th.deep);
    line(c, x, y + h - 26, x + w, y + h - 26, th.rim + "44", 2);
    c.restore();
    return;
  }

  if (lm.kind === "portalArch") {
    // Cohesive hand-inked Hollow Knight Gothic stone portal framing room thresholds!
    const { x, y, w, h } = lm;
    const cx = x + w / 2;
    const innerW = w * 0.62;
    const archTop = y + 36;
    c.globalAlpha = 0.78;
    // Outer stone archway piers & pointed arch silhouette
    c.fillStyle = th.stone;
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, y + h);
    c.lineTo(x, y + 108);
    c.quadraticCurveTo(x, y + 18, cx, y);
    c.quadraticCurveTo(x + w, y + 18, x + w, y + 108);
    c.lineTo(x + w, y + h);
    c.lineTo(cx + innerW / 2, y + h);
    c.lineTo(cx + innerW / 2, archTop + 86);
    c.quadraticCurveTo(cx + innerW / 2, archTop + 26, cx, archTop);
    c.quadraticCurveTo(cx - innerW / 2, archTop + 26, cx - innerW / 2, archTop + 86);
    c.lineTo(cx - innerW / 2, y + h);
    c.closePath();
    c.fill();
    c.stroke();

    // Inner stone rim highlight & keystone diamond
    c.strokeStyle = th.rim + "55";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx - innerW / 2, y + h);
    c.lineTo(cx - innerW / 2, archTop + 86);
    c.quadraticCurveTo(cx - innerW / 2, archTop + 26, cx, archTop);
    c.quadraticCurveTo(cx + innerW / 2, archTop + 26, cx + innerW / 2, archTop + 86);
    c.lineTo(cx + innerW / 2, y + h);
    c.stroke();

    // Subtle carved stone base blocks & keystone crest
    box(c, x - 6, y + h - 22, (w - innerW) / 2 + 12, 22, th.deep);
    box(c, cx + innerW / 2 - 6, y + h - 22, (w - innerW) / 2 + 12, 22, th.deep);
    c.fillStyle = th.mid;
    c.beginPath();
    c.moveTo(cx, y + 8);
    c.lineTo(cx + 12, y + 24);
    c.lineTo(cx, y + 36);
    c.lineTo(cx - 12, y + 24);
    c.closePath();
    c.fill();

    // Twin warm miniature wall sconces mounted on the archway piers
    for (const sx of [x + 18, x + w - 18]) {
      const sy = y + h - 126;
      pool(c, sx, sy, 48, 48, th.glow + "33");
      box(c, sx - 5, sy - 9, 10, 18, INK);
      box(c, sx - 3, sy - 6, 6, 12, th.glow);
    }
    c.restore();
    return;
  }

  if (lm.kind === "hangingLantern") {
    const ch = lm.chainH ?? 120;
    const anchorX = lm.x + lm.w / 2;
    const anchorY = lm.y - ch;
    const sway = reduce ? 0 : Math.sin(t * 1.35 + anchorX * 0.011) * 0.045;
    c.translate(anchorX, anchorY);
    c.rotate(sway);
    // Ceiling iron bracket + chain
    box(c, -10, -2, 20, 8, INK);
    drawIronChain(c, 0, 4, ch, 0.85);
    const ly = ch;
    const glow = lm.glow ?? th.glow;
    const pulse = reduce ? 0.88 : 0.8 + 0.2 * Math.sin(t * 3.4 + anchorX * 0.02);
    c.save();
    c.globalAlpha = pulse;
    pool(c, 0, ly + 22, 130, 125, glow + "3a");
    c.restore();
    // Hand-inked Gothic wrought-iron lantern cage
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(0, ly - 6);
    c.lineTo(13, ly + 6);
    c.lineTo(10, ly + 36);
    c.lineTo(0, ly + 44);
    c.lineTo(-10, ly + 36);
    c.lineTo(-13, ly + 6);
    c.closePath();
    c.fill();
    // Warm glowing glass core
    c.fillStyle = glow;
    c.beginPath();
    c.moveTo(-7, ly + 10);
    c.lineTo(7, ly + 10);
    c.lineTo(5, ly + 32);
    c.lineTo(-5, ly + 32);
    c.closePath();
    c.fill();
    dot(c, 0, ly + 21, 4.5, "#fff7d6");
    // Thin iron vertical cage mullions
    line(c, 0, ly + 6, 0, ly + 36, INK, 2);
    line(c, -12, ly + 6, 12, ly + 6, th.rim + "aa", 2);
    c.restore();
    return;
  }

  if (lm.kind === "gibbetCage") {
    const ch = lm.chainH ?? 160;
    const anchorX = lm.x + lm.w / 2;
    const anchorY = lm.y - ch;
    const sway = reduce ? 0 : Math.sin(t * 0.9 + anchorX * 0.017) * 0.035;
    c.globalAlpha = 0.55;
    c.translate(anchorX, anchorY);
    c.rotate(sway);
    drawIronChain(c, 0, 0, ch, 0.75);
    const cy = ch;
    const hw = lm.w / 2;
    c.strokeStyle = "#080710";
    c.lineWidth = 3.5;
    c.strokeRect(-hw, cy + 12, lm.w, lm.h - 12);
    c.beginPath();
    c.moveTo(-hw, cy + 12);
    c.quadraticCurveTo(0, cy - 8, hw, cy + 12);
    c.stroke();
    for (let bx = -hw + 12; bx < hw; bx += 14) {
      line(c, bx, cy + 12, bx, cy + lm.h, "#0c0a16", 2.4);
    }
    line(c, -hw, cy + lm.h * 0.56, hw, cy + lm.h * 0.56, "#1a1728", 3);
    c.restore();
    return;
  }

  if (lm.kind === "brazier") {
    const cx = lm.x + lm.w / 2;
    const baseY = lm.y + lm.h;
    const glow = lm.glow ?? th.glow;
    const flick = reduce ? 0 : Math.sin(t * 7.5 + cx * 0.05) * 3;
    pool(c, cx, baseY - 38, 92, 76, glow + "3c");
    // Hand-forged wrought-iron tripod brazier with curved bowl & filigree rim
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(cx - 21, baseY - 32);
    c.quadraticCurveTo(cx - 18, baseY - 16, cx - 8, baseY - 14);
    c.lineTo(cx + 8, baseY - 14);
    c.quadraticCurveTo(cx + 18, baseY - 16, cx + 21, baseY - 32);
    c.closePath();
    c.fill();
    // Splayed iron tripod legs anchored to the flagstones
    line(c, cx - 8, baseY - 15, cx - 16, baseY, INK, 4.5);
    line(c, cx + 8, baseY - 15, cx + 16, baseY, INK, 4.5);
    line(c, cx, baseY - 15, cx, baseY, INK, 3.5);
    line(c, cx - 8, baseY - 15, cx - 15, baseY - 1, th.mid, 1.5);
    line(c, cx + 8, baseY - 15, cx + 15, baseY - 1, th.mid, 1.5);
    line(c, cx - 21, baseY - 32, cx + 21, baseY - 32, th.rim, 2.5);
    // Warm sculpted layered flame tongue
    c.fillStyle = glow;
    c.beginPath();
    c.moveTo(cx - 13, baseY - 33);
    c.quadraticCurveTo(cx - 8, baseY - 50 + flick, cx, baseY - 60 + flick);
    c.quadraticCurveTo(cx + 8, baseY - 50 - flick, cx + 13, baseY - 33);
    c.closePath();
    c.fill();
    c.fillStyle = "#fff5cc";
    c.beginPath();
    c.moveTo(cx - 6, baseY - 33);
    c.quadraticCurveTo(cx, baseY - 48 + flick * 0.6, cx + 6, baseY - 33);
    c.closePath();
    c.fill();
    c.restore();
    return;
  }

  if (lm.kind === "crystalSpire") {
    // Cohesive translucent glacial crystal cluster rooted into snow/rock!
    const cx = lm.x + lm.w / 2;
    const baseY = lm.y + lm.h;
    pool(c, cx, baseY - lm.h * 0.45, lm.w * 1.35, lm.h * 0.9, "#8ae8ff30");
    const shards: [number, number, number, string][] = [
      [-14, lm.h * 0.62, 14, "#245c85"],
      [14, lm.h * 0.7, 15, "#2b6c99"],
      [0, lm.h, 20, "#5ec4eb"],
    ];
    for (const [dx, sh, sw, col] of shards) {
      c.fillStyle = col;
      c.strokeStyle = "#081c30";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx + dx - sw / 2, baseY);
      c.lineTo(cx + dx - sw * 0.25, baseY - sh * 0.72);
      c.lineTo(cx + dx, baseY - sh);
      c.lineTo(cx + dx + sw * 0.32, baseY - sh * 0.68);
      c.lineTo(cx + dx + sw / 2, baseY);
      c.closePath();
      c.fill();
      c.stroke();
      line(c, cx + dx - sw * 0.14, baseY - sh * 0.15, cx + dx, baseY - sh + 2, "#e0fbff", 1.8);
    }
    c.restore();
    return;
  }

  if (lm.kind === "harborLamp") {
    const cx = lm.x + lm.w / 2;
    const baseY = lm.y + lm.h;
    const glow = lm.glow ?? GOLD;
    pool(c, cx, lm.y + 24, 110, 105, glow + "44");
    box(c, cx - 10, baseY - 12, 20, 12, INK);
    box(c, cx - 4, lm.y + 34, 8, lm.h - 46, INK);
    line(c, cx - 1, lm.y + 36, cx - 1, baseY - 12, "#5d7491", 2);
    // Curved wrought-iron lantern top
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(cx, lm.y);
    c.lineTo(cx + 15, lm.y + 14);
    c.lineTo(cx + 11, lm.y + 38);
    c.lineTo(cx - 11, lm.y + 38);
    c.lineTo(cx - 15, lm.y + 14);
    c.closePath();
    c.fill();
    box(c, cx - 8, lm.y + 16, 16, 18, glow);
    dot(c, cx, lm.y + 25, 5, "#fff8dc");
    c.restore();
    return;
  }

  c.restore();
}

/**
 * Draw 100% cohesive Hollow Knight / Silksong carved bedrock walls, floors, ceilings & breakables.
 * Solid ground is ALWAYS a deep rich silhouette with hand-carved relief, organic rock strata
 * in caverns, riveted Gothic pilasters in built wings, and crisp walkable rim-lights!
 */
export function drawBedrockSolid(
  c: Pen,
  s: Solid,
  camX: number,
  camY: number,
  showCrackedHint: boolean,
) {
  const th = BIOME_THEME[s.biome];

  // --- 1. Interactive Gates, Blast Doors, Cracked Floors, Cracked Walls & Barricades ---
  if (s.openWhen) {
    box(c, s.x, s.y, s.w, s.h, INK);
    if (s.w > s.h) {
      // Heavy riveted iron blast hatch sealed flush into a shaft floor/ceiling!
      box(c, s.x + 2, s.y + 4, s.w - 4, s.h - 8, "#291b26");
      box(c, s.x + 4, s.y + 8, s.w - 8, s.h - 16, "#3d2834");
      for (let gx = s.x + 24; gx < s.x + s.w - 16; gx += 32) {
        line(c, gx, s.y + 6, gx, s.y + s.h - 6, "#160d14", 4);
        dot(c, gx - 12, s.y + 13, 2.3, "#ffbe76");
        dot(c, gx - 12, s.y + s.h - 13, 2.3, "#ffbe76");
      }
      box(c, s.x, s.y, s.w, 4, "#ff9d6e");
      box(c, s.x, s.y + s.h - 4, s.w, 4, "#ff9d6e");
    } else {
      // Vertical forged-iron prison portcullis gate!
      box(c, s.x + 3, s.y, s.w - 6, s.h, "#140e1a");
      for (let bx = s.x + 10; bx < s.x + s.w - 6; bx += 14) {
        box(c, bx, s.y, 5, s.h, "#3e3b52");
        box(c, bx + 1, s.y, 1.5, s.h, "#9896b8");
      }
      for (let by = s.y + 48; by < s.y + s.h - 24; by += 72) {
        box(c, s.x, by, s.w, 10, "#241d2e");
        line(c, s.x, by + 2, s.x + s.w, by + 2, "#d8a060", 2);
      }
      box(c, s.x - 2, s.y, 4, s.h, "#ff9d6e");
    }
    return;
  }

  if (s.breakBy === "smash") {
    box(c, s.x, s.y, s.w, s.h, th.deep);
    box(c, s.x + 4, s.y + 4, s.w - 8, s.h - 8, th.stone);
    pool(c, s.x + s.w / 2, s.y + s.h / 2, s.w * 0.55, 42, "#ffaa4444");
    box(c, s.x, s.y, s.w, 4, "#ffcf76");
    for (let cx = s.x + 32; cx < s.x + s.w - 24; cx += 46) {
      line(c, cx, s.y + 2, cx + 14, s.y + 28, "#ffe694", 3);
      line(c, cx + 14, s.y + 28, cx - 8, s.y + s.h - 4, "#ff8138", 2.5);
    }
    return;
  }

  if (s.breakBy === "wall") {
    box(c, s.x, s.y, s.w, s.h, INK);
    box(c, s.x + 4, s.y + 4, s.w - 8, s.h - 8, th.stone);
    pool(c, s.x + s.w / 2, s.y + s.h / 2, 42, s.h * 0.5, "#ffd47a32");
    line(c, s.x + s.w * 0.64, s.y + 6, s.x + s.w * 0.26, s.y + s.h * 0.42, "#ffe596", 3);
    line(c, s.x + s.w * 0.26, s.y + s.h * 0.42, s.x + s.w * 0.7, s.y + s.h * 0.66, "#ffe596", 2.8);
    line(c, s.x + s.w * 0.7, s.y + s.h * 0.66, s.x + s.w * 0.32, s.y + s.h - 6, "#ff9f4d", 2.5);
    if (showCrackedHint) {
      dot(c, s.x + s.w / 2, s.y + s.h * 0.42, 4, "#fff2b8");
    }
    return;
  }

  if (s.breakBy === "barrier") {
    box(c, s.x, s.y, s.w, s.h, INK);
    box(c, s.x + 4, s.y + 4, s.w - 8, s.h - 8, "#4f2518");
    for (let by = s.y + 18; by < s.y + s.h - 14; by += 34) {
      box(c, s.x + 4, by, s.w - 8, 12, "#783a22");
      dot(c, s.x + 12, by + 6, 2.5, "#ffd078");
      dot(c, s.x + s.w - 12, by + 6, 2.5, "#ffd078");
    }
    line(c, s.x + 6, s.y + 8, s.x + s.w - 6, s.y + s.h - 8, "#d98c4a", 5);
    line(c, s.x + s.w - 6, s.y + 8, s.x + 6, s.y + s.h - 8, "#d98c4a", 5);
    return;
  }

  // --- 2. Solid Carved Bedrock Mass (Unified Deep Obsidian Stone + Quiet Hand-Cut Relief) ---
  const isDockPier = (s.biome === "dock" || s.biome === "gates") && s.y === 560 && s.w >= 160;
  box(c, s.x, s.y, s.w, s.h, s.bedrock ? "#09060e" : th.deep);

  if (s.bedrock && !isDockPier) {
    // Subtle hand-chiseled ashlar stone texture carved softly inside the dark rock silhouette
    const vx1 = Math.max(s.x, Math.floor((camX - 100) / 96) * 96);
    const vx2 = Math.min(s.x + s.w, camX + 1680);
    const vy1 = Math.max(s.y, Math.floor((camY - 60) / 48) * 48);
    const vy2 = Math.min(s.y + s.h, camY + 1040);
    for (let by = vy1; by < vy2; by += 48) {
      const row = Math.floor(by / 48);
      const shift = (row % 2) * 48;
      for (let bx = vx1 - shift; bx < vx2; bx += 96) {
        const h = (row * 11 + Math.floor(bx / 96) * 17) & 7;
        if (h === 0 || h === 4) continue;
        const rx = Math.max(s.x, bx + 2);
        const rw = Math.min(s.x + s.w, bx + 94) - rx;
        const ry = Math.max(s.y, by + 2);
        const rh = Math.min(s.y + s.h, by + 46) - ry;
        if (rw > 6 && rh > 6) {
          c.fillStyle = h & 1 ? "#0f0b17" : "#130e1c";
          c.fillRect(rx, ry, rw, rh);
          if (h === 3 && rh > 12) {
            c.fillStyle = "#1c1529";
            c.fillRect(rx + 2, ry + 1, rw - 4, 2);
          }
        }
      }
    }
  }

  // Harbor stone-and-timber quay for Surface Dock & Gates of Justice!
  if (isDockPier) {
    box(c, s.x, s.y, s.w, 38, "#291a1c");
    for (let ox = 0; ox < s.w; ox += 72) {
      const pw = Math.min(68, s.w - ox);
      box(c, s.x + ox, s.y + 4, pw, 14, "#6e4a38");
      box(c, s.x + ox, s.y + 4, pw, 3, "#c49468");
      box(c, s.x + ox + 4, s.y + 20, pw - 8, 12, "#1c151c");
    }
    box(c, s.x, s.y, s.w, 3, "#ffdca0");
    return;
  }

  const drawTop = s.bedrock ? Boolean(s.topAir) : true;
  const drawBot = s.bedrock ? Boolean(s.botAir) : true;
  const drawLeft = s.bedrock ? Boolean(s.leftAir) : true;
  const drawRight = s.bedrock ? Boolean(s.rightAir) : true;

  // --- 3. Sculpted Walkable Floor Flagstones (`topAir`) ---
  if (drawTop && s.w >= 40) {
    const capH = Math.min(s.h, 36);
    box(c, s.x, s.y, s.w, capH, th.stone);
    // Hand-carved uneven beveled flagstones across the walkable top!
    let ox = 0;
    let idx = Math.floor(s.x / 40);
    while (ox < s.w) {
      const bw = Math.min(s.w - ox, 52 + ((idx * 29) % 36));
      const bh = Math.min(capH - 4, 18 + ((idx * 13) % 10));
      // Stone bevel face
      box(c, s.x + ox + 1.5, s.y + 3, bw - 3, bh, th.mid);
      // Darker bottom bevel shadow on each flagstone
      box(c, s.x + ox + 1.5, s.y + 3 + bh - 4, bw - 3, 4, th.deep);
      // Crisp top chisel catch-light
      box(c, s.x + ox + 3, s.y + 3, bw - 6, 2, th.rim + "99");
      // Occasional hand-inked crack line on a stone
      if ((idx & 3) === 1 && bw > 40) {
        line(c, s.x + ox + bw * 0.45, s.y + 3, s.x + ox + bw * 0.56, s.y + bh, INK, 1.5);
      }
      ox += bw;
      idx++;
    }
    // Crisp continuous walkable rim highlight so player ground plane is 100% unmistakable!
    box(c, s.x, s.y, s.w, 3, th.rim);

    // Organic cavern overhanging lip / subtle rock skirt (biome-tinted — NEVER out-of-place green!)
    if (th.cavern && s.w >= 80) {
      c.fillStyle = th.deep;
      c.beginPath();
      c.moveTo(s.x, s.y + capH);
      for (let rx = 0; rx <= s.w; rx += 26) {
        const dip = 4 + Math.abs(Math.sin((s.x + rx) * 0.043)) * 10;
        c.lineTo(s.x + rx, s.y + capH + dip);
      }
      c.lineTo(s.x + s.w, s.y + capH);
      c.closePath();
      c.fill();
    } else if (th.industrial) {
      for (let rx = 24; rx < s.w - 16; rx += 56) {
        dot(c, s.x + rx, s.y + 10, 2, "#d8a864");
      }
    }
  }

  // --- 4. Sculpted Vertical Walls (`leftAir` / `rightAir`) ---
  const drawWall = (isLeft: boolean) => {
    const edgeX = isLeft ? s.x : s.x + s.w;
    const dir = isLeft ? 1 : -1;
    const wy1 = Math.max(s.y, Math.floor((camY - 80) / 40) * 40);
    const wy2 = Math.min(s.y + s.h, camY + 1040);
    if (th.cavern) {
      // Sculpted organic Hollow Knight rock strata cliff edge!
      c.fillStyle = th.stone;
      c.beginPath();
      c.moveTo(edgeX, wy1);
      for (let wy = wy1; wy <= wy2; wy += 32) {
        const jut = 14 + Math.abs(Math.sin(wy * 0.027 + edgeX * 0.013)) * 14;
        c.lineTo(edgeX + dir * jut, wy);
      }
      c.lineTo(edgeX, wy2);
      c.closePath();
      c.fill();
      // Outer organic bevel lip with hand-inked rock outline
      c.fillStyle = th.mid;
      c.beginPath();
      c.moveTo(edgeX, wy1);
      for (let wy = wy1; wy <= wy2; wy += 28) {
        const out = 5 + Math.abs(Math.cos(wy * 0.041 + edgeX * 0.02)) * 6;
        c.lineTo(edgeX + dir * out, wy);
      }
      c.lineTo(edgeX, wy2);
      c.closePath();
      c.fill();
      line(c, edgeX, wy1, edgeX, wy2, th.rim + "88", 2.4);
    } else {
      // Built Gothic stone pilaster with hand-cut horizontal ashlar blocks & iron rivets!
      box(c, isLeft ? edgeX : edgeX - 18, wy1, 18, wy2 - wy1, th.stone);
      box(c, isLeft ? edgeX : edgeX - 8, wy1, 8, wy2 - wy1, th.mid);
      box(c, isLeft ? edgeX : edgeX - 2.5, wy1, 2.5, wy2 - wy1, th.rim + "99");
      for (let wy = Math.ceil(wy1 / 48) * 48; wy < wy2; wy += 48) {
        box(c, isLeft ? edgeX : edgeX - 18, wy, 18, 2.5, INK);
        if (th.industrial) {
          dot(c, edgeX + dir * 9, wy + 24, 2.1, "#cfa05e");
        }
      }
    }
  };
  if (drawLeft) drawWall(true);
  if (drawRight) drawWall(false);

  // --- 5. Chamfered Cliff & Shaft-Rim Corner Capstones ---
  if (drawTop && drawLeft) {
    box(c, s.x - 2, s.y - 1, 24, 18, th.mid);
    box(c, s.x - 2, s.y - 1, 24, 3.5, th.rim);
    line(c, s.x - 2, s.y + 17, s.x + 22, s.y + 17, INK, 2);
  }
  if (drawTop && drawRight) {
    box(c, s.x + s.w - 22, s.y - 1, 24, 18, th.mid);
    box(c, s.x + s.w - 22, s.y - 1, 24, 3.5, th.rim);
    line(c, s.x + s.w - 22, s.y + 17, s.x + s.w + 2, s.y + 17, INK, 2);
  }

  // --- 6. Sculpted Vaulted Ceilings & Organic Stalactite Canopies (`botAir`) ---
  if (drawBot) {
    box(c, s.x, s.y + s.h - 14, s.w, 14, th.stone);
    box(c, s.x, s.y + s.h - 3, s.w, 3, th.rim + "77");
    if (th.cavern && s.w >= 80) {
      const step = 52;
      for (let sx = s.x + 6; sx < s.x + s.w - 24; sx += step) {
        const h1 = 12 + Math.abs(Math.sin(sx * 0.033)) * 26;
        const h2 = 7 + Math.abs(Math.cos(sx * 0.067)) * 16;
        // Back deep silhouette crag
        c.fillStyle = INK;
        c.beginPath();
        c.moveTo(sx + 6, s.y + s.h - 1);
        c.lineTo(sx + step * 0.58, s.y + s.h + h1 + 6);
        c.lineTo(sx + step * 0.94, s.y + s.h - 1);
        c.closePath();
        c.fill();
        // Mid-tone carved rock / glacial stalactite
        c.fillStyle = s.biome === "freezing" ? "#4e9fc4" : th.stone;
        c.beginPath();
        c.moveTo(sx, s.y + s.h - 1);
        c.lineTo(sx + step * 0.42, s.y + s.h + h1);
        c.lineTo(sx + step * 0.78, s.y + s.h - 1);
        c.closePath();
        c.fill();
        // Subtle rim catch-light edge
        c.fillStyle = s.biome === "freezing" ? "#b4f2ff" : th.mid;
        c.beginPath();
        c.moveTo(sx + step * 0.14, s.y + s.h - 1);
        c.lineTo(sx + step * 0.42, s.y + s.h + h2);
        c.lineTo(sx + step * 0.48, s.y + s.h - 1);
        c.closePath();
        c.fill();
      }
    } else if (s.w >= 140) {
      // Built prison ceiling: Gothic vaulted stone ribs every 180px!
      for (let bx = s.x + 90; bx < s.x + s.w - 70; bx += 180) {
        c.fillStyle = th.stone;
        c.beginPath();
        c.moveTo(bx - 20, s.y + s.h - 2);
        c.lineTo(bx + 20, s.y + s.h - 2);
        c.lineTo(bx + 10, s.y + s.h + 16);
        c.lineTo(bx - 10, s.y + s.h + 16);
        c.closePath();
        c.fill();
        line(c, bx - 10, s.y + s.h + 16, bx + 10, s.y + s.h + 16, th.rim + "66", 2);
      }
    }
  }
}

/**
 * Draw 9 cohesive, hand-sculpted Hollow Knight / Silksong solid platform forms.
 * Every platform shares the biome's dark silhouette + crisp walkable top lip,
 * with distinct architectural geometry underneath — NEVER plain rectangular slabs!
 */
export function drawSculptedPlatform(c: Pen, p: Platform, fallbackBiome: Biome, t: number, phase3: boolean) {
  if ((p.kind === "crumble" && p.timer !== undefined && p.timer <= 0) || (phase3 && p.kind === "edge")) return;
  const { x, w, y } = p;
  const th = BIOME_THEME[p.biome ?? fallbackBiome];
  const style = p.style ?? "archBridge";

  // Helper: draw the hand-beveled stone top deck common to stone-capped platforms
  const drawFlagstoneCap = (capH = 24, rimCol = th.rim) => {
    box(c, x, y, w, capH, INK);
    box(c, x + 2, y + 2, w - 4, capH - 4, th.stone);
    let ox = 2;
    let idx = Math.floor(x / 32);
    while (ox < w - 2) {
      const bw = Math.min(w - 2 - ox, 38 + ((idx * 19) % 24));
      box(c, x + ox + 1, y + 3, bw - 2, capH - 9, th.mid);
      box(c, x + ox + 2, y + 3, bw - 4, 2, rimCol + "99");
      ox += bw;
      idx++;
    }
    box(c, x, y, w, 3.5, rimCol);
  };

  // Moving hoist chains (for oscillating hoists)
  if (p.motion) {
    for (const side of [x + 20, x + w - 20]) {
      drawIronChain(c, side, p.motion.base - 240, y - (p.motion.base - 240), 0.78);
    }
  }

  // 1. High-Speed Express Rail
  if (style === "rail") {
    for (let bx = x + 32; bx < x + w - 24; bx += 84) {
      c.fillStyle = th.deep;
      c.beginPath();
      c.moveTo(bx - 12, y + 18);
      c.lineTo(bx + 12, y + 18);
      c.lineTo(bx, y + 36);
      c.closePath();
      c.fill();
    }
    box(c, x, y, w, 19, INK);
    box(c, x, y, w, 4, GOLD);
    box(c, x, y + 12, w, 3, "#9c6434");
    for (let i = 0; i < w; i += 56) {
      line(c, x + i + 20, y + 5, x + i + 30, y + 9, GOLD, 2);
      line(c, x + i + 30, y + 9, x + i + 20, y + 13, GOLD, 2);
    }
    return;
  }

  // 2. Heavy Chain-Hoisted Cargo Lift (Silksong Deep Docks forge elevator!)
  if (style === "lift") {
    for (const dx of [44, w - 44]) {
      drawIronChain(c, x + dx, y - 760, 760, 0.88);
      box(c, x + dx - 16, y - 12, 32, 14, INK);
      box(c, x + dx - 12, y - 9, 24, 8, "#7d5432");
      dot(c, x + dx, y - 5, 3, GOLD);
    }
    // Openwork steel truss deck
    box(c, x, y, w, 36, INK);
    box(c, x + 3, y + 4, w - 6, 28, "#180f18");
    const bays = Math.max(4, Math.floor(w / 64));
    const bayW = (w - 8) / bays;
    for (let i = 0; i < bays; i++) {
      const bx = x + 4 + i * bayW;
      line(c, bx, y + 5, bx + bayW, y + 31, "#4c3948", 3);
      line(c, bx + bayW, y + 5, bx, y + 31, "#4c3948", 3);
      line(c, bx, y + 4, bx, y + 32, "#2e202c", 3);
    }
    box(c, x, y, w, 5, "#ffcf68");
    box(c, x, y + 31, w, 5, "#593b44");
    return;
  }

  // 3. Suspended Industrial Forged-Iron Truss Catwalk (Silksong Deep Docks / Citadel!)
  if (style === "truss") {
    if (!p.motion && w >= 120) {
      drawIronChain(c, x + 18, y - 180, 180, 0.45);
      drawIronChain(c, x + w - 18, y - 180, 180, 0.45);
    }
    // Forged triangular corner gussets underneath
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(x, y + 26);
    c.lineTo(x + 28, y + 26);
    c.lineTo(x, y + 48);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(x + w, y + 26);
    c.lineTo(x + w - 28, y + 26);
    c.lineTo(x + w, y + 48);
    c.closePath();
    c.fill();
    // Openwork riveted iron lattice deck
    box(c, x, y, w, 28, INK);
    box(c, x + 3, y + 4, w - 6, 20, th.deep);
    const bays = Math.max(2, Math.floor(w / 44));
    const bw = (w - 8) / bays;
    for (let i = 0; i < bays; i++) {
      const bx = x + 4 + i * bw;
      line(c, bx, y + 5, bx + bw, y + 23, th.mid, 2.5);
      line(c, bx + bw, y + 5, bx, y + 23, th.mid, 2.5);
      line(c, bx, y + 4, bx, y + 24, th.stone, 2.5);
    }
    box(c, x, y, w, 4, p.kind === "edge" ? "#ff7a6b" : th.rim);
    box(c, x, y + 23, w, 4, th.stone);
    return;
  }

  // 4. Faceted Glacial Crystal Shelf (Hollow Knight Crystal Peak!)
  if (style === "crystal") {
    const teeth = Math.max(4, Math.floor(w / 28));
    c.fillStyle = "#081c30";
    c.beginPath();
    c.moveTo(x + 2, y + 22);
    for (let i = 0; i < teeth; i++) {
      const tx1 = x + 4 + (i * (w - 8)) / teeth;
      const tx2 = x + 4 + ((i + 1) * (w - 8)) / teeth;
      const depth = 14 + Math.sin(((i + 0.5) / teeth) * Math.PI) * 26 + ((i * 7) % 8);
      c.lineTo((tx1 + tx2) / 2, y + 22 + depth);
      c.lineTo(tx2, y + 22);
    }
    c.closePath();
    c.fill();
    // Translucent cyan crystal refraction facets
    c.fillStyle = "#3d96bd88";
    c.beginPath();
    c.moveTo(x + 10, y + 22);
    c.lineTo(x + w * 0.34, y + 44);
    c.lineTo(x + w * 0.68, y + 38);
    c.lineTo(x + w - 10, y + 22);
    c.closePath();
    c.fill();
    drawFlagstoneCap(24, "#bef8ff");
    return;
  }

  // 5. Layered Organic Cavern Rock Outcrop (Hollow Knight Greenpath / Crossroads boulder shelf!)
  if (style === "outcrop") {
    const midY = y + 22;
    const segs = Math.max(6, Math.floor(w / 22));
    // Smooth organic boulder silhouette with stepped sedimentary strata underneath
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(x, midY);
    for (let i = 1; i < segs; i++) {
      const u = i / segs;
      const curve = Math.sin(u * Math.PI);
      const step = 12 + curve * 28 + Math.sin(x * 0.09 + i * 2.1) * 7;
      c.lineTo(x + u * w, midY + step);
    }
    c.lineTo(x + w, midY);
    c.closePath();
    c.fill();

    // Inner chiseled rock relief layer (tinted cleanly to biome!)
    c.fillStyle = th.stone;
    c.beginPath();
    c.moveTo(x + 6, midY);
    for (let i = 1; i < segs; i++) {
      const u = i / segs;
      const curve = Math.sin(u * Math.PI);
      const step = 6 + curve * 18 + Math.cos(x * 0.07 + i * 1.9) * 4;
      c.lineTo(x + u * w, midY + step);
    }
    c.lineTo(x + w - 6, midY);
    c.closePath();
    c.fill();

    // Subtle hand-inked rock fracture & biome-tinted dangling briar tendrils
    line(c, x + w * 0.32, midY + 2, x + w * 0.42, midY + 24, INK, 2);
    line(c, x + w * 0.68, midY + 2, x + w * 0.58, midY + 22, INK, 2);
    if (w >= 150) {
      c.strokeStyle = th.mid + "99";
      c.lineWidth = 1.6;
      for (const tx of [x + 22, x + w - 26]) {
        c.beginPath();
        c.moveTo(tx, midY + 12);
        c.quadraticCurveTo(tx + 5, midY + 28, tx - 2, midY + 40);
        c.stroke();
      }
    }
    drawFlagstoneCap(24, th.rim);
    return;
  }

  // 6. Fractured Crumbling Rubble Ledge
  if (style === "crumble") {
    const jitter = p.timer && p.timer > 0 ? Math.sin(t * 48) * 2.5 : 0;
    c.save();
    c.translate(jitter, 0);
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(x + 6, y + 22);
    c.lineTo(x + w * 0.24, y + 38);
    c.lineTo(x + w * 0.48, y + 28);
    c.lineTo(x + w * 0.74, y + 42);
    c.lineTo(x + w - 6, y + 22);
    c.closePath();
    c.fill();
    drawFlagstoneCap(25, "#ff8b60");
    for (let i = 22; i < w - 18; i += 44) {
      line(c, x + i, y + 2, x + i + 10, y + 18, INK, 3.5);
      line(c, x + i + 10, y + 18, x + i + 2, y + 26, p.timer ? "#ffb85c" : "#ff6f47", 2.2);
    }
    c.restore();
    return;
  }

  // 7. Serene Hollow Knight Sanctuary Breather Altar (`shrine`)!
  if (style === "shrine") {
    const cx = x + w / 2;
    // Soft mint-gold sanctuary aura & drifting firefly motes
    pool(c, cx, y - 22, 130, 68, "#67ffd438");
    // Sculpted Gothic pointed archway stone crest with carved inner tracery!
    c.fillStyle = th.stone;
    c.strokeStyle = INK;
    c.lineWidth = 2.8;
    c.beginPath();
    c.moveTo(cx - 48, y);
    c.lineTo(cx - 48, y - 42);
    c.quadraticCurveTo(cx - 48, y - 80, cx, y - 96);
    c.quadraticCurveTo(cx + 48, y - 80, cx + 48, y - 42);
    c.lineTo(cx + 48, y);
    c.closePath();
    c.fill();
    c.stroke();
    // Carved inner Gothic molding & stepped plinth
    c.strokeStyle = th.rim + "66";
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(cx - 38, y - 4);
    c.lineTo(cx - 38, y - 40);
    c.quadraticCurveTo(cx - 38, y - 70, cx, y - 84);
    c.quadraticCurveTo(cx + 38, y - 70, cx + 38, y - 40);
    c.lineTo(cx + 38, y - 4);
    c.stroke();
    box(c, cx - 54, y - 8, 108, 8, INK);
    box(c, cx - 52, y - 6, 104, 4, th.mid);
    // Glowing recessed sanctuary rune diamond + delicate drifting motes
    c.fillStyle = MINT;
    c.beginPath();
    c.moveTo(cx, y - 72);
    c.lineTo(cx + 12, y - 50);
    c.lineTo(cx, y - 28);
    c.lineTo(cx - 12, y - 50);
    c.closePath();
    c.fill();
    dot(c, cx, y - 50, 4.5, "#effffb");
    for (let m = 0; m < 4; m++) {
      const mx = cx + Math.sin(t * 1.4 + m * 2.1) * 44;
      const my = y - 24 - ((t * 14 + m * 22) % 68);
      dot(c, mx, my, 1.8, "#c2fff0");
    }
    // Twin flickering sanctuary candles on either side
    for (const dx of [-68, 68]) {
      box(c, cx + dx - 3, y - 16, 6, 16, "#dcd2be");
      dot(c, cx + dx, y - 20 + Math.sin(t * 7 + dx) * 1.5, 4, "#ffe28a");
      pool(c, cx + dx, y - 20, 26, 26, "#ffda7844");
    }
    // Vaulted stone arch under-deck
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(x + 4, y + 24);
    c.lineTo(x + 28, y + 48);
    c.quadraticCurveTo(cx, y + 32, x + w - 28, y + 48);
    c.lineTo(x + w - 4, y + 24);
    c.closePath();
    c.fill();
    drawFlagstoneCap(25, MINT);
    return;
  }

  // 8. Cantilevered Iron-Braced Stone Balcony (`cantilever`)
  if (style === "cantilever") {
    // Forged diagonal iron strut braces underneath both ends!
    for (const side of [-1, 1]) {
      const ex = side < 0 ? x + 10 : x + w - 10;
      const ix = side < 0 ? x + Math.min(46, w * 0.32) : x + w - Math.min(46, w * 0.32);
      line(c, ex, y + 24, ex, y + 52, INK, 7);
      line(c, ex, y + 24, ex, y + 52, th.mid, 3);
      line(c, ex, y + 46, ix, y + 24, INK, 6);
      line(c, ex, y + 46, ix, y + 24, th.mid, 2.5);
    }
    drawFlagstoneCap(24, p.kind === "edge" ? "#ff7a6b" : th.rim);
    return;
  }

  // 9. Vaulted Gothic Stone Arch Bridge (`archBridge` — default monumental stone bridge!)
  const cx = x + w / 2;
  c.fillStyle = INK;
  c.beginPath();
  c.moveTo(x + 2, y + 22);
  c.lineTo(x + 18, y + 50);
  c.quadraticCurveTo(cx, y + 28, x + w - 18, y + 50);
  c.lineTo(x + w - 2, y + 22);
  c.closePath();
  c.fill();
  c.fillStyle = th.stone;
  c.beginPath();
  c.moveTo(x + 8, y + 22);
  c.lineTo(x + 22, y + 43);
  c.quadraticCurveTo(cx, y + 25, x + w - 22, y + 43);
  c.lineTo(x + w - 8, y + 22);
  c.closePath();
  c.fill();
  // Carved keystone beneath bridge center
  box(c, cx - 8, y + 22, 16, 15, th.mid);
  drawFlagstoneCap(25, p.kind === "edge" ? "#ff7a6b" : th.rim);
}

/** Draw hand-inked creative world hazards (thorny brambles, molten magma, glacial spears, brass vents, grapple rings). */
export function drawHazard(c: Pen, hz: Hazard, t: number, reduce: boolean, phase: number) {
  if (hz.type === "lava") {
    const hw = hz.w ?? 100;
    pool(c, hz.x + hw / 2, hz.y + 4, hw * 0.65, 96, "#ff681a50");
    const mg = c.createLinearGradient(0, hz.y, 0, hz.y + hz.h + 40);
    mg.addColorStop(0, "#ffe46b");
    mg.addColorStop(0.28, "#ff601a");
    mg.addColorStop(1, "#701307");
    c.fillStyle = mg;
    c.fillRect(hz.x, hz.y, hw, hz.h + 40);
    for (let i = 0; i < hw; i += 44) {
      const wave = reduce ? 0 : Math.sin(i * 0.08 + t * 2.8) * 4;
      pool(c, hz.x + i + 22, hz.y + 8 + wave, 46, 36, "#ffd24d77");
      box(c, hz.x + i + 6, hz.y + 2 + wave * 0.5, 24, 6, "#36100a");
    }
    return;
  }

  if (hz.type === "spikes" || hz.type === "ice-pit") {
    const hw = hz.w ?? 60;
    const isIce = hz.type === "ice-pit";
    box(c, hz.x, hz.y + hz.h - 12, hw, 16, isIce ? "#0e2942" : "#18060e");
    for (let sx = hz.x; sx < hz.x + hw - 6; sx += 18) {
      const hOff = 2 + Math.abs(Math.sin(sx * 0.19)) * 14;
      const lean = Math.sin(sx * 0.37) * 5;
      c.fillStyle = isIce ? "#215a80" : "#3a0d1c";
      c.beginPath();
      c.moveTo(sx - 2, hz.y + hz.h);
      c.lineTo(sx + 9 - lean, hz.y + hOff + 7);
      c.lineTo(sx + 20, hz.y + hz.h);
      c.closePath();
      c.fill();
      c.fillStyle = isIce ? "#94e8ff" : "#8f223d";
      c.beginPath();
      c.moveTo(sx, hz.y + hz.h);
      c.lineTo(sx + 9 + lean, hz.y + hOff);
      c.lineTo(sx + 18, hz.y + hz.h);
      c.closePath();
      c.fill();
      line(c, sx + 1, hz.y + hz.h, sx + 9 + lean, hz.y + hOff, isIce ? "#e8fdff" : "#f2bba0", 1.4);
    }
    return;
  }

  if (hz.type === "abyss") {
    box(c, hz.x, hz.y, hz.w!, hz.h + 60, "#04030a");
    pool(c, hz.x + (hz.w ?? 100) / 2, hz.y + 12, (hz.w ?? 100) * 0.6, 44, "#9e66ff40");
    return;
  }

  if (hz.type === "anchor") {
    drawIronChain(c, hz.x, hz.y - 96, 84, 0.88);
    pool(c, hz.x, hz.y, 46, 46, "#ffcf5c36");
    c.strokeStyle = INK;
    c.lineWidth = 10;
    c.beginPath();
    c.arc(hz.x, hz.y, 14, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = GOLD;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(hz.x, hz.y, 14, 0, Math.PI * 2);
    c.stroke();
    dot(c, hz.x, hz.y, 7.5, INK);
    c.font = "800 12px system-ui";
    c.textAlign = "center";
    c.fillStyle = GOLD;
    c.fillText("↑", hz.x, hz.y + 4);
    return;
  }

  if (hz.type === "icicle") {
    const shakeX = phase > 0.32 && phase < 0.48 && !reduce ? Math.sin(t * 58) * 3 : 0;
    const yy = hz.y - 340 + Math.max(0, phase - 0.48) * 720;
    c.fillStyle = "#8ae4ff";
    c.beginPath();
    c.moveTo(hz.x - 10 + shakeX, yy - 58);
    c.lineTo(hz.x + 10 + shakeX, yy - 58);
    c.lineTo(hz.x + shakeX, yy);
    c.closePath();
    c.fill();
    line(c, hz.x - 3 + shakeX, yy - 56, hz.x + shakeX, yy, "#f2feff", 2.2);
    return;
  }

  // Brass thermal steam vent / seastone prism laser emitter
  const col = hz.type === "laser" ? "#ff4472" : "#ff8a39";
  box(c, hz.x - 22, hz.y - 12, 44, 12, INK);
  box(c, hz.x - 18, hz.y - 10, 36, 8, hz.type === "vent" ? "#6e3e24" : "#343e66");
  box(c, hz.x - 12, hz.y - 14, 24, 4, col);
  line(c, hz.x, hz.y - 12, hz.x, hz.y - hz.h, col, phase > 0.61 ? 18 : 2);
  if (phase > 0.61) line(c, hz.x, hz.y - 12, hz.x, hz.y - hz.h, "#fff5bd", 5);
}
