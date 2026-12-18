import { Escape, limit, cadence } from "./engine";
type Pen = CanvasRenderingContext2D;
const ink = "#090c20",
  gold = "#ffdc66",
  white = "#fffbea";
const accents = ["#60f6ff", "#9cd7ff", "#ff9258", "#ffc353", "#a5f55b", "#ff536d", "#ffce60"];
function box(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function label(c: Pen, x: number, y: number, text: string, color = white, size = 14) {
  c.fillStyle = color;
  c.strokeStyle = ink;
  c.lineJoin = "round";
  c.lineWidth = 4;
  c.font = "900 " + size + "px monospace";
  c.textAlign = "center";
  c.strokeText(text, x, y);
  c.fillText(text, x, y);
}
function circle(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function person(
  c: Pen,
  x: number,
  y: number,
  dir: number,
  kind: "pirate" | "guard" | "warden" | "beast",
  step: number,
  size: number,
  arm = 0,
  hurt = false,
) {
  const hero = kind === "pirate",
    boss = kind === "warden";
  const red = hero ? "#ff3d4f" : boss ? "#9b59ff" : "#ff732f",
    skin = hero ? "#ffb780" : kind === "beast" ? "#afee60" : "#8e9bbe";
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(dir * size, size);
  if (hurt) c.filter = "brightness(2.8)";
  const rect = (x: number, y: number, w: number, h: number, col: string) => box(c, x, y, w, h, col);
  const foot = Math.round(Math.sin(step) * 6);
  for (const side of [-1, 1]) {
    const leg = side * (7 + foot);
    rect(leg - 5, -16, 11, 15, ink);
    rect(leg - 2, -15, 6, 8, "#46548b");
    rect(leg - 4, -6, 14, 6, ink);
    rect(leg - 1, -5, 9, 3, "#9d573c");
  }
  if (boss) {
    rect(-25, -44, 39, 34, "#421356");
    rect(-30, -16, 40, 10, "#6e24a0");
  }
  rect(-14, -32, 27, 21, ink);
  rect(-10, -30, 20, 13, hero ? "#17658e" : "#5e6297");
  rect(-12, -19, 25, 5, red);
  rect(1, -19, 6, 5, gold);
  rect(-18, -31, 9, 16, ink);
  rect(-16, -28, 6, 8, red);
  rect(-16, -21, 6, 5, skin);
  rect(-13, -52, 27, 23, ink);
  rect(-9, -47, 21, 15, skin);
  rect(4, -43, 8, 6, white);
  rect(7, -43, 4, 5, ink);
  if (hero) {
    rect(-15, -53, 23, 10, "#142444");
    rect(-11, -57, 9, 8, "#124267");
    rect(-18, -47, 11, 11, "#112845");
    rect(-11, -51, 27, 5, red);
    rect(-13, -32, 28, 5, red);
    rect(-26, -32, 16, 5, red);
    rect(-37, -35 + Math.sin(step) * 3, 14, 5, "#fa364e");
  } else {
    rect(-15, -54, 29, 13, ink);
    rect(-11, -51, 23, 7, "#aabee6");
    rect(-12, -41, 27, 6, ink);
    rect(3, -40, 9, 3, "#ff4039");
    rect(-17, -46, 34, 4, red);
    rect(-13, -31, 28, 4, gold);
    if (boss || kind === "beast") {
      for (const s of [-1, 1]) {
        rect(14 * s - 4, -56, 7, 15, gold);
        rect(18 * s - 3, -62, 6, 10, gold);
      }
      rect(-3, -59, 7, 11, gold);
    }
  }
  rect(9, -28, arm + 13, 10, ink);
  rect(10, -27, arm + 9, 5, skin);
  rect(arm + 14, -32, 13, 15, ink);
  rect(arm + 16, -30, 9, 10, hero ? red : skin);
  if (!hero) {
    rect(19, -54, 4, 33, gold);
    rect(15, -55, 14, 16, "#aab9de");
    rect(15, -55, 14, 4, white);
  }
  c.restore();
}
function blade(c: Pen, g: Escape, reduce: boolean) {
  const { x, y } = g.player;
  const age = cadence - g.swing,
    attacking = age < 0.17;
  c.save();
  c.translate(x, y - 28);
  c.scale(attacking ? g.strike : g.face, 1);
  if (attacking) {
    c.rotate((g.aim * Math.PI) / 2);
    c.scale(1, g.combo);
    const t = Math.min(1, age / 0.115);
    c.globalAlpha = Math.min(1, (0.17 - age) / 0.075);
    c.save();
    c.scale(0.87 + 0.13 * Math.min(1, 5 * t), 0.81 + 0.19 * t);
    // Two tapered edges leave the target readable through the middle.
    for (const [scale, color] of [
      [1.07, "#00deff77"],
      [1, "#b5ffff"],
      [0.93, "#ffffff"],
    ] as const) {
      c.save();
      c.scale(scale, scale);
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(3, -62);
      c.bezierCurveTo(124, -73, 133, 44, 12, 67);
      c.bezierCurveTo(87, 42, 96, -46, 3, -62);
      c.fill();
      c.restore();
    }
    c.restore();
    c.rotate(reduce ? 0 : -0.85 + 1.74 * (1 - (1 - t) ** 3));
  } else c.rotate(-0.84);
  c.translate(21, 2);
  box(c, 2, -9, 5, 18, ink);
  box(c, 3, -8, 3, 16, gold);
  c.beginPath();
  c.moveTo(7, -3);
  const length = attacking ? 61 : 34;
  c.quadraticCurveTo(length * 0.76, 0, length, -9);
  c.quadraticCurveTo(length * 0.84, 4, 7, 4);
  c.closePath();
  c.lineWidth = 2;
  c.strokeStyle = ink;
  c.stroke();
  c.fillStyle = white;
  c.fill();
  c.restore();
}
function impacts(c: Pen, g: Escape, reduce: boolean) {
  for (const f of g.effects) {
    c.save();
    c.translate(f.x, f.y);
    c.rotate(f.angle);
    const t = f.age / 0.22;
    c.globalAlpha = 1 - t * t;
    if (t < 0.4) circle(c, 0, 0, 16 * (1 - t), white);
    for (let i = 0; i < 10; i++) {
      c.rotate(Math.PI / 5);
      const distance = (i % 3 === 0 ? 68 : 35) * (reduce ? 0.35 : Math.sqrt(t));
      const length = (i % 5 === 4 ? 60 : i % 2 ? 20 : 34) * (1 - t);
      c.fillStyle = i % 2 ? white : f.color;
      c.beginPath();
      c.moveTo(distance, -3);
      c.lineTo(distance + length, 0);
      c.lineTo(distance, 3);
      c.fill();
    }
    c.restore();
  }
}
export function draw(
  c: Pen,
  g: Escape,
  w: number,
  h: number,
  art: HTMLImageElement,
  reduce: boolean,
) {
  const zoom = Math.min(h / 540, w / 485),
    view = w / zoom,
    top = (h - zoom * 540) / 2;
  const cam = limit(
    g.player.x - view * 0.37,
    Math.min(0, (g.width - view) / 2),
    Math.max(0, g.width - view),
  );
  const accent = accents[g.level],
    t = reduce ? 0 : g.elapsed;
  c.fillStyle = "#09112b";
  c.fillRect(0, 0, w, h);
  if (art.naturalWidth) {
    const k = Math.max((w * 1.22) / art.width, h / art.height);
    c.drawImage(
      art,
      (-(art.width * k - w) * cam) / g.width,
      (h - art.height * k) / 2,
      art.width * k,
      art.height * k,
    );
  }
  box(
    c,
    0,
    0,
    w,
    h,
    ["#07042436", "#309fe72e", "#9b221751", "#dc741a24", "#13705440", "#930d4840", "#40114e44"][
      g.level
    ],
  );
  c.save();
  if (g.shake > 0 && !reduce)
    c.translate(Math.sin(t * 159) * g.shake * 32, Math.cos(t * 187) * g.shake * 19);
  c.translate(0, top);
  c.scale(zoom, zoom);
  c.translate(-cam, 0);
  for (let i = 0; i < 46; i++)
    box(
      c,
      cam + ((i * 179 + Math.sin(t + i) * 13) % view),
      510 - ((i * 79 + t * 19) % 480),
      3,
      3,
      accent + "a0",
    );
  for (const l of g.ledges) {
    if (l.x > cam + view || l.x + l.w < cam) continue;
    if (l.ice !== undefined) {
      box(c, l.x, l.y, l.w, 12, "#85fcffbb");
      box(c, l.x, l.y, l.w, 4, white);
      continue;
    }
    if (!g.boss || l.y === 440) {
      box(c, l.x, l.y, l.w, 550, ink);
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < l.w - 24; i += 38)
          box(
            c,
            l.x + i + 5,
            l.y + j * 19 + 9,
            Math.min(35, l.w - i - 8),
            16,
            j % 2 ? "#16203b" : "#212843",
          );
    } else box(c, l.x, l.y, l.w, 22, ink);
    box(c, l.x - 4, l.y - 3, l.w + 8, 13, ink);
    box(c, l.x, l.y, l.w, 5, accent);
    box(c, l.x, l.y + 5, l.w, 4, "#4a5272");
    for (let x = l.x + 10; x < l.x + l.w; x += 26) box(c, x, l.y + 11, 5, 4, "#77799a");
    if (l.spikes)
      for (let i = -2; i <= 2; i++)
        for (let j = 0; j < 9; j++)
          box(
            c,
            l.x + l.w / 2 + i * 10 - j / 2,
            l.y - 27 + j * 3,
            2 + j,
            4,
            j < 4 ? white : "#ff3062",
          );
  }
  if (!g.boss) {
    const y = g.layout[8].y;
    box(c, g.gate - 39, y - 109, 78, 109, ink);
    box(c, g.gate - 33, y - 102, 66, 102, g.key ? "#59ffe6" : "#454061");
    for (let j = 0; j < 6 && !g.key; j++) box(c, g.gate - 31 + j * 11, y - 102, 5, 102, ink);
    label(c, g.gate, y - 118, g.key ? "EXIT →" : "LOCKED", g.key ? "#66ffda" : gold);
  }
  if (g.captive) {
    const { x, y } = g.captive;
    box(c, x - 22, y - 22, 44, 45, ink);
    box(c, x - 12, y - 13, 24, 24, "#ff9761");
    for (let j = -2; j <= 2; j++) box(c, x + j * 10 - 2, y - 20, 5, 42, "#98a1c5");
    box(c, x - 24, y - 25, 48, 5, gold);
    box(c, x - 24, y + 21, 48, 5, gold);
    label(c, x, y - 38, "RESCUE", gold);
  }
  if (g.meat) {
    const { x, y } = g.meat;
    box(c, x - 22, y - 3, 44, 7, white);
    for (const s of [-1, 1]) box(c, x + s * 21 - 3, y - 8, 7, 17, white);
    circle(c, x, y, 16, "#8b2c21");
    circle(c, x, y - 4, 11, "#fb7540");
    label(c, x, y - 26, "+2 HP", "#9cffa0");
  }
  for (const e of g.enemies) {
    if (e.hp <= 0 || e.x < cam - 100 || e.x > cam + view + 100) continue;
    const k = g.boss ? 2.18 : e.large ? 1.49 : 1;
    person(
      c,
      e.x,
      e.y,
      e.dir,
      g.boss ? "warden" : g.level === 4 ? "beast" : "guard",
      t * 10,
      k,
      0,
      e.hit > 0,
    );
    if (e.windup > 0 && e.frozen <= 0) {
      const d = e.dir;
      box(c, e.x, e.y - 6, d * (g.boss ? 152 : 96), 6, "#ff365b99");
      label(c, e.x + 30 * d * k, e.y - 50 * k, "!", "#ff5869", 29);
    }
    if (e.frozen > 0) box(c, e.x - 20 * k, e.y - 60 * k, 40 * k, 60 * k, "#71f1ff99");
    const y = e.y - 71 * k;
    box(c, e.x - 28, y, 56, 7, ink);
    box(c, e.x - 26, y + 2, (52 * e.hp) / e.max, 3, "#ff4d53");
    if (e.large) label(c, e.x, y - 9, g.boss ? "WARDEN" : "KEY HOLDER", gold, 13);
  }
  const p = g.player;
  if (g.invincible > 0) circle(c, p.x, p.y - 30, 39, "#9cefff44");
  if (g.glow > 0) {
    const color = { Flame: "#ff6133", Ice: "#79ebff", Rubber: "#ffb638", Lightning: "#fff752" }[
      g.fruit
    ];
    if (g.fruit === "Lightning") box(c, p.x - g.face * 198, p.y - 32, g.face * 198, 10, color);
    else if (g.fruit !== "Rubber") circle(c, p.x, p.y - 27, 150 * (1 - g.glow * 2), color + "62");
    for (let i = 0; i < 18; i++)
      box(c, p.x + Math.cos(i * 2.4) * 100, p.y - 24 + Math.sin(i * 2.4) * 80, 8, 8, color);
  }
  if (g.dash > 0 && !reduce) {
    c.save();
    for (let i = 3; i > 0; i--) {
      c.globalAlpha = 0.5 - i * 0.12;
      person(c, p.x - g.dashDir * i * 24, p.y, g.dashDir, "pirate", 1.4, 1.07);
      box(c, p.x - g.dashDir * 10, p.y - i * 14, -g.dashDir * (50 + i * 16), 4, "#9effff");
    }
    c.restore();
  }
  if (g.focus > 0) {
    c.beginPath();
    c.arc(p.x, p.y - 29, 41, -Math.PI / 2, (Math.PI * 2 * g.focus) / 0.85 - Math.PI / 2);
    c.lineWidth = 5;
    c.strokeStyle = "#68ffe9";
    c.stroke();
  }
  const reach = g.glow > 0 && g.fruit === "Rubber" ? 255 : 0;
  person(
    c,
    p.x,
    p.y,
    g.swing > 0.16 ? g.strike : g.face,
    "pirate",
    !g.ground ? 1.4 : Math.abs(g.vx) > 20 ? t * 20 : 0,
    1.07,
    reach,
  );
  if (reach) box(c, p.x + g.face * (reach + 30), p.y - 39, 5, 22, white);
  else if (g.dash <= 0) blade(c, g, reduce);
  impacts(c, g, reduce);
  if (g.phase === 3 && g.collapse <= 0.85) {
    box(c, g.impactX - 22, 0, 44, 442, "#ff3a4d55");
    label(c, g.impactX, 155, "!", gold, 28);
  }
  for (const b of g.bolts) {
    circle(c, b.x, b.y, b.heavy ? 19 : 11, "#ff3354");
    circle(c, b.x, b.y, b.heavy ? 12 : 7, gold);
    circle(c, b.x, b.y, 4, white);
  }
  for (const f of g.sparks) label(c, f.x, f.y - 42 * (0.63 - f.life), f.word, f.color, 17);
  if (g.danger < 540) {
    const color = g.boss ? "#b750fd" : "#ff5030";
    box(c, cam, g.danger, view, 600, color);
    for (let i = 0; i < view; i += 12)
      box(c, cam + i, g.danger - 4 + Math.sin(t * 5 + i) * 4, 12, 9, g.boss ? "#87ff73" : gold);
  }
  c.restore();
}
