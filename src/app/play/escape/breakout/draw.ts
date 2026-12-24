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
import { allies, depthAtY, roster, SEA_Y, world, WORLD_H, WORLD_W } from "./world";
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

  // Hollow Knight atmospheric depth fog gradient (brighter mid-haze, deeper ceiling/floor shadows)
  if (!g.zone.openSky) {
    const fog = c.createLinearGradient(0, 0, 0, h);
    fog.addColorStop(0, "#03040aaa");
    fog.addColorStop(0.32, th.haze + "28");
    fog.addColorStop(0.72, th.haze + "20");
    fog.addColorStop(1, "#03040ac8");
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

  // Drifting atmospheric motes / embers / snow / rain
  const rain = g.zone.id === "gates";
  const snow = g.zone.biome === "freezing";
  for (let i = 0; i < (rain ? 140 : snow ? 105 : 42); i++) {
    const x =
      (((i * 71.53 + Math.sin(i) * 100 - g.camX * 0.42 + t * (rain ? -230 : snow ? -90 : 9)) % w) + w) % w;
    const y =
      (((i * 193.8 - g.camY * 0.38 + t * (rain ? 860 : snow ? 80 : -15)) % h) + h) % h;
    if (rain) line(c, x, y, x - 5, y + 20, "#baddff80", 1.2);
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
    } else if (z.id === "shaft" || z.id === "lift" || z.id === "riot" || z.id === "bulkhead") {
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
      if (z.id === "bulkhead") {
        const beam = c.createLinearGradient(7520, SEA_Y, 7520, 2200);
        beam.addColorStop(0, "rgba(185,238,255,0.40)");
        beam.addColorStop(1, "rgba(185,238,255,0)");
        c.fillStyle = beam;
        c.fillRect(7320, SEA_Y, 400, 1640);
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

function hero(c: Pen, g: Run, a: Art, t: number) {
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
  if (g.invuln && g.hurt) c.globalAlpha = 0.6;
  const dir = g.swing ? g.strike : g.face;
  c.scale(dir, 1);

  let sheet: keyof typeof heroCels = "ready",
    i = Math.floor(t * 9) % 12,
    h = 77;
  if (g.hurt) {
    sheet = "guard";
    i = 6;
  } else if (g.parry) {
    sheet = "guard";
    i = 1;
  } else if (leap > 0) {
    sheet = "jump";
    i = 4;
  } else if (g.dash || g.dive) {
    sheet = "dash";
    i = g.dive ? 10 : 2;
    h = g.dive ? 83 : 50;
  } else if (g.swing) {
    sheet = g.aim ? "vertical" : g.onGround && g.vx && !g.strong ? "rush" : "reach";
    i = (g.aim > 0 || (!g.aim && g.strong) ? 4 : 0) + (g.aim && g.strong ? 2 : 0);
    h = 67;
  } else if (!g.onGround) {
    sheet = "jump";
    i = g.vy < -420 ? 2 : g.vy < 0 ? 4 : g.vy < 180 ? 6 : 8;
  } else if (Math.abs(g.vx) > 20) {
    sheet = "run";
    i = Math.floor(t * 19) % 12;
    h = 69;
  } else if (g.charge > 0.5 || g.focus) {
    sheet = "power";
    i = Math.floor(t * 10) % 4;
  }
  const image = a.hero[Object.keys(heroCels).indexOf(sheet)];
  if (image.naturalWidth)
    paintCel(c, image, 1, { sheet, index: i, height: h, lift: 0, shift: 0, angle: 0, dir }, g.reach);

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

export function followCamera(g: Run, w: number, h: number, reduce: boolean, elapsed: number) {
  const targetLeadX = reduce || Math.abs(g.vx) < 16 ? 0 : Math.sign(g.vx) * Math.min(w, 960) * 0.11;
  const targetLeadY = reduce
    ? 0
    : g.vy > 420
      ? clamp((g.vy - 360) * 0.28, 0, 155)
      : g.grapple || g.vy < -420
        ? -95
        : g.lookY;

  const rate = 1 - Math.exp(-6.5 * elapsed);
  g.leadX += (targetLeadX - g.leadX) * rate;
  g.leadY += (targetLeadY - g.leadY) * rate;

  const desiredX = clamp(g.x - w / 2 + g.leadX, 0, Math.max(0, WORLD_W - w));
  const desiredY = clamp(g.y - h * 0.62 + g.leadY, -100, Math.max(0, WORLD_H - h));

  const blend = reduce ? 1 : 1 - Math.exp(-9.5 * elapsed);
  g.camX += (desiredX - g.camX) * blend;
  g.camY += (desiredY - g.camY) * blend;
}

export function draw(c: Pen, g: Run, a: Art, w: number, h: number, reduce: boolean, elapsed: number) {
  const t = reduce ? 0 : g.time;
  followCamera(g, w, h, reduce, elapsed);
  landscape(c, g, a, w, h, t);

  c.save();
  const shake = reduce ? 0 : g.trauma * g.trauma * 4.5;
  c.translate(
    -Math.round(g.camX) + Math.sin(t * 27) * shake,
    -Math.round(g.camY) + Math.cos(t * 33) * shake,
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

  // 2. Hand-Inked Hazards (Thorny Brambles, Molten Magma, Glacial Spears, Brass Vents, Prism Lasers, Anchors)
  for (const hz of world.hazards) {
    if (hz.x + (hz.w ?? 60) < vx1 || hz.x - 60 > vx2 || hz.y + hz.h < vy1 || hz.y - 380 > vy2) continue;
    const phase = g.hazardPhase(hz);
    drawHazard(c, hz, t, reduce, phase);
    if (hz.type === "icicle" && phase < 0.48) caption(c, "!", hz.x, hz.y - 18, "#ff8367", 22);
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

  // 4. Sculpted Cohesive Solid Platforms (Arch Bridges, Cantilevers, Rock Outcrops, Trusses, Crystal Shelves, Shrines)
  for (const p of g.platforms) {
    if (p.unlock && !g.has(p.unlock)) continue;
    if (p.x + p.w < vx1 || p.x > vx2 || p.y + 80 < vy1 || p.y - 280 > vy2) continue;
    drawSculptedPlatform(c, p, g.zone.biome, t, g.phase3);
    if (p.motion) caption(c, "↕", p.x + p.w / 2, p.y - 10, gold, 17);
  }

  // 4b. Grounded Foreground Accents (Hanging Wrought-Iron Lanterns, Braziers, Ice Spires, Harbor Lamps)
  for (const lm of world.landmarks) {
    if (lm.layer !== "accent") continue;
    if (lm.x + lm.w + 160 < vx1 || lm.x - 160 > vx2 || lm.y + lm.h + 160 < vy1 || lm.y - (lm.chainH ?? 0) - 160 > vy2)
      continue;
    drawLandmark(c, lm, t, reduce);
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
  if (g.grapple) line(c, g.x, g.y - 40, g.grapple.x, g.grapple.y, "#ffc293", 7);
  hero(c, g, a, t);

  // Rising Purple Venom Mist inside Lockdown Shaft!
  if (g.venomActive) {
    const m = world.metrics;
    box(c, m.shaftLeftX, g.venomY, m.shaftWidth, 960, "#9622bde0");
    for (let vx = m.shaftLeftX + 20; vx <= m.shaftLeftX + m.shaftWidth - 20; vx += 36)
      pool(c, vx, g.venomY + Math.sin(t * 4 + vx) * 10, 68, 72, "#ec80ff99");
  }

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

  // Screen-space Vertical Free-Fall / Rocket-Ascent Wind Speed Streaks!
  if (!reduce && (g.vy > 520 || g.vy < -520 || g.grapple)) {
    const falling = g.vy > 520;
    const mag = clamp(Math.abs(g.grapple ? 900 : g.vy) / 980, 0.3, 1);
    const col = falling ? `rgba(255,228,175,${(0.32 * mag).toFixed(2)})` : `rgba(255,112,112,${(0.36 * mag).toFixed(2)})`;
    const dir = falling ? -1 : 1;
    for (let i = 0; i < 20; i++) {
      const sx = (i * 97.3 + 29) % w;
      const sy = (((i * 149 + t * dir * 1350) % h) + h) % h;
      line(c, sx, sy, sx, sy + dir * (38 + (i % 4) * 18), col, 2);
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
