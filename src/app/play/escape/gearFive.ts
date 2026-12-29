import { loaded, type Pen } from "./cel";
import type { Escape } from "./engine";
import { heroCels } from "./heroCels";
import { sharpest } from "./breakout/sheets";

type Sheet = keyof typeof heroCels;
const sheets = Object.keys(heroCels) as Sheet[];

const halfable = new WeakSet<HTMLImageElement>();
const formOf = new WeakMap<HTMLImageElement, Form>();
const heroSets: Partial<Record<Form, HTMLImageElement[]>> = {};

export function loadHero(f: "straw-hat" | "gear-five") {
  // Coming back to the page wears the same drawings again
  const had = heroSets[f];
  if (had) return had;
  const imgs = sheets.map((name, i) => {
    const image = new Image();
    image.decoding = "async";
    image.src = `/arcade/escape/${f}/${name}.webp`;
    formOf.set(image, f);
    // kick and vertical are sampled directly at 1x by limbs.ts; all other sheets go through paintCel/paintTorso.
    if (name !== "kick" && name !== "vertical") halfable.add(image);
    if (typeof image.decode === "function") {
      // One sheet at a time, behind the title, so no pose costs a frame the first time it is struck
      image.decode().then(() => setTimeout(() => { if (!formChosen || form === f) steady(image); }, 60 * i)).catch(() => {});
    }
    return image;
  });
  heroSets[f] = imgs;
  return imgs;
}

const plates = new Map<HTMLImageElement, HTMLCanvasElement>();
const plateScale = new WeakMap<HTMLCanvasElement, number>();
let warmScratch: HTMLCanvasElement | null = null;
/**
 * A decoded copy of a sheet that the browser will not throw away. A compressed picture can be
 * decoded again on first use, which showed up as a 30 to 60 ms frame for every new move.
 */
export function steady(image: HTMLImageElement): HTMLImageElement | HTMLCanvasElement {
  let plate = plates.get(image);
  if (plate || !loaded(image) || typeof document === "undefined") return plate ?? image;
  // Half size holds two pixels to the unit. A sharper display gets the whole drawing
  const scale = halfable.has(image) && ((typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches) || sharpest() <= 2.1) ? 0.5 : 1;
  plate = document.createElement("canvas");
  plate.width = Math.max(1, Math.round(image.naturalWidth * scale));
  plate.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const g = plate.getContext("2d");
  if (!g) return image;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(image, 0, 0, plate.width, plate.height);
  // One draw at playing size settles the smaller copies the graphics card keeps
  if (!warmScratch) {
    warmScratch = document.createElement("canvas");
    warmScratch.width = warmScratch.height = 160;
  }
  warmScratch.getContext("2d")?.drawImage(plate, 0, 0, Math.min(380 * scale, plate.width), Math.min(340 * scale, plate.height), 0, 0, 90, 80);
  plates.set(image, plate);
  if (scale < 1) plateScale.set(plate, scale);
  return plate;
}

// On low-power / mobile / DRS-reduced devices, pre-downscale each 1536x1024
// hero sheet ONCE to 0.5x (768x512). Since Luffy draws at 58-84px tall,
// 0.5x still provides ~160px source cels (2x Retina crisp!) while slashing
// GPU texture sampling bandwidth by 75% and eliminating bicubic stalls.
const halfMipCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function getHeroSource(image: HTMLImageElement, lowPower: boolean): { src: HTMLImageElement | HTMLCanvasElement; scale: number } {
  if (!lowPower || !loaded(image) || typeof document === "undefined") return { src: image, scale: 1 };
  if (halfable.has(image)) {
    const p = steady(image);
    return { src: p, scale: plateScale.get(p as HTMLCanvasElement) ?? 1 };
  }
  let mip = halfMipCache.get(image);
  if (!mip) {
    mip = document.createElement("canvas");
    mip.width = Math.max(1, Math.round(image.naturalWidth * 0.5));
    mip.height = Math.max(1, Math.round(image.naturalHeight * 0.5));
    const g = mip.getContext("2d");
    if (!g) return { src: image, scale: 1 };
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(image, 0, 0, mip.width, mip.height);
    halfMipCache.set(image, mip);
  }
  return { src: mip, scale: 0.5 };
}

type Drawing = {
  sheet: Sheet;
  index: number;
  height: number;
  lift: number;
  shift: number;
  angle: number;
  dir: number;
};

const strideHeights = [58, 68, 62, 63, 66, 68, 58, 68, 62, 63, 66, 68];
const strideLifts = [12, 0, 0, 0, 0, 2, 12, 0, 0, 0, 0, 2];
const idleHeights = [76, 75, 73, 72, 71, 69, 67, 66, 67, 70, 73, 75];
const jumpHeights = [51, 69, 84, 72, 64, 55, 72, 69, 74, 66, 52, 65];
const clip = (n: number) => Math.max(0, Math.min(1, n));

// Ranges are simulation seconds. Do not age poses from requestAnimationFrame:
// impact holds, slow frames and skipped redraws must agree with the hitbox.
export function heroDrawing(g: Escape, reduce = false): Drawing {
  const m = g.motion;
  const t = g.local;
  const stride = (m.distance / 132) % 1;
  const moving = m.distance > 0 && (!!g.ground || (g.grace > 0 && g.vy >= 0));
  const cel = (sheet: Sheet, index: number, height: number, lift = 0, shift = 0, angle = 0, dir = g.face) =>
    ({ sheet, index, height, lift, shift, angle: reduce ? 0 : angle, dir });
  const jump = (i: number, lift = 0) => cel("jump", i, jumpHeights[i], lift);
  const run = () => {
    const i = Math.floor(stride * 12);
    return cel("run", i, strideHeights[i], strideLifts[i]);
  };

  if (g.hurtLock > 0) {
    const age = t - m.hurt;
    const i = reduce ? 2 : age < .033 ? 0 : age < .085 ? 1 : g.hurtLock > .04 ? 2 : 3;
    return cel("guard", 4 + i, [73, 69, 62, 65][i], 0, 0, 0, -g.knockbackDir || g.face);
  }
  if (g.parryTimer > 0) {
    const u = 1 - g.parryTimer / g.parryDuration;
    return cel("guard", !reduce && u < .2 ? 0 : 1, 70);
  }
  if (g.dash > 0) {
    const age = t - m.dash;
    const u = clip(age / (age + g.dash));
    const i = reduce ? 2 : u < .1 ? 0 : u < .29 ? 1 : u < .87 || g.vy < 0 ? 2 : 3;
    return cel("dash", i, [56, 65, 43, 52][i], [0, 2, 8, 0][i], 0, g.vy < 0 ? -Math.PI / 4 : 0, g.dashDir);
  }
  if (g.diveActive) {
    const age = t - m.cast;
    const i = reduce ? 2 : age < .04 ? 0 : age < .085 ? 1 : 2;
    return cel("dash", 8 + i, [80, 60, 72][i]);
  }
  // Rubber rebounds on the impact tick. Keep the ground contact cel
  // through hitstop even when the simulation has already cleared ground.
  if (m.slam === t || (g.ground && t - m.slam < .105 && !moving && !g.showingStrike)) {
    return cel("dash", 11, 49);
  }
  if (g.showingStrike && m.strike >= m.cast && m.strike >= m.hurt) {
    const age = g.swingDuration - g.swing;
    const active = g.spec.contact;
    const strong = g.isChargedStrike || g.riposteTimer > 0;
    const air = !g.ground;
    if (g.aim > 0 && m.bounce >= m.strike && m.bounce >= 0 && t - m.bounce > .035) return jump(g.vy < -300 ? 3 : 4);
    // The hitbox is live on press. Reach it on that same tick, then drive
    // the shoulder through and recover only when contact actually ends.
    const retract = Math.min(.046, (g.swingDuration - active) * .45);
    if (g.cutting || age - active < retract) {
      const follow = !reduce && age > Math.min(.048, active * .35) && age < active * .88 ? 1 : 0;
      if (g.aim) return cel("vertical", (g.aim > 0 ? 4 : 0) + (strong ? 2 : 0) + follow, 0, 0, 0, 0, g.strike);
      if (moving && !strong) {
        const i = Math.floor(stride * 8);
        return cel("rush", i, [57, 67, 60, 64][i % 4], i % 4 === 0 ? 10 : 0, 0, 0, g.strike);
      }
      const frame = (strong ? 4 : 0) + (air ? 2 : 0) + follow;
      return cel("reach", frame, air ? 59 : follow ? 64 : 68, air ? 5 : 0, 0, 0, g.strike);
    }
    const recovery = clip((age - active - retract) / Math.max(.001, g.swingDuration - active - retract));
    if (g.aim) {
      const j = Math.min(3, Math.floor(recovery * 4));
      const i = g.aim === -1 ? 3 - j : [6, 5, 7, 4][j];
      return cel("return", i, [59, 65, 72, 85, 55, 59, 66, 56][i], 0, 0, 0, g.strike);
    }
    const i = Math.min(3, Math.floor(recovery * 4));
    if (moving) return run();
    return air ? cel("return", 11 - i, 60, 4, 0, 0, g.strike)
      : cel("punch", 8 + i, 65 + 2 * i, 0, 0, 0, g.strike);
  }
  if (g.focus > 0) {
    const u = g.focus / g.healDuration;
    const i = u < .1 ? 0 : u < .25 ? 1 : u < .9 ? 2 : 3;
    return cel("guard", 8 + i, [62, 55, 54, 66][i]);
  }
  if (g.glow > 0 && m.cast > Math.max(m.slam, m.dash, m.hurt, m.jump, m.strike)) {
    const age = t - m.cast;
    const i = age < .033 ? 0 : age < .067 ? 1 : age < .14 ? 2 : 3;
    if (m.castAim < 0) return cel("return", i, [62, 71, 78, 85][i], 0, 0, 0, m.castDir);
    return cel("power", 4 + i, 64 + i, 0, 0, 0, m.castDir);
  }
  if (g.chargeTime > .08) {
    if (g.chargeProgress < .5) return cel("punch", Math.min(3, Math.floor((g.chargeProgress - .19) * 12)), 69);
    const i = Math.min(3, Math.floor(g.chargeProgress * 4));
    return cel("power", i, [69, 68, 66, 63][i]);
  }
  if (g.parryFlashTimer > 0 || g.parryRecovery > .14) {
    return cel("guard", g.parryFlashTimer > 0 || g.parryRecovery > .2 ? 2 : 3, 70);
  }
  if (g.wallSlide) {
    const age = t - m.wall;
    const i = age < .045 ? 0 : reduce ? 1 : [1, 1, 2, 1][Math.floor(age * 8) % 4];
    return cel("dash", 4 + i, [64, 62, 55][i], 0, [-19, -15, -10][i], 0, g.wallSlide);
  }
  if (moving && !g.ground) return run();
  if (!g.ground) {
    const age = t - m.jump;
    if (g.wallLock > 0) return cel("dash", 7, 63, 2);
    if (!reduce && g.air > 0 && age < .255 && m.jump > m.dash && m.jump > m.hurt) {
      const turn = age / .255 * 4;
      const i = Math.round(turn) % 4;
      // Four hand-drawn quarters. Rotate only the interval between keys,
      // following the changing tuck rather than spinning an upright pose.
      return cel("power", 8 + i, [58, 44, 58, 43][i], [5, 12, 5, 12][i],
        0, (turn - Math.round(turn)) * Math.PI / 2);
    }
    if (g.updraftCrest > 0) return jump(6);
    if (g.vy < -120) {
      if (age < .034 && !reduce) return jump(0, 4);
      if (age < .09) return jump(1);
      return jump(g.vy < -420 ? 2 : g.vy < -285 ? 3 : 4);
    }
    if (g.vy < 35) return jump(5, 7);
    if (g.vy < 195) return jump(6);
    return jump(g.vy < 420 ? 7 : 8);
  }
  if (!reduce && t - m.land < (moving ? .055 : .147)) {
    const age = t - m.land;
    return jump(age < .025 ? 9 : age < .082 ? 10 : 11);
  }
  if (moving) return run();
  if (!reduce && ((m.stop > 0 && t - m.stop < .085) || t - m.dash < .24)) return jump(11);
  // Finish the return to guard even on short campaign recoveries.
  // A fresh input supersedes this immediately.
  const settle = t - m.strike - g.swingDuration;
  if (!reduce && settle >= 0 && settle < .075 && m.strike > Math.max(m.dash, m.hurt, m.cast, m.jump, m.land, m.stop)
    && g.face === g.strike && g.swingDuration - g.spec.contact < .1) {
    if (g.aim < 0) return cel("return", settle < .035 ? 1 : 0, 65);
    if (!g.aim) return cel("punch", settle < .035 ? 10 : 11, 71);
  }
  const beat = reduce ? 0 : ((t - m.stop) * 9) % 12;
  const i = Math.floor(beat);
  const height = idleHeights[i] + (idleHeights[(i + 1) % 12] - idleHeights[i]) * (beat - i);
  return cel("ready", i, height);
}

// Registration in source pixels. The first column sits on the hip, the
// second lies strictly past the leading foot, and the last protects the fist.
const armCuts = {
  reach: [[132, 307, 70], [153, 328, 77], [80, 214, 73], [99, 262, 77],
    [132, 303, 105], [153, 330, 111], [80, 214, 106], [99, 261, 112]],
  rush: [[154, 376, 61], [117, 305, 61], [95, 226, 61], [90, 220, 61],
    [157, 354, 61], [109, 271, 61], [94, 211, 61], [93, 241, 61]],
};

/** Where a thrown arm begins in each stretch drawing, with its upper and lower edge there: at the cuff of the coat, or at the shoulder of the vest. */
const sleeves = {
  "gear-five": {
    reach: [[204, 102, 119], [264, 102, 120], [181, 99, 116], [199, 82, 99], [183, 92, 110], [244, 94, 113], [175, 96, 115], [188, 85, 105]],
    rush: [[236, 101, 114], [225, 103, 117], [205, 103, 117], [202, 103, 118], [237, 100, 113], [197, 100, 114], [201, 99, 114], [217, 98, 112]],
  },
  "straw-hat": {
    reach: [[163, 98, 121], [221, 98, 117], [132, 94, 114], [142, 83, 102], [167, 95, 116], [227, 93, 111], [121, 93, 114], [130, 90, 108]],
    rush: [[189, 99, 117], [183, 99, 116], [144, 100, 119], [166, 100, 118], [180, 98, 117], [140, 96, 114], [130, 98, 117], [173, 97, 115]],
  },
} as const;
export type Form = keyof typeof sleeves;
let form: Form = "gear-five";
let formChosen = false;
/** Which of the two Luffys is on screen. Everything measured off a drawing asks this. */
export const wear = (f: Form) => {
  const switched = !formChosen || form !== f;
  formChosen = true;
  form = f;
  if (!switched) return;
  for (const [img, plate] of plates) {
    const owner = formOf.get(img) ?? (img.src.includes("/gear-five/") ? "gear-five" : "straw-hat");
    if (owner !== f) {
      plate.width = plate.height = 0;
      plates.delete(img);
    }
  }
  heroSets[f]?.forEach((img, i) => {
    if (loaded(img) && !plates.has(img)) setTimeout(() => { if (form === f) steady(img); }, 40 * i);
  });
};
export const worn = () => form;
export type Stretch = { sheet: "reach" | "rush"; index: number; height: number; lift: number };
/** Where his arm leaves the sleeve, in the pen of his own feet, and half as thick as it is there. */
export function cuffOf({ sheet, index, height, lift }: Stretch) {
  const k = height / heroCels[sheet][index][3], [hip] = armCuts[sheet][index], [cuff, a, b] = sleeves[form][sheet][index];
  return { x: (cuff - hip) * k, y: ((a + b) / 2) * k - height - lift, half: ((b - a) / 2) * k };
}
/** The open end of the Gear 5 sleeve, top to bottom, just outside its ink. It is slanted, and the arm comes out from under it. */
const mouths = {
  reach: [[[209, 89], [215, 96], [223, 102], [219, 109], [215, 116], [214, 122], [181, 129]], [[256, 91], [261, 97], [281, 104], [278, 111], [275, 117], [272, 123]], [[161, 93], [198, 100], [196, 106], [192, 112], [188, 119]], [[217, 82], [214, 89], [210, 96], [206, 102], [233, 109]], [[193, 73], [200, 81], [205, 89], [200, 97], [194, 106], [185, 114], [176, 122]], [[247, 79], [250, 86], [264, 94], [259, 101], [255, 108], [249, 116], [224, 123]], [[154, 89], [196, 96], [191, 103], [186, 110], [185, 117], [151, 124]], [[166, 69], [210, 84], [206, 91], [202, 98], [167, 106], [231, 113]]],
  rush: [[[254, 101], [250, 107], [245, 112], [245, 118]], [[214, 91], [244, 103], [239, 109], [234, 114], [234, 120]], [[229, 102], [221, 108], [215, 114], [216, 120]], [[224, 103], [217, 109], [210, 115], [208, 121], [190, 127]], [[256, 100], [251, 106], [244, 111], [244, 117]], [[216, 101], [212, 107], [206, 112], [206, 118]], [[227, 101], [222, 107], [215, 114]], [[193, 93], [235, 99], [231, 105], [225, 110], [222, 116]]],
} as const;
/** Everything of him but the arm he is throwing. What replaces the arm starts at `cuffOf`. */
export function paintTorso(c: Pen, src: HTMLImageElement | HTMLCanvasElement, { sheet, index, height, lift }: Stretch) {
  const [x, y, , h] = heroCels[sheet][index], [hip, front] = armCuts[sheet][index], [cuff, a, b] = sleeves[form][sheet][index], k = height / h, top = -height - lift;
  const wide = Math.max(front, cuff + 60);
  const edge: readonly (readonly [number, number])[] = form === "gear-five" ? mouths[sheet][index] : [[cuff, a - 7], [cuff, b + 7]];
  // The brim of the hat and the leading leg reach further than the arm hole does, so only the arm itself is left out
  c.save();
  c.beginPath();
  c.rect(-hip * k - 2, top - 2, wide * k + 4, height + 4);
  c.moveTo((wide - hip) * k + 4, top + edge[0][1] * k);
  for (const [ex, ey] of edge) c.lineTo((ex - hip) * k, top + ey * k);
  c.lineTo((wide - hip) * k + 4, top + edge[edge.length - 1][1] * k);
  c.closePath();
  c.clip("evenodd");
  const s = plateScale.get(src as HTMLCanvasElement) ?? 1;
  c.drawImage(src, x * s, y * s, wide * s, h * s, -hip * k, top, wide * k, height);
  c.restore();
}

/** Hip, end of the shorts and length of the foot in each thrown kick. */
const legCuts = [[100, 224], [100, 249], [104, 229], [104, 254], [100, 222], [100, 246], [112, 257], [112, 254]] as const;
const FOOT = 104;
/** The whole man behind a leg as long as `reach`. Only the bare shin is ever stretched. */
export function paintKick(c: Pen, src: HTMLImageElement | HTMLCanvasElement, index: number, height: number, lift: number, reach: number) {
  const [x, y, w, h] = heroCels.kick[index], [hip, cuff] = legCuts[index], k = height / h, top = -height - lift;
  const start = (cuff - hip) * k, end = Math.max(start + 2, reach - FOOT * k);
  const s = plateScale.get(src as HTMLCanvasElement) ?? 1;
  c.drawImage(src, x * s, y * s, cuff * s, h * s, -hip * k, top, cuff * k, height);
  c.drawImage(src, (x + cuff) * s, y * s, (w - FOOT - cuff) * s, h * s, start - 0.4, top, end - start + 0.8, height);
  c.drawImage(src, (x + w - FOOT) * s, y * s, FOOT * s, h * s, end, top, FOOT * k, height);
}

export function paintCel(c: Pen, src: HTMLImageElement | HTMLCanvasElement, mipScale: number, pose: Drawing, reach: number) {
  const { sheet, index, height, lift } = pose;
  const [rx, ry, rw, rh] = heroCels[sheet][index];
  const ms = mipScale * (plateScale.get(src as HTMLCanvasElement) ?? 1);
  const x = rx * ms, y = ry * ms, w = rw * ms, h = rh * ms;
  const k = height / rh;
  if (sheet === "reach" || sheet === "rush") {
    const [hip, cuff, fist] = armCuts[sheet][index];
    const sc = cuff * ms, sf = fist * ms;
    const start = (cuff - hip) * k;
    const end = reach - fist * k;
    const top = -height - lift;
    c.drawImage(src, x, y, sc, h, -hip * k, top, cuff * k, height);
    c.drawImage(src, x + sc, y, w - sf - sc, h, start - .5, top, end - start + 1, height);
    c.drawImage(src, x + w - sf, y, sf, h, end, top, fist * k, height);
  } else if (sheet === "vertical") {
    // The two drawings have different shoulder heights. Stretch only the
    // empty run of forearm between the silhouette and the knuckles.
    const up = index < 4;
    const body = up ? 367 : 253;
    const fist = [54, 74, 112, 139, 77, 105, 141, 186][index];
    const scale = up ? .211 : .218;
    const left = -rw * scale / 2;
    const width = rw * scale;
    const a = up ? fist : body;
    const b = up ? body : fist;
    const sa = a * ms, sb = b * ms;
    // Keep the complete fist outside the body even at the shortest recoil.
    const span = Math.max(reach + (up ? 28 : 32), scale * (a + b) + 1);
    const top = up ? -span : -60;
    const bottom = up ? 0 : top + span;
    const length = bottom - top - scale * (a + b);
    c.drawImage(src, x, y, w, sa, left, top, width, a * scale);
    c.drawImage(src, x, y + sa, w, h - sa - sb, left, top + scale * a - .5, width, length + 1);
    c.drawImage(src, x, y + h - sb, w, sb, left, bottom - b * scale, width, b * scale);
  } else {
    const width = rw * k;
    const left = pose.shift - width * .5;
    const top = -height - lift;
    if (pose.angle) {
      c.translate(0, top + height * .5);
      c.rotate(pose.angle);
      c.translate(0, -top - height * .5);
    }
    c.drawImage(src, x, y, w, h, left, top, width, height);
  }
}

export function drawGearFive(c: Pen, g: Escape, hero: HTMLImageElement[], reduce: boolean, lowPower = false) {
  let pose = heroDrawing(g, reduce);
  let image = hero[sheets.indexOf(pose.sheet)];
  if (!loaded(image)) {
    image = hero[0];
    if (!loaded(image)) return false;
    pose = { ...pose, sheet: "ready", index: 0, height: 76, lift: 0, angle: 0, shift: 0 };
  }
  const { src, scale } = getHeroSource(image, lowPower);
  c.save();
  c.scale(pose.dir, 1);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = lowPower ? "medium" : "high";
  let reach = g.spec.reach;
  if (g.showingStrike && !g.cutting) {
    const time = g.swingDuration - g.swing - g.spec.contact;
    const duration = Math.min(.046, (g.swingDuration - g.spec.contact) * .45);
    reach += (73 - reach) * clip(time / Math.max(.001, duration));
  }
  paintCel(c, src, scale, pose, reach);
  c.restore();
  return true;
}
