import { Battle, clamp, Point } from "./battle";

type Pen = CanvasRenderingContext2D;
const ink = "#101a34",
  gold = "#ffcf43",
  ivory = "#fff6d7",
  red = "#f2433d";
function circle(c: Pen, x: number, y: number, r: number, fill: string, stroke = "", w = 2) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.lineWidth = w;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function path(c: Pen, d: string, fill: string, stroke = ink, w = 2) {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.lineWidth = w;
    c.strokeStyle = stroke;
    c.stroke(p);
  }
}
function sprite(
  c: Pen,
  x: number,
  y: number,
  size: number,
  color: string,
  face: number,
  raft = false,
) {
  c.save();
  c.translate(x, y);
  c.scale(Math.cos(face) < 0 ? -size : size, size);
  c.lineJoin = "round";
  c.beginPath();
  c.ellipse(0, 12, 26, 8, 0, 0, Math.PI * 2);
  c.fillStyle = "#03224c88";
  c.fill();
  path(c, "M-30 10 Q-18 21 20 15 L30 7 Q18 13 -30 10", "#b5f7ff", "");
  path(
    c,
    raft ? "M-19 5h38v7h-38Z" : "M-23 1 L-12 4 L20 2 L26 -4 L20 10 Q16 17 -14 13Z",
    "#ac5126",
  );
  path(c, "M-18 5 Q0 10 20 4", "", gold, 2);
  if (!raft) for (let i = -11; i < 16; i += 7) circle(c, i, 10, 1.7, ink);
  path(c, "M-2 5V-32 M-16 -20H13", "", ink, 3);
  path(c, "M-2 -33L-20 -36L-15 -31L-21 -27L-2 -28Z", color);
  path(c, "M-14 -22 Q-8 -11 -17 0 Q-4 4 14 0 Q22 -12 12 -22Z", color);
  path(c, "M-11 -18 Q-7 -11 -12 -4 Q-3 -1 11 -4 Q16 -13 10 -18Z", ivory, "");
  circle(c, 1, -11, 5, ink);
  circle(c, -1, -11, 1.3, ivory);
  circle(c, 3, -11, 1.3, ivory);
  path(c, "M-2 -7v2h6v-2", ink, ink, 1);
  path(c, "M-6 -14 Q0 -20 7 -14Z", color, "");
  if (!raft) circle(c, 21, 2, 4, gold, ink, 1.5);
  c.restore();
}
function fort(c: Pen, p: Point, alive: boolean) {
  c.save();
  c.translate(p.x, p.y);
  for (const [r, col] of [
    [74, "#6be8d840"],
    [62, "#a1f8ee85"],
    [54, "#dcfff9"],
    [51, "#dfa14a"],
    [47, "#ffe59c"],
    [40, "#69ae54"],
  ] as const)
    circle(c, 0, 0, r, col);
  for (let i = 0; i < 5; i++) {
    c.rotate(Math.PI * 0.4);
    circle(c, 32, 4, 10, "#137965");
    circle(c, 32, 0, 9, "#83cb56");
  }
  c.restore();
  c.save();
  c.translate(p.x, p.y);
  path(c, "M-31 17V-14H-20V-5H-10V-22H10V-5H20V-14H31V17Z", "#a09db1", ink, 3);
  path(c, "M-31 -10H-20M-10 -17H10M20 -10H31", "", ivory, 5);
  path(c, "M-8 17V6Q0 -6 8 6V17Z M0 -22V-48", ink);
  path(c, "M0 -48L25 -43L0 -36Z", alive ? red : gold);
  c.restore();
}

export function paint(
  c: Pen,
  b: Battle,
  w: number,
  h: number,
  stick: { start: Point; end: Point } | null,
  reduced: boolean,
) {
  const { ship, v } = b,
    roam = v.mode === "king",
    t = reduced ? 0 : v.seconds;
  const scale = roam
    ? Math.min(w, h) / 610
    : Math.min(w / 500, h / 420, Math.max(w / b.width, h / b.height));
  const vw = w / scale,
    vh = h / scale;
  function origin(x: number, width: number, view: number) {
    return view > width ? (width - view) / 2 : clamp(0, x - view / 2, width - view);
  }
  const x = origin(ship.x, b.width, vw),
    y = origin(ship.y, b.height, vh);
  c.save();
  c.scale(scale, scale);
  c.translate(-x, -y);
  const sea = c.createLinearGradient(0, y, 0, y + vh);
  sea.addColorStop(0, v.dark ? "#3e357b" : "#129fb9");
  sea.addColorStop(1, v.dark ? "#10183e" : "#054f91");
  c.fillStyle = sea;
  c.fillRect(x, y, vw, vh);
  // Deep-water silhouettes drift independently of the camera and the encounter seed.
  for (let i = 0; i < 5; i++) {
    const px = ((t * 18 + 376 * i + 90) % (b.width + 310)) - 155;
    const py = 105 + ((i * 231) % (b.height - 170)) + Math.sin(t * 0.35 + i) * 23;
    c.save();
    c.translate(px, py);
    c.rotate(Math.cos(i * 2) * 0.6);
    c.scale(0.65 + i * 0.08, 0.65 + i * 0.08);
    path(
      c,
      "M98 0 Q60 -33 22 -22 L-23 -55 L-12 -14 Q-40 -5 -87 -5 L-116 -33 L-107 0 L-116 33 L-87 5 Q-40 5 -12 14 L-23 55 L22 22 Q60 33 98 0",
      "#00183a24",
      "",
    );
    c.restore();
  }
  for (let i = Math.floor(x / 76) - 1; i < (x + vw) / 76 + 1; i++) {
    for (let j = Math.floor(y / 49); j < (y + vh) / 49 + 1; j++) {
      const noise = Math.sin(i * 12.9898 + j * 78.233 + i * j * 1.123) * 14,
        px = i * 76 + noise * 1.8 + Math.sin(t + noise) * 6,
        py = j * 49 + noise;
      c.strokeStyle = noise > 0 ? "#dcffff50" : "#06184329";
      c.lineWidth = noise > 0 ? 1.6 : 4;
      c.beginPath();
      c.moveTo(px, py);
      c.quadraticCurveTo(px + 8, py + 5, px + 16, py);
      c.quadraticCurveTo(px + 24, py + 4, px + 30 + noise, py);
      c.stroke();
      if (noise > 9) circle(c, px + 9, py + 10, 1.6, "#ccffff9c");
      if (noise > 7 && Math.sin(t * 2.5 + i * 7 + py) > 0.3) {
        c.save();
        c.translate(px + 44, py + 19);
        path(c, "M0 -6L1 -1L4 0L1 1L0 6L-1 1L-4 0L-1 -1Z", "#dbffffbd", "");
        c.restore();
      }
    }
  }
  c.beginPath();
  c.rect(x, y, vw, vh);
  c.rect(0, 0, b.width, b.height);
  c.fillStyle = "#05132a60";
  c.fill("evenodd");
  c.strokeStyle = "#d7ffff99";
  c.lineWidth = 3;
  c.setLineDash([12, 8]);
  c.strokeRect(2, 2, b.width - 4, b.height - 4);
  c.setLineDash([]);
  if (roam)
    for (const p of b.fortSites)
      fort(
        c,
        p,
        b.enemies.some((e) => e.kind === "fort" && e.x === p.x),
      );
  for (const m of b.marks) {
    circle(c, m.x, m.y, 67, "#fc1c375e", "#ffb7a4");
    circle(c, m.x, m.y, Math.min(67, m.time * 51), "transparent", "#ff573e", 4);
    c.font = "900 34px sans-serif";
    c.fillStyle = "white";
    c.textAlign = "center";
    c.fillText("!", m.x, m.y + 11);
  }
  for (const p of b.drops) {
    if (p.x < x - 20 || p.x > x + vw + 20 || p.y < y - 20 || p.y > y + vh + 20) continue;
    const cy = p.y + Math.sin(t * 4 + p.x) * 2;
    circle(c, p.x, cy, 12, "#ffda4d44");
    circle(c, p.x, cy, 8, gold, ink);
    circle(c, p.x, cy, 5, "#f29316", ivory, 1);
    c.fillStyle = ivory;
    c.fillRect(p.x - 1, cy - 3, 2, 6);
  }
  for (const e of b.enemies) {
    if (e.kind !== "fort") {
      if (e.slow > 0) circle(c, e.x, e.y, 26, "#baffff55", "#dff");
      sprite(
        c,
        e.x,
        e.y + Math.sin(t * 3 + e.x) * 1.6,
        e.kind === "boss" ? 1.85 : e.kind === "ram" ? 0.65 : 0.86,
        e.kind === "ram" ? "#fb8513" : e.kind === "boss" ? "#ad48f3" : red,
        e.angle,
      );
    }
    const top = e.y - e.radius * 1.6 - 8;
    c.fillStyle = ink;
    c.fillRect(e.x - e.radius - 1, top - 1, e.radius * 2 + 2, 6);
    c.fillStyle = e.hit > 0 ? "white" : red;
    c.fillRect(e.x - e.radius, top, (e.radius * 2 * e.hp) / e.max, 4);
    if (e.hit > 0) circle(c, e.x, e.y, 15, "#ffffefa6");
  }
  if (b.speed) {
    c.save();
    c.translate(ship.x, ship.y);
    c.rotate(b.heading);
    path(c, "M0 0L-58 -18L-29 0L-58 18Z", "#edffff80", "");
    c.restore();
  }
  circle(
    c,
    ship.x,
    ship.y,
    32,
    b.immunity > 0 ? "#e4ffff55" : "#04214833",
    b.immunity > 0 ? "#fff" : gold,
    2.5,
  );
  sprite(
    c,
    ship.x,
    ship.y + Math.sin(t * 3) * 2,
    roam ? 0.82 + Math.min(3, v.perks.length) * 0.13 : 1.15,
    gold,
    b.heading,
    roam && !v.perks.length,
  );
  for (const s of b.shots) {
    circle(c, s.x, s.y, s.foe ? 7 : 5, s.foe ? red : "#ffdc42", s.foe ? ink : "white", 2);
    circle(c, s.x - 1, s.y - 1, 2, "white");
  }
  for (const f of b.effects) {
    c.globalAlpha = Math.min(1, f.life * 4);
    if (f.to) {
      c.beginPath();
      c.moveTo(f.x, f.y);
      c.lineTo((f.x + f.to.x) / 2 + 15, (f.y + f.to.y) / 2 - 20);
      c.lineTo(f.to.x, f.to.y);
      c.strokeStyle = f.color;
      c.lineWidth = 5;
      c.stroke();
    } else {
      const r = f.radius * (1 - f.life * 2.4);
      circle(c, f.x, f.y, r, f.color + "25", f.color, 3);
      for (let i = 0; i < 10; i++)
        circle(c, f.x + Math.cos(i * 3.77) * r, f.y + Math.sin(i * 3.77) * r, f.life * 9, ivory);
    }
    c.globalAlpha = 1;
  }
  for (const target of b.enemies) {
    if (target.kind !== "boss" && target.kind !== "fort") continue;
    const dx = target.x - x - vw / 2,
      dy = target.y - y - vh / 2;
    const k = Math.max(Math.abs(dx) / (vw / 2 - 32), Math.abs(dy) / (vh / 2 - 32));
    if (k <= 1) continue;
    c.save();
    c.translate(x + vw / 2 + dx / k, y + vh / 2 + dy / k);
    c.rotate(Math.atan2(dy, dx));
    path(c, "M17 0L-11 -12L-6 0L-11 12Z", gold, ink, 3);
    c.restore();
  }
  c.restore();
  if (stick) {
    const { start, end } = stick;
    circle(c, start.x, start.y, 42, "#0003", "#fffa");
    circle(c, end.x, end.y, 17, "#fff9");
  }
}
