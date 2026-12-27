import { gold, ink, paper, type Pen } from "./stage";

export const castNames = [
  "luffy",
  "zoro",
  "nami",
  "sanji",
  "robin",
  "jinbe",
  "usopp",
  "chopper",
  "franky",
  "brook",
  "makino",
  "zeff",
  "crocus",
  "iceburg",
  "rayleigh",
  "morgan",
  "lucci",
  "akainu",
  "reynard",
] as const;
export type Pirate = (typeof castNames)[number];

// Single local colour and cel shadow, sampled to match each fighter's face.
// Thin details are warm black like the facial outlines, distinct from the UI rim.
export const penInk = "#19121d";
const navy = ["#292940", "#17182d"],
  charcoal = ["#343141", "#1b1a2a"];
const cream = ["#fffbec", "#c4c5ce"],
  cerise = ["#bd3245", "#7e2337"];
const forest = ["#287153", "#154634"],
  denim = ["#4a79af", "#2a507d"];
function suit(skin: string, dark: string, coat: string[], pants: string[], fold = coat[1]) {
  return { skin, dark, coat: coat[0], shade: coat[1], pants: pants[0], crease: pants[1], fold };
}
export const looks = {
  luffy: suit("#fbc18c", "#dd875b", ["#eb3738", "#a61e2e"], ["#477cd8", "#294a99"]),
  zoro: suit("#f9ba83", "#cd744d", forest, charcoal),
  nami: suit("#fcd2b5", "#eb997a", ["#1bb5a7", "#08736d"], denim),
  sanji: suit("#fcc9a3", "#d8885e", navy, navy),
  robin: suit("#fbc5a6", "#da8966", ["#384b95", "#1d295e"], ["#ef837d", "#bb4356"]),
  jinbe: suit("#92beee", "#5987c9", ["#f58142", "#b33f2b"], ["#f58142", "#b33f2b"], "#b03e43"),
  usopp: suit("#fabe74", "#d47b40", ["#ffbe43", "#d37d25"], ["#a46738", "#703b2b"]),
  chopper: suit("#fbc276", "#ba7433", ["#ffbf34", "#d77a20"], ["#f37c34", "#bb4126"]),
  franky: suit("#f8ba8a", "#c67a55", ["#db334e", "#911b39"], cerise),
  brook: suit("#f8f2e6", "#cab6a6", charcoal, charcoal),
  makino: suit("#fad5c3", "#df9d89", ["#bee0ef", "#81a4c7"], ["#b5494c", "#793040"]),
  zeff: suit("#f2b489", "#c17451", cream, ["#683942", "#402238"]),
  crocus: suit("#f3b27d", "#c47549", ["#e45070", "#ac304e"], ["#a3e0ed", "#629ebc"]),
  iceburg: suit("#f3b582", "#c47750", ["#74303b", "#411e31"], charcoal),
  rayleigh: suit("#efae76", "#bc6c47", ["#eda33f", "#b96724"], ["#80243c", "#4d192e"]),
  morgan: suit("#d8895c", "#995737", ["#253d65", "#15213c"], ["#43629a", "#233759"]),
  lucci: suit("#f5ba86", "#bf7346", charcoal, charcoal),
  akainu: suit("#e8ab73", "#ac5d3b", cerise, cerise),
  reynard: suit("#f9b479", "#d0774f", ["#bf243c", "#741331"], navy),
} satisfies Record<Pirate, ReturnType<typeof suit>>;
export const look = (id: number) => looks[castNames[id]];
const paths = new Map<string, Path2D>();
export function paint(c: Pen, d: string, fill: string, w = 0, edge = penInk) {
  let p = paths.get(d);
  if (!p) paths.set(d, (p = new Path2D(d)));
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (w) {
    c.strokeStyle = edge;
    c.lineWidth = w;
    c.stroke(p);
  }
}
export function oval(c: Pen, x: number, y: number, rx: number, ry: number, color: string, w = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  if (w) {
    c.lineWidth = w;
    c.strokeStyle = penInk;
    c.stroke();
  }
}

// Root, fold and tip travel out of phase. Draw the changing contours directly
// so the permanent cache only ever holds the static costume paths.
export function train(c: Pen, id: Pirate, wave: number, tip: number) {
  const cloak = ["reynard", "akainu", "rayleigh", "jinbe", "brook", "zoro"].includes(id);
  if (!cloak && !["nami", "robin", "lucci", "makino"].includes(id)) return;
  const marine = id === "akainu" || id === "rayleigh";
  const hair = id === "nami" ? "#f77825" : id === "makino" ? "#21473e" : "#24213b";
  const x = wave * 2,
    y = tip * 6;
  c.save();
  c.translate(0, -44);
  c.rotate(wave * 0.052);
  c.beginPath();
  if (cloak) {
    c.moveTo(18, -6);
    c.quadraticCurveTo(-23, -20, -40, 13);
    c.bezierCurveTo(-47, 32 + x, -55, 47 - y, -76 - x, 57 - y);
    c.quadraticCurveTo(-55, 55 - y, -45, 50 - x);
    c.lineTo(-54, 60 - y * 0.6);
    c.quadraticCurveTo(-17, 65 + x, 2, 47);
    c.lineTo(26, 58);
  } else {
    c.moveTo(-27, -31);
    c.quadraticCurveTo(-44, -12, -44, 13);
    c.quadraticCurveTo(-46, 21 - x, -61 - x, 24 - y);
    c.quadraticCurveTo(-53, 30 - y, -42, 26 - x);
    c.lineTo(-51, 34 - y * 0.65);
    c.quadraticCurveTo(-27, 39 + x, -17, 20);
    c.lineTo(-16, 27);
    c.quadraticCurveTo(-6, 12, -5, -16);
  }
  c.closePath();
  c.fillStyle = cloak ? (marine ? paper : looks[id].fold) : hair;
  c.fill();
  c.lineWidth = 1.25;
  c.strokeStyle = penInk;
  c.stroke();
  c.clip();
  c.beginPath();
  if (cloak) {
    c.moveTo(-10, 3);
    c.quadraticCurveTo(-29, 39 + x, -60, 52 - y);
    c.quadraticCurveTo(-30, 48 - x, -23, 38);
    c.lineTo(-40, 56 - y * 0.4);
    c.quadraticCurveTo(-17, 54 + x, 2, 42);
    c.lineTo(22, 53);
    c.fillStyle = marine ? "#8594a9" : "#32192f";
  } else {
    c.moveTo(-31, -18);
    c.quadraticCurveTo(-32, 16, -49, 24 - y * 0.7);
    c.quadraticCurveTo(-33, 24 - x, -27, 3);
    c.quadraticCurveTo(-26, 18, -37, 30 - y * 0.4);
    c.quadraticCurveTo(-19, 23 + x, -17, -13);
    c.fillStyle = id === "nami" ? "#b64111" : ink;
  }
  c.fill();
  c.beginPath();
  if (cloak) {
    c.moveTo(-62, 50 - y);
    c.quadraticCurveTo(-44, 45 - x, -31, 12);
    c.moveTo(-43, 58 - y * 0.5);
    c.quadraticCurveTo(-35, 55, -29, 45);
    c.strokeStyle = "#ffffff55";
  } else {
    c.moveTo(-56, 24 - y);
    c.quadraticCurveTo(-41, 21 - x, -39, 4);
    c.moveTo(-46, 32 - y * 0.65);
    c.quadraticCurveTo(-33, 29, -28, 13);
    c.strokeStyle = id === "nami" ? "#ffdc82" : "#727394";
  }
  c.lineWidth = 0.95;
  c.stroke();
  if (id === "reynard") {
    c.beginPath();
    c.moveTo(-54, 54 - y * 0.6);
    c.quadraticCurveTo(-28, 51 + x, -14, 33);
    c.lineTo(-22, 46);
    c.quadraticCurveTo(-10, 38, -4, 28);
    c.strokeStyle = gold;
    c.lineWidth = 2;
    c.stroke();
  }
  c.restore();
}
export function sash(c: Pen, wave: number, tip: number) {
  const a = wave * 4,
    b = tip * 7;
  c.save();
  c.translate(-12, -3);
  c.beginPath();
  c.moveTo(0, -3);
  c.bezierCurveTo(-14, -3 - a, -29, 5 - a, -42, -1 - b);
  c.lineTo(-34, 5 - b * 0.7);
  c.lineTo(-44, 8 - b);
  c.bezierCurveTo(-31, 14 - b, -16, 6 - a, 0, 4);
  c.closePath();
  c.fillStyle = gold;
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = penInk;
  c.stroke();
  c.beginPath();
  c.moveTo(-39, 8 - b);
  c.quadraticCurveTo(-24, 11 - a, -2, -a * 0.22);
  c.quadraticCurveTo(-22, 13 - a, -39, 8 - b);
  c.fillStyle = "#be6a16";
  c.fill();
  c.restore();
}
