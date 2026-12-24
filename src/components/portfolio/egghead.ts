import { isLowEndDevice } from "@/lib/perfProfile";

type Brush = CanvasRenderingContext2D;
const angles = [-182, -162, -145, -128, -115, -97, -83, -68, -49, -33, -14, 0];

function rand(n: number) {
  const q = Math.sin(n * 56.473 + 7) * 43758.54;
  return q - Math.floor(q);
}

function shape(c: Brush, path: Path2D, color: string | CanvasGradient) {
  c.fillStyle = color;
  c.fill(path);
}

function halo(c: Brush, x: number, y: number, r: number, colors: string[]) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

// The blast opens from one hot point below the card. Dark cores carry a
// double rim of orange and ivory across the field.
export function createEgghead(c: Brush) {
  // A single quarter-size glow pass keeps the soft light independent
  // of the number of branches and the display pixel density.
  const light = document.createElement("canvas");
  const glow = light.getContext("2d");
  const flare = new Path2D(
    "M0 0 Q38 -6 70 -26 L55 -13 L112 -31 L85 -18 Q147 -22 182 -53 L148 -21 L164 -26 Q103 2 56 -3 L63 -6Z",
  );
  const fork = new Path2D(
    "M0 0 L68 -51 L107 -50 L121 -58 L135 -98 L174 -113 L156 -146 L165 -188 L160 -146 L182 -109 L141 -94 L126 -52 L111 -45 L74 -45Z",
  );
  const crest = new Path2D(
    "M0 55 Q200 53 331 6 L308 23 Q441 -30 468 -111 L462 -57 L487 -78 Q474 1 591 -12 L563 0 L680 -8 Q537 26 460 2 L469 15 L410 4 Q288 57 0 55",
  );
  const wake = new Path2D("M0 60 Q250 60 440 8 Q620 40 925 -62 L925 4 Q637 50 433 26 Q144 76 0 60");
  return (el: HTMLElement, t: number) => {
    const attack = 1 - (1 - Math.min(1, t / 0.29)) ** 3;
    if (!attack) return;
    // The original drawing is centered on a 760 × 316 card. Track the
    // rendered bounds so the base follows Gear squash, tilt and carousel motion.
    const rect = el.getBoundingClientRect();
    const sx = Math.max(0.48, Math.min(1.25, rect.width / 760));
    const sy = Math.max(0.65, Math.min(1.35, rect.height / 316));
    const x = rect.left + rect.width / 2;
    const y = Math.min(rect.bottom + 8 * sy, innerHeight - 12);
    const w = Math.max(x, innerWidth - x) / sx;
    const h = Math.max(y, innerHeight - y) / sy;
    c.save();

    const f = Math.floor(t * 13);
    const pulse = 0.5 + 0.5 * Math.cos(6 * t);
    c.globalAlpha = attack;
    c.fillStyle = "#5d011884";
    c.fillRect(0, 0, innerWidth, innerHeight);
    c.translate(x, y);
    c.scale(sx, sy);
    const r = Math.max(990, w * 1.28, h * 1.2);
    halo(c, 0, 0, r, ["#fff7bb", "#ff6b2dfc", "#de0c2ce0", "#630524bb", "#22051265", "#24001300"]);
    c.save();
    c.scale(1, 0.48);
    halo(c, 0, 0, 720, ["#ffffc7", "#ff9327", "#ff243499", "#ff042700"]);
    c.restore();
    c.save();
    c.scale(attack, attack);
    // Cel-painted streaks of incandescent air between the main currents.
    for (let i = 0; i < 120; i++) {
      const s = i + 71,
        side = i % 2 ? 1 : -1;
      const travel = (t * 0.93 + rand(s)) % 1;
      const x = travel * 700;
      const y = -rand(s * 7) * 420;
      const span = 45 + rand(s + 8) * 160;
      c.save();
      c.scale(side, 1);
      c.translate(x - 90, travel * y);
      c.rotate(Math.atan2(y, 720) - 0.13);
      c.scale(span / 180, 0.1 + 0.9 * Math.sin(travel * Math.PI));
      shape(c, flare, ["#ffbc6080", "#ff833775", "#ff062f9c", "#ffb15980"][i % 4]);
      c.restore();
    }

    const bolts = new Path2D();
    const branches = new Path2D();
    for (const [i, deg] of angles.entries()) {
      const seed = f + i * 29;
      const thick = (i % 3 === 1 ? 6 : 15 + rand(i) * 14) * (1 + 0.13 * pulse);
      const rotation = new DOMMatrix().rotate(deg + 2.2 * (rand(seed) - 0.5));
      const pts = [
        [0, 0, 0],
        [125, -13, 4],
        [215, 11, 6],
        [285, 4, 8],
        [386, -72, 11],
        [416, -73, 13],
        [580, -47, 19],
        [720, -93, 27],
        [r * 1.5, -104, 48],
      ];
      const p = new Path2D();
      const line = pts.map(([x, y, b], j) => [
        x,
        y * (i % 2 ? 1 : -1) + rand(seed + j) * 19 + rand(i * 32 + j) * 45,
        (b * thick) / 20,
      ]);
      for (const [x, y, b] of line) p.lineTo(x, y - b);
      for (const [x, y, b] of line.reverse()) p.lineTo(x, y + b);
      p.closePath();
      bolts.addPath(p, rotation);
      if (i % 3 !== 1) {
        branches.addPath(fork, rotation.translate(215, 10).scale(1, i % 2 ? 1 : -1));
      }
    }

    if (glow && !isLowEndDevice()) {
      const width = Math.ceil(innerWidth / 4),
        height = Math.ceil(innerHeight / 4);
      if (light.width !== width) light.width = width;
      if (light.height !== height) light.height = height;
      glow.clearRect(0, 0, width, height);
      glow.save();
      glow.translate(x / 4, y / 4);
      glow.scale((sx * attack) / 4, (sy * attack) / 4);
      glow.filter = "blur(3px)";
      glow.strokeStyle = "#ff0026";
      glow.lineJoin = "round";
      glow.lineWidth = 24;
      glow.stroke(bolts);
      glow.strokeStyle = "#ffae54";
      glow.lineWidth = 10;
      glow.stroke(branches);
      glow.restore();
      c.save();
      c.setTransform(c.canvas.width / width, 0, 0, c.canvas.height / height, 0, 0);
      c.drawImage(light, 0, 0);
      c.restore();
    }

    c.lineJoin = "round";
    c.strokeStyle = "#ff113b";
    c.lineWidth = 11;
    c.stroke(bolts);
    c.strokeStyle = "#ff9955";
    c.lineWidth = 7;
    c.stroke(bolts);
    c.strokeStyle = "#fff6cc";
    c.lineWidth = 4.6;
    c.stroke(bolts);
    const core = c.createRadialGradient(0, 0, 0, 0, 0, 765);
    core.addColorStop(0, "#ff5930");
    core.addColorStop(0.34, "#951626");
    core.addColorStop(0.85, "#250818");
    shape(c, bolts, core);
    c.strokeStyle = "#ffeab3";
    c.lineWidth = 3;
    c.stroke(branches);
    shape(c, branches, "#9c1830");
    c.restore();
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side * attack, attack);
      c.translate(0, Math.sin(t * 6) * 8);
      shape(c, crest, "#fff0c3");
      shape(c, wake, "#b01d2d");
      c.restore();
    }
    halo(c, 0, 9, 160 + 50 * pulse, ["#ffffba", "#ffad4c84", "#ff253600"]);
    c.restore();
  };
}
