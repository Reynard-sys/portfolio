import { looks, oval, paint, penInk, type Pirate } from "./costumes";
import type { Pen } from "./stage";
import type { Point } from "./anatomy";

const white = "#fff8ea",
  gold = "#ffce52";

// Append both curves to one nonzero winding path. The under-stroke is
// covered by a single fill, including where an arm folds back over itself.
function segment(c: Pen, a: Point, b: Point, r: number, end: number, bulge: number) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    h = Math.hypot(dx, dy);
  const turn = Math.atan2(-dx, dy);
  c.save();
  c.translate(...a);
  c.rotate(turn);
  const m = r + bulge;
  c.moveTo(-r, 0);
  c.arc(0, 0, r, Math.PI, 2 * Math.PI);
  c.bezierCurveTo(m, h * 0.29, end, h * 0.75, end, h);
  c.arc(0, h, end, 0, Math.PI);
  c.bezierCurveTo(-end, h * 0.74, -m, h * 0.4, -r, 0);
  c.closePath();
  c.restore();
  return turn;
}

// A single brush stroke runs up the shaded edge. Clip it to the changing
// silhouette so the half-tone never caps the elbow or knee like a hinge.
function limb(
  c: Pen,
  a: Point | null,
  b: Point,
  d: Point,
  r: number,
  bend: number,
  end: number,
  upper: number,
  lower: number,
  base: string,
  shadow: string,
  inkWidth: number,
) {
  c.save();
  c.beginPath();
  const u = a ? segment(c, a, b, r, bend, upper) : 0;
  const v = segment(c, b, d, bend, end, lower);
  c.lineWidth = inkWidth * 2;
  c.strokeStyle = penInk;
  c.stroke();
  c.fillStyle = base;
  c.fill();
  c.clip();
  const start = a ?? b;
  const angle = a ? u : v;
  const width = a ? r : bend;
  const x = start[0] - width * Math.cos(angle),
    y = start[1] - width * Math.sin(angle);
  const tx = d[0] - end * Math.cos(v),
    ty = d[1] - end * Math.sin(v);
  const bx = b[0] - bend * (Math.cos(angle) + Math.cos(v)) * 0.5;
  const by = b[1] - bend * (Math.sin(angle) + Math.sin(v)) * 0.5;
  c.beginPath();
  c.moveTo(x, y);
  if (a) {
    c.lineTo(x * 0.32 + bx * 0.68, y * 0.32 + by * 0.68);
    c.quadraticCurveTo(bx, by, bx * 0.68 + tx * 0.32, by * 0.68 + ty * 0.32);
  }
  c.lineTo(tx, ty);
  c.lineWidth = 0.73 * bend;
  c.lineCap = "round";
  c.strokeStyle = shadow;
  c.stroke();
  c.restore();
}

function fist(c: Pen, id: Pirate, near: boolean, size: number, dir: number) {
  const { skin, dark } = looks[id];
  c.save();
  c.rotate(dir);
  c.scale(((near ? 1 : -1) * size) / 9, size / 9);
  if (id === "chopper") {
    paint(c, "M-5 -5 Q-12 0 -9 10 L-2 9 L0 4 L2 10 L9 8 Q10 -2 5 -6Z", "#513f3e", 1.35);
    paint(c, "M-5 -3 Q-9 1 -7 6 L-3 3 L0 -2Z", "#96715a");
  } else if (id === "morgan" && near) {
    paint(c, "M-4 -20 H4 V13 H-4Z", "#995831", 1.2);
    paint(c, "M-9 -13 H9 V5 H-9Z", "#384050", 1.6);
    paint(c, "M-9 1 Q-16 3 -21 -6 Q-20 13 2 21 Q13 24 23 19 Q9 14 9 1Z", "#424956", 1.5);
    paint(c, "M-20 0 Q-15 12 10 17 L19 20 Q-6 23 -20 0Z", "#d3e3f0");
    oval(c, 4, -7, 1.8, 1.8, "#b1c2d6", 0.7);
  } else {
    const glove = id === "akainu" || id === "franky";
    const base = id === "franky" ? "#e84951" : glove ? "#313040" : skin;
    const depth = id === "franky" ? "#9d273f" : glove ? "#161723" : dark;
    paint(c, "M-5 -6 Q-8 -4 -8 -1 L-8 5 Q-7 8 -4 8 Q-2 10 1 9 Q4 10 6 8 Q9 8 9 4 L9 -1 Q9 -3 7 -4 L5 -6", base, 1.2);
    paint(c, "M-7 -1 Q-6 5 3 5 L8 3 Q8 8 5 7 Q3 9 1 8 L-3 8 Q-8 7 -7 -1Z", depth);
    paint(c, "M-4 8 L-4 5 M0 9 L0 5 M5 8 L5 5 M-7 -3 Q-11 0 -6 2 L0 2 Q3 1 1 -2 L-2 -3 M6 -3 L7 -1", base, 0.8);
  }
  c.restore();
}

function sleeve(c: Pen, id: Pirate, near: boolean, r: number, h: number) {
  const { coat, shade } = looks[id];
  if (id === "nami") {
    if (near) {
      c.save();
      c.translate(0, h * 0.23);
      c.scale(r / 7, r / 7);
      paint(c, "M-2 10 Q4 6 0 1 C-8 -3 2 -9 3 -4 Q4 0 1 -1 M-1 2 Q4 1 5 5 M-1 2 L-5 4", "", 1.45, "#294d87");
      c.restore();
    }
    return;
  }
  if (id === "usopp" || id === "morgan") return;
  c.save();
  c.scale(r / 9, r / 9);
  if (id === "franky") {
    oval(c, 0, 1, 11, 11, "#db2c35", 1.15);
    paint(c, "M-10 0 Q-6 12 10 4 Q6 13 -4 11Z", "#911c32");
    paint(c, "M-11 -2 Q1 2 11 -3 L11 1 Q0 5 -11 2Z", gold, 0.75);
  } else {
    const end = Math.min(((h * 9) / r) * 0.7, 16);
    c.beginPath();
    c.moveTo(-10, end);
    c.lineTo(-10.8, end - 3);
    c.lineTo(-9, end - 4);
    c.bezierCurveTo(-15, -13, 8, -14, 9, -1);
    c.lineTo(9, end * 0.66);
    c.lineTo(11, end - 1);
    c.quadraticCurveTo(2, end - 4, -10, end);
    c.closePath();
    c.fillStyle = coat;
    c.fill();
    c.strokeStyle = penInk;
    c.lineWidth = 1.26;
    c.stroke();
    c.clip();
    paint(c, "M-8 -5 Q-9 4 3 8 L-3 7 L6 12 L-12 19 L-13 2Z", shade);
    paint(c, "M-7 5 Q-5 9 2 10 Q-5 10 -7 5Z", penInk);
    paint(c, "M-5 -6 Q2 -10 6 -3 Q2 -7 -5 -6Z", "#ffffff55");
    if (id === "chopper") paint(c, "M-4 -9 L0 15 M4 -7 L7 13", "", 3.1, white);
    if (id === "jinbe") paint(c, "M-7 2 L0 -4 L7 2 L0 8Z", white, 2.4);
    if (id === "makino") paint(c, "M-4 -9 L-2 15 M0 -8 L3 13", "", 0.8, "#6888a4");
    if (id === "zoro") paint(c, "M-11 3 Q0 -1 10 4 L12 9 Q0 5 -11 9Z", penInk);
    if (id === "zeff" || id === "makino") {
      c.translate(0, end);
      paint(c, "M-11 -4 Q0 -9 10 -4 L12 0 L-11 1Z", white, 0.85);
    }
  }
  c.restore();
}

export function drawArm(
  c: Pen,
  id: Pirate,
  near: boolean,
  a: Point,
  b: Point,
  d: Point,
  r: number,
  handScale = 1,
  clasp = false,
  weapon?: () => void,
) {
  const { skin, dark, coat, shade } = looks[id];
  const formal = ["sanji", "iceburg", "brook", "lucci", "reynard", "akainu"].includes(id);
  const upper = Math.atan2(a[0] - b[0], b[1] - a[1]),
    lower = Math.atan2(b[0] - d[0], d[1] - b[1]);
  const length = Math.hypot(b[0] - d[0], b[1] - d[1]);
  const scale = clasp ? 1.86 : Math.max(0.86, Math.min(1.1, r / 8));
  const elbow = r * (formal ? 0.85 : 0.64);
  const wrist = clasp ? r * 0.59 : r * (formal ? 0.85 : id === "brook" ? 0.44 : 0.57);
  c.save();
  c.lineCap = c.lineJoin = "round";
  limb(
    c,
    a,
    b,
    d,
    r * 0.92,
    elbow,
    wrist,
    r * (formal ? 0.1 : 0.37),
    r * (formal ? 0.06 : 0.54),
    formal ? coat : skin,
    formal ? shade : dark,
    1.15 * scale,
  );
  c.save();
  c.translate(...a);
  c.rotate(upper);
  if (!formal) sleeve(c, id, near, r, Math.hypot(b[0] - a[0], b[1] - a[1]));
  else if (id === "iceburg") {
    c.scale(r / 9, Math.hypot(b[0] - a[0], b[1] - a[1]) / 28);
    paint(c, "M-3 -4 L-3 28 M3 -4 L3 28", "", 2.5, "#cd6860");
  }
  c.restore();
  c.save();
  c.translate(...d);
  c.rotate(lower);
  if (id === "franky") {
    c.scale(r / 9, length / 30);
    paint(c, "M-10 -32 L9 -32 L12 -27 L12 -4 L9 -1 L-10 -1 L-12 -5 L-12 -27Z", "#60d8ef", 1.2);
    paint(c, "M-11 -27 L-7 -24 L-7 -6 L10 -5 L9 -2 H-9 L-11 -6Z", "#288da8");
    paint(c, "M-10 -28 H10 M-10 -4 H10", "", 0.8, "#227398");
    paint(c, "M0 -25 L2 -19 L9 -19 L4 -15 L6 -8 L0 -12 L-6 -8 L-4 -15 L-9 -19 L-2 -19Z", "#144d93");
  } else if (formal || id === "usopp" || (id === "nami" && near)) {
    c.scale(r / 9, r / 9);
    const cuff = formal ? (id === "reynard" ? gold : coat) : id === "nami" ? gold : "#3c7dbb";
    paint(c, "M-9 -11 Q0 -13 9 -10 L9 -5 Q0 -8 -9 -5Z", cuff, 1.12);
    if (formal) {
      oval(c, -5, -9, 1, 1, gold);
      paint(c, "M-8 -5 Q0 -7 8 -5 V-2 H-8Z", white, 0.78);
    }
    if (id === "nami") oval(c, -4, -9, 4, 4, "#98dfed", 1.2);
  }
  c.restore();
  if (weapon) weapon();
  if (!clasp) {
    c.save();
    c.translate(...d);
    fist(c, id, near, r * (id === "franky" ? 1.19 : id === "morgan" && near ? 1.35 : 1.02) * handScale, lower);
    c.restore();
  }
  c.restore();
}

function shoe(c: Pen, id: Pirate, near: boolean, w: number) {
  const { skin, dark } = looks[id];
  c.save();
  c.scale(w / 10, w / 10);
  if (id === "chopper") {
    paint(c, "M-6 -10 Q-8 -5 -6 0 L5 0 L5 -3 L8 0 L13 0 Q12 -8 5 -10Z", "#543a36", 1.25);
  } else if (["luffy", "rayleigh", "crocus", "jinbe", "franky"].includes(id)) {
    paint(c, "M-4 -11 Q-7 -4 -5 -2 Q0 0 16 -2 Q18 -6 13 -7 L5 -11", skin, 1.15);
    paint(c, "M-4 -10 Q-2 -5 12 -4 L-4 -3Z", dark);
    if (id !== "franky") {
      paint(c, "M-7 -4 Q2 -2 15 -4 Q20 -4 17 -1 Q0 2 -7 0Z", "#eab04f", 1);
      paint(c, "M0 -4 Q4 -11 7 -9 L11 -5 M13 -6 V-4", "", 1.65, "#452832");
    }
  } else {
    const boot = id === "makino" || id === "reynard" || id === "usopp";
    const color = boot ? "#643135" : id === "robin" ? "#9c2c52" : "#2b2638";
    paint(c, "M-6 -13 Q1 -11 6 -13 Q6 -8 14 -7 Q20 -5 18 -1 Q11 1 1 -1 L-6 0Z", color, 1.28);
    paint(c, "M-5 -5 Q4 -1 18 -4 L17 -1 L-4 -1Z", penInk);
    paint(c, "M3 -8 Q7 -8 11 -6 L4 -6Z", "#ffffff56");
    paint(c, "M-5 -10 L-1 -8 L-3 -7", "", 0.75);
    if (boot || id === "brook") {
      paint(c, "M-8 -18 Q-1 -16 7 -18 L8 -13 Q0 -11 -7 -13Z", color, 1.05);
      oval(c, near ? 2 : 4, -15, 2, 1.9, gold, 0.7);
    }
  }
  c.restore();
}

export function drawLeg(c: Pen, id: Pirate, near: boolean, a: Point, b: Point, d: Point, w: number, roll: number) {
  const { pants, crease, skin, dark } = looks[id];
  const bare = ["robin", "makino", "franky", "jinbe"].includes(id);
  const short = ["usopp", "chopper", "luffy", "rayleigh", "crocus"].includes(id);
  const peg = id === "zeff" && near;
  const radius = short ? w * 0.6 : id === "brook" ? w * 0.69 : w * 0.72;
  const boot = id === "brook" ? 8.5 : Math.min(11, w);
  const angle = Math.atan2(b[0] - d[0], d[1] - b[1]);
  // The ankle follows the boot opening as the toe rolls. Pin the lowest
  // point of the sole at ground contact, including during the kick recoil.
  const heel: Point = [d[0], Math.min(d[1], -Math.abs(Math.sin(roll)) * boot * (roll > 0 ? 1.65 : 0.6))];
  const foot: Point = [heel[0] + Math.sin(roll) * boot * 0.8, heel[1] - Math.cos(roll) * boot * 0.8];
  const base = short || bare ? skin : pants,
    shadow = short || bare ? dark : crease;
  const knee = radius * (id === "franky" ? 0.84 : 0.94);
  const ankle = radius * (short || bare ? 0.66 : 0.91);
  c.save();
  if (peg) {
    c.translate(...b);
    c.rotate(angle);
    c.scale(1, Math.hypot(b[0] - d[0], b[1] - d[1]) / 38);
    paint(c, "M-5 0 H6 L2 38 H-2Z", "#785541", 1.45);
    paint(c, "M-3 0 H0 L-1 33Z", "#d8955e");
    paint(c, "M-10 -4 H10 L7 10 L4 15 H-5 L-7 10Z", "#66554b", 1.4);
    paint(c, "M-9 3 L8 2 M-6 9 H6", "", 2, "#d8c399");
  } else {
    limb(
      c,
      short ? null : a,
      b,
      foot,
      w * 0.93,
      knee,
      ankle,
      w * 0.15,
      radius * (short || bare ? 0.52 : 0.18),
      base,
      shadow,
      1.13,
    );
    if (!short && !bare) {
      c.save();
      c.translate(...b);
      c.rotate(angle);
      c.scale(radius / 8, radius / 8);
      paint(c, "M-7 1 L3 -2 L-3 1 L3 3 L-5 3 L-3 8Z", shadow);
      paint(c, "M-5 0 L3 -2 M-6 3 L-1 4", "", 0.65, penInk);
      c.restore();
    }
    c.save();
    c.translate(...heel);
    c.rotate(roll);
    shoe(c, id, near, boot);
    c.restore();
    if (id === "franky") {
      oval(c, ...b, 7, 7, "#829ab0", 1.05);
      oval(c, ...b, 4, 4, "#aedee7", 1);
    }
  }
  c.restore();
  if (short || peg || id === "morgan") {
    c.save();
    c.translate(...a);
    c.rotate(Math.atan2(a[0] - b[0], b[1] - a[1]));
    const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
    c.scale(w / 11, length / 34);
    paint(c, "M-10 -6 Q-14 8 -11 24 L-13 31 Q-6 35 10 33 L12 30 L10 25 Q12 9 10 -6Z", pants, 1.2);
    paint(c, "M-10 -5 L-3 2 L-7 19 L4 13 L-8 25 L-2 32 L-11 30Z", crease);
    if (id === "morgan") paint(c, "M0 -3 L0 31 M6 -3 L6 30", "", 2, crease);
    c.restore();
    c.save();
    c.translate(...b);
    c.rotate(Math.atan2(a[0] - b[0], b[1] - a[1]));
    c.scale(w / 11, w / 11);
    if (id === "luffy") {
      paint(
        c,
        "M-12 -5 Q-8 -9 -5 -5 Q-2 -7 2 -5 Q6 -8 11 -5 Q16 -3 12 1 Q12 6 7 4 Q3 7 -1 4 Q-7 7 -9 4 Q-16 6 -13 0 Q-16 -3 -12 -5Z",
        white,
        1,
      );
      paint(c, "M-13 0 Q-10 3 -7 1 Q-4 4 1 2 Q5 5 12 0 Q12 5 7 4 Q3 6 0 4 Q-5 6 -8 4 Q-12 5 -13 0Z", "#c3c8d5");
    } else paint(c, "M-12 -4 Q-6 -2 11 -4 L11 1 Q0 3 -12 1Z", id === "usopp" ? crease : pants, 1);
    c.restore();
  }
}
