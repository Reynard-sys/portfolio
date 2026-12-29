import { drawCorners, loadCorners } from "./corners";
import { gear, anchor, harbor, loadScenery, nearPier } from "./scenery";
import { drawCardPickup, drawTreasure, drawRestSnail, loadStoryProps } from "./storyProps";
import { drawWatchSnail } from "./snailArt";
import { enterRoom } from "./ink";
import { loadPrisonArt, sprite } from "../prisonArt";
import { loadHero } from "../gearFive";
import { drawCaptive, drawCrewAboard, drawCamps, drawFreed, type Ally } from "./allyArt";
import { drawShip, loadShipArt, moor, sceneTime, swell } from "./shipArt";
import { conversation, drawParticipants } from "./conversation";
import { dot, type Pen } from "../cel";
import {
  BIOME_THEME,
  column,
  drawAlertRoom,
  drawBedrockSolid,
  drawCathedralBackdropArchRow,
  drawForegroundFrame,
  drawHazard,
  drawIronChain,
  drawLandmark,
  drawLavaCurbs,
  drawSculptedPlatform,
  drawZoneSeamFrames,
} from "./architecture";
import { COLS, depthAtY, hazardPos, ROWS, SEA_Y, springs, TILE, world, WORLD_H, WORLD_W, type Biome } from "./world";
import { bake, drawBackdrop, drawGlint, drawAir, drawLight, warmAhead } from "./atmosphere";
import { drawArenaGate, drawBarrier } from "./barriers";
import { drawInkMark } from "./taleArt";
import { loadCast } from "./filmArt";
import { drawPainting, prepareFilm, preparePlate } from "./cinema";
import { inkMarks } from "./tale";
import { drawLife, drawLifeBehind } from "./life";
import { loadFrames } from "./frameArt";
import { heatHaze, lavaFall, venomEdge } from "./inkFlow";
import { flow } from "./liquid";
import { ABYSS_FLOOR, trailAt } from "./escapes";
import { awaitFoes, drawFoes, drawJudgment, drawSphinx, drawSurge, stageFoes } from "./foeArt";
import { drawHero, drawListeningHero, drawHeroAboard, drawBoon } from "./heroArt";
import { cel, drawShot, paint as fillCel, path, poly, smooth, stamp, type V } from "./shotArt";
import { drawRock, drawSupport, hash, syncWalls } from "./rock";
import {
  bracketMetas,
  castRock,
  ceilingPlateCel,
  chainPlans,
  drawBoltedChain,
  drawFloorSlotHousing,
  drawSignPost,
  drawWallArm,
  findOverhead,
  findSideWall,
  floorSlotSaws,
  ironPalette,
  pillarMetas,
} from "./hang";
import {
  drawClawSparks,
  drawFootingDust,
  drawFreshTick,
  drawHazardHit,
  drawImpactsBehind,
  drawImpactsFront,
} from "./impacts";
import { Run, clamp, HIT_KEY, JOLT, DYING } from "./run";

/** Waymarker captions read from farther away than room props and fade in gently. */
export const signAlpha = (px: number, py: number, sx: number, sy: number, reach = 230) =>
  clamp((Math.min(reach, 240) - Math.hypot(sx - px, (sy - (py - 32)) * 1.15)) / 60, 0, 1);

export function loadArt() {
  loadScenery();
  loadCorners();
  preparePlate("prison");
  loadFrames();
  const depths = new Image();
  depths.src = "/arcade/escape/depths.webp";
  const classic = { ...loadPrisonArt(true), ...loadStoryProps(), navy: loadShipArt(), depths };
  let awakened: typeof classic | undefined;
  loadCast(false);
  prepareFilm();
  function forRun(g: Run) {
    const gearFive = g.crest === "Gear 5";
    // Warm the second set while the unlock is on screen. Equipping is a separate choice.
    if (!awakened && (gearFive || g.has("Gear 5"))) {
      awakened = { ...classic, hero: loadHero("gear-five") };
    }
    loadCast(gearFive);
    return gearFive && awakened ? awakened : classic;
  }
  return { ...classic, forRun };
}
type CampaignArt = ReturnType<typeof loadArt>;
type Art = ReturnType<CampaignArt["forRun"]>;

const gold = "#ffdc87",
  mint = "#89ffdc",
  ink = "#060812";

function box(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function line(c: Pen, x: number, y: number, x2: number, y2: number, color: string, w = 2) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.stroke();
}
let cachedFont = "";
function labelFont() {
  if (cachedFont) return cachedFont;
  const parts: string[] = [];
  if (typeof document !== "undefined" && typeof getComputedStyle === "function") {
    for (const el of [document.documentElement, document.body]) {
      if (!el) continue;
      const cs = getComputedStyle(el);
      for (const v of ["--font-newsreader", "--font-bricolage"]) {
        const val = cs.getPropertyValue(v).trim();
        if (val && !parts.includes(val)) parts.push(val);
      }
    }
  }
  parts.push('"Iowan Old Style"', '"Palatino Linotype"', "Georgia", "serif");
  cachedFont = parts.join(", ");
  return cachedFont;
}

function plaquePlate(w: number, h: number) {
  const pad = 7;
  return bake(`plaque-${w}-${h}`, (w + pad * 2) * 2, (h + pad * 2) * 2, (g) => {
    g.scale(2, 2);
    g.translate(pad, pad);
    const j = (i: number) => (hash(w * 13 + h * 7, i) - 0.5) * 2.6;
    const outer: V[] = [
      [6 + j(1), 0.6 + j(2)],
      [w * 0.28, -0.9 + j(3)],
      [w * 0.66, 0.7 + j(4)],
      [w - 5.5 + j(5), 0.4 + j(6)],
      [w + 1.2 + j(7), 5.8 + j(8)],
      [w - 0.8 + j(9), h - 5.4 + j(10)],
      [w - 6 + j(11), h - 0.3 + j(12)],
      [w * 0.62, h + 1.0 + j(13)],
      [w * 0.3, h - 0.8 + j(14)],
      [5.2 + j(15), h - 0.4 + j(16)],
      [-1.0 + j(17), h - 5.8 + j(18)],
      [0.6 + j(19), 5.2 + j(20)],
    ];
    const plate = path((p) => poly(p, outer));
    fillCel(g, plate, "#171122", 2.4, "", "#0b0712");
    g.save();
    g.clip(plate);
    // Upper-left cel bevel and lower-right shade plane.
    g.fillStyle = "#2b223a";
    g.fill(path((p) => poly(p, [[-2, -2], [w + 2, -2], [w - 5, 5], [5.5, 4.8], [4.5, h + 2], [-2, h + 2]])));
    g.fillStyle = "#0d0916";
    g.fill(path((p) => poly(p, [[-2, h - 4.6], [w - 4.6, h - 4.6], [w - 4.6, -2], [w + 2, -2], [w + 2, h + 2], [-2, h + 2]])));
    g.restore();
    g.strokeStyle = "#0b0712";
    g.lineWidth = 2.4;
    g.lineJoin = "round";
    g.stroke(plate);
    const rim = path((p) => poly(p, [
      [7.2 + j(21) * 0.4, 3.1],
      [w - 7.2 + j(22) * 0.4, 3.4],
      [w - 3.1, 6.8],
      [w - 3.4, h - 6.8],
      [w - 7.0, h - 3.1],
      [7.2, h - 3.4],
      [3.1, h - 6.9],
      [3.4, 6.9],
    ]));
    g.strokeStyle = "#6e583e";
    g.lineWidth = 1.4;
    g.stroke(rim);
    line(g, 8, 3.2, w * 0.56, 3.2, "#b89864", 1.1);
    for (const rx of [7.8, w - 8.0]) {
      const ry = h * 0.5 + (rx < w / 2 ? -0.5 : 0.5);
      dot(g, rx, ry, 2.3, "#0b0712");
      dot(g, rx, ry, 1.4, "#8a714f");
      dot(g, rx - 0.45, ry - 0.45, 0.6, "#dfc07a");
    }
  });
}

function signBoardCel() {
  return cel("sign-board", [-28, -16, 28, 16], (g) => {
    const board = path((p) => poly(p, [
      [-21, -11.5], [-4, -12.4], [14, -11.2], [23, -8.5],
      [24.5, 0.4], [22.2, 9.5], [12, 12.2], [-8, 11.4],
      [-22.5, 11.8], [-24, 1.2],
    ]));
    fillCel(g, board, "#181220", 2.4, "", "#090610");
    g.save();
    g.clip(board);
    g.fillStyle = "#291f35";
    g.fill(path((p) => poly(p, [[-26, -14], [26, -14], [21, -7], [-18, -6.5], [-19, 14], [-26, 14]])));
    g.fillStyle = "#0e0a15";
    g.fill(path((p) => poly(p, [[-26, 7], [19, 6.5], [20, -12], [26, -12], [26, 14], [-26, 14]])));
    g.restore();
    g.strokeStyle = "#090610";
    g.lineWidth = 2.4;
    g.lineJoin = "round";
    g.stroke(board);
    g.strokeStyle = "#5c4a38";
    g.lineWidth = 1.2;
    g.stroke(path((p) => poly(p, [[-19, -9], [18, -8.6], [21.5, 0.2], [18.5, 8.8], [-19.5, 8.6], [-21, 0.8]])));
  });
}

function signArrowCel(color: string) {
  return cel(`sign-arrow-${color}`, [-18, -12, 18, 12], (g) => {
    const shape = path((p) => poly(p, [
      [-13.5, -2.3], [-1.2, -2.9], [-2.4, -7.6], [11.4, -0.2],
      [-2.1, 7.4], [-0.9, 2.6], [-13.2, 2.2], [-11.8, -0.1],
    ]));
    fillCel(g, shape, color, 2.4, "", ink);
    g.save();
    g.clip(shape);
    g.fillStyle = color === mint ? "#d8fff2" : "#fff6d6";
    g.fill(path((p) => poly(p, [[-14, -8], [12, -8], [11, -0.2], [-14, -0.3]])));
    g.restore();
    g.strokeStyle = ink;
    g.lineWidth = 2.2;
    g.lineJoin = "round";
    g.stroke(shape);
  });
}

function caption(c: Pen, text: string, x: number, y: number, color = gold, size = 14) {
  c.save();
  c.font = `700 ${size}px ${labelFont()}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const tw = c.measureText(text).width;
  const pw = Math.max(52, Math.ceil((tw + 30) / 8) * 8);
  const ph = Math.max(24, Math.ceil((size + 12) / 4) * 4);
  const cy = y - size * 0.36;
  const pad = 7;
  const plate = plaquePlate(pw, ph);
  c.drawImage(plate, x - pw / 2 - pad, cy - ph / 2 - pad, pw + pad * 2, ph + pad * 2);
  c.lineJoin = "round";
  c.lineWidth = 2.8;
  c.strokeStyle = "#0b0712";
  c.strokeText(text, x, cy + 0.5);
  c.fillStyle = color;
  c.fillText(text, x, cy + 0.5);
  c.restore();
}

function meatPickupCel(biome: Biome) {
  const th = BIOME_THEME[biome];
  return cel(`meat-cel-v2-${biome}`, [-32, -24, 32, 22], (g) => {
    const inkCol = "#100a14";
    // Hand-cut asymmetric matte bone knobs protruding left and right.
    const boneL = path((p) => smooth(p, [
      [-15, -3], [-22, -7.5], [-27.5, -4.5], [-25, 0], [-27.2, 4.8], [-21.5, 6.8], [-15, 2.5],
    ]));
    const boneR = path((p) => smooth(p, [
      [14, -2.5], [22, -6], [27, -3], [24.8, 1], [27, 4.5], [21.5, 6], [14, 2.2],
    ]));
    for (const bone of [boneL, boneR]) {
      fillCel(g, bone, "#d1c6b2", 2.4, "", inkCol);
      g.save();
      g.clip(bone);
      g.fillStyle = "#918372";
      g.fillRect(-29, 1.2, 58, 8);
      g.restore();
      g.strokeStyle = inkCol;
      g.lineWidth = 2.2;
      g.lineJoin = "round";
      g.stroke(bone);
    }
    // Classic tapered roast ham-on-the-bone silhouette (fuller shoulder on left, tapered shank on right).
    const body = path((p) => smooth(p, [
      [-17, -1], [-14.5, -11.5], [-4.5, -16], [7.5, -13], [16.5, -6.5],
      [18.5, 1.5], [14, 9.5], [2, 13.5], [-11.5, 11.5], [-17, 5.5],
    ]));
    fillCel(g, body, "#964430", 2.6, "", inkCol);
    g.save();
    g.clip(body);
    // Plane 1 (shadow): deep roasted umber along lower-right underside.
    g.fillStyle = "#4a221c";
    g.fill(path((p) => poly(p, [
      [-19, 6.5], [-4, 6.5], [7, 2], [14, -9], [21, -9], [21, 18], [-19, 18],
    ])));
    // Plane 3 (matte lit top): warm muted ochre-buff upper-left crust (zero white specular gloss!).
    g.fillStyle = "#c97b52";
    g.fill(path((p) => smooth(p, [
      [-15, -4], [-11, -13], [-2, -15], [6, -11.5], [2.5, -4.5], [-7, -2.5],
    ])));
    // Hand-inked roast score-cuts & subtle butcher twine notches.
    line(g, -6.5, -13.5, -1.5, 4, inkCol, 2.0);
    line(g, 2.5, -12, 7.5, 5, inkCol, 2.0);
    line(g, 10.5, -9, 13.5, 4, inkCol, 1.8);
    // Quiet 10% room-haze wash so it sits naturally in the room's air without muddying the 3 matte planes.
    g.globalAlpha = 0.1;
    g.fillStyle = th.haze;
    g.fillRect(-20, -18, 42, 36);
    g.restore();
    g.strokeStyle = inkCol;
    g.lineWidth = 2.5;
    g.lineJoin = "round";
    g.stroke(body);
  });
}

/** The ship and whoever is aboard, in world units. */
function navyShip(c: Pen, g: Run, a: Art, w: number, t: number, reduce: boolean) {
  drawShip(c, a.navy, moor(g, w, t), t + Math.max(0, sceneTime(g)), () => {
    if (g.ending) drawCrewAboard(c, g, reduce);
  }, () => drawHeroAboard(c, g, reduce));
}
/** Coming alongside it passes in front of the raised landings, but never of the pier itself. */
function shipAlongside(c: Pen, g: Run, a: Art, w: number, t: number, reduce: boolean) {
  if (!g.ending || g.zone.id !== "gates") return;
  c.save();
  c.beginPath();
  c.rect(g.camX - 200, g.camY - 200, w + 400, world.metrics.gatesFloorY - g.camY + 200);
  c.clip();
  c.globalAlpha = clamp(sceneTime(g) / 0.7, 0, 1);
  navyShip(c, g, a, w, t, reduce);
  swell(c, g.camX - 20, w + 40, world.metrics.gatesFloorY, reduce ? 0 : t);
  c.restore();
}

/** The handle turns on the slot in its housing, so the base never moves. */
function drawLever(c: Pen, x: number, y: number, thrown: boolean) {
  c.save();
  c.translate(x, y - 18);
  c.rotate(thrown ? -0.75 : 0.4);
  if (!gear(c, "handle", 0, 4, 13)) line(c, 0, 0, 0, -38, "#b89668", 5);
  c.restore();
  if (!gear(c, "housing", x, y + 1, 46)) box(c, x - 22, y - 14, 44, 14, ink);
}

function landscape(c: Pen, g: Run, a: Art, w: number, h: number, t: number, elapsed: number, reduce: boolean) {
  const th = BIOME_THEME[g.zone.biome];
  const biome = g.zone.biome;
  const inAbyss = biome === "eternal" || g.zone.id === "threshold" || g.zone.id === "throat" || g.zone.id === "bulkhead" || g.abyssActive;
  drawBackdrop(c, g.zone, a.depths, g.camX, g.camY, w, h, elapsed, g.time < 0.1);

  if (g.zone.id === "dock") harbor(c, g.camX, g.camY, w, h, t);

  // Act II Red Alert atmospheric pulse + Gates of Justice closing doors & ship
  if (g.zone.floor >= 8) {
    box(c, 0, 0, w, h, "rgba(153,10,30," + (0.07 + 0.05 * Math.sin(t * 3)) + ")");
    if (g.zone.id === "gates") {
      const progress =
        g.ending
          ? clamp((g.ending - 2) * 0.42, 0, 0.83)
          : g.activeArena
            ? clamp((g.time - g.arenaAt) / 110, 0, 0.7)
            : 0;
      if (progress > 0.005) {
        for (const side of [1, -1]) {
          c.save();
          c.translate(w / 2 + ((side * w) / 2) * (1 - progress), 0);
          c.scale(side, 1);
          box(c, 0, 0, w, h, "#141826cc");
          for (let i = 0; i < 6; i++) box(c, i * 88 + 10, 0, 12, h, "#252e42");
          box(c, 0, 0, 6, h, "#2e3950");
          line(c, 0, 0, 0, h, "#0a0d16", 3);
          c.restore();
        }
      }
      // The captured warship lies just past the pier, and takes everyone away at the end
      c.save();
      c.translate(-g.camX, -g.camY);
      if (sceneTime(g) < 0.7) navyShip(c, g, a, w, t, reduce);
      c.restore();
    }
  }

  // Foliage peels off the red canopy in two currents, behind the
  // gameplay plane. Keep the high-contrast sparks for interactions.
  if (biome === "crimson" && !reduce) {
    c.save();
    for (let i = 0; i < 20; i++) {
      const d = i % 2 ? 0.64 : 0.32;
      const phase = t * (0.88 + d) + i * 73;
      const px = i * 257 - g.camX * d + 18 * Math.sin(phase) + t * 22;
      const py = i * 499 - g.camY * d + t * (17 + d * 21);
      c.save();
      c.translate(((px % (w + 24)) + w + 24) % (w + 24) - 12, ((py % (h + 24)) + h + 24) % (h + 24) - 12);
      c.rotate(phase * 0.7);
      c.scale(d, d * (0.3 + Math.abs(Math.cos(phase))));
      c.fillStyle = i % 3 ? "#d54b48bd" : "#ff986cbb";
      c.beginPath();
      c.moveTo(-8, 0);
      c.quadraticCurveTo(-1, -7, 8, 0);
      c.quadraticCurveTo(-1, 4, -8, 0);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  // Drifting atmospheric motes / embers / ash / snow / rain
  const rain = g.zone.id === "gates" || g.zone.id === "last";
  const snow = biome === "freezing";
  const moteCount = rain ? 140 : snow ? 105 : inAbyss ? 68 : 42;
  for (let i = 0; i < moteCount; i++) {
    const riseSpeed = inAbyss ? -46 - (i % 4) * 14 : -15;
    const x =
      (((i * 71.53 + Math.sin(i) * 100 - g.camX * 0.42 + t * (rain ? -230 : snow ? -90 : inAbyss ? 18 : 9)) % w) + w) % w;
    const y =
      (((i * 193.8 - g.camY * 0.38 + t * (rain ? 860 : snow ? 80 : riseSpeed)) % h) + h) % h;
    if (rain) line(c, x, y, x - 5, y + 20, "#baddff80", 1.2);
    else if (inAbyss)
      dot(
        c,
        x,
        y,
        (i % 3) * 0.65 + 0.7,
        i % 3 === 0 ? "#ff7c40aa" : i % 3 === 1 ? "#c78cff88" : "#e8d2dc66",
      );
    else dot(c, x, y, (i % 3) * 0.55 + 0.55, snow ? "#efffffd4" : th.glow + "88");
  }
}

/** Ivankov's theater: folded curtains hung from the ceiling on chains, framed by dark stage pilasters. */
function drawStage(c: Pen, x: number, y: number, w: number, h: number) {
  // Hang the stage valance from the real cavern ceiling above via two dark forged-iron chains.
  for (const cx of [x + 28, x + w - 28]) {
    const col = Math.floor(cx / TILE);
    let r = Math.floor((y - 14) / TILE);
    while (r > 0 && !rockAt(col, r)) r--;
    const ceilY = (r + 1) * TILE;
    drawIronChain(c, cx, ceilY, Math.max(24, y - 10 - ceilY), 0.72);
    box(c, cx - 8, ceilY - 2, 16, 7, "#0d0610");
  }
  const back = c.createLinearGradient(0, y, 0, y + h);
  back.addColorStop(0, "#1a0a1c");
  back.addColorStop(1, "#4a1a3c");
  c.fillStyle = back;
  c.fillRect(x, y, w, h);
  // Recessed dark timber stage pilasters anchoring the curtain frame down to the floor.
  for (const sx of [x - 12, x + w - 4]) {
    box(c, sx, y - 6, 16, h + 10, "#170918");
    line(c, sx + 2, y - 4, sx + 2, y + h + 4, "#3b1b3a", 2);
  }
  c.fillStyle = "#ffd6a01c";
  c.beginPath();
  c.moveTo(x + w / 2 - 22, y);
  c.lineTo(x + w / 2 + 22, y);
  c.lineTo(x + w / 2 + 116, y + h);
  c.lineTo(x + w / 2 - 116, y + h);
  c.fill();
  for (const side of [-1, 1]) {
    const edge = side < 0 ? x : x + w;
    for (let i = 0; i < 6; i++) {
      const fold = edge - side * i * 17;
      c.beginPath();
      c.moveTo(fold, y);
      c.lineTo(fold - side * 20, y);
      // Tied back at shoulder height, then falling loose
      c.quadraticCurveTo(fold - side * (34 - i * 6), y + h * 0.4, edge - side * (10 + i * 7), y + h * 0.62);
      c.quadraticCurveTo(edge - side * (16 + i * 11), y + h * 0.8, edge - side * (20 + i * 13), y + h);
      c.lineTo(edge, y + h);
      c.closePath();
      c.fillStyle = i % 2 ? "#6b1b43" : "#4c1231";
      c.fill();
    }
    box(c, edge - (side < 0 ? 0 : 47), y + h * 0.61, 47, 5, "#8f683a");
  }
  for (let i = 0; i < 8; i++) {
    const sx = x + (i * w) / 8;
    c.beginPath();
    c.moveTo(sx, y);
    c.quadraticCurveTo(sx + w / 16, y + 74, sx + w / 8, y);
    c.fillStyle = i % 2 ? "#731e47" : "#591433";
    c.fill();
    c.strokeStyle = "#8a623c";
    c.lineWidth = 2;
    c.stroke();
  }
  // Darkened muted valance pelmet (no bright walkable-looking cream/gold top edge).
  box(c, x - 14, y - 14, w + 28, 18, "#160817");
  line(c, x - 12, y - 12, x + w + 12, y - 12, "#4a2442", 2);
  line(c, x - 14, y + 4, x + w + 14, y + 4, "#0a040c", 2.2);
}

/** Draw world-space interior vaulted chambers, recessed cell arches, molten cascade & Act II shafts. */
function drawWorldScenery(c: Pen, g: Run, w: number, h: number, t: number, reduce: boolean) {
  const vx1 = g.camX - 260;
  const vx2 = g.camX + w + 260;
  const vy1 = g.camY - 260;
  const vy2 = g.camY + h + 260;

  for (const z of world.zones) {
    if (z.x + z.w < vx1 || z.x > vx2 || z.y + z.h < vy1 || z.y > vy2) continue;
    const th = BIOME_THEME[z.biome];

    if (z.id === "dock") {
      continue;
    } else if (z.id === "block" || z.id === "pens" || z.id === "baked" || z.id === "lock" || z.id === "vault") {
      // In the Deepest Cells the arcade stands on the ledges, never across the drop
      const spans = z.id === "vault" ? [[z.x + 40, 3940], [5020, z.x + z.w - 40]] : [[z.x + 40, z.x + z.w - 40]];
      for (const [from, to] of spans) {
        if (to < vx1 || from > vx2) continue;
        c.save();
        c.beginPath();
        c.rect(from, z.y, to - from, z.h);
        c.clip();
        c.globalAlpha = 0.48;
        drawCathedralBackdropArchRow(
          c, Math.max(from, vx1), Math.min(to, vx2),
          z.id === "vault" ? 17000 : z.y + z.h, Math.min(z.h, 460), th,
        );
        c.restore();
      }
    } else if (z.id === "magma") {
      // Glowing molten lava waterfall pouring straight down from Minotaurus Pit breach!
      lavaFall(c, 2980, 62, 8420, 9866, reduce ? 0 : t);
    } else if (z.id === "cauldron") {
      // Lit by the unified scene light map.
    } else if (z.id === "sanctuary") {
      // Warm Newkama Land festival cavern with string lights & stage.
      drawStage(c, 1160, 14800, 400, 360);
      const bulbs = ["#ffe27a", "#ff82b8", "#7ef7e6", "#ffb05c"];
      for (let bx = 620; bx < 2280; bx += 64) {
        const by = 14680 + Math.sin((bx / 240) * Math.PI) * 30;
        dot(c, bx, by, 4, bulbs[Math.floor(bx / 64) % bulbs.length]);
      }
    } else if (z.id === "ace") {
      // Ace's stone cot & broken seastone chains bolted cleanly to the ceiling.
      box(c, 5560, 17172, 136, 28, "#221a30");
      box(c, 5564, 17162, 128, 10, "#8c7d9e");
      const apal = ironPalette(th.deep, th.stone, th.mid);
      for (const [cx, len] of [[6070, 640], [6170, 615]] as const) {
        drawIronChain(c, cx, 16450, len - 10, 0.6);
        c.save();
        c.translate(cx, 16442);
        stamp(c, ceilingPlateCel(apal));
        c.restore();
      }
    } else if (z.id === "threshold") {
      // Abyssal Threshold · Brooding obsidian-violet cavern bathed in eruption glow from below!
      const voidWash = c.createLinearGradient(0, z.y, 0, z.y + z.h);
      voidWash.addColorStop(0, "rgba(18, 8, 36, 0)");
      voidWash.addColorStop(0.25, "rgba(18, 8, 36, 0.52)");
      voidWash.addColorStop(0.55, "rgba(38, 12, 42, 0.42)");
      voidWash.addColorStop(1, "rgba(38, 12, 42, 0)");
      c.fillStyle = voidWash;
      c.fillRect(z.x, z.y, z.w, z.h);
      drawCathedralBackdropArchRow(
        c,
        Math.max(z.x + 40, vx1),
        Math.min(z.x + z.w - 40, vx2),
        2200,
        420,
        th,
      );
      const eruptPulse = reduce ? 0.85 : 0.72 + 0.28 * Math.sin(t * 2.8);
      const erupt = c.createLinearGradient(0, z.y + z.h, 0, z.y + 80);
      erupt.addColorStop(0, "rgba(255, 92, 32, 0)");
      erupt.addColorStop(0.24, `rgba(255, 92, 32, ${(0.3 * eruptPulse).toFixed(2)})`);
      erupt.addColorStop(0.45, `rgba(186, 36, 72, ${(0.14 * eruptPulse).toFixed(2)})`);
      erupt.addColorStop(1, "rgba(68, 20, 96, 0)");
      c.fillStyle = erupt;
      c.globalAlpha = 0.5;
      c.fillRect(9800, z.y, 360, z.h);
      c.globalAlpha = 1;
    } else if (
      z.id === "shaft" || z.id === "lift" || z.id === "riot" || z.id === "bulkhead" ||
      z.id === "duo" || z.id === "station" || z.id === "overlook" || z.id === "landing"
    ) {
      if (z.id === "bulkhead") {
        // Dramatic Abyssal depth lighting: deep violet Void Lake below, crimson-amber Spire above!
        const lakeGlow = c.createLinearGradient(0, 1280, 0, 1680);
        lakeGlow.addColorStop(0, "rgba(22, 10, 42, 0.48)");
        lakeGlow.addColorStop(0.8, "rgba(96, 20, 118, 0.36)");
        lakeGlow.addColorStop(1, "rgba(96, 20, 118, 0)");
        c.fillStyle = lakeGlow;
        c.fillRect(z.x, 1280, z.w, 400);

        const spireGlow = c.createLinearGradient(0, z.y, 0, 1280);
        spireGlow.addColorStop(0, "rgba(255, 168, 86, 0.14)");
        spireGlow.addColorStop(0.5, "rgba(72, 18, 38, 0.30)");
        spireGlow.addColorStop(1, "rgba(18, 8, 28, 0.48)");
        c.fillStyle = spireGlow;
        c.fillRect(z.x, z.y, z.w, 1280 - z.y);

        drawAlertRoom(c, z, vx1, vx2, vy1, vy2, t, reduce);

        // Blinding 0m golden surface light pouring straight down Stage 4 Silk-Soar aperture (7560..7800, 560..960)!
        const sealed = g.has("escaped:abyss");
        const sunPower = sealed ? 0.22 : reduce ? 0.92 : 0.88 + 0.12 * Math.sin(t * 2.4);
        column(c, 7680, 420, SEA_Y - 120, 1000, ["#ffce6210", "#ffe89270", "#fffad4c0"], sunPower);
        column(c, 7680, 200, SEA_Y - 120, 985, ["#ffe89430", "#fff2ba80", "#fffff0d8"], sunPower);

        if (!sealed) {
          for (let i = 0; i < 16; i++) {
            const mx = 7555 + ((i * 39) % 250) + Math.sin(t * 1.4 + i) * 10;
            const my = SEA_Y + ((i * 53 + (reduce ? 0 : t * 28)) % 400);
            dot(c, mx, my, 1.8 + (i % 2) * 0.8, "#fffbe0cc");
          }
        }
      } else {
        drawAlertRoom(c, z, vx1, vx2, vy1, vy2, t, reduce);
      }
    } else if (g.zone.openSky && (z.id === "last" || z.id === "gates")) {
      const waves = c.createLinearGradient(0, SEA_Y + 40, 0, SEA_Y + 200);
      waves.addColorStop(0, "#1f4a61");
      waves.addColorStop(1, "#061528");
      c.fillStyle = waves;
      c.fillRect(z.x, SEA_Y + 40, z.w, 160);
    }
  }
}

function clawMarkCel(col: string, danger = false) {
  return cel(`claw-mark-${col}-${danger ? "d" : "s"}`, [-28, -28, 28, 28], (g) => {
    if (danger) {
      // Jagged notched diamond collar + crossed fangs so foe targets read differently from safe rings even in grayscale.
      const diamond = path((p) => poly(p, [
        [0, -17.5], [17.2, 0.4], [-0.4, 17.6], [-17.4, -0.3],
      ]));
      g.strokeStyle = "#0b0712";
      g.lineWidth = 4.8;
      g.lineJoin = "round";
      g.stroke(diamond);
      g.strokeStyle = col;
      g.lineWidth = 2.0;
      g.stroke(diamond);
      const fang = path((p) => poly(p, [
        [-3.4, -23.5], [3.2, -22.5], [1.9, -11.5], [0, -8.2], [-2.1, -11.8],
      ]));
      for (let i = 0; i < 4; i++) {
        g.save();
        g.rotate((i * Math.PI) / 2 + Math.PI / 4);
        fillCel(g, fang, col, 2.2, "", "#0b0712");
        g.restore();
      }
      const xCore = path((p) => {
        poly(p, [[-5.2, -3.4], [-3.2, -5.2], [5.2, 3.4], [3.2, 5.2]]);
        poly(p, [[3.2, -5.2], [5.2, -3.4], [-3.2, 5.2], [-5.2, 3.4]]);
      });
      fillCel(g, xCore, "#f7e7c4", 1.8, "", "#0b0712");
      return;
    }
    // Hand-forged uneven iron collar behind the 4 harpoon barbs for safe traversal anchors.
    const ring = path((p) => poly(p, [
      [-2, -13.5], [9.8, -9.2], [13.6, 1.6], [8.8, 10.6],
      [-1.4, 13.8], [-10.4, 9.0], [-13.4, -1.8], [-9.2, -10.2],
    ]));
    g.strokeStyle = "#0b0712";
    g.lineWidth = 4.6;
    g.lineJoin = "round";
    g.stroke(ring);
    g.strokeStyle = "#2b2238";
    g.lineWidth = 2.2;
    g.stroke(ring);
    const barb = path((p) => poly(p, [
      [-3.1, -21.2], [2.7, -20.4], [1.7, -12.6], [0, -9.8], [-1.9, -12.8],
    ]));
    const lit = path((p) => poly(p, [[-2.6, -20.6], [0.2, -20.2], [0, -10.6], [-1.7, -12.8]]));
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * Math.PI) / 2 + (i % 2 ? 0.04 : -0.03));
      fillCel(g, barb, col, 2.3, "", "#0b0712");
      g.fillStyle = "#fff5d8";
      g.globalAlpha = 0.55;
      g.fill(lit);
      g.globalAlpha = 1;
      g.strokeStyle = "#0b0712";
      g.lineWidth = 2.2;
      g.lineJoin = "round";
      g.stroke(barb);
      g.restore();
    }
    const core = path((p) => poly(p, [[0, -5.2], [5.1, 0.2], [-0.2, 5.4], [-5.2, -0.3]]));
    fillCel(g, core, "#f3e5c2", 2.1, "", "#0b0712");
  });
}

/** Horizontal Clawline reticle and harpoon thread. */
function drawClawline(c: Pen, g: Run, t: number, reduce: boolean, dangerCues = true) {
  // 1. Hand-forged stepped Clawline lock-on mark + inked silk sight ticks
  const tg = g.airClaw && g.clawCD <= 0 ? g.clawTarget : null;
  // Up close the claw needs no pointing out, and the mark would sit on the face you are reading
  if (tg && (tg.kind !== "enemy" || Math.hypot(tg.x - g.x, tg.y - g.y) > 230)) {
    const col =
      tg.kind === "ring"
        ? "#e8c468"
        : tg.kind === "orb"
          ? "#c98ee8"
          : tg.kind === "watchSnail"
            ? "#efe1be"
            : "#e4655c";
    const originY = g.y - 34;
    const onFoe = tg.kind === "enemy";
    const ty = tg.y - (onFoe ? 74 : 0);

    c.save();
    // Three short hand-inked silk sight ticks leading into the target, leaving the room clear.
    const dx = tg.x - g.x, dy = ty - originY, dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist, uy = dy / dist;
    for (const [d0, d1] of [[28, 42], [54, 65], [78, 86]]) {
      if (dist <= d1 + 24) continue;
      const x1 = tg.x - ux * d0, y1 = ty - uy * d0;
      const x2 = tg.x - ux * d1, y2 = ty - uy * d1;
      line(c, x1, y1, x2, y2, "#0b0712", 3.4);
      line(c, x1, y1, x2, y2, col, 1.5);
    }

    c.translate(tg.x, ty);
    if (onFoe) c.scale(0.74, 0.74);
    const ft = reduce ? 0 : Math.floor(t * 12) / 12;
    const breath = reduce ? 1 : 0.94 + 0.08 * Math.sin(ft * 6.5);
    c.scale(breath, breath);
    c.rotate(reduce ? (onFoe ? 0 : 0.785) : (onFoe ? 0 : 0.785) + ft * (onFoe ? -0.9 : 1.1));
    stamp(c, clawMarkCel(col, dangerCues && onFoe));
    c.restore();
  }

  // 2. Active strictly-horizontal Clawline silk-and-Haki harpoon line!
  if (!g.claw) return;
  const cl = g.claw;
  const ly = cl.tipY;
  // Out of the fist, not out of his hair: it leads the body by an arm's length, and never passes the tip
  const handX = g.x + cl.dir * Math.min(cl.phase === "cast" ? 40 : 66, Math.max(0, (cl.tipX - g.x) * cl.dir - 6));
  const span = cl.tipX - handX;
  // The line leaves the hand level and bends to meet whatever it caught
  const full = Math.abs(cl.targetX - cl.originX) || 1;
  const tipY = ly + (cl.gripY - ly) * clamp(Math.abs(cl.tipX - cl.originX) / full, 0, 1);
  const segs = 20;

  const tracePlucked = () => {
    c.beginPath();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const sx = handX + span * u;
      const vib = reduce
        ? 0
        : Math.sin(u * Math.PI) * Math.sin(u * Math.PI * 3 + t * 54) * cl.pluck * 10;
      const sy = ly + (tipY - ly) * u + vib;
      if (i === 0) c.moveTo(sx, sy);
      else c.lineTo(sx, sy);
    }
  };

  c.save();
  c.lineCap = "round";
  tracePlucked();
  c.strokeStyle = ink;
  c.lineWidth = 8;
  c.stroke();

  tracePlucked();
  c.strokeStyle =
    cl.kind === "orb" ? "#cf7eff" : cl.kind === "watchSnail" ? "#fff2c6" : "#ff4b58";
  c.lineWidth = 4.6;
  c.stroke();

  tracePlucked();
  c.strokeStyle = cl.kind === "watchSnail" ? "#ffdf85" : "#ffe594";
  c.lineWidth = 2.2;
  c.stroke();

  tracePlucked();
  c.strokeStyle = "#fffdf2";
  c.lineWidth = 1;
  c.stroke();

  // Gleaming crimson-gold (or ivory-gold for Watch snail!) harpoon needle head oriented strictly along `cl.dir`
  c.translate(cl.tipX, tipY);
  c.scale(cl.dir, 1);
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(18, 0);
  c.lineTo(-4, -9);
  c.lineTo(-10, -13);
  c.lineTo(-6, -3);
  c.lineTo(-14, 0);
  c.lineTo(-6, 3);
  c.lineTo(-10, 13);
  c.lineTo(-4, 9);
  c.closePath();
  c.fill();

  c.fillStyle = cl.kind === "watchSnail" ? "#fff2c6" : "#ff4e52";
  c.beginPath();
  c.moveTo(14, 0);
  c.lineTo(-4, -6);
  c.lineTo(-7, -10);
  c.lineTo(-4, 0);
  c.lineTo(-7, 10);
  c.lineTo(-4, 6);
  c.closePath();
  c.fill();

  c.fillStyle = "#ffe694";
  c.beginPath();
  c.moveTo(15, 0);
  c.lineTo(-3, -3.2);
  c.lineTo(-5, 0);
  c.lineTo(-3, 3.2);
  c.closePath();
  c.fill();
  line(c, 15, 0, -2, -1.5, "#fffef0", 1.5);

  drawClawSparks(c, t, reduce);
  c.restore();
}

function drawAbyssRise(c: Pen, g: Run, w: number, t: number, reduce: boolean) {
  if (!g.abyssActive) return;
  const m = world.metrics;
  // Inside the Throat it fills the shaft and nothing beyond
  const leftX = g.abyssY > 9240 ? 9680 : g.abyssY > 7960 ? 8940 : g.abyssY > 2300 ? 9120 : m.abyssLeftX;
  const rightX = m.abyssRightX;
  const spanW = rightX - leftX;
  const y = g.abyssY;
  const depth = 1100;

  c.save();
  if (y > 9240 && y < ABYSS_FLOOR - 240) {
    // The drop and the well fill side by side, and the wall between them stays dry
    c.beginPath();
    c.rect(9680, y - 400, 120, depth + 400);
    c.rect(9880, y - 400, 440, depth + 400);
    c.clip();
  }
  heatHaze(c, leftX, y, spanW, reduce ? 0 : t);

  // 14+ animated sinuous black Void Tendrils reaching hungrily upward from the magma line!
  const visLeft = Math.max(leftX + 30, g.camX - 80);
  const visRight = Math.min(rightX - 30, g.camX + w + 80);
  const visSpan = Math.max(400, visRight - visLeft);
  const tendrilStep = Math.min(130, visSpan / 16);
  const startIdx = Math.floor((visLeft - leftX) / tendrilStep);
  const endIdx = Math.ceil((visRight - leftX) / tendrilStep);
  for (let idx = Math.max(0, startIdx); idx <= endIdx; idx++) {
    const rootX = leftX + idx * tendrilStep + Math.sin(idx * 2.7) * 20;
    if (rootX < leftX + 12 || rootX > rightX - 12) continue;
    const baseY = y + (reduce ? 0 : Math.sin(rootX * 0.022 + t * 4.2) * 8);
    const height = 36 + Math.abs(Math.sin(idx * 1.9 + 0.4)) * 44 + (idx % 3) * 8;
    const bw = 9 + (idx % 3) * 3.5;
    const s1 = reduce ? Math.sin(idx) * 18 : Math.sin(t * (2.6 + (idx % 4) * 0.45) + idx * 1.3) * 28;
    const s2 = reduce ? Math.cos(idx) * 24 : Math.sin(t * (3.2 + (idx % 3) * 0.5) + idx * 2.1) * 42;
    const tipX = rootX + s2;
    const tipY = baseY - height;
    const cp1x = rootX + s1 * 0.55;
    const cp1y = baseY - height * 0.36;
    const cp2x = rootX - s1 * 0.35 + s2 * 0.72;
    const cp2y = baseY - height * 0.74;

    c.fillStyle = "#06020d";
    c.beginPath();
    c.moveTo(rootX - bw, baseY + 18);
    c.bezierCurveTo(cp1x - bw * 0.65, cp1y, cp2x - bw * 0.25, cp2y, tipX, tipY);
    c.bezierCurveTo(cp2x + bw * 0.25, cp2y, cp1x + bw * 0.65, cp1y, rootX + bw, baseY + 18);
    c.closePath();
    c.fill();

    // Rim highlight in violet-crimson matching the incandescent crest
    c.strokeStyle = idx % 2 === 0 ? "#7a2440" : "#4d2468";
    c.lineWidth = 1.9;
    c.beginPath();
    c.moveTo(rootX - bw * 0.75, baseY + 4);
    c.bezierCurveTo(cp1x - bw * 0.5, cp1y, cp2x - bw * 0.18, cp2y, tipX, tipY);
    c.stroke();
  }
  // The lava rolls over their roots, so they grow out of it
  flow(c, "fire", {
    left: Math.max(leftX, g.camX - 20), right: Math.min(rightX, g.camX + w + 20),
    y, bottom: y + depth, t, scale: 0.62, strip: 14,
  });
  c.restore();
}

const rockAt = (col: number, row: number) =>
  col < 0 || row < 0 || col >= COLS || row >= ROWS || world.grid.solid[row * COLS + col] === 1;

/** How far the view should slide so walls, floors and ceilings sit at its edge. */
function roomFrame(x: number, y: number, viewX: number, viewY: number, w: number, h: number, free: boolean) {
  const row = Math.floor((y - 20) / TILE);
  const col = Math.floor(x / TILE);
  // A wall only counts if it closes off the whole band the player could use
  const wall = (step: -1 | 1) => {
    for (let i = 1; i * TILE < w; i++) {
      let closed = true;
      for (let r = row - 5; r <= row && closed; r++) closed = rockAt(col + i * step, r);
      if (closed) return (col + i * step + (step < 0 ? 1 : 0)) * TILE;
    }
    return step * Infinity;
  };
  const left = wall(-1) - 64;
  const right = wall(1) + 64 - w;
  const nextX = left > right ? (left + right) / 2 : clamp(viewX, left, right);

  let nextY = viewY;
  if (!free) {
    // The deepest floor and highest ceiling nearby, so a pit is never cropped
    let floor = 0;
    let roof = ROWS;
    for (let c = col - 7; c <= col + 7; c++) {
      if (rockAt(c, row)) continue;
      let f = row + 1;
      while (f < row + 15 && !rockAt(c, f)) f++;
      floor = Math.max(floor, f);
      let u = row;
      while (u > row - 15 && !rockAt(c, u)) u--;
      roof = Math.min(roof, u + 1);
    }
    if (roof > row - 14) nextY = Math.max(nextY, roof * TILE - 74);
    if (floor && floor < row + 15) nextY = Math.min(nextY, floor * TILE + 144 - h);
  }
  return { x: nextX - viewX, y: nextY - viewY };
}

// Track the same interpolated feet that are drawn. The floor anchors normal
// jumps, while launches and long falls need room to see the next landing.
export function followCamera(
  g: Run, w: number, h: number, reduce: boolean, elapsed: number, x = g.x, y = g.y,
) {
  const dt = clamp(elapsed, 0, 0.1);
  const ease = (rate: number) => 1 - Math.exp(-rate * dt);
  const chase = g.abyssActive || g.venomActive;
  const launch = g.soar > 0 || g.vy < -1030 || g.inUpdraft;
  const side = Math.min(30, w * 0.045);
  g.camFocusX = clamp(g.camFocusX, x - side, x + side);
  // On the lift the eye rides the deck, so a jump is a jump and not a stop and a lurch
  if (g.lifting && !g.cameraCut && !Number.isNaN(g.camLiftY)) {
    const carry = g.liftY - g.camLiftY;
    g.camY += carry;
    g.camFocusY += carry;
  }
  g.camLiftY = g.lifting ? g.liftY : NaN;
  const look = Math.min(w, 960) * (g.claw ? 0.19 : 0.15);
  // Let quick corrections happen inside the frame before changing the lead.
  // A keeper is always worth seeing: lean its way in a fight, and share the frame while it makes its entrance
  const keeper = g.activeArena && g.enemies.find((e) => e.boss && e.hp > 0 && e.arenaId === g.activeArena?.id);
  const apart = keeper ? keeper.x - x : 0;
  const entering = !!keeper && keeper.act === "intro";
  const lead = g.claw ? g.claw.dir : keeper ? clamp(g.vx / 660 + apart / (w * 0.7), -1, 1) : clamp(g.vx / 330, -1, 1) * (g.sprint ? 1.6 : 1);
  g.leadX += ((reduce ? 0 : lead * look) - g.leadX) * ease(g.claw ? 10 : 5.8);

  // Crossing the top of the dead zone on a jump must not trigger a
  // downward look-ahead just before landing on the same floor.
  const falling = y > g.camFloorY + 24 && g.vy > 0;
  if (g.onGround || launch) g.camFocusY = y;
  else g.camFocusY = clamp(g.camFocusY, y - 12, y + (chase ? 96 : 184));

  const down = falling ? clamp((g.vy - 220) * 0.29, 0, 182) : 0;
  const vertical = launch ? -100 : falling ? down : chase ? -52 : 0;
  g.leadY += (g.lookY + (reduce ? 0 : vertical) - g.leadY) * ease(launch || falling ? 10 : 7);
  let desiredX = g.camFocusX - w / 2 + g.leadX;
  let desiredY = g.camFocusY - h * 0.63 + g.leadY;
  // Show the room, not the rock around it
  // Measured from the floor being used, so an ordinary jump leaves it still.
  const anchor = Math.abs(y - g.camFloorY) < 200 ? g.camFloorY : g.camFocusY;
  const frame = roomFrame(g.camFocusX, anchor, desiredX, anchor - h * 0.63 + g.leadY, w, h, chase || launch || falling);
  const settle = g.cameraCut ? 1 : ease(4.2);
  g.frameX += (frame.x - g.frameX) * settle;
  g.frameY += (frame.y - g.frameY) * (falling || launch ? ease(9) : settle);
  // The ship takes everyone away, and the eye goes with it
  const leaving = g.ending ? Math.min(1.2, Math.max(0, 1.2 - g.ending)) : 0;
  desiredX += leaving * leaving * 190;
  if (entering) desiredX = x + clamp(apart / 2, -w * 0.36, w * 0.36) - w / 2;
  else desiredX += g.frameX;
  desiredY += g.frameY;

  // Whoever is throwing at a hero on a ledge must be seen doing it
  if (!launch && g.enemies.some((e) => e.act === "hurl" && e.hp > 0 && Math.abs(e.x - x) < w * 0.6)) g.throwAt = g.time;
  // One slow dip for the whole exchange, not one for every stone
  g.throwDip += ((g.time - g.throwAt < 1.7 ? h * 0.15 : 0) - g.throwDip) * (g.cameraCut ? 1 : ease(3));
  desiredY += g.throwDip;
  // The giant stands taller than the room: tip the eye up while it is out
  const tall = keeper?.giant || g.enemies.some((e) => e.kind === "demon" && e.act === "dying" && e.phase > 2 && e.clock < 1);
  g.giantLift += ((tall ? h * 0.15 : 0) - g.giantLift) * (g.cameraCut ? 1 : ease(2.2));
  desiredY -= g.giantLift;

  if (chase && !launch) {
    const threat = g.abyssActive ? g.abyssY : g.venomY;
    if (threat - y < h * 0.42) {
      desiredY = Math.max(desiredY, Math.min(threat - h + 74, y - h * 0.44));
    }
  }

  const blendX = g.cameraCut ? 1 : ease(entering ? 5 : g.claw || g.dash ? 15 : keeper ? 6 : 10);
  const blendY = g.cameraCut ? 1 : ease(launch || falling ? 14 : 10);
  g.cameraCut = false;
  const nextX = g.camX + (desiredX - g.camX) * blendX;
  const nextY = g.camY + (desiredY - g.camY) * blendY;
  // Keep a safety margin even during a spring reversal, resize or long frame.
  // Against a wall the player may stand nearer the edge: there is nothing past it.
  const far = g.frameX < -20 || keeper ? 0.93 : 0.78;
  const near = leaving ? -0.4 : g.frameX > 20 || keeper ? 0.07 : 0.22;
  g.camX = clamp(clamp(nextX, x - w * far, x - w * near), 0, Math.max(0, WORLD_W - w));
  g.camY = clamp(clamp(nextY, y - h * 0.79, y - h * 0.31), -100, Math.max(0, WORLD_H - h));
}

export type DrawPrefs = {
  shake?: number;
  flash?: number;
  dangerCues?: boolean;
  useKey?: string;
};

export function draw(
  c: Pen, g: Run, art: CampaignArt, w: number, h: number, reduce: boolean, elapsed: number, alpha = 1, prefs?: DrawPrefs,
) {
  const a = art.forRun(g);
  if (g.tale?.scene.kind === "talk") {
    const group = conversation(g, g.tale);
    // Keep feet above the text. A narrow viewport must still fit the whole group.
    const zoom = Math.min(1.36, w / group.width, h * 0.46 / group.height);
    const { camX, camY } = g;
    g.camX = group.center - w / (2 * zoom);
    g.camY = group.floor - h * 0.53 / zoom;
    c.save();
    try {
      c.scale(zoom, zoom);
      paint(c, g, a, w / zoom, h / zoom, reduce, elapsed, 1, prefs);
    } finally {
      c.restore();
      g.camX = camX;
      g.camY = camY;
    }
    return;
  }
  // On portrait screens leave room for the coat, both hands and the player.
  // Widen during the entrance, then hold the same scale throughout the duel.
  const duel = g.activeArena?.id === "clash" && g.enemies.some(e => e.kind === "teach");
  const target = duel ? Math.max(0, 560 - w) : 0;
  const blend = reduce || g.cameraCut ? 1 : 1 - Math.exp(-elapsed * 7);
  g.duelWidth += (target - g.duelWidth) * blend;
  const scale = w / (w + (g.duelWidth > 0.5 ? g.duelWidth : 0));
  if (scale < 1) {
    c.save();
    c.scale(scale, scale);
  }
  g.between(alpha, () => paint(c, g, a, w / scale, h / scale, reduce, elapsed, alpha, prefs));
  if (scale < 1) c.restore();
}

type CamFeel = { trauma: number; kickX: number; kickY: number; kickAge: number; prevKickX: number; prevKickY: number };
const camFeels = new WeakMap<Run, CamFeel>();
const KICK_RETURN = 0.13;

function smoothNoise(t: number, seed: number) {
  const i = Math.floor(t), u = t - i;
  const s = u * u * u * (u * (u * 6 - 15) + 10);
  return (hash(i, seed) * (1 - s) + hash(i + 1, seed) * s) * 2 - 1;
}

/** Capped trauma shake on smooth noise, subtle rotation on heavy impacts, and a 7 px directional kick. */
function cameraOffset(g: Run, elapsed: number, reduce: boolean, talk: boolean, cut: boolean, shakeScale = 1) {
  let f = camFeels.get(g);
  if (!f) camFeels.set(g, (f = { trauma: 0, kickX: 0, kickY: 0, kickAge: KICK_RETURN, prevKickX: 0, prevKickY: 0 }));
  const scale = clamp(shakeScale, 0, 1);
  if (reduce || talk || cut || scale <= 0) {
    f.trauma = 0;
    f.kickAge = KICK_RETURN;
    f.prevKickX = g.kickX;
    f.prevKickY = g.kickY;
    return [0, 0, 0] as const;
  }
  const dt = clamp(elapsed, 0, 0.05);
  f.trauma = g.trauma > f.trauma
    ? Math.min(1, g.trauma)
    : f.trauma + (g.trauma - f.trauma) * (1 - Math.exp(-6.5 * dt));
  if (f.trauma < 0.004 && g.trauma <= 0) f.trauma = 0;

  const mag = Math.hypot(g.kickX, g.kickY);
  const prevMag = Math.hypot(f.prevKickX, f.prevKickY);
  const flipped = mag > 0.2 && prevMag > 0.2 && g.kickX * f.prevKickX + g.kickY * f.prevKickY < 0;
  if (mag > 0.2 && (mag > prevMag + 0.15 || flipped)) {
    const push = Math.min(7, mag);
    f.kickX = (g.kickX / mag) * push;
    f.kickY = (g.kickY / mag) * push;
    f.kickAge = 0;
  } else {
    f.kickAge = Math.min(KICK_RETURN, f.kickAge + dt);
  }
  f.prevKickX = g.kickX;
  f.prevKickY = g.kickY;

  const amp = Math.min(7.5, Math.pow(f.trauma, 1.38) * 8.2);
  let sx = (smoothNoise(g.clock * 22, 17) * 0.72 + smoothNoise(g.clock * 46, 53) * 0.28) * amp;
  let sy = (smoothNoise(g.clock * 22, 89) * 0.72 + smoothNoise(g.clock * 46, 131) * 0.28) * amp;
  const sm = Math.hypot(sx, sy);
  if (sm > 7.5) {
    sx = (sx / sm) * 7.5;
    sy = (sy / sm) * 7.5;
  }
  const rot = f.trauma > 0.55 ? smoothNoise(g.clock * 19, 211) * ((f.trauma - 0.55) / 0.45) * 0.006 : 0;
  const k = f.kickAge < KICK_RETURN ? (1 - f.kickAge / KICK_RETURN) ** 2 : 0;
  return [(-f.kickX * k + sx) * scale, (-f.kickY * k + sy) * scale, rot * scale] as const;
}

function paint(c: Pen, g: Run, a: Art, w: number, h: number, reduce: boolean, elapsed: number, alpha: number, prefs?: DrawPrefs) {
  const shakeScale = prefs?.shake ?? 1;
  const flashScale = prefs?.flash ?? 1;
  const dangerCues = prefs?.dangerCues ?? true;
  const useKey = prefs?.useKey ?? "R";
  enterRoom(g.tale?.scene.kind === "paint" ? undefined : g.zone.biome);
  if (g.tale?.scene.kind === "paint") {
    awaitFoes(c, g);
    return drawPainting(c, g, a, g.tale, w, h, reduce);
  }
  const talk = g.tale?.scene.kind === "talk" ? g.tale : undefined;
  const group = talk && conversation(g, talk);
  const t = reduce ? 0 : g.time + g.taleTime;
  const x = g.previousX + (g.x - g.previousX) * alpha;
  const y = g.previousY + (g.y - g.previousY) * alpha;
  const cut = g.cameraCut;
  if (!talk) followCamera(g, w, h, reduce, elapsed, x, y);
  landscape(c, g, a, w, h, t, elapsed, reduce);

  c.save();
  const [ox, oy, rot] = cameraOffset(g, elapsed, reduce, Boolean(talk), cut, shakeScale);
  const viewX = g.camX - ox, viewY = g.camY - oy;
  if (rot !== 0) {
    c.translate(w / 2, h / 2);
    c.rotate(rot);
    c.translate(-w / 2, -h / 2);
  }
  c.translate(-viewX, -viewY);

  const vx1 = g.camX - 240;
  const vx2 = g.camX + w + 240;
  const vy1 = g.camY - 240;
  const vy2 = g.camY + h + 240;
  // Bodies keep breathing under reduced motion. Only flashes, shakes and drifts stop.
  stageFoes(c, g, a.keepers, [vx1, vy1, vx2, vy2], g.time, reduce, flashScale);

  // 1. Interior atmospheric vaulted chambers & recessed background landmarks (light shafts, pillars, gears, gibbets)
  drawWorldScenery(c, g, w, h, t, reduce);
  drawZoneSeamFrames(c, vx1, vx2, vy1, vy2);
  for (const lm of world.landmarks) {
    if (lm.layer !== "back") continue;
    if (lm.x + lm.w + 140 < vx1 || lm.x - 140 > vx2 || lm.y + lm.h + 140 < vy1 || lm.y - (lm.chainH ?? 0) - 140 > vy2)
      continue;
    drawLandmark(c, lm, t, reduce);
  }
  for (const lm of world.landmarks) {
    if (lm.layer !== "mid") continue;
    if (lm.x + lm.w + 140 < vx1 || lm.x - 140 > vx2 || lm.y + lm.h + 140 < vy1 || lm.y - 140 > vy2) continue;
    drawLandmark(c, lm, t, reduce);
  }

  for (const s of world.supports) {
    let sy1 = s.y1, sy2 = s.y2, sx0 = s.x, sx1 = s.x;
    if (s.kind === "chain") {
      const plan = chainPlans.get(s);
      if (!plan || plan.kind === "skip") continue;
      if (plan.kind === "chain") { sx0 = sx1 = plan.x; sy1 = plan.y1; sy2 = plan.y2; }
      else if (plan.kind === "stanchion") { sx0 = sx1 = plan.x; sy1 = plan.y1; sy2 = plan.y2; }
      else if (plan.kind === "ringPost") { sx0 = sx1 = plan.x; sy1 = plan.topY; sy2 = plan.floorY; }
      else if (plan.kind === "wallArm") { sx0 = Math.min(plan.x, plan.wallX); sx1 = Math.max(plan.x, plan.wallX); sy1 = plan.armY - 24; sy2 = Math.max(plan.y2, plan.armY + 80); }
    } else if (s.kind === "pillar") {
      const pm = pillarMetas.get(s);
      if (pm) sy2 = pm.botY;
    } else if (s.kind === "bracket") {
      const bm = bracketMetas.get(s);
      if (bm) { sx0 = Math.min(s.x, bm.wallX); sx1 = Math.max(s.x, bm.wallX); sy2 = s.y1 + 140; }
    }
    if (sx1 + 120 < vx1 || sx0 - 120 > vx2 || sy2 + 80 < vy1 || sy1 - 40 > vy2) continue;
    drawSupport(c, s);
  }
  drawLifeBehind(c, g, w, h, t, elapsed, reduce);
  if (!g.zone.openSky) drawAir(c, g.camX, g.camY, w, h, g.zone.biome);

  // 2. Hand-Inked Hazards (Thorny Brambles, Molten Magma, Glacial Spears, Clawline Rings, Void Orbs, Updrafts, Silk-Soar, Boulders, Sawblades, Retracting Spikes, Watch snails & Springs)
  for (const hz of world.hazards) {
    if (hz.type === "spring") continue;
    const minX = Math.min(hz.x, hz.x2 ?? hz.x);
    const maxX = Math.max(hz.x + (hz.w ?? 60), (hz.x2 ?? hz.x) + 60);
    if (hz.need && !g.has(hz.need)) continue;
    const minY = Math.min(hz.y, hz.y2 ?? hz.y);
    const maxY = Math.max(hz.y, hz.y2 ?? hz.y);
    const isSpan = hz.type === "lava" || hz.type === "spikes" || hz.type === "ice-pit" || hz.type === "abyss";
    const padX = hz.type === "saw" ? (hz.r ?? 28) + 40 : Math.max(80, (hz.w ?? 120) * 0.65);
    const leftX = isSpan ? minX - 40 : hz.type === "retract" ? hz.x - 24 : minX - padX;
    const rightX = isSpan ? maxX + 40 : hz.type === "retract" ? hz.x + (hz.w ?? 80) + 24 : maxX + padX;
    const topY =
      hz.type === "updraft" || hz.type === "soar"
        ? minY - hz.h - 40
        : hz.type === "icicle"
          ? minY - 420
          : hz.type === "saw"
            ? minY - (hz.r ?? 28) - 40
            : minY - 160;
    const botY =
      hz.type === "updraft" || hz.type === "soar"
        ? maxY + 40
        : hz.type === "saw"
          ? maxY + (hz.r ?? 28) + 40
          : maxY + hz.h + 120;
    if (rightX < vx1 || leftX > vx2 || botY < vy1 || topY > vy2) continue;
    const phase = g.hazardPhase(hz);
    const pulse =
      hz.type === "orb"
        ? (g.orbPulses.get(`orb:${hz.x}:${hz.y}`) ?? 0)
        : hz.type === "watchSnail"
          ? (g.snailPulses.get(`wm:${hz.x}:${hz.y}`) ?? 0)
          : 0;
    let topClip: number | undefined;
    if (hz.type === "updraft" || hz.type === "soar") {
      const halfW = (hz.w ?? 140) * 0.45;
      const rawTop = hz.y - hz.h;
      let cap = rawTop;
      for (const s of world.solids) {
        if (s.bedrock || !g.solidActive(s)) continue;
        if (s.x < hz.x + halfW && s.x + s.w > hz.x - halfW && s.y + s.h < hz.y && s.y + s.h > cap) {
          cap = s.y + s.h;
        }
      }
      if (cap > rawTop) topClip = cap;
    }
    const paintHazard = () =>
      hz.type === "watchSnail"
        ? drawWatchSnail(c, hz, g.time, reduce, pulse)
        : drawHazard(c, hz, g.time, reduce, phase, pulse, topClip);
    const jolt = g.jolts.get(`${HIT_KEY[hz.type] ?? ""}:${hz.x}:${hz.y}`);
    if (jolt) {
      // Struck things are knocked the way they were hit, then swing to rest
      const u = jolt.life / JOLT;
      const swing = reduce ? 0 : Math.cos((1 - u) * 17) * u * u * 17;
      const at = hazardPos(hz, g.time);
      c.save();
      if (hz.type !== "spikes" && hz.type !== "ice-pit") c.translate(jolt.dx * swing, jolt.dy * swing);
      paintHazard();
      if (hz.type === "ring" || hz.type === "watchSnail" || hz.type === "saw" || hz.type === "orb") {
        drawHazardHit(c, at.x, at.y, u, reduce);
      }
      c.restore();
    } else paintHazard();
    // The source glints just before it fires
    const lead = hz.type === "icicle" ? 0.48 - phase : hz.type === "boulder" ? 0.42 - phase : -1;
    if (lead > 0 && lead < 0.25) {
      const gy = hz.type === "icicle" ? hz.y - 300 : hz.y + 12;
      drawGlint(c, hz.x, gy, 6 + (1 - lead / 0.25) * 13, "#ff8a39");
    }
  }

  // 3. Solid Carved Bedrock & Gated Bulkheads (Deepest Foreground Silhouette!)
  syncWalls(g.solidActive);
  const rockScale = c.getTransform().a;
  drawRock(c, g.camX, g.camY, w, h, rockScale);
  // Foreground lava basin curbs drawn after rock so flanking solid walls never overwrite containment rims.
  for (const hz of world.hazards) {
    if (hz.type !== "lava") continue;
    if (hz.x + (hz.w ?? 100) + 40 < vx1 || hz.x - 40 > vx2 || hz.y + hz.h + 40 < vy1 || hz.y - 60 > vy2) continue;
    drawLavaCurbs(c, hz);
  }
  drawLife(c, g, w, h, t, elapsed, reduce);
  // 3b. Recessed iron floor-slot housings drawn flush on top of floor rock for floor-level sawblades.
  {
    const thSlot = BIOME_THEME[g.zone.biome];
    const slotPal = ironPalette(thSlot.deep, thSlot.stone, thSlot.mid);
    for (const fs of floorSlotSaws) {
      if (fs.rx + 40 < vx1 || fs.lx - 40 > vx2 || fs.floorY + 30 < vy1 || fs.floorY - 30 > vy2) continue;
      drawFloorSlotHousing(c, fs.lx, fs.rx, fs.floorY, slotPal);
    }
  }
  if (g.zone.openSky) {
    // Let the shallow loading slip stay visible all the way to its floor.
    const tide = SEA_Y + (g.zone.id === "dock" ? 108 : 82);
    flow(c, "sea", { left: g.camX - 16, right: g.camX + w + 16, y: tide, bottom: tide + 400, t, scale: 0.52, strip: 14 });
  }
  // Labels wait until the player is within 95 px of the prop so rooms stay clean in traversal.
  const close = (ax: number, ay: number, reach = 95) => clamp((reach - Math.hypot(ax - x, (ay - (y - 32)) * 1.15)) / 30, 0, 1);
  const label = (text: string, px: number, py: number, color = gold, size = 14, reach = 95, ax = px, ay = py) => {
    if (talk) return;
    const alpha = close(ax, ay, Math.min(reach, 95));
    if (!alpha) return;
    c.globalAlpha = alpha;
    caption(c, text, px, py, color, size);
    c.globalAlpha = 1;
  };
  for (const s of world.solids) {
    if (s.bedrock) continue;
    if (s.x + s.w + 80 < vx1 || s.x - 80 > vx2 || s.y + s.h + s.w / 2 < vy1 || s.y - 60 > vy2) continue;
    const shut = g.solidActive(s);
    if (s.closedWhen) {
      if (shut) drawBedrockSolid(c, s, g.camX, g.camY);
      continue;
    }
    drawBarrier(c, s, shut, g.chips.get(s.id ?? "") ?? 0, t, elapsed, g.has("Buggy"));
    if (shut && (s.openWhen || s.breakBy === "smash") && s.label && !g.activeArena)
      label(s.label, s.x + s.w / 2, s.w > s.h ? s.y - 16 : s.y - 48, "#ffcf9c", 13, 95, clamp(x, s.x, s.x + s.w), clamp(y - 32, s.y, s.y + s.h));
  }
  if (g.activeArena)
    for (const d of g.activeArena.doors)
      drawArenaGate(c, { x: d.x - 10, y: d.y, w: 52, h: d.h, biome: g.zone.biome }, g.time - g.arenaAt, t);

  // 4. Sculpted Cohesive Solid Platforms (Arch Bridges, Cantilevers, Rock Outcrops, Trusses, Crystal Shelves, Shrines, Moving Ferries & Flip-Platforms)
  for (const p of g.platforms) {
    if ((p.unlock && !g.has(p.unlock))) continue;
    const pLeft = p.motionX ? Math.min(p.x, p.motionX.base - p.motionX.range - 24) : p.x;
    const pRight = p.motionX ? Math.max(p.x + p.w, p.motionX.base + p.motionX.range + p.w + 24) : p.x + p.w;
    if (pRight < vx1 || pLeft > vx2 || p.y + 80 < vy1 || p.y - 280 > vy2) continue;
    drawSculptedPlatform(c, p, g.zone.biome, g.time, g.phase3, reduce);
  }

  for (const k of world.checks) {
    if (k.w > 420 || k.x + k.w < vx1 || k.x > vx2 || k.y < vy1 || k.y > vy2) continue;
    const active = g.ledge.y === k.y && g.ledge.x >= k.x && g.ledge.x <= k.x + k.w;
    anchor(c, k.x + k.w / 2, k.y, active, t);
  }

  // 4b. Grounded Foreground Accents (Hanging Wrought-Iron Lanterns, Braziers, Ice Spires, Harbor Lamps)
  for (const lm of world.landmarks) {
    if (lm.layer !== "accent") continue;
    if (lm.x + lm.w + 160 < vx1 || lm.x - 160 > vx2 || lm.y + lm.h + 160 < vy1 || lm.y - (lm.chainH ?? 0) - 160 > vy2)
      continue;
    drawLandmark(c, lm, t, reduce);
  }

  // Springs stand in front of whatever is behind them.
  for (const hz of springs) {
    if (hz.x < vx1 || hz.x > vx2 || hz.y < vy1 || hz.y > vy2) continue;
    drawHazard(c, hz, g.time, reduce, 0, g.springPulses.get(`sp:${hz.x}:${hz.y}`));
  }

  // 5. Iron waymarkers. The arrow reads from afar, the words only up close.
  const signTh = BIOME_THEME[g.zone.biome];
  const signPal = ironPalette(signTh.deep, signTh.stone, signTh.mid);
  for (const sg of world.signs) {
    if (sg.x + 160 < vx1 || sg.x - 160 > vx2 || sg.y + 180 < vy1 || sg.y - 720 > vy2) continue;
    const color = sg.optional ? mint : gold;
    const arrow = sg.text.match(/[←→↑↓↗↖]/)?.[0] ?? "→";
    const words = sg.text.replace(/\s*[←→↑↓↗↖⚡]\s*/g, " ").trim();
    const dnRock = castRock(sg.x, sg.y + 8, 0, 1, 145);
    const platBelow = world.platforms.find(
      (p) => !p.motion && !p.motionX && sg.x >= p.x + 4 && sg.x <= p.x + p.w - 4 && p.y >= sg.y + 12 && p.y <= sg.y + 145,
    );
    const floorY = Math.min(dnRock < Infinity ? sg.y + 8 + dnRock : Infinity, platBelow ? platBelow.y : Infinity);
    if (floorY < Infinity) {
      const postH = floorY - sg.y;
      if (postH <= 88) {
        if (!gear(c, "post", sg.x, floorY + 2, 17, postH + 4)) drawSignPost(c, sg.x, sg.y + 2, floorY, signPal);
      } else {
        drawSignPost(c, sg.x, sg.y + 2, floorY, signPal);
      }
    } else {
      const diag = arrow === "↗" || arrow === "↖";
      const lx = sg.x - 16, rx = sg.x + 16;
      const barY = sg.y - (diag ? 20 : 16);
      const ovL = findOverhead(lx, barY, 700);
      const ovR = findOverhead(rx, barY, 700);
      const ovM = ovL ?? ovR ?? findOverhead(sg.x, barY, 700);
      if (ovM) {
        // Twin parallel bolted chains holding a forged iron hanger crossbar behind the sign.
        drawBoltedChain(c, lx, (ovL ?? ovM).y, barY, { pal: signPal, plate: true, shackle: true, alpha: 0.85 });
        drawBoltedChain(c, rx, (ovR ?? ovM).y, barY, { pal: signPal, plate: true, shackle: true, alpha: 0.85 });
        const bar = path((p) => poly(p, [[lx - 5, barY - 3], [rx + 5, barY - 3], [rx + 4, barY + 4], [lx - 4, barY + 4]]));
        fillCel(c, bar, signPal.body, 2, "", signPal.ink);
        const drop = path((p) => poly(p, [[sg.x - 4, barY + 2], [sg.x + 4, barY + 2], [sg.x + 3.5, sg.y + 2], [sg.x - 3.5, sg.y + 2]]));
        fillCel(c, drop, signPal.shade, 1.8, "", signPal.ink);
      } else {
        const side = findSideWall(sg.x, barY - 8, 300);
        if (side) {
          drawWallArm(c, side.wallX, sg.x, barY - 8, side.dir, signPal, false);
          drawBoltedChain(c, sg.x, barY - 4, sg.y - 10, { pal: signPal, plate: false, shackle: true, alpha: 0.88 });
        }
      }
    }
    c.save();
    c.translate(sg.x, sg.y);
    // Mirrored for the left, so the board is never upside down and stays lit from above
    if (arrow === "←" || arrow === "↖") c.scale(-1, 1);
    c.rotate({ "↑": -Math.PI / 2, "↓": Math.PI / 2, "↗": -Math.PI / 4, "↖": -Math.PI / 4 }[arrow] ?? 0);
    if (!gear(c, "board", 0, 13, 56, 26)) stamp(c, signBoardCel());
    stamp(c, signArrowCel(color));
    c.restore();
    if (!talk) {
      const alpha = signAlpha(x, y, sg.x, sg.y, sg.reach);
      if (alpha) {
        c.globalAlpha = alpha;
        caption(c, words, sg.x, sg.y - 46, color, 13);
        c.globalAlpha = 1;
      }
    }
  }

  // 6. Items (Den Den Mushi, Allies, Chests, Levers, Story, Hidden Meat/Haki)
  for (const it of world.items) {
    if (it.x + 100 < vx1 || it.x - 100 > vx2 || it.y + 60 < vy1 || it.y - 160 > vy2) continue;
    if (!g.activeItem(it)) {
      // A lever stays where it was thrown
      if (it.type === "switch" && g.has(it.id)) drawLever(c, it.x, it.y, true);
      continue;
    }
    const { x: ix, y: iy, type } = it;
    // Keep a checkpoint or a second copy of a guest out of the conversation.
    if (group && Math.abs(iy - group.floor) < 100 && (
      (type === "cell" && Math.abs(ix - group.center) < group.width / 2 + 55) ||
      group.actors.some(actor => actor.ally === it.id)
    )) continue;
    if (type === "cell") {
      drawRestSnail(c, a.restSnail, ix, iy, t, Math.hypot(x - ix, y - iy), g.cell === it.id, reduce);
    } else if (it.id === "Flame") {
      drawCardPickup(c, a.vivre, t, ix, iy);
      label(it.label, ix, iy - 102, gold, 14, 95, ix, iy - 28);
    } else if (type === "ally" || it.id === "Ivankov") {
      drawCaptive(c, g, it.id as Ally, ix, iy, reduce, type === "ally" ? () => sprite(c, a, "cage", ix - 46, iy - 130, 92, 132) : undefined);
      label(it.label, ix, iy - 140, gold, 14, 95, ix, iy - 36);
    } else if (type === "boon") {
      // It drops out of the air where the keeper fell, bounces once and waits to be picked up
      const u = clamp((g.time - g.boonAt) / 0.7, 0, 1);
      const drop = g.boonAt > 0 && u < 1 ? (u < 0.6 ? 190 * (1 - (u / 0.6) ** 2) : 34 * Math.sin(((u - 0.6) / 0.4) * Math.PI)) : 0;
      const hy = iy - 40 - drop + Math.sin(t * 2.4) * 5 * u;
      c.save();
      c.globalAlpha = 0.34;
      c.fillStyle = "#ffe39c";
      c.beginPath();
      c.moveTo(ix - 12, iy - 210);
      c.lineTo(ix + 12, iy - 210);
      c.lineTo(ix + 28, iy);
      c.lineTo(ix - 28, iy);
      c.closePath();
      c.fill();
      c.restore();
      drawBoon(c, ix, hy, 18, t, reduce);
      label(it.label, ix, iy - 92, gold, 15, 95, ix, iy - 32);
    } else if (type === "chest") {
      drawTreasure(c, a.treasure, ix, iy, 0, t);
      label(it.label, ix, iy - 58, gold, 13, 95, ix, iy - 20);
    } else if (type === "crate") {
      sprite(c, a, "dockCrates", ix - 44, iy - 68, 88, 69);
    } else if (type === "switch") {
      drawLever(c, ix, iy, false);
      label(it.label, ix, iy - 80, gold, 13.5, 95, ix, iy - 20);
    } else {
      const ft12 = reduce ? 0 : Math.floor(t * 12) / 12;
      const bob = Math.sin(ft12 * 3) * 4;
      // Grounded flat cel contact shadow beneath pickup
      c.save();
      c.globalAlpha = 0.56;
      c.fillStyle = "#090612";
      c.beginPath();
      c.ellipse(ix, iy - 1, 18 - bob * 0.4, 3.6, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
      if (it.id.startsWith("meat")) {
        c.save();
        c.translate(ix, iy - 27 + bob);
        stamp(c, meatPickupCel(g.zone.biome));
        c.restore();
      } else {
        sprite(c, a, "gem", ix - 24, iy - 50 + bob, 48, 46);
      }
      label(it.label, ix, iy - 58, gold, 13, 95, ix, iy - 24);
    }
  }
  if (g.tales) for (const m of inkMarks) if (m.x > vx1 && m.x < vx2 && m.y > vy1 && m.y - 90 < vy2) drawInkMark(c, m.x, m.y, t, g.has("ink:" + m.id));
  if (!talk) {
    drawCamps(c, g, world.cells.map((k) => k.item), reduce);
    drawFreed(c, g, reduce, (x, y) => sprite(c, a, "cage", x - 46, y - 130, 92, 132));
  }
  if (!talk && g.bypass) caption(c, `← Bon Clay Hatch (Press ${useKey})`, world.metrics.bypassX - 40, g.liftY - 82, mint, 15);

  // 7. Enemies, Bosses, Sleeping/Chasing Sphinx, Bolts, Grapple & Hero
  drawImpactsBehind(c, g, x, y, reduce);
  drawFoes(c, g, a.keepers, t, reduce, alpha, dangerCues, flashScale);
  if (g.zone.id === "roost") {
    const rs = world.metrics.roostSphinx;
    drawSphinx(c, rs.x, rs.y);
  }
  if (g.sphinxActive) {
    // Where the floor is gone, loose stones bear the beast and drop away behind it
    const fy = g.sphinxY, ground = trailAt(g.sphinxS);
    if (!ground.falls && !ground.leaps)
      for (let bx = Math.floor((g.sphinxX - 150) / 60) * 60; bx < g.sphinxX + 170; bx += 60) {
        if (rockAt(Math.floor((bx + 30) / TILE), Math.floor((fy + 10) / TILE))) continue;
        const near = clamp(((bx - g.sphinxX) * -ground.dir) / -110, 0, 1) ** 2 * 7;
        box(c, bx + 2, fy + near * 9, 56, 20, "#0a1416");
        box(c, bx + 2, fy + near * 9, 56, 3, "#24474a");
      }
    drawSphinx(c, g.sphinxX, fy);
  }
  for (const b of g.bolts) drawShot(c, g, b, t, reduce);
  drawJudgment(c, g, t, reduce);
  drawClawline(c, g, t, reduce, dangerCues);
  // The rising magma stays behind the hero, so the next ledge is never hidden
  if (g.abyssActive) for (const q of g.surges) drawSurge(c, q, g.abyssY, g.time, true);
  drawAbyssRise(c, g, w, t, reduce);
  if (!talk && !g.ending) drawFootingDust(c, g, x, y, reduce);
  c.save();
  c.translate(x - g.x, y - g.y);
  if (!talk && g.fresh > 0) drawFreshTick(c, g.x, g.y, g.fresh, reduce);
  shipAlongside(c, g, a, w, t, reduce);
  if (group && talk) {
    box(c, g.camX, g.camY, w, h, "#03071538");
    drawParticipants(c, group, talk, a.phone, reduce);
    c.translate(group.heroX - g.x, group.floor - g.y);
    drawListeningHero(c, g, a, reduce ? 0 : talk.total, group.facing);
  } else drawHero(c, g, a, t, reduce, flashScale);
  c.restore();


  // Rising Purple Venom Mist inside Lockdown Shaft!
  if (g.venomActive) {
    const m = world.metrics;
    for (const q of g.surges) drawSurge(c, q, g.venomY, g.time, false);
    flow(c, "venom", {
      left: Math.max(m.shaftLeftX, g.camX - 20), right: Math.min(m.shaftLeftX + m.shaftWidth, g.camX + w + 20),
      y: g.venomY, bottom: g.venomY + 960, t, scale: 0.62, strip: 14,
    });
  }

  drawImpactsFront(c, g, x, y, reduce);
  if (!talk && !g.activeArena) drawCorners(c, g.camX, g.camY, w, h, x, y);
  c.restore();

  if (g.veil > 0) {
    c.save();
    c.globalAlpha = g.veil * g.veil * (3 - 2 * g.veil);
    c.fillStyle = "#050309";
    c.fillRect(0, 0, w, h);
    c.restore();
  }
  if (g.zone.id === "dock") {
    drawLight(
      c, g,
      group && talk ? group.heroX : x,
      group && talk ? group.floor : y,
      viewX, viewY, w, h, t, reduce, true,
    );
    nearPier(c, g.camX, g.camY, w, h, t);
    drawForegroundFrame(c, g.zone, g.camX, g.camY, w, h);
  } else {
    drawForegroundFrame(c, g.zone, g.camX, g.camY, w, h);
    drawLight(
      c, g,
      group && talk ? group.heroX : x,
      group && talk ? group.floor : y,
      viewX, viewY, w, h, t, reduce, true,
    );
  }
  warmAhead(g.zone, g.camX, g.camY, w, h, rockScale, g.veil);

  if (g.dying) {
    // The dark closes in on him, and whoever did it is still there to be seen
    const u = clamp(1 - g.dying / DYING, 0, 1), end = clamp((u - 0.62) / 0.38, 0, 1);
    const px = x - g.camX, py = y - 34 - g.camY, far = Math.hypot(w, h);
    const shade = c.createRadialGradient(px, py, 40 + 90 * (1 - u), px, py, Math.max(180, far * (0.9 - 0.62 * u)));
    shade.addColorStop(0, `rgba(8,4,14,${end.toFixed(3)})`);
    shade.addColorStop(1, `rgba(8,4,14,${Math.min(1, 0.35 + u * 0.75).toFixed(3)})`);
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  }

  if (g.poisoned) venomEdge(c, w, h, reduce ? 0 : t);
  // Palette-consistent dark-crimson edge flash on damage and soft low-HP pulse (disabled under reduced motion)
  if (!reduce && !g.dying) {
    if (g.hurt > 0.08) {
      const a = Math.min(0.24, ((g.hurt - 0.08) / 0.14) * 0.24);
      const edge = c.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.55);
      edge.addColorStop(0, "rgba(42,8,18,0)");
      edge.addColorStop(1, `rgba(124,22,36,${a.toFixed(3)})`);
      c.fillStyle = edge;
      c.fillRect(0, 0, w, h);
    } else if (g.hp > 0 && g.hp <= 1 && !talk) {
      const pulse = 0.05 + 0.09 * Math.max(0, Math.sin(t * Math.PI * 2)) ** 2;
      const edge = c.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.38, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.56);
      edge.addColorStop(0, "rgba(38,8,16,0)");
      edge.addColorStop(1, `rgba(116,20,34,${pulse.toFixed(3)})`);
      c.fillStyle = edge;
      c.fillRect(0, 0, w, h);
    }
  }
}
