import { clamp, Point } from "../battle";
import { along, Sea } from "./world";

const navy = "#092345",
  gold = "#ffde62",
  foam = "#fcffff";
const tau = Math.PI * 2;
type Pen = CanvasRenderingContext2D;
export type Stick = { start: Point; end: Point };
const frames = [
  [50, 51, 328, 354],
  [428, 6, 389, 396],
  [831, 0, 423, 397],
  [15, 421, 406, 375],
  [424, 414, 400, 381],
  [826, 418, 428, 382],
  [0, 822, 408, 432],
  [411, 815, 427, 437],
  [839, 815, 415, 439],
];
function oval(
  c: Pen,
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke = "",
  width = 2,
  h = r,
) {
  c.beginPath();
  c.ellipse(x, y, r, h, 0, 0, tau);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function title(c: Pen, text: string, x: number, y: number, fill = foam, size = 14) {
  c.font = "800 " + size + "px system-ui";
  c.textAlign = "center";
  c.strokeStyle = navy;
  c.lineWidth = 4;
  c.strokeText(text, x, y);
  c.fillStyle = fill;
  c.fillText(text, x, y);
}
function sprite(c: Pen, art: HTMLImageElement, id: number, p: Point, size: number, flip = false) {
  const [x, y, w, h] = frames[id];
  c.save();
  c.translate(p.x, p.y);
  if (flip) c.scale(-1, 1);
  if (id < 6) oval(c, 0, 4, size * 0.49, "#00295266", "#d7ffffcc", 2, size * 0.115);
  if (art.naturalWidth) c.drawImage(art, x, y, w, h, -size / 2, -size * 0.79, size, size * 0.91);
  else oval(c, 0, -12, size * 0.33, id === 4 ? "#d53435" : gold, navy);
  c.restore();
}
function line(c: Pen, p: Point, q: Point, stroke: string, width: number) {
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(p.x, p.y);
  c.lineTo(q.x, q.y);
  c.stroke();
}
function map(c: Pen, b: Sea, width: number) {
  const k = width / b.width,
    h = b.height * k;
  c.fillStyle = "#03294bf2";
  c.beginPath();
  c.roundRect(0, 0, width, h, 12);
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = "#ffefbb";
  c.stroke();
  for (const p of b.ports) {
    const x = p.x * k,
      y = p.y * k;
    if (p.kind === "fort") c.fillStyle = p.owned ? gold : "#fa6257";
    else c.fillStyle = p.owned ? gold : p.kind === "town" ? "#52e7ae" : "#d69aff";
    c.fillRect(x - 3, y - 3, 6, 6);
  }
  for (const t of b.boats) {
    if (t.hp > 0 && (t.kind === "rival" || t.kind === "admiral"))
      oval(c, t.x * k, t.y * k, t.kind === "admiral" ? 5 : 2.4, "#ff832f");
  }
  oval(c, b.ship.x * k, b.ship.y * k, 4, "#fff", navy, 1);
  oval(c, b.ship.x * k, b.ship.y * k, 8, "transparent", "#fff9", 1);
}
export function drawSea(
  c: Pen,
  b: Sea,
  w: number,
  h: number,
  stick: Stick | null,
  reduced: boolean,
  art: HTMLImageElement,
) {
  const t = reduced ? 0 : b.v.seconds;
  const scale = clamp(0.69, Math.min(w / 850, h / 615), 1.65);
  const width = w / scale,
    height = h / scale;
  const x = clamp(-160 / scale, b.ship.x - width / 2, b.width - width + 160 / scale),
    y = clamp(-150 / scale, b.ship.y - height / 2, b.height - height + 150 / scale);
  const visible = (p: Point, r = 100) =>
    p.x > x - r && p.x < x + width + r && p.y > y - r && p.y < y + height + r;
  c.save();
  c.scale(scale, scale);
  c.translate(-x, -y);
  c.lineJoin = "round";
  c.lineCap = "round";
  const deep = b.v.dark;
  const water = c.createLinearGradient(x, y, x + width * 0.52, y + height);
  water.addColorStop(0, deep ? "#483b94" : "#14bbc2");
  water.addColorStop(0.57, deep ? "#1c427c" : "#067fbb");
  water.addColorStop(1, deep ? "#1a184f" : "#094987");
  c.fillStyle = water;
  c.fillRect(x, y, width, height);
  for (const p of b.ports) {
    if (!visible(p, 420)) continue;
    const glow = c.createRadialGradient(p.x, p.y, 30, p.x, p.y, 370);
    glow.addColorStop(0, deep ? "#62dcdbaf" : "#62ffbeee");
    glow.addColorStop(0.4, deep ? "#5eadff55" : "#23eacaad");
    glow.addColorStop(1, "#14efdc00");
    c.fillStyle = glow;
    c.fillRect(p.x - 370, p.y - 370, 740, 740);
    for (let i = 0; i < 4; i++)
      oval(
        c,
        p.x,
        p.y,
        108 + i * 16 + 3 * Math.sin(t + i),
        "#36ffe618",
        "#befff84f",
        2,
        63 + i * 10,
      );
  }
  for (let i = Math.floor(x / 62) - 1; i <= (x + width) / 62; i++)
    for (let j = Math.floor(y / 32); j <= (y + height) / 32; j++) {
      const n = Math.sin(i * 341.9 + j * 107.3 + i * j * 0.3) * 14;
      const a = i * 62 + n * 2 + Math.sin(n + t) * 5,
        d = j * 32 + n;
      c.beginPath();
      c.moveTo(a, d);
      c.quadraticCurveTo(a + 10, d - 4, a + 19, d);
      c.quadraticCurveTo(a + 30, d + 2, a + 36 + n, d - 2);
      c.lineWidth = n > 0 ? 1.6 : 4;
      c.strokeStyle = n > 0 ? "#c4ffff43" : "#05286617";
      c.stroke();
      if (n > 9 && Math.sin(t * 2 + i * j) > 0.1) {
        line(c, { x: a + 6, y: d - 2 }, { x: a + 6, y: d + 6 }, "#fff9", 1.6);
        line(c, { x: a + 3, y: d + 2 }, { x: a + 9, y: d + 2 }, "#fff9", 1.6);
      }
    }
  c.setLineDash([14, 10]);
  c.strokeStyle = "#fff7";
  c.lineWidth = 3;
  c.strokeRect(5, 5, b.width - 10, b.height - 10);
  c.setLineDash([]);
  for (const p of b.marks) {
    oval(c, p.x, p.y, 72, "#d61e3f66", "#ffedb0", 2);
    oval(c, p.x, p.y, Math.min(72, p.delay * 65), "transparent", "#ff4141", 4);
    title(c, "!", p.x, p.y + 10, foam, 30);
  }
  for (const p of b.pools) oval(c, p.x, p.y, 116, "#f253266b", "#ffb22c", 4);
  for (const d of b.drops)
    if (visible(d)) {
      const dy = d.y + Math.sin(t * 3 + d.x) * 2;
      oval(c, d.x, dy, 13, "#fff79744");
      oval(c, d.x, dy, 8, gold, "#8e4315", 2);
      oval(c, d.x, dy, 5, "#ffa621", "#fff9ae", 1);
      c.fillStyle = "#fff";
      c.fillRect(d.x - 1, dy - 3, 2, 6);
    }
  for (const p of b.ports)
    if (visible(p, 230)) {
      oval(c, p.x, p.y, 106, "#ffe0a0", "#fff7d5", 4, 52);
      sprite(c, art, p.kind === "town" ? 6 : p.kind === "fort" ? 7 : 8, p, 175);
      const label = p.owned ? "⚑ " + p.name : p.name;
      title(c, label, p.x, p.y + 49, p.owned ? gold : foam, 16);
      if (p.kind !== "fort")
        title(
          c,
          p.kind === "ruin" ? (b.course === "fruit" ? "Recharge" : p.fruit + " fruit") : "Port",
          p.x,
          p.y + 66,
          p.kind === "town" ? "#acffd8" : "#efccff",
          12,
        );
    }
  for (const e of b.boats)
    if (e.hp > 0 && visible(e, 165)) {
      const rival = e.kind === "rival",
        boss = e.kind === "admiral",
        trader = e.kind === "merchant";
      const size = boss
        ? 135
        : rival
          ? 81 + Math.min(28, e.bounty / 20)
          : trader
            ? 83
            : e.kind === "hunter"
              ? 82
              : 61;
      if (!e.port) {
        if (e.freeze > 0) oval(c, e.x, e.y, size * 0.6, "#afffff99", foam, 3, size * 0.29);
        sprite(
          c,
          art,
          rival || boss ? 4 : trader ? 5 : 3,
          { x: e.x, y: e.y + Math.sin(t * 3 + e.x) * 1.4 },
          size,
          Math.cos(e.angle) < 0,
        );
        if (e.hit > 0) oval(c, e.x, e.y - 14, 23, "#ffda8888");
      }
      const top = e.y - (e.port ? 150 : size * 0.8 + 8);
      if (!trader) {
        c.fillStyle = navy;
        c.fillRect(e.x - 26, top - 2, 52, 8);
        c.fillStyle = "#ff4d50";
        c.fillRect(e.x - 24, top, (48 * e.hp) / e.max, 4);
      }
      if (rival || boss || trader || e.kind === "hunter")
        title(c, e.name + (e.grudge ? " !" : ""), e.x, top - 7, trader ? gold : "#fff0d9", 13);
    }
  for (let i = 0; i < b.allies; i++) sprite(c, art, 1, b.ally(i), 48);
  const ship = b.ship,
    size = [73, 86, 103, 121][b.tier];
  if (b.speed) {
    for (let i = 0; i < 12; i++) {
      const d = (i * 9 + t * 80) % 108;
      const p = along(ship, b.angle + Math.PI, d);
      const q = along(p, b.angle + Math.PI * 0.5 * (i % 2 ? 1 : -1), 12 + d * 0.35);
      oval(c, q.x, q.y, 8 - d * 0.06, "#dcffff99");
    }
  }
  const ring = b.flag === "gold" ? gold : "#ff84ed";
  oval(
    c,
    ship.x,
    ship.y,
    size * 0.62,
    b.immunity > 0 ? "#f4ffff88" : "#0b406044",
    b.immunity > 0 ? foam : ring,
    3,
    size * 0.29,
  );
  sprite(
    c,
    art,
    b.tier === 0 ? 0 : b.tier < 3 ? 1 : 2,
    { x: ship.x, y: ship.y + Math.sin(t * 2.8) * 2 },
    size,
    Math.cos(b.angle) < 0,
  );
  title(c, "YOU", ship.x, ship.y - size * 0.81 - 8, ring, 13);
  for (const s of b.shots)
    if (visible(s)) {
      line(
        c,
        s,
        { x: s.x - s.vx * 0.04, y: s.y - s.vy * 0.04 },
        s.owner ? "#fa483e8c" : "#ffec7fa8",
        7,
      );
      oval(c, s.x, s.y, s.owner ? 7 : 5, s.owner ? "#f72d40" : gold, s.owner ? navy : foam);
      oval(c, s.x - 1, s.y - 1, 2, foam);
    }
  for (const f of b.effects) {
    c.globalAlpha = Math.min(1, f.time * 3);
    if (f.text) title(c, f.text, f.x, f.y - 30 - (0.55 - f.time) * 74, f.color, 18);
    else if (f.end) {
      const m = { x: (f.x + f.end.x) / 2 - 25, y: (f.y + f.end.y) / 2 + 20 };
      for (const [a, d] of [
        [f, m],
        [m, f.end],
      ]) {
        line(c, a, d, f.color, 11);
        line(c, a, d, foam, 4);
      }
    } else {
      const r = f.r * (1 - f.time / 0.58);
      oval(c, f.x, f.y, r, f.color + "24", f.color, 4);
      for (let i = 0; i < 12; i++)
        line(c, along(f, (i * tau) / 12, r * 0.84), along(f, (i * tau) / 12, r * 1.13), f.color, 3);
    }
    c.globalAlpha = 1;
  }
  const target = b.missionTarget;
  if (target) {
    const dx = target.x - x - width / 2,
      dy = target.y - y - height / 2;
    const k = Math.max(
      Math.abs(dx) / Math.max(1, width / 2 - 38),
      Math.abs(dy) / Math.max(1, height / 2 - 140 / scale),
    );
    if (k > 1) {
      c.save();
      c.translate(x + width / 2 + dx / k, y + height / 2 + dy / k);
      c.rotate(Math.atan2(dy, dx));
      c.beginPath();
      c.moveTo(18, 0);
      c.lineTo(-13, -13);
      c.lineTo(-7, 0);
      c.lineTo(-13, 13);
      c.closePath();
      c.fillStyle = gold;
      c.fill();
      c.strokeStyle = navy;
      c.lineWidth = 3;
      c.stroke();
      c.restore();
    }
  }
  c.restore();
  if (h > 430) {
    const mapWidth = w < 650 ? 105 : 164;
    c.save();
    c.translate(w - mapWidth - 16, h - (mapWidth * b.height) / b.width - (w < 650 ? 105 : 20));
    map(c, b, mapWidth);
    c.restore();
  }
  if (stick) {
    oval(c, stick.start.x, stick.start.y, 42, "#021f4255", "#fff9");
    oval(c, stick.end.x, stick.end.y, 18, "#fffd");
  }
}
