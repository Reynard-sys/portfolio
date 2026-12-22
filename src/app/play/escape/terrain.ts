import type { Ledge, Wall } from "./levels";

type Pen = CanvasRenderingContext2D;
type Tone = { stoneA: string; stoneB: string; trim: string; accent: string; mote: string };
const ink = "#050716";
const brass = "#e3b674";

// Each quarter of the atlas is one continuous material. Tile in world space,
// never from the screen edge, so joints don't crawl when the camera moves.
const coping = 0,
  arch = 1,
  blocks = 2,
  iron = 3;
function band(
  c: Pen,
  art: HTMLImageElement | undefined,
  row: number,
  width: number,
  height: number,
  size: number,
  left = 0,
  right = width,
) {
  if (!art?.naturalWidth) return;
  const count = Math.max(1, Math.round(width / size));
  const stride = width / count;
  const sh = art.naturalHeight / 4;
  for (let i = Math.max(0, Math.floor(left / stride)); i < count && i * stride < right; i++) {
    const x = Math.round(i * stride);
    // Crop short stair risers instead of squeezing a whole wall into 24px.
    const sw = Math.round(art.naturalWidth * Math.min(1, stride / size));
    c.drawImage(art, 0, sh * row + 2, sw, sh - 4, x, 0, Math.round((i + 1) * stride) - x, height);
  }
}

function trim(c: Pen, w: number, h: number, color: string) {
  c.fillStyle = ink;
  c.fillRect(-2, -1, w + 4, h + 2);
  c.fillStyle = color;
  c.fillRect(-1, 0, w + 2, 2);
  c.fillStyle = "#414a60";
  c.fillRect(0, 2, w, h - 3);
  c.fillStyle = "#141b2c";
  c.fillRect(0, h - 3, w, 2);
  c.fillStyle = brass;
  for (const x of [4, w - 6]) c.fillRect(x, 3, 2, 2);
}

export function drawPier(
  c: Pen,
  wall: Wall,
  theme: Tone,
  art: HTMLImageElement | undefined,
  top: number,
  bottom: number,
) {
  const { x, y, w, h } = wall;
  c.save();
  c.translate(x, y);
  c.fillStyle = ink;
  c.fillRect(-2, 0, w + 4, h);
  c.fillStyle = theme.stoneB;
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(w, 0);
  c.rotate(Math.PI / 2);
  band(c, art, w > 30 ? coping : iron, h, w, w > 30 ? 145 : 100, top - y, bottom - y);
  c.restore();
  const shadow = c.createLinearGradient(0, 0, w, 0);
  shadow.addColorStop(0, theme.accent + "47");
  shadow.addColorStop(0.16, theme.stoneA + "55");
  shadow.addColorStop(0.68, ink + "aa");
  shadow.addColorStop(1, theme.accent + "40");
  c.fillStyle = shadow;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < h - 9; i += 108) {
    if (y + i < top - 12 || y + i > bottom) continue;
    c.save();
    c.translate(0, i);
    trim(c, w, 8, i ? theme.trim : theme.mote);
    c.restore();
  }
  // On each safe face, wide paired chisel marks point up the shaft.
  for (const side of ["left", "right"] as const) {
    c.save();
    if (side === "right") {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    c.fillStyle = theme.accent + "85";
    c.fillRect(0, 6, 1.6, h - 10);
    for (let i = 24; i < h - 12; i += 36) {
      if (y + i < top || y + i > bottom) continue;
      if (
        wall.spikeZones?.some(
          (z) => (z.side === side || z.side === "both") && y + i >= z.y0 - 8 && y + i <= z.y1 + 8,
        )
      )
        continue;
      c.fillStyle = theme.mote;
      c.beginPath();
      c.moveTo(0, i - 5);
      c.lineTo(6, i + 1);
      c.lineTo(6, i + 4);
      c.lineTo(0, i);
      c.fill();
    }
    c.restore();
  }
  const foot = c.createLinearGradient(0,h-60,0,h);
  foot.addColorStop(0,"#01071300");
  foot.addColorStop(1,"#010713da");
  c.fillStyle = foot;
  c.fillRect(0,Math.max(0,h-60),w,Math.min(60,h));
  c.translate(0, h - 8);
  trim(c, w, 8, theme.trim);
  c.restore();
}

function fringe(c: Pen, level: number, w: number, h: number, seed: number, theme: Tone) {
  // Non-solid details sit in shadow, below the solid lower edge.
  for (let x = 12; x < w - 9; x += 13) {
    const n = (x * 31 + seed * 17) % 53;
    if (n > 23) continue;
    const size = 3 + n * 0.46;
    c.fillStyle = level === 1 ? "#90dafa9c" : level === 4 ? "#425937" : ink;
    c.beginPath();
    c.moveTo(x - 3, h - 2);
    c.lineTo(x + 1, h + size);
    c.lineTo(x + 4, h - 2);
    c.fill();
    if (level === 4 || level === 0) {
      c.fillStyle = level === 4 ? "#567740" : "#22505a";
      c.fillRect(x - 4, 0, 10, 3);
      c.fillRect(x - 2, 2, 4, size * 0.55);
    } else if (level === 2 || level === 5) {
      c.fillStyle = theme.accent;
      c.fillRect(x, 2, 1.5, size * 0.6);
    }
  }
}

export function drawDeck(
  c: Pen,
  l: Ledge,
  theme: Tone,
  level: number,
  art: HTMLImageElement | undefined,
  left: number,
  right: number,
  top: number,
  bottom: number,
  strain: number,
) {
  const w = l.w,
    h = l.h ?? 26;
  if (l.oneWay) {
    // Slender, airy suspended Impel Down iron-and-brass catwalk grate:
    // ~9px deck + translucent lattice underside + upward chevrons so players
    // immediately read "jump-through & up-slashable perch" on sight!
    const deckH = 9;
    c.save();

    // Subtle translucent open-lattice underside truss (no solid stone block!)
    c.save();
    c.globalAlpha = 0.46;
    c.strokeStyle = "#7a8db0";
    c.lineWidth = 1.25;
    c.beginPath();
    c.moveTo(6, deckH + 7);
    c.lineTo(w - 6, deckH + 7);
    for (let x = 8; x < w - 12; x += 18) {
      const next = Math.min(w - 8, x + 18);
      c.moveTo(x, deckH);
      c.lineTo(next, deckH + 7);
      c.moveTo(next, deckH);
      c.lineTo(x, deckH + 7);
    }
    c.stroke();
    c.restore();

    // Delicate upward chevron markings signaling jump-through & up-slash affordance
    c.save();
    c.strokeStyle = "rgba(255, 224, 138, 0.58)";
    c.lineWidth = 1.5;
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let cx = 24; cx <= w - 24; cx += 32) {
      c.beginPath();
      c.moveTo(cx - 4.5, deckH + 6);
      c.lineTo(cx, deckH + 2);
      c.lineTo(cx + 4.5, deckH + 6);
      c.stroke();
    }
    c.restore();

    // Crisp dark ink casing around the slender 9px catwalk grate
    c.fillStyle = ink;
    c.fillRect(-1, -1, w + 2, deckH + 2);
    // Open iron grate body with rhythmic bright ventilation slits
    c.fillStyle = "#1c263b";
    c.fillRect(0, 2, w, deckH - 3);
    band(c,art,iron,w,deckH,78);
    c.fillStyle = theme.accent + "31";
    c.fillRect(0,0,w,deckH);
    c.fillStyle = "rgba(186, 214, 245, 0.28)";
    for (let gx = 6; gx < w - 6; gx += 9) {
      c.fillRect(gx, 3.5, 4, deckH - 5.5);
    }
    // Lower iron flange & slim brass top trim rail
    c.fillStyle = "#3e4e6e";
    c.fillRect(0, deckH - 2, w, 2);
    c.fillStyle = brass;
    c.fillRect(0, 0, w, 2.5);
    c.fillStyle = "#fff5d6";
    c.fillRect(0, 0, w, 1);

    // End-cap brass rivets
    c.fillStyle = "#ffe39c";
    for (const rx of [4, w - 7]) c.fillRect(rx, 3.5, 3, 3);
    c.restore();
    return;
  }
  c.save();
  c.fillStyle = ink;
  c.fillRect(-1, 0, w + 2, h + 1);
  if (l.foundation) {
    // A recessed arcade supports the promenade. Below the arch the wall
    // disappears into shadow, leaving the jump surface high contrast.
    const offset = 94;
    for (let y = offset + Math.max(0, Math.floor((top - offset) / 68)) * 68; y < Math.min(bottom, h); y += 68) {
      c.save();
      c.translate(0, y);
      c.globalAlpha = 0.52;
      band(c, art, blocks, w, 68, 290, left, right);
      c.restore();
    }
    c.save();
    c.translate(0, 26);
    band(c, art, w < 135 ? blocks : arch, w, 70, 320, left, right);
    c.restore();
    const shade = c.createLinearGradient(0, 32, 0, 196);
    shade.addColorStop(0, ink + "aa");
    shade.addColorStop(.09, theme.accent + "23");
    shade.addColorStop(.24, theme.stoneA + "55");
    shade.addColorStop(1, ink + "cc");
    c.fillStyle = shade;
    c.fillRect(0, 26, w, h - 26);
    const edge = Math.min(32,w/3);
    const relief = c.createLinearGradient(0,0,w,0);
    relief.addColorStop(0,theme.mote + "45");
    relief.addColorStop(edge/w,theme.accent + "00");
    relief.addColorStop(1-edge/w,ink + "00");
    relief.addColorStop(1,ink + "b5");
    c.fillStyle = relief;
    c.fillRect(0,0,w,h);
  }
  const face = l.foundation ? 26 : h;
  c.fillStyle = theme.stoneB;
  c.fillRect(0, 0, w, face);
  band(c, art, l.moveAxis ? iron : l.crumble ? blocks : coping, w, face, l.moveAxis ? 128 : 204, left, right);
  const wash = c.createLinearGradient(0, 0, 0, face);
  wash.addColorStop(0, theme.accent + "30");
  wash.addColorStop(0.4, theme.stoneA + "42");
  wash.addColorStop(1, ink + "db");
  c.fillStyle = wash;
  c.fillRect(0, 0, w, face);
  if (!l.foundation) {
    c.fillStyle = ink;
    c.fillRect(-1, h - 4, w + 2, 5);
    c.fillStyle = theme.trim;
    c.fillRect(0, h - 4, w, 1.5);
    if (!l.moveAxis) fringe(c, level, w, h, Math.round(l.x), theme);
  }
  const rim = l.crumble ? (strain ? "#ff7548" : "#ffcb85") : l.moveAxis ? brass : theme.mote;
  c.fillStyle = rim;
  c.fillRect(0, 0, w, level === 1 ? 4 : 2);
  c.fillStyle = "#ffffff9c";
  c.fillRect(0, 0, w, 1);
  if (l.crumble) {
    c.lineWidth = 1.4 + strain;
    for (let i = 1; i < 4; i++) {
      const x = (i * w) / 4;
      c.strokeStyle = ink;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x - 6, 10);
      c.lineTo(x + 2, 13);
      c.lineTo(x - 6, h);
      c.stroke();
      c.strokeStyle = rim;
      c.beginPath();
      c.moveTo(x + 2, 0);
      c.lineTo(x - 3, 9);
      if (strain) {
        c.lineTo(x + 5, 13);
        c.lineTo(x - 3, 13 + strain * (h - 13));
      }
      c.stroke();
    }
  } else if (l.moveAxis) {
    for (const x of [10, w / 2, w - 10]) {
      c.fillStyle = ink;
      c.beginPath();
      c.arc(x, h / 2, 7, 0, 2 * Math.PI);
      c.fill();
      c.strokeStyle = brass;
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = brass;
      c.fillRect(x - 2, h / 2 - 2, 4, 4);
    }
  }
  c.restore();
}

// Cantilever brackets carry shelves attached to a wall. Free platforms hang
// from the vault, with the supports behind the player and the solid rim.
export function drawSupports(c: Pen, ledge: Ledge, walls: Wall[], ceiling: number) {
  if (ledge.foundation || ledge.ice !== undefined || ledge.crumble || ledge.moveAxis) return;
  const { x, y, w, h = 26 } = ledge;
  const pier = walls.find(
    (a) => a.y <= y && a.y + a.h > y + h && (a.x + a.w === x || a.x === x + w || a.x === x || a.x + a.w === x + w),
  );
  c.save();
  if (pier) {
    const left = pier.x <= x;
    c.translate(left ? pier.x + pier.w : pier.x, y + h);
    c.scale(left ? 1 : -1, 1);
    c.fillStyle = "#0a1021";
    c.strokeStyle = "#3d465c";
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(65, 0);
    c.quadraticCurveTo(12, 9, 0, 51);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#927353";
    c.fillRect(6, 6, 5, 5);
  } else if (ledge.oneWay) {
    // Airy slender brass-pinned suspension cables for one-way catwalk perches
    c.globalAlpha = 0.42;
    for (const sx of [x + 12, x + w - 12]) {
      c.strokeStyle = "#05091a";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(sx, y);
      c.lineTo(sx, ceiling);
      c.stroke();
      c.strokeStyle = "#8a9ab8";
      c.lineWidth = 1.25;
      c.setLineDash([5, 5]);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = brass;
      c.fillRect(sx - 2.5, y - 4, 5, 4);
    }
  } else {
    c.globalAlpha = 0.65;
    for (const sx of [x + 13, x + w - 13]) {
      c.strokeStyle = "#05091a";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(sx, y);
      c.lineTo(sx, ceiling);
      c.stroke();
      c.strokeStyle = "#596079";
      c.lineWidth = 2;
      c.setLineDash([7, 5]);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = "#10162a";
      c.fillRect(sx - 5, y - 8, 10, 8);
    }
  }
  c.restore();
}

export function drawRubble(c: Pen, l: Ledge, reduce: boolean, art?: HTMLImageElement) {
  const wait = l.respawnTimer ?? 0;
  const age = Math.max(0, 2.4 - wait);
  c.save();
  c.translate(l.x, l.y);
  c.fillStyle = "#ffcc88";
  c.globalAlpha = 0.25 + 0.65 * Math.max(0, 1 - wait / 0.45);
  for (let x = 0; x < l.w - 5; x += 12) c.fillRect(x, 0, 6, 2);
  if (!reduce && age < 0.48) {
    for (let i = 0; i < 6; i++) {
      const t = Math.max(0, age - (i % 3) * 0.025);
      c.save();
      c.globalAlpha = Math.max(0, 1 - t * 2.5);
      c.translate(((i + 0.5) * l.w) / 6 + (i - 2.5) * t * 21, 10 + t * t * 960 - (i % 3) * 45 * t);
      c.rotate((i % 2 ? -1 : 1) * t * (3 + i));
      c.translate(-l.w / 12, -9);
      c.fillStyle = "#32344b";
      c.fillRect(0, 0, l.w / 6 - 1, 19);
      band(c, art, blocks, l.w / 6 - 1, 19, 36);
      c.restore();
    }
  }
  c.restore();
}
