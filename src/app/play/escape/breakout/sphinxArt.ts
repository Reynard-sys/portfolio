import type { Pen } from "../cel";
import { reelOf, looped, stamp, stepped } from "./frameArt";
import { trailAt } from "./escapes";
import { roomBiome, roomOf } from "./ink";
import type { Run } from "./run";
import { clamp } from "./run";
import { cloud, lick, paint, path, poly, smooth, unit } from "./shotArt";

/*
 * The Sphinx of Level 2: a lion with a huge sorrowful human face who shouts the names of noodle dishes.
 * Drawn frame by frame like everyone else. This file decides which drawing is up, and adds what it
 * kicks up and what it says. It faces right, with its soles at y = 0.
 */
const LINE = 2.45;
const roomInk = () => {
  const b = roomBiome();
  if (!b) return "#120a12";
  const t = roomOf(b).ink;
  return `rgb(${Math.round(t[0] * 255)},${Math.round(t[1] * 255)},${Math.round(t[2] * 255)})`;
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const soft = (k: number) => { const u = unit(k); return u * u * (3 - 2 * u); };
const live = (c: Pen, make: (p: Path2D) => void, fill: string, line = LINE, edge = roomInk()) => paint(c, path(make), fill, line * 0.8, "", edge);

const MENU = ["RAMEN!", "SOBA!", "UDON!", "TANMEN!", "SOMEN!", "CHAMPON!", "TSUKEMEN!"];
/** Lettering thrown out of the mouth: it bursts in, trembles, and tears off behind. */
function shout(c: Pen, word: string, x: number, y: number, side: number, u: number, still: boolean) {
  if (u <= 0 || u >= 1) return;
  const su = still ? u : Math.floor(u * 18) / 18, ink = roomInk();
  const pop = su < 0.14 ? mix(0.3, 1.22, su / 0.14) : 1 + 0.22 * Math.exp(-(su - 0.14) * 22), shake = still ? 0 : (1 - su) * 2;
  c.save();
  c.globalAlpha *= 1 - unit((u - 0.8) / 0.2);
  // Over the mane, never over the hero, and always inside the picture
  const m = c.getTransform(), half = word.length * 11 + 22, left = -m.e / m.a, top = -m.f / m.d;
  const sx = clamp(x + side * su * 14, left + half, left + c.canvas.width / m.a - half), sy = Math.max(top + 112, y - su * 10);
  c.translate(sx + Math.sin(su * 190) * shake, sy);
  c.rotate(side * -0.07);
  c.scale(pop, pop);
  c.textAlign = "center";
  c.font = "italic 900 28px Archivo, 'Arial Black', sans-serif";
  c.lineJoin = "round";
  [...word].forEach((ch, i) => {
    const k = i - (word.length - 1) / 2, at = k * 21;
    c.save();
    c.translate(at, Math.abs(k) * -1.6 + (i % 2 ? 3 : -3));
    c.rotate(k * 0.035);
    c.strokeStyle = ink;
    c.lineWidth = 7;
    c.strokeText(ch, 0, 0);
    c.strokeStyle = "#c9382e";
    c.lineWidth = 2.6;
    c.strokeText(ch, 0, 0);
    c.fillStyle = "#fff3cf";
    c.fillText(ch, 0, 0);
    c.restore();
  });
  c.restore();
}

// ---------------------------------------------------------------- in the world
type Mind = { x: number; stride: number; seenAt: number; wasNear: boolean; heldAt: number; last: number; upAt: number; landedAt: number; aloft: boolean };
const minds = new WeakMap<Run, Mind>();
const LOPE = 3.1, POUND = 1.3;
/** Seconds it takes to get to its feet, to roar once, and between roars. */
const RISE = 1.15, ROAR = 1.3, WATCH = 4.4;
/** One kick from wall to wall on the way up a tower, and how long it stays crouched after a drop. */
const KICK = 0.52, LAND = 0.2;
/** Top of the head in each mood, where the shouting comes from. */
const CROWN = -182;
/** Draws the Sphinx for this frame, asleep in its roost or hunting along the bridge. */
export function drawBeast(c: Pen, g: Run, x: number, y: number, reduce: boolean) {
  const reel = reelOf("sphinx");
  if (!reel) return;
  let m = minds.get(g);
  if (!m) minds.set(g, (m = { x, stride: 0, seenAt: -9, wasNear: false, heldAt: -9, last: g.time, upAt: -9, landedAt: -9, aloft: false }));
  const t = g.time, dt = clamp(t - m.last, 0, 0.05), hunting = g.sphinxActive && Math.abs(x - g.sphinxX) < 1, ground = hunting ? trailAt(g.sphinxS) : undefined, side = ground?.dir ?? (g.x > x ? 1 : -1);
  const airborne = !!ground && (ground.falls || ground.leaps), step = Math.abs(x - m.x), { sleep, wake, idle, run, roar, stomp, leap } = reel.clips;
  m.x = x;
  m.last = t;
  if (step < 60) m.stride += step;
  if (airborne !== m.aloft) {
    if (airborne) m.upAt = t;
    else m.landedAt = t;
    m.aloft = airborne;
  }
  let cel: number, word = 0, call = 0, dust = 0, dozing = false, facing = side, shift = 0, hop = 0;
  if (hunting) {
    if (airborne || (dt > 0 && step / dt > 40)) m.heldAt = t;
    const wait = t - m.heldAt;
    if (wait > 0.12) {
      // Held at the edge of a safe ledge, it pounds the stone instead
      const u = ((wait - 0.12) / POUND) % 1;
      cel = u < 0.5 ? stepped(stomp!.wind!, u / 0.5) : u < 0.66 ? stepped(stomp!.live!, u < 0.55 ? 0 : 0.9) : stepped(stomp!.rest!, (u - 0.66) / 0.34);
      word = Math.floor(wait / POUND) + 2;
      call = (u - 0.3) / 0.6;
      dust = u > 0.55 ? (u - 0.55) / 0.24 : 0;
    } else {
      const up = t - m.upAt, down = t - m.landedAt;
      if (ground!.leaps) {
        // Up a tower it kicks from one wall to the other
        const n = Math.floor(up / KICK), u = up / KICK - n;
        cel = stepped(leap!.live!, u);
        if (n % 2) facing = -side;
        shift = (soft(u) - 0.5) * 96 * facing;
        hop = -Math.sin(u * Math.PI) * 20;
      } else if (ground!.falls) cel = up < 0.3 ? stepped(leap!.fall!, up / 0.3) : looped(leap!.fall!.slice(1), t * 7);
      else if (down < LAND) cel = stepped(leap!.rest!, down / LAND);
      else cel = looped(run!.f!, (m.stride / reel.far) * run!.f!.length);
      word = Math.floor(t / LOPE);
      call = (t % LOPE) / 1.15;
    }
  } else {
    const near = Math.abs(g.x - x) < 330 && Math.abs(g.y - y) < 260;
    if (near !== m.wasNear) {
      m.wasNear = near;
      m.seenAt = t;
    }
    const since = t - m.seenAt, up = since / RISE;
    if (!near) {
      dozing = up >= 1;
      cel = dozing ? looped(sleep!.f!, t * (reduce ? 1.5 : 3)) : stepped([...wake!.f!].reverse(), up);
    } else if (up < 1) cel = stepped(wake!.f!, up);
    else {
      const beat = (since - RISE) % WATCH;
      word = Math.floor((since - RISE) / WATCH);
      // The word comes out as the jaw flies open, not while it breathes in
      call = (beat - ROAR * 0.4) / 1.2;
      cel = beat < ROAR ? stepped(roar!.f!, beat / ROAR) : looped(idle!.f!, (beat - ROAR) * 9);
    }
  }

  c.save();
  // Its teeth, not its shoulders, are what catches him
  c.translate((hunting ? x - side * 40 : x) + shift, y + hop);
  if (!airborne) {
    const b = roomBiome(), t = b ? roomOf(b).ink : [0.04, 0.03, 0.07];
    c.save();
    c.fillStyle = `rgb(${Math.round(Math.min(18, t[0] * 140 + 4))},${Math.round(Math.min(14, t[1] * 120 + 2))},${Math.round(Math.min(26, t[2] * 165 + 8))})`;
    c.globalAlpha = 0.62;
    c.beginPath();
    c.ellipse(2, -1, 118, 5.5, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.save();
  c.scale(facing, 1);
  if (dust > 0 && dust < 1) {
    const sd = Math.floor(dust * 6) / 6, w = 1 - sd;
    cloud(c, [-2, -1, 1, 2].map((k) => [104 + k * (16 + 30 * sd), -4 - (2 - Math.abs(k)) * 6 * sd, (13 - Math.abs(k) * 3) * w] as const), 2);
    live(c, (p) => { for (let k = 0; k < 6; k++) lick(p, 104 + (k - 2.5) * 20 * (0.5 + sd), -6, -Math.PI / 2 + (k - 2.5) * 0.3, 44 * w, 4 * w, 0, 0.3); }, "#f3e5d0", 1.2, roomInk());
  }
  stamp(c, "sphinx", cel, 1);
  c.restore();
  if (dozing) snore(c, side, t, reduce);
  shout(c, MENU[((word % MENU.length) + MENU.length) % MENU.length], facing * 84, CROWN - 22, facing, call, reduce);
  c.restore();
}
function snore(c: Pen, side: number, t: number, still: boolean) {
  const st = still ? 0 : Math.floor(t * 12) / 12;
  for (let k = 0; k < 3; k++) {
    const u = still ? 0.3 + k * 0.25 : (st * 0.32 + k / 3) % 1, s = 6 + u * 10;
    c.save();
    c.globalAlpha *= Math.sin(u * Math.PI);
    c.translate(side * (152 + u * 30 + Math.sin(u * 7) * 6), -96 - u * 70);
    live(c, (p) => poly(p, [[-s, -s], [s * 1.04, -s * 0.94], [s * 0.96, -s * 0.52], [-s * 0.28, s * 0.54], [s * 1.02, s * 0.52], [s * 0.95, s], [-s, s * 0.96], [-s * 0.96, s * 0.54], [s * 0.28, -s * 0.54], [-s * 0.96, -s * 0.55]]), "#d9eef8", 1.8);
    c.restore();
  }
}
