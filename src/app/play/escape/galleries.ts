import { brass, cel, dot, ink, joint, paper, type Pen } from "./cel";
import type { Escape } from "./engine";
import { guide } from "./guidance";

// A second plane of architecture, pinned to the same coordinates as
// the collision surfaces. The muted silhouettes stay behind the runner.
function glow(c: Pen, x: number, y: number, size: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, size);
  g.addColorStop(0, color + "92");
  g.addColorStop(0.44, color + "38");
  g.addColorStop(1, color + "00");
  c.fillStyle = g;
  c.fillRect(x - size, y - size, size * 2, size * 2);
}

function arch(c: Pen, x: number, y: number, w: number, h: number, tint: string) {
  joint(c, x, y);
  c.scale(w / 400, h / 420);
  cel(c, "#060d1ec9", "M-228 14V-558H228V14H171V-163Q171 -331 0 -389Q-171 -331 -171 -163V14Z", 3, "#0a1325");
  cel(c, "", "M-183 -14V-161Q-183 -337 0 -404Q183 -337 183 -161V0", 15, "#213042");
  cel(c, "", "M-172 0V-163Q-172 -331 0 -390Q172 -331 172 -163V0", 3, tint + "6b");
  cel(c, "", "M-192 -158Q-192 -347 0 -415Q192 -347 192 -158", 3, "#040d19");
  for (const s of [-1, 1]) {
    joint(c, 0, 0);
    c.scale(s, 1);
    cel(c, "#101c2d", "M170 0V-172H217V0ZM160 -186H225V-168H160ZM162 0V-38H221V0Z", 4);
    cel(c, "", "M171 -162V-46M166 -169H211M164 -36H212M142 -267L161 -281M73 -351L85 -373", 3, tint + "70");
    cel(c, "#081021", "M178 -153H191V-51H178ZM154 -181H231V-173H154Z", 0);
    c.restore();
  }
  cel(c, "#172638", "M-22 -416H22L13 -379L0 -368L-13 -379Z", 3);
  cel(c, tint + "7a", "M-8 -399L0 -408L8 -399L0 -380Z", 0);
  c.restore();
}

function lamp(c: Pen, x: number, y: number, t: number, dir: number) {
  joint(c, x, y);
  glow(c, 0, -114, 128 + Math.cos(t * 3 + x) * 5, "#ff9d32");
  cel(c, "#2c2630", "M-13 0V-15H-6V-88H6V-15H13V0ZM-20 -88H20L11 -99H-11ZM-20 -133L0 -153L20 -133Z", 3);
  cel(c, "#ffa13a", "M-16 -132H16L11 -94H-11Z", 3);
  cel(c, "#ffeb9a", "M-12 -129H12L7 -99H-7Z", 0);
  cel(c, paper, "M-6 -126H4L0 -105H-3Z", 0);
  cel(c, "", "M-17 -128H17M-15 -99H15M-9 -137H9M-3 -75V-41", 2, brass);
  if (dir) {
    c.scale(dir, 1);
    cel(c, "#221c28", "M-35 -76H23L40 -60L23 -44H-35Z", 2);
    cel(c, "", "M-31 -72H21L34 -60L21 -48H-31Z", 1, "#af743e");
    cel(c, "#ffdb7c", "M-22 -63H5L2 -70L23 -60L2 -50L5 -57H-22Z", 0);
  }
  c.restore();
}

function wheel(c: Pen, x: number, y: number, r: number, t: number) {
  joint(c, x, y, t * 0.065);
  c.scale(r / 110, r / 110);
  for (let i = 0; i < 18; i++) {
    c.rotate(Math.PI / 9);
    cel(c, "#322b30", "M-10 -99L-7 -122H7L10 -99Z", 3);
    if (i % 3 === 0) cel(c, "#312f39", "M-6 -11L-12 -98H12L6 -11Z", 4);
  }
  c.beginPath();
  c.arc(0, 0, 96, 0, Math.PI * 2);
  c.lineWidth = 21;
  c.strokeStyle = ink;
  c.stroke();
  c.lineWidth = 13;
  c.strokeStyle = "#795438";
  c.stroke();
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6);
    dot(c, 0, -96, 3, "#c49452");
  }
  dot(c, 0, 0, 31, ink);
  dot(c, 0, 0, 24, "#886342");
  dot(c, 0, 0, 13, ink);
  c.restore();
}

// Borough motifs are fixed in space so the next landmark is visible
// through the mouth of a tunnel before its colour or music changes.
function landmark(c: Pen, id: number, t: number) {
  switch (id) {
    case 0:
      wheel(c, 0, -14, 152, t);
      wheel(c, 198, 56, 74, -t * 2);
      cel(c, "#161725", "M-210 -300H210V-287H-210ZM-154 -280H-144V176H-154ZM143 -280H153V176H143Z");
      break;
    case 1:
      for (let i = -5; i <= 5; i++) {
        joint(c, i * 59, 270, Math.sin(i * 5) * 0.18);
        const h = 1.28 + Math.cos(i * 3) * 0.36;
        c.scale(1, h);
        cel(c, "#1c5370", "M-32 54L-23 -138L9 -209L31 -149L16 54Z", 3, "#143654");
        cel(c, "#56a6b8", "M-23 -138L9 -209L0 -139L-19 -13Z", 0);
        cel(c, "#bcf7ff", "M9 -209L1 -176L-22 -137Z", 0);
        c.restore();
      }
      break;
    case 2:
      glow(c, 0, 12, 320, "#ff4d16");
      cel(c, "#241424", "M-152 214V-20Q-152 -205 0 -205Q152 -205 152 -20V214Z", 12);
      cel(c, "#cc461a", "M-117 210V-20Q-117 -165 0 -165Q117 -165 117 -20V210Z", 9, "#763724");
      for (let i = -3; i <= 3; i++) {
        const h = 72 + Math.sin(t * 3 + i * 5) * 27;
        joint(c, i * 31, -h);
        cel(c, "#ffb331", "M-19 280V75Q3 12 -11 -32Q29 13 19 70V280Z", 0);
        c.restore();
        c.fillStyle = "#241322";
        c.fillRect(i * 32 - 7, -166, 14, 395);
      }
      cel(c, "#37222a", "M-129 -21H129V-2H-129ZM-126 70H126V85H-126Z", 4);
      break;
    case 3:
      for (const side of [-1, 1]) {
        joint(c, side * 210, 0);
        cel(c, "#301e1a", "M-48 221V-65H48V221ZM-21 -65V-124H21V-65Z", 3);
        for (let i = 0; i < 4; i++) {
          c.fillStyle = "#9c6842";
          c.fillRect(-46, i * 54 - 45, 92, 6);
        }
        c.restore();
      }
      cel(c, "#342733", "M-110 -80L-61 -336M110 -80L61 -336", 6);
      cel(c, "#4a3934", "M-142 -94H142Q120 92 0 92Q-120 92 -142 -94Z", 8);
      cel(c, "#ae7043", "M-150 -100H150V-77H-150ZM-96 -53H94L81 -45H-79Z", 2);
      glow(c, 0, 115, 145, "#ff8737");
      break;
    case 4:
      for (let i = -4; i <= 4; i++) {
        joint(c, i * 91, 0, i * 0.09);
        c.scale(i < 0 ? -1 : 1, 1 - Math.abs(i) * 0.09);
        cel(c, "#64745e", "M-72 -210Q82 -59 20 168Q155 -90 -34 -231Z", 5, "#15282a");
        cel(c, "#babe86", "M-58 -211Q58 -92 39 87Q76 -96 -58 -211Z", 0);
        c.restore();
      }
      break;
    case 5:
      glow(c, 0, -55, 304, "#ce3741");
      for (const i of [-1, 0, 1]) {
        joint(c, 148 * i, -240 + 48 * Math.abs(i));
        cel(c, "#731b34", "M-52 -205H52V116L23 95L0 153L-29 90L-52 126Z", 4);
        cel(
          c,
          "",
          "M-43 -166V86L-28 77L0 132L30 75L44 90V-166M0 -73V68M-33 -16H33M-31 -56L0 -83L31 -56",
          4,
          "#cb8b54",
        );
        c.restore();
      }
      break;
  }
}

const vaults: [number, number, number, number, number, string][] = [
  [1510, 3890, 480, 423, 3, "#76b4bb"],
  [2820, 3960, 380, 525, 3, "#b9d4cb"],
  [4010, 3980, 360, 560, 3, "#fc8c4e"],
  [1510, 2910, 404, 632, 5, "#7de4ff"],
  [3740, 3020, 375, 596, 4, "#ffc368"],
  [1510, 2060, 480, 740, 4, "#94bf70"],
  [3740, 1870, 451, 720, 3, "#ee7a5e"],
];
const landmarks = [
  [2170, 3620],
  [2140, 2630],
  [4630, 3750],
  [4410, 2660],
  [2110, 1730],
  [4460, 1610],
];
const lamps = [
  [3030, 3960],
  [2700, 3860],
  [2120, 3860],
  [1550, 3670],
  [1660, 2740],
  [2650, 2780],
  [3940, 3480],
  [4260, 3820],
  [5030, 3770],
  [4050, 2830],
  [4900, 2800],
  [1690, 1810],
  [2280, 1880],
  [3020, 1950],
  [3810, 1880],
  [4830, 1670],
];

export function drawGalleries(c: Pen, g: Escape, t: number, x: number, y: number, w: number, h: number) {
  const near = (a: number, b: number, pad: number) =>
    a > x - pad && a < x + w + pad && b > y - pad && b < y + h + pad;
  c.save();
  c.globalAlpha = 0.8 * (1 - g.shutterProgress);
  for (const [start, base, span, rise, n, tint] of vaults) {
    for (let i = 0; i < n; i++) {
      const center = start + (i + 0.5) * span;
      if (near(center, base, rise + 100)) arch(c, center, base, span, rise, tint);
    }
  }
  for (const [i, [cx, cy]] of landmarks.entries()) {
    if (!near(cx, cy, 530)) continue;
    joint(c, cx, cy);
    landmark(c, i, t);
    c.restore();
  }
  // The high walkways have visible piers behind the lower passage.
  for (const [cx, cy, height] of [
    [1910, 2620, 280],
    [2420, 2620, 280],
    [4550, 2680, 370],
    [4810, 2680, 270],
    [1560, 1580, 230],
    [1820, 1580, 370],
    [2190, 1660, 410],
    [2390, 1660, 220],
    [4160, 1510, 220],
    [4380, 1510, 220],
  ]) {
    if (!near(cx, cy, 420)) continue;
    joint(c, cx + 16, cy);
    c.scale(1, height / 300);
    cel(c, "#131c2d", "M-37 0H37V27L15 47V273H27V300H-27V273H-15V47L-37 27Z", 3);
    cel(c, "", "M-29 22H29M-9 50V262M-20 278H20", 3, "#405068");
    c.restore();
  }
  c.restore();
}

export function drawLamps(c: Pen, g: Escape, t: number, x: number, y: number, w: number, h: number) {
  if (g.arenaState === "locked") return;
  const quest = guide(g);
  for (const [lx, ly] of lamps) {
    if (lx < x - 120 || lx > x + w + 120 || ly < y - 40 || ly > y + h + 240) continue;
    lamp(
      c,
      lx,
      ly,
      t,
      Math.abs(ly - g.player.y) < 450 &&
        Math.abs(lx - g.player.x) < 760 &&
        (quest.arrow === "←" || quest.arrow === "→")
        ? Math.sign(quest.path[0].x - lx)
        : 0,
    );
  }
}

// Floodwater catches the light below the quay. The top of the masonry
// remains visible above the waterline at every playable elevation.
export function drawBilge(c: Pen, x: number, w: number, t: number) {
  const line = 4040;
  const g = c.createLinearGradient(0, line, 0, line + 165);
  g.addColorStop(0, "#123c51f5");
  g.addColorStop(0.42, "#071b30");
  g.addColorStop(1, "#030a18");
  c.fillStyle = g;
  c.fillRect(x, line, w, 1800);
  for (let i = Math.floor(x / 36) - 1; i < (x + w) / 36 + 2; i++) {
    for (let r = 0; r < 10; r++) {
      const sx = 36 * i + 9 * Math.sin(i * 7 + r + t * 1.8);
      const sy = line + Math.sin(i * 0.68 + t * 1.8) * 2 + r * r * 1.35;
      c.fillStyle = r === 0 ? "#79cadb94" : r % 3 === 1 ? "#72bac032" : "#0e263f";
      c.fillRect(sx, sy, r === 0 ? 45 : 10 + 8 * Math.sin(i * 13 + r), r === 0 ? 3 : 1.8);
    }
  }
}

// A tide gauge and two rails tie the three mouths of a shaft together.
// Oxidised brass marks a drain. Pale steam marks an operating pump.
function shaft(c: Pen, x: number, top: number, bottom: number, on: boolean) {
  joint(c, x, top);
  const h = bottom - top;
  const g = c.createLinearGradient(-106, 0, 106, 0);
  g.addColorStop(0, "#040919cc");
  g.addColorStop(0.55, on ? "#204a5f88" : "#0d1b3088");
  g.addColorStop(1, "#030717cc");
  c.fillStyle = g;
  c.fillRect(-106, 0, 212, h);
  for (const side of [-94, 94]) {
    c.fillStyle = ink;
    c.fillRect(side - 10, 0, 20, h);
    c.fillStyle = "#574040";
    c.fillRect(side - 6, 0, 12, h);
    c.fillStyle = "#b18654";
    c.fillRect(side - 5, 0, 2, h);
    for (let k = 12; k < h; k += 100) {
      c.fillStyle = "#1b1b2c";
      c.fillRect(side - 12, k, 24, 14);
      c.fillStyle = "#745542";
      c.fillRect(side - 12, k + 2, 24, 4);
      dot(c, side, k + 7, 3, on ? "#83d4cb" : "#be914f");
    }
  }
  c.restore();
}

function cargo(c: Pen, x: number, y: number) {
  joint(c, x, y);
  for (const x of [-45, 12]) {
    joint(c, x, 0);
    cel(c, "#56372f", "M-24 0V-53H29V0Z", 3);
    cel(c, "", "M-22 -47H25M-23 -5H26M-18 -41L21 -11M-18 -11L21 -41", 6, "#946140");
    cel(c, "", "M-23 -51H27M-16 -42L21 -14", 2, "#d7a467");
    c.restore();
  }
  cel(c, "#6f4935", "M25 0Q14 -40 25 -69H66Q74 -36 66 0Z", 3);
  cel(c, "", "M36 -69Q28 -32 37 0M48 -69V0M58 -69Q64 -37 58 0", 2, "#352131");
  cel(c, "", "M21 -58H68M21 -12H68", 9, ink);
  cel(c, "", "M21 -59H68M21 -13H68", 3, "#596376");
  c.restore();
}

function weeds(c: Pen, x: number, y: number, t: number) {
  joint(c, x, y);
  for (let i = -6; i <= 6; i++) {
    joint(c, i * 8, 0, 0.17 * i + Math.sin(i * 8 + t * 1.5) * 0.18);
    c.scale(1, 0.6 + Math.sin(i * 31 + 3) * 0.45);
    cel(c, i % 2 ? "#47684e" : "#273f3a", "M-2 0Q-14 -31 7 -56Q3 -42 3 0Z", 1);
    cel(c, "", "M0 -12L3 -45", 1, "#a1ad60");
    c.restore();
  }
  c.restore();
}

export function drawDetails(c: Pen, g: Escape, t: number, x: number, y: number, w: number, h: number) {
  const near = (cx: number, cy: number) => cx > x - 140 && cx < x + w + 140 && cy > y - 20 && cy < y + h + 200;
  for (const [cx, top, bottom] of [
    [1400, 1810, 2740],
    [1400, 2740, 3800],
    [3570, 1950, 2940],
    [3570, 2940, 3960],
    [5195, 1560, 2930],
    [5195, 2930, 3630],
    [2800, 460, 1950],
  ]) {
    if (cx < x - 132 || cx > x + w + 132 || top > y + h || bottom < y) continue;
    const powered = g.updrafts.some((u) => cx > u.x && cx < u.x + u.w && u.y < bottom && u.y + u.h >= bottom);
    shaft(c, cx, top, bottom, powered);
  }
  for (const [cx, cy] of [
    [3135, 3960],
    [2340, 3860],
    [3900, 2940],
    [4620, 2580],
    [3900, 1880],
    [3140, 1950],
  ]) {
    if (near(cx, cy)) cargo(c, cx, cy);
  }
  for (const [cx, cy] of [
    [1590, 1810],
    [1750, 1810],
    [1910, 1950],
    [2140, 2070],
    [2170, 2070],
    [2360, 1880],
    [2590, 1950],
    [2730, 1950],
    [3440, 1950],
  ]) {
    if (near(cx, cy)) weeds(c, cx, cy, t);
  }
  // The pump's needle moves up one notch at each new waterline.
  if (near(3030, 2940)) {
    joint(c, 3030, 2940);
    cel(c, "#37292e", "M-51 0V-92H51V0ZM-78 -38V-140H-63V-38ZM64 -17V-165H79V-17Z", 4);
    cel(c, "", "M-87 -97H-55M52 -121H90M-86 -61H-56M52 -38H91", 10, "#99744d");
    dot(c, 0, -94, 64, ink);
    dot(c, 0, -94, 59, "#ae7852");
    dot(c, 0, -94, 52, ink);
    dot(c, 0, -94, 45, "#ded1a4");
    joint(
      c,
      0,
      -94,
      -1.35 + Math.min(3, Math.floor(g.campaign!.cleared.size / 2)) * 0.9 + 0.035 * Math.sin(t * 6),
    );
    cel(c, "#cf3b30", "M-5 9L0 -40L5 9Z", 2);
    dot(c, 0, 0, 7, ink);
    c.restore();
    c.restore();
  }
}

// A strip of daylight through the sea wall is visible from the top of
// the chimney. The silhouettes recede behind the final arena on entry.
export function drawHorizon(c: Pen, t: number, blend: number) {
  joint(c, 2190, 0);
  c.globalAlpha = 1 - blend;
  const sky = c.createLinearGradient(0, -70, 0, 460);
  sky.addColorStop(0, "#273459");
  sky.addColorStop(0.4, "#7579a1");
  sky.addColorStop(0.73, "#efaf82");
  sky.addColorStop(0.74, "#3c6882");
  sky.addColorStop(1, "#102d4c");
  c.fillStyle = sky;
  c.fillRect(-500, -1400, 2550, 1870);
  glow(c, 745, 212, 155, "#ffcd84");
  dot(c, 745, 212, 43, "#fff0b6");
  cel(
    c,
    "#564d69",
    "M-500 322V221L202 146L264 203L345 178L398 230L510 220L613 269L778 289L913 240L953 259L1105 171L1300 187L2050 42V322Z",
    0,
  );
  cel(c, "#203450", "M-500 338V214L331 249L470 311H589L639 334H781L922 293L966 198L2050 228V338Z", 0);
  for (let i = 0; i < 65; i++) {
    const x = (i * 373 + t * 7 * (1 + (i % 4))) % 1800;
    c.fillStyle = Math.abs(x - 745) < 68 ? "#ffcd88" : "#c6e0de64";
    c.fillRect(x, 340 + ((i * 71) % 120), 14 + (i % 47), 1.8);
  }
  for (let i = 0; i < 6; i++) {
    joint(c, 610 + i * 35, 120 + Math.sin(i * 3.6) * 32);
    c.scale(0.65 + i * 0.08, 0.8 + Math.sin(i + t * 3) * 0.24);
    cel(c, "#1a233a", "M-13 -5Q-5 -7 0 0Q4 -7 16 -4Q3 -3 0 6Q-6 -4 -13 -5Z", 0);
    c.restore();
  }
  c.restore();
}
