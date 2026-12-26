import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { CelName, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { blue, ease, gold, ink, lettering, mix, paper, poly, red, sat, shape } from "../core/stage";
import { celFor, limb } from "./limbs";
import { kit } from "./roster";
import { Puller, Tug, TugMind, rope } from "./tug";

const floor = 424,
  tall = 200,
  grip = floor - 80,
  /** World units per unit of rope. */
  span = 1.3,
  drumY = 520,
  /** The one colour that means act now. */
  tell = "#ff6a2b";

export class TugScene extends Scene<Tug> {
  private at = 0;
  private slack = 0;
  private hum = 0;
  private lean = [0, 0];
  private squash = [1, 1];
  private flash = [0, 0];
  private pulse = 0;
  private swing = 0;
  private spin = 0;
  private verdictAt = 0;
  private marks: { x: number; w: number }[] = [];

  private get far() {
    return this.stage.h > this.stage.w ? 186 : 236;
  }
  private foot(s: Side) {
    return 480 + this.at * span + (s ? 1 : -1) * this.far;
  }
  private face(s: Side) {
    return s ? -1 : 1;
  }
  focus() {
    const w = this.far * 2 + 262;
    return { x: 480 + this.at * span * 0.72 - w / 2, y: 178, w, h: 392 };
  }
  spot(side: Side) {
    return { x: this.foot(side), y: floor - 90 };
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this,
      s = c.side ?? 0,
      face = this.face(s),
      x = this.foot(s),
      middle = 480 + this.at * span;
    switch (c.kind) {
      case "go": sound.play("whistle"); fx.word("PULL!", 480, 294, 56, gold); break;
      case "round": sound.play("count"); this.at = 0; this.marks = []; break;
      case "beat":
        sound.play("thud", 0.9, 1 + (c.power ?? 0) * 0.25);
        sound.play("wood", 0.5, 0.7);
        this.pulse = 1;
        break;
      case "tide": sound.play("warn"); fx.word("FLAGS CLOSE IN!", 480, 294, 36, gold, 1.2); break;
      case "load": sound.play("charge", 0.4); break;
      case "dig": sound.play("step"); fx.puff(x, floor, 3, 10, 90, "#fbe6b0", "#d9b56c"); break;
      case "heave": {
        const big = c.text === "big";
        sound.play("heave", c.power, big ? 0.8 : 1.1);
        this.squash[s] = big ? 0.82 : 0.9;
        fx.puff(x + face * 26, floor, big ? 7 : 3, big ? 15 : 10, 150, "#fbe6b0", "#d9b56c");
        if (c.text === "perfect") fx.word("PERFECT!", x, floor - tall - 10, 30, gold);
        else if (big) {
          fx.word("HEAVE!", x, floor - tall - 16, 40, gold);
          stage.shake(0.25);
        } else if (c.text === "tired") fx.word("WINDED!", x, floor - tall - 10, 28, "#a9d8ff");
        break;
      }
      case "slip":
        sound.play("dash");
        fx.word(this.bout.next < this.bout.gap / 2 ? "EARLY!" : "LATE!", x, floor - tall - 10, 28, paper);
        fx.puff(x, floor, 4, 11, 130, "#fbe6b0", "#d9b56c");
        break;
      case "anchor": {
        // The digger stands like a post and the heaver goes nowhere.
        const victim = other(s),
          vx = this.foot(victim);
        sound.play("slam", c.power);
        this.impact((c.power ?? 0) > 0.7 ? "heavy" : "light", x + face * 40, grip);
        fx.word("HELD!", x, floor - tall - 14, 38, "#9beaff");
        fx.puff(vx, floor, 6, 14, 170, "#fbe6b0", "#d9b56c");
        this.flash[victim] = 0.07;
        this.squash[victim] = 1.16;
        break;
      }
      case "sink":
        sound.play("thud", 0.3, 0.7);
        fx.word("SINKING!", x, floor - tall - 10, 26, "#ffe2a6");
        break;
      case "strain": sound.play("tick", 0.6, 0.6); this.hum = 1; break;
      case "shift":
        this.swing += (s ? 1 : -1) * (c.power ?? 0) * 0.9;
        this.hum = Math.max(this.hum, c.power ?? 0);
        this.marks.push({ x: middle, w: 16 + 30 * (c.power ?? 0) });
        if (this.marks.length > 14) this.marks.shift();
        break;
      case "haul":
        sound.play("cheer", c.power);
        sound.play("splash", 0.5);
        this.verdictAt = this.now;
        this.impact((c.power ?? 0) > 0.9 ? "final" : "heavy", this.foot(other(s)), floor - 60);
        fx.word("HAULED!", 480 + this.at * span, 290, 56, gold, 1.1);
        fx.puff(this.foot(other(s)), floor, 12, 20, 260, "#fbe6b0", "#d9b56c");
        if ((c.power ?? 0) > 0.9) fx.confetti(this.foot(s), floor - 170, 36);
        break;
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout } = this,
      [a, b] = bout.men;
    this.sound.heat = 0.2 + 0.7 * sat(bout.t / 24);
    // The rope answers the judged beat at once, then creeps with whoever is leaning harder.
    const over = bout.phase === "over" ? Math.sign(bout.x) * 46 * sat((this.now - this.verdictAt) * 2.5) : 0;
    this.at = ease(this.at, bout.x + over, 13, dt);
    const loose = [a, b].some((p) => p.act === "stumble" || p.act === "slip") ? 1 : a.act === "ready" && b.act === "ready" ? 0.35 : 0;
    this.slack = ease(this.slack, bout.phase === "over" ? 0.7 : loose, 12, dt);
    this.hum = Math.max(0, this.hum - dt * 2.6);
    this.pulse = ease(this.pulse, 0, 9, dt);
    this.spin += (-this.swing * 60 - this.spin * 5) * dt;
    this.swing += this.spin * dt;
    for (const s of [0, 1] as const) {
      const p = bout.men[s];
      const want = { ready: 0.1, load: -0.07, heave: 0.5, dig: 0.3, slip: -0.1, stumble: -0.42, fall: 0, win: 0 }[p.act];
      this.lean[s] = ease(this.lean[s], want, p.act === "heave" ? 26 : 12, dt);
      this.squash[s] = ease(this.squash[s], 1, 12, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
    }
  }

  private cel(p: Puller, s: Side): CelName {
    const id = this.players[s];
    switch (p.act) {
      case "win": return "win";
      case "fall": return p.t < 0.22 ? "hurt" : "down";
      case "heave": return celFor(id, "ram");
      case "dig": return celFor(id, "brace");
      case "slip": return "hurt";
      case "stumble": return p.t < 0.12 ? "hurt" : celFor(id, runLoop[Math.floor(this.now * 18) % 8]);
      default: return celFor(id, "crouch");
    }
  }
  private hold(s: Side) {
    const p = this.bout.men[s],
      face = this.face(s),
      pull = { ready: 0, load: 26, heave: -22, dig: -8, slip: 10, stumble: 34, fall: 0, win: 0 }[p.act];
    return { x: this.foot(s) + face * (66 + pull), y: grip + (p.act === "stumble" ? 12 : p.act === "heave" ? -6 : 0) };
  }
  private puller(s: Side) {
    const { pen: c } = this.stage,
      p = this.bout.men[s],
      face = this.face(s);
    let x = this.foot(s),
      y = floor;
    if (p.act === "load") x += Math.sin(this.now * 70) * 2.4 * sat(p.t / 0.5);
    if (this.bout.freeze > 0 && p.act === "stumble") x += Math.sin(this.now * 130) * 6;
    if (p.act === "fall") {
      const k = sat(p.t / 0.22);
      x += face * 60 * sat(p.t * 2);
      y -= Math.sin(k * Math.PI) * 46;
    }
    const shift = Math.abs(this.bout.x - this.at);
    if (shift > 3 && p.act !== "fall") y -= Math.abs(Math.sin(this.now * 22)) * Math.min(9, shift * 0.7);
    const breath = p.breath < 25 ? Math.sin(this.now * 13) * 0.03 : Math.sin(this.now * 3 + s) * 0.012,
      h = this.squash[s] * (1 + breath);
    shape(c, "#0c10244d", 0, () => c.ellipse(x, floor + 4, 58, 9, 0, 0, 7));
    this.cast.draw(c, this.players[s], this.cel(p, s), x, y, tall, {
      face, sx: 1 / h, sy: h, turn: -face * this.lean[s], tone: this.flash[s] > 0 ? paper : undefined,
    });
    if (p.act === "dig") {
      const k = sat(p.t / 0.12);
      // Heaped sand over the boots, flat along the ground.
      for (const [at, w, h] of [[-34, 40, 22], [34, 46, 26]] as const) {
        const mx = x + face * at;
        shape(c, "#dcb56a", 4, () => {
          c.moveTo(mx - w * k, floor + 8);
          c.quadraticCurveTo(mx - w * 0.5 * k, floor + 8 - h * k * 1.5, mx, floor + 8 - h * k);
          c.quadraticCurveTo(mx + w * 0.6 * k, floor + 8 - h * k * 1.3, mx + w * k, floor + 8);
          c.closePath();
        });
        shape(c, "#fbe6b0", 0, () => c.ellipse(mx - face * 6, floor + 3 - h * k * 0.5, w * 0.5 * k, h * 0.36 * k, 0, 0, 7));
      }
    }
    if (p.act === "load") {
      // Straining shoulders: three marks in the act-now colour that grow as the load does.
      const k = 0.5 + 0.5 * sat(p.t / 0.4);
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 - face * (0.35 + i * 0.42),
          r = 88 + Math.sin(this.now * 26 + i) * 5,
          cx = x + face * 8,
          cy = floor - tall * 0.52;
        shape(c, tell, 3.5, () => {
          const tx = Math.cos(a),
            ty = Math.sin(a);
          poly(c, [[cx + tx * r - ty * 7, cy + ty * r + tx * 7], [cx + tx * (r + 32 * k), cy + ty * (r + 32 * k)], [cx + tx * r + ty * 7, cy + ty * r - tx * 7]]);
        });
      }
    }
    if (p.act === "stumble") for (let i = 0; i < 3; i++) {
      const a = this.now * 6 + (i * Math.PI * 2) / 3;
      shape(c, gold, 2.5, () => c.ellipse(x + face * 40 + Math.cos(a) * 34, floor - tall + Math.sin(a) * 8, 6, 6, 0, 0, 7));
    }
  }
  private arms(s: Side, near: boolean) {
    const p = this.bout.men[s];
    if (p.act === "win" || p.act === "fall") return;
    const face = this.face(s),
      h = this.hold(s),
      tip = this.lean[s],
      sx = this.foot(s) - face * Math.sin(tip) * 92 + face * 6,
      sy = floor - 98 * Math.cos(tip);
    if (near) limb(this.stage.pen, this.players[s], sx, sy, h.x - face * 24, h.y + 2, { bend: face * 14, wide: 28, hand: "fist", sleeve: 0.55, flash: this.flash[s] > 0 });
    else limb(this.stage.pen, this.players[s], sx + face * 14, sy + 2, h.x, h.y, { bend: face * 8, wide: 26, hand: "fist", sleeve: 0.5, flash: this.flash[s] > 0 });
  }
  private line(from: { x: number; y: number }, to: { x: number; y: number }, sag: number) {
    const { pen: c } = this.stage,
      buzz = Math.sin(this.now * 90) * 5 * this.hum;
    const path = () => {
      c.beginPath();
      c.moveTo(from.x, from.y);
      c.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 + sag + buzz, to.x, to.y);
    };
    path();
    c.lineWidth = 17;
    c.strokeStyle = ink;
    c.stroke();
    c.lineWidth = 10;
    c.strokeStyle = "#b9803f";
    c.stroke();
    path();
    c.lineWidth = 10;
    c.strokeStyle = "#ecbf78";
    c.setLineDash([9, 8]);
    c.lineCap = "butt";
    c.stroke();
    c.setLineDash([]);
    c.lineCap = "round";
  }
  private tail(s: Side) {
    // Loose end trailing behind each puller.
    const x = this.foot(s),
      face = this.face(s),
      h = this.hold(s);
    if (this.bout.men[s].act === "win" || this.bout.men[s].act === "fall") return;
    this.line({ x: h.x - face * 30, y: h.y + 4 }, { x: x - face * 84, y: floor + 2 }, 38);
    this.cast.prop(this.stage.pen, "rope", x - face * 104, floor - 6, 62);
  }
  /** A chalk track on the sand: where the anchor is, and where each side needs it. */
  private flags() {
    const { pen: c } = this.stage,
      { bout } = this,
      y = floor + 42,
      reach = bout.line * span;
    for (const [w, tone] of [[10, "#c99a55"], [5, paper]] as const) {
      c.beginPath();
      c.moveTo(480 - reach, y);
      c.lineTo(480 + reach, y);
      c.moveTo(480, y - 9);
      c.lineTo(480, y + 9);
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.stroke();
    }
    for (const s of [0, 1] as const) {
      const way = s ? 1 : -1,
        near = (bout.x * way) / Math.max(1, bout.line) > 0.6,
        hop = near ? Math.abs(Math.sin(this.now * 9)) * 7 : 0;
      this.cast.prop(c, s ? "flagBlue" : "flagRed", 480 + way * (reach + 24), y - 26 - hop, 74, { face: way });
    }
    const at = 480 + this.at * span,
      side = Math.abs(bout.x) < 4 ? paper : bout.x < 0 ? red : blue;
    shape(c, side, 4, () => poly(c, [[at, y - 13], [at + 15, y + 12], [at - 15, y + 12]]));
  }
  private drum() {
    const { pen: c } = this.stage,
      { bout } = this,
      x = this.stage.x;
    if (bout.phase !== "pull") return;
    const since = bout.gap - bout.next,
      k = sat(bout.next / bout.gap),
      hot = since < rope.good || bout.next < rope.good,
      r = 42 + 54 * k;
    shape(c, "#0c10244d", 0, () => c.ellipse(x, drumY + 34, 46, 8, 0, 0, 7));
    this.cast.prop(c, "drum", x, drumY, 88, { sx: 1 + this.pulse * 0.2, sy: 1 - this.pulse * 0.2 });
    for (const [w, tone] of [[13, ink], [7, hot ? tell : paper]] as const) {
      c.beginPath();
      c.ellipse(x, drumY, r, r * 0.62, 0, 0, 7);
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.stroke();
    }
    // Button badge on the drum face: letter on keyboard/pad, matching red disc on touch.
    const bx = x + 64, by = drumY + 2;
    shape(c, hot ? gold : red, 4, () => c.arc(bx, by, 18, 0, 7));
    if (this.stage.names.a !== "Red") lettering(c, this.stage.names.a, bx, by + 1, 20, hot ? ink : paper, { rim: hot ? 0 : 0.2 });
    else shape(c, paper, 0, () => c.arc(bx, by, 6, 0, 7));
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "beach", floor + 44, 1290, 480, 0.86);
    // A wet drag mark keeps the story of the pull.
    c.fillStyle = "#e3bd7a";
    for (const m of this.marks) {
      c.beginPath();
      c.ellipse(m.x, floor + 14, m.w, 6, 0, 0, 7);
      c.fill();
    }
    const back: Side = bout.men[0].id > bout.men[1].id ? 1 : 0;
    for (const s of [back, other(back)]) this.puller(s);
    const l = this.hold(0),
      r = this.hold(1),
      mid = { x: 480 + this.at * span, y: grip + this.slack * 34 + 2 };
    if (bout.phase === "over") {
      const loser: Side = bout.men[0].act === "fall" ? 0 : 1;
      const drop = sat((this.now - this.verdictAt) * 3);
      // Both ends fall to the sand: one pirate is down and the other has let go to cheer.
      for (const h of [l, mid, r]) h.y = mix(h.y, floor - 6, drop);
      (loser ? r : l).x += this.face(loser) * 60;
    }
    this.tail(0);
    this.tail(1);
    for (const s of [0, 1] as const) this.arms(s, false);
    this.line(l, mid, this.slack * 26);
    this.line(mid, r, this.slack * 26);
    for (const s of [0, 1] as const) this.arms(s, true);
    shape(c, "#0c10244d", 0, () => c.ellipse(mid.x, floor + 14, 30, 6, 0, 0, 7));
    c.save();
    c.translate(mid.x, mid.y);
    c.rotate(this.swing);
    this.cast.prop(c, "anchor", 0, 42, 96);
    shape(c, red, 3.5, () => c.roundRect(-13, -11, 26, 20, 6));
    c.restore();
    this.flags();
    this.drum();
    this.fx.draw(c);
  }
  hud(): Hud {
    const { bout } = this,
      [me, foe] = bout.men;
    const side = (p: Puller) => [{ label: "Breath", value: p.breath / rope.breath, tone: "#4bb8ff", hot: p.breath < 24 }];
    let hint: string | undefined;
    if (bout.phase === "pull" && bout.round === 1) {
      if (foe.act === "load" && foe.t > 0.12) hint = "Big heave coming! Hold {B} to dig in.";
      else if (foe.act === "stumble") hint = "They stumbled! Press {A} on the drum!";
      else if (bout.beat < 4) hint = "Press {A} on the drum (hold for big heave).";
      else if (me.breath < 24) hint = "Low breath! Skip a beat to rest.";
    }
    return {
      goal: rope.wins,
      meters: [side(me), side(foe)],
      middle: String(Math.max(0, Math.ceil(rope.tideAt + rope.tideFor - bout.t))),
      hint,
    };
  }
}

export default kit<Tug>({
  make: (o) => new Tug(o),
  mind: (b, side, skill, temper, seed) => new TugMind(b, side, skill, temper, seed),
  Scene: TugScene,
});
