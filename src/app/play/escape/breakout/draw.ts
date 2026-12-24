import { loadPrisonArt, pool, sailor, sprite } from "../prisonArt";
import { paintCel } from "../gearFive";
import { heroCels } from "../heroCels";
import { dot, type Pen } from "../cel";
import {
  BIOME_THEME,
  drawBedrockSolid,
  drawCathedralBackdropArchRow,
  drawHazard,
  drawIronChain,
  drawLandmark,
  drawSculptedPlatform,
} from "./architecture";
import { allies, depthAtY, roster, SEA_Y, springs, world, WORLD_H, WORLD_W } from "./world";
import { Run, clamp } from "./run";

export function loadArt() {
  const depths = new Image();
  depths.src = "/arcade/escape/depths.webp";
  return { ...loadPrisonArt(true), depths };
}
type Art = ReturnType<typeof loadArt>;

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

function landscape(c: Pen, g: Run, a: Art, w: number, h: number, t: number) {
  const th = BIOME_THEME[g.zone.biome];
  const scene = g.zone.scene;
  const biome = g.zone.biome;
  const inAbyss = biome === "eternal" || g.zone.id === "threshold" || g.zone.id === "bulkhead" || g.abyssActive;
  box(c, 0, 0, w, h, th.bg);

  // Subtle quiet atmospheric depth backdrop (kept softer than solid foreground terrain!)
  if (a.depths.naturalWidth) {
    const width = Math.max(w + 120, h * 2.1);
    const height = width * 0.5;
    const px = (w - width) * (0.47 + 0.34 * Math.sin(g.camX * 0.0004));
    const py = (h - height) * (0.48 + 0.3 * Math.sin(g.camY * 0.0004));
    c.save();
    c.globalAlpha = g.zone.openSky ? 0.9 : 0.36;
    c.drawImage(
      a.depths,
      (scene % 2) * 627 + 3,
      Math.floor(scene / 2) * 313.5 + 3,
      621,
      307,
      px,
      py,
      width,
      height,
    );
    c.restore();
  }

  // Biome-specific atmospheric parallax silhouettes (values kept quiet so solid foreground always wins!)
  c.save();
  // 1. Submerged Cathedral Ribs (subtle Gothic vault arcs receding at 0.14x parallax)
  if (biome === "crimson" || biome === "starvation" || biome === "mirror" || biome === "alert" || biome === "eternal") {
    const ribSpan = 340;
    const rx0 = -(((g.camX * 0.14) % ribSpan) + ribSpan) % ribSpan;
    c.strokeStyle = th.mid + "2a";
    c.lineWidth = 10;
    for (let rx = rx0 - ribSpan; rx < w + ribSpan; rx += ribSpan) {
      c.beginPath();
      c.moveTo(rx, h);
      c.lineTo(rx, h * 0.38);
      c.quadraticCurveTo(rx, h * 0.08, rx + ribSpan * 0.5, -20);
      c.quadraticCurveTo(rx + ribSpan, h * 0.08, rx + ribSpan, h * 0.38);
      c.lineTo(rx + ribSpan, h);
      c.stroke();
    }
  }

  // 2. Glacial aurora ribbons & jagged distant ice spires in Freezing Hell
  if (biome === "freezing") {
    for (let i = 0; i < 3; i++) {
      const ag = c.createLinearGradient(0, h * 0.06 + i * 32, 0, h * 0.34 + i * 28);
      ag.addColorStop(0, "rgba(110, 238, 255, 0)");
      ag.addColorStop(0.5, i === 1 ? "rgba(148, 255, 224, 0.13)" : "rgba(112, 224, 255, 0.15)");
      ag.addColorStop(1, "rgba(110, 238, 255, 0)");
      c.fillStyle = ag;
      c.beginPath();
      c.moveTo(0, h * 0.24 + i * 24);
      for (let ax = 0; ax <= w; ax += 64) {
        const wy = h * (0.14 + i * 0.05) + Math.sin(ax * 0.004 + t * (0.35 + i * 0.12) + g.camX * 0.0005 + i * 2) * 38;
        c.lineTo(ax, wy);
      }
      c.lineTo(w, h * 0.44 + i * 24);
      c.lineTo(0, h * 0.44 + i * 24);
      c.closePath();
      c.fill();
    }
    const spireW = 190;
    const sx0 = -(((g.camX * 0.16) % spireW) + spireW) % spireW;
    c.fillStyle = "#0a1c3078";
    for (let sx = sx0 - spireW, idx = 0; sx < w + spireW; sx += spireW, idx++) {
      const sh = h * (0.28 + Math.abs(Math.sin(idx * 2.3 + 1)) * 0.32);
      c.beginPath();
      c.moveTo(sx - 20, h);
      c.lineTo(sx + spireW * 0.45, h - sh);
      c.lineTo(sx + spireW * 0.95, h);
      c.closePath();
      c.fill();
      line(c, sx + spireW * 0.45, h - sh, sx + spireW * 0.38, h - sh * 0.45, "#a6f2ff22", 2);
    }
  }

  // 3. Distant glowing magma falls in Blazing Hell
  if (biome === "blazing") {
    const fSpan = 420;
    const fx0 = -(((g.camX * 0.18) % fSpan) + fSpan) % fSpan;
    for (let fx = fx0 - fSpan, idx = 0; fx < w + fSpan; fx += fSpan, idx++) {
      const colW = 28 + (idx % 3) * 14;
      const pulse = 0.72 + 0.28 * Math.sin(t * 2.2 + idx * 1.7);
      const mg = c.createLinearGradient(0, 0, 0, h);
      mg.addColorStop(0, `rgba(255, 200, 96, ${(0.08 * pulse).toFixed(2)})`);
      mg.addColorStop(0.45, `rgba(255, 96, 28, ${(0.18 * pulse).toFixed(2)})`);
      mg.addColorStop(1, `rgba(255, 58, 18, ${(0.24 * pulse).toFixed(2)})`);
      c.fillStyle = mg;
      c.fillRect(fx + 140, 0, colW, h);
      const hg = c.createRadialGradient(fx + 140 + colW / 2, h * 0.92, 10, fx + 140 + colW / 2, h * 0.92, 140);
      hg.addColorStop(0, "rgba(255, 130, 44, 0.22)");
      hg.addColorStop(1, "rgba(255, 80, 20, 0)");
      c.fillStyle = hg;
      c.fillRect(fx, h * 0.65, 320, h * 0.35);
    }
  }

  // 4. Void spires in Eternal / Threshold / Bulkhead
  if (inAbyss) {
    const vSpan = 260;
    const vx0 = -(((g.camX * 0.15) % vSpan) + vSpan) % vSpan;
    for (let vx = vx0 - vSpan, idx = 0; vx < w + vSpan; vx += vSpan, idx++) {
      const vh = h * (0.42 + Math.abs(Math.sin(idx * 3.1 + 0.5)) * 0.42);
      const cx = vx + 110;
      const bw = 22 + (idx % 3) * 10;
      c.fillStyle = "rgba(8, 4, 18, 0.52)";
      c.beginPath();
      c.moveTo(cx - bw, h);
      c.lineTo(cx - bw * 0.25, h - vh);
      c.lineTo(cx, h - vh - 26);
      c.lineTo(cx + bw * 0.28, h - vh);
      c.lineTo(cx + bw, h);
      c.closePath();
      c.fill();
      line(c, cx - bw * 0.25, h - vh, cx, h - vh - 26, g.abyssActive ? "#ff685238" : "#c79aff28", 1.5);
    }
  }

  // 5. Swaying colossal deep-sea chains receding into mist
  if (!g.zone.openSky && biome !== "freezing" && biome !== "newkama") {
    const cSpan = 520;
    const cx0 = -(((g.camX * 0.22) % cSpan) + cSpan) % cSpan;
    for (let cx = cx0 - cSpan, idx = 0; cx < w + cSpan; cx += cSpan, idx++) {
      const sway = Math.sin(t * 0.48 + idx * 1.9) * 18;
      c.save();
      c.translate(cx + 220, -24);
      c.rotate(sway * 0.0022);
      c.strokeStyle = "rgba(8, 6, 16, 0.34)";
      c.lineWidth = 10;
      for (let ly = 0; ly < h + 80; ly += 42) {
        c.beginPath();
        c.ellipse(0, ly, 10, 22, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }
  }
  c.restore();

  // Hollow Knight atmospheric depth fog gradient (brighter mid-haze, deeper ceiling/floor shadows)
  if (!g.zone.openSky) {
    const fog = c.createLinearGradient(0, 0, 0, h);
    fog.addColorStop(0, "#03040aaa");
    fog.addColorStop(0.32, th.haze + "28");
    fog.addColorStop(0.72, th.haze + "20");
    fog.addColorStop(1, g.abyssActive ? "#26082cd0" : "#03040ac8");
    c.fillStyle = fog;
    c.fillRect(0, 0, w, h);
  }

  // Act II Red Alert atmospheric pulse + Gates of Justice closing doors & ship
  if (g.zone.floor >= 8) {
    box(c, 0, 0, w, h, "rgba(153,10,30," + (0.07 + 0.05 * Math.sin(t * 3)) + ")");
    if (g.zone.id === "gates") {
      const progress =
        g.ending && g.trueEnding ? clamp((g.ending - 2) * 0.42, 0, 0.83) : clamp(t / 88, 0, 0.83);
      for (const side of [1, -1]) {
        c.save();
        c.translate(w / 2 + ((side * w) / 2) * (1 - progress), 0);
        c.scale(side, 1);
        box(c, 0, 0, w, h, "#13172ab8");
        for (let i = 0; i < 6; i++) box(c, i * 88, 0, 13, h, "#435071");
        line(c, 0, 0, 0, h, gold, 4);
        c.restore();
      }
      c.save();
      c.translate(
        w * 0.62 + Math.sin(t * 0.2) * 50 + (g.ending ? Math.max(0, 1.25 - g.ending) * w * 0.54 : 0),
        h * 0.65 + Math.sin(t * 2) * 3,
      );
      for (let i = -1; i <= 1; i++) {
        line(c, i * 52, 0, i * 52, -115 + Math.abs(i) * 24, ink, 4);
        for (let j = 0; j < 2; j++) {
          const x = i * 52,
            y = -98 + Math.abs(i) * 24 + j * 39;
          c.fillStyle = "#dfd3b7";
          c.beginPath();
          c.moveTo(x - 23, y);
          c.lineTo(x + 23, y);
          c.quadraticCurveTo(x + 16, y + 14, x + 27, y + 31);
          c.lineTo(x - 28, y + 31);
          c.fill();
        }
      }
      box(c, -93, -12, 188, 24, ink);
      box(c, -75, 12, 145, 9, ink);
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

/** Draw world-space interior vaulted chambers, recessed cell arches, molten cascade & Act II shafts. */
function drawWorldScenery(c: Pen, g: Run, w: number, h: number, t: number, reduce: boolean) {
  const vx1 = g.camX - 260;
  const vx2 = g.camX + w + 260;
  const vy1 = g.camY - 260;
  const vy2 = g.camY + h + 260;

  for (const z of world.zones) {
    if (z.x + z.w < vx1 || z.x > vx2 || z.y + z.h < vy1 || z.y > vy2) continue;
    const th = BIOME_THEME[z.biome];

    // Subtle interior atmospheric room haze & distant stone ribs
    if (!z.openSky) {
      box(c, z.x, z.y, z.w, z.h, th.bg + "52");
      // Soft ambient ground mist along the bottom of cathedral chambers
      const mist = c.createLinearGradient(0, z.y + z.h - 140, 0, z.y + z.h);
      mist.addColorStop(0, th.haze + "00");
      mist.addColorStop(1, th.haze + "38");
      c.fillStyle = mist;
      c.fillRect(z.x, z.y + z.h - 140, z.w, 140);
    }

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
      caption(c, "SEALED · ACT II EXIT", 600, 169, "#ff9d82", 12);
    } else if (z.id === "hub" || z.id === "block" || z.id === "pens" || z.id === "baked" || z.id === "lock" || z.id === "vault") {
      const floorY = z.id === "vault" ? 17000 : z.y + z.h;
      drawCathedralBackdropArchRow(
        c,
        Math.max(z.x + 40, vx1),
        Math.min(z.x + z.w - 40, vx2),
        floorY,
        Math.min(z.h, 460),
        th,
      );
      if (z.id === "vault") {
        drawCathedralBackdropArchRow(
          c,
          Math.max(z.x + 40, vx1),
          Math.min(z.x + z.w - 40, vx2),
          floorY - 340,
          300,
          th,
        );
      }
    } else if (z.id === "magma") {
      // Glowing molten lava waterfall pouring straight down from Minotaurus Pit breach!
      const fx = 2980;
      const lava = c.createLinearGradient(fx - 34, 9240, fx + 34, 9840);
      lava.addColorStop(0, "#ffe476cc");
      lava.addColorStop(0.5, "#ff6822aa");
      lava.addColorStop(1, "#ff4012cc");
      c.fillStyle = lava;
      c.fillRect(fx - 30, 9240, 60, 600);
      pool(c, fx, 9760, 220, 110, "#ff7e2955");
    } else if (z.id === "cauldron") {
      pool(c, 2980, 11380, 240, 140, "#c85eff38");
    } else if (z.id === "sanctuary") {
      // Warm Newkama Land festival cavern with glowing string lights & stage!
      pool(c, 1360, 14960, 440, 260, "#ff8bc428");
      box(c, 1160, 14840, 400, 320, "#240d21");
      line(c, 1160, 14840, 1560, 14840, "#ffd470", 4);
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
      drawIronChain(c, 6070, 16920, 150, 0.8);
      drawIronChain(c, 6170, 16920, 135, 0.8);
      const glow = c.createLinearGradient(7560, 16440, 7560, 17200);
      glow.addColorStop(0, "rgba(255,66,92,0.32)");
      glow.addColorStop(1, "rgba(182,74,255,0.06)");
      c.fillStyle = glow;
      c.fillRect(7200, 16440, 720, 760);
    } else if (z.id === "threshold") {
      // Abyssal Threshold · Brooding obsidian-violet cavern bathed in eruption glow from below!
      const voidWash = c.createLinearGradient(0, z.y, 0, z.y + z.h);
      voidWash.addColorStop(0, "rgba(18, 8, 36, 0.58)");
      voidWash.addColorStop(0.55, "rgba(38, 12, 42, 0.42)");
      voidWash.addColorStop(1, "rgba(128, 24, 18, 0.42)");
      c.fillStyle = voidWash;
      c.fillRect(z.x, z.y, z.w, z.h);
      drawCathedralBackdropArchRow(
        c,
        Math.max(z.x + 40, vx1),
        Math.min(z.x + z.w - 40, vx2),
        z.y + z.h,
        420,
        th,
      );
      const eruptPulse = reduce ? 0.85 : 0.72 + 0.28 * Math.sin(t * 2.8);
      const erupt = c.createLinearGradient(0, z.y + z.h, 0, z.y + 80);
      erupt.addColorStop(0, `rgba(255, 92, 32, ${(0.34 * eruptPulse).toFixed(2)})`);
      erupt.addColorStop(0.45, `rgba(186, 36, 72, ${(0.14 * eruptPulse).toFixed(2)})`);
      erupt.addColorStop(1, "rgba(68, 20, 96, 0)");
      c.fillStyle = erupt;
      c.fillRect(9520, z.y, 640, z.h);
      pool(c, 9840, 2196, 320, 120, "#ff682248");
    } else if (z.id === "shaft" || z.id === "lift" || z.id === "riot" || z.id === "bulkhead") {
      if (z.id === "bulkhead") {
        // Dramatic Abyssal depth lighting: deep violet Void Lake below, crimson-amber Spire above!
        const lakeGlow = c.createLinearGradient(0, 1280, 0, 1680);
        lakeGlow.addColorStop(0, "rgba(22, 10, 42, 0.48)");
        lakeGlow.addColorStop(1, "rgba(96, 20, 118, 0.36)");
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
        // Subtle stenciled Abyss chapter direction markers receding softly into haze
        c.save();
        c.font = "900 17px monospace";
        c.textAlign = "center";
        c.fillStyle = "#ffaa7a38";
        c.fillText("◀ CHAPTER 2 · VOID LAKE RELAY", 8840, 1405);
        c.fillStyle = "#ffd98c38";
        c.fillText("CHAPTER 3 · COGWORK ASCENT ▶", 8440, 1020);
        c.restore();

        // Blinding 0m golden surface light pouring straight down Stage 4 Silk-Soar aperture (7560..7800, 560..960)!
        const sealed = g.has("escaped:abyss");
        const sunPower = sealed ? 0.22 : reduce ? 0.92 : 0.88 + 0.12 * Math.sin(t * 2.4);
        const sunWide = c.createLinearGradient(7680, SEA_Y, 7680, 1080);
        sunWide.addColorStop(0, `rgba(255, 250, 212, ${(0.78 * sunPower).toFixed(2)})`);
        sunWide.addColorStop(0.35, `rgba(255, 232, 146, ${(0.52 * sunPower).toFixed(2)})`);
        sunWide.addColorStop(0.75, `rgba(255, 206, 98, ${(0.24 * sunPower).toFixed(2)})`);
        sunWide.addColorStop(1, "rgba(255, 206, 98, 0)");
        c.fillStyle = sunWide;
        c.beginPath();
        c.moveTo(7560, SEA_Y);
        c.lineTo(7800, SEA_Y);
        c.lineTo(7880, 990);
        c.lineTo(7480, 990);
        c.closePath();
        c.fill();

        const sunCore = c.createLinearGradient(7680, SEA_Y, 7680, 975);
        sunCore.addColorStop(0, `rgba(255, 255, 240, ${(0.88 * sunPower).toFixed(2)})`);
        sunCore.addColorStop(0.55, `rgba(255, 242, 186, ${(0.42 * sunPower).toFixed(2)})`);
        sunCore.addColorStop(1, `rgba(255, 232, 148, ${(0.12 * sunPower).toFixed(2)})`);
        c.fillStyle = sunCore;
        c.fillRect(7600, SEA_Y, 160, 415);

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
        const sectors: [number, string][] = [
          [15940, "SECTOR 1 · DIAGONAL EAST  ↗"],
          [14920, "↖  SECTOR 2 · DIAGONAL WEST"],
          [13580, "SECTOR 3 · DIAGONAL EAST  ↗"],
          [12580, "↖  SECTOR 4 · DIAGONAL WEST"],
          [11560, "SECTOR 5 · DIAGONAL EAST  ↗"],
          [10480, "↖  SECTOR 6 · FINAL BREACH"],
        ];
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
        c.save();
        c.font = "900 18px monospace";
        c.textAlign = "center";
        for (const [secY, label] of sectors) {
          if (secY < vy1 - 60 || secY > vy2 + 60) continue;
          c.fillStyle = "#ff9da832";
          c.fillText(`${label}  ·  ${depthAtY(secY)}m ▲`, z.x + z.w / 2, secY);
        }
        c.restore();
      } else {
        const sy0 = Math.max(z.y, Math.floor(vy1 / 260) * 260);
        const sy1 = Math.min(z.y + z.h, vy2);
        for (let sy = sy0; sy <= sy1; sy += 260) {
          box(c, z.x, sy, z.w, 12, "#150912bb");
          line(c, z.x, sy, z.x + z.w, sy, "#eb6f7a2c", 2);
          drawSiren(c, z.x + 38, sy + 76, t, reduce);
          drawSiren(c, z.x + z.w - 38, sy + 76, t, reduce);
          if (sy >= z.y + 320 && Math.round(sy / 260) % 3 === 0) {
            c.save();
            c.font = "900 18px monospace";
            c.fillStyle = "#ff9da838";
            c.textAlign = "center";
            c.fillText(`DEPTH ${depthAtY(sy)}m  ▲`, z.x + z.w / 2, sy + 82);
            c.restore();
          }
        }
      }
    } else if (z.id === "last" || z.id === "gates") {
      const waves = c.createLinearGradient(0, SEA_Y + 40, 0, SEA_Y + 200);
      waves.addColorStop(0, "#1f4a61");
      waves.addColorStop(1, "#061528");
      c.fillStyle = waves;
      c.fillRect(z.x, SEA_Y + 40, z.w, 160);
    }
  }
}

function snail(c: Pen, a: Art, x: number, y: number, t: number, saved: boolean) {
  c.save();
  c.translate(x, y);
  const glow = saved ? mint : gold;
  pool(c, 0, -54, 138, 120, saved ? "#67ffd444" : "#ffba5358");
  // Carved dark stone sanctuary plinth matching the world's Hollow Knight stone palette
  box(c, -56, -12, 112, 12, "#09070f");
  box(c, -48, -40, 96, 28, "#1b1624");
  box(c, -54, -44, 108, 6, "#322a40");
  box(c, -54, -44, 108, 2, glow);
  c.lineCap = "round";
  const oval = (ox: number, oy: number, ow: number, oh: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(ox, oy, ow, oh, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#2b1922";
    c.lineWidth = 2.6;
    c.stroke();
  };
  oval(0, -45, 38, 10, "#efaa4b");
  c.translate(0, Math.sin(t * 2.6) * 1.6);
  oval(-10, -66, 27, 26, "#d47a36");
  oval(-10, -67, 22, 21, "#ffcf64");
  c.strokeStyle = "#aa4929";
  c.lineWidth = 3;
  c.beginPath();
  for (let i = 0; i < 13; i += 0.15)
    c.lineTo(-10 + Math.cos(i) * i * 1.45, -67 + Math.sin(i) * i * 1.45);
  c.stroke();
  oval(22, -56, 15, 13, "#ffe098");
  for (const dx of [15, 33]) {
    const tip = dx + (dx === 15 ? -2 : 3);
    line(c, dx, -63, tip, -80, ink, 8);
    line(c, dx, -63, tip, -80, "#ffce66", 4);
    oval(tip, -82, 8, 7, "#ffefc1");
  }
  caption(c, "z", 46, -86 + Math.sin(t * 2) * 3, glow, 14);
  caption(c, "Z", 57, -97 + Math.sin(t * 2 - 1) * 4, glow, 18);
  c.restore();
}

function drawGhosts(c: Pen, g: Run, a: Art) {
  const dashImg = a.hero[Object.keys(heroCels).indexOf("dash")];
  for (const gh of g.ghosts) {
    const u = clamp(gh.life / gh.maxLife, 0, 1);
    c.save();
    c.translate(gh.x, gh.y);
    c.globalAlpha = u * 0.42;
    pool(c, 0, -32, 46 * gh.scaleX, 66 * gh.scaleY, gh.color + "70");
    c.scale(gh.dir * gh.scaleX, gh.scaleY);
    if (dashImg?.naturalWidth) {
      paintCel(
        c,
        dashImg,
        1,
        { sheet: "dash", index: 2, height: 54, lift: 0, shift: 0, angle: 0, dir: gh.dir },
        g.reach,
      );
    } else {
      c.fillStyle = gh.color;
      c.fillRect(-14, -58, 28, 56);
    }
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = u * 0.28;
    line(c, -8, -42, -38, -42, gh.color, 3);
    line(c, -6, -24, -46, -24, gh.color, 2.2);
    c.restore();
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

function drawClawline(c: Pen, g: Run, t: number, reduce: boolean) {
  // 1. Rotating diamond Clawline Target Reticle + faint horizontal sightline thread
  const tg = g.airClaw && g.clawCD <= 0 ? g.clawTarget : null;
  if (tg) {
    const col =
      tg.kind === "ring"
        ? "#ffe28a"
        : tg.kind === "orb"
          ? "#e2a8ff"
          : tg.kind === "wingmould"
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
    c.translate(tg.x, tg.y);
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
  const span = cl.tipX - g.x;
  const segs = 20;

  const tracePlucked = () => {
    c.beginPath();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const sx = g.x + span * u;
      const vib = reduce
        ? 0
        : Math.sin(u * Math.PI) * Math.sin(u * Math.PI * 3 + t * 54) * cl.pluck * 10;
      const sy = ly + vib;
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
    cl.kind === "orb" ? "#cf7eff" : cl.kind === "wingmould" ? "#fff2c6" : "#ff4b58";
  c.lineWidth = 4.6;
  c.stroke();

  tracePlucked();
  c.strokeStyle = cl.kind === "wingmould" ? "#ffdf85" : "#ffe594";
  c.lineWidth = 2.2;
  c.stroke();

  tracePlucked();
  c.strokeStyle = "#fffdf2";
  c.lineWidth = 1;
  c.stroke();

  // Gleaming crimson-gold (or ivory-gold for Wingmould!) harpoon needle head oriented strictly along `cl.dir`
  c.translate(cl.tipX, ly);
  c.scale(cl.dir, 1);
  pool(c, 0, 0, cl.kind === "wingmould" ? 48 : 38, cl.kind === "wingmould" ? 36 : 28, cl.kind === "wingmould" ? "#fff2c688" : "#ff904458");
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

  c.fillStyle = cl.kind === "wingmould" ? "#fff2c6" : "#ff4e52";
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

function drawSoarChargeAura(c: Pen, g: Run, t: number, reduce: boolean) {
  const u = clamp(g.soarCharge / 0.22, 0, 1);
  const reach = 140 + u * 290;
  c.save();

  // Rising golden charge glow centered on boots
  c.save();
  c.globalAlpha = 0.28 + u * 0.44;
  pool(c, 0, -6, 62 + u * 24, 34 + u * 16, "#ffe080ff");
  c.globalAlpha = 0.18 + u * 0.26;
  pool(c, 0, -34, 48 + u * 28, 86 + u * 44, "#ffeeb2ff");
  c.restore();

  // Taut, shimmering golden-white silk threads streaming vertically UPWARD toward the ceiling
  const strands = [-22, -11, -3, 5, 13, 22];
  for (let i = 0; i < strands.length; i++) {
    const sx = strands[i] * (1 - u * 0.34);
    const vib = reduce ? 0 : Math.sin(t * 62 + i * 1.9) * (1.2 + u * 2.2);
    const topY = -reach * (0.72 + (i % 3) * 0.14);
    const sg = c.createLinearGradient(0, -4, 0, topY);
    sg.addColorStop(0, `rgba(255, 250, 224, ${(0.65 + u * 0.35).toFixed(2)})`);
    sg.addColorStop(0.55, `rgba(255, 218, 112, ${(0.45 + u * 0.35).toFixed(2)})`);
    sg.addColorStop(1, "rgba(255, 240, 180, 0)");

    c.strokeStyle = sg;
    c.lineWidth = (i === 2 || i === 3 ? 2.6 : 1.7) * (0.75 + u * 0.45);
    c.beginPath();
    c.moveTo(sx, -4);
    c.quadraticCurveTo(sx + vib, topY * 0.48, sx * 0.55, topY);
    c.stroke();

    // Bright white silk core on center strands
    if (i === 1 || i === 2 || i === 3 || i === 4) {
      c.strokeStyle = `rgba(255, 255, 244, ${(0.42 + u * 0.45).toFixed(2)})`;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(sx, -6);
      c.lineTo(sx * 0.55 + vib * 0.3, topY * 0.8);
      c.stroke();
    }
  }

  // Ascending luminous sparks racing up the taut silk threads
  if (!reduce) {
    for (let i = 0; i < 6; i++) {
      const f = (t * 4.6 + i * 0.17) % 1;
      const sx = strands[i] * (1 - u * 0.34) * (1 - f * 0.38);
      const sy = -10 - f * reach * 0.72;
      dot(c, sx, sy, 1.8 + u * 1.1, i % 2 === 0 ? "#fffbe6" : "#ffd86b");
    }
  }

  // Contracting golden energy ring tightening around the hero's boots (radius 76 -> 20)
  const ringR = 76 - u * 56;
  c.save();
  c.translate(0, -4);
  c.scale(1, 0.3);
  c.strokeStyle = `rgba(255, 224, 128, ${(0.45 + u * 0.52).toFixed(2)})`;
  c.lineWidth = 4 + u * 5;
  c.beginPath();
  c.arc(0, 0, ringR, 0, Math.PI * 2);
  c.stroke();

  c.strokeStyle = "#fffdf0";
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(0, 0, ringR * 0.78, 0, Math.PI * 2);
  c.stroke();
  c.restore();

  c.restore();
}

function drawSoarAura(c: Pen, g: Run, t: number, reduce: boolean) {
  c.save();
  // Vertical spear-tip light trail slicing upward
  const sg = c.createLinearGradient(0, -130, 0, 110);
  sg.addColorStop(0, "rgba(255, 252, 224, 0)");
  sg.addColorStop(0.28, "rgba(255, 246, 188, 0.56)");
  sg.addColorStop(0.68, "rgba(255, 206, 86, 0.28)");
  sg.addColorStop(1, "rgba(255, 190, 68, 0)");
  c.fillStyle = sg;
  c.beginPath();
  c.moveTo(0, -128);
  c.quadraticCurveTo(38, -58, 30, 108);
  c.lineTo(-30, 108);
  c.quadraticCurveTo(-38, -58, 0, -128);
  c.closePath();
  c.fill();

  pool(c, 0, -34, 96, 128, "#ffe88e66");

  // Outer golden needle-cone aura
  c.strokeStyle = "#fff8d6";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-28, -4);
  c.quadraticCurveTo(-18, -74, 0, -104);
  c.quadraticCurveTo(18, -74, 28, -4);
  c.stroke();

  // Ascending spiraling golden-white silk ribbons trailing behind the rocket ascent
  for (let r = 0; r < 3; r++) {
    const phase = (r * Math.PI * 2) / 3;
    c.strokeStyle = r === 0 ? "#fffbe6" : "#ffda74";
    c.lineWidth = r === 0 ? 3 : 2.1;
    c.beginPath();
    for (let y = -58; y <= 116; y += 10) {
      const u = (y + 58) / 174;
      const rx = Math.sin(y * 0.065 + (reduce ? 0 : t * 18) + phase) * (16 + u * 26);
      if (y === -58) c.moveTo(rx, y);
      else c.lineTo(rx, y);
    }
    c.stroke();
  }
  c.restore();
}

function drawAbyssRise(c: Pen, g: Run, w: number, t: number, reduce: boolean) {
  if (!g.abyssActive) return;
  const m = world.metrics;
  const leftX = m.abyssLeftX;
  const rightX = m.abyssRightX;
  const spanW = rightX - leftX;
  const y = g.abyssY;
  const depth = 1100;

  c.save();
  // Atmospheric scorching dread glow rising above the magma crest
  const mist = c.createLinearGradient(0, y - 165, 0, y + 12);
  mist.addColorStop(0, "rgba(110, 20, 88, 0)");
  mist.addColorStop(0.55, "rgba(196, 36, 56, 0.24)");
  mist.addColorStop(1, "rgba(255, 118, 38, 0.56)");
  c.fillStyle = mist;
  c.fillRect(leftX, y - 165, spanW, 177);

  // Deep obsidian-violet Abyss body beneath the crest
  const body = c.createLinearGradient(0, y, 0, y + depth);
  body.addColorStop(0, "#ff7828");
  body.addColorStop(0.05, "#9c184c");
  body.addColorStop(0.18, "#2d093d");
  body.addColorStop(0.45, "#0e0318");
  body.addColorStop(1, "#040108");
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(leftX, y + depth);
  for (let x = leftX; x <= rightX; x += 36) {
    const wy = y + (reduce ? 0 : Math.sin(x * 0.022 + t * 4.2) * 8 + Math.cos(x * 0.051 - t * 3.1) * 4);
    c.lineTo(x, wy);
  }
  c.lineTo(rightX, y + depth);
  c.closePath();
  c.fill();

  // Scorching incandescent molten crest line
  c.beginPath();
  for (let x = leftX; x <= rightX; x += 28) {
    const wy = y + (reduce ? 0 : Math.sin(x * 0.022 + t * 4.2) * 8 + Math.cos(x * 0.051 - t * 3.1) * 4);
    if (x === leftX) c.moveTo(x, wy);
    else c.lineTo(x, wy);
  }
  c.strokeStyle = "#ff4e26";
  c.lineWidth = 14;
  c.stroke();
  c.strokeStyle = "#ffbb42";
  c.lineWidth = 7;
  c.stroke();
  c.strokeStyle = "#fff5c4";
  c.lineWidth = 2.6;
  c.stroke();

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
    const height = 88 + Math.abs(Math.sin(idx * 1.9 + 0.4)) * 96 + (idx % 3) * 18;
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
  c.restore();
}

function hero(c: Pen, g: Run, a: Art, t: number, reduce: boolean) {
  c.save();
  const leap = g.ending ? clamp((2.9 - g.ending) / 1.7, 0, 1) : 0;
  if (g.ending && g.trueEnding) {
    const m = world.metrics;
    for (let j = 0; j < 6; j++)
      sailor(c, a, j, clamp(g.x - 210 + j * 85, m.gatesPierX1 + j * 72, m.gatesPierX2), m.gatesFloorY, 69);
  }
  c.translate(g.x + leap * 250, g.y - Math.sin(leap * Math.PI) * 245 - leap * 75);
  if (leap >= 1) c.globalAlpha = 0;
  if (g.dash)
    for (let j = 0; j < 8; j++)
      line(
        c,
        -g.dashDir * 16,
        -j * 7,
        -g.dashDir * (86 + (j % 3) * 31),
        -j * 7,
        g.fruit.color + "bd",
        2,
      );
  if (g.crest === "Gear 5")
    for (let j = 0; j < 6; j++)
      dot(c, Math.sin(j * 7 + t * 3) * 40, -36 + Math.cos(j * 7 + t * 3) * 42, 3, "#fff6dd");
  if (g.onGround) pool(c, 0, -2, 50, 10, "#000013dd");
  if (g.focus || g.charge > 0.54 || g.crest === "Gear 5")
    pool(c, 0, -37, 83, 97, g.focus ? "#67ffcebd" : g.fruit.color + "a4");
  if (g.soarCharge > 0 && g.soar <= 0) drawSoarChargeAura(c, g, t, reduce);
  if (g.soar > 0) drawSoarAura(c, g, t, reduce);
  if (g.invuln && g.hurt) c.globalAlpha = 0.6;

  // Visual-only Motion Lean + Squash & Stretch keeping feet strictly anchored at (0, 0)!
  const dir = g.swing ? g.strike : g.claw ? g.claw.dir : g.face;
  if (!reduce) {
    c.rotate(g.tilt);
    c.scale(g.scaleX, g.scaleY);
  }
  c.scale(dir, 1);

  let sheet: keyof typeof heroCels = "ready",
    i = Math.floor(t * 9) % 12,
    h = 77,
    lift = 0,
    shift = 0;
  if (g.hurt) {
    sheet = "guard";
    i = 6;
  } else if (g.parry) {
    sheet = "guard";
    i = 1;
  } else if (leap > 0) {
    sheet = "jump";
    i = 4;
  } else if (g.soar > 0) {
    sheet = "jump";
    i = 2;
    h = 84;
  } else if (g.claw) {
    sheet = "dash";
    i = 2;
    h = 52;
  } else if (g.dash || g.dive) {
    sheet = "dash";
    i = g.dive ? 10 : 2;
    h = g.dive ? 83 : 50;
  } else if (g.swing) {
    sheet = g.aim ? "vertical" : g.onGround && g.vx && !g.strong ? "rush" : "reach";
    const follow = !reduce && g.swing < 0.12 ? 1 : 0;
    if (sheet === "rush") i = Math.floor(g.stride / 180 * 8);
    else if (sheet === "vertical") i = (g.aim > 0 ? 4 : 0) + (g.strong ? 2 : 0) + follow;
    else i = (g.strong ? 4 : 0) + (g.onGround ? 0 : 2) + follow;
    h = 67;
  } else if (!g.onGround && g.wallDir === g.face && g.has("Climb") && g.vy > 0 && g.vy <= 112) {
    sheet = "dash";
    i = 5;
    h = 62;
    shift = -15;
  } else if (!g.onGround) {
    sheet = "jump";
    i = g.vy < -560 ? 2 : g.vy < -290 ? 3 : g.vy < -75 ? 4 : g.vy < 60 ? 5 : g.vy < 200 ? 6 : g.vy < 455 ? 7 : 8;
    h = [84, 72, 66, 60, 72, 69, 74][i - 2];
    if (i === 5) lift = 6;
  } else if (!reduce && g.time - g.landedAt < (Math.abs(g.vx) > 20 ? 0.04 : 0.1)) {
    sheet = "jump";
    i = g.time - g.landedAt < 0.035 ? 9 : g.time - g.landedAt < 0.07 ? 10 : 11;
    h = [66, 56, 65][i - 9];
  } else if (Math.abs(g.vx) > 20) {
    sheet = "run";
    i = Math.floor(g.stride / 15);
    h = [58, 68, 62, 63, 66, 68][i % 6];
    lift = [10, 0, 0, 0, 0, 2][i % 6];
  } else if (g.charge > 0.5 || g.focus) {
    sheet = "power";
    i = Math.floor(t * 10) % 4;
  }
  const image = a.hero[Object.keys(heroCels).indexOf(sheet)];
  if (image.naturalWidth)
    paintCel(c, image, 1, { sheet, index: i, height: h, lift, shift, angle: 0, dir }, g.reach);

  if (g.swing) {
    c.translate(0, -32);
    c.rotate((g.aim * Math.PI) / 2);
    c.beginPath();
    c.arc(g.reach * 0.56, 0, g.reach * 0.46, -0.88, 0.88);
    c.strokeStyle = g.fruit.color;
    c.lineWidth = g.strong ? 9 : 4;
    c.stroke();
  }
  if (g.parry) {
    c.strokeStyle = mint;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, -34, 54, -1.4, 1.4);
    c.stroke();
  }
  c.restore();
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
  const lead = g.claw ? g.claw.dir : clamp(g.vx / 330, -1, 1);
  g.leadX += ((reduce ? 0 : lead * look) - g.leadX) * ease(g.claw ? 10 : 5.8);

  // Crossing the top of the dead zone on a jump must not trigger a
  // downward look-ahead just before landing on the same floor.
  const falling = y > g.camFloorY + 24 && g.vy > 0;
  if (g.onGround || launch) g.camFocusY = y;
  else g.camFocusY = clamp(g.camFocusY, y - 12, y + (chase ? 96 : 144));

  const down = falling ? clamp((g.vy - 220) * 0.29, 0, 182) : 0;
  const vertical = launch ? -100 : falling ? down : chase ? -52 : 0;
  g.leadY += (g.lookY + (reduce ? 0 : vertical) - g.leadY) * ease(launch || falling ? 10 : 7);
  const desiredX = g.camFocusX - w / 2 + g.leadX;
  let desiredY = g.camFocusY - h * 0.63 + g.leadY;

  if (chase && !launch) {
    const threat = g.abyssActive ? g.abyssY : g.venomY;
    if (threat - y < h * 0.42) {
      desiredY = Math.max(desiredY, Math.min(threat - h + 74, y - h * 0.44));
    }
  }

  const blendX = g.cameraCut ? 1 : ease(g.claw || g.dash ? 15 : 10);
  const blendY = g.cameraCut ? 1 : ease(launch || falling ? 14 : 10);
  g.cameraCut = false;
  const nextX = g.camX + (desiredX - g.camX) * blendX;
  const nextY = g.camY + (desiredY - g.camY) * blendY;
  // Keep a safety margin even during a spring reversal, resize or long frame.
  g.camX = clamp(clamp(nextX, x - w * 0.78, x - w * 0.22), 0, Math.max(0, WORLD_W - w));
  g.camY = clamp(clamp(nextY, y - h * 0.79, y - h * 0.31), -100, Math.max(0, WORLD_H - h));
}

export function draw(
  c: Pen, g: Run, a: Art, w: number, h: number, reduce: boolean, elapsed: number, alpha = 1,
) {
  const t = reduce ? 0 : g.time;
  const x = g.previousX + (g.x - g.previousX) * alpha;
  const y = g.previousY + (g.y - g.previousY) * alpha;
  followCamera(g, w, h, reduce, elapsed, x, y);
  landscape(c, g, a, w, h, t);

  c.save();
  const shake = reduce ? 0 : g.trauma * g.trauma * 4.5;
  c.translate(
    -g.camX + Math.sin(t * 27) * shake,
    -g.camY + Math.cos(t * 33) * shake,
  );

  const vx1 = g.camX - 240;
  const vx2 = g.camX + w + 240;
  const vy1 = g.camY - 240;
  const vy2 = g.camY + h + 240;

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

  // 2. Hand-Inked Hazards (Thorny Brambles, Molten Magma, Glacial Spears, Brass Vents, Prism Lasers, Clawline Rings, Void Orbs, Updrafts, Silk-Soar, Boulders, Sawblades, Retracting Spikes, Wingmoulds & Springs)
  for (const hz of world.hazards) {
    if (hz.type === "spring") continue;
    const minX = Math.min(hz.x, hz.x2 ?? hz.x);
    const maxX = Math.max(hz.x + (hz.w ?? 60), (hz.x2 ?? hz.x) + 60);
    const minY = Math.min(hz.y, hz.y2 ?? hz.y);
    const maxY = Math.max(hz.y, hz.y2 ?? hz.y);
    const isSpan = hz.type === "lava" || hz.type === "spikes" || hz.type === "ice-pit" || hz.type === "abyss";
    const padX = hz.type === "saw" ? (hz.r ?? 28) + 40 : Math.max(80, (hz.w ?? 120) * 0.65);
    const leftX = isSpan ? minX - 40 : hz.type === "retract" ? hz.x - 24 : minX - padX;
    const rightX = isSpan ? maxX + 40 : hz.type === "retract" ? hz.x + (hz.w ?? 80) + 24 : maxX + padX;
    const topY =
      hz.type === "updraft" || hz.type === "soar" || hz.type === "vent" || hz.type === "laser"
        ? minY - hz.h - 40
        : hz.type === "icicle"
          ? minY - 420
          : hz.type === "saw"
            ? minY - (hz.r ?? 28) - 40
            : minY - 160;
    const botY =
      hz.type === "updraft" || hz.type === "soar" || hz.type === "vent" || hz.type === "laser"
        ? maxY + 40
        : hz.type === "saw"
          ? maxY + (hz.r ?? 28) + 40
          : maxY + hz.h + 120;
    if (rightX < vx1 || leftX > vx2 || botY < vy1 || topY > vy2) continue;
    const phase = g.hazardPhase(hz);
    const pulse =
      hz.type === "orb"
        ? (g.orbPulses.get(`orb:${hz.x}:${hz.y}`) ?? 0)
        : hz.type === "wingmould"
          ? (g.wingPulses.get(`wm:${hz.x}:${hz.y}`) ?? 0)
          : 0;
    drawHazard(c, hz, g.time, reduce, phase, pulse);
    if (hz.type === "icicle" && phase < 0.48) caption(c, "!", hz.x, hz.y - 18, "#ff8367", 22);
    else if (hz.type === "boulder" && phase < 0.42) caption(c, "!", hz.x, hz.y + 38, "#ff8d4a", 20);
    else if ((hz.type === "vent" || hz.type === "laser") && phase > 0.36 && phase <= 0.61)
      caption(c, "!", hz.x, hz.y - 20, hz.type === "laser" ? "#ff4472" : "#ff8a39", 22);
  }

  // 3. Solid Carved Bedrock & Gated Bulkheads (Deepest Foreground Silhouette!)
  for (const s of world.solids) {
    if (!g.solidActive(s)) continue;
    if (s.x + s.w < vx1 || s.x > vx2 || s.y + s.h < vy1 || s.y > vy2) continue;
    drawBedrockSolid(c, s, g.camX, g.camY, g.has("Buggy"));
    if (s.openWhen && s.label) caption(c, "🔒 " + s.label, s.x + s.w / 2, s.y - 14, "#ffad8c", 13);
    else if (s.breakBy === "smash") caption(c, "↓ CRACKED FLOOR · DIVE SMASH", s.x + s.w / 2, s.y - 16, "#ffd578", 13);
    else if (s.breakBy === "wall" && g.has("Buggy")) caption(c, "✦ Cracked", s.x + s.w / 2, s.y - 12, gold, 13);
    else if (s.breakBy === "barrier") caption(c, "Barricade", s.x + s.w / 2, s.y - 12, "#ffb67a", 13);
  }
  if (g.activeArena) {
    for (const d of g.activeArena.doors) {
      drawBedrockSolid(
        c,
        { x: d.x, y: d.y, w: d.w, h: d.h, biome: g.zone.biome, openWhen: ["__arena"] },
        g.camX,
        g.camY,
        false,
      );
    }
  }

  // 4. Sculpted Cohesive Solid Platforms (Arch Bridges, Cantilevers, Rock Outcrops, Trusses, Crystal Shelves, Shrines, Moving Ferries & Flip-Platforms)
  for (const p of g.platforms) {
    if (p.unlock && !g.has(p.unlock)) continue;
    const pLeft = p.motionX ? Math.min(p.x, p.motionX.base - p.motionX.range - 24) : p.x;
    const pRight = p.motionX ? Math.max(p.x + p.w, p.motionX.base + p.motionX.range + p.w + 24) : p.x + p.w;
    if (pRight < vx1 || pLeft > vx2 || p.y + 80 < vy1 || p.y - 280 > vy2) continue;
    drawSculptedPlatform(c, p, g.zone.biome, g.time, g.phase3, reduce);
    if (p.motion) caption(c, "↕", p.x + p.w / 2, p.y - 10, gold, 17);
    else if (p.motionX) caption(c, "↔", p.x + p.w / 2, p.y - 10, gold, 15);
  }

  // 4b. Grounded Foreground Accents (Hanging Wrought-Iron Lanterns, Braziers, Ice Spires, Harbor Lamps)
  for (const lm of world.landmarks) {
    if (lm.layer !== "accent") continue;
    if (lm.x + lm.w + 160 < vx1 || lm.x - 160 > vx2 || lm.y + lm.h + 160 < vy1 || lm.y - (lm.chainH ?? 0) - 160 > vy2)
      continue;
    drawLandmark(c, lm, t, reduce);
  }

  // A sanctuary arch must never hide its spring or the launch chevrons.
  for (const hz of springs) {
    if (hz.x < vx1 || hz.x > vx2 || hz.y < vy1 || hz.y > vy2) continue;
    drawHazard(c, hz, g.time, reduce, 0, g.springPulses.get(`sp:${hz.x}:${hz.y}`));
  }

  // 5. Hand-Carved Iron Waymarkers (grounded floor post on floors, sleek plaque over open shafts!)
  for (const sg of world.signs) {
    if (sg.x + 160 < vx1 || sg.x - 160 > vx2 || sg.y + 90 < vy1 || sg.y - 90 > vy2) continue;
    const color = sg.optional ? mint : gold;
    c.font = "800 13px system-ui";
    const sw = c.measureText(sg.text).width + 32;
    const isOverAir = sg.text.startsWith("↓") || sg.text.startsWith("↑");
    if (!isOverAir) {
      box(c, sg.x - 3.5, sg.y + 12, 7, 56, "#0b0812");
      box(c, sg.x - 1.5, sg.y + 12, 2.5, 56, "#4d3e54");
    }
    box(c, sg.x - sw / 2 - 3, sg.y - 18, sw + 6, 34, ink);
    box(c, sg.x - sw / 2, sg.y - 15, sw, 28, "#1c131c");
    box(c, sg.x - sw / 2, sg.y - 15, sw, 2.5, color);
    dot(c, sg.x - sw / 2 + 6, sg.y - 1, 2, color);
    dot(c, sg.x + sw / 2 - 6, sg.y - 1, 2, color);
    caption(c, sg.text, sg.x, sg.y + 4, color, 13);
  }

  // 6. Items (Den Den Mushi, Allies, Chests, Levers, Story, Hidden Meat/Haki)
  for (const it of world.items) {
    if (!g.activeItem(it)) continue;
    if (it.x + 100 < vx1 || it.x - 100 > vx2 || it.y + 60 < vy1 || it.y - 160 > vy2) continue;
    const { x, y, type } = it;
    if (type !== "crate") pool(c, x, y - 34, 80, 78, "#ffb53755");
    if (type === "cell") {
      snail(c, a, x, y, t, g.cell === it.id);
    } else if (type === "ally" || it.id === "Ivankov") {
      sailor(c, a, Object.keys(allies).indexOf(it.id), x, y, 76);
      if (type === "ally") sprite(c, a, "cage", x - 46, y - 130, 92, 132);
      caption(c, it.label, x, y - 140);
    } else if (type === "chest") {
      box(c, x - 32, y - 44, 64, 42, ink);
      box(c, x - 29, y - 41, 58, 36, "#7a3f22");
      for (const dx of [-23, 19]) box(c, x + dx, y - 42, 5, 39, gold);
      box(c, x - 29, y - 24, 58, 4, gold);
      dot(c, x, y - 20, 6, gold);
      caption(c, it.label, x, y - 58);
    } else if (type === "crate") {
      sprite(c, a, "dockCrates", x - 44, y - 68, 88, 69);
    } else if (type === "switch") {
      // Cohesive wrought-iron floor override lever (Hollow Knight gate switch!)
      box(c, x - 22, y - 14, 44, 14, ink);
      box(c, x - 18, y - 11, 36, 9, "#362b3d");
      line(c, x, y - 12, x + 16, y - 48, ink, 9);
      line(c, x, y - 12, x + 16, y - 48, "#b89668", 4);
      dot(c, x + 16, y - 50, 9, gold);
      dot(c, x + 16, y - 50, 4.5, "#fff8d6");
      caption(c, it.label, x, y - 70, gold, 13.5);
    } else {
      sprite(
        c,
        a,
        it.id.startsWith("meat") ? "meat" : "gem",
        x - 24,
        y - 50 + Math.sin(t * 3) * 5,
        48,
        46,
      );
      caption(c, it.label, x, y - 68);
    }
  }
  if (g.bypass) caption(c, "← Bon Clay Hatch (Press R)", world.metrics.bypassX - 40, g.liftY - 82, mint, 15);

  // 7. Enemies, Bosses, Sleeping/Chasing Sphinx, Bolts, Grapple & Hero
  const drawKeeper = (row: number, col: number, x: number, y: number, kh: number, dir: number, flash = false) => {
    if (!a.keepers.naturalWidth) return;
    c.save();
    c.translate(x, y);
    c.scale(dir, 1);
    if (flash) c.filter = "brightness(2)";
    c.drawImage(a.keepers, 288 * col, 288 * row, 288, 288, -kh / 2, -kh, kh, kh);
    c.restore();
  };
  for (const e of g.enemies) {
    if (e.x < vx1 || e.x > vx2 || e.y < vy1 || e.y > vy2) continue;
    const [r, , kh] = roster[e.kind];
    const ey = e.y + (e.kind === "bat" ? 20 : 0);
    const row = e.kind === "demon" ? 6 + e.phase - 1 : e.kind === "venom" ? 7 : r;
    drawKeeper(row, e.wind || e.stun ? 2 : e.attack ? 3 : Math.floor(t * 5) % 2, e.x, ey, kh, e.face, !!e.flash);
    if (e.wind) {
      pool(c, e.x, ey - kh * 0.7, 66, 72, "#ff512d88");
      caption(c, "!", e.x, ey - kh - 6, "#ff8761", 28);
    }
    if (e.hp < e.max && !e.boss) {
      box(c, e.x - 22, ey - kh - 6, 44, 4, ink);
      box(c, e.x - 22, ey - kh - 6, (44 * e.hp) / e.max, 3, "#ff725e");
    }
  }
  if (g.zone.id === "roost") {
    const rs = world.metrics.roostSphinx;
    drawKeeper(3, 0, rs.x, rs.y, 220, -1);
    caption(c, "zZ", rs.x - 70, rs.y - 220 + Math.sin(t * 2) * 5, gold, 20);
  }
  if (g.sphinxActive) {
    drawKeeper(3, Math.floor(t * 6) % 2, g.sphinxX, world.metrics.sphinxFloorY, 240, -1);
    caption(c, "SPHINX", g.sphinxX, world.metrics.sphinxFloorY - 250, "#ff8b66", 16);
  }
  for (const b of g.bolts) {
    pool(c, b.x, b.y, b.r * 2.2, b.pool ? 34 : b.r * 2.2, b.color + "aa");
    c.fillStyle = b.color;
    c.beginPath();
    c.ellipse(b.x, b.y, b.r, b.pool ? 10 : b.r, 0, 0, Math.PI * 2);
    c.fill();
  }
  drawGhosts(c, g, a);
  drawClawline(c, g, t, reduce);
  c.save();
  c.translate(x - g.x, y - g.y);
  hero(c, g, a, t, reduce);
  c.restore();

  // Rising Purple Venom Mist inside Lockdown Shaft!
  if (g.venomActive) {
    const m = world.metrics;
    box(c, m.shaftLeftX, g.venomY, m.shaftWidth, 960, "#9622bde0");
    for (let vx = m.shaftLeftX + 20; vx <= m.shaftLeftX + m.shaftWidth - 20; vx += 36)
      pool(c, vx, g.venomY + Math.sin(t * 4 + vx) * 10, 68, 72, "#ec80ff99");
  }

  // Rising Void-Magma & Writhing Void Tendrils (Escape the Abyss!)
  drawAbyssRise(c, g, w, t, reduce);

  // Gameplay particles (dust, spark, silk, ember, ring)
  drawParticles(c, g);

  for (const f of g.fx) {
    const u = 1 - f.life / 0.34;
    c.save();
    c.globalAlpha = 1 - u;
    c.strokeStyle = f.color;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(f.x, f.y, f.radius * u, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  c.restore();

  // Subtle Hollow Knight Foreground Parallax Framing (1.16x camera drift strictly along extreme outer edges!)
  if (!g.zone.openSky) {
    c.save();
    c.fillStyle = "rgba(5, 3, 10, 0.52)";
    const span = 720;
    const ox = -(((g.camX * 1.16) % span) + span) % span;
    for (let fx = ox - span; fx < w + span; fx += span) {
      c.beginPath();
      c.moveTo(fx, 0);
      c.lineTo(fx + 48, 0);
      c.quadraticCurveTo(fx + 20, 38, fx, 60);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(fx + 300, h);
      c.lineTo(fx + 332, h - 24);
      c.lineTo(fx + 372, h - 14);
      c.lineTo(fx + 408, h);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  // Screen-space Vertical Free-Fall / Rocket-Ascent / Clawline Wind Speed Streaks!
  if (!reduce && ((g.vy > 800 && g.leadY > 65) || g.vy < -1050 || g.claw || g.soar > 0)) {
    if (g.claw) {
      const mag = 0.72;
      const col = `rgba(255,222,148,${(0.32 * mag).toFixed(2)})`;
      const dir = -g.claw.dir;
      for (let i = 0; i < 16; i++) {
        const sx = (((i * 157 + t * dir * 1850) % w) + w) % w;
        const sy = (i * 83.7 + 19) % h;
        line(c, sx, sy, sx + dir * (48 + (i % 4) * 20), sy, col, 1.8);
      }
    } else {
      const falling = g.vy > 520;
      const mag = clamp(Math.abs(g.soar > 0 ? 1200 : g.vy) / 980, 0.3, 1);
      const col =
        g.soar > 0
          ? `rgba(255,244,180,${(0.45 * mag).toFixed(2)})`
          : falling
            ? `rgba(255,228,175,${(0.32 * mag).toFixed(2)})`
            : `rgba(255,112,112,${(0.36 * mag).toFixed(2)})`;
      const dir = falling ? -1 : 1;
      for (let i = 0; i < (g.soar > 0 ? 28 : 20); i++) {
        const sx = (i * 97.3 + 29) % w;
        const sy = (((i * 149 + t * dir * (g.soar > 0 ? 1900 : 1350)) % h) + h) % h;
        line(c, sx, sy, sx, sy + dir * (38 + (i % 4) * 18), col, g.soar > 0 ? 2.4 : 2);
      }
    }
  }

  if (g.poisoned) {
    const shade = c.createRadialGradient(w / 2, h / 2, 95, w / 2, h / 2, Math.max(w, h) * 0.56);
    shade.addColorStop(0, "#7e28a600");
    shade.addColorStop(1, "#8620adbb");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  }
}
