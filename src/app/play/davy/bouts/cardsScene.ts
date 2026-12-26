import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { Cast, CelName, PropName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { blue, ease, gold, ink, lettering, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Cards, CardsMind, deck } from "./cards";
import { mid, nudgeMark, say, sitter, tallScreen, tavern } from "./parlour";
import { kit } from "./roster";

const edge = 324;
const faces: readonly PropName[] = ["fishSilver", "gull", "tankard", "knife", "anchor", "parrot", "octopus"];
const loot: readonly PropName[] = ["pearl", "goblet", "map", "ruby", "coins", "crown", "chestOpen"];
const suit = [{ rim: "#e0483a", band: "#ffd9cd" }, { rim: "#2f7fd8", band: "#d5e6ff" }] as const;
type Fly = { x: number; y: number };

export class CardsScene extends Scene<Cards> {
  private squash = [1, 1];
  private actedAt = [-9, -9];
  private act: [CelName, CelName] = ["reach", "reach"];
  /** Where each played card is on its way from the hand to the table. */
  private card: [Fly, Fly] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  private turned = 0;
  private prize = 0;
  private won = 0;
  private lifted: number[] = [];
  private flown = -9;
  private gleam = 0;

  private get g() {
    return tallScreen(this.stage)
      ? { w: 640, h: 800, top: -64, x: [286, 674], tall: 384, foot: 500, prize: [480, 150, 124], slot: [288, 672, 432, 118], hand: [480, 628, 84, 82], rest: [480, 396] }
      : { w: 980, h: 552, top: 20, x: [140, 820], tall: 416, foot: 508, prize: [480, 200, 116], slot: [358, 560, 376, 68], hand: [462, 514, 74, 70], rest: [766, 358] };
  }
  focus() {
    const { w, h, top } = this.g;
    return { x: mid - w / 2, y: top, w, h };
  }
  spot(side: Side) {
    // Lean toward the winner without losing the prize in the middle.
    return { x: mid + (this.g.x[side] - mid) * 0.5, y: 270 };
  }
  private does(side: Side, cel: CelName, squash = 1.06) {
    this.act[side] = cel;
    this.actedAt[side] = this.now;
    this.squash[side] = squash;
  }

  cue(c: Cue) {
    const { fx, sound, stage, g, bout } = this,
      s = c.side ?? 0,
      power = c.power ?? 0,
      [px, py] = g.prize;
    switch (c.kind) {
      case "prize":
        this.prize = this.won = this.turned = 0;
        sound.play("swing", 0.5);
        sound.play("coin", 0.5, 0.8 + power * 0.5);
        break;
      case "choose": sound.play("tick", 0.6, 1.2); break;
      case "shift": if (!s) sound.play("tick", 0.4, 0.7 + power * 0.7); break;
      case "hurry": sound.play("count", 0.4); break;
      case "lock":
        sound.play("slap", 0.4, 0.8);
        this.card[s] = s ? { x: g.x[1] - 60, y: edge - 40 } : { x: this.place(bout.cursor[0], bout.hands[0].length).x, y: g.hand[1] };
        this.does(s, "reach");
        break;
      case "raise":
        sound.play("coin", 1, 0.8);
        sound.play("warn");
        this.does(s, "strike", 0.92);
        fx.word("RAISE +3", px, py - 20, 52, s ? "#9fd0ff" : gold, 1);
        for (let i = 0; i < 3; i++) fx.shards(px, py + 60, 4, 260, gold);
        this.gleam = 1;
        break;
      case "slam": for (const k of [0, 1] as const) this.does(k, "coil", 1.08); break;
      case "flip":
        sound.play("slam", 0.8);
        this.does(0, "strike", 0.92);
        this.does(1, "strike", 0.92);
        for (const k of [0, 1]) fx.puff(g.slot[k], g.slot[2] + 40, 4, 13, 130);
        stage.shake(0.35);
        break;
      case "tie":
        sound.play("clash", 0.9);
        fx.star(mid, g.slot[2], 58);
        fx.word("TIE! CARRIES OVER", mid, py - 98, 38, "#9beaff", 1.1);
        stage.shake(0.3);
        break;
      case "take": {
        this.flown = this.now;
        this.does(s, "win", 1.1);
        this.does(other(s), "hurt", 0.92);
        sound.play("coin", 1);
        sound.play(s ? "bad" : "point");
        const x = g.slot[other(s)];
        fx.star(x, g.slot[2], 46 + power * 34, paper, red);
        fx.shards(x, g.slot[2], 9, 330, suit[other(s)].band);
        fx.word("+" + c.text, g.x[s], 116, 62 + power * 22, gold, 1.15);
        fx.confetti(g.x[s], 250, 6 + Math.round(power * 16));
        stage.shake(0.25 + power * 0.3);
        if (power > 0.6) sound.play("cheer", power);
        if (bout.verdict) this.impact("final", x, g.slot[2]);
        break;
      }
      case "verdict": sound.play("cheer", 1); break;
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout, g } = this;
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 10, dt);
      this.card[s].x = ease(this.card[s].x, g.slot[s], 13, dt);
      this.card[s].y = ease(this.card[s].y, g.slot[2], 13, dt);
    }
    this.prize = Math.min(1, this.prize + dt / 0.42);
    this.gleam = ease(this.gleam, 0, 5, dt);
    if (bout.phase === "flip" || bout.phase === "take") this.turned = Math.min(1, this.turned + dt / 0.22);
    if (bout.phase === "take" && bout.winner !== null && this.now - this.flown > 0.5) this.won = Math.min(1, this.won + dt / 0.4);
    const hand = bout.hands[0];
    for (let c = 1; c <= deck.size; c++) {
      const picked = bout.phase === "choose" && !bout.ready[0] && hand[bout.cursor[0]] === c;
      this.lifted[c] = ease(this.lifted[c] ?? 0, picked ? 1 : 0, 18, dt);
    }
  }

  private place(i: number, n: number) {
    const [x, y, gap] = this.g.hand,
      off = i - (n - 1) / 2;
    return { x: x + off * gap, y: y + Math.abs(off) * 3.5, turn: off * 0.028 };
  }

  /** A pirate card. `w` is its width; height is 1.42 times that. */
  private face(x: number, y: number, w: number, value: number, side: Side, { turn = 0, sx = 1, scale = 1, dull = false } = {}) {
    const { pen: c } = this.stage,
      h = w * 1.42,
      tone = suit[side];
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(sx * scale, scale);
    shape(c, dull ? "#b9ad96" : paper, w * 0.05, () => c.roundRect(-w / 2, -h / 2, w, h, w * 0.12));
    shape(c, dull ? "#8d8577" : tone.rim, 0, () => c.roundRect(-w * 0.44, -h * 0.455, w * 0.88, h * 0.91, w * 0.08));
    shape(c, dull ? "#cfc4ac" : tone.band, 0, () => c.roundRect(-w * 0.39, -h * 0.42, w * 0.78, h * 0.84, w * 0.06));
    shape(c, dull ? "#b9ad96" : paper, 0, () => c.ellipse(0, h * 0.09, w * 0.33, w * 0.33, 0, 0, 7));
    this.cast.prop(c, faces[value - 1], 0, h * 0.09, w * 0.62);
    lettering(c, String(value), -w * 0.2, -h * 0.27, w * 0.4, dull ? "#8d8577" : tone.rim, { rim: 0.18, edge: ink });
    // Rank pips along the top, so a high card also looks high.
    for (let i = 0; i < value; i++) shape(c, dull ? "#8d8577" : tone.rim, 0, () => c.arc(w * (0.06 + (i % 4) * 0.09), h * (-0.33 + Math.floor(i / 4) * 0.075), w * 0.031, 0, 7));
    c.restore();
  }
  private back(x: number, y: number, w: number, side: Side, sx = 1, turn = 0) {
    const { pen: c } = this.stage,
      h = w * 1.42;
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(sx, 1);
    shape(c, suit[side].rim, w * 0.05, () => c.roundRect(-w / 2, -h / 2, w, h, w * 0.12));
    this.cast.prop(c, "card", 0, 0, h * 0.94);
    c.restore();
  }

  private treasure() {
    const { pen: c } = this.stage,
      { bout, g } = this,
      [x, y, w] = g.prize;
    if (!bout.pot.length || (bout.phase === "deal" && bout.wait <= 0.05 && bout.winner !== null)) return;
    const h = w * 1.36,
      n = bout.pot.length,
      fly = this.won * this.won * (3 - 2 * this.won),
      to = bout.winner === null ? { x, y } : { x: g.x[bout.winner], y: 300 };
    if (fly >= 1) return;
    bout.pot.forEach((p, i) => {
      const last = i === n - 1,
        arrive = last ? this.prize : 1,
        drop = (1 - arrive) * (1 - arrive) * -260;
      const cx = mix(x + (i - (n - 1) / 2) * 46, to.x, fly),
        cy = mix(y + (last ? 0 : -10) + drop, to.y, fly) - Math.sin(fly * Math.PI) * 60,
        k = (1 - fly) * (1 + this.gleam * 0.08);
      c.save();
      c.translate(cx, cy);
      c.rotate((i - (n - 1) / 2) * 0.09 + (1 - arrive) * 0.5);
      c.scale(k, k);
      shape(c, "#ffcf46", 5.5, () => c.roundRect(-w / 2, -h / 2, w, h, 14));
      shape(c, "#d9942b", 0, () => c.rect(-w / 2 + 3, h / 2 - 15, w - 6, 9));
      shape(c, "#4d2a4a", 3.5, () => c.roundRect(-w / 2 + 11, -h / 2 + 11, w - 22, h - 28, 8));
      shape(c, "#6d3d63", 0, () => {
        for (let k = 0; k < 10; k += 2) poly(c, [[0, 10], [Math.cos(k * 0.628) * 46, 10 + Math.sin(k * 0.628) * 46], [Math.cos((k + 1) * 0.628) * 46, 10 + Math.sin((k + 1) * 0.628) * 46]]);
      });
      this.cast.prop(c, loot[p - 1], 0, 12, w * 0.66);
      lettering(c, String(p), -w / 2 + 25, -h / 2 + 28, 38, gold);
      c.restore();
    });
    if (fly > 0.02) return;
    const worth = bout.worth;
    if (n > 1 || bout.raised) {
      const by = y + h / 2 + 12;
      shape(c, ink, 0, () => c.roundRect(x - 74, by - 18, 148, 36, 18));
      lettering(c, `${worth} GOLD`, x, by + 1, 25, gold, { rim: 0 });
    }
  }

  private table() {
    const { pen: c } = this.stage,
      { bout, g } = this,
      [ax, bx, sy, w] = g.slot,
      sx = [ax, bx];
    for (const s of [0, 1] as const) {
      const x = sx[s];
      shape(c, "#1f4c42", 0, () => c.roundRect(x - w * 0.56, sy - w * 0.79, w * 1.12, w * 1.58, 10));
      if (!bout.ready[s]) continue;
      const known = bout.shown(s, 0),
        at = this.card[s];
      const won = bout.phase === "take" && bout.winner === s,
        lost = bout.phase === "take" && bout.winner === other(s);
      const grow = won ? 1.1 + Math.sin(this.now * 9) * 0.02 : lost ? 0.92 : 1;
      const lunge = bout.phase === "slam" ? Math.sin(sat(1 - bout.wait / deck.slam) * Math.PI) * -46 : 0;
      const turn = (s ? 1 : -1) * 0.05 + (lost ? (s ? 0.2 : -0.2) : 0);
      const open = bout.phase === "flip" || bout.phase === "take",
        k = open ? this.turned : 0,
        wide = Math.max(0.04, Math.abs(1 - 2 * k));
      shape(c, "#0c10244d", 0, () => c.roundRect(at.x - w * 0.46, at.y - w * 0.6, w, w * 1.42, 12));
      if (open && k > 0.5 && known) this.face(at.x, at.y + lunge, w, known, s, { turn, sx: wide, scale: grow, dull: lost });
      else this.back(at.x, at.y + lunge, w, s, wide, turn);
    }
  }

  private hand() {
    const { pen: c } = this.stage,
      { bout, g } = this,
      hand = bout.hands[0],
      w = g.hand[3],
      mine = bout.shown(0, 0);
    hand.forEach((v, i) => {
      if (bout.ready[0] && v === mine) return;
      const at = this.place(i, hand.length),
        up = this.lifted[v] ?? 0,
        dim = bout.phase !== "choose" || bout.ready[0];
      this.face(at.x, at.y - up * 22 + (dim ? 16 : 0), w, v, 0, { turn: at.turn * (1 - up), scale: 1 + up * 0.12 });
    });
    if (bout.phase === "choose" && !bout.ready[0]) {
      const at = this.place(bout.cursor[0], hand.length);
      nudgeMark(c, at.x, at.y - w * 0.71 - 42 - Math.sin(this.now * 7) * 4, 13, Math.PI / 2);
    }
  }

  /** What the rival can still play. Both sides may count, so it is always on the table. */
  private count() {
    const { pen: c } = this.stage,
      { bout, g } = this,
      [x, y] = g.rest,
      tall = tallScreen(this.stage),
      gap = tall ? 28 : 30;
    for (let v = 1; v <= deck.size; v++) {
      const has = bout.hands[1].includes(v),
        cx = x + (v - 4) * gap;
      shape(c, has ? suit[1].band : "#1f4c42", has ? 3 : 0, () => c.roundRect(cx - 12, y - 17, 24, 34, 5));
      if (has) say(c, String(v), cx, y + 1, 21, "#1d5ba6");
    }
    say(c, "still in their hand", x, y + 31, 19, "#cfe8dd");
    // Their one raise, while they still have it, parked cleanly below their tracker.
    if (bout.raises[1]) {
      const rx = x,
        ry = y + 58;
      shape(c, "#1f4c42", 3, () => c.roundRect(rx - 52, ry - 14, 104, 28, 10));
      this.cast.prop(c, "coins", rx - 30, ry - 1, 28);
      lettering(c, "+3", rx + 14, ry + 1, 18, "#9fd0ff", { rim: 0.12 });
    }
  }
  private raiseChip() {
    const { stage, bout, g } = this,
      c = stage.pen;
    if (!bout.raises[0]) return;
    const tall = tallScreen(stage),
      x = tall ? 480 : 204,
      y = tall ? 506 : g.slot[2] + 4,
      can = bout.phase === "choose" && !bout.ready[0] && bout.hands[0].length > 1,
      touch = stage.names.b === "Blue";
    shape(c, can ? "#1f3257" : "#1c3832", 4, () => c.roundRect(x - 102, y - 24, 204, 48, 14), can ? gold : ink);
    this.cast.prop(c, "coins", x - 76, y - 2, 36);
    lettering(c, "RAISE +3", x - 4, y + 1, 19, can ? gold : "#a8bfb5", { rim: 0.14 });
    shape(c, blue, 3, () => c.arc(x + 80, y, 13, 0, 7));
    if (!touch) lettering(c, stage.names.b, x + 80, y + 1, 16, paper, { rim: 0.14 });
  }

  private cel(s: Side): CelName {
    const { bout } = this,
      since = this.now - this.actedAt[s];
    if (bout.verdict) return bout.verdict.winner === s ? "win" : "hurt";
    if (bout.phase === "take") return bout.winner === null ? "guard" : this.act[s];
    if (since < 0.42) return this.act[s];
    if (bout.phase === "slam") return "coil";
    if (bout.phase === "choose" && !bout.ready[s]) return s ? "brace" : Cast.loop(idleLoop, this.now, 4.5);
    return Cast.loop(idleLoop, this.now + s * 0.5, 4.5);
  }

  draw() {
    const { stage, bout, g } = this,
      c = stage.pen,
      front = tavern(c, stage, this.cast, edge, "#2c6657", "#d9a441");
    for (const s of [0, 1] as const) {
      let x: number = g.x[s];
      if (bout.freeze > 0 && bout.winner === other(s)) x += Math.sin(this.now * 130) * 6;
      sitter(c, this.cast, this.players[s], s, this.cel(s), x, g.foot, g.tall, { squash: this.squash[s] });
    }
    front();
    this.count();
    this.table();
    this.treasure();
    this.raiseChip();
    this.hand();
    this.fx.draw(c);
  }
  hud(): Hud {
    const { phase, ready, trick, clock, raises, score, pot } = this.bout;
    let hint: string | undefined;
    if (phase === "choose" && !ready[0]) {
      if (trick === 0) hint = "Higher card takes it. Press {A}";
      else if (trick === 1) hint = "Each card plays once";
      else if (trick === 2 && raises[0]) hint = "Press {B} to raise +3 once";
      else if (pot.length > 1) hint = "The tie rides on this";
    }
    return {
      goal: 99, middle: phase === "choose" ? String(Math.max(0, Math.ceil(clock))) : "", hint,
      meters: [[{ label: "Gold", value: score[0] / 18, tone: gold }], [{ label: "Gold", value: score[1] / 18, tone: gold }]],
    };
  }
}

export default kit<Cards>({
  make: (o) => new Cards(o),
  mind: (b, side, skill, temper, seed) => new CardsMind(b, side, skill, temper, seed),
  Scene: CardsScene,
});
