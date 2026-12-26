import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import type { CelName } from "../core/cast";
import { props } from "../core/cels";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, lettering, mix, paper, poly, sat, shape } from "../core/stage";
import { Boat, Race, RaceMind, race } from "./race";
import { kit } from "./roster";

const horizon = -96,
  laneY = [34, 148, 270],
  depth = [0.88, 1, 1.13],
  hull = 246,
  tall = 172;
const foam = "#e6f8ff", light = "#7fd0f5", mid = "#5bb4ea", deep = "#2f86cf", danger = "#ff5a2b";
const at = (list: readonly number[], y: number) => {
  const i = Math.min(1, Math.max(0, Math.floor(y)));
  return mix(list[i], list[i + 1], y - i);
};
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };

type Hull = { back: HTMLCanvasElement; front: HTMLCanvasElement };

export class RaceScene extends Scene<Race> {
  private hulls: Hull[] = [];
  private tip = [0, 0];
  private camera = 0;
  private glow = 0;
  private good = 0;

  /** The painted dinghy comes with its oar shipped. Paint that out and split the hull, so a pirate can sit in it and row. */
  private build() {
    for (const s of [0, 1] as const) {
      const [sheet, sx, sy, w, h] = props[s ? "dinghyBlue" : "dinghyRed"]!, art = this.cast.art(sheet);
      const make = (paint: (c: Pen) => void) => {
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const c = canvas.getContext("2d")!;
        if (art) c.drawImage(art, sx, sy, w, h, 0, 0, w, h);
        paint(c);
        return canvas;
      };
      const dark = s ? "#26467f" : "#7c2028", main = s ? "#2f62b3" : "#a5262e", wood = "#eeb062";
      const rim = (c: Pen) => { c.moveTo(6, 60); c.quadraticCurveTo(26, 74, 62, 78); c.quadraticCurveTo(112, 84, 160, 80); c.quadraticCurveTo(222, 68, 268, 26); };
      this.hulls.push({
        back: make((c) => {
          c.globalCompositeOperation = "destination-out";
          c.fillRect(178, 0, 40, 18);
          c.fillRect(0, 146, 304, 60);
          c.globalCompositeOperation = "source-over";
          shape(c, dark, 0, () => poly(c, [[140, 38], [182, 37], [214, 36], [214, 62], [150, 78], [120, 76]]));
          shape(c, null, 13, () => { c.moveTo(172, 25); c.lineTo(220, 22.5); });
          shape(c, null, 6, () => { c.moveTo(172, 25.5); c.lineTo(220, 23); }, wood);
        }),
        front: make((c) => {
          shape(c, main, 0, () => poly(c, [[108, 90], [172, 90], [170, 152], [114, 151], [48, 143], [30, 116], [60, 108]]));
          c.lineWidth = 3;
          c.strokeStyle = dark;
          c.beginPath();
          c.moveTo(24, 110); c.quadraticCurveTo(90, 126, 172, 120);
          c.moveTo(40, 134); c.quadraticCurveTo(100, 144, 172, 142);
          c.stroke();
          shape(c, null, 16, () => { c.moveTo(108, 87); c.quadraticCurveTo(140, 90, 172, 84); });
          shape(c, null, 8.5, () => { c.moveTo(104, 87); c.quadraticCurveTo(140, 90, 176, 83); }, wood);
          c.globalCompositeOperation = "destination-in";
          c.beginPath();
          rim(c);
          c.lineTo(304, 0); c.lineTo(304, 148); c.lineTo(0, 148); c.closePath();
          c.fill();
        }),
      });
    }
  }

  private get wide() { return this.stage.h > this.stage.w ? 700 : 1010; }
  focus() {
    const w = this.wide, short = this.stage.h < 460;
    // Leave clean open water below lane 2 for the beat ring so it never covers obstacles or clips the bottom.
    return { x: this.camera, y: horizon - (short ? 84 : 54), w, h: short ? 642 : 562 };
  }
  spot(s: Side) {
    const b = this.bout.boats[s];
    return { x: b.x, y: at(laneY, b.y) - 70 };
  }
  private aim() {
    const [me, foe] = this.bout.boats, w = this.wide, portrait = this.stage.h > this.stage.w;
    // Look ahead first; on narrow portrait screens keep generous bow margin even if rival is close behind.
    return Math.min(me.x - w * (portrait ? 0.2 : 0.24), Math.max(foe.x - 150, me.x - w * (portrait ? 0.27 : 0.4)));
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this, s = c.side ?? 0, b = bout.boats[s], mine = s === 0,
      x = c.x ?? b.x, y = at(laneY, c.y ?? b.y), power = c.power ?? 0.5;
    switch (c.kind) {
      case "beat": if (mine) sound.play("thud", 0.55 + 0.4 * power, 1 + 0.25 * power); break;
      case "stroke":
        if (mine) {
          this.good = power;
          this.glow = 0.16;
          sound.play("row", 0.8);
          if (power === 1) sound.play("wood", 0.7, 0.9 + b.flow * 0.09);
        }
        fx.drops(b.x + 10, y + 16, power === 1 ? 6 : 3, 200 + 80 * power);
        fx.puff(b.x - 90, y + 6, 2, 9, 60, foam, light);
        break;
      case "crab":
        if (!mine) break;
        sound.play("bad", 0.4, 1.2);
        fx.word(power ? "LATE" : "EARLY", b.x, y - 178, 30, "#a9d8ff", 0.5);
        break;
      case "turn": if (mine) sound.play("swing", 0.25, 0.8); fx.puff(b.x - 60, y + 6, 3, 10, 90, foam, light); break;
      case "wake": if (mine) sound.play("gulp", 0.4); break;
      case "full": if (mine) { sound.play("ready"); fx.word("SURGE READY", b.x, y - 180, 28, gold); } break;
      case "current": if (mine) sound.play("dash", 0.4, 0.8); break;
      case "surge":
        sound.play("heave", 1);
        fx.puff(b.x - 100, y, 12, 26, 260, foam, light);
        fx.drops(b.x - 110, y, 14, 420);
        fx.streaks(b.x - 60, y - 50, 8, Math.PI, 150);
        if (mine) stage.kick(0.03);
        break;
      case "crash":
        sound.play("crack", 1);
        sound.play("slam", mine ? 0.8 : 0.4);
        if (mine) this.impact("heavy", x, y - 30);
        else fx.star(x, y - 30, 56);
        fx.shards(x, y - 20, 10, 380, "#c98a4b");
        fx.drops(x, y, 12, 380);
        this.tip[s] = 0.32;
        break;
      case "smash":
        sound.play("wood", 0.9, 0.8);
        sound.play("crack", 0.5);
        fx.star(x, y - 24, 36);
        fx.shards(x, y - 24, 12, 420, "#b8743c");
        fx.drops(x, y, 8, 300);
        if (mine) stage.shake(0.2);
        this.tip[s] = 0.14;
        break;
      case "knock":
      case "blocked":
        sound.play("thud", 0.8);
        fx.star(x, y - 26, 30);
        this.tip[s] = -0.1;
        break;
      case "bump":
      case "ram": {
        const hit: Side = c.kind === "ram" ? s : other(s);
        sound.play("slam", 0.7);
        fx.star(x, y - 30, 62);
        fx.drops(x, y, 14, 420);
        fx.word(c.kind === "ram" ? "RAMMED!" : "SHOVED!", x, y - 176, 34, hit ? gold : danger);
        stage.shake(0.35);
        this.tip[hit] = 0.26;
        break;
      }
      case "finish": sound.play("cheer", 1); sound.play("whistle"); fx.confetti(x + 40, laneY[0] - 60, 70); break;
    }
  }
  step(dt: number) {
    super.step(dt);
    this.glow = Math.max(0, this.glow - dt);
    for (const s of [0, 1] as const) this.tip[s] = ease(this.tip[s], 0, 5, dt);
    const want = this.aim();
    this.camera = Math.abs(want - this.camera) > 900 ? want : ease(this.camera, want, 9, dt);
  }

  private sea(c: Pen) {
    const { stage, now } = this;
    c.lineCap = "round";
    // Flat dashes, denser and longer toward the camera, each row sliding at its own depth.
    for (let row = 0; row < 11; row++) {
      const k = row / 10, y = mix(horizon + 16, laneY[2] + 120, k * k * 0.6 + k * 0.4), slide = mix(0.35, 1.12, k), gap = mix(150, 330, k);
      const shift = stage.x * (1 - slide), first = Math.floor((stage.left - shift) / gap) - 1, last = Math.ceil((stage.right - shift) / gap);
      c.strokeStyle = row % 3 ? mid : light;
      c.lineWidth = mix(2, 5.5, k);
      c.beginPath();
      for (let i = first; i <= last; i++) {
        const r = hash(i * 13 + row * 57), x = i * gap + shift + r * gap * 0.7, long = mix(16, 74, k) * (0.5 + r) * (0.8 + 0.2 * Math.sin(now * 1.6 + i));
        c.moveTo(x, y + r * 9);
        c.quadraticCurveTo(x + long / 2, y + r * 9 - 5 * k, x + long, y + r * 9);
      }
      c.stroke();
    }
  }
  private stream(c: Pen, from: number, lane: number) {
    const y = laneY[lane], half = 34 * depth[lane], to = from + race.current.long;
    if (to < this.stage.left || from > this.stage.right) return;
    const nose = (d: number) => poly(c, [[from - 30, y - half + d], [to - 40, y - half + d], [to + 30, y + d], [to - 40, y + half + d], [from - 30, y + half + d], [from + 30, y + d]]);
    shape(c, "#35b9d6", 0, () => nose(0));
    c.save();
    c.beginPath();
    nose(0);
    c.clip();
    c.strokeStyle = "#c4fbff";
    c.lineWidth = 9;
    c.beginPath();
    for (let x = from - 90 + ((this.now * 260) % 82); x < to + 30; x += 82) { c.moveTo(x, y - half * 0.62); c.lineTo(x + 26, y); c.lineTo(x, y + half * 0.62); }
    c.stroke();
    c.restore();
    shape(c, null, 3, () => nose(0), "#1d6f96");
  }
  private gate(c: Pen) {
    const x = race.length + 70;
    if (x < this.stage.left - 200 || x > this.stage.right + 200) return;
    const top = laneY[0] - 34, rows = 11, tallRow = (laneY[2] + 62 - top) / rows;
    for (let r = 0; r < rows; r++) for (let q = 0; q < 2; q++) {
      const y = top + r * tallRow, lean = -(y - top) * 0.12;
      shape(c, (r + q) % 2 ? ink : paper, 0, () => poly(c, [[x + q * 24 + lean, y], [x + q * 24 + 24 + lean, y], [x + q * 24 + 24 + lean - tallRow * 0.12, y + tallRow], [x + q * 24 + lean - tallRow * 0.12, y + tallRow]]));
    }
    this.cast.prop(c, "buoy", x + 26, top - 44, 128);
    lettering(c, "FINISH", x + 26, top - 126, 34, gold);
  }
  private front(c: Pen) {
    this.cast.prop(c, "buoy", race.length + 26, laneY[2] + 38, 168);
  }
  /** The slick a hull leaves behind: sit in it to fill your surge. */
  private wake(c: Pen, b: Boat, s: Side) {
    const y = at(laneY, b.y) + 6, k = at(depth, b.y), fast = sat((b.v + b.extra) / 500), long = race.wake.far * (0.35 + 0.65 * fast);
    // The slick you could ride is the bright one, edged in gold while you are on it.
    const riding = this.bout.boats[other(s)].drafting;
    shape(c, s ? (riding ? "#a5e3ff" : "#6cc0f0") : "#4aa6e2", s && riding ? 5 : 0, () => poly(c, [[b.x - 70, y - 15 * k], [b.x - long, y - 30 * k], [b.x - long + 60, y], [b.x - long, y + 30 * k], [b.x - 70, y + 15 * k]]), gold);
    c.strokeStyle = riding ? paper : light;
    c.lineWidth = 5;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const d = 100 + ((i * 96 + this.now * 330) % (long - 110)), w = mix(12, 26, d / long) * k;
      c.moveTo(b.x - d - 16, y - w); c.lineTo(b.x - d + 12, y); c.lineTo(b.x - d - 16, y + w);
    }
    c.stroke();
  }
  private oar(c: Pen, b: Boat) {
    const f = b.phase - Math.floor(b.phase), left = b.stroke / b.period;
    // Pull for the first third of a beat, then reach forward again so the blade is furthest ahead exactly on the next one.
    const pull = sat(b.stroke / 0.17), rowed = left < 0.75;
    const swing = rowed && b.stroke < 0.17 ? mix(-0.95, 0.95, pull) : mix(0.95, -0.95, sat((f - 0.3) / 0.62));
    const lift = rowed && b.stroke < 0.17 ? 0 : Math.sin(sat((f - 0.2) / 0.75) * Math.PI) * 0.3;
    c.save();
    c.translate(143, 88);
    c.rotate(swing * 0.62);
    c.scale(1, 1 - lift * 0.6);
    shape(c, "#cd7a3c", 6, () => c.roundRect(-6, -76, 12, 150, 5));
    shape(c, "#f5b04c", 6, () => { c.moveTo(-7, 52); c.quadraticCurveTo(-22, 74, -15, 108); c.lineTo(15, 108); c.quadraticCurveTo(22, 74, 7, 52); c.closePath(); });
    c.restore();
    shape(c, gold, 5, () => c.arc(143, 88, 13, 0, 7));
    shape(c, "#cd7a3c", 0, () => c.arc(143, 88, 5, 0, 7));
  }
  private pose(b: Boat, s: Side): CelName {
    const v = this.bout.verdict;
    if (v) return v.winner === s ? "win" : "hurt";
    if (b.hurt < 0.55) return "hurt";
    if (b.surging) return b.stroke < 0.18 ? "ram" : "reach";
    if (b.stroke < 0.2) return "crouch";
    return b.phase - Math.floor(b.phase) > 0.42 ? "reach" : "crouch";
  }
  private dinghy(c: Pen, s: Side) {
    const b = this.bout.boats[s], y = at(laneY, b.y), k = (at(depth, b.y) * hull) / 304, { back, front } = this.hulls[s];
    const f = b.phase - Math.floor(b.phase), slide = b.lane - b.y;
    const bob = Math.sin(this.now * 2.6 + s * 2) * 3 + (b.stroke < 0.2 ? -Math.sin((b.stroke / 0.2) * Math.PI) * 7 : 0);
    const roll = this.tip[s] * Math.sin(this.now * 24) + slide * 0.1 - (b.surging ? 0.09 : 0) - (b.stroke < 0.2 ? 0.035 : 0) + Math.sin(this.now * 2.1 + s) * 0.012;
    shape(c, "#0c10244d", 0, () => c.ellipse(b.x + 4, y + 10, 124 * k, 17 * k, 0, 0, 7));
    c.save();
    c.translate(b.x, y + bob);
    c.rotate(roll);
    c.scale(k, k);
    c.translate(-150, -142);
    c.drawImage(back, 0, 0);
    // Blinking tells the eye the rock already had its bite.
    const lean = b.stroke < 0.2 ? -0.17 * Math.sin((b.stroke / 0.2) * Math.PI) : b.hurt < 0.55 ? -0.25 : mix(-0.03, 0.12, sat((f - 0.4) * 2));
    const won = this.bout.verdict?.winner === s;
    this.cast.draw(c, this.players[s], this.pose(b, s), 134, 122 - (won ? Math.abs(Math.sin(this.now * 8)) * 16 : 0), tall / 0.81, { turn: lean, sy: b.stroke < 0.1 ? 0.95 : 1 });
    c.drawImage(front, 0, 0);
    this.oar(c, b);
    c.restore();
    if (!s && !this.bout.verdict && !b.surging && b.surge >= race.surge.least) {
      // Enough for a burst: the button floats at the stern, and bounces once the burst is a full one.
      const full = b.surge >= 0.98, bx = b.x - 128 * k * 1.15, by = y - 34 - (full ? Math.abs(Math.sin(this.now * 7)) * 12 : 0);
      shape(c, full ? gold : "#64d3f0", 4, () => c.arc(bx, by, full ? 21 : 16, 0, 7));
      if (this.stage.names.b === "Blue") shape(c, "#2a86e8", 3, () => c.arc(bx, by, 8, 0, 7));
      else lettering(c, this.stage.names.b, bx, by + 1, full ? 22 : 17, ink, { rim: 0 });
    }
    // Bow wave: covers the cut waterline and grows with speed.
    const fast = sat((b.v + b.extra) / 560), w = 118 * k;
    shape(c, light, 3, () => {
      c.moveTo(b.x - w - 8, y + 6);
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        c.quadraticCurveTo(b.x - w + (t - 0.06) * w * 2, y - 9 - 11 * fast * t - (i % 2) * 3 - Math.sin(this.now * 9 + i) * 2, b.x - w + t * w * 2.04, y + 2 - 7 * fast * t);
      }
      c.quadraticCurveTo(b.x + w + 26 + 20 * fast, y + 8, b.x + w * 0.9, y + 15);
      c.quadraticCurveTo(b.x, y + 23, b.x - w - 8, y + 6);
      c.closePath();
    }, "#1d6fb0");
    shape(c, foam, 0, () => { c.ellipse(b.x + 6, y + 10, w * 0.95, 5, 0, 0, 7); });
  }
  /** The beat gauge rides in open water below the near lane so it never covers barrels or rocks. */
  private ring(c: Pen, b: Boat) {
    const [left, right] = this.edges,
      x = Math.max(left + 90, Math.min(right - 90, b.x)),
      cy = laneY[2] + 70,
      r = 22,
      f = b.phase - Math.floor(b.phase),
      leftS = (1 - f) * b.period;
    const now = Math.min(leftS, f * b.period) < race.good,
      taken = b.used >= Math.round(b.phase);
    c.save();
    c.translate(x, cy);
    const hit = this.glow > 0,
      tone = b.crab ? "#8a93b8" : hit ? (this.good === 1 ? gold : paper) : now && !taken ? gold : "#1c4f86";
    const pop = hit ? 1 + this.glow * 2.2 : 1;
    // Subtle connector tick upward toward the player's boat column.
    shape(c, paper, 3, () => poly(c, [[0, -r - 14], [7, -r - 4], [-7, -r - 4]]));
    shape(c, "#10284a", 5, () => c.arc(0, 0, r + 6, 0, 7));
    shape(c, tone, 4, () => c.arc(0, 0, r * pop, 0, 7));
    if (b.flow >= race.flow) shape(c, null, 4, () => c.arc(0, 0, r * pop - 7, 0, 7), danger);
    const out = r + Math.max(0, leftS / b.period) * 38;
    if (!b.crab) {
      shape(c, null, 10, () => c.arc(0, 0, out, 0, 7));
      shape(c, null, 5, () => c.arc(0, 0, out, 0, 7), now && !taken ? gold : paper);
    }
    if (this.stage.names.a === "Red") {
      shape(c, "#fa4035", 3, () => c.arc(0, 0, 9, 0, 7));
    } else {
      lettering(c, this.stage.names.a, 0, 1, 22, now && !taken ? ink : paper, { rim: now && !taken ? 0 : 0.22 });
    }
    c.restore();
  }
  /** Edges of what is really on screen, without the bleed kept for camera shake. */
  private get edges() {
    const bleed = 30 / this.stage.scale;
    return [this.stage.left + bleed, this.stage.right - bleed];
  }
  private things(c: Pen, lane: number) {
    const { stage, bout } = this, [, right] = this.edges, y = laneY[lane], k = depth[lane];
    for (const h of bout.hazards) {
      if (h.gone || h.lane !== lane || h.kind === "current") continue;
      if (h.x > right + 70) {
        // Coming up fast and still off screen: say so at the edge.
        if (h.kind === "rock" && h.x < right + 420 && !bout.verdict) {
          const x = right - 40 - stage.inset.right / stage.scale, big = 1 + 0.12 * Math.sin(this.now * 16);
          shape(c, danger, 5, () => poly(c, [[x, y - 44 * big], [x + 25 * big, y], [x - 25 * big, y]]));
          lettering(c, "!", x, y - 14, 24, paper, { rim: 0 });
        }
        continue;
      }
      if (h.x < stage.left - 100) continue;
      const bob = Math.sin(this.now * 2 + h.id) * (h.kind === "rock" ? 0 : 5);
      shape(c, light, 3, () => c.ellipse(h.x, y + 8, (h.kind === "rock" ? 86 : 50) * k + Math.sin(this.now * 3 + h.id) * 3, 17 * k, 0, 0, 7), "#1d6fb0");
      if (h.kind === "rock") this.cast.prop(c, "rock", h.x, y - 38 * k, 150 * k);
      else this.cast.prop(c, "barrel", h.x, y - 22 * k + bob, 84 * k, { turn: Math.sin(this.now * 1.7 + h.id) * 0.14 });
      shape(c, foam, 0, () => c.ellipse(h.x, y + 13, (h.kind === "rock" ? 74 : 38) * k, 6 * k, 0, 0, 7));
    }
  }
  /** A rival out of frame still has a place in the race. */
  private flag(c: Pen) {
    const { bout } = this, [left, right] = this.edges, foe = bout.boats[1], out = foe.x < left - 60 ? -1 : foe.x > right + 60 ? 1 : 0;
    if (!out || bout.verdict) return;
    const x = out < 0 ? left + 70 : right - 70, y = at(laneY, foe.y) - 66;
    shape(c, "#1f8ef1", 5, () => { c.arc(x, y, 30, 0, 7); });
    shape(c, "#1f8ef1", 5, () => poly(c, [[x + out * 34, y - 14], [x + out * 54, y], [x + out * 34, y + 14]]));
    lettering(c, String(Math.max(1, Math.round(Math.abs(foe.x - bout.boats[0].x) / 40))), x, y + 1, 25, paper, { rim: 0 });
  }

  draw() {
    const { stage, bout } = this, c = stage.pen;
    backdrop(c, stage, this.cast, "sea", horizon, 1500, 600, 0.05);
    shape(c, deep, 0, () => c.rect(stage.left, laneY[2] + 150, stage.right - stage.left, 2000));
    if (!this.hulls.length) this.build();
    this.sea(c);
    for (const h of bout.hazards) if (h.kind === "current") this.stream(c, h.x, h.lane);
    this.gate(c);
    for (const s of [0, 1] as const) this.wake(c, bout.boats[s], s);
    for (let lane = 0; lane < 3; lane++) {
      this.things(c, lane);
      for (const s of [0, 1] as const) if (Math.round(bout.boats[s].y) === lane) this.dinghy(c, s);
    }
    this.front(c);
    if (!bout.verdict) this.ring(c, bout.boats[0]);
    this.flag(c);
    this.fx.draw(c);
  }
  hud(): Hud {
    const { boats, time } = this.bout, me = boats[0];
    const meter = (b: Boat) => [
      { label: "Finish", value: b.x / race.length, tone: gold },
      { label: "Surge", value: b.surge, tone: b.surging ? "#ff9b3d" : "#4bb8ff", hot: b.surge >= 0.98 },
    ];
    return {
      goal: 0,
      meters: [meter(me), meter(boats[1])],
      middle: me.x >= boats[1].x ? "1st" : "2nd",
      hint: time < 5 ? "Press {A} when the hoop meets the ring." : me.surge > 0.96 && !me.surging ? "Surge is full. Press {B}!" : me.drafting && time < 25 ? "In their wake. Surge is filling."
        : me.x < boats[1].x - 160 && time < 30 ? "Get behind them. Their wake fills your surge." : undefined,
    };
  }
}

export default kit<Race>({
  make: (o) => new Race(o),
  mind: (b, s, skill, temper, seed) => new RaceMind(b, s, skill, temper, seed),
  Scene: RaceScene,
});
