import { looks, paint, oval, penInk, type Pirate } from "./costumes";
import type { Pen } from "./stage";

const gold = "#ffce52",
  linen = "#fffaed";
const coatShape =
  "M-7 -50 Q-22 -49 -23 -38 L-17 -14 L-20 6 Q-7 9 4 6 L8 3 L11 6 L19 5 L17 -14 Q24 -30 21 -40 Q17 -50 7 -50Z";
const shirtShape = "M-8 -50 Q-22 -48 -22 -37 Q-20 -26 -15 -16 L-18 2 Q-2 6 18 2 L17 -15 Q23 -26 21 -38 Q20 -47 7 -50Z";

function button(c: Pen, x: number, y: number, fill = gold) {
  oval(c, x, y, 1.65, 1.8, fill, 0.65);
}

function flower(c: Pen, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  for (let i = 0; i < 5; i++) {
    oval(c, 0, -0.58, 0.32, 0.53, color);
    c.rotate((2 * Math.PI) / 5);
  }
  oval(c, 0, 0, 0.27, 0.27, "#ffca55");
  c.restore();
}

// Draw in the torso's local frame. Keep broad panels of uninterrupted colour
// around the shoulder sockets, with the strongest shadow directly under the chin.
export function wardrobe(c: Pen, id: Pirate) {
  const { skin, dark, coat, shade, pants, crease } = looks[id];
  const fill = (path: string, color: string, w = 0) => paint(c, path, color, w);
  const line = (path: string, w = 0.83, color = penInk) => paint(c, path, "", w, color);
  const sailor = id === "luffy" || id === "zoro" || id === "franky" || id === "rayleigh";
  const suit =
    id === "sanji" ||
    id === "lucci" ||
    id === "iceburg" ||
    id === "akainu" ||
    id === "reynard" ||
    id === "brook" ||
    id === "morgan";
  const neck = "M-8 -57 L-9 -47 L-3 -39 L9 -38 L11 -48 L10 -57Z";
  fill(neck, skin, 1.12);
  fill("M-8 -54 L-8 -46 L4 -41 L10 -46 L10 -54Z", dark);
  if (sailor) {
    fill(shirtShape, skin, 1.27);
    fill("M-11 -45 Q-2 -38 8 -39 L13 -43 L10 -49 L8 -51 L-7 -52Z M-13 -31 L-2 -28 L-6 -25 L-6 -5 L-16 -5Z", dark);
    line("M0 -36 L4 -35 L9 -36 M6 -31 L6 -27 M4 -13 L5 -12", 0.75);
    if (id === "luffy") {
      fill("M-4 -34 L6 -27 L14 -34 L9 -24 L14 -16 L5 -22 L-3 -17 L2 -25Z", "#cf7261");
      line("M-3 -33 L6 -26 L13 -33 M-2 -18 L5 -24 L13 -17", 0.48, "#ae5347");
    }
    if (id === "zoro") {
      line("M-8 -15 L15 -38 M-7 -20 L-3 -16 M0 -26 L4 -22 M7 -33 L11 -29", 0.86, "#9d513b");
      fill("M-16 -17 Q1 -14 16 -17 L18 -5 L-16 -3Z", "#86af4b", 1.1);
      line("M-8 -16 L-8 -6 M-3 -15 L-3 -6 M2 -15 L2 -6 M7 -16 L8 -6 M12 -16 L13 -5", 0.65, "#425637");
    }
    if (id === "rayleigh") {
      fill("M-14 -48 L6 -35 L18 -46 Q26 -37 17 -15 L19 5 L8 9 L3 5 L-9 9 L-19 5 L-17 -12 L-22 -38Z", coat, 1.25);
      fill("M-20 -36 Q-12 -19 5 -19 L-7 -15 L1 -11 L-13 -12 L-10 7 L-18 4 L-16 -12Z", shade);
      line("M6 -35 Q1 -18 4 5");
      for (const y of [-27, -16, -6]) button(c, 4, y, penInk);
      return;
    }
    const sash = id === "zoro" ? "#ad2d4e" : gold;
    if (id !== "franky") {
      fill("M-18 -8 Q-1 -4 18 -10 L20 2 Q2 8 -18 4Z", sash, 1.2);
      line("M-8 -4 Q-3 -2 9 -4 M9 0 L17 -4", 0.7, id === "zoro" ? "#71243a" : "#bf741b");
      fill("M-17 -4 Q-7 1 14 -4 Q-1 2 -17 3Z", id === "zoro" ? "#6b1739" : "#e79621");
      fill("M-19 -5 Q-24 -5 -23 2 L-16 5 L-12 0Z", sash, 1);
    } else {
      fill("M-19 -5 Q0 -1 18 -5 L13 6 L1 12 L-13 6Z", pants, 1.2);
      line("M-11 -42 Q3 -28 17 -42", 3, penInk);
      line("M-11 -42 Q3 -28 17 -42", 1.8, gold);
    }
    fill(
      "M-9 -49 Q-25 -49 -24 -33 L-19 -19 L-25 0 L-9 -5 Q-4 -17 -6 -35Z M11 -49 Q22 -47 23 -38 L19 -20 L23 -4 L15 -7 Q18 -25 11 -49Z",
      coat,
      1.2,
    );
    fill("M-21 -37 L-13 -23 L-17 -24 L-9 -11 L-22 -2 L-18 -19Z M20 -36 L17 -25 L18 -9 L21 -6 L18 -20Z", shade);
    line("M-9 -47 L-14 -41 L-10 -35 M13 -46 L18 -42 L15 -38");
    if (id === "franky") {
      line("M-5 -30 Q0 -27 5 -29 M8 -29 L14 -30 M-2 -39 L-1 -34 M8 -38 L8 -34", 0.72, "#a75238");
      flower(c, -11, -31, 3.7, "#ffdc70");
      flower(c, -15, -14, 4, "#ffdc70");
      flower(c, 18, -27, 3, "#ffdc70");
    } else if (id === "luffy") for (const y of [-29, -20, -11]) button(c, -8, y);
    else line("M-9 -46 L-4 -28 L-8 -9 M12 -44 L16 -28", 1.6, "#5b946e");
  } else if (suit) {
    fill(coatShape, coat, 1.25);
    fill(
      "M-21 -38 Q-17 -25 1 -20 L-8 -19 L-2 -15 L-14 -18 L-12 -11 L-16 5 L-19 5 L-16 -14Z M19 -34 L16 -19 L17 3 L13 -3Z",
      shade,
    );
    if (id === "iceburg") {
      line(
        "M-17 -42 L-12 -15 L-15 6 M-12 -38 L-5 -15 L-7 6 M-4 -31 L2 -18 L1 6 M13 -35 L11 -17 L14 5 M19 -37 L16 -24",
        2.8,
        "#cd6860",
      );
      fill("M-4 -46 L15 -46 L8 -24Z", skin, 0.9);
      fill("M-11 -49 L-3 -48 L7 -26 L-5 -37 L-11 -36Z M11 -46 L16 -49 L21 -37 L16 -39 L8 -24Z", "#f16b4c", 1);
      fill("M12 -20 L12 -25 L14 -24 Q18 -27 18 -21Z", linen, 0.7);
    } else {
      const inset = id === "morgan" || id === "akainu" ? skin : id === "sanji" ? gold : linen;
      fill("M-8 -48 Q4 -43 15 -47 L7 -23Z", inset, 1);
      if (id === "lucci" || id === "sanji")
        fill("M0 -42 L8 -42 L6 -37 L10 -28 L7 -22 L2 -28 L4 -37Z", id === "lucci" ? "#ced5e4" : "#211c2d", 0.75);
      fill(
        "M-11 -49 L-6 -47 L7 -22 L-9 -34 L-5 -36 L-14 -40Z M13 -48 L18 -47 L19 -38 L15 -36 L17 -32 L6 -21Z",
        id === "brook" ? "#ff9a28" : id === "akainu" ? "#f94533" : coat,
        1,
      );
      line(
        "M-11 -47 L-6 -45 L5 -24 M14 -46 L9 -29",
        id === "reynard" || id === "morgan" ? 1.7 : 0.75,
        id === "reynard" || id === "morgan" ? gold : "#ffffff69",
      );
    }
    line("M7 -23 L3 -18 L6 3 M-14 -13 Q-10 -10 -3 -11 M16 -10 L12 -8");
    const double = id === "sanji" || id === "akainu" || id === "reynard";
    for (const y of [-17, -8, 0]) {
      button(c, double ? -2 : 5, y, id === "lucci" || id === "iceburg" ? penInk : gold);
      if (double) button(c, 13, y);
    }
    if (id === "brook") {
      fill("M3 -35 L-9 -23 L-2 -24 L-6 -15 L4 -18 L11 -12 L12 -22 L16 -20 L9 -36Z", "#416ae6", 1);
      fill("M-6 -42 L5 -39 L16 -44 L13 -34 L6 -32 L-3 -35Z", "#578ffe", 1);
      oval(c, 5, -36, 3, 3, "#aa3aa1", 1);
    }
    if (id === "morgan" || id === "reynard") {
      fill("M-18 -6 Q0 -3 17 -6 L19 2 Q0 6 -19 3Z", "#452937", 1);
      fill("M0 -6 H11 V3 H0Z", gold, 1);
      fill("M3 -3 H8 V1 H3Z", "#754839");
    }
    if (id === "akainu" || id === "reynard") {
      fill(
        "M-27 -40 Q-26 -49 -13 -48 L-12 -43 L-14 -35 L-16 -39 L-20 -35 L-20 -40 L-25 -36Z M14 -46 Q23 -48 26 -38 L22 -39 L21 -35 L18 -40Z",
        gold,
        1,
      );
      if (id === "akainu") {
        oval(c, 13, -29, 4.7, 4.6, "#e77086", 0.85);
        flower(c, 13, -29, 4.2, "#ffb6c1");
      } else line("M-9 -29 Q-8 -23 -2 -23 M-9 -20 Q-8 -14 -4 -15 M-11 -10 L-6 -8", 1.45, gold);
    }
  } else if (id === "jinbe") {
    fill("M-9 -50 Q-24 -47 -23 -28 L-25 4 Q-12 12 24 6 L22 -27 Q23 -47 11 -50Z", coat, 1.08);
    fill("M-17 -46 Q0 -40 18 -46 L4 -20Z", skin, 1);
    oval(c, 3, -29, 4.7, 5, "#c03542");
    line("M3 -33 L2 -37 M-1 -32 L-3 -34 M7 -32 L9 -35", 1.6, "#c03542");
    line("M-14 -46 L3 -18 M18 -46 L-5 -7", 3.5);
    for (const [x, y] of [
      [-13, -23],
      [14, -16],
    ]) {
      c.save();
      c.translate(x, y);
      c.scale(0.72, 1);
      fill("M-8 0 L0 -8 L8 0 L0 8Z", linen, 2.5);
      fill("M-4 0 L0 -4 L4 0 L0 4Z", penInk);
      c.restore();
    }
    fill("M-24 -10 Q-5 -6 22 -11 L23 -3 Q1 1 -24 -2Z", "#7157ab", 1.2);
    fill("M1 -6 L-6 8 L1 6 L4 -3 L9 7 L12 4 L6 -7Z", "#9575cd", 0.86);
  } else if (id === "nami" || id === "robin" || id === "makino") {
    const top = id === "nami" ? skin : coat;
    fill(
      "M-8 -48 Q-21 -47 -20 -36 Q-16 -25 -12 -19 Q-9 -12 -18 0 Q0 6 18 1 Q12 -8 15 -21 Q27 -28 18 -40 Q16 -47 9 -48Z",
      top,
      1.25,
    );
    fill("M-16 -37 Q-9 -24 10 -25 L-5 -20 Q-4 -13 -10 -4 L-15 -2 Q-9 -14 -12 -21Z", id === "nami" ? dark : shade);
    if (id === "nami") {
      fill("M-16 -45 L-13 -45 L-6 -36 Q2 -42 7 -31 Q14 -42 20 -35 L22 -27 Q6 -22 -10 -26 L-9 -35Z", coat, 1);
      line("M-8 -32 Q-3 -35 6 -30 Q13 -34 20 -32 M-8 -28 Q0 -30 7 -27 L21 -29", 1.8, linen);
      line("M7 -14 L7 -12");
      fill("M-17 -6 Q0 1 17 -6 L20 5 Q0 11 -20 5Z", pants, 1);
      line("M-14 -2 L1 3 L17 -2", 2.5, "#87512d");
      button(c, 6, 1);
    } else {
      fill("M-10 -48 L6 -28 L15 -46Z", skin, 0.95);
      fill("M-12 -50 L6 -28 L-6 -34 L-11 -32Z M16 -49 L20 -35 L16 -37 L6 -28Z", coat, 1.05);
      line("M6 -28 Q8 -18 5 -6", 1, linen);
      line("M-11 -17 L-5 -16 M-12 -12 L-7 -14", 0.72, shade);
      if (id === "robin") {
        flower(c, 15, -30, 3.4, "#9db3f3");
        fill("M-13 -11 Q4 -6 14 -12 L16 -3 L-17 -3Z", skin, 0.95);
      } else line("M-10 -32 L-6 -21 L-9 -6 M-2 -30 L1 -20 L-2 -4 M12 -31 L11 -9", 0.85, "#557398");
      fill("M-18 -6 Q2 -1 17 -8 L19 7 Q-2 11 -20 4Z", pants, 1.1);
      fill("M-19 -6 L-11 -3 L-17 11 L-22 6 L-26 10 L-24 -1Z", crease, 1);
    }
  } else {
    fill(shirtShape, coat, 1.28);
    fill("M-19 -38 L-14 -22 L-7 -16 L-12 -16 L-11 -7 L-2 0 L-17 1 L-14 -14Z", shade);
    if (id === "chopper") {
      line("M-15 -43 Q-9 -20 -14 1 M-5 -40 Q-1 -20 -4 2 M5 -41 Q10 -20 7 2 M15 -41 L16 1", 5.2, linen);
      line("M-15 -44 Q3 -32 16 -45 M-16 -3 Q1 1 17 -4", 1.2);
    }
    if (id === "zeff") {
      fill("M-18 -46 Q0 -31 18 -46 L9 -36 L14 -23 L4 -29 L1 -20 L-2 -36Z", "#235eaa", 1);
      for (const x of [-7, 12]) for (const y of [-25, -15, -5]) button(c, x, y);
      fill("M-19 -4 Q3 1 19 -4 L20 2 L-18 2Z", linen, 1);
    }
    if (id === "crocus") {
      fill("M-19 -25 Q0 -21 20 -26 L17 -11 L-17 -11Z", gold, 0.85);
      line("M-19 -25 Q2 -22 19 -26", 4.2, "#319342");
      for (const x of [-12, -4, 4, 12]) oval(c, x, -17, 2.4, 2.5, gold, 1.55);
      fill("M-9 -45 L3 -29 L12 -45Z", skin, 0.85);
      fill("M-4 -44 L8 -43 L6 -24 L2 -20 L-1 -25Z", "#daedab", 0.85);
    }
    if (id === "usopp") {
      fill("M-15 -46 L-7 -49 L11 -48 L18 -44 L14 -32 L-7 -32Z", skin, 1);
      fill("M-17 -46 L-11 -48 L-5 -28 L-11 -27Z M10 -47 L16 -46 L18 -30 L13 -29Z", pants, 1);
      fill("M-5 -25 H11 V-16 Q3 -11 -5 -16Z", coat, 0.85);
      button(c, -8, -30);
      button(c, 15, -31);
      fill("M-17 -9 Q0 -5 18 -10 L19 -3 L-19 -1Z", linen, 1);
      fill("M-19 -3 L18 -5 L18 4 L-20 5Z", crease, 1);
      fill("M0 -5 H10 V3 H0Z", gold, 0.85);
    }
  }
}

// The hem is a single silhouette spanning both thighs, even at full stride.
export function hem(c: Pen, id: Pirate, spread: number, wave: number) {
  if (id !== "robin" && id !== "makino" && id !== "jinbe" && id !== "zoro" && id !== "zeff") return;
  const chef = id === "zeff",
    kimono = id === "jinbe",
    robe = id === "zoro";
  const { coat, shade, pants, crease } = looks[id];
  const h = chef ? 24 : kimono ? 21 : robe ? 32 : id === "robin" ? 26 : 34;
  const w = kimono ? 44 : robe ? 23 : 19;
  c.save();
  c.scale(w / 20, 1);
  const edge = 20 + (spread / Math.max(1, w / 15)) * 0.35;
  c.beginPath();
  c.moveTo(-19, 0);
  c.quadraticCurveTo(-21, 12, -edge + wave * 2, h);
  c.quadraticCurveTo(-7, h + 5, 6, h - 1);
  c.lineTo(11, h - 8);
  c.lineTo(12, h - 2);
  c.quadraticCurveTo(17, h + 1, edge, h - 3);
  c.lineTo(18, 0);
  c.closePath();
  c.fillStyle = chef || kimono || robe ? coat : pants;
  c.fill();
  c.strokeStyle = penInk;
  c.lineWidth = 1.1;
  c.stroke();
  c.clip();
  c.fillStyle = chef || kimono || robe ? shade : crease;
  c.beginPath();
  c.moveTo(-20, 0);
  c.lineTo(-9, h - 6);
  c.lineTo(-7, 10);
  c.lineTo(2, h + 6);
  c.lineTo(-edge - 5, h + 6);
  c.fill();
  if (id === "robin" || id === "makino") {
    paint(c, "M13 0 Q7 15 11 32", "", 3, id === "robin" ? "#6caa61" : "#f59948");
    flower(c, 13, 10, 4.5, linen);
    flower(c, 10, 21, 3.6, linen);
  }
  if (robe) paint(c, "M-3 9 h6 M-3 20 h6", "", 2, "#ddaa64");
  if (kimono) paint(c, "M-17 9 L-13 4 L-9 9 L-13 14Z M10 9 L14 4 L18 9 L14 14Z", linen, 1.6);
  c.restore();
}
