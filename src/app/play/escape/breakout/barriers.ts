import type { Pen } from "../cel";
import { BIOME_THEME, drawIronChain } from "./architecture";
import { hash } from "./rock";
import { gear, gearRun } from "./scenery";
import { paint, path, poly, tone } from "./shotArt";
import type { Solid } from "./world";

// Every barrier is built into the passage it closes: a housing in the lintel, a sill in
// the floor, and one moving part between them. Opened, the moving part stays in view.
const INK = "#07050b";
const LIT = "#8fe8c8";

const slab = (c: Pen, x: number, y: number, w: number, h: number, color: string) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
const stroke = (c: Pen, pts: number[], color: string, w: number) => {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) i ? c.lineTo(pts[i], pts[i + 1]) : c.moveTo(pts[i], pts[i + 1]);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = c.lineJoin = "round";
  c.stroke();
};

/** The sign of what opens it, so a locked door is a promise and not a mystery. */
function emblem(c: Pen, need: string | undefined, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  const chevron = (dy: number) => stroke(c, [-r * 0.6, dy + r * 0.32, 0, dy - r * 0.28, r * 0.6, dy + r * 0.32], color, r * 0.2);
  if (need === "Key") {
    c.beginPath();
    c.arc(0, -r * 0.35, r * 0.34, 0, 7);
    c.strokeStyle = color;
    c.lineWidth = r * 0.2;
    c.stroke();
    stroke(c, [0, 0, 0, r * 0.8, r * 0.34, r * 0.8], color, r * 0.2);
    stroke(c, [0, r * 0.45, r * 0.26, r * 0.45], color, r * 0.18);
  } else if (need === "Climb") {
    for (const dx of [-0.42, 0, 0.42]) stroke(c, [r * (dx + 0.16), -r * 0.7, r * dx, 0, r * (dx - 0.1), r * 0.7], color, r * 0.17);
  } else if (need === "Double") {
    chevron(-r * 0.35);
    chevron(r * 0.35);
  } else if (need === "Soar" || need === "Flame") {
    stroke(c, [0, r * 0.9, 0, -r * 0.9], color, r * 0.18);
    chevron(-r * 0.62);
    stroke(c, [-r * 0.36, r * 0.5, 0, r * 0.2, r * 0.36, r * 0.5], color, r * 0.14);
  } else if (need === "Burst") {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      stroke(c, [Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85], color, r * 0.15);
    }
  } else {
    c.beginPath();
    c.arc(0, 0, r * 0.62, 0, 7);
    c.strokeStyle = color;
    c.lineWidth = r * 0.18;
    c.stroke();
    stroke(c, [0, -r * 0.62, 0, r * 0.62], color, r * 0.16);
  }
  c.restore();
}

function lamp(c: Pen, x: number, y: number, lit: number, _t: number) {
  const color = lit > 0.5 ? LIT : "#ff7a56";
  if (!gear(c, lit > 0.5 ? "lampTeal" : "lampRed", x, y + 13, 16)) {
    slab(c, x - 5, y - 6, 10, 12, INK);
    slab(c, x - 3, y - 4, 6, 8, color);
  }
}

/** Doors that stand in a passage. `open` runs from 0 to 1. */
function upright(c: Pen, s: Solid, open: number, t: number) {
  const th = BIOME_THEME[s.biome];
  const { x, y, w, h } = s;
  const cx = x + w / 2;
  const need = s.openWhen?.[0];
  const ease = open * open * (3 - 2 * open);
  const ready = open > 0;

  c.save();
  c.beginPath();
  c.rect(x - 60, y, w + 120, h);
  c.clip();
  // The moving part lifts into the lintel and leaves its foot showing
  c.translate(0, -(h - 20) * ease);
  if (gear(c, s.look === "seal" ? "vault" : s.look === "door" ? "door" : "portcullis", cx, y + h, w + 8, s.look === "seal" || s.look === "door" ? h : h + 26)) {
    // The sign of what opens it sits in the lock
    if (s.look === "seal") {
      const lock = y + h * 0.467;
      emblem(c, need, cx, lock, 10, INK);
    }
  } else if (s.look === "seal") {
    slab(c, x + 2, y - 4, w - 4, h + 2, INK);
    slab(c, x + 5, y, w - 10, h - 6, th.stone);
    slab(c, x + 5, y, Math.max(6, (w - 10) * 0.34), h - 6, th.mid);
    slab(c, x + w - 5 - Math.max(5, (w - 10) * 0.24), y, Math.max(5, (w - 10) * 0.24), h - 6, th.deep);
    for (const dy of [26, h - 34]) {
      slab(c, x + 5, y + dy, w - 10, 3, INK);
      slab(c, x + 5, y + dy + 3, w - 10, 1.4, th.rim + "66");
    }
    const color = ready ? LIT : th.glow;
    c.beginPath();
    c.arc(cx, y + h / 2, 19, 0, 7);
    c.fillStyle = INK;
    c.fill();
    c.strokeStyle = th.mid;
    c.lineWidth = 2;
    c.stroke();
    c.globalAlpha = ready ? 1 : 0.72;
    emblem(c, need, cx, y + h / 2, 12, color);
    c.globalAlpha = 1;
  } else if (s.look === "door") {
    slab(c, x + 2, y, w - 4, h - 2, INK);
    for (let i = 0; i < 4; i++) {
      const bx = x + 5 + i * ((w - 10) / 4);
      slab(c, bx, y, (w - 10) / 4 - 1.5, h - 5, i % 2 ? "#3a2320" : "#462b24");
      slab(c, bx, y, 1.4, h - 5, "#74493a");
      stroke(c, [bx + 5, y + 20 + i * 9, bx + 4, y + 62 + i * 13], "#24140f", 1.4);
    }
    for (const dy of [16, h / 2 - 9, h - 32]) {
      slab(c, x, y + dy, w, 15, INK);
      slab(c, x + 1, y + dy + 2, w - 2, 10, "#4d465c");
      slab(c, x + 1, y + dy + 2, w - 2, 1.8, "#8d86a6");
      for (const dx of [7, w - 9]) slab(c, x + dx, y + dy + 6, 3, 3, "#17131e");
    }
    c.beginPath();
    c.arc(cx, y + h / 2, 15, 0, 7);
    c.fillStyle = INK;
    c.fill();
    c.strokeStyle = "#b98a4c";
    c.lineWidth = 2.6;
    c.stroke();
    emblem(c, "Key", cx, y + h / 2, 10, ready ? LIT : "#ffcf7a");
  } else {
    // Portcullis: forged bars, cross-straps, and teeth that bite the sill
    for (let i = 0; i < 4; i++) {
      const bx = x + 6 + i * 13;
      slab(c, bx - 1.5, y - 2, 8, h - 14, INK);
      slab(c, bx, y - 2, 5, h - 16, "#3f3a4d");
      slab(c, bx, y - 2, 1.5, h - 16, "#8b84a2");
      c.beginPath();
      c.moveTo(bx - 1.5, y + h - 17);
      c.lineTo(bx + 6.5, y + h - 17);
      c.lineTo(bx + 2.5, y + h - 1);
      c.closePath();
      c.fillStyle = "#6a637d";
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 1.6;
      c.stroke();
    }
    for (let dy = 26; dy < h - 24; dy += 42) {
      slab(c, x, y + dy, w, 10, INK);
      slab(c, x + 1, y + dy + 2, w - 2, 6, "#544c63");
      for (let i = 0; i < 4; i++) slab(c, x + 7 + i * 13, y + dy + 3.5, 3, 3, "#c39a5e");
    }
  }
  c.restore();

  // Housing in the lintel, worn sill underfoot
  if (!gear(c, "lintel", cx, y + 6, 122, 32)) {
    c.beginPath();
    c.moveTo(cx - 56, y + 4);
    c.lineTo(cx - 50, y - 24);
    c.quadraticCurveTo(cx, y - 44, cx + 50, y - 24);
    c.lineTo(cx + 56, y + 4);
    c.closePath();
    c.fillStyle = INK;
    c.fill();
    c.beginPath();
    c.moveTo(cx - 51, y);
    c.lineTo(cx - 46, y - 21);
    c.quadraticCurveTo(cx, y - 39, cx + 46, y - 21);
    c.lineTo(cx + 51, y);
    c.closePath();
    c.fillStyle = th.stone;
    c.fill();
    for (let i = -2; i <= 2; i++) stroke(c, [cx + i * 17, y - 1, cx + i * 14, y - 29 + Math.abs(i) * 3], INK, 1.8);
    stroke(c, [cx - 45, y - 21, cx - 24, y - 28, cx, y - 30, cx + 24, y - 28, cx + 45, y - 21], th.rim + "88", 1.6);
  }
  for (const dir of [-1, 1]) {
    lamp(c, cx + dir * 40, y + 20, open, t);
    slab(c, cx + dir * 40 - 1.5, y, 3, 14, INK);
  }
  slab(c, x - 10, y + h - 3, w + 20, 5, INK);
  slab(c, x - 8, y + h - 2, w + 16, 2, th.mid);
}

/** Trapdoors: two leaves in a stone collar. Opened, they hang down the shaft walls. */
function trapdoor(c: Pen, s: Solid, open: number, t: number) {
  const th = BIOME_THEME[s.biome];
  const { x, y, w } = s;
  const h = Math.min(s.h, 56);
  const half = w / 2;
  const ease = 1 - (1 - open) ** 3;
  const need = s.openWhen?.find((n) => n !== "Flame") ?? s.openWhen?.[0];
  for (const dir of [-1, 1]) {
    c.save();
    c.translate(dir < 0 ? x : x + w, y + 6);
    c.scale(-dir, 1);
    c.rotate(ease * 1.5);
    if (gearRun(c, s.look === "seal" ? "sealLeaf" : "leaf", 0, -5, half, h - 4)) {
      c.restore();
      continue;
    }
    slab(c, 0, -4, half, h - 4, INK);
    if (s.look === "seal") {
      slab(c, 3, 0, half - 4, h - 12, th.stone);
      slab(c, 3, 0, half - 4, 2, th.rim + "99");
      for (let i = 40; i < half; i += 46) stroke(c, [i, 3, i - 5, h - 14], INK, 2);
    } else {
      slab(c, 3, 0, half - 4, h - 12, "#2c2836");
      for (let i = 14; i < half - 12; i += 34) {
        slab(c, i, 3, 26, h - 18, "#3b3547");
        slab(c, i, 3, 26, 1.6, "#6d6580");
        for (const [dx, dy] of [[4, 9], [20, 9], [4, h - 22], [20, h - 22]]) slab(c, i + dx, dy, 2.6, 2.6, "#c39a5e");
      }
      slab(c, 0, h * 0.34, half, 7, INK);
      slab(c, 0, h * 0.34 + 1.5, half, 3.5, "#574f68");
    }
    c.beginPath();
    c.arc(4, 2, 7, 0, 7);
    c.fillStyle = "#6a637d";
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2.4;
    c.stroke();
    c.restore();
  }
  // Hand-cut inked stone-and-iron collar piers carry the hinges on either side.
  const rimCol = s.biome === "mirror" ? "#6c849e" : tone(th.mid, 0.2);
  for (const dir of [-1, 1]) {
    const ex = dir < 0 ? x : x + w;
    const x0 = dir < 0 ? ex - 30 : ex - 5;
    const x1 = dir < 0 ? ex + 5 : ex + 30;
    const pier = path((p) => poly(p, [
      [x0, y + 1], [x1, y], [x1 - (dir < 0 ? 2 : 0), y + 26],
      [x1 - (dir < 0 ? 7 : 1), y + h + 10], [x0 + (dir > 0 ? 7 : 1), y + h + 11],
      [x0 + (dir > 0 ? 2 : 0), y + 26],
    ]));
    paint(c, pier, th.stone, 2.4, "", INK);
    c.save();
    c.clip(pier);
    c.fillStyle = th.mid;
    c.fill(path((p) => poly(p, [[x0, y], [x1, y], [x1 - 6, y + 11], [x0 + 9, y + 11], [x0 + 8, y + h + 12], [x0, y + h + 12]])));
    c.fillStyle = th.deep;
    c.fill(path((p) => poly(p, [[x1 - 8, y + 8], [x1 + 2, y + 8], [x1 + 2, y + h + 12], [x0, y + h + 12], [x0, y + h + 3], [x1 - 8, y + h + 2]])));
    stroke(c, [x0 + 2, y + 12, x1 - 2, y + 11.5], INK, 1.5);
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 2.4;
    c.lineJoin = "round";
    c.stroke(pier);
    stroke(c, [x0 + 2, y + 1.5, x1 - 2, y + 1.5], rimCol, 2.2);
    lamp(c, ex + dir * 15, y + 26, open, t);
  }
  if (open < 0.5) {
    const cx = x + half;
    const color = s.look === "seal" ? th.glow : "#ffcf7a";
    c.beginPath();
    const ring = gear(c, "hub", cx, y + h / 2 + 23, 48);
    c.arc(cx, y + h / 2 - 1, ring ? 15 : 21, 0, 7);
    c.fillStyle = INK;
    c.fill();
    if (!ring) {
      c.strokeStyle = s.look === "seal" ? th.mid : "#8a6a42";
      c.lineWidth = 3;
      c.stroke();
    }
    emblem(c, need, cx, y + h / 2 - 1, 11, color);
  }
}

/** A flaw in the wall. No glow and no arrow: a hairline, a draft, and falling grit. */
function flaw(c: Pen, s: Solid, chips: number, t: number, told: boolean) {
  const th = BIOME_THEME[s.biome];
  const smash = s.breakBy === "smash";
  const faces = smash ? [0] : s.hides ? [s.hides.x < s.x ? 1 : -1] : [-1, 1];
  for (const face of faces) {
    const seeds = smash ? Math.floor(s.w / 74) : 2 + chips;
    for (let i = 0; i < seeds; i++) {
      let px = smash ? s.x + 38 + i * 74 : face > 0 ? s.x + s.w - 3 : s.x + 3;
      let py = smash ? s.y + 3 : s.y + 48 + i * 31 + hash(s.x, i) * 14;
      const pts = [px, py];
      const steps = smash ? 4 : 4 + chips * 2;
      for (let k = 0; k < steps; k++) {
        px += smash ? (hash(i * 9 + k, s.x) - 0.5) * 38 : -face * (6 + hash(k, i + s.y) * 13);
        py += smash ? 9 + hash(k, i) * 9 : (hash(i * 7 + k, s.x) - 0.42) * 26;
        pts.push(px, py);
      }
      stroke(c, pts.map((v, n) => v + (n % 2 ? 1.4 : 1)), th.rim + (smash || chips ? "70" : "38"), 1.4);
      stroke(c, pts, "#030206", smash ? 3.4 : 2.2 + chips * 1.3);
      if (smash) stroke(c, pts, "#ff9a4a" + (Math.sin(t * 2 + i) > 0 ? "66" : "4c"), 1.1);
    }
    // Grit slips out every couple of seconds, and the draft carries a little dust
    const mouth = smash ? s.x + s.w / 2 : face > 0 ? s.x + s.w + 3 : s.x - 3;
    for (let i = 0; i < 5; i++) {
      const u = (t * 0.42 + i * 0.19 + hash(s.x, 5)) % 1;
      if (smash || u > 0.55) continue;
      const fall = u / 0.55;
      slab(c, mouth + face * (2 + i * 2 + fall * 5), s.y + 58 + fall * fall * (s.h - 62), 2.2, 2.2 + fall * 2, th.mid + "cc");
      const drift = (t * 0.3 + i * 0.23) % 1;
      c.globalAlpha = Math.sin(drift * Math.PI) * 0.35;
      slab(c, mouth + face * drift * 58, s.y + 84 + Math.sin(t + i * 2) * 9 + i * 7, 2, 2, th.rim);
      c.globalAlpha = 1;
    }
  }
}

/** What a broken plug leaves: its stones, at the foot of the passage it filled. */
function rubble(c: Pen, s: Solid) {
  if (s.breakBy === "smash") return;
  const th = BIOME_THEME[s.biome];
  const floor = s.y + s.h;
  for (let i = 0; i < 13; i++) {
    const edge = i % 2 ? 1 : 0;
    const px = s.x + (edge ? s.w : 0) + (edge ? -1 : 1) * hash(i, s.x) * 34 - (edge ? 0 : 4);
    const r = 4 + hash(i + 3, s.x) * 8;
    c.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + i;
      const m = r * (0.7 + hash(i * 6 + k, 2) * 0.5);
      const qy = floor - r * 0.45 - (i % 3 === 0 ? 5 : 0) + Math.sin(a) * m * 0.7;
      k ? c.lineTo(px + Math.cos(a) * m, qy) : c.moveTo(px + Math.cos(a) * m, qy);
    }
    c.closePath();
    c.fillStyle = i % 3 ? th.stone : th.mid;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.4;
    c.stroke();
  }
}

const opened = new WeakMap<Solid, number>();

export function drawBarrier(c: Pen, s: Solid, shut: boolean, chips: number, t: number, elapsed: number, told: boolean) {
  if (s.breakBy) {
    if (shut) flaw(c, s, chips, t, told);
    else rubble(c, s);
    return;
  }
  const was = opened.get(s) ?? (shut ? 0 : 1);
  const open = shut ? Math.max(0, was - elapsed * 5) : Math.min(1, was + elapsed * 1.5);
  opened.set(s, open);
  if (s.w > s.h) trapdoor(c, s, open, t);
  else upright(c, s, open, t);
}

/** Arena gates drop from the lintel the moment the fight begins. */
export function drawArenaGate(c: Pen, s: Solid, since: number, t: number) {
  const drop = Math.max(0, 1 - since * 5);
  upright(c, { ...s, look: "portcullis" }, drop, t);
  drawIronChain(c, s.x + s.w / 2, s.y - 26, 26, 0.7);
}
