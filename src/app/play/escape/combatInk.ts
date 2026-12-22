import { brass, cel, joint, sat } from "./cel";
import { fruitStats, type Escape } from "./engine";

type Pen = CanvasRenderingContext2D;
const paper = "#fffbea";
const ink = "#0a0b20";
const tau = Math.PI * 2;

// Local +x points away from the emitter. Two curved edges let a streak
// taper at both ends without changing line width or allocating a path.
function stroke(c: Pen, x: number, y: number, length: number, width: number, bend: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + length * 0.32, y + bend - width, x + length, y);
  c.quadraticCurveTo(x + length * 0.55, y + bend + width, x, y);
  c.fill();
}

function pressure(c: Pen, x: number, rx: number, ry: number, width: number, color: string) {
  c.fillStyle = color;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(x, 0, rx, ry, 0, s * 0.2, s * 2.82, s < 0);
    c.ellipse(x, 0, Math.max(0.1, rx - width), ry * 0.88, 0, s * 2.82, s * 0.2, s > 0);
    c.fill();
  }
}

export function drawRush(c: Pen, g: Escape, dive: boolean) {
  c.save();
  c.translate(g.player.x, g.player.y - 24);
  if (dive) c.rotate(Math.PI / 2);
  else {
    c.scale(g.dashDir, 1);
    if (g.vy < 0) c.rotate(-Math.PI / 4);
  }
  const color = dive ? g.spec.color : g.shadeActive ? "#54eeff" : "#bceaff";
  const length = dive ? 78 : 105;
  for (const s of [-1, 1]) {
    c.save();
    c.scale(1, s);
    c.fillStyle = color + "58";
    c.beginPath();
    c.moveTo(28, 0);
    c.quadraticCurveTo(17, 30, -length, 22);
    c.quadraticCurveTo(-length * 0.36, 16, -length * 0.7, 10);
    c.lineTo(8, 0);
    c.fill();
    for (let i = 0; i < 4; i++) {
      const u = (g.local * 8 + i * 0.37 + s * 0.13 + 1) % 1;
      stroke(c, 13 - u * 61, 6 + 5 * i, -length * (0.4 + u * 0.45), 4 * (1 - u), 4, i % 2 ? paper : color);
    }
    c.restore();
  }
  pressure(c, 6, 23, 32, 3, color);
  c.restore();
}

// The active frame already reaches the target. Peel the trailing edge away
// first and carry only thin fragments into the recovery.
export function drawMelee(c: Pen, g: Escape, reduce: boolean) {
  const { spec } = g;
  const age = g.swingDuration - g.swing;
  const t = g.campaign ? age / (spec.contact + .035) : age / (spec.contact * 1.55);
  if (!g.showingStrike || t >= 1) return;
  const u = reduce ? 0.35 : 1 - (1 - t) ** 3;
  const width = reduce ? 0.48 : 1 - t * t;
  const reach = spec.reach;
  const side = g.aim ? spec.sideV : spec.sideH;
  c.save();
  c.translate(g.player.x, g.player.y - 28);
  c.scale(g.strike, 1);
  c.rotate(g.aim * Math.PI / 2);
  c.scale(1, g.combo);
  if (g.fruit === "Rubber") {
    const ring = reach * (0.36 + 0.41 * u);
    pressure(c, ring, 10, side * (0.52 + u * 0.6), 3.8 * width, spec.accent);
    for (const s of [-1, 1]) {
      stroke(c, reach - 10, s * 9, -68 * width, 5 * width, s * 8, spec.color);
      stroke(c, reach - 19, s * 7, -74 * width, 2 * width, s * 3, paper);
    }
  } else {
    const tail = -side * (1.2 - 1.45 * t * t);
    const tip = side * (0.78 + 0.44 * u);
    for (let i = 0; i < 3; i++) {
      const x = reach - i * 2 * width;
      const w = (i === 0 ? 31 : i === 1 ? 21 : 9) * width;
      const start = 12 + t * 45;
      const end = 29 + t * 32;
      const mid = (tip + tail) * 0.5;
      c.fillStyle = i === 0 ? spec.color : i === 1 ? spec.accent : paper;
      c.beginPath();
      c.moveTo(start, tail);
      c.bezierCurveTo(x * 0.8, tail, x, tail * 0.62, x, mid);
      c.quadraticCurveTo(x, tip * 0.78, end, tip);
      c.quadraticCurveTo(x - w, tip * 0.78, x - w, mid);
      c.bezierCurveTo(x - w, tail * 0.62, x * 0.8 - w, tail, start, tail);
      c.fill();
    }
    if (g.fruit === "Lightning") {
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(28, -10);
      c.lineTo(44, 6 * u);
      c.lineTo(39, -9);
      c.lineTo(reach + 10, 3);
      c.lineTo(65, 8);
      c.lineTo(70, 5);
      c.lineTo(36, side);
      c.strokeStyle = spec.color;
      c.lineWidth = 5 * width;
      c.stroke();
      c.strokeStyle = paper;
      c.lineWidth = 2 * width;
      c.stroke();
    }
    if (!reduce) {
      for (let i = -3; i <= 3; i++) {
        const x = reach - 5 * i * i + u * (i % 2 ? 16 : 7);
        const y = i * side * 0.32 + u * 8;
        if (g.fruit === "Ice") {
          c.save();
          c.translate(x, y);
          c.rotate(i * 0.42 + t);
          stroke(c, -8, 0, 18, 3 * width, 0, paper);
          c.rotate(Math.PI / 2);
          stroke(c, -6, 0, 12, 2 * width, 0, spec.color);
          c.restore();
        } else {
          stroke(c, x, y, -(i % 2 ? 22 : 13) * width, 4 * width, i * 2, i % 2 ? spec.accent : spec.color);
        }
      }
    }
  }
  c.restore();
}

export function drawDust(c: Pen, t: number, direction: number) {
  const travel = 1 - (1 - t) ** 3;
  for (let i = 0; i < 6; i++) {
    c.save();
    const side = direction || (i % 2 ? -1 : 1);
    const lift = direction ? 20 * t - i * 3 : -Math.sin(Math.PI * t) * (i + 2);
    c.translate(side * (5 + (8 + 5 * i) * travel), lift);
    const size = (1 - t) * (1 - i * 0.085);
    c.scale(size * side, size);
    c.rotate(-t * 0.72);
    c.beginPath();
    c.moveTo(-14, 1);
    c.quadraticCurveTo(-5, 0, -3, -5);
    c.bezierCurveTo(2, -14, 12, -5, 6, 0);
    c.quadraticCurveTo(4, 3, -14, 1);
    c.fillStyle = "#b4cbe4d4";
    c.fill();
    stroke(c, -5, -2, 12, 2, -8, paper);
    c.restore();
  }
}

export function drawHit(c: Pen, t: number, color: string, reduce: boolean) {
  const span = reduce ? 0.45 : 1;
  const travel = 1 - (1 - t) ** 3;
  const w = 1 - t;
  c.scale(span, span);
  if (t < 0.42) {
    const size = 1 - t / 0.42;
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = size * (i % 2 ? 9 : i % 4 ? 21 : 34);
      c.lineTo(Math.cos(i * tau / 16) * r, Math.sin(i * tau / 16) * r * 0.76);
    }
    c.closePath();
    c.lineWidth = 4 * size;
    c.strokeStyle = ink;
    c.stroke();
    c.fillStyle = paper;
    c.fill();
  }
  const length = 42 + 32 * travel;
  stroke(c, -length, 0, length * 2, 11 * w, 0, color);
  stroke(c, -length, 0, length * 2, 5 * w, 0, paper);
  if (!reduce) {
    for (let i = 0; i < 11; i++) {
      c.rotate(tau / 11);
      const d = (i % 3 ? 36 : 65) * travel;
      stroke(c, d, 0, (i % 3 ? 18 : 29) * w, 5 * w, 3 * w, i % 2 ? paper : color);
    }
  }
}

// A narrow ground tell stays readable under a crowd. Keep the endpoint
// fixed while the inner stroke fills toward it.
export function drawCharge(c: Pen, length: number, windup: number, reduce: boolean) {
  const u = reduce ? 1 : Math.max(0, 1 - windup / 0.38);
  stroke(c, 0, -4, length, 9, 0, "#ff345c99");
  stroke(c, 0, -4, length * u, 3, 0, "#ffdbba");
  for (let i = 0; i < 3; i++) {
    const x = length - 10 - 16 * i;
    stroke(c, x, -5, -12, 3, -8, i === 0 ? paper : "#ff7991");
  }
}

export function drawIce(c: Pen, flyer: boolean) {
  if (flyer) {
    c.translate(0, 22);
    c.scale(0.9, 0.74);
  }
  c.strokeStyle = "#c8fcff";
  c.fillStyle = "#92e8ff4f";
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-19, 0);
  c.lineTo(-27, -37);
  c.lineTo(-19, -57);
  c.lineTo(0, -66);
  c.lineTo(23, -52);
  c.lineTo(26, -14);
  c.lineTo(19, 0);
  c.closePath();
  c.fill();
  c.stroke();
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.fillStyle = s === 1 ? "#abfaff99" : "#5bc7ff88";
    c.beginPath();
    c.moveTo(20, -51);
    c.lineTo(23, -17);
    c.lineTo(17, -1);
    c.lineTo(-2, -1);
    c.lineTo(14, -19);
    c.fill();
    stroke(c, 9, -56, 10, 2, 7, paper);
    c.restore();
  }
}

// All casts use the same local axis, including rising attacks. Build the
// edge at full range early, then let the core narrow and break apart.
export function drawSpells(c: Pen, g: Escape, reduce: boolean) {
  for (const s of g.spells) {
    const p = Math.min(1, s.age / s.duration);
    const t = reduce ? 0.42 : p;
    const advance = reduce ? 1 : 1 - (1 - Math.min(1, t * 2.4)) ** 3;
    const length = (s.aim < 0 ? 260 : s.range) * (0.3 + 0.7 * advance);
    const width = (s.tier === 2 ? 24 : 16) * (1 - t * t);
    const { color, accent } = fruitStats[s.fruit];
    c.save();
    c.translate(s.x, s.y);
    c.globalAlpha = (1 - p ** 3) * (reduce ? 0.54 : 1);
    if (s.aim === 1) {
      const radius = 25 + 50 * t;
      c.rotate(Math.PI / 2);
      pressure(c, 0, radius * 0.45, radius, 5 * (1 - t), color);
      pressure(c, t * 66, radius * 0.32, radius * 0.77, 3 * (1 - t), paper);
      c.restore();
      continue;
    }
    if (s.aim < 0) c.rotate(-Math.PI / 2);
    else c.scale(s.dir, 1);

    if (s.fruit === "Ice") {
      // Separate facets catch the light in sequence along the ice shelf.
      for (let i = 0; i < 8; i++) {
        const u = i / 7;
        const grow = Math.min(1, Math.max(0, 0.4 + advance * 1.6 - u));
        const h = (0.9 + (i % 3) * 0.32) * width * 2.25 * grow;
        if (!h) continue;
        c.save();
        c.translate(14 + (length - 24) * u, s.aim ? 0 : 25);
        c.rotate(s.aim ? 1.2 + (i % 2) * 0.65 : 0.23 + (i % 3) * 0.15);
        c.beginPath();
        c.moveTo(-13, 0);
        c.lineTo(-9, -h * 0.6);
        c.lineTo(2, -h);
        c.lineTo(12, -h * 0.41);
        c.lineTo(11, 0);
        c.fillStyle = "#3a89c5";
        c.fill();
        c.lineWidth = 1.5;
        c.strokeStyle = accent;
        c.stroke();
        c.beginPath();
        c.moveTo(-9, -h * 0.6);
        c.lineTo(2, -h);
        c.lineTo(6, -h * 0.44);
        c.lineTo(-11, 0);
        c.fillStyle = color;
        c.fill();
        stroke(c, -10, -h * 0.56, 20, 2.5, 5, paper);
        c.restore();
      }
    } else if (s.fruit === "Lightning") {
      stroke(c, 0, 0, length, width * 2.4, 0, accent + "5c");
      c.lineJoin = "round";
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(0, 0);
        for (let j = 1; j < 10; j++) {
          const x = j * length / 10;
          const y = Math.sin(j * 4.7 + i * 3.6 + t * 12) * width * (i ? 1.2 : 0.5);
          c.lineTo(x, y);
          if (j % 3 === 0) c.lineTo(x - 7, y * 0.32);
        }
        c.lineTo(length, 0);
        c.strokeStyle = i ? accent : color;
        c.lineWidth = width * (i ? 0.13 : 0.56);
        c.stroke();
        c.strokeStyle = paper;
        c.lineWidth *= 0.44;
        c.stroke();
      }
    } else if (s.fruit === "Flame") {
      for (const sign of [-1, 1]) {
        c.save();
        c.scale(1, sign);
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(length, 0);
        c.bezierCurveTo(length - 4, -width * 2.8, length * 0.59, 0, length * 0.32, -width * 2.2);
        c.quadraticCurveTo(length * 0.4, -width, length * 0.57, -width);
        c.quadraticCurveTo(length * 0.33, -width * 0.65, 0, -width * 1.2);
        c.quadraticCurveTo(length * 0.18, 0, 24, 1);
        c.fill();
        stroke(c, length - 4, 0, -length * 0.83, width, -width * 0.75, accent);
        stroke(c, length * 0.9, -width * 1.5, -length * 0.38, 4 * (1 - t), -13, accent);
        c.restore();
      }
      stroke(c, 13, 0, length - 19, width * 0.7, 0, paper);
    } else {
      for (const sign of [-1, 1]) {
        stroke(c, 8, sign * 5, length - 10, width * 0.7, sign * width, color);
        stroke(c, 8, sign * 5, length - 10, width * 0.24, sign * width, paper);
      }
      pressure(c, length * 0.57, 9, width * 1.6, 4, accent);
      pressure(c, length - 12, 15, width * 1.9, 7, color);
      stroke(c, 0, 0, length, width * 0.35, 0, accent);
    }
    c.restore();
  }
}

function ring(c: Pen, r: number, width: number, color: string) {
  if (width <= 0) return;
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

export function drawGuard(c: Pen, g: Escape, reduce: boolean) {
  const guarding = g.parryTimer > 0;
  if (g.riposteTimer > 0) {
    joint(c, g.player.x, g.player.y - 30, reduce ? 0 : g.local * 4);
    const strength = sat(g.riposteTimer * 8);
    c.scale(strength, strength);
    for (let i = 0; i < 3; i++) {
      c.rotate(tau / 3);
      cel(c, brass, "M-36 4 Q-39 -26 -8 -37 Q-33 -22 -36 4Z", 1);
      cel(c, paper, "M-12 -33 L-8 -41 L-4 -33 L-8 -29Z", 1, brass);
    }
    c.restore();
  }
  if (!guarding && (reduce || g.parryRecovery <= .14)) return;
  const left = guarding ? sat(g.parryTimer / g.parryDuration) : 0;
  joint(c, g.player.x + g.face * 16, g.player.y - 30);
  const r = 24 + left * 10;
  c.scale(g.face * r / 30, r / 30);
  if (guarding) ring(c, 30, 1.6, "#ffdc668e");
  else {
    const exit = sat((g.parryRecovery - .14) * 10);
    c.translate(23, 0);
    c.scale(exit, exit);
    c.translate(-23, 0);
  }
  for (const side of [-1, 1]) {
    c.scale(1, side);
    cel(c, "#150c24", "M5 -29 Q29 -19 29 2 L20 2 Q21 -17 5 -29Z", 1, brass);
    cel(c, brass, "M10 -24 Q27 -12 26 2 L23 1 Q24 -11 10 -24Z", 0);
  }
  cel(c, paper, "M19 0 L25 -2 L27 -9 L29 -2 L36 0 L29 2 L27 9 L25 2Z", 0);
  c.restore();
}

export function drawPerfectParry(c: Pen, p: number, dir: number, reduce: boolean) {
  const u = 1 - (1 - p) ** 3;
  const delayed = sat((p - .12) / .88);
  c.scale(dir, 1);
  ring(c, reduce ? 48 : 16 + 118 * u, 7 * (1 - p), "#ffb830");
  if (delayed > 0) ring(c, reduce ? 36 : 10 + 82 * (1 - (1 - delayed) ** 3), 4 * (1 - delayed), paper);
  if (!reduce) for (let i = 0; i < 14; i++) {
    const a = -1.31 + 2.62 * i / 13;
    const speed = 86 + (i * 53) % 96;
    const d = 12 + speed * p;
    joint(c, d * Math.cos(a), d * Math.sin(a) + 140 * p * p,
      Math.atan2(speed * Math.sin(a) + 280 * p, speed * Math.cos(a)));
    stroke(c, 0, 0, 26 * (1 - p), 3.6 * (1 - p), 0, i % 2 ? paper : brass);
    c.restore();
  }
  const pinch = 1 - sat(p / .48);
  if (pinch <= 0) return;
  c.rotate(-.18);
  c.lineJoin = "round";
  for (let layer = 0; layer < 2; layer++) {
    const scale = Math.sqrt(pinch) * (layer ? .73 : 1) * (reduce ? .58 : 1);
    c.beginPath();
    for (let i = 0; i < 24; i++) {
      const angle = i * tau / 24;
      const r = scale * (i % 2 ? 11 * pinch : i % 12 === 0 ? 78 : i % 6 === 0 ? 48 : 24 + i % 7);
      c.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    c.closePath();
    if (!layer) {
      c.lineWidth = 3 * pinch;
      c.strokeStyle = ink;
      c.stroke();
    }
    c.fillStyle = layer ? paper : "#ffcf40";
    c.fill();
  }
}

export function drawBrokenSeal(c: Pen, p: number, reduce: boolean) {
  const u = reduce ? .22 : 1 - (1 - p) ** 3;
  ring(c, 18 + 162 * u, 7 * (1 - p), brass);
  for (let i = 0; i < 6; i++) {
    joint(c, 0, 0, i * tau / 6);
    c.translate(0, -20 - u * (62 + (i * 13) % 36));
    c.rotate(u * (i % 2 ? 2 : -1.7));
    c.scale(1 - p, 1 - p);
    cel(c, "#c21948", "M0 -20 L14 -2 L6 4 L8 8 L-2 20 L-12 1 L-4 0 L-9 -8Z", 2, brass);
    cel(c, paper, "M0 -17 L8 -4 L0 -8 L-2 7Z", 0);
    c.restore();
  }
}

export function drawRiposte(c: Pen, p: number, dir: number, reduce: boolean) {
  c.scale(dir, 1);
  c.rotate(-.54);
  const size = (1 - p * p) * (reduce ? .55 : 1);
  c.scale(size, size);
  for (let i = 0; i < 2; i++) {
    c.rotate(i ? 1.32 : 0);
    const span = i ? 58 : 128;
    stroke(c, -span, 0, span * 2, 22, 0, ink);
    stroke(c, -span, 0, span * 2, 14, 0, i ? "#ff4568" : brass);
    stroke(c, -span, 0, span * 2, 6, 0, paper);
  }
}

export function drawChargeSlash(c: Pen, p: number, reach: number, reduce: boolean) {
  c.scale(reach / 150, reduce ? .7 : 1);
  const thickness = 1 - p * p;
  for (let i = 0; i < 3; i++) {
    const x = 150 - i * 3;
    const w = (i === 0 ? 42 : i === 1 ? 25 : 9) * thickness;
    const y = -66 + 88 * p * p;
    c.fillStyle = i === 0 ? "#ff4369" : i === 1 ? "#170c27" : paper;
    c.beginPath();
    c.moveTo(15, y);
    c.bezierCurveTo(x, y - 14, x, 0, x, 18);
    c.quadraticCurveTo(x, 56, 55, 64);
    c.quadraticCurveTo(x - w, 48, x - w, 18);
    c.bezierCurveTo(x - w, 0, x - w, y, 15, y);
    c.fill();
  }
}

export function drawSweetspot(c: Pen, t: number, color: string, reduce: boolean) {
  const u = 1 - (1 - t) ** 3;
  const w = 1 - t;
  const span = reduce ? 0.55 : 1;
  c.scale(span, span);
  ring(c, 12 + 54 * u, 4.5 * w, "#ffe47a");
  ring(c, 6 + 34 * u, 2.2 * w, paper);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i * Math.PI) / 2 + 0.35);
    const len = (i % 2 ? 32 : 52) * (0.45 + 0.65 * u);
    stroke(c, -len, 0, len * 2, (i % 2 ? 5 : 8) * w, 0, i % 2 ? color : "#ffe47a");
    stroke(c, -len * 0.85, 0, len * 1.7, 3 * w, 0, paper);
    c.restore();
  }
  if (!reduce) {
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + 0.2;
      const d = (18 + 56 * u) * (i % 2 ? 0.72 : 1);
      c.save();
      c.rotate(a);
      stroke(c, d, 0, 22 * w, 3.6 * w, 0, i % 2 ? paper : "#ffe47a");
      c.restore();
    }
  }
}

export function drawBump(c: Pen, t: number, color: string, reduce: boolean) {
  const u = 1 - (1 - t) ** 3;
  const w = 1 - t;
  c.scale(reduce ? 0.6 : 1, reduce ? 0.6 : 1);
  ring(c, 8 + 26 * u, 3 * w, color);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.strokeStyle = paper;
    c.lineWidth = 2.6 * w;
    c.beginPath();
    c.arc(6 + u * 12, 0, 12 + u * 8, -0.85, 0.85);
    c.stroke();
    c.restore();
  }
}

export function drawKoBurst(c: Pen, t: number, color: string, reduce: boolean) {
  const u = 1 - (1 - t) ** 3;
  const w = 1 - t;
  c.scale(reduce ? 0.55 : 1, reduce ? 0.55 : 1);
  ring(c, 16 + 88 * u, 6.5 * w, color);
  ring(c, 10 + 58 * u, 3.2 * w, paper);
  if (t < 0.36) {
    const core = 1 - t / 0.36;
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16;
      const r = core * (i % 2 ? 14 : i % 4 === 0 ? 44 : 28);
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = paper;
    c.fill();
  }
  if (!reduce) {
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12 + (i % 2 ? 0.14 : -0.1);
      const dist = (18 + (i % 3 ? 64 : 96) * u);
      c.save();
      c.rotate(a);
      stroke(c, dist, 0, (i % 2 ? 28 : 18) * w, 5 * w, 2 * w, i % 3 === 0 ? paper : i % 2 ? "#ffe47a" : color);
      c.restore();
    }
  }
}
