import { anchors } from "../core/anatomy";
import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import type { CelName } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { ease, gold, ink, lettering, mix, paper, poly, red, sat, shape, wave } from "../core/stage";
import { Height, Joust, JoustMind, Rider, lance } from "./joust";
import { limb } from "./limbs";
import { kit } from "./roster";

const water = 432,
  tall = 178,
  near = 226,
  /** The one colour that means act now. */
  tell = "#ff6a2b";
/** Lance and shield heights above the deck: head, chest, legs. */
const rise = [134, 86, 36];
const swell = { calm: 5, choppy: 17, wind: 9 };

export class JoustScene extends Scene<Joust> {
  private joints = [anchors(), anchors()];
  private aim = [rise[1], rise[1]];
  private cover = [0, 0];
  private coverAt = [rise[1], rise[1]];
  private thrust = [0, 0];
  private flash = [0, 0];
  private squash = [1, 1];
  private gleam = [false, false];
  private splashed = false;
  private spray = 0;
  private amp = 5;
  private flow = 0;

  private get start() {
    return this.stage.h > this.stage.w ? 480 : 790;
  }
  private face(s: Side) {
    return s ? -1 : 1;
  }
  /** Distance between the two riders. Goes negative once they have passed. */
  private get gap() {
    const { bout } = this;
    if (bout.phase === "ready") return this.start + 700 * sat(bout.wait / 0.45) ** 2;
    if (bout.phase === "charge") return near + (this.start - near) * (1 - sat(bout.t / bout.long) ** 1.3);
    const t = bout.t - bout.long;
    return near - 120 * Math.min(t, 0.3) - Math.max(0, t - 0.3) * 760;
  }
  private x(s: Side) {
    return 480 - (this.face(s) * this.gap) / 2;
  }
  private deck(s: Side) {
    const x = this.x(s);
    return { y: water - 26 + wave(this.now * 2.3, x, this.amp, 520), tilt: Math.cos(this.now * 2.3 + (x / 520) * Math.PI * 2) * this.amp * 0.007 };
  }
  focus() {
    const w = Math.min(this.start + 330, Math.max(this.stage.h > this.stage.w ? 560 : 640, Math.abs(this.gap) + 340)),
      free = (this.stage.h - this.stage.inset.top - this.stage.inset.bottom) / this.stage.w,
      h = Math.max(330, Math.min(w * 0.5, w * free));
    return { x: 480 - w / 2, y: 538 - h, w, h };
  }
  spot(side: Side) {
    return { x: this.x(side), y: 360 };
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this,
      s = c.side ?? 0,
      face = this.face(s),
      x = this.x(s),
      deck = this.deck(s).y;
    switch (c.kind) {
      case "pass":
        sound.play("count");
        this.splashed = false;
        this.gleam = [false, false];
        if (c.text === "choppy") fx.word("CHOPPY SEA", 480, 236, 46, paper, 1.3);
        else if (c.text === "wind") fx.word("WIND BEHIND YOU", 480, 236, 46, paper, 1.3);
        if (c.text !== "calm") sound.play("warn");
        break;
      case "charge": sound.play("whistle"); sound.play("splash", 0.5); break;
      case "aim": sound.play("tick", 0.4, 1.35 - (c.power ?? 0) * 0.6); this.gleam[s] = false; break;
      case "shield": sound.play("wood", 0.5, 1.2 - (c.power ?? 0) * 0.4); this.cover[s] = 0.2; break;
      case "drive":
        sound.play("heave", 0.8, 1.2);
        this.squash[s] = 0.9;
        if (c.text === "perfect") sound.play("ready");
        break;
      case "contact": sound.play(c.power ? "slam" : "thud", c.power); stage.kick(0.05); break;
      case "unseat":
        this.impact("final", x - face * 6, deck - rise[bout.men[other(s)].aim]);
        sound.play("cheer", 1);
        sound.play("crack", 1);
        fx.word("UNSEATED +2", 480, 232, 54, gold, 1.1);
        fx.shards(x, deck - 90, 16, 480, "#e9c07a");
        this.flash[s] = 0.09;
        break;
      case "hit":
        this.impact("heavy", x + face * 10, deck - rise[bout.men[other(s)].aim]);
        fx.word("+1", this.x(other(s)) + (s ? -110 : 110), deck - tall - 44, 42, gold, 0.95);
        this.flash[s] = 0.07;
        this.squash[s] = 1.14;
        break;
      case "block": {
        const hx = x + face * 58,
          hy = deck - rise[bout.men[s].shield ?? 1];
        sound.play("parry");
        fx.star(hx, hy, 76, paper, "#58d7ff");
        fx.ring(hx, hy, 96, "#c9f4ff");
        fx.shards(hx, hy, 12, 460, "#e9c07a", ink, face > 0 ? 0 : Math.PI, 2);
        // Anchor BLOCKED! above the blocker (never over the buoy) and tint by who blocked.
        fx.word("BLOCKED!", x + (s ? -110 : 110), deck - tall + 6, 34, s ? "#9beaff" : "#ffd2a6", 0.95);
        stage.shake(0.3);
        break;
      }
      case "miss": {
        const blow = bout.men[s].blow;
        if (blow?.timing === "none") fx.word("NO THRUST", x, deck - tall - 24, 28, paper);
        else if (!blow?.blocked) fx.word("SHAKY!", x, deck - tall - 24, 28, paper);
        sound.play("dash");
        break;
      }
      case "verdict": fx.confetti(480, 210, 46); sound.play("cheer", 1); break;
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout } = this,
      racing = bout.phase === "charge" ? 0.4 + 0.9 * sat(bout.t / bout.long) : 0.5;
    this.sound.heat = 0.2 + 0.6 * sat(bout.pass / 6);
    this.amp = ease(this.amp, swell[bout.sea], 2.5, dt);
    this.flow += dt * racing * 330;
    if ((this.spray -= dt) <= 0 && bout.phase !== "ready") {
      this.spray = 0.16;
      for (const s of [0, 1] as const) this.fx.puff(this.x(s) + this.face(s) * 118, water + 6, 1, 13, 120, paper, "#9edcf5");
      if (bout.phase === "charge") this.sound.play("row", 0.3 + 0.4 * racing, 0.8 + racing * 0.4);
    }
    for (const s of [0, 1] as const) {
      const r = bout.men[s];
      // The drawn lance follows the stick a beat behind, so a switch is always a movement you can see.
      this.aim[s] = ease(this.aim[s], rise[r.aim], 19, dt);
      this.cover[s] = ease(this.cover[s], r.shield === null ? 0 : 1, 18, dt);
      this.coverAt[s] = ease(this.coverAt[s], rise[r.shield ?? 1], 22, dt);
      this.thrust[s] = ease(this.thrust[s], r.drove !== null && (bout.phase === "charge" || bout.t - bout.long < 0.25) ? 1 : 0, 24, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      this.squash[s] = ease(this.squash[s], 1, 11, dt);
      if (bout.phase === "charge" && !this.gleam[s] && bout.steady(r) > 0.98) {
        this.gleam[s] = true;
        this.sound.play("ready", 0.3, s ? 0.85 : 1);
        const tip = this.tip(s);
        this.fx.star(tip.x, tip.y, 30, paper, gold);
      }
      const t = bout.t - bout.long;
      if (this.thrown(s) && !this.splashed && t > 0.86) {
        this.splashed = true;
        const x = this.fall(s, t).x;
        this.sound.play("splash", 1);
        this.sound.play("boom", 0.3);
        this.stage.shake(0.45);
        this.fx.drops(x, water, 26, 720, "#dff8ff", "#2f8fd0");
        this.fx.puff(x, water, 10, 26, 260, paper, "#9edcf5");
        this.fx.ring(x, water, 120);
      }
    }
  }
  private thrown(s: Side) {
    return this.bout.phase === "after" && this.bout.men[other(s)].blow?.points === 2;
  }
  private fall(s: Side, t: number) {
    const face = this.face(s),
      from = 480 - (face * near) / 2;
    return { x: from - face * 210 * Math.min(t, 0.9), y: water - 60 - 470 * t + 610 * t * t, turn: -face * t * 7.5 };
  }
  private tip(s: Side) {
    const x = this.x(s),
      { y } = this.deck(s),
      face = this.face(s);
    return { x: x + face * (182 + 34 * this.thrust[s]), y: y - this.aim[s] };
  }

  private cel(r: Rider, s: Side): CelName {
    const { bout } = this;
    if (bout.verdict) return bout.verdict.winner === s ? "win" : "hurt";
    if (bout.phase === "after") {
      const foe = bout.men[other(s)].blow!;
      if (foe.points) return "hurt";
      if (r.blow?.points) return "win";
      return r.blow?.blocked ? "brace" : "crouch";
    }
    return r.drove !== null ? "ram" : "crouch";
  }
  private skiff(s: Side, front: boolean) {
    const { pen: c } = this.stage,
      { y, tilt } = this.deck(s);
    c.save();
    c.translate(this.x(s), y);
    c.rotate(tilt);
    c.scale(this.face(s), 1);
    const [light, dark, rim] = s ? ["#2f7fd0", "#1c5597", "#e8f1ff"] : ["#d8433a", "#97262a", "#ffe9b8"];
    if (!front) shape(c, "#5a3323", 5, () => c.ellipse(0, 0, 112, 15, 0, 0, 7));
    else {
      shape(c, light, 5.5, () => {
        c.moveTo(-118, -6);
        c.quadraticCurveTo(0, 26, 124, -12);
        c.quadraticCurveTo(142, -20, 150, -36);
        c.quadraticCurveTo(156, 6, 104, 46);
        c.lineTo(-92, 46);
        c.quadraticCurveTo(-116, 26, -118, -6);
        c.closePath();
      });
      shape(c, dark, 0, () => {
        c.moveTo(-108, 20);
        c.quadraticCurveTo(0, 46, 126, 16);
        c.lineTo(100, 43);
        c.lineTo(-90, 43);
        c.closePath();
      });
      c.lineWidth = 7;
      c.strokeStyle = rim;
      c.beginPath();
      c.moveTo(-108, 5);
      c.quadraticCurveTo(0, 33, 124, 0);
      c.stroke();
      shape(c, gold, 4.5, () => c.arc(148, -38, 10, 0, 7));
    }
    c.restore();
  }
  private pole(s: Side, r: Rider) {
    const { pen: c } = this.stage,
      face = this.face(s),
      deck = this.deck(s).y,
      steady = this.bout.phase === "charge" ? this.bout.steady(r) : 1,
      shake = (1 - steady) * 9,
      hand = { x: this.x(s) + face * (40 + 26 * this.thrust[s]), y: deck - 58 },
      tip = this.tip(s);
    tip.y += Math.sin(this.now * 41 + s) * shake;
    const turn = Math.atan2(tip.y - hand.y, tip.x - hand.x),
      long = Math.hypot(tip.x - hand.x, tip.y - hand.y),
      broken = this.bout.phase === "after" && r.blow!.blocked && r.blow!.timing !== "none";
    c.save();
    c.translate(hand.x, hand.y);
    c.rotate(turn);
    if (face < 0) c.scale(1, -1);
    const end = broken ? long * 0.52 : long;
    shape(c, "#8a4b2a", 5, () => poly(c, [[-66, -8], [6, -11], [6, 11], [-66, 8]]));
    shape(c, "#f2dcae", 5, () => poly(c, broken ? [[6, -10], [end, -7], [end - 12, -1], [end + 8, 1], [end - 8, 7], [6, 10]] : [[6, -10], [end - 16, -5], [end - 16, 5], [6, 10]]));
    // Ribbon stripes in the rider's colour.
    c.fillStyle = s ? "#2f7fd0" : "#d8433a";
    for (let at = 24; at < end - 34; at += 34) {
      const w = mix(9, 5, at / long) - 1;
      c.beginPath();
      poly(c, [[at, -w], [at + 14, -w + 0.6], [at + 20, w - 0.6], [at + 6, w]]);
      c.fill();
    }
    if (r.split && !broken) shape(c, "#c9b58a", 3.5, () => c.roundRect(end * 0.5, -11, 22, 22, 5));
    if (!broken) shape(c, steady > 0.98 ? gold : "#aeb6c6", 5, () => poly(c, [[end - 20, -10], [end - 4, -9], [end + 9, 0], [end - 4, 9], [end - 20, 10]]));
    shape(c, "#c9cfdb", 5, () => {
      c.moveTo(16, 0);
      c.quadraticCurveTo(4, -25, -8, -25);
      c.lineTo(-8, 25);
      c.quadraticCurveTo(4, 25, 16, 0);
    });
    c.restore();
    limb(this.cast, c, this.players[s], ...this.joints[s].near, hand.x - face * 16, hand.y + 2, { wide: 27, bend: face * 16 });
  }
  private buckler(s: Side) {
    const { pen: c } = this.stage,
      k = this.cover[s],
      face = this.face(s),
      deck = this.deck(s).y;
    if (k < 0.08) return;
    const x = this.x(s) + face * (30 + 34 * k),
      y = deck - this.coverAt[s];
    limb(this.cast, c, this.players[s], ...this.joints[s].far, x - face * 6, y, { wide: 24, bend: face * -10 });
    c.save();
    c.translate(x, y);
    c.scale((0.62 * k + 0.05) * face, k);
    shape(c, "#c98a4a", 6, () => c.arc(0, 0, 40, 0, 7));
    shape(c, s ? "#2f7fd0" : "#d8433a", 4, () => c.arc(0, 0, 30, 0, 7));
    shape(c, gold, 4, () => c.arc(0, 0, 12, 0, 7));
    c.restore();
  }
  private rider(s: Side) {
    const { pen: c } = this.stage,
      r = this.bout.men[s],
      face = this.face(s),
      { y, tilt } = this.deck(s);
    let x = this.x(s);
    this.skiff(s, false);
    const t = this.bout.t - this.bout.long;
    if (this.thrown(s) && !(this.bout.freeze > 0)) return this.skiff(s, true);
    if (this.bout.freeze > 0 && this.flash[s] > 0) x += Math.sin(this.now * 130) * 7;
    const struck = this.bout.phase === "after" && !!this.bout.men[other(s)].blow?.points,
      h = this.squash[s] * (1 + Math.sin(this.now * 3.2 + s) * 0.012);
    this.cast.draw(c, this.players[s], this.cel(r, s), x, y + 8, tall, {
      anchors: this.joints[s], arms: this.bout.verdict || struck ? "both" : this.cover[s] >= 0.08 ? "none" : "far", face, sx: 1 / h, sy: h, turn: tilt + (struck ? -face * 0.3 * Math.max(0, 1 - t * 1.4) + Math.sin(t * 13) * 0.08 : face * 0.05 * this.thrust[s]),
      tone: this.flash[s] > 0 ? paper : undefined,
    });
    this.skiff(s, true);
    if (this.bout.verdict || struck) return;
    this.pole(s, r);
    this.buckler(s);
  }
  private sinking(s: Side) {
    const t = this.bout.t - this.bout.long;
    if (!this.thrown(s) || this.bout.freeze > 0) return;
    const f = this.fall(s, t);
    if (f.y > water + 40) return;
    const { pen: c } = this.stage;
    c.save();
    c.translate(f.x, f.y);
    c.rotate(f.turn);
    this.cast.draw(c, this.players[s], t < 0.45 ? "hurt" : "down", 0, 60, tall, { face: this.face(s) });
    c.restore();
  }
  private band(y: number, fill: string, crest: string, amp: number, length: number, speed: number) {
    const { pen: c } = this.stage,
      { left, right, bottom } = this.stage;
    const path = () => {
      c.beginPath();
      for (let x = left; x <= right + 20; x += 20) {
        const h = y + wave(this.now * speed, x, amp, length) + wave(this.now * speed * 1.7, x, amp * 0.3, length * 0.43);
        if (x === left) c.moveTo(x, h);
        else c.lineTo(x, h);
      }
    };
    path();
    c.lineTo(right + 20, bottom);
    c.lineTo(left, bottom);
    c.fillStyle = fill;
    c.fill();
    path();
    c.lineWidth = 5;
    c.strokeStyle = crest;
    c.stroke();
  }
  /** Foam streaking outward from the middle: the cheapest honest sign of speed. */
  private foam(y: number, size: number, pace: number) {
    const { pen: c } = this.stage;
    c.fillStyle = "#bfeaff";
    for (let i = 0; i < 9; i++) for (const way of [-1, 1]) {
      const d = (this.flow * pace + i * 137) % 1230;
      c.beginPath();
      c.ellipse(480 + way * d, y + ((i * 37) % 26), size * (0.3 + d / 900), 3, 0, 0, 7);
      c.fill();
    }
  }
  private marker() {
    const { pen: c } = this.stage,
      { bout } = this,
      y = 474,
      off = bout.left - lance.lead;
    this.cast.prop(c, "buoy", 480, y - 14 + wave(this.now * 2.3, 480, this.amp * 0.6, 520), 74, { turn: Math.sin(this.now * 1.7) * 0.1 });
    if (bout.phase !== "charge" || off > 1 || off < -lance.good) return;
    const hot = Math.abs(off) <= lance.good,
      r = 40 + 96 * Math.max(0, off);
    for (const [w, tone] of [[13, ink], [7, hot ? tell : paper]] as const) {
      c.beginPath();
      c.ellipse(480, y - 4, r, r * 0.66, 0, 0, 7);
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.stroke();
    }
    const bx = 480 + 54, by = y - 2;
    shape(c, hot ? gold : red, 4, () => c.arc(bx, by, 18, 0, 7));
    if (this.stage.names.a !== "Red") lettering(c, this.stage.names.a, bx, by + 1, 20, hot ? ink : paper, { rim: hot ? 0 : 0.2 });
    else shape(c, paper, 0, () => c.arc(bx, by, 6, 0, 7));
  }

  draw() {
    const { stage } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "sea", 372, 1500, 480, 0.7);
    this.band(water - 14, "#2f93d6", "#8fd6f7", this.amp * 0.7 + 2, 470, 2);
    this.foam(water + 4, 34, 0.7);
    const front: Side = this.bout.phase === "after" && this.bout.men[0].blow?.points ? 0 : 1;
    this.rider(other(front));
    this.rider(front);
    this.sinking(0);
    this.sinking(1);
    this.band(water + 17, "#1f7cc0", "#7fcdf2", this.amp * 0.8 + 3, 390, 2.6);
    this.foam(water + 40, 46, 1.2);
    this.band(water + 86, "#1766a6", "#4fb0e2", this.amp * 0.6 + 4, 520, 3.1);
    this.marker();
    this.fx.draw(c);
  }
  hud(): Hud {
    const { bout } = this,
      [me, foe] = bout.men;
    const side = (r: Rider) => {
      const v = bout.phase === "charge" ? (bout.steady(r) - lance.shaky) / (1 - lance.shaky) : 0;
      return [{ label: "Steady", value: v * (r.split ? 0.6 : 1), tone: r.split ? red : gold }];
    };
    let hint: string | undefined;
    if (bout.pass <= 3 && bout.phase === "charge") {
      const names = ["high", "middle", "low"] as const satisfies Record<Height, string>;
      if (bout.left < 0.95) hint = "Press {A} on the ring!";
      else if (me.shield === null) hint = `They aim ${names[foe.aim]}. Press {B} to shield!`;
      else hint = "Hold your aim steady for +2.";
    }
    return { goal: lance.goal, meters: [side(me), side(foe)], middle: bout.phase === "charge" ? Math.max(0, bout.left).toFixed(1) : "Pass " + bout.pass, hint };
  }
}

export default kit<Joust>({
  make: (o) => new Joust(o),
  mind: (b, side, skill, temper, seed) => new JoustMind(b, side, skill, temper, seed),
  Scene: JoustScene,
});
