import { drawCardPickup, drawTreasure, drawRestSnail, loadStoryProps } from "./storyProps";
import { drawWatchSnail } from "./snailArt";
import { enterRoom } from "./ink";
import { loadPrisonArt, pool, sprite } from "../prisonArt";
import { loadHero } from "../gearFive";
import { drawCaptive, drawCrewAboard, drawCamps, drawFreed, type Ally } from "./allyArt";
import { drawShip, loadShipArt, moor, sceneTime, swell } from "./shipArt";
import { conversation, drawParticipants } from "./conversation";
import { dot, type Pen } from "../cel";
import {
  BIOME_THEME,
  column,
  drawBedrockSolid,
  drawCathedralBackdropArchRow,
  drawHazard,
  drawIronChain,
  drawLandmark,
  drawSculptedPlatform,
} from "./architecture";
import { COLS, depthAtY, hazardPos, ROWS, SEA_Y, springs, TILE, world, WORLD_H, WORLD_W } from "./world";
import { drawBackdrop, drawGlint, drawAir, drawHeroLight, drawVignette } from "./atmosphere";
import { drawArenaGate, drawBarrier } from "./barriers";
import { drawInkMark } from "./taleArt";
import { loadCast } from "./filmArt";
import { drawPainting, preparePlate } from "./cinema";
import { inkMarks } from "./tale";
import { drawForeground, drawLife, drawLifeBehind } from "./life";
import { loadFrames } from "./frameArt";
import { flow } from "./liquid";
import { ABYSS_FLOOR, trailAt } from "./escapes";
import { awaitFoes, drawFoes, drawJudgment, drawSphinx, drawSurge, stageFoes } from "./foeArt";
import { drawHero, drawListeningHero, drawHeroAboard, drawRings, drawSparks, drawBoon } from "./heroArt";
import { drawShot } from "./shotArt";
import { drawRock, drawSupport, syncWalls } from "./rock";
import { Run, clamp, HIT_KEY, JOLT, SPARK, DYING } from "./run";

export function loadArt() {
  preparePlate("prison");
  loadFrames();
  const depths = new Image();
  depths.src = "/arcade/escape/depths.webp";
  const classic = { ...loadPrisonArt(true), ...loadStoryProps(), navy: loadShipArt(), depths };
  let awakened: typeof classic | undefined;
  loadCast(false);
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
function caption(c: Pen, text: string, x: number, y: number, color = gold, size = 14) {
  c.font = "800 " + size + "px system-ui";
  c.textAlign = "center";
  c.lineJoin = "round";
  c.lineWidth = 4;
  c.strokeStyle = ink;
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}

function drawSiren(c: Pen, x: number, y: number, t: number, reduce: boolean) {
  const pulse = reduce ? 0.65 : 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(t * 4.8 + y * 0.015), 2);
  box(c, x - 14, y - 10, 28, 22, "#130b16");
  box(c, x - 11, y - 7, 22, 16, "#2d1422");
  c.save();
  c.globalAlpha = 0.45 + 0.55 * pulse;
  dot(c, x, y + 1, 6.5, "#ff424e");
  pool(c, x, y + 1, 74, 74, "#ff2c3e48");
  c.restore();
  if (!reduce) {
    c.save();
    c.translate(x, y + 1);
    c.rotate(t * 2.1 + y * 0.01);
    c.fillStyle = `rgba(255,70,84,${(0.1 * pulse).toFixed(2)})`;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(148, -24);
    c.lineTo(148, 24);
    c.closePath();
    c.fill();
    c.restore();
  }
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

function landscape(c: Pen, g: Run, a: Art, w: number, h: number, t: number, elapsed: number, reduce: boolean) {
  const th = BIOME_THEME[g.zone.biome];
  const biome = g.zone.biome;
  const inAbyss = biome === "eternal" || g.zone.id === "threshold" || g.zone.id === "throat" || g.zone.id === "bulkhead" || g.abyssActive;
  drawBackdrop(c, g.zone, a.depths, g.camX, g.camY, w, h, elapsed, g.time < 0.1);

  // Act II Red Alert atmospheric pulse + Gates of Justice closing doors & ship
  if (g.zone.floor >= 8) {
    box(c, 0, 0, w, h, "rgba(153,10,30," + (0.07 + 0.05 * Math.sin(t * 3)) + ")");
    if (g.zone.id === "gates") {
      const progress =
        g.ending ? clamp((g.ending - 2) * 0.42, 0, 0.83) : clamp(0.12 + (g.activeArena ? (g.time - g.arenaAt) / 110 : 0), 0, 0.7);
      for (const side of [1, -1]) {
        c.save();
        c.translate(w / 2 + ((side * w) / 2) * (1 - progress), 0);
        c.scale(side, 1);
        box(c, 0, 0, w, h, "#13172ab8");
        for (let i = 0; i < 6; i++) box(c, i * 88, 0, 13, h, "#435071");
        line(c, 0, 0, 0, h, gold, 4);
        c.restore();
      }
      // The captured warship lies just past the pier, and takes everyone away at the end
      c.save();
      c.translate(-g.camX, -g.camY);
      if (sceneTime(g) < 0.7) navyShip(c, g, a, w, t, reduce);
      c.restore();
    }
  }

  // Drifting atmospheric motes / embers / ash / snow / rain
  const rain = g.zone.id === "gates";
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

/** Ivankov's theater: folded curtains, a gilded pelmet and one warm spotlight. */
function drawStage(c: Pen, x: number, y: number, w: number, h: number) {
  const back = c.createLinearGradient(0, y, 0, y + h);
  back.addColorStop(0, "#1a0a1c");
  back.addColorStop(1, "#4a1a3c");
  c.fillStyle = back;
  c.fillRect(x, y, w, h);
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
      c.fillStyle = i % 2 ? "#7c1f4c" : "#5a1539";
      c.fill();
    }
    box(c, edge - (side < 0 ? 0 : 47), y + h * 0.61, 47, 5, gold);
  }
  for (let i = 0; i < 8; i++) {
    const sx = x + (i * w) / 8;
    c.beginPath();
    c.moveTo(sx, y);
    c.quadraticCurveTo(sx + w / 16, y + 74, sx + w / 8, y);
    c.fillStyle = i % 2 ? "#8f2657" : "#73193f";
    c.fill();
    c.strokeStyle = "#e8b45c";
    c.lineWidth = 2.5;
    c.stroke();
  }
  box(c, x - 14, y - 12, w + 28, 16, "#1b0b18");
  box(c, x - 14, y - 12, w + 28, 3, gold);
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
      // Calm Belt harbor waters below pier + Sealed Act II Exit grate overhead!
      const waves = c.createLinearGradient(0, SEA_Y + 40, 0, SEA_Y + 200);
      waves.addColorStop(0, "#1f4a61");
      waves.addColorStop(1, "#061528");
      c.fillStyle = waves;
      c.fillRect(40, SEA_Y + 40, 1480, 160);
      drawIronChain(c, 520, 0, 145, 0.85);
      drawIronChain(c, 680, 0, 145, 0.85);
      box(c, 495, 140, 210, 46, "#101420");
      box(c, 500, 144, 200, 38, "#202738");
      for (let gx = 514; gx < 692; gx += 18) line(c, gx, 146, gx, 180, "#0b0e18", 3);
      box(c, 495, 140, 210, 3, "#ff9b7a");
    } else if (z.id === "hub" || z.id === "block" || z.id === "pens" || z.id === "baked" || z.id === "lock" || z.id === "vault") {
      // In the Deepest Cells the arcade stands on the ledges, never across the drop
      const spans = z.id === "vault" ? [[z.x + 40, 3940], [5020, z.x + z.w - 40]] : [[z.x + 40, z.x + z.w - 40]];
      for (const [from, to] of spans) {
        if (to < vx1 || from > vx2) continue;
        c.save();
        c.beginPath();
        c.rect(from, z.y, to - from, z.h);
        c.clip();
        drawCathedralBackdropArchRow(
          c, Math.max(from, vx1), Math.min(to, vx2),
          z.id === "vault" ? 17000 : z.y + z.h, Math.min(z.h, 460), th,
        );
        c.restore();
      }
    } else if (z.id === "magma") {
      // Glowing molten lava waterfall pouring straight down from Minotaurus Pit breach!
      const fx = 2980;
      column(c, fx, 124, 9200, 9840, ["#ff4a14", "#ff8a2a"]);
      for (let i = 0; i < 5; i++) {
        const drift = Math.sin(i * 2.4) * 18;
        const fall = ((reduce ? 0 : t * 150) + i * 137) % 600;
        c.globalAlpha = 0.55 * Math.sin((fall / 600) * Math.PI);
        line(c, fx + drift, 9240 + fall, fx + drift + 3, 9240 + Math.min(600, fall + 90), "#ffe08a", 5);
        c.globalAlpha = 1;
      }
      pool(c, fx, 9760, 220, 110, "#ff7e2955");
    } else if (z.id === "cauldron") {
      pool(c, 2980, 11380, 240, 140, "#c85eff38");
    } else if (z.id === "sanctuary") {
      // Warm Newkama Land festival cavern with glowing string lights & stage!
      pool(c, 1360, 14960, 440, 260, "#ff8bc428");
      drawStage(c, 1160, 14800, 400, 360);
      const bulbs = ["#ffe27a", "#ff82b8", "#7ef7e6", "#ffb05c"];
      for (let bx = 620; bx < 2280; bx += 64) {
        const by = 14680 + Math.sin((bx / 240) * Math.PI) * 30;
        dot(c, bx, by, 4, bulbs[Math.floor(bx / 64) % bulbs.length]);
        pool(c, bx, by, 28, 28, bulbs[Math.floor(bx / 64) % bulbs.length] + "3c");
      }
    } else if (z.id === "ace") {
      // Ace's stone cot, broken seastone chains & crimson chimney glow above!
      box(c, 5560, 17172, 136, 28, "#221a30");
      box(c, 5564, 17162, 128, 10, "#8c7d9e");
      drawIronChain(c, 6070, 16440, 640, 0.6);
      drawIronChain(c, 6170, 16440, 615, 0.6);
      pool(c, 7560, 16440, 520, 620, "#ff425c4c");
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
    } else if (z.id === "shaft" || z.id === "lift" || z.id === "riot" || z.id === "bulkhead") {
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

        // Industrial vertical ribs behind the ascent gauntlet
        const ribStart = Math.max(z.x, Math.floor(vx1 / 280) * 280);
        const ribEnd = Math.min(z.x + z.w, vx2);
        for (let rx = ribStart; rx <= ribEnd; rx += 280) {
          box(c, rx - 8, z.y, 16, z.h, "#120918aa");
          line(c, rx - 8, z.y, rx - 8, z.y + z.h, "#eb6f7a24", 1.5);
          if (rx > 7880 && rx < 9700) {
            line(c, rx + 7, z.y + 8, rx + 7, 1272, "#ffcf7618", 1.2);
          }
        }
        // Subtle riveted catwalk fascia & magma bounce light under the Ch.2 / Ch.3 divider shelf (y = 1280)
        box(c, 7840, 1320, 1880, 14, "#160718cc");
        line(c, 7840, 1324, 9720, 1324, "#ff683238", 2);
        // Blinding 0m golden surface light pouring straight down Stage 4 Silk-Soar aperture (7560..7800, 560..960)!
        const sealed = g.has("escaped:abyss");
        const sunPower = sealed ? 0.22 : reduce ? 0.92 : 0.88 + 0.12 * Math.sin(t * 2.4);
        column(c, 7680, 420, SEA_Y - 120, 1000, ["#ffce6210", "#ffe89270", "#fffad4c0"], sunPower);
        column(c, 7680, 200, SEA_Y - 120, 985, ["#ffe89430", "#fff2ba80", "#fffff0d8"], sunPower);

        if (!sealed) {
          pool(c, 7680, 960, 240, 86, "#ffe89668");
          for (let i = 0; i < 16; i++) {
            const mx = 7555 + ((i * 39) % 250) + Math.sin(t * 1.4 + i) * 10;
            const my = SEA_Y + ((i * 53 + (reduce ? 0 : t * 28)) % 400);
            dot(c, mx, my, 1.8 + (i % 2) * 0.8, "#fffbe0cc");
          }
        }
      } else if (z.id === "shaft") {
        // 1,600px-wide Lockdown Switchback hall with vertical ribs, sirens & diagonal sector direction stencils
        const ribStart = Math.max(z.x, Math.floor(vx1 / 400) * 400);
        const ribEnd = Math.min(z.x + z.w, vx2);
        for (let rx = ribStart; rx <= ribEnd; rx += 400) {
          box(c, rx - 12, z.y, 24, z.h, "#120811aa");
          line(c, rx - 12, z.y, rx - 12, z.y + z.h, "#eb6f7a22", 1.5);
          line(c, rx + 12, z.y, rx + 12, z.y + z.h, "#3d1c2b44", 1.5);
        }
        const sy0 = Math.max(z.y, Math.floor(vy1 / 260) * 260);
        const sy1 = Math.min(z.y + z.h, vy2);
        for (let sy = sy0; sy <= sy1; sy += 260) {
          box(c, z.x, sy, z.w, 12, "#150912bb");
          line(c, z.x, sy, z.x + z.w, sy, "#eb6f7a2c", 2);
          drawSiren(c, z.x + 38, sy + 76, t, reduce);
          drawSiren(c, z.x + z.w - 38, sy + 76, t, reduce);
          if (Math.round(sy / 260) % 2 === 0) {
            drawSiren(c, z.x + z.w / 2, sy + 76, t, reduce);
          }
        }
      } else {
        const sy0 = Math.max(z.y, Math.floor(vy1 / 260) * 260);
        const sy1 = Math.min(z.y + z.h, vy2);
        for (let sy = sy0; sy <= sy1; sy += 260) {
          box(c, z.x, sy, z.w, 12, "#150912bb");
          line(c, z.x, sy, z.x + z.w, sy, "#eb6f7a2c", 2);
          drawSiren(c, z.x + 38, sy + 76, t, reduce);
          drawSiren(c, z.x + z.w - 38, sy + 76, t, reduce);
        }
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

function drawParticles(c: Pen, g: Run) {
  for (const pt of g.particles) {
    const u = clamp(pt.life / pt.maxLife, 0, 1);
    const kind = pt.kind ?? "dust";
    c.save();
    c.globalAlpha = kind === "dust" ? u * 0.72 : u;
    if (kind === "spark") {
      const spd = Math.hypot(pt.vx, pt.vy) || 1;
      const nx = pt.vx / spd;
      const ny = pt.vy / spd;
      const len = Math.max(8, Math.min(24, spd * 0.055));
      line(c, pt.x - nx * len, pt.y - ny * len, pt.x + nx * 3, pt.y + ny * 3, pt.color, pt.size * 0.9);
      dot(c, pt.x, pt.y, pt.size * 0.45, "#fffbe8");
    } else if (kind === "silk") {
      const spd = Math.hypot(pt.vx, pt.vy) || 1;
      const nx = pt.vx / spd;
      const ny = pt.vy / spd;
      const len = Math.max(10, Math.min(28, spd * 0.075));
      c.strokeStyle = pt.color;
      c.lineWidth = Math.max(1.2, pt.size * 0.65 * u);
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(pt.x - nx * len, pt.y - ny * len);
      c.quadraticCurveTo(pt.x - ny * 4, pt.y + nx * 4, pt.x + nx * 2, pt.y + ny * 2);
      c.stroke();
    } else if (kind === "ember") {
      pool(c, pt.x, pt.y, pt.size * 4.5, pt.size * 4.5, pt.color + "55");
      dot(c, pt.x, pt.y, pt.size * (0.65 + 0.35 * u), pt.color);
      dot(c, pt.x, pt.y, pt.size * 0.35, "#fff4c8");
    } else if (kind === "ring") {
      c.strokeStyle = pt.color;
      c.lineWidth = 2.4 * u;
      c.beginPath();
      c.arc(pt.x, pt.y, pt.size * (1.8 - u), 0, Math.PI * 2);
      c.stroke();
    } else {
      dot(c, pt.x, pt.y, pt.size * (1.45 - 0.55 * u), pt.color);
    }
    c.restore();
  }
}

/** The star where a blow lands: a long ray along it, a short one across, a white heart. */
function drawClawline(c: Pen, g: Run, t: number, reduce: boolean) {
  // 1. Rotating diamond Clawline Target Reticle + faint horizontal sightline thread
  const tg = g.airClaw && g.clawCD <= 0 ? g.clawTarget : null;
  // Up close the claw needs no pointing out, and the mark would sit on the face you are reading
  if (tg && Math.hypot(tg.x - g.x, tg.y - g.y) > 230) {
    const col =
      tg.kind === "ring"
        ? "#ffe28a"
        : tg.kind === "orb"
          ? "#e2a8ff"
          : tg.kind === "watchSnail"
            ? "#fff2c6"
            : "#ff8070";
    const originY = g.y - 34;

    c.save();
    // Faint horizontal silk sightline thread aligned to the target
    c.strokeStyle = col + "38";
    c.lineWidth = 1.5;
    c.setLineDash([7, 9]);
    c.beginPath();
    c.moveTo(g.x, originY);
    c.lineTo(tg.x, tg.y);
    c.stroke();
    c.setLineDash([]);

    // Rotating gleaming diamond target reticle
    // On a foe it rides above the head, clear of the pose that gives a blow away
    const onFoe = tg.kind === "enemy";
    c.translate(tg.x, tg.y - (onFoe ? 74 : 0));
    if (onFoe) c.scale(0.7, 0.7);
    const breath = reduce ? 1 : 0.94 + 0.1 * Math.sin(t * 6.5);
    c.scale(breath, breath);
    c.save();
    c.rotate(Math.PI / 4 + (reduce ? 0 : t * 1.4));
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.strokeRect(-14, -14, 28, 28);
    c.strokeStyle = col;
    c.lineWidth = 2;
    c.strokeRect(-14, -14, 28, 28);
    c.restore();

    c.save();
    c.rotate(-Math.PI / 4 - (reduce ? 0 : t * 1.9));
    c.strokeStyle = "#fff8dcbb";
    c.lineWidth = 1.5;
    c.strokeRect(-8, -8, 16, 16);
    c.restore();

    dot(c, 0, 0, 3, "#fff9e0");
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
  pool(c, 0, 0, cl.kind === "watchSnail" ? 48 : 38, cl.kind === "watchSnail" ? 36 : 28, cl.kind === "watchSnail" ? "#fff2c688" : "#ff904458");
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

  // Tip sparks
  if (!reduce) {
    for (let i = 0; i < 4; i++) {
      const ang = (i - 1.5) * 0.72 + Math.sin(t * 24 + i) * 0.2;
      const dist = 10 + ((t * 95 + i * 7) % 14);
      line(c, 6, 0, 6 - Math.cos(ang) * dist, Math.sin(ang) * dist, i % 2 === 0 ? "#fff4be" : "#ff6b4a", 1.8);
    }
  }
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
  const mist = c.createLinearGradient(0, y - 120, 0, y + 12);
  mist.addColorStop(0, "rgba(196, 36, 56, 0)");
  mist.addColorStop(1, "rgba(255, 98, 38, 0.34)");
  c.fillStyle = mist;
  c.fillRect(leftX, y - 120, spanW, 132);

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
    c.strokeStyle = idx % 2 === 0 ? "#e04c7ecc" : "#b868ffcc";
    c.lineWidth = 1.9;
    c.beginPath();
    c.moveTo(rootX - bw * 0.75, baseY + 4);
    c.bezierCurveTo(cp1x - bw * 0.5, cp1y, cp2x - bw * 0.18, cp2y, tipX, tipY);
    c.stroke();
    dot(c, tipX, tipY, 2.2, "#ffd08a");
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

export function draw(
  c: Pen, g: Run, art: CampaignArt, w: number, h: number, reduce: boolean, elapsed: number, alpha = 1,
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
      paint(c, g, a, w / zoom, h / zoom, reduce, elapsed, 1);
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
  g.between(alpha, () => paint(c, g, a, w / scale, h / scale, reduce, elapsed, alpha));
  if (scale < 1) c.restore();
}

function paint(c: Pen, g: Run, a: Art, w: number, h: number, reduce: boolean, elapsed: number, alpha: number) {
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
  if (!talk) followCamera(g, w, h, reduce, elapsed, x, y);
  landscape(c, g, a, w, h, t, elapsed, reduce);

  c.save();
  const shake = reduce || talk ? 0 : g.trauma * g.trauma * 12;
  const lean = reduce || talk ? 0 : 1;
  c.translate(
    -g.camX - g.kickX * lean + Math.sin(g.clock * 51) * shake,
    -g.camY - g.kickY * lean + Math.sin(g.clock * 69 + 1) * shake,
  );

  const vx1 = g.camX - 240;
  const vx2 = g.camX + w + 240;
  const vy1 = g.camY - 240;
  const vy2 = g.camY + h + 240;
  // Bodies keep breathing under reduced motion. Only flashes, shakes and drifts stop.
  stageFoes(c, g, a.keepers, [vx1, vy1, vx2, vy2], g.time, reduce);

  // 1. Interior atmospheric vaulted chambers & recessed background landmarks (light shafts, pillars, gears, gibbets)
  drawWorldScenery(c, g, w, h, t, reduce);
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
    if (Math.abs(s.x - g.camX - w / 2) > w / 2 + 190 || s.y2 + 80 < vy1 || s.y1 > vy2) continue;
    drawSupport(c, s);
  }
  drawLifeBehind(c, g, w, h, t, elapsed, reduce);
  if (!g.zone.openSky) drawAir(c, g.camX, g.camY, w, h, g.zone.biome);
  drawHeroLight(c, x, y, g.zone.biome);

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
    const paintHazard = () => (hz.type === "watchSnail" ? drawWatchSnail(c, hz, g.time, reduce, pulse) : drawHazard(c, hz, g.time, reduce, phase, pulse));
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
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = u * u;
        pool(c, at.x, at.y, 58, 58, "#fff2c8");
        c.globalAlpha = u;
        c.strokeStyle = "#fff4d0";
        c.lineWidth = 1 + u * 4;
        c.beginPath();
        c.arc(at.x, at.y, 24 + (1 - u) * 46, 0, Math.PI * 2);
        c.stroke();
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
  drawRock(c, g.camX, g.camY, w, h, c.getTransform().a);
  drawLife(c, g, w, h, t, elapsed, reduce);
  if (g.zone.openSky) {
    // The tide laps in front of the pier and hides the prison under it
    const sea = c.createLinearGradient(0, SEA_Y + 62, 0, SEA_Y + 122);
    sea.addColorStop(0, "#16394f00");
    sea.addColorStop(0.18, "#16394fd8");
    sea.addColorStop(1, "#07182b");
    c.fillStyle = sea;
    c.beginPath();
    c.moveTo(vx1, SEA_Y + 400);
    for (let sx = Math.floor(vx1 / 24) * 24; sx <= vx2 + 24; sx += 24)
      c.lineTo(sx, SEA_Y + 74 + Math.sin(sx * 0.021 + t * 1.3) * 3.5 + Math.sin(sx * 0.053 - t * 0.9) * 2);
    c.lineTo(vx2 + 24, SEA_Y + 400);
    c.fill();
    c.strokeStyle = "#9fd4dd66";
    c.lineWidth = 1.6;
    c.stroke();
  }
  // Labels wait until the player is close enough to care
  const close = (px: number, py: number, reach = 250) => clamp((reach - Math.hypot(px - x, (py - y) * 1.3)) / 70, 0, 1);
  const label = (text: string, px: number, py: number, color = gold, size = 14, reach = 250) => {
    if (talk) return;
    const alpha = close(px, py, reach);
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
    if (shut && s.openWhen && s.label && !g.activeArena) label(s.label, s.x + s.w / 2, s.w > s.h ? s.y - 16 : s.y - 48, "#ffcf9c", 13, 210);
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
  for (const sg of world.signs) {
    if (sg.x + 160 < vx1 || sg.x - 160 > vx2 || sg.y + 90 < vy1 || sg.y - 150 > vy2) continue;
    const color = sg.optional ? mint : gold;
    const arrow = sg.text.match(/[←→↑↓↗↖]/)?.[0] ?? "→";
    const words = sg.text.replace(/\s*[←→↑↓↗↖⚡]\s*/g, " ").trim();
    const col = Math.floor(sg.x / TILE);
    const row = Math.floor(sg.y / TILE);
    if (rockAt(col, Math.floor((sg.y + 72) / TILE))) box(c, sg.x - 3, sg.y + 8, 6, 60, "#0b0812");
    else {
      let top = row;
      while (top > row - 14 && !rockAt(col, top)) top--;
      if (rockAt(col, top)) drawIronChain(c, sg.x, (top + 1) * TILE, sg.y - 14 - (top + 1) * TILE, 0.7);
    }
    c.save();
    c.translate(sg.x, sg.y);
    c.rotate({ "→": 0, "←": Math.PI, "↑": -Math.PI / 2, "↓": Math.PI / 2, "↗": -Math.PI / 4, "↖": (-3 * Math.PI) / 4 }[arrow] ?? 0);
    for (const [grow, fill] of [[3, ink], [0, "#2a1f26"]] as const) {
      c.beginPath();
      c.moveTo(-20 - grow, -10 - grow);
      c.lineTo(10 + grow * 0.4, -10 - grow);
      c.lineTo(23 + grow * 1.5, 0);
      c.lineTo(10 + grow * 0.4, 10 + grow);
      c.lineTo(-20 - grow, 10 + grow);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    c.beginPath();
    c.moveTo(1, -4.5);
    c.lineTo(8, 0);
    c.lineTo(1, 4.5);
    c.moveTo(-12, 0);
    c.lineTo(7, 0);
    c.strokeStyle = color;
    c.lineWidth = 2.4;
    c.stroke();
    c.restore();
    label(words, sg.x, sg.y - 46, color, 13, sg.reach);
  }

  // 6. Items (Den Den Mushi, Allies, Chests, Levers, Story, Hidden Meat/Haki)
  for (const it of world.items) {
    if (!g.activeItem(it)) continue;
    if (it.x + 100 < vx1 || it.x - 100 > vx2 || it.y + 60 < vy1 || it.y - 160 > vy2) continue;
    const { x: ix, y: iy, type } = it;
    // Keep a checkpoint or a second copy of a guest out of the conversation.
    if (group && Math.abs(iy - group.floor) < 100 && (
      (type === "cell" && Math.abs(ix - group.center) < group.width / 2 + 55) ||
      group.actors.some(actor => actor.ally === it.id)
    )) continue;
    if (type !== "crate" && type !== "cell" && type !== "chest" && it.id !== "Flame") pool(c, ix, iy - 34, 80, 78, "#ffb53755");
    if (type === "cell") {
      drawRestSnail(c, a.restSnail, ix, iy, t, Math.hypot(x - ix, y - iy), g.cell === it.id, reduce);
    } else if (it.id === "Flame") {
      drawCardPickup(c, a.vivre, t, ix, iy);
      label(it.label, ix, iy - 102);
    } else if (type === "ally" || it.id === "Ivankov") {
      drawCaptive(c, g, it.id as Ally, ix, iy, reduce, type === "ally" ? () => sprite(c, a, "cage", ix - 46, iy - 130, 92, 132) : undefined);
      label(it.label, ix, iy - 140);
    } else if (type === "boon") {
      // It drops out of the air where the keeper fell, bounces once and waits to be picked up
      const u = clamp((g.time - g.boonAt) / 0.7, 0, 1);
      const drop = g.boonAt > 0 && u < 1 ? (u < 0.6 ? 190 * (1 - (u / 0.6) ** 2) : 34 * Math.sin(((u - 0.6) / 0.4) * Math.PI)) : 0;
      const hy = iy - 40 - drop + Math.sin(t * 2.4) * 5 * u;
      c.save();
      c.globalAlpha = 0.5 + 0.16 * Math.sin(t * 3);
      const beam = c.createLinearGradient(0, iy - 230, 0, iy);
      beam.addColorStop(0, "#ffe39c00");
      beam.addColorStop(1, "#ffe39c66");
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(ix - 13, iy - 230);
      c.lineTo(ix + 13, iy - 230);
      c.lineTo(ix + 32, iy);
      c.lineTo(ix - 32, iy);
      c.fill();
      c.restore();
      pool(c, ix, hy, 64, 64, "#ffe39c90");
      drawBoon(c, ix, hy, 18, t, reduce);
      label(it.label, ix, iy - 92, gold, 15);
    } else if (type === "chest") {
      drawTreasure(c, a.treasure, ix, iy, 0, t);
      label(it.label, ix, iy - 58, gold, 13);
    } else if (type === "crate") {
      sprite(c, a, "dockCrates", ix - 44, iy - 68, 88, 69);
    } else if (type === "switch") {
      // Cohesive wrought-iron floor override lever (Hollow Knight gate switch!)
      box(c, ix - 22, iy - 14, 44, 14, ink);
      box(c, ix - 18, iy - 11, 36, 9, "#362b3d");
      line(c, ix, iy - 12, ix + 16, iy - 48, ink, 9);
      line(c, ix, iy - 12, ix + 16, iy - 48, "#b89668", 4);
      dot(c, ix + 16, iy - 50, 9, gold);
      dot(c, ix + 16, iy - 50, 4.5, "#fff8d6");
      label(it.label, ix, iy - 70, gold, 13.5);
    } else {
      sprite(
        c,
        a,
        it.id.startsWith("meat") ? "meat" : "gem",
        ix - 24,
        iy - 50 + Math.sin(t * 3) * 5,
        48,
        46,
      );
      label(it.label, ix, iy - 58, gold, 13);
    }
  }
  if (g.tales) for (const m of inkMarks) if (m.x > vx1 && m.x < vx2 && m.y > vy1 && m.y - 90 < vy2) drawInkMark(c, m.x, m.y, t, g.has("ink:" + m.id));
  if (!talk) {
    drawCamps(c, g, world.cells.map((k) => k.item), reduce);
    drawFreed(c, g, reduce, (x, y) => sprite(c, a, "cage", x - 46, y - 130, 92, 132));
  }
  if (!talk && g.bypass) caption(c, "← Bon Clay Hatch (Press R)", world.metrics.bypassX - 40, g.liftY - 82, mint, 15);

  // 7. Enemies, Bosses, Sleeping/Chasing Sphinx, Bolts, Grapple & Hero
  drawFoes(c, g, a.keepers, t, reduce, alpha);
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
  drawClawline(c, g, t, reduce);
  // The rising magma stays behind the hero, so the next ledge is never hidden
  if (g.abyssActive) for (const q of g.surges) drawSurge(c, q, g.abyssY, g.time, true);
  drawAbyssRise(c, g, w, t, reduce);
  c.save();
  c.translate(x - g.x, y - g.y);
  if (!talk && g.fresh > 0) {
    // Air moves are back: a brief halo says so without a glance at the HUD
    const u = g.fresh / 0.3;
    pool(c, g.x, g.y - 34, 62, 66, "#fff0c0" + Math.round(u * 120).toString(16).padStart(2, "0"));
  }
  shipAlongside(c, g, a, w, t, reduce);
  if (group && talk) {
    box(c, g.camX, g.camY, w, h, "#03071538");
    drawParticipants(c, group, talk, a.phone, reduce);
    c.translate(group.heroX - g.x, group.floor - g.y);
    drawListeningHero(c, g, a, reduce ? 0 : talk.total, group.facing);
  } else drawHero(c, g, a, t, reduce);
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

  // Gameplay particles (dust, spark, silk, ember, ring)
  drawParticles(c, g);

  drawSparks(c, g);
  drawRings(c, g);
  c.restore();

  if (g.veil > 0) {
    c.save();
    c.globalAlpha = g.veil * g.veil * (3 - 2 * g.veil);
    c.fillStyle = "#050309";
    c.fillRect(0, 0, w, h);
    c.restore();
  }
  drawForeground(c, g, w, h, t, reduce);
  drawVignette(c, g.zone, w, h);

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

  if (g.poisoned) {
    const shade = c.createRadialGradient(w / 2, h / 2, h * 0.62, w / 2, h / 2, Math.hypot(w, h) * 0.56);
    shade.addColorStop(0, "#7e28a600");
    shade.addColorStop(1, `rgba(134,32,173,${(0.42 + 0.08 * Math.sin(t * 1.8)).toFixed(3)})`);
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  }
}
