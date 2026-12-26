import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import type { CelName } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, lettering, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Grip, GripMind, Wrestler, arm } from "./grip";
import { celFor, look } from "./limbs";
import { kit } from "./roster";

const cx = 480,
  top = 462,
  floor = 566,
  tall = 366,
  reach = 196,
  /** The one colour that means act now. */
  tell = "#ff6a2b";
type P = [number, number];

/** A limb whose thickness changes along its length, in two flat tones and one line. */
function beef(c: Pen, a: P, m: P, b: P, widths: number[], light: string, dark: string, flash: boolean) {
  const n = 14,
    left: P[] = [],
    right: P[] = [],
    core: P[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      x = (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * m[0] + t * t * b[0],
      y = (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * m[1] + t * t * b[1],
      dx = 2 * (1 - t) * (m[0] - a[0]) + 2 * t * (b[0] - m[0]),
      dy = 2 * (1 - t) * (m[1] - a[1]) + 2 * t * (b[1] - m[1]),
      d = Math.hypot(dx, dy) || 1,
      at = t * (widths.length - 1),
      k = Math.min(widths.length - 2, Math.floor(at)),
      f = at - k,
      w = mix(widths[k], widths[k + 1], f * f * (3 - 2 * f)) / 2;
    left.push([x - (dy / d) * w, y + (dx / d) * w]);
    right.unshift([x + (dy / d) * w, y - (dx / d) * w]);
    core.push([x, y]);
  }
  shape(c, flash ? paper : light, 6, () => poly(c, [...left, ...right]));
  if (flash) return;
  // Shade the lower edge only: whichever side sits further down the page.
  const under = left[7][1] > right[7][1] ? left : [...right].reverse();
  c.fillStyle = dark;
  c.beginPath();
  poly(c, [...under.slice(1, -1).map(([x, y], i) => [mix(x, core[i + 1][0], 0.1), mix(y, core[i + 1][1], 0.1)] as P), ...core.slice(1, -1).reverse().map(([x, y], i) => {
    const u = under[n - 1 - i];
    return [mix(x, u[0], 0.35), mix(y, u[1], 0.35)] as P;
  })]);
  c.fill();
}

export class GripScene extends Scene<Grip> {
  private at = 0;
  private wrist = 0;
  private drop = [0, 0];
  private bulge = [0, 0];
  private flash = [0, 0];
  private squash = [1, 1];
  private ring = 0;
  private strain = 0;

  focus() {
    const portrait = this.stage.h > this.stage.w,
      w = portrait ? 600 : 690;
    const push = 26 * Math.sign(this.at) * sat((Math.abs(this.at) - 0.6) / 0.4);
    return { x: cx + push - w / 2, y: 176, w, h: 392 };
  }
  spot(side: Side) {
    return { x: this.seat(side), y: 380 };
  }
  private get far() {
    return this.stage.h > this.stage.w ? 226 : 248;
  }
  private face(s: Side) {
    return s ? -1 : 1;
  }
  private seat(s: Side) {
    return cx - this.face(s) * this.far + this.at * 16;
  }
  private hands() {
    const a = this.at * 1.18,
      shake = this.strain * 2.6 * Math.sin(this.now * 71);
    return { x: cx + Math.sin(a) * reach + shake, y: top - 12 - Math.cos(a) * reach * 0.94, turn: a };
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this,
      s = c.side ?? 0,
      h = this.hands(),
      x = this.seat(s),
      y = floor - tall * 0.86;
    switch (c.kind) {
      case "go": sound.play("whistle"); fx.word("GRIP!", cx, 216, 58, gold); break;
      case "round": sound.play("count"); this.at = 0; break;
      case "wind": sound.play("charge", 0.6); break;
      case "swap": sound.play("tick", 0.6, 1.5); break;
      case "surge": sound.play("heave", 0.9); this.squash[s] = 0.9; break;
      case "curl": sound.play("row", 0.6, 1.4); break;
      case "twist": sound.play("swing", 0.5, 1.3); fx.slash(h.x, h.y, 70, this.face(s) * -0.9); break;
      case "lock": sound.play("clash", 0.15, 0.6); this.ring = 1; break;
      case "winded": sound.play("gasp"); fx.word("out of breath", x, y - 6, 26, "#a9d8ff"); break;
      case "clash":
        sound.play("slam", 0.5);
        this.impact("heavy", h.x, h.y);
        fx.word("DEADLOCK", cx, 216, 40, paper);
        break;
      case "held": {
        const v = other(s);
        sound.play("parry");
        fx.star(h.x, h.y, 72, paper, "#58d7ff");
        fx.ring(h.x, h.y, 94, "#c9f4ff");
        fx.word("LOCKED!", mix(x, h.x, 0.55), y - 4, 42, "#9beaff");
        stage.shake(0.35);
        this.flash[v] = 0.07;
        this.squash[v] = 1.12;
        break;
      }
      case "unlock":
        sound.play("crack", 0.9);
        fx.star(h.x, h.y, 60);
        fx.shards(h.x, h.y, 10, 380, "#c9f4ff");
        fx.word("ROLLED!", mix(x, h.x, 0.55), y - 4, 42, "#d7b3ff");
        stage.shake(0.35);
        this.flash[other(s)] = 0.07;
        this.squash[other(s)] = 1.12;
        break;
      case "push": {
        const big = (c.power ?? 0) > 0.7;
        sound.play(big ? "slam" : "hit", c.power);
        this.impact(big ? "heavy" : "light", h.x, h.y);
        fx.streaks(h.x, h.y, 5, s ? Math.PI : 0, 60);
        if (big) fx.word(c.text === "caught" ? "CAUGHT!" : "SURGE!", mix(x, h.x, 0.6), y - 8, 42, gold);
        this.flash[other(s)] = big ? 0.07 : 0;
        break;
      }
      case "tiring": sound.play("warn"); fx.word("ARMS ARE BURNING", cx, 216, 38, gold, 1.2); break;
      case "brink":
        sound.play("gasp");
        sound.play("warn");
        stage.kick(0.05);
        fx.word("HOLD ON!", this.seat(s), y - 6, 38, red, 1);
        break;
      case "count": sound.play("count", 0.8, 1 + (3 - (c.power ?? 0)) * 0.12); this.squash[0] = this.squash[1] = 0.97; break;
      case "escape": if (this.bout.phase === "grip") { sound.play("cheer", 0.3); fx.word("ESCAPED!", cx, 216, 38, gold); } break;
      case "pin":
        sound.play("slam", 1);
        sound.play("cheer", c.power);
        this.at = s ? -1 : 1;
        this.impact((c.power ?? 0) > 0.9 ? "final" : "heavy", this.hands().x, top - 10);
        fx.shards(this.hands().x, top - 10, 14, 460, "#c98a4e");
        fx.word(c.text || "PINNED!", cx, 216, 62, gold, 1.1);
        this.flash[other(s)] = 0.08;
        if ((c.power ?? 0) > 0.9) fx.confetti(cx, 230, 44);
        break;
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout } = this;
    this.sound.heat = bout.brink !== null ? 1 : 0.2 + 0.5 * sat(bout.t / arm.bell);
    this.at = ease(this.at, bout.x, 22, dt);
    this.ring = ease(this.ring, bout.men.some((m) => m.act === "lock") ? 1 : 0, 18, dt);
    this.strain = ease(this.strain, bout.phase === "grip" ? (bout.brink !== null ? 1 : bout.men.some((m) => m.act === "drive" || m.act === "surge") ? 0.8 : 0.3) : 0, 9, dt);
    let twist = 0;
    for (const s of [0, 1] as const) {
      const m = bout.men[s];
      if (m.act === "roll") twist += this.face(s) * -0.5 * sat(m.t / arm.roll.wind);
      if (m.act === "twist") twist += this.face(s) * 0.7;
      this.drop[s] = ease(this.drop[s], m.act === "surge" ? 1 : m.act === "drive" ? -0.8 : 0, m.act === "drive" ? 30 : 13, dt);
      this.bulge[s] = ease(this.bulge[s], m.act === "surge" || m.act === "drive" ? 1 : m.act === "lock" ? 0.6 : 0, 14, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      this.squash[s] = ease(this.squash[s], 1, 11, dt);
    }
    this.wrist = ease(this.wrist, twist, 24, dt);
  }

  /** Always stay in forward-leaning wrestling cels so a crossed arm or sword hand never sprouts beside the wrestling arm. */
  private cel(m: Wrestler, s: Side): CelName {
    const id = this.players[s];
    switch (m.act) {
      case "won":
      case "drive": return celFor(id, "ram");
      default: return celFor(id, "crouch");
    }
  }
  private wrestler(s: Side) {
    const { pen: c } = this.stage,
      m = this.bout.men[s],
      face = this.face(s);
    const recoiling = m.act === "open" || m.act === "lost" || this.bout.brink === s,
      locked = m.act === "lock";
    let x = this.seat(s) - face * (this.drop[s] * 20 + (recoiling ? 14 : 0));
    const winning = this.at * face,
      y = floor + this.drop[s] * 12 + (locked ? 8 : 0);
    if (this.bout.freeze > 0 && (m.act === "open" || m.act === "lost")) x += Math.sin(this.now * 130) * 7;
    if (m.act === "surge") x += Math.sin(this.now * 66) * 2.2 * sat(m.t / arm.surge.wind);
    if (recoiling) x += Math.sin(this.now * 38 + s) * 3;
    const pant = m.breath < 25 ? Math.sin(this.now * 14) * 0.028 : Math.sin(this.now * 3.1 + s * 2) * 0.01,
      h = this.squash[s] * (1 + pant) * (locked ? 0.94 : 1);
    const lean = winning * 0.09 - this.drop[s] * 0.07 - (recoiling ? 0.16 : 0) - (locked ? 0.07 : 0);
    this.cast.draw(c, this.players[s], this.cel(m, s), x, y, tall, {
      face, sx: 1 / h, sy: h, turn: face * lean, tone: this.flash[s] > 0 ? paper : undefined,
    });
    if (m.act === "open") {
      // Orbiting stun stars read "wide open!" without switching to a two-armed hurt pose.
      for (let i = 0; i < 3; i++) {
        const a = this.now * 7 + (i * Math.PI * 2) / 3;
        shape(c, gold, 3, () => c.ellipse(x + face * 10 + Math.cos(a) * 44, y - tall * 0.84 + Math.sin(a) * 11, 7, 7, 0, 0, 7));
      }
    }
  }
  private barrel() {
    const { pen: c } = this.stage,
      rx = 262,
      bottom = Math.max(this.stage.bottom, floor + 40);
    shape(c, "#9a5a31", 6, () => {
      c.moveTo(cx - rx, top + 6);
      c.quadraticCurveTo(cx - rx - 34, top + 120, cx - rx - 20, bottom + 20);
      c.lineTo(cx + rx + 20, bottom + 20);
      c.quadraticCurveTo(cx + rx + 34, top + 120, cx + rx, top + 6);
    });
    c.fillStyle = "#7c4426";
    c.beginPath();
    c.moveTo(cx + 110, top + 30);
    c.lineTo(cx + 136, bottom + 20);
    c.lineTo(cx + rx + 17, bottom + 20);
    c.quadraticCurveTo(cx + rx + 31, top + 120, cx + rx - 3, top + 8);
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 3.5;
    for (const k of [-0.62, -0.25, 0.14, 0.52]) {
      c.beginPath();
      c.moveTo(cx + rx * k, top + 34);
      c.lineTo(cx + rx * k * 1.1, bottom + 20);
      c.stroke();
    }
    shape(c, "#7d8597", 5, () => {
      c.moveTo(cx - rx - 13, top + 62);
      c.quadraticCurveTo(cx, top + 128, cx + rx + 13, top + 62);
      c.lineTo(cx + rx + 20, top + 92);
      c.quadraticCurveTo(cx, top + 160, cx - rx - 20, top + 92);
      c.closePath();
    });
    shape(c, "#c98549", 6, () => c.ellipse(cx, top + 6, rx, 42, 0, 0, 7));
    shape(c, "#e0a263", 0, () => c.ellipse(cx, top + 2, rx - 16, 32, 0, 0, 7));
    c.strokeStyle = "#b06f3a";
    c.lineWidth = 3;
    for (const k of [-0.55, -0.18, 0.2, 0.58]) {
      const half = Math.sqrt(1 - k * k) * 31;
      c.beginPath();
      c.moveTo(cx + k * (rx - 16), top + 2 - half);
      c.lineTo(cx + k * (rx - 10), top + 2 + half);
      c.stroke();
    }
    // The pads each hand has to be driven down on to.
    for (const s of [0, 1] as const) {
      const x = cx - this.face(s) * 190,
        hot = this.bout.brink === s;
      shape(c, s ? "#1766b3" : "#b92a26", 5, () => c.ellipse(x, top + 8, 54, 17, 0, 0, 7));
      shape(c, hot && Math.sin(this.now * 16) > 0 ? paper : s ? "#46a7f5" : "#ff6257", 0, () => c.ellipse(x, top + 4, 46, 12, 0, 0, 7));
    }
  }

  private arm(s: Side) {
    const { pen: c } = this.stage,
      m = this.bout.men[s],
      l = look(this.players[s]),
      face = this.face(s),
      h = this.hands(),
      hot = this.bulge[s],
      flash = this.flash[s] > 0,
      shoulder: P = [this.seat(s) + face * (18 - this.drop[s] * 30), floor - tall * 0.4 + this.drop[s] * 26],
      elbow: P = [cx - face * 92 + this.at * 20, top - 2],
      wrist: P = [h.x - face * 20 * Math.cos(h.turn), h.y + 26 + face * 12 * Math.sin(h.turn)];
    const upper = 66 + hot * 20 + (hot > 0.5 ? Math.sin(this.now * 44) * 2 : 0);
    beef(c, shoulder, [mix(shoulder[0], elbow[0], 0.42), mix(shoulder[1], elbow[1], 0.5) + 30], elbow, [upper * 0.86, upper, 58], l.sleeve, l.fold, flash);
    beef(c, elbow, [mix(elbow[0], wrist[0], 0.5) - face * 18, mix(elbow[1], wrist[1], 0.45)], wrist, [54, 64 + hot * 10, 38], l.skin, l.dark, flash);
    if (!l.bare) {
      // Rolled cuff just above the elbow.
      const a = Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]);
      c.save();
      c.translate(mix(elbow[0], wrist[0], 0.14) - face * 5, mix(elbow[1], wrist[1], 0.14));
      c.rotate(a);
      shape(c, l.trim, 5, () => c.roundRect(-12, -37, 24, 74, 9));
      c.restore();
    }
    if (hot > 0.4) {
      c.strokeStyle = l.dark;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(mix(elbow[0], wrist[0], 0.38), mix(elbow[1], wrist[1], 0.38));
      c.lineTo(mix(elbow[0], wrist[0], 0.55) + face * 8, mix(elbow[1], wrist[1], 0.55));
      c.lineTo(mix(elbow[0], wrist[0], 0.74) - face * 2, mix(elbow[1], wrist[1], 0.74));
      c.stroke();
    }
    if (m.act === "surge") this.marks(shoulder[0] - face * 6, shoulder[1] - 14, -face, sat(m.t / arm.surge.wind));
  }
  /** Strain marks behind a loading shoulder. */
  private marks(x: number, y: number, way: number, k: number) {
    const { pen: c } = this.stage;
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 2 + way * (-0.75 - i * 0.44) + Math.PI,
        r = 74 + Math.sin(this.now * 28 + i) * 6,
        tx = -Math.cos(a) * way * way,
        ty = Math.sin(a);
      shape(c, tell, 4, () => poly(c, [[x + tx * r - ty * 9, y + ty * r + tx * 9], [x + tx * (r + 20 + 34 * k), y + ty * (r + 20 + 34 * k)], [x + tx * r + ty * 9, y + ty * r - tx * 9]]));
    }
  }
  private clasp() {
    const { pen: c } = this.stage,
      h = this.hands(),
      a = look(this.players[0]),
      b = look(this.players[1]);
    c.save();
    c.translate(h.x, h.y);
    c.rotate(h.turn * 0.9 + this.wrist);
    const skin = (l: typeof a, s: Side) => (this.flash[s] > 0 ? paper : l.skin);
    // Rival's palm behind, player's hand in front, then the rival's fingers over the top.
    shape(c, skin(b, 1), 5.5, () => c.roundRect(-20, -40, 66, 76, 24));
    shape(c, b.dark, 0, () => c.roundRect(18, 8, 24, 24, 10));
    shape(c, skin(a, 0), 5.5, () => c.roundRect(-48, -36, 70, 72, 26));
    shape(c, a.dark, 0, () => c.roundRect(-42, 12, 40, 19, 9));
    for (let i = 0; i < 4; i++) shape(c, skin(b, 1), 4.5, () => c.roundRect(-37 + (i % 2) * 2, -27 + i * 16, 46, 17, 8.5));
    for (let i = 0; i < 3; i++) shape(c, skin(a, 0), 4.5, () => c.roundRect(23 - i, -14 + i * 16, 27, 17, 8.5));
    c.save();
    c.rotate(-0.42);
    shape(c, skin(a, 0), 5, () => c.roundRect(-30, -48, 54, 21, 10.5));
    c.restore();
    c.save();
    c.rotate(0.36);
    shape(c, skin(b, 1), 5, () => c.roundRect(-22, -58, 50, 20, 10));
    c.restore();
    c.restore();
    if (this.ring > 0.3) {
      const owner: Side = this.bout.men[0].act === "lock" ? 0 : 1,
        r = 66 + (1 - this.ring) * 40;
      for (const [w, tone] of [[15, ink], [8, owner ? "#7fc4ff" : "#ffb0a2"]] as const) {
        c.beginPath();
        for (let i = 0; i <= 6; i++) c.lineTo(h.x + Math.cos((i / 6) * Math.PI * 2 + 0.5) * r, h.y + Math.sin((i / 6) * Math.PI * 2 + 0.5) * r);
        c.closePath();
        c.lineWidth = w * this.ring;
        c.strokeStyle = tone;
        c.stroke();
      }
    }
  }
  /** What each pirate is about to do, as one drawn sign over their head. */
  private sign(s: Side) {
    const { pen: c } = this.stage,
      m = this.bout.men[s];
    if (m.act !== "surge" && m.act !== "roll" && m.act !== "lock") return;
    const x = this.seat(s) + this.face(s) * 34,
      y = floor - tall * 0.97,
      pop = Math.min(1, m.t / 0.08) * (1 + 0.12 * Math.max(0, 1 - m.t / 0.16));
    c.save();
    c.translate(x, y);
    c.scale(pop * this.face(s), pop);
    const fill = m.act === "surge" ? tell : m.act === "lock" ? "#4bb8ff" : "#b27bff";
    shape(c, fill, 5, () => {
      c.arc(0, 0, 33, Math.PI * 0.5 + 0.42, Math.PI * 2.5 - 0.42);
      c.lineTo(-10, 54);
      c.closePath();
    });
    c.fillStyle = c.strokeStyle = paper;
    c.lineWidth = 7;
    c.beginPath();
    if (m.act === "surge") {
      poly(c, [[-19, -8], [2, -8], [2, -20], [22, 0], [2, 20], [2, 8], [-19, 8]]);
      c.fill();
    } else if (m.act === "lock") {
      c.arc(0, -6, 9, Math.PI, 0);
      c.stroke();
      c.beginPath();
      c.roundRect(-15, -6, 30, 22, 5);
      c.fill();
    } else {
      c.arc(0, 2, 14, -2.6, 1.6);
      c.stroke();
      c.beginPath();
      poly(c, [[-2, 6], [-2, 26], [-19, 16]]);
      c.fill();
    }
    c.restore();
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "tavern", floor - 20, 1080, cx, 0.88);
    const ahead: Side = this.at >= 0 ? 0 : 1;
    this.wrestler(other(ahead));
    this.wrestler(ahead);
    this.barrel();
    const h = this.hands();
    shape(c, "#0c10244d", 0, () => c.ellipse(mix(cx, h.x, 0.9), top + 10, 46, 9, 0, 0, 7));
    this.arm(1);
    this.arm(0);
    this.clasp();
    this.sign(0);
    this.sign(1);
    if (bout.brink !== null && bout.phase === "grip") {
      const n = Math.max(1, Math.ceil(bout.count / 0.8)),
        k = 1 - ((bout.count / 0.8) % 1);
      lettering(c, String(n), cx, 236, 78 * (1.25 - 0.3 * k), bout.brink ? gold : red);
    }
    this.fx.draw(c);
  }
  hud(): Hud {
    const { bout } = this,
      [me, foe] = bout.men;
    const side = (m: Wrestler) => [{ label: "Breath", value: m.breath / arm.breath, tone: "#4bb8ff", hot: m.breath < arm.surge.cost }];
    let hint: string | undefined;
    if (bout.phase === "grip" && bout.round < 3) {
      if (bout.brink === 0) hint = "Push back! Surge with {A}!";
      else if (foe.act === "open") hint = "Wide open! Surge with {A}!";
      else if (foe.act === "surge" && foe.t > 0.1) hint = "Surge coming! Hold {B} to lock.";
      else if (foe.act === "lock" && foe.t > 0.1) hint = "Locked! Move to roll their wrist.";
      else if (foe.act === "roll" || foe.act === "twist") hint = "Rolling! Surge with {A}!";
      else if (bout.t < 3 && bout.round === 1) hint = "{A} surges, {B} locks, move rolls.";
    }
    return { goal: arm.pins, meters: [side(me), side(foe)], middle: String(Math.max(0, Math.ceil(arm.bell - bout.t))), hint };
  }
}

export default kit<Grip>({
  make: (o) => new Grip(o),
  mind: (b, side, skill, temper, seed) => new GripMind(b, side, skill, temper, seed),
  Scene: GripScene,
});
