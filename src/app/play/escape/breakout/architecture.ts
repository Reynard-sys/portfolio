import { dot, type Pen } from "../cel";
import { pool } from "../prisonArt";
import {
  CRUMBLE_SECONDS, flipState, flipWarningLeft, hazardPos, retractState,
  type Biome, type Hazard, type Landmark, type Platform, type Solid,
} from "./world";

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

  if (lm.kind === "abyssMonolith") {
    // Tall carved obsidian Silksong monolith spire with etched pale runes & violet-crimson void rim
    const cx = lm.x + lm.w / 2;
    const topY = lm.y;
    const baseY = lm.y + lm.h;
    const hw = lm.w / 2;
    const breath = reduce ? 0.72 : 0.56 + 0.34 * Math.sin(t * 2.1 + cx * 0.013);

    // Subtle soft violet-crimson void aura grounding the monolith
    pool(c, cx, baseY - lm.h * 0.42, lm.w * 2.1, lm.h * 0.85, "#6b289624");
    pool(c, cx, topY + 48, lm.w * 1.4, 120, "#d13f7820");

    // Stepped obsidian plinth base
    box(c, cx - hw * 1.18, baseY - 16, lm.w * 1.18, 16, INK);
    box(c, cx - hw * 1.02, baseY - 30, lm.w * 1.02, 14, "#110a1f");
    line(c, cx - hw * 1.02, baseY - 30, cx + hw * 1.02, baseY - 30, "#a87ce655", 2);

    // Tapered Silksong obelisk silhouette with horned split-needle crown
    c.fillStyle = "#08050f";
    c.beginPath();
    c.moveTo(cx - hw * 0.82, baseY - 30);
    c.lineTo(cx - hw * 0.58, topY + lm.h * 0.24);
    c.lineTo(cx - hw * 0.26, topY + 26);
    c.lineTo(cx - hw * 0.08, topY);
    c.lineTo(cx, topY + 34);
    c.lineTo(cx + hw * 0.1, topY + 6);
    c.lineTo(cx + hw * 0.28, topY + 30);
    c.lineTo(cx + hw * 0.58, topY + lm.h * 0.24);
    c.lineTo(cx + hw * 0.82, baseY - 30);
    c.closePath();
    c.fill();

    // Inner beveled obsidian facet
    c.fillStyle = "#160e28";
    c.beginPath();
    c.moveTo(cx - hw * 0.52, baseY - 32);
    c.lineTo(cx - hw * 0.24, topY + lm.h * 0.22);
    c.lineTo(cx, topY + 46);
    c.lineTo(cx + hw * 0.16, topY + lm.h * 0.22);
    c.lineTo(cx + hw * 0.34, baseY - 32);
    c.closePath();
    c.fill();

    // Soft violet-crimson void rim lights along outer silhouette edges
    c.strokeStyle = "#b778ff66";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx - hw * 0.82, baseY - 30);
    c.lineTo(cx - hw * 0.58, topY + lm.h * 0.24);
    c.lineTo(cx - hw * 0.08, topY);
    c.stroke();

    c.strokeStyle = "#eb5c7e58";
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(cx + hw * 0.82, baseY - 30);
    c.lineTo(cx + hw * 0.58, topY + lm.h * 0.24);
    c.lineTo(cx + hw * 0.1, topY + 6);
    c.stroke();

    // Recessed pale etched Silksong runes ascending down the center seam
    c.globalAlpha = breath;
    const runeTop = topY + 76;
    const runeBot = baseY - 58;
    line(c, cx, runeTop, cx, runeBot, "#d9c2ff44", 1.5);
    const runeCount = Math.max(3, Math.floor((runeBot - runeTop) / 56));
    for (let i = 0; i < runeCount; i++) {
      const ry = runeTop + (i + 0.5) * ((runeBot - runeTop) / runeCount);
      const rw = Math.min(hw * 0.32, 9 + (i % 2) * 4);
      c.strokeStyle = i % 3 === 0 ? "#ffdce8" : "#dfd0ff";
      c.lineWidth = 1.8;
      c.beginPath();
      if (i % 2 === 0) {
        c.moveTo(cx, ry - 12);
        c.lineTo(cx + rw, ry);
        c.lineTo(cx, ry + 12);
        c.lineTo(cx - rw, ry);
        c.closePath();
      } else {
        c.moveTo(cx - rw, ry - 6);
        c.lineTo(cx, ry - 12);
        c.lineTo(cx + rw, ry - 6);
        c.moveTo(cx - rw * 0.7, ry + 7);
        c.lineTo(cx + rw * 0.7, ry + 7);
      }
      c.stroke();
      dot(c, cx, ry, 2.1, "#fff6ff");
    }
    c.restore();
    return;
  }

  if (lm.kind === "voidTendril") {
    // Writhing black ink-and-violet Abyssal Void Tendrils curving organically upward
    const baseY = lm.y + lm.h;
    const count = Math.max(5, Math.min(8, Math.round(lm.w / 22)));
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0.5 : i / (count - 1);
      const rootX = lm.x + u * lm.w;
      const seed = rootX * 0.031 + i * 1.9;
      const reachH = lm.h * (0.58 + 0.44 * Math.sin(seed * 1.7) * 0.5 + 0.22);
      const sway1 = reduce ? Math.sin(seed) * 14 : Math.sin(t * (1.8 + (i % 3) * 0.45) + seed) * 24;
      const sway2 = reduce ? Math.cos(seed) * 18 : Math.sin(t * (2.4 + (i % 2) * 0.5) + seed + 1.4) * 34;
      const tipX = rootX + sway2 * 0.85;
      const tipY = baseY - reachH;
      const baseW = 7 + (i % 3) * 3;
      const cp1x = rootX + sway1 * 0.55;
      const cp1y = baseY - reachH * 0.36;
      const cp2x = rootX - sway1 * 0.4 + sway2 * 0.65;
      const cp2y = baseY - reachH * 0.74;

      // Tapered ink-black sinuous tentacle silhouette
      c.fillStyle = "#06030d";
      c.beginPath();
      c.moveTo(rootX - baseW, baseY + 6);
      c.bezierCurveTo(cp1x - baseW * 0.68, cp1y, cp2x - baseW * 0.28, cp2y, tipX, tipY);
      c.bezierCurveTo(cp2x + baseW * 0.28, cp2y, cp1x + baseW * 0.68, cp1y, rootX + baseW, baseY + 6);
      c.closePath();
      c.fill();

      // Delicate glowing violet-crimson void rim along one edge
      c.strokeStyle = i % 3 === 0 ? "#e05a8468" : "#a866ff6e";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(rootX - baseW * 0.82, baseY);
      c.bezierCurveTo(cp1x - baseW * 0.54, cp1y, cp2x - baseW * 0.22, cp2y, tipX, tipY);
      c.stroke();

      // Drifting tiny void speck near curling tip
      const speckY = tipY - 8 - (reduce ? 6 : ((t * 22 + i * 17) % 24));
      dot(c, tipX + Math.sin(seed + t * 2.2) * 5, speckY, 1.8, i % 2 === 0 ? "#c88aff99" : "#ff8ea688");
    }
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

  if (s.closedWhen) {
    // Heavy riveted gilded-iron sea bulkhead deck (slams shut over the 0m Abyssal Aperture!)
    const { x, y, w, h } = s;
    const cx = x + w / 2;
    box(c, x - 3, y - 2, w + 6, h + 4, INK);
    box(c, x, y, w, h, "#19202e");
    box(c, x + 2, y + 4, w - 4, h - 10, "#2b364a");
    box(c, x + 4, y + 6, w - 8, 9, "#3d4c66");

    // Heavy structural seam plates, vertical gussets & diagonal brass bracing
    for (let px = x + 36; px < x + w - 20; px += 48) {
      box(c, px - 2, y + 3, 4, h - 6, "#10141f");
      line(c, px - 12, y + h - 6, px, y + 8, "#4b597388", 2.5);
      line(c, px + 12, y + h - 6, px, y + 8, "#10141f", 2.5);
    }

    // Double rows of chunky brass-gold bulkhead rivets
    for (let rx = x + 16; rx < x + w - 10; rx += 24) {
      for (const ry of [y + 11, y + h - 10]) {
        dot(c, rx, ry, 3.2, "#120e0c");
        dot(c, rx, ry, 2.2, "#d8a452");
        dot(c, rx - 0.6, ry - 0.6, 0.9, "#fff1c2");
      }
    }

    // Center gilded sea-gate diamond seal emblem
    c.fillStyle = "#141016";
    c.beginPath();
    c.moveTo(cx, y + 6);
    c.lineTo(cx + 18, y + h / 2);
    c.lineTo(cx, y + h - 6);
    c.lineTo(cx - 18, y + h / 2);
    c.closePath();
    c.fill();
    c.strokeStyle = GOLD;
    c.lineWidth = 2.2;
    c.stroke();
    dot(c, cx, y + h / 2, 4.2, "#fff1bd");

    // Crisp gilded walkable deck top rim & heavy bolted bottom flange
    box(c, x, y, w, 4, "#ffe69c");
    box(c, x, y + h - 4, w, 4, "#7a5b32");
    line(c, x, y + 4, x + w, y + 4, "#8a602e", 1.5);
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
export function drawSculptedPlatform(c: Pen, p: Platform, fallbackBiome: Biome, time: number, phase3: boolean, reduce = false) {
  const t = reduce ? 0 : time;
  if ((p.kind === "crumble" && p.timer !== undefined && p.timer <= 0) || (phase3 && p.kind === "edge")) return;
  const { x, w, y } = p;
  const th = BIOME_THEME[p.biome ?? fallbackBiome];
  const style = p.style ?? "archBridge";
  const flip = flipState(p, time);

  // Rhythmic Flip-Platform ("gone"): crisp faint pivoted edge-on hinge silhouette + dashed outline
  if (p.kind === "flip" && flip === "gone") {
    c.save();
    c.strokeStyle = th.rim + "55";
    c.lineWidth = 2;
    c.setLineDash([8, 7]);
    c.strokeRect(x + 2, y + 2, w - 4, 20);
    c.setLineDash([]);
    // Edge-on pivoted steel bar rotated vertically inside the frame
    const cy = y + 12;
    c.globalAlpha = 0.55;
    box(c, x + 6, cy - 3.5, w - 12, 7, INK);
    box(c, x + 8, cy - 2, w - 16, 4, th.mid);
    line(c, x + 12, cy - 1.5, x + w - 12, cy - 1.5, th.rim + "88", 1);
    // Faint left/right brass pivot hinge rings
    for (const px of [x + 9, x + w - 9]) {
      dot(c, px, cy, 5.5, INK);
      dot(c, px, cy, 3.6, "#8c6d3f");
      dot(c, px - 0.8, cy - 0.8, 1.3, "#ffe49e");
    }
    c.restore();
    return;
  }

  // Horizontal Moving Ferry guide rail track drawn behind the ferry deck
  if (p.motionX) {
    const railL = p.motionX.base - p.motionX.range;
    const railR = p.motionX.base + p.motionX.range + w;
    const railY = y + 30;
    c.save();
    // Recessed forged-iron channel spanning full horizontal travel
    box(c, railL - 10, railY - 6, railR - railL + 20, 12, INK);
    box(c, railL - 6, railY - 4, railR - railL + 12, 8, "#181521");
    box(c, railL - 4, railY - 2, railR - railL + 8, 4, "#3b364d");
    // Crisp top steel slide edge & subtle brass distance ticks
    line(c, railL, railY - 2, railR, railY - 2, "#9ca6bd88", 1.5);
    for (let tx = railL + 28; tx < railR - 20; tx += 48) {
      line(c, tx, railY - 4, tx, railY + 4, "#7a664088", 1.5);
    }
    // Heavy bolted forged-iron end-stops clamping both ends of the track
    for (const ex of [railL - 12, railR]) {
      box(c, ex, railY - 12, 12, 24, INK);
      box(c, ex + 2, railY - 10, 8, 20, "#3b3446");
      box(c, ex + 2, railY - 10, 8, 3, "#a898b0");
      dot(c, ex + 6, railY - 4, 2.2, GOLD);
      dot(c, ex + 6, railY + 4, 2.2, GOLD);
    }
    c.restore();
  }

  const warn = p.kind === "flip" && flip === "warn";
  const warnJitterX = warn ? Math.sin(t * 58) * 2.2 : 0;
  const warnJitterY = warn ? Math.cos(t * 64) * 0.8 : 0;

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

  c.save();
  if (warn) c.translate(warnJitterX, warnJitterY);

  // Moving hoist chains (for oscillating vertical hoists)
  if (p.motion) {
    for (const side of [x + 20, x + w - 20]) {
      drawIronChain(c, side, p.motion.base - 240, y - (p.motion.base - 240), 0.78);
    }
  }

  const drawPlatformBody = () => {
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
      if (!p.motion && !p.motionX && p.kind !== "flip" && w >= 120) {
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
      pool(c, cx, y - 22, 130, 68, "#67ffd438");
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
      for (const dx of [-68, 68]) {
        box(c, cx + dx - 3, y - 16, 6, 16, "#dcd2be");
        dot(c, cx + dx, y - 20 + Math.sin(t * 7 + dx) * 1.5, 4, "#ffe28a");
        pool(c, cx + dx, y - 20, 26, 26, "#ffda7844");
      }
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
    box(c, cx - 8, y + 22, 16, 15, th.mid);
    drawFlagstoneCap(25, p.kind === "edge" ? "#ff7a6b" : th.rim);
  };

  drawPlatformBody();

  // The lit edge burns down from both ends. Players can read the remaining
  // time even with shaking disabled, or when standing over the middle.
  if (warn || (p.kind === "crumble" && p.timer !== undefined)) {
    const left = warn ? flipWarningLeft(p, time) : (p.timer ?? 0) / CRUMBLE_SECONDS;
    const span = (w - 12) * left;
    box(c, x + 4, y + 3, w - 8, 6, INK);
    box(c, x + (w - span) / 2, y + 4, span, 4, left > 0.35 ? "#ffe38d" : "#ff784d");
  }

  // Horizontal Moving Ferry: gleaming brass roller bogies riding the guide rail underneath the deck!
  if (p.motionX) {
    const spin = (p.x - p.motionX.base) * 0.09;
    const rollerY = y + 30;
    for (const rx of [x + 24, x + w - 24]) {
      // Forged iron yoke hanging down from ferry deck
      box(c, rx - 10, y + 20, 20, 10, INK);
      box(c, rx - 7, y + 22, 14, 6, "#5e5066");
      // Gleaming brass wheel seated flush on the rail
      dot(c, rx, rollerY, 8.5, INK);
      dot(c, rx, rollerY, 6.2, "#d8a44e");
      dot(c, rx, rollerY, 3.2, "#805824");
      const sx = Math.cos(spin) * 4.5;
      const sy = Math.sin(spin) * 4.5;
      line(c, rx - sx, rollerY - sy, rx + sx, rollerY + sy, "#fff0bd", 1.6);
      dot(c, rx, rollerY, 1.8, "#fff8d6");
    }
    // Crisp top brass guide-strip accent on ferry deck
    box(c, x + 6, y, w - 12, 2.5, "#ffe49e");
  }

  // Rhythmic Flip-Platform overlays ("solid" & "warn")
  if (p.kind === "flip") {
    const rimColor = warn ? "#ffbc48" : "#fff1b8";
    // Crisp rhythmic rim accent (glowing amber warning rim during "warn")
    if (warn) {
      pool(c, x + w / 2, y + 12, w * 0.56, 48, "#ff9e3244");
      c.strokeStyle = "#ffbc48cc";
      c.lineWidth = 2.4;
      c.strokeRect(x - 1, y - 1, w + 2, 26);
    } else {
      line(c, x + 16, y + 1.5, x + w - 16, y + 1.5, rimColor + "dd", 2.2);
      // Subtle rhythmic corner pips
      for (const px of [x + w * 0.25, x + w * 0.5, x + w * 0.75]) {
        dot(c, px, y + 12, 2.1, th.rim + "bb");
      }
    }
    // Twin brass pivot pins bolted at left/right ends
    for (const px of [x + 9, x + w - 9]) {
      const py = y + 12;
      dot(c, px, py, 7.2, INK);
      dot(c, px, py, 5.2, warn ? "#ffca5c" : "#d8a44f");
      dot(c, px - 1.2, py - 1.2, 1.9, "#fff6d6");
      // Amber-gold hinge sparks spraying off the pivots during "warn"
      if (warn) {
        pool(c, px, py, 26, 26, "#ffad3866");
        for (let i = 0; i < 3; i++) {
          const ang = (t * 16 + i * 2.1 + px) % (Math.PI * 2);
          const dist = 8 + ((t * 48 + i * 7) % 14);
          line(
            c,
            px + Math.cos(ang) * 5,
            py + Math.sin(ang) * 5,
            px + Math.cos(ang) * dist,
            py + Math.sin(ang) * dist,
            i === 0 ? "#fff6cc" : "#ffae42",
            1.8,
          );
        }
      }
    }
  }

  c.restore();
}

/** Draw hand-inked creative world hazards (thorny brambles, molten magma, glacial spears, Clawline rings, Void Pogo orbs, updrafts, Silk-Soar beacon, falling boulders, patrolling sawblades, retracting floor spikes, hovering Wingmoulds & pneumatic spring bumpers). */
export function drawHazard(c: Pen, hz: Hazard, time: number, reduce: boolean, phase: number, pulse = 0) {
  // Reduced motion suppresses ornament, never moving hitboxes or warnings.
  const t = reduce ? 0 : time;
  if (hz.type === "saw") {
    // White Palace / Cogwork Core Patrolling Sawblade on recessed steel track
    const x2 = hz.x2 ?? hz.x;
    const y2 = hz.y2 ?? hz.y;
    const pos = hazardPos(hz, time);
    const r = hz.r ?? 28;
    const hasTrack = x2 !== hz.x || y2 !== hz.y;

    c.save();
    if (hasTrack) {
      // Dark recessed forged-steel track rail between (hz.x, hz.y) and (x2, y2)
      c.lineCap = "round";
      line(c, hz.x, hz.y, x2, y2, INK, 16);
      line(c, hz.x, hz.y, x2, y2, "#1c1826", 10);
      line(c, hz.x, hz.y, x2, y2, "#544f66", 3.5);
      // Recessed center rail groove ticks
      const dx = x2 - hz.x;
      const dy = y2 - hz.y;
      const len = Math.hypot(dx, dy);
      if (len > 24) {
        c.strokeStyle = "#0a0812cc";
        c.lineWidth = 2;
        c.setLineDash([8, 10]);
        c.beginPath();
        c.moveTo(hz.x, hz.y);
        c.lineTo(x2, y2);
        c.stroke();
        c.setLineDash([]);
      }
      // Riveted circular end-caps at both track terminals
      for (const [ex, ey] of [
        [hz.x, hz.y],
        [x2, y2],
      ]) {
        dot(c, ex, ey, 11.5, INK);
        dot(c, ex, ey, 8.5, "#3a354a");
        dot(c, ex, ey, 6.2, "#181521");
        dot(c, ex, ey, 3.2, "#c89b52");
        dot(c, ex - 0.8, ey - 0.8, 1.2, "#fff0c2");
      }
    }

    // Subtle crisp metallic danger/pogo halo around blade
    pool(c, pos.x, pos.y, r * 2.5, r * 2.5, "#d8e6ff28");
    pool(c, pos.x, pos.y, r * 1.65, r * 1.65, "#ff72801f");

    c.translate(pos.x, pos.y);
    c.save();
    c.rotate(reduce ? 0.2 : t * 9);

    // 12-tooth razor-sharp forged steel buzzsaw silhouette
    const teeth = 12;
    const outerR = r;
    const rootR = r * 0.72;
    c.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const aTip = ((i + 0.14) / teeth) * Math.PI * 2;
      const aBack = ((i + 0.72) / teeth) * Math.PI * 2;
      const sx = Math.cos(a0) * rootR;
      const sy = Math.sin(a0) * rootR;
      if (i === 0) c.moveTo(sx, sy);
      else c.lineTo(sx, sy);
      c.lineTo(Math.cos(aTip) * outerR, Math.sin(aTip) * outerR);
      c.lineTo(Math.cos(aBack) * rootR, Math.sin(aBack) * rootR);
    }
    c.closePath();
    c.fillStyle = INK;
    c.lineWidth = 4.2;
    c.strokeStyle = INK;
    c.lineJoin = "round";
    c.stroke();
    const bg = c.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
    bg.addColorStop(0, "#eef5ff");
    bg.addColorStop(0.55, "#9eaec6");
    bg.addColorStop(1, "#4f5c73");
    c.fillStyle = bg;
    c.fill();

    // Gleaming pale silver-white cutting bevels on each tooth edge
    c.strokeStyle = "#f7fbff";
    c.lineWidth = 1.6;
    for (let i = 0; i < teeth; i++) {
      const aTip = ((i + 0.14) / teeth) * Math.PI * 2;
      const aBack = ((i + 0.56) / teeth) * Math.PI * 2;
      c.beginPath();
      c.moveTo(Math.cos(aTip) * (outerR - 0.8), Math.sin(aTip) * (outerR - 0.8));
      c.lineTo(Math.cos(aBack) * (rootR + 1), Math.sin(aBack) * (rootR + 1));
      c.stroke();
    }

    // Dark obsidian inner gear ring with sculpted cutouts
    dot(c, 0, 0, r * 0.5, INK);
    c.strokeStyle = "#262b3b";
    c.lineWidth = Math.max(2.5, r * 0.1);
    c.beginPath();
    c.arc(0, 0, r * 0.4, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      dot(c, Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34, r * 0.08, "#05040a");
    }

    // Brass axle hub & bolt
    dot(c, 0, 0, r * 0.22, INK);
    dot(c, 0, 0, r * 0.17, "#d8a24a");
    dot(c, -r * 0.04, -r * 0.04, r * 0.07, "#fff2c2");
    c.restore();

    // Stationary top-left metallic catch-light arc so rotation reads grounded under overhead light
    c.strokeStyle = "#ffffffb8";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, r * 0.62, -2.55, -1.65);
    c.stroke();
    c.restore();
    return;
  }

  if (hz.type === "retract") {
    // White Palace Retracting Floor Spikes synchronized to `retractState(hz, time)`
    const hw = hz.w ?? 80;
    const baseY = hz.y + hz.h;
    const state = retractState(hz, time);
    const step = 16;
    const count = Math.max(2, Math.floor((hw - 4) / step));
    const span = count * step;
    const startX = hz.x + (hw - span) / 2;

    c.save();
    // Draw spikes behind the front lip of the slotted grate so they emerge physically from the floor!
    if (state === "warn") {
      // Subtle amber warning shimmer across the grate
      const shimmer = reduce ? 0.72 : 0.55 + 0.35 * Math.sin(t * 16 + hz.x * 0.05);
      c.save();
      c.globalAlpha = 0.36 * shimmer;
      pool(c, hz.x + hw / 2, baseY - 10, hw * 0.62, 34, "#ffbe48ff");
      c.restore();
      for (let i = 0; i < count; i++) {
        const cx = startX + i * step + step / 2;
        // Glinting steel spike tips peeking 7px above the grate lip
        c.fillStyle = INK;
        c.beginPath();
        c.moveTo(cx - 6, baseY - 4);
        c.lineTo(cx, baseY - 15);
        c.lineTo(cx + 6, baseY - 4);
        c.closePath();
        c.fill();
        c.fillStyle = "#c9d4e8";
        c.beginPath();
        c.moveTo(cx - 4, baseY - 5);
        c.lineTo(cx, baseY - 13);
        c.lineTo(cx + 4, baseY - 5);
        c.closePath();
        c.fill();
        line(c, cx - 2.5, baseY - 6, cx, baseY - 13, "#ffdf85", 1.4);
      }
    } else if (state === "up") {
      // Full 26px razor-sharp steel spears gleaming upward!
      pool(c, hz.x + hw / 2, baseY - 16, hw * 0.56, 40, "#dce8ff24");
      for (let i = 0; i < count; i++) {
        const cx = startX + i * step + step / 2;
        const tipY = baseY - 26;
        c.fillStyle = INK;
        c.beginPath();
        c.moveTo(cx - 7.5, baseY - 4);
        c.lineTo(cx, tipY - 2);
        c.lineTo(cx + 7.5, baseY - 4);
        c.closePath();
        c.fill();
        // Shaded right facet + gleaming steel left facet
        c.fillStyle = "#5b677d";
        c.beginPath();
        c.moveTo(cx, baseY - 5);
        c.lineTo(cx, tipY);
        c.lineTo(cx + 5.5, baseY - 5);
        c.closePath();
        c.fill();
        c.fillStyle = "#d9e4f5";
        c.beginPath();
        c.moveTo(cx - 5.5, baseY - 5);
        c.lineTo(cx, tipY);
        c.lineTo(cx, baseY - 5);
        c.closePath();
        c.fill();
        line(c, cx - 4.5, baseY - 6, cx, tipY, "#ffffff", 1.5);
      }
    }

    // Recessed dark-iron slotted floor grate anchored flush at the base
    box(c, hz.x - 2, baseY - 6, hw + 4, 11, INK);
    box(c, hz.x, baseY - 4, hw, 7, "#282230");
    box(c, hz.x, baseY - 5, hw, 2, state === "warn" ? "#ffbe55" : state === "up" ? "#eef4ff" : "#706a82");
    for (let i = 0; i < count; i++) {
      const cx = startX + i * step + step / 2;
      box(c, cx - 4, baseY - 4, 8, 5, "#07050c");
    }
    for (const rx of [hz.x + 5, hz.x + hw - 5]) {
      dot(c, rx, baseY - 0.5, 2, state === "warn" ? "#ffbe55" : "#9c8558");
    }
    c.restore();
    return;
  }

  if (hz.type === "wingmould") {
    // Invincible Armored Hovering Wingmould Bell-Shell (White Palace bounce/Clawline icon!)
    const pos = hazardPos(hz, time);
    const bob = reduce ? 0 : Math.sin(t * 3.5 + hz.x * 0.02) * 4;
    const wx = pos.x;
    const wy = pos.y + bob;
    const p = Math.max(0, Math.min(1, pulse / 0.42));
    const sc = 1 + p * 0.3 + Math.sin(p * Math.PI * 2) * p * 0.1;
    const flap = reduce ? 0.12 : Math.sin(t * 14 + hz.x * 0.03) * 0.36;

    c.save();
    // Faint dotted spirit flight-path arc when patrolling
    if (hz.x2 !== undefined || hz.y2 !== undefined) {
      const x2 = hz.x2 ?? hz.x;
      const y2 = hz.y2 ?? hz.y;
      c.strokeStyle = "#fff2c642";
      c.lineWidth = 1.6;
      c.setLineDash([4, 8]);
      c.beginPath();
      c.moveTo(hz.x, hz.y);
      c.lineTo(x2, y2);
      c.stroke();
      c.setLineDash([]);
      for (const [ax, ay] of [
        [hz.x, hz.y],
        [x2, y2],
      ]) {
        c.fillStyle = "#fff2c655";
        c.beginPath();
        c.moveTo(ax, ay - 4);
        c.lineTo(ax + 4, ay);
        c.lineTo(ax, ay + 4);
        c.lineTo(ax - 4, ay);
        c.closePath();
        c.fill();
      }
    }

    c.translate(wx, wy);

    // Expanding ivory-gold shockwave ring on pogo / Clawline strike!
    if (p > 0) {
      const u = 1 - p;
      c.save();
      c.globalAlpha = p * 0.92;
      c.strokeStyle = "#fff6d6";
      c.lineWidth = 2.2 + p * 4;
      c.beginPath();
      c.arc(0, 0, 22 + u * 36, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    pool(c, 0, -2, 72 * sc, 64 * sc, p > 0 ? "#fff2c67e" : "#ffe9b836");
    c.scale(sc, sc);

    // Delicate fluttering pale ivory filigree wings on both sides
    for (const side of [-1, 1]) {
      c.save();
      c.translate(side * 12, -3);
      c.scale(side, 1);
      c.rotate(flap - 0.14);
      // Outer ivory primary feather wing
      c.fillStyle = p > 0 ? "#ffffff" : "#f2e8d0";
      c.strokeStyle = INK;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(16, -20, 34, -12);
      c.quadraticCurveTo(26, 2, 16, 4);
      c.quadraticCurveTo(22, 12, 10, 14);
      c.quadraticCurveTo(4, 10, 0, 4);
      c.closePath();
      c.fill();
      c.stroke();
      // Inner translucent filigree feather ribs
      line(c, 2, 0, 24, -8, "#c7b690", 1.3);
      line(c, 2, 3, 16, 2, "#c7b690", 1.1);
      line(c, 3, 5, 11, 11, "#c7b690", 1);
      c.restore();
    }

    // Ornate carved white-gold Hollow Knight armored bell-shell carapace
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(0, -22);
    c.quadraticCurveTo(19, -15, 20, 6);
    c.lineTo(23, 14);
    c.lineTo(13, 11);
    c.lineTo(7, 17);
    c.lineTo(0, 13);
    c.lineTo(-7, 17);
    c.lineTo(-13, 11);
    c.lineTo(-23, 14);
    c.lineTo(-20, 6);
    c.quadraticCurveTo(-19, -15, 0, -22);
    c.closePath();
    c.fill();

    const sg = c.createLinearGradient(-12, -20, 12, 16);
    sg.addColorStop(0, p > 0 ? "#ffffff" : "#fff9e8");
    sg.addColorStop(0.55, p > 0 ? "#fff1c8" : "#e8dec3");
    sg.addColorStop(1, "#b8a682");
    c.fillStyle = sg;
    c.beginPath();
    c.moveTo(0, -19);
    c.quadraticCurveTo(16, -13, 17, 6);
    c.lineTo(19.5, 11.5);
    c.lineTo(12, 8.5);
    c.lineTo(6.5, 14);
    c.lineTo(0, 10.5);
    c.lineTo(-6.5, 14);
    c.lineTo(-12, 8.5);
    c.lineTo(-19.5, 11.5);
    c.lineTo(-17, 6);
    c.quadraticCurveTo(-16, -13, 0, -19);
    c.closePath();
    c.fill();

    // Subtle carved white-gold crown seam & scalloped rim trim
    line(c, 0, -19, 0, -1, "#d9b45e", 1.8);
    c.strokeStyle = "#d9b45e";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-14, 4);
    c.quadraticCurveTo(0, 1, 14, 4);
    c.stroke();

    // Dark abyssal core eye-slits & central keyhole crest
    c.fillStyle = "#08060f";
    c.beginPath();
    c.ellipse(-6.5, -2, 3.2, 5.5, 0.22, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(6.5, -2, 3.2, 5.5, -0.22, 0, Math.PI * 2);
    c.fill();
    box(c, -1.6, 2.5, 3.2, 7.5, "#08060f");
    if (p > 0) {
      dot(c, -6.5, -2, 1.8, "#fff7d6");
      dot(c, 6.5, -2, 1.8, "#fff7d6");
    }

    // Crisp crown highlight glint
    c.strokeStyle = "#ffffffe0";
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(-8, -11);
    c.quadraticCurveTo(-3, -16, 2, -16);
    c.stroke();
    c.restore();
    return;
  }

  if (hz.type === "spring") {
    // Pneumatic Coil Spring Bumper anchored flush at (hz.x, hz.y)
    const hw = hz.w ?? 68;
    const p = Math.max(0, Math.min(1, pulse / 0.34));
    const u = 1 - p;
    // Dramatic squash-then-rebound coil extension driven by `g.springPulses`
    const ext = p > 0 ? Math.sin(u * Math.PI * 3.2 - 0.55) * 20 * Math.pow(p, 0.65) : 0;
    const coilH = Math.max(6, Math.min(44, 18 + ext));
    const baseTopY = hz.y - 8;
    const plateBotY = baseTopY - coilH;
    const plateTopY = plateBotY - 10;

    c.save();
    // Glowing rebound burst aura when fired
    if (p > 0) {
      c.save();
      c.globalAlpha = 0.58 * p;
      pool(c, hz.x, plateTopY, hw * 1.15, 68, "#ffe07aff");
      c.restore();
      c.save();
      c.globalAlpha = p * 0.85;
      c.strokeStyle = "#fff2bd";
      c.lineWidth = 2.6 * p + 1;
      c.beginPath();
      c.ellipse(hz.x, plateTopY - u * 18, hw * 0.42 + u * 26, 8 + u * 8, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // Coiled steel accordion springs compressing & stretching smoothly
    const turns = 4;
    const springSpan = hw * 0.58;
    c.lineJoin = "round";
    c.lineCap = "round";
    const traceCoil = () => {
      c.beginPath();
      c.moveTo(hz.x - springSpan * 0.46, baseTopY);
      for (let i = 1; i <= turns; i++) {
        const ySeg = baseTopY - (i / turns) * coilH;
        const xSeg = hz.x + (i % 2 === 1 ? springSpan * 0.5 : -springSpan * 0.5);
        c.lineTo(i === turns ? hz.x + springSpan * 0.46 : xSeg, ySeg);
      }
    };
    traceCoil();
    c.strokeStyle = INK;
    c.lineWidth = 8.5;
    c.stroke();
    traceCoil();
    c.strokeStyle = "#9aa7bd";
    c.lineWidth = 4.2;
    c.stroke();
    traceCoil();
    c.strokeStyle = "#eef4ff";
    c.lineWidth = 1.4;
    c.stroke();

    // Heavy bolted dark-iron base plate grounded at (hz.x, hz.y)
    box(c, hz.x - hw / 2 - 2, baseTopY - 2, hw + 4, 12, INK);
    box(c, hz.x - hw / 2, baseTopY, hw, 8, "#2d2838");
    box(c, hz.x - hw / 2, baseTopY, hw, 2, "#7d7791");
    for (const bx of [hz.x - hw / 2 + 8, hz.x + hw / 2 - 8]) {
      dot(c, bx, baseTopY + 4, 2.8, INK);
      dot(c, bx, baseTopY + 4, 1.8, "#d8a44f");
    }

    // Gleaming gold-and-crimson cushioned launch plate on top
    const plateW = hw * 0.94;
    box(c, hz.x - plateW / 2 - 2, plateTopY - 2, plateW + 4, 14, INK);
    // Crimson cushion body
    box(c, hz.x - plateW / 2, plateTopY + 2, plateW, 8, "#c93048");
    box(c, hz.x - plateW / 2 + 4, plateTopY + 3, plateW - 8, 4, "#f0586e");
    // Gleaming gold top rim & bolted flange
    box(c, hz.x - plateW / 2 - 1, plateTopY, plateW + 2, 3.5, "#ffe48f");
    box(c, hz.x - plateW / 2, plateTopY + 8.5, plateW, 2.5, "#b88234");
    for (const dx of [-plateW * 0.34, 0, plateW * 0.34]) {
      dot(c, hz.x + dx, plateTopY + 5.5, 2, "#fff2c2");
    }

    // Crisp directional launch chevrons (↑, ↗, or ↖ based on hz.vx)
    const dirAngle =
      hz.vx && Math.abs(hz.vx) > 20 ? Math.sign(hz.vx) * 0.48 : 0;
    const bobC = reduce ? 0 : (t * 28) % 14;
    c.translate(hz.x, plateTopY - 12);
    c.rotate(dirAngle);
    for (let i = 0; i < 2; i++) {
      const cy = -i * 10 - bobC * 0.6;
      const a = 0.85 - i * 0.25;
      c.save();
      c.globalAlpha = a;
      c.strokeStyle = INK;
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(-9, cy + 5);
      c.lineTo(0, cy - 3);
      c.lineTo(9, cy + 5);
      c.stroke();
      c.strokeStyle = i === 0 ? "#ffe68e" : "#ff6b6b";
      c.lineWidth = 2.1;
      c.beginPath();
      c.moveTo(-9, cy + 5);
      c.lineTo(0, cy - 3);
      c.lineTo(9, cy + 5);
      c.stroke();
      c.restore();
    }
    c.restore();
    return;
  }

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

  if (hz.type === "ring") {
    // Forged brass-and-crimson Silksong Clawline Ring suspended on a chain
    const sway = reduce ? 0 : Math.sin(t * 2.1 + hz.x * 0.02) * 0.04;
    const gleam = reduce ? 0.85 : 0.72 + 0.28 * Math.sin(t * 4.2 + hz.x * 0.017);
    c.save();
    c.translate(hz.x, hz.y - 84);
    c.rotate(sway);
    drawIronChain(c, 0, 0, 68, 0.9);
    c.translate(0, 84);

    // Warm crimson-gold outer halo
    c.save();
    c.globalAlpha = gleam;
    pool(c, 0, 0, 62, 62, "#ff683e38");
    pool(c, 0, 0, 42, 42, "#ffd97044");
    c.restore();

    // Forged iron yoke clasp joining chain to ring
    box(c, -6, -24, 12, 10, INK);
    box(c, -4, -22, 8, 6, "#c9964c");

    // Outer brass-and-crimson Clawline hoop
    c.strokeStyle = INK;
    c.lineWidth = 11.5;
    c.beginPath();
    c.arc(0, 0, 17, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "#d99f4c";
    c.lineWidth = 6.2;
    c.beginPath();
    c.arc(0, 0, 17, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "#d9364e";
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(0, 0, 17, -0.75, 0.75);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 17, Math.PI - 0.75, Math.PI + 0.75);
    c.stroke();
    c.strokeStyle = "#fff1bd";
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, 0, 18.6, -2.3, -1.1);
    c.stroke();

    // Glowing gold-crimson inner diamond core
    dot(c, 0, 0, 9.5, INK);
    c.fillStyle = "#ff5b4a";
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(8, 0);
    c.lineTo(0, 8);
    c.lineTo(-8, 0);
    c.closePath();
    c.fill();
    dot(c, 0, 0, 3.6, "#fff5c8");

    // Crisp horizontal diamond/chevron glint (↔) so Clawline reads instantly!
    const spread = reduce ? 26 : 25 + Math.sin(t * 4.5 + hz.x * 0.03) * 3.5;
    for (const sgn of [-1, 1]) {
      const cx = sgn * spread;
      c.strokeStyle = INK;
      c.lineWidth = 4.6;
      c.beginPath();
      c.moveTo(cx - sgn * 5, -6);
      c.lineTo(cx + sgn * 2, 0);
      c.lineTo(cx - sgn * 5, 6);
      c.stroke();
      c.strokeStyle = GOLD;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx - sgn * 5, -6);
      c.lineTo(cx + sgn * 2, 0);
      c.lineTo(cx - sgn * 5, 6);
      c.stroke();
    }
    c.restore();
    return;
  }

  if (hz.type === "orb") {
    // Pulsing Abyssal Void Pogo Orb with elastic scale-burst glow driven by `pulse` (0..0.45)
    const p = Math.max(0, Math.min(1, pulse / 0.45));
    const idle = reduce ? 1 : 0.96 + 0.06 * Math.sin(t * 4.2 + hz.x * 0.025 + hz.y * 0.013);
    const burst = 1 + p * 0.44 + Math.sin(p * Math.PI * 2) * p * 0.14;
    const sc = idle * burst;

    c.save();
    c.translate(hz.x, hz.y);

    // Expanding shockwave halo when struck/pogo'd
    if (p > 0) {
      const u = 1 - p;
      c.save();
      c.globalAlpha = p * 0.9;
      c.strokeStyle = "#f2d6ff";
      c.lineWidth = 2 + p * 4;
      c.beginPath();
      c.arc(0, 0, 22 + u * 34, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // Layered violet-crimson void soul glow
    pool(c, 0, 0, 68 * sc, 68 * sc, p > 0 ? "#e29cff88" : "#9c40ff40");
    pool(c, 0, 0, 42 * sc, 42 * sc, "#e64a7836");

    // Orbiting void motes
    for (let i = 0; i < 3; i++) {
      const ang = (reduce ? 0 : t * 2.4) + (i * Math.PI * 2) / 3 + hz.x * 0.01;
      const rx = Math.cos(ang) * (25 + p * 8);
      const ry = Math.sin(ang) * (17 + p * 5);
      dot(c, rx, ry, i === 0 ? 3.2 : 2.3, i === 2 ? "#ff92b0" : "#ebd8ff");
    }

    c.scale(sc, sc);
    // Dark obsidian-violet bulb body
    dot(c, 0, 0, 18.5, INK);
    const og = c.createRadialGradient(-4, -5, 2, 0, 0, 18);
    og.addColorStop(0, p > 0 ? "#fff5ff" : "#b45dff");
    og.addColorStop(0.45, "#5c1b78");
    og.addColorStop(1, "#120624");
    c.fillStyle = og;
    c.beginPath();
    c.arc(0, 0, 16.5, 0, Math.PI * 2);
    c.fill();

    // Bright pale outer soul ring
    c.strokeStyle = p > 0 ? "#ffffff" : "#f0e0ff";
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(0, 0, 17, 0, Math.PI * 2);
    c.stroke();

    // Crimson inner core diamond & crisp white specular crescent
    c.fillStyle = p > 0 ? "#fff4ff" : "#ff6392";
    c.beginPath();
    c.moveTo(0, -7.5);
    c.lineTo(5.5, 0);
    c.lineTo(0, 7.5);
    c.lineTo(-5.5, 0);
    c.closePath();
    c.fill();
    c.strokeStyle = "#ffffffdd";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, 11.5, -2.55, -1.55);
    c.stroke();

    c.restore();
    return;
  }

  if (hz.type === "updraft") {
    // Luminous rising thermal/wind updraft column rising `hz.h` pixels upward from `hz.y`
    const hw = hz.w ?? 140;
    const topY = hz.y - hz.h;
    c.save();

    // Soft glowing wind column wash
    const ug = c.createLinearGradient(0, hz.y, 0, topY);
    ug.addColorStop(0, "rgba(255, 224, 152, 0.24)");
    ug.addColorStop(0.28, "rgba(210, 246, 255, 0.16)");
    ug.addColorStop(0.78, "rgba(205, 240, 255, 0.08)");
    ug.addColorStop(1, "rgba(205, 240, 255, 0)");
    c.fillStyle = ug;
    c.fillRect(hz.x - hw / 2, topY, hw, hz.h);

    // Subtle brass thermal vent grate anchored at base `hz.y`
    box(c, hz.x - hw * 0.46, hz.y - 6, hw * 0.92, 10, INK);
    box(c, hz.x - hw * 0.42, hz.y - 4, hw * 0.84, 5, "#594330");
    for (let gx = hz.x - hw * 0.36; gx <= hz.x + hw * 0.36; gx += 18) {
      box(c, gx - 2, hz.y - 6, 4, 9, "#1c1310");
    }
    pool(c, hz.x, hz.y - 8, hw * 0.55, 34, "#ffde9242");

    // Swaying translucent air ribbons ascending continuously
    const ribbons = 5;
    for (let i = 0; i < ribbons; i++) {
      const rxBase = hz.x - hw * 0.38 + (i / (ribbons - 1)) * hw * 0.76;
      const scroll = reduce ? 0 : ((t * (165 + (i % 3) * 32) + i * 73) % (hz.h + 80));
      const segTop = Math.max(topY, hz.y - scroll - 90);
      const segBot = Math.min(hz.y - 6, hz.y - scroll + 30);
      if (segBot <= segTop + 12) continue;
      const alpha = Math.min(1, (hz.y - segTop) / 140) * Math.min(1, (segTop - topY + 90) / 110);
      c.strokeStyle = i % 2 === 0 ? `rgba(240,252,255,${(0.45 * alpha).toFixed(2)})` : `rgba(255,226,158,${(0.36 * alpha).toFixed(2)})`;
      c.lineWidth = i % 2 === 0 ? 2.4 : 1.8;
      c.beginPath();
      for (let sy = segBot; sy >= segTop; sy -= 16) {
        const wave = Math.sin(sy * 0.04 + (reduce ? 0 : t * 4.5) + i * 1.4) * 9;
        if (sy === segBot) c.moveTo(rxBase + wave, sy);
        else c.lineTo(rxBase + wave, sy);
      }
      c.stroke();
    }

    // Subtle rising wind chevron sigils & golden-white sparks
    for (let i = 0; i < 4; i++) {
      const cy = hz.y - 36 - (reduce ? (i / 4) * (hz.h - 60) : ((t * 145 + i * (hz.h / 4)) % (hz.h - 24)));
      const a = 0.45 * Math.sin(Math.min(1, (hz.y - cy) / hz.h) * Math.PI);
      c.strokeStyle = `rgba(255,244,204,${a.toFixed(2)})`;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(hz.x - 16, cy + 8);
      c.lineTo(hz.x, cy - 4);
      c.lineTo(hz.x + 16, cy + 8);
      c.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const frac = reduce ? (i + 0.5) / 10 : ((t * 0.55 + i * 0.13) % 1);
      const sx = hz.x + Math.sin(i * 2.9 + (reduce ? 0 : t * 2.4)) * hw * 0.38;
      const sy = hz.y - frac * hz.h;
      dot(c, sx, sy, 1.5 + (i % 2) * 0.9, i % 3 === 0 ? "#fff8d6cc" : "#d9f7ffaa");
    }
    c.restore();
    return;
  }

  if (hz.type === "soar") {
    // Monumental Golden Silk-Soar Beacon — transcendent Stage 4 Escape the Abyss ascent shaft!
    const hw = hz.w ?? 140;
    const topY = hz.y - hz.h;
    const pulseG = reduce ? 0.9 : 0.8 + 0.2 * Math.sin(t * 3.1);
    c.save();

    // Wide outer golden atmospheric bloom shaft
    const outer = c.createLinearGradient(0, hz.y, 0, topY);
    outer.addColorStop(0, `rgba(255, 224, 128, ${(0.34 * pulseG).toFixed(2)})`);
    outer.addColorStop(0.45, `rgba(255, 238, 178, ${(0.22 * pulseG).toFixed(2)})`);
    outer.addColorStop(1, "rgba(255, 250, 220, 0.38)");
    c.fillStyle = outer;
    c.fillRect(hz.x - hw * 0.72, topY, hw * 1.44, hz.h + 12);

    // Focused radiant core light pillar
    const core = c.createLinearGradient(hz.x - hw * 0.36, 0, hz.x + hw * 0.36, 0);
    core.addColorStop(0, "rgba(255, 232, 148, 0)");
    core.addColorStop(0.5, `rgba(255, 252, 228, ${(0.42 * pulseG).toFixed(2)})`);
    core.addColorStop(1, "rgba(255, 232, 148, 0)");
    c.fillStyle = core;
    c.fillRect(hz.x - hw * 0.36, topY, hw * 0.72, hz.h);

    // Double-helix weaving ascending silk threads
    for (let strand = 0; strand < 3; strand++) {
      const phaseS = (strand * Math.PI * 2) / 3;
      c.strokeStyle = strand === 0 ? "#fff9e0d8" : "#ffd875b8";
      c.lineWidth = strand === 0 ? 2.6 : 1.8;
      c.beginPath();
      for (let sy = hz.y; sy >= topY; sy -= 12) {
        const u = (hz.y - sy) / hz.h;
        const amp = hw * (0.28 + 0.08 * Math.sin(u * Math.PI));
        const sx = hz.x + Math.sin(sy * 0.028 - (reduce ? 0 : t * 4.4) + phaseS) * amp;
        if (sy === hz.y) c.moveTo(sx, sy);
        else c.lineTo(sx, sy);
      }
      c.stroke();
    }

    // Rising sacred chevron sigils
    for (let i = 0; i < 4; i++) {
      const prog = reduce ? (i + 0.5) / 4 : ((t * 0.65 + i * 0.25) % 1);
      const cy = hz.y - 24 - prog * (hz.h - 48);
      const alpha = 0.65 * Math.sin(prog * Math.PI);
      c.strokeStyle = `rgba(255, 246, 200, ${alpha.toFixed(2)})`;
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(hz.x - 24, cy + 12);
      c.lineTo(hz.x, cy - 8);
      c.lineTo(hz.x + 24, cy + 12);
      c.stroke();
    }

    // Ascending golden-white luminous motes
    for (let i = 0; i < 14; i++) {
      const frac = reduce ? (i + 0.3) / 14 : ((t * (0.48 + (i % 3) * 0.1) + i * 0.11) % 1);
      const sx = hz.x + Math.sin(i * 2.1 + (reduce ? 0 : t * 2.2)) * hw * 0.44;
      const sy = hz.y - frac * hz.h;
      dot(c, sx, sy, 1.8 + (i % 3) * 0.85, i % 2 === 0 ? "#fffbe6e6" : "#ffd66ec8");
    }

    // Glowing rune crest inlaid onto the summit altar floor at (hz.x, hz.y)
    pool(c, hz.x, hz.y - 6, hw * 0.8, 44, "#ffe68c72");
    c.save();
    c.translate(hz.x, hz.y - 3);
    c.scale(1, 0.34);
    c.strokeStyle = "#fff1b8";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 0, hw * 0.4, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = GOLD;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, hw * 0.25, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    // Vertical needle-rune emblem hovering just above the crest
    c.fillStyle = "#fff9e0";
    c.beginPath();
    c.moveTo(hz.x, hz.y - 52);
    c.lineTo(hz.x + 12, hz.y - 26);
    c.lineTo(hz.x, hz.y - 10);
    c.lineTo(hz.x - 12, hz.y - 26);
    c.closePath();
    c.fill();
    c.strokeStyle = GOLD;
    c.lineWidth = 2;
    c.stroke();
    c.restore();
    return;
  }

  if (hz.type === "boulder") {
    // Telegraphed Falling Abyssal Boulder (phase < 0.42: molten crack + dust; >= 0.42: plunging boulder + ember tail)
    c.save();
    if (phase < 0.42) {
      const u = phase / 0.42;
      const shake = reduce ? 0 : Math.sin(t * 62 + hz.x) * (1.5 + u * 3.5);

      // Subtle vertical heat-shimmer path warning
      c.strokeStyle = `rgba(255, 118, 56, ${(0.08 + u * 0.16).toFixed(2)})`;
      c.setLineDash([8, 12]);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(hz.x, hz.y + 8);
      c.lineTo(hz.x, hz.y + hz.h);
      c.stroke();
      c.setLineDash([]);

      // Glowing molten fracture crack across the ceiling rock
      c.save();
      c.globalAlpha = 0.28 + u * 0.42;
      pool(c, hz.x, hz.y + 6, 48 + u * 30, 32 + u * 20, "#ff6c24ff");
      c.restore();
      c.strokeStyle = "#ffb858";
      c.lineWidth = 2.6 + u * 1.4;
      c.beginPath();
      c.moveTo(hz.x - 28, hz.y + 2);
      c.lineTo(hz.x - 12, hz.y + 12);
      c.lineTo(hz.x, hz.y + 4);
      c.lineTo(hz.x + 14, hz.y + 15);
      c.lineTo(hz.x + 30, hz.y + 3);
      c.stroke();
      line(c, hz.x - 12, hz.y + 12, hz.x + 14, hz.y + 15, "#fff2bd", 1.5);

      // Trembling volcanic boulder nub emerging beneath the crack
      c.fillStyle = "#1a0b12";
      c.strokeStyle = "#ff7838";
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(hz.x - 18 + shake, hz.y);
      c.lineTo(hz.x - 12 + shake, hz.y + 14 + u * 10);
      c.lineTo(hz.x + 2 + shake, hz.y + 20 + u * 12);
      c.lineTo(hz.x + 15 + shake, hz.y + 13 + u * 9);
      c.lineTo(hz.x + 20 + shake, hz.y);
      c.closePath();
      c.fill();
      c.stroke();

      // Trembling warning dust & falling embers
      for (let i = 0; i < 6; i++) {
        const df = reduce ? (i + 0.5) / 6 : ((t * (2.6 + (i % 2) * 0.9) + i * 0.21) % 1);
        const dx = hz.x + Math.sin(i * 3.7 + hz.x * 0.02) * 24;
        const dy = hz.y + 16 + df * (48 + u * 110);
        dot(c, dx, dy, 1.8 + (i % 2), i % 3 === 0 ? "#ffcf76cc" : "#b89aa899");
      }
      c.restore();
      return;
    }

    // Active plunging volcanic boulder matching `run.ts` (`by = h.y + ((u - 0.42) / 0.58) * h.h`)
    const fallFrac = Math.min(1, (phase - 0.42) / 0.58);
    const by = hz.y + fallFrac * hz.h;
    const tailLen = Math.min(by - hz.y, 130);

    // Lingering molten scorch crack at ceiling
    pool(c, hz.x, hz.y + 4, 42, 24, "#ff682240");

    // Fiery ember comet tail streaking upward
    if (tailLen > 8) {
      const tg = c.createLinearGradient(0, by, 0, by - tailLen);
      tg.addColorStop(0, "rgba(255, 226, 120, 0.72)");
      tg.addColorStop(0.35, "rgba(255, 92, 30, 0.46)");
      tg.addColorStop(1, "rgba(180, 32, 60, 0)");
      c.fillStyle = tg;
      c.beginPath();
      c.moveTo(hz.x - 24, by - 4);
      c.lineTo(hz.x - 7, by - tailLen);
      c.lineTo(hz.x + 7, by - tailLen);
      c.lineTo(hz.x + 24, by - 4);
      c.closePath();
      c.fill();
      for (let i = 0; i < 6; i++) {
        const ef = ((i + 0.5) / 6);
        dot(
          c,
          hz.x + Math.sin(i * 4.1 + (reduce ? 0 : t * 18)) * (16 * (1 - ef * 0.5)),
          by - ef * tailLen,
          2.2 + (i % 2) * 1.2,
          i % 2 === 0 ? "#ffe896" : "#ff6c2b",
        );
      }
    }

    // Jagged obsidian-and-magma boulder silhouette
    c.translate(hz.x, by);
    if (!reduce) c.rotate(fallFrac * Math.PI * 1.6);
    pool(c, 0, 0, 56, 56, "#ff5c1a4c");
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(-26, -8);
    c.lineTo(-14, -27);
    c.lineTo(8, -25);
    c.lineTo(25, -11);
    c.lineTo(23, 14);
    c.lineTo(6, 27);
    c.lineTo(-16, 23);
    c.lineTo(-27, 8);
    c.closePath();
    c.fill();
    c.fillStyle = "#2b1218";
    c.beginPath();
    c.moveTo(-20, -6);
    c.lineTo(-10, -21);
    c.lineTo(6, -19);
    c.lineTo(19, -8);
    c.lineTo(17, 10);
    c.lineTo(4, 21);
    c.lineTo(-13, 17);
    c.closePath();
    c.fill();
    // Molten fissure cracks radiating inside the boulder
    line(c, -10, -14, 2, -2, "#ff9238", 3);
    line(c, 2, -2, 16, 7, "#ff6022", 2.4);
    line(c, 2, -2, -9, 15, "#ffe896", 2);
    dot(c, 2, -2, 3.6, "#fff5c8");
    c.restore();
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
