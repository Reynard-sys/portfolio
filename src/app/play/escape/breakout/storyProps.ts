import { loaded, type Pen } from "../cel";
import { drawGlint } from "./atmosphere";
import { asOne } from "./ink";
import { liquidArt } from "./liquid";
import { fruitFrames } from "./world";
import { pool } from "../prisonArt";
import { disc, fill, seg, S, TAU } from "./taleArt";

export function loadStoryProps() {
  const sheet = (name: string) => {
    const image = new Image();
    image.decoding = "async";
    image.src = "/arcade/escape/story/" + name + ".webp";
    return image;
  };
  Object.assign(liquidArt, { sea: sheet("flow-sea"), venom: sheet("flow-venom"), lava: sheet("flow-lava") });
  return {
    restSnail: sheet("den-den-rest"), phone: sheet("den-den-call"), vivre: sheet("vivre"), treasure: sheet("treasure"), fruits: sheet("fruits"),
    ...liquidArt, lever: sheet("gate-lever"), iron: sheet("../hardware"),
  };
}
export type StoryProps = ReturnType<typeof loadStoryProps>;

// Both snail sheets have three columns, the paper has four. Keep the same
// origin across both rows so lids, lips and flames move without shifting the base.
function frame(c: Pen, image: HTMLImageElement, cols: number, i: number, width: number, bottom: number) {
  if (!image.naturalWidth) return;
  const sw = image.naturalWidth / cols,
    sh = image.naturalHeight / 2;
  const height = (width * sh) / sw;
  c.drawImage(image, (i % cols) * sw, Math.floor(i / cols) * sh, sw, sh, -width / 2, bottom - height, width, height);
}

// The boards and bottom edge stay planted as the curved lid swings back.
export function drawTreasure(c: Pen, image: HTMLImageElement, x: number, y: number, u = 0, time = 0) {
  if (!loaded(image)) return;
  const pose = Math.min(5, Math.floor(u * 20));
  c.save();
  c.translate(x, y);
  c.globalAlpha *= Math.max(0, Math.min(1, (1 - u) * 4));
  // Match the flat walkable edge and take the room's ink and ambient colour.
  c.fillStyle = "#080613a8";
  c.fillRect(-32, -1.5, 64, 2.5);
  asOne(c, [-34, -62, 34, 4], 1, (p) => {
    frame(p, image, 3, pose, 62, 0);
  }, 1.25, `treasure-${pose}`);
  if (pose >= 2) {
    pool(c, 0, -29, 38, 18, "#ffd37b70");
  } else {
    const glint = Math.max(0, Math.sin(time * 2.8)) ** 12;
    if (glint > 0.01) drawGlint(c, -4, -21, 6 * glint, "#ffcd68");
  }
  c.restore();
}

export function drawFruit(c: Pen, image: HTMLImageElement, id: string, size: number) {
  const i = fruitFrames.indexOf(id);
  if (i < 0 || !image.naturalWidth) return false;
  frame(c, image, 2, i, size, size / 2);
  return true;
}

/** Approach wakes the snail before the player crosses the save radius. */
export function restPose(time: number, distance: number, saved: boolean, calm: boolean) {
  if (calm) return saved || distance < 100 ? 5 : 0;
  if (distance > 148 && !saved) return time % 3.2 < 1.6 ? 0 : 1;
  if (distance > 126 && !saved) return 2;
  if (distance > 104 && !saved) return 3;
  const blink = time % 3.7;
  if (blink > 3.54) return blink > 3.59 && blink < 3.68 ? 2 : 3;
  return saved && distance < 104 ? 5 : 4;
}

/** The lamp in the telephone stand follows the actual return point. */
export function drawRestSnail(
  c: Pen,
  image: HTMLImageElement,
  x: number,
  y: number,
  t: number,
  distance: number,
  saved: boolean,
  calm: boolean,
) {
  const lit = saved ? "#74ffda" : "#ffce69";
  const pose = restPose(t, distance, saved, calm);
  c.save();
  c.translate(x, y);
  pool(c, 0, -55, 117, 109, saved ? "#67ffd44d" : "#ffb34752");
  disc(c, 0, -2, 66, 6, "#080615a6");
  // Bevelled iron, copper shoulders and a recessed pilot light.
  fill(c, "M-58,0 V-9 L-50,-14 V-30 L-56,-33 V-41 H56 V-33 L50,-30 V-14 L58,-9 V0Z", "#0b0a18");
  fill(c, "M-53,-39 H53 V-35 H-53Z M-47,-30 H47 V-13 H-47Z M-55,-8 H55 V-4 H-55Z", "#39344b");
  fill(c, "M-42,-26 H42 V-15 H-42Z", "#151224");
  seg(c, -52, -39, 52, -39, "#cd8e5d", 2);
  seg(c, -47, -11, 47, -11, "#785042", 2);
  for (const d of [-1, 1]) {
    c.save();
    c.scale(d, 1);
    fill(c, "M34,-31 H48 V-12 H39Z", "#774330");
    fill(c, "M34,-31 H48 L43,-28 H38 L41,-12 H39Z", "#d2985e");
    disc(c, 43, -22, 2, 2, "#e8af72");
    seg(c, 11, -21, 29, -21, lit, 1.6);
    c.restore();
  }
  disc(c, 0, -21, 10, 10, "#a56842");
  disc(c, 0, -21, 8, 8, "#170f20");
  disc(c, 0, -21, 5, 5, lit);
  disc(c, -1, -23, 2, 1.5, "#fff8db");
  pool(c, 0, -21, 46, 22, saved ? "#49ffcd98" : "#ffb12b73");
  disc(c, 0, -40, 45, 4, "#100818be");
  frame(c, image, 3, pose, 104, -33);
  c.restore();
}

const syllables = [0, 1, 2, 3, 2, 0, 1, 3, 4, 3, 2, 1, 0, 0, 2, 3, 2, 0];

/** A separate close-up drawing for the other end of Bon Clay's line. */
export function drawCall(c: Pen, image: HTMLImageElement, t: number, answering: boolean, calm: boolean) {
  const i = calm ? 0 : answering ? 5 : syllables[Math.floor(t * 10) % syllables.length];
  pool(c, 0, -43, 122, 105, "#ffc5687a");
  disc(c, 0, 0, 75, 10, "#070817bd");
  frame(c, image, 3, i, 154, 9);
  if (calm || answering) return;
  for (const d of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const u = (t * 1.45 + j / 3) % 1;
      const center = d === 1 ? 0 : Math.PI;
      c.beginPath();
      c.arc(0, -57, 81 + u * 36, center - 0.27, center + 0.27);
      c.lineWidth = 3 * (1 - u);
      c.strokeStyle = "rgba(255,226,151," + (1 - u) + ")";
      c.stroke();
    }
  }
}

/** Width refers to the torn paper. Leave space above it for the flame. */
export function drawVivre(
  c: Pen,
  image: HTMLImageElement,
  t: number,
  x: number,
  y: number,
  width: number,
  angle: number,
) {
  const side = width * 1.48;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  pool(c, width * 0.3, -width * 0.41, width * 0.78, width * 0.8, "#ff80298a");
  frame(c, image, 4, Math.floor(t * 12) % 8, side, side * 0.4);
  c.restore();
}

export function drawCardPickup(c: Pen, image: HTMLImageElement, t: number, x: number, y: number) {
  const lift = S(t * 2.4);
  c.save();
  c.translate(x, y);
  disc(c, 0, -2, 18 + lift * 3, 3, "#100d1fac");
  pool(c, 0, -40, 72, 79, "#ff773360");
  drawVivre(c, image, t, 0, -41 + lift * 4, 40, -0.28 + S(t * 2.2) * 0.1);
  for (let i = 0; i < 5; i++) {
    const u = (t * 0.72 + i / 5) % 1;
    c.globalAlpha = S(Math.PI * u);
    const dx = 12 + u * 19 + S(i * 3 + u * TAU) * 6;
    seg(c, dx, -62 - u * 31, dx + 1.5, -65 - u * 31, "#ffd773", 1.7);
  }
  c.restore();
}
