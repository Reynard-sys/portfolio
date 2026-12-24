import { loadPrisonArt, pool, sailor, sprite } from "../prisonArt";
import { paintCel } from "../gearFive";
import { heroCels } from "../heroCels";
import { dot, type Pen } from "../cel";
import { allies, rooms, roster, origin, type Platform } from "./prison";
import { Run, clamp } from "./run";

export function loadArt() {
  const depths = new Image();
  depths.src = "/arcade/escape/depths.webp";
  return { ...loadPrisonArt(true), depths };
}
type Art = ReturnType<typeof loadArt>;
const gold = "#ffdc87",
  mint = "#89ffdc",
  ink = "#071124";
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
function chain(c: Pen, x: number, y: number, h: number) {
  for (let i = 0; i < h; i += 18) {
    c.beginPath();
    c.ellipse(x, y + i, 5, 11, 0, 0, Math.PI * 2);
    c.lineWidth = 4;
    c.strokeStyle = "#10172b";
    c.stroke();
    line(c, x + 3, y + i - 6, x + 3, y + i, "#8483a3", 1.5);
  }
}
function landscape(c: Pen, g: Run, a: Art, w: number, h: number, t: number) {
  const scene = g.room.scene;
  box(c, 0, 0, w, h, "#0f2443");
  if (a.depths.naturalWidth) {
    const width = Math.max(w + 100, h * 2.1),
      height = width * 0.5;
    const x = (w - width) * (0.47 + 0.42 * Math.sin(g.camX * 0.0009));
    c.drawImage(
      a.depths,
      (scene % 2) * 627 + 3,
      Math.floor(scene / 2) * 313.5 + 3,
      621,
      307,
      x,
      (h - height) * (0.5 + 0.38 * Math.sin((g.camY - g.lift) * 0.002)),
      width,
      height,
    );
  }
  box(c, 0, 0, w, h, scene ? "#060a2163" : "#0c17332e");
  const fog = c.createLinearGradient(0, 0, 0, h);
  fog.addColorStop(0, "#020719b5");
  fog.addColorStop(0.32, "#08153005");
  fog.addColorStop(0.74, "#070e2000");
  fog.addColorStop(1, "#010618ee");
  c.fillStyle = fog;
  c.fillRect(0, 0, w, h);
  if (g.room.floor >= 8) {
    box(c, 0, 0, w, h, "rgba(153,10,30," + (0.1 + 0.09 * Math.sin(t * 3)) + ")");
    if (g.room.id === "gates") {
      box(c, 0, 0, w, h, "#17214377");
      const progress =
        g.ending && g.trueEnding ? clamp((g.ending - 2) * 0.42, 0, 0.83) : clamp(t / 88, 0, 0.83);
      for (const side of [1, -1]) {
        c.save();
        c.translate(w / 2 + ((side * w) / 2) * (1 - progress), 0);
        c.scale(side, 1);
        box(c, 0, 0, w, h, "#13172abf");
        for (let i = 0; i < 6; i++) box(c, i * 88, 0, 13, h, "#435071");
        line(c, 0, 0, 0, h, gold, 4);
        c.restore();
      }
      // Distant three-masted ship.
      c.save();
      c.translate(
        w * 0.6 + Math.sin(t * 0.2) * 60 + (g.ending ? Math.max(0, 1.25 - g.ending) * w * 0.54 : 0),
        h * 0.64 + Math.sin(t * 2) * 3,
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
  if (scene) {
    for (let i = 0; i < 5; i++) {
      const x = ((((i * 437 - g.camX * 0.4) % 1750) + 1750) % 1750) - 180;
      const y = ((((i * 199 - (g.camY - g.lift) * 0.36) % 550) + 550) % 550) - 190;
      chain(c, x, 0, y);
      sprite(
        c,
        a,
        i % 2 ? "cage" : "lantern",
        x - (i % 2 ? 34 : 17),
        y - 7,
        i % 2 ? 68 : 34,
        i % 2 ? 91 : 58,
      );
      if (i % 2 === 0) pool(c, x, y + 20, 76, 86, "#ffab4e69");
    }
  }
  const rain = g.room.id === "gates",
    snow = scene === 5;
  for (let i = 0; i < (rain ? 177 : snow ? 129 : 54); i++) {
    const x =
      (((i * 71.53 + Math.sin(i) * 100 - g.camX * 0.53 + t * (rain ? -237 : snow ? -96 : 12)) % w) + w) %
      w;
    const y = (((i * 193.8 - g.camY * 0.36 + t * (rain ? 891 : snow ? 83 : -22)) % h) + h) % h;
    if (rain) line(c, x, y, x - 5, y + 20, "#baddff87", 1);
    else
      dot(c, x, y, (i % 3) * 0.66 + 0.44, snow ? "#efffffdc" : scene === 7 ? "#b999ffac" : "#ffd781ab");
  }
}
function slab(c: Pen, g: Run, a: Art, p: Platform) {
  if ((p.kind === "crumble" && p.timer !== undefined && p.timer <= 0) || (g.phase3 && p.kind === "edge"))
    return;
  const { x, w, y } = p;
  const dock = !g.room.scene,
    ice = p.kind === "ice" || g.room.scene === 5;
  const deep = ["ground", "edge"].includes(p.kind);
  if (p.unlock && !g.has(p.unlock)) return;
  if (p.kind === "rail") {
    box(c, x, y, w, 17, ink);
    box(c, x, y, w, 3, gold);
    box(c, x, y + 11, w, 2, "#986132");
    for (let i = 0; i < w; i += 59) {
      const xx = x + i + 24;
      line(c, xx, y + 4, xx + 9, y + 8, gold);
      line(c, xx + 9, y + 8, xx, y + 12, gold);
      if (i % 236 === 0) chain(c, xx, y - 124, 120);
    }
    return;
  }
  if (p.motion) {
    for (const side of [x + 14, x + w - 14]) {
      line(c, side, p.motion.base - 230, side, y, "#120f1a", 6);
      line(c, side, p.motion.base - 230, side, y, "#c69a6b", 2);
      dot(c, side, p.motion.base - 230, 11, ink);
      dot(c, side, p.motion.base - 230, 6, gold);
    }
    caption(c, "↕", x + w / 2, y - 11, gold, 24);
  }
  const suspended = g.space !== g.room && x >= origin(rooms.watch).x && x < origin(rooms.armory).x;
  if (!p.motion && !deep && w < 221 && suspended) {
    chain(c, x + 16, y - 113, 111);
    chain(c, x + w - 16, y - 113, 111);
  }
  const h = deep ? 350 : 33;
  box(c, x, y, w, h, ink);
  if (a.masonry.naturalWidth && !dock) {
    const n = Math.ceil(w / 144);
    for (let i = 0; i < n; i++) {
      const mw = a.masonry.naturalWidth;
      c.drawImage(
        a.masonry,
        0,
        mw * 0.756,
        mw * 0.51,
        mw * 0.228,
        x + (i * w) / n,
        y + 3,
        w / n + 1,
        deep ? 77 : 35,
      );
    }
  }
  if (deep && !dock) {
    const depth = c.createLinearGradient(0, y + 4, 0, y + 82);
    depth.addColorStop(0, "#090b1e1f");
    depth.addColorStop(0.55, "#0d0d2770");
    depth.addColorStop(1, ink);
    c.fillStyle = depth;
    c.fillRect(x, y + 4, w, 79);
  }
  if (!deep && !dock && !ice) {
    box(c, x, y + 29, w, 9, "#110f22b8");
    box(c, x, y + 31, w, 2, "#817790");
    for (const end of [x + 6, x + w - 18]) {
      box(c, end - 2, y + 2, 16, 34, "#120f20");
      box(c, end, y + 2, 12, 32, p.motion ? "#b46a31" : "#45334a");
      box(c, end, y + 2, 2, 32, "#bf9672");
      for (const dy of [9, 26]) dot(c, end + 6, y + dy, 2.3, "#ffcd8a");
    }
  }
  if (dock) {
    if (deep) {
      const waves = c.createLinearGradient(0, y + 38, 0, y + 147);
      waves.addColorStop(0, "#255466");
      waves.addColorStop(1, "#061a30");
      c.fillStyle = waves;
      c.fillRect(x, y + 38, w, 200);
      for (let i = 0; i < 105; i++) {
        const wx = x + ((i * 157.37 + Math.sin(g.time + i) * 16 + w) % w);
        line(
          c,
          wx,
          y + 41 + ((i * 31) % 96),
          wx + 20 + Math.cos(i) * 12,
          y + 39 + ((i * 31) % 96),
          i % 6 ? "#86c7bb54" : "#f7d49a89",
          1.4,
        );
      }
    }
    box(c, x, y, w, 42, "#512d2a");
    for (let i = 0; i < w; i += 68) {
      box(c, x + i, y + 4, 65, 11, "#c28758");
      line(c, x + i, y + 20, x + i + 51, y + 20, "#875840");
      dot(c, x + i + 8, y + 9, 2, ink);
      if (i % 204 === 0) {
        box(c, x + i, y + 37, 26, 240, "#1c1a29");
        line(c, x + i + 16, y + 98, x + i + 89, y + 38, "#2b2533", 15);
      }
    }
  }
  const top = ice
    ? "#b4fcff"
    : p.kind === "crumble"
      ? "#ff815b"
      : p.kind === "rest"
        ? mint
        : dock
          ? "#ffcf8c"
          : "#d8c7ae";
  box(c, x, y, w, 4, top);
  box(c, x, y + 7, w, 3, "#09091884");
  if (p.kind === "rest") {
    pool(c, x + w / 2, y, 105, 34, "#6cf4da59");
    sprite(c, a, "crystal", x + w / 2 - 13, y - 37, 26, 37);
  }
  if (p.kind === "crumble")
    for (let i = 15; i < w; i += 45) {
      line(c, x + i, y, x + i + 12, y + 21, ink, 4);
      line(c, x + i + 12, y + 21, x + i + 3, y + 35, ink, 4);
      if (p.timer) box(c, x + i, y, 3, 28, "#ff9453");
    }
  if (p.kind === "lift") for (const dx of [36, w - 36]) chain(c, x + dx, y - 750, 749);
}
function hero(c: Pen, g: Run, a: Art, t: number) {
  c.save();
  const transit = g.transitionTo;
  const shift = transit ? Math.pow(1 - g.transition / transit.duration, 3) * transit.dy * 243 : 0;
  const leap = g.ending ? clamp((2.9 - g.ending) / 1.7, 0, 1) : 0;
  if (g.ending && g.trueEnding) {
    for (let j = 0; j < 6; j++)
      sailor(c, a, j, clamp(g.x - 210 + j * 85, 108 + j * 68, g.room.w - 530 + j * 75), 410, 69);
    for (let i = 0; i < 48; i++)
      dot(c, g.x - 240 + i * 10, 443 - 100 * Math.sin(i * 0.46 + leap * 6) * leap, 4, "#98ebff");
  }
  c.translate(g.x + leap * 250, g.y + shift - Math.sin(leap * Math.PI) * 245 - leap * 75);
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
  if (g.on) pool(c, 0, -2, 50, 10, "#000013dd");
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
  } else if (g.skillFlash && (g.crest === "Rubber" || g.crest === "Gear 5")) {
    sheet = "reach";
    i = (g.crest === "Gear 5" ? 4 : 0) + (Math.floor(g.skillFlash * 30) % 2);
    h = 72;
  } else if (g.swing) {
    sheet = g.aim ? "vertical" : g.on && g.vx && !g.strong ? "rush" : "reach";
    i =
      (g.aim > 0 || (!g.aim && g.strong) ? 4 : 0) +
      (g.aim && g.strong ? 2 : 0) +
      (g.swing < 0.12 !== (g.combo === 1) ? 1 : 0);
    h = 67;
  } else if (!g.on) {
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
  if (g.skillFlash) {
    const phase = 1 - g.skillFlash / 0.26;
    if (g.crest === "Dark") {
      c.save();
      c.translate(0, -44);
      c.rotate(phase * 5);
      for (let j = 0; j < 5; j++) {
        c.rotate((2 * Math.PI) / 5);
        c.beginPath();
        c.arc(0, -40, 42 + Math.abs(phase - 0.52) * 260, 0, 1.9);
        c.strokeStyle = "#bf66f8";
        c.lineWidth = 6;
        c.stroke();
      }
      c.restore();
    } else if (g.crest === "Light") {
      line(c, -180, 42, 249, -130, "#fff7a0", 12);
      line(c, -180, 42, 249, -130, "#ffffff", 5);
    } else if (g.crest === "Rubber") {
      for (let i = 0; i < 4; i++)
        line(c, 30, -i * 17, 140 + 24 * Math.sin(phase * 16 + i), -i * 16 - 19, g.fruit.color + "ce", 4);
    }
  }
  if (g.swing) {
    c.translate(0, -32);
    c.rotate((g.aim * Math.PI) / 2);
    c.beginPath();
    c.arc(g.reach * 0.56, 0, g.reach * 0.46, -0.88, 0.88);
    c.strokeStyle = g.fruit.color;
    c.lineWidth = g.strong ? 9 : 4;
    c.stroke();
    if (g.crest === "Zoan")
      for (let i = -1; i <= 1; i++) line(c, 45, i * 10 + 23, 88, i * 10 - 24, g.fruit.color, 3);
    if (g.crest === "Ice" || g.crest === "Light") line(c, 34, 26, g.reach, -42, g.fruit.color, 7);
    if (g.crest === "Flame" || g.crest === "Dark") pool(c, g.reach, 0, 51, 54, g.fruit.color + "c9");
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
function actors(c: Pen, g: Run, a: Art, t: number, w: number) {
  const draw = (
    row: number,
    col: number,
    x: number,
    y: number,
    h: number,
    dir: number,
    flash = false,
  ) => {
    if (!a.keepers.naturalWidth) return;
    c.save();
    c.translate(x, y);
    c.scale(dir, 1);
    if (flash) c.filter = "brightness(2)";
    c.drawImage(a.keepers, 288 * col, 288 * row, 288, 288, -h / 2, -h, h, h);
    c.restore();
  };
  for (const e of g.enemies) {
    if (e.x < g.camX - 260 || e.x > g.camX + w + 260 || e.y < g.camY - 80 || e.y > g.camY + 800)
      continue;
    const [r, , h] = roster[e.kind],
      y = e.y + (e.kind === "bat" ? 20 : 0);
    const row = e.kind === "demon" ? 6 + e.phase - 1 : e.kind === "venom" ? 7 : r;
    draw(row, e.wind || e.stun ? 2 : e.attack ? 3 : Math.floor(t * 5) % 2, e.x, y, h, e.face, !!e.flash);
    if (e.wind) {
      pool(c, e.x, y - h * 0.72, 69, 75, "#ff512d91");
      caption(c, "!", e.x, y - h - 6, "#ff8761", 31);
      line(c, e.x, y - 1, e.x + e.face * (e.boss ? 168 : 86), y - 1, "#ff8655", 4);
    } else if (e.stun || e.burn || e.slow)
      caption(
        c,
        e.stun ? "✦ ✦ ✦" : e.slow ? "❄" : "✹",
        e.x,
        y - h,
        e.stun ? gold : e.slow ? mint : "#ff7357",
      );
    if (e.hp < e.max && !e.boss) {
      box(c, e.x - 22, y - h - 6, 44, 4, ink);
      box(c, e.x - 22, y - h - 6, (44 * e.hp) / e.max, 3, "#ff725e");
    }
  }
  if (g.room.id === "bridge" || g.room.id === "roost") {
    const x =
      g.room.id === "bridge" ? (g.transitionTo ? g.x + 72 + g.transition * 773 : g.pursuit) : 541;
    if (g.room.id === "roost") {
      caption(c, "z", 479, 206 + Math.sin(t * 2) * 4, gold, 18);
      caption(c, "Z", 456, 188 + Math.sin(t * 2 - 1) * 4, gold, 24);
    }
    draw(3, g.room.id === "bridge" ? Math.floor(t * 6) % 2 : 0, x, 446, 240, -1);
    if (g.room.id === "bridge") caption(c, "SPHINX", x, 191);
  }
  for (const b of g.bolts) {
    pool(c, b.x, b.y, b.r * 2.3, b.pool ? 35 : b.r * 2.3, b.color + "b5");
    c.fillStyle = b.color;
    c.beginPath();
    c.ellipse(b.x, b.y, b.r, b.pool ? 11 : b.r, 0, 0, Math.PI * 2);
    c.fill();
    if (!b.pool) dot(c, b.x - 4, b.y - 5, b.r * 0.49, "#fff1dc");
  }
  if (g.grapple) line(c, g.x, g.y - 40, g.grapple.x, g.grapple.y, "#ffc293", 8);
  hero(c, g, a, t);
}
function snail(c: Pen, a: Art, x: number, y: number, t: number, saved: boolean) {
  c.save();
  c.translate(x, y);
  const glow = saved ? mint : gold;
  pool(c, 0, -54, 132, 118, saved ? "#67ffd448" : "#ffba5369");
  sprite(c, a, "plinth", -56, -45, 112, 54);
  c.lineCap = "round";
  const oval = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#301e25";
    c.lineWidth = 2.6;
    c.stroke();
  };
  oval(0, -42, 39, 10, "#efaa4b");
  c.translate(0, Math.sin(t * 2.6) * 1.6);
  oval(-10, -63, 27, 26, "#d47a36");
  oval(-10, -64, 22, 21, "#ffcf64");
  c.strokeStyle = "#aa4929";
  c.lineWidth = 3;
  c.beginPath();
  for (let i = 0; i < 13; i += 0.15)
    c.lineTo(-10 + Math.cos(i) * i * 1.45, -64 + Math.sin(i) * i * 1.45);
  c.stroke();
  line(c, -28, -86, -24, -91, ink, 9);
  line(c, 1, -91, 6, -86, ink, 9);
  line(c, -25, -91, 4, -91, "#422435", 7);
  line(c, -21, -93, 1, -93, gold, 2);
  oval(22, -53, 15, 13, "#ffe098");
  for (const dx of [15, 33]) {
    const tip = dx + (dx === 15 ? -2 : 3);
    line(c, dx, -60, tip, -77, ink, 8);
    line(c, dx, -60, tip, -77, "#ffce66", 4);
    oval(tip, -79, 8, 7, "#ffefc1");
    line(c, tip - 4, -79, tip, -77, ink, 1.8);
    line(c, tip, -77, tip + 4, -79, ink, 1.8);
  }
  line(c, 21, -52, 26, -52, "#6d3424", 2);
  caption(c, "z", 46, -83 + Math.sin(t * 2) * 3, glow, 14);
  caption(c, "Z", 57, -94 + Math.sin(t * 2 - 1) * 4, glow, 18);
  c.restore();
}
function fittings(c: Pen, g: Run, a: Art, t: number) {
  const r = g.space;
  if (r.id === "dock" || r.id === "bulkhead") {
    for (const x of [62, 928, 1300]) {
      sprite(c, a, "beacon", x - 30, 247, 60, 165);
      pool(c, x, 279, 84, 86, "#ffba5096");
    }
  }
  if (r.id === "hub" || r.id === "armory") {
    sprite(c, a, "cog", 91, 256, 170, 154);
    sprite(c, a, "pennant", 628, 40, 90, 119);
  }
  if (r.scene === 5)
    for (const p of g.platforms) {
      if (p.w > 250 && Math.abs(p.x - g.x) < 1200) sprite(c, a, "salt", p.x + 20, p.y - 81, 78, 83);
    }
  if (r.id === "cauldron" || r.id === "magma") {
    sprite(c, a, "cauldron", 410, 0, 220, 281);
    pool(c, 520, 209, 151, 160, "#ff842e6e");
  }
  if (r.id === "lift" || r.id === "shaft") {
    for (let y = Math.floor((g.camY - g.lift) / 240) * 240 + g.lift; y < g.camY + 620; y += 240) {
      for (const x of [12, r.w - 47]) {
        box(c, x, y, 35, 96, ink);
        dot(c, x + 17, y + 43, 11, "#ff4833");
        pool(c, x + 17, y + 43, 57, 58, "#ff443199");
      }
    }
  }
  for (const sign of r.signs) {
    const { x, y, text } = sign;
    const color = sign.optional ? mint : gold;
    c.font = "800 14px system-ui";
    const w = c.measureText(text).width + 30;
    const post = r.platforms.find((p) => x >= p.x && x <= p.x + p.w && p.y > y && p.y - y < 140);
    if (post) {
      box(c, x - 5, y + 10, 10, post.y - y - 10, ink);
      box(c, x - 3, y + 10, 6, post.y - y - 10, "#623e34");
      box(c, x - 3, y + 10, 2, post.y - y - 10, "#c69768");
      box(c, x - 9, post.y - 5, 18, 5, "#af8260");
    }
    box(c, x - w / 2 - 3, y - 19, w + 6, 36, ink);
    box(c, x - w / 2, y - 16, w, 30, "#432b2a");
    box(c, x - w / 2, y - 16, w, 2, color);
    for (const sign of [-1, 1]) dot(c, x + sign * (w / 2 - 6), y, 2, gold);
    caption(c, text, x, y + 4, color);
  }
  for (const l of r.links) {
    const x = clamp(l.x, 53, r.w - 53),
      y = l.y,
      locked = g.lock(l);
    if (l.type === "fall") {
      if (locked) {
        sprite(c, a, "bars", x - 74, y - 124, 148, 125);
        caption(c, "Needs " + locked, x, y - 23, "#ffbc90");
      } else {
        box(c, x - l.width! / 2, y, l.width!, 260, "#030819");
        for (let i = 0; i < 3; i++) {
          const h = y + 13 + i * 25 + Math.sin(t * 3) * 5;
          line(c, x - 15, h, x, h + 9, gold, 4);
          line(c, x, h + 9, x + 15, h, gold, 4);
        }
        caption(c, rooms[l.to].name, x, y - 23, gold);
      }
      continue;
    }
    if (l.type === "smash") {
      box(c, x - 112, y, 224, 8, "#ffa351");
      for (let i = -90; i <= 90; i += 35) line(c, x + i, y, x + i + 20, y + 34, ink, 6);
      caption(c, "↓", x, y - 12, gold, 26);
      continue;
    }
    const left = l.x === 0;
    // An open route gets a clear sightline. Bars only appear while locked.
    if (locked) {
      sprite(c, a, "bars", x - 61, y - 135, 122, 136);
      caption(c, locked, clamp(x, 92, r.w - 92), y - 148, "#ffa78c");
    } else if (!r.signs.some((s) => Math.abs(s.x - x) < 180 && Math.abs(s.y - y) < 125)) {
      const color = l.type === "gate" ? mint : gold;
      const dir = left ? -1 : 1;
      pool(c, x, y - 48, 38, 46, color + "4a");
      for (let n = 0; n < 2; n++) {
        const xx = x + (n * 12 + Math.sin(t * 3) * 3) * dir;
        line(c, xx - 9 * dir, y - 62, xx, y - 52, color, 3);
        line(c, xx - 9 * dir, y - 42, xx, y - 52, color, 3);
      }
      if (nearEdge(g.x, x) || l.type !== "walk")
        caption(c, rooms[l.to].name, clamp(x, 96, r.w - 96), y - 88, color);
    }
  }
  for (const i of r.items) {
    if (!g.active(i)) continue;
    const { x, y, type } = i;
    const hidden = type === "wall" || type === "crate" || type === "barrier";
    if (!hidden) pool(c, x, y - 36, 85, 83, "#ffb53777");
    if (type === "cell") {
      snail(c, a, x, y, t, g.cell === i.id);
    } else if (type === "ally" || i.id === "Ivankov") {
      sailor(c, a, Object.keys(allies).indexOf(i.id), x, y, 77);
      if (type === "ally") sprite(c, a, "cage", x - 49, y - 134, 98, 136);
    } else if (type === "chest") {
      box(c, x - 34, y - 47, 68, 45, ink);
      box(c, x - 31, y - 44, 62, 39, "#965028");
      for (const dx of [-25, 21]) box(c, x + dx, y - 45, 5, 42, gold);
      box(c, x - 31, y - 26, 62, 4, gold);
      dot(c, x, y - 22, 7, gold);
    } else if (type === "crate") {
      sprite(c, a, "dockCrates", x - 45, y - 70, 91, 71);
    } else if (hidden) {
      const h = type === "barrier" ? 166 : type === "wall" ? 122 : 59;
      box(c, x - 31, y - h, 62, h, ink);
      box(c, x - 27, y - h + 4, 54, h - 8, type === "wall" ? "#555369" : "#924d2d");
      if (type === "wall") {
        line(c, x + 8, y - h, x - 10, y - 61, ink, 5);
        line(c, x - 10, y - 61, x + 6, y - 48, ink, 5);
        line(c, x + 6, y - 48, x - 10, y - 2, ink, 5);
      } else for (const s of [-1, 1]) line(c, x - 23 * s, y - h + 8, x + 23 * s, y - 8, "#d4904e", 7);
    } else
      sprite(
        c,
        a,
        i.id.startsWith("meat") ? "meat" : type === "switch" ? "bell" : "gem",
        x - 24,
        y - 51 + Math.sin(t * 3) * 6,
        48,
        46,
      );
    if (type !== "cell" && (!hidden || type === "barrier"))
      caption(c, i.label, x, y - (type === "barrier" ? 180 : type === "ally" ? 146 : 99));
    if (g.has("Buggy") && (type === "wall" || type === "chest") && Math.abs(x - g.x) < 420)
      caption(c, "✦", x + 18, y - 122, gold, 25 + Math.sin(t * 5) * 8);
  }
  if (g.bypass) caption(c, "← Bon Clay", 89, 302, mint);
  if (["dock", "bulkhead"].includes(r.id)) {
    chain(c, 618, -40, 208);
    chain(c, 763, -40, 208);
    sprite(c, a, "grate", 586, 151, 210, 57);
    caption(c, r.id === "dock" ? "SEALED  /  01" : "RED ALERT  /  01", 690, 196, "#ff8876");
  }
}
const nearEdge = (x: number, edge: number) => Math.abs(x - edge) < 200;
export function followCamera(g: Run, w: number, h: number, reduce: boolean, elapsed: number) {
  const r = g.space,
    span = Math.min(w, r.w);
  const targetLead =
    reduce || Math.abs(g.vx) < 12 ? 0 : Math.sign(g.vx) * span * (r.id === "bridge" ? 0.05 : 0.115);
  g.lead += (targetLead - g.lead) * (1 - Math.exp(-5 * elapsed));
  const cx = clamp(g.x - span / 2 + g.lead, 0, r.w - span) - (w - span) / 2;
  const climbing = ["shaft", "west", "east"].includes(r.id);
  // Reveal the Watch beneath the upper cells before the player steps off.
  const overlook = g.room.id === "block" && !g.has("gate:armory") && g.x > 1280;
  const follow = overlook
    ? g.y - h * 0.74 + clamp((g.x - 1280) / 310, 0, 1) * h * 0.4
    : climbing
      ? g.y - h * 0.72
      : g.on && !g.on.motion
        ? g.y - h * 0.74
        : clamp(g.camY, g.y - h * 0.86, g.y - h * 0.31);
  const cy = clamp(follow, r.top, 0);
  const blend = reduce ? 1 : 1 - Math.exp(-10 * elapsed);
  g.camX =
    r.w <= w
      ? cx
      : clamp(clamp(g.camX + (cx - g.camX) * blend, g.x - w * 0.83, g.x - w * 0.17), 0, r.w - w);
  g.camY = clamp(clamp(g.camY + (cy - g.camY) * blend, g.y - h * 0.9, g.y - h * 0.235), r.top, 0);
}
export function draw(c: Pen, g: Run, a: Art, w: number, h: number, reduce: boolean, elapsed: number) {
  const t = reduce ? 0 : g.time,
    r = g.space;
  followCamera(g, w, h, reduce, elapsed);
  landscape(c, g, a, w, h, t);
  c.save();
  const shake = reduce ? 0 : g.shock * 0.64;
  c.translate(
    -Math.round(g.camX) + Math.sin(t * 83) * shake,
    -Math.round(g.camY) + Math.cos(t * 91) * shake,
  );
  if (r.id === "hub") {
    const far = origin(rooms.armory).x;
    for (const x of [850, 1075, 1310, 1580, 1840]) chain(c, x, -275, 327);
    if (g.has("gate:armory")) caption(c, "Armory express  →", 2060, -78, gold, 16);
    for (const x of [far + 60, far + 682, far + 1660]) {
      chain(c, x, -40, 145);
      sprite(c, a, "pennant", x - 43, 96, 86, 126);
    }
    for (const x of [far + 45, far + 616]) sprite(c, a, "cog", x - 65, 285, 130, 128);
  }
  if (r.pit === "fire") {
    box(c, 0, 501, r.w, 140, "#ff4a17");
    for (let i = 0; i < w + 120; i += 43)
      pool(c, g.camX + i, 512 + Math.sin(i + t * 3) * 7, 66, 82, "#ffc92da6");
  } else if (r.scene && r.pit !== "abyss" && g.camY > -200) {
    for (let x = Math.floor(g.camX / 23) * 23; x < g.camX + w; x += 23) {
      c.beginPath();
      c.moveTo(x, 555);
      c.lineTo(x + 13, 484 + 12 * Math.sin(x));
      c.lineTo(x + 26, 555);
      c.fillStyle = r.pit === "ice" ? "#aedefb" : "#a12a46";
      c.fill();
      line(c, x, 555, x + 13, 484 + 12 * Math.sin(x), "#ffcbaa");
    }
  }
  for (const p of g.platforms)
    if (p.x + p.w >= g.camX && p.x <= g.camX + w && p.y >= g.camY - 300 && p.y <= g.camY + h)
      slab(c, g, a, p);
  for (const hz of r.hazards) {
    const { x, y, type } = hz,
      u = g.hazardPhase(hz);
    if (Math.abs(x - g.x) > w || Math.abs(y - g.y) > h + 120) continue;
    if (type === "anchor") {
      if (y < g.camY + 67 && g.y - y < 523 && g.y - y > 84)
        caption(c, "↑ Grapple", x, g.camY + 82, gold, 16);
      chain(c, x, y - 97, 96);
      dot(c, x, y, 16, gold);
      dot(c, x, y, 10, ink);
      caption(c, "↑", x, y + 4);
    } else if (type === "icicle") {
      const yy = y - 335 + Math.max(0, u - 0.48) * 760;
      line(c, x, yy - 57, x, yy, "#b9fcff", 11);
      caption(c, "▼", x, yy + 9, "#eafcff");
      if (u < 0.48) caption(c, "!", x, y - 15, "#ff8367", 27);
    } else {
      const col = type === "laser" ? "#ff4472" : "#ff8a39";
      box(c, x - 21, y - 8, 42, 8, ink);
      line(c, x, y, x, y - hz.h, col, u > 0.61 ? 19 : 2);
      if (u > 0.61) line(c, x, y, x, y - hz.h, "#fff5bd", 6);
      else if (u > 0.36) caption(c, "!", x, y - 12, col, 24);
    }
  }
  for (const x of [0, r.w - 10])
    if (!r.links.some((l) => Math.abs(l.x - x) < 20 && Math.abs(l.y - g.y) < 198 && !g.lock(l)))
      box(c, x, r.top, 10, 600 - r.top, "#070b1db5");
  fittings(c, g, a, t);
  actors(c, g, a, t, w);
  if (r.id === "shaft") {
    box(c, 0, g.pursuit, r.w, 600, "#9622bde0");
    for (let i = 0; i <= r.w; i += 32)
      pool(c, i, g.pursuit + Math.sin(t * 4 + i) * 11, 70, 74, "#ec80ffa1");
  }
  for (const f of g.fx) {
    const u = 1 - f.life / 0.32;
    c.globalAlpha = 1 - u;
    c.strokeStyle = f.color;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(f.x, f.y, f.radius * u, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 12; i++) {
      const dx = Math.cos(i * 2.4) * f.radius,
        dy = Math.sin(i * 2.4) * f.radius;
      line(c, f.x + dx * u, f.y + dy * u, f.x + dx * (u + 0.28), f.y + dy * (u + 0.28), f.color, 3);
    }
  }
  c.restore();
  if (r.id === "shaft" || r.id === "bridge") {
    const vertical = r.id === "shaft";
    const distance = g.pursuit - (vertical ? g.y : g.x + 51);
    const haze = vertical
      ? c.createLinearGradient(0, h, 0, h - 95)
      : c.createLinearGradient(w, 0, w - 135, 0);
    const intensity = clamp(1 - distance / 335, 0.15, 0.92);
    haze.addColorStop(
      0,
      vertical ? "rgba(195,67,255," + intensity + ")" : "rgba(255,77,46," + intensity + ")",
    );
    haze.addColorStop(1, "transparent");
    c.fillStyle = haze;
    c.fillRect(0, 0, w, h);
  }
  if (g.transitionTo && g.room.id === "cauldron") {
    box(c, 0, 0, w, h, "rgba(123,23,187," + clamp(1.55 - g.transition, 0, 0.77) + ")");
  }
  if (g.poisoned) {
    const shade = c.createRadialGradient(w / 2, h / 2, 90, w / 2, h / 2, Math.max(w, h) * 0.55);
    shade.addColorStop(0, "#7e28a600");
    shade.addColorStop(1, "#8620adbd");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  }
  if (g.transitionTo) box(c, 0, 0, w, h, "rgba(3,7,24," + clamp(1 - g.transition * 3, 0, 1) + ")");
}
