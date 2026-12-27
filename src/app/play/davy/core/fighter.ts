import { castNames, oval, paint, sash, train, type Pirate } from "./costumes";
import { gold, ink, paper, type Pen } from "./stage";
import type { Action, Joints } from "./motion";

import { builds, leg, shoulder, type Point } from "./anatomy";

import { drawArm } from "./limbArt";
import { wardrobe, hem } from "./wardrobe";
export type Arms = "both" | "far" | "none";

function sword(c: Pen, angle: number, color: string) {
  c.save();
  c.rotate(angle);
  paint(c, "M-15 -3 H14 V3 H-15Z", color, 1.35);
  paint(c, "M10 -4 Q60 -3 91 -14 Q77 2 10 4Z", "#eafaff", 1.55);
  paint(c, "M11 -2 L57 -4 L36 0 L12 2Z", "#7993bc");
  oval(c, 11, 0, 3.2, 11, gold, 1.35);
  c.restore();
}
function arm(c: Pen, id: Pirate, near: boolean, act: Action, j: Joints, armed: boolean) {
  const [, , , , size] = builds[id];
  const a = shoulder(id, near, j.twist),
    d: Point = near ? [j.nearX, j.nearY + a[1]] : [j.farX, j.farY + a[1]];
  const dx = d[0] - a[0],
    dy = d[1] - a[1],
    dist = Math.hypot(dx, dy);
  // Foreshortening at the shoulder, with the elbow behind a raised fist.
  // The bend is continuous even when a wrist crosses the shoulder line.
  const radius = id === "chopper" ? 18 : id === "franky" || id === "jinbe" ? 31 : 27;
  // Soften the extension limit: a hard sqrt cusp makes the elbow pop
  // several pixels as the hand passes through full reach.
  const slack = radius * radius - dist * dist * 0.25;
  const bend = Math.sqrt(0.5 * (slack + Math.hypot(slack, 132)) + 3);
  const sweep = Math.atan2(dy, Math.hypot(dx, 11)) * 0.94;
  const behind = Math.max(0, Math.min(1, -dx / 26));
  const angle = Math.PI * 0.5 + sweep * (1 - behind) + behind * (0.44 + 0.72 * Math.tanh(Math.max(0, dy) / 18));
  const b: Point = [a[0] + dx * 0.5 + Math.cos(angle) * bend, a[1] + dy * 0.5 + Math.sin(angle) * bend];
  const axe = id === "morgan" && near;
  const drawWeapon =
    near && armed && !axe && act !== "down"
      ? () => {
          c.save();
          c.translate(...d);
          sword(c, j.blade - j.pitch, id === "zoro" ? paper : "#73343d");
          c.restore();
        }
      : undefined;
  drawArm(c, id, near, a, b, d, size, near ? j.fist : 1, false, drawWeapon);
}
export function fighter(
  c: Pen,
  sheet: HTMLImageElement | ImageBitmap,
  index: number,
  j: Joints,
  act: Action,
  time: number,
  arms: Arms,
  armed: boolean,
  flutter: number,
) {
  const id = castNames[index];
  const [hip, length, breadth, , , w] = builds[id];
  const phase = time * 5.4 + index;
  const wave = Math.sin(phase) * 0.7 + flutter * 1.35;
  const tip = Math.sin(phase - 1.18) * 0.85 + Math.sin(phase * 1.84) * 0.18 + flutter * 1.72;
  c.save();
  c.lineCap = c.lineJoin = "round";
  if (j.fall) {
    c.translate(87 * j.fall * j.fall, -32 * j.fall);
    c.rotate((-Math.PI / 2) * j.fall);
  }
  if (id === "chopper") c.scale(0.84, 0.82);
  const torso = () => {
    c.translate(j.shift, -hip + j.drop);
    c.rotate(j.pitch);
  };
  c.save();
  torso();
  c.save();
  c.scale(1, length);
  train(c, id, wave, tip);
  c.restore();
  if (arms !== "none") arm(c, id, false, act, j, false);
  c.restore();
  leg(c, id, false, j);
  leg(c, id, true, j);
  c.save();
  torso();
  if (id === "luffy" || id === "reynard") sash(c, wave, tip);
  hem(c, id, Math.abs(j.front - j.back) * 0.5, wave);
  c.save();
  c.scale(breadth, length);
  wardrobe(c, id);
  c.restore();
  if (id === "zoro") {
    for (let k = 0; k < 2; k++) {
      c.save();
      c.translate(-10, 2);
      c.rotate(-0.25 - k * 0.16 + wave * 0.042);
      paint(c, "M-66 -3 H18 V3 H-66Z", k ? ink : "#87384c", 1);
      oval(c, -7, 0, 3, 8, gold, 1.4);
      c.restore();
    }
  }
  if (arms === "both") arm(c, id, true, act, j, armed);
  const face = act === "win" ? 3 : act === "hurt" || act === "down" ? 2 : ["strike", "ram", "reach"].includes(act) ? 1 : 0;
  c.translate(0, -45 * length);
  c.rotate(j.tilt);
  // All four expressions share a chin baseline. Tall hats use extra rows above it.
  const cell = sheet.width / 4;
  const height = w * sheet.height / cell;
  c.drawImage(sheet, cell * face, 0, cell, sheet.height, -w * 0.5, -height + 1, w, height);
  c.restore();
  c.restore();
}
