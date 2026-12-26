import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { ease, gold, ink, lettering, mix, paper, poly, red, sat, shape, blue } from "../core/stage";
import { nudgeMark, tallScreen } from "./parlour";
import { kit } from "./roster";
import { Shells, ShellsMind, cups, pairs } from "./shells";

const ground = 474,
  top = 356;
const tints = [red, "#2f8df5"] as const;

export class ShellsScene extends Scene<Shells> {
  private squash = [1, 1];
  private actedAt = [-9, -9];
  private act: [CelName, CelName] = ["reach", "reach"];
  /** Height each slot's cup is raised, 0 to 1. */
  private raise = [0, 0, 0];
  private thump = [0, 0, 0];
  private hand = 0;
  private glow = 0;

  private get g() {
    return tallScreen(this.stage) ? { w: 690, gap: 120, cup: 112, x: [252, 708], tall: 270, half: 188 } : { w: 960, gap: 146, cup: 132, x: [136, 824], tall: 296, half: 236 };
  }
  focus() {
    const { w } = this.g;
    // Sideways phones: a wide stick sits over the lower left, so leave it some room.
    const thumb = this.stage.inset.left && this.stage.h < 460 ? 130 : 0;
    return { x: 480 - w / 2 - thumb, y: 38, w: w + thumb, h: 486 };
  }
  spot(side: Side) {
    return { x: this.g.x[side], y: ground - 130 };
  }
  private does(side: Side, cel: CelName, squash = 1.06) {
    this.act[side] = cel;
    this.actedAt[side] = this.now;
    this.squash[side] = squash;
  }
  private slot(i: number) {
    return 480 + (i - 1) * this.g.gap;
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this,
      s = c.side ?? 0,
      power = c.power ?? 0;
    switch (c.kind) {
      case "show": sound.play("pick"); break;
      case "shuffle": sound.play("wood", 0.8); this.does(s, "crouch"); break;
      case "swap":
      case "fake":
        sound.play("row", 0.4 + power * 0.5, 0.9 + power * 0.9);
        this.hand ^= 1;
        this.does(s, this.hand ? "reach" : "ram", 1.03);
        break;
      case "land": {
        sound.play("wood", 0.35 + power * 0.5, 0.9 + power * 0.9);
        for (const i of pairs[c.x!]) {
          this.thump[i] = 1;
          fx.puff(this.slot(i), top + 6, 2, 9, 80);
        }
        this.glow = 1;
        break;
      }
      case "fumble":
        sound.play("bad");
        fx.word("SLIPPED!", this.slot(c.x!), top - 190, 34, "#ffb648", 0.8);
        break;
      case "stop":
        sound.play("whistle");
        sound.duck(0.6);
        this.does(s, "strike", 0.92);
        fx.word("STOP!", 480, 150, 76, red, 0.9);
        stage.shake(0.3);
        break;
      case "guess": sound.play("ready"); break;
      case "point": sound.play("tick", 0.5, 1.2); break;
      case "hurry": sound.play("count", 0.5); break;
      case "pick": {
        const found = c.text === "found",
          x = this.slot(c.x!);
        this.does(s, found ? "win" : "hurt", found ? 1.1 : 0.92);
        this.does(other(s), found ? "hurt" : "win", found ? 0.92 : 1.1);
        sound.play(found ? "coin" : "thud", 0.9);
        sound.play((found ? s : other(s)) === 0 ? "point" : "bad");
        fx.word(found ? "FOUND IT!" : "EMPTY!", 480, 150, 64, found ? gold : paper, 1.2);
        if (found) {
          fx.star(x, top - 18, 74, paper, gold);
          fx.confetti(x, top - 60, 14);
        } else fx.puff(x, top - 14, 8, 15, 140);
        stage.shake(0.3);
        stage.kick(0.04);
        if (bout.verdict) this.impact("final", this.g.x[other(bout.verdict.winner)], ground - 130);
        break;
      }
      case "switch": sound.play("step"); break;
      case "verdict": sound.play("cheer", 1); break;
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout } = this,
      at = bout.where(0);
    this.glow = ease(this.glow, 0, 8, dt);
    for (const s of [0, 1]) this.squash[s] = ease(this.squash[s], 1, 10, dt);
    for (const i of [0, 1, 2]) {
      this.thump[i] = ease(this.thump[i], 0, 14, dt);
      let up = 0;
      if (bout.phase === "show" && i === at && bout.wait > 0.24) up = 1;
      if (bout.phase === "reveal" && (i === bout.picked || (i === at && bout.wait < cups.reveal - 0.38))) up = 1;
      if (bout.tipped > 0.12 && i === at) up = 0.42;
      this.raise[i] = ease(this.raise[i], up, 15, dt);
    }
  }

  private cel(s: Side): CelName {
    const { bout } = this,
      since = this.now - this.actedAt[s];
    if (bout.verdict) return bout.verdict.winner === s ? "win" : since < 1.4 ? "hurt" : "down";
    if (bout.phase === "reveal") return this.act[s];
    if (since < 0.34) return this.act[s];
    if (bout.phase === "shuffle") return s === bout.shuffler ? "crouch" : "brace";
    if (bout.phase === "guess") return s === bout.guesser ? (bout.wait < 1.4 ? "coil" : "brace") : Cast.loop(idleLoop, this.now, 5);
    return Cast.loop(idleLoop, this.now + s * 0.5, 5);
  }

  private stall() {
    const { pen: c } = this.stage,
      { half } = this.g;
    shape(c, "#0c10244d", 0, () => c.ellipse(480, ground + 16, half + 26, 13, 0, 0, 7));
    for (const k of [-1, 1]) shape(c, "#7b4729", 4.5, () => c.rect(480 + k * (half - 26) - 9, top + 20, 18, ground - top - 4));
    // Top seen a little from above, so passing cups have somewhere to go.
    shape(c, "#c9814a", 5, () => poly(c, [[480 - half + 26, top - 34], [480 + half - 26, top - 34], [480 + half, top + 26], [480 - half, top + 26]]));
    shape(c, "#dd9c63", 0, () => poly(c, [[480 - half + 30, top - 31], [480 + half - 30, top - 31], [480 + half - 21, top - 14], [480 - half + 21, top - 14]]));
    shape(c, "#8d5230", 5, () => c.rect(480 - half, top + 26, half * 2, 14));
    const n = 8,
      w = (half * 2) / n;
    for (let i = 0; i < n; i++) shape(c, i % 2 ? paper : tints[this.bout.shuffler], 4.5, () => {
      const x = 480 - half + i * w;
      c.moveTo(x, top + 40);
      c.lineTo(x + w, top + 40);
      c.lineTo(x + w, top + 66);
      c.quadraticCurveTo(x + w / 2, top + 88, x, top + 66);
      c.closePath();
    });
  }

  private cupsOnTable() {
    const { pen: c } = this.stage,
      { bout, g } = this,
      m = bout.move,
      pearl = bout.where(0);
    const spots = [0, 1, 2].map((i) => ({ i, x: this.slot(i), y: 0, size: 1, lean: 0 }));
    if (m) {
      const [a, b] = pairs[m.pair],
        k = sat(m.t / m.for);
      // A fake starts exactly like the real thing and turns back halfway.
      const far = m.fake ? Math.sin(k * Math.PI) * 0.46 : k * k * (3 - 2 * k),
        swing = m.fake ? Math.sin(k * Math.PI) * 0.8 : Math.sin(k * Math.PI);
      const span = this.slot(b) - this.slot(a);
      Object.assign(spots[a], { x: this.slot(a) + span * far, y: swing * 25, size: 1 + swing * 0.07, lean: swing * 0.13 });
      Object.assign(spots[b], { x: this.slot(b) - span * far, y: -swing * 23, size: 1 - swing * 0.08, lean: -swing * 0.13 });
    }
    // Pearl first, so it peeks out from beneath the lifted cup.
    if (pearl !== null && this.raise[pearl] > 0.08) {
      shape(c, "#0c10244d", 0, () => c.ellipse(spots[pearl].x, top + 10, 22, 6, 0, 0, 7));
      this.cast.prop(c, "pearl", spots[pearl].x, top - 10, 40);
    }
    for (const at of [...spots].sort((p, q) => p.y - q.y)) {
      const lift = this.raise[at.i],
        pressed = 1 - this.thump[at.i] * 0.1;
      const size = g.cup * at.size,
        y = top - size * 0.36 + at.y - lift * 96;
      if (lift < 0.5) shape(c, "#0c10244d", 0, () => c.ellipse(at.x, top + 10 + at.y, size * 0.44, 10, 0, 0, 7));
      this.cast.prop(c, "cup", at.x, y + (1 - pressed) * size * 0.4, size, { turn: at.lean + lift * 0.35, sx: 1 / pressed, sy: pressed });
      // Only the hand that moves it knows, so only you see this mark, and only on your shuffle.
      if (!bout.shuffler && at.i === pearl && (bout.phase === "shuffle" || bout.phase === "guess") && !bout.tipped) {
        const py = y - size * 0.72 + Math.sin(this.now * 5) * 3;
        shape(c, paper, 3.5, () => c.arc(at.x, py, 11, 0, 7));
        shape(c, "#c9d3f0", 0, () => c.arc(at.x + 2, py + 3, 6, 0, 7));
      }
    }
  }

  private controls() {
    const { pen: c } = this.stage,
      { bout, g } = this,
      m = bout.move;
    if (bout.phase === "guess") {
      const x = this.slot(bout.cursor),
        y = top - g.cup * 1.05 - Math.abs(Math.sin(this.now * 7)) * 9;
      nudgeMark(c, x, y, 24, Math.PI / 2, bout.guesser ? "#5fb0ff" : gold);
      return;
    }
    if (bout.phase !== "shuffle") return;
    if (bout.chain > 1) lettering(c, "×" + bout.chain, 480, 128, 44 + Math.min(8, bout.chain) * 4 + this.glow * 9, bout.shuffler ? "#9fd0ff" : gold, { tilt: -0.05 });
    if (bout.shuffler) return;
    // Double-headed arc over the two cups currently aimed for the next swap.
    const [a, b] = pairs[bout.pair(0)],
      xa = this.slot(a),
      xb = this.slot(b),
      mid = (xa + xb) / 2,
      y0 = top - g.cup * 1.06,
      lift = (b - a === 2 ? 56 : 38) + Math.sin(this.now * 7) * 3;
    for (const [w, tone] of [[11, ink], [5.5, gold]] as const) {
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.beginPath();
      c.moveTo(xa, y0);
      c.quadraticCurveTo(mid, y0 - lift, xb, y0);
      c.stroke();
    }
    for (const [px, dir] of [[xa, 1], [xb, -1]] as const) {
      const ang = dir > 0 ? Math.PI * 0.62 : Math.PI * 0.38;
      shape(c, gold, 3.5, () => poly(c, [
        [px, y0 + 8],
        [px + Math.cos(ang - 0.55) * 16, y0 + 8 - Math.sin(ang - 0.55) * 16],
        [px + Math.cos(ang + 0.55) * 16, y0 + 8 - Math.sin(ang + 0.55) * 16],
      ]));
    }
    // Landing bar: press while the bead is in the gold.
    const w = 236,
      y = top + 112,
      x = 480 - w / 2;
    const zone = m ? sat(cups.beat / m.for) : 0.3,
      k = m ? sat(m.t / m.for) : 1;
    const hot = !m ? bout.since < cups.beat : k > 1 - zone;
    shape(c, ink, 0, () => c.roundRect(x - 6, y - 14, w + 12, 28, 14));
    shape(c, "#39406a", 0, () => c.roundRect(x, y - 8, w, 16, 8));
    shape(c, hot ? gold : "#c98f22", 0, () => c.roundRect(x + w * (1 - zone), y - 8, w * zone, 16, 8));
    shape(c, hot ? paper : "#ffb648", 3.5, () => c.arc(x + w * k, y, hot ? 13 : 10, 0, 7));
  }

  private person(s: Side) {
    const { pen: c } = this.stage,
      { bout, g } = this;
    let x: number = g.x[s];
    if (bout.freeze > 0 && bout.phase === "reveal" && this.act[s] === "hurt") x += Math.sin(this.now * 130) * 6;
    // Following the cups with the whole head: a watcher leans after the action.
    const lean = bout.phase === "shuffle" && s === bout.guesser && bout.move ? Math.sin(this.now * 5) * 0.018 : 0;
    const h = this.squash[s];
    shape(c, "#0c10244d", 0, () => c.ellipse(g.x[s], ground + 15, 78, 12, 0, 0, 7));
    this.cast.draw(c, this.players[s], this.cel(s), x, ground + 12, g.tall, { face: s ? -1 : 1, sx: 1 / h, sy: h, turn: lean });
    // The one stop each side may call, planted beside them until it is spent.
    const px = g.x[s] + (s ? 1 : -1) * (tallScreen(this.stage) ? 62 : 96),
      py = ground - 74;
    // Put away while it is their own turn to shuffle: the same button fakes a swap then.
    if (bout.stops[s] && !(bout.phase === "shuffle" && bout.guesser !== s)) {
      const ready = bout.phase === "shuffle" && bout.guesser === s && bout.best > 0,
        bob = ready ? Math.abs(Math.sin(this.now * 8)) * 7 : 0,
        sy = py - bob;
      shape(c, "#8a5632", 3.5, () => c.rect(px - 4, sy, 8, ground + 18 - sy));
      if (ready) {
        shape(c, gold, 4, () => {
          for (let i = 0; i < 8; i++) c.lineTo(px + Math.cos((i + 0.5) * Math.PI / 4) * 37, sy + Math.sin((i + 0.5) * Math.PI / 4) * 37);
          c.closePath();
        });
      }
      shape(c, red, 4, () => {
        for (let i = 0; i < 8; i++) c.lineTo(px + Math.cos((i + 0.5) * Math.PI / 4) * 31, sy + Math.sin((i + 0.5) * Math.PI / 4) * 31);
        c.closePath();
      });
      lettering(c, "STOP", px, sy, 18, paper, { rim: 0 });
      if (!s) {
        const touch = this.stage.names.b === "Blue";
        shape(c, blue, 3.5, () => c.arc(px, sy + 40, 14, 0, 7));
        if (!touch) lettering(c, this.stage.names.b, px, sy + 41, 17, paper, { rim: 0.14 });
      }
    } else {
      // Snapped post stump shows the one-shot stop has been spent.
      shape(c, "#6b4126", 3, () => poly(c, [[px - 4, ground + 16], [px - 4, ground - 10], [px + 4, ground - 4], [px + 4, ground + 16]]));
    }
  }

  draw() {
    const { stage } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "harbour", ground - 26, tallScreen(stage) ? 1240 : 1180, 480, 0.85);
    this.person(0);
    this.person(1);
    this.stall();
    this.cupsOnTable();
    this.controls();
    this.fx.draw(c);
  }
  hud(): Hud {
    const { phase, shuffler, clock, wait, round, stops } = this.bout;
    let hint: string | undefined;
    if (phase === "show" || phase === "between") hint = shuffler ? "Follow the pearl" : "Your turn to shuffle";
    else if (phase === "shuffle") {
      if (!shuffler) hint = round < 3 ? "Steer a pair. Press {A} as cups land ({B}: fake)" : undefined;
      else if (round < 3 && stops[0]) hint = "Press {B} to call stop once";
    } else if (phase === "guess" && !shuffler) hint = undefined;
    else if (phase === "guess") hint = "Which cup? Press {A}";
    return {
      goal: cups.goal, meters: [[], []], hint,
      middle: phase === "shuffle" ? String(Math.max(0, Math.ceil(clock))) : phase === "guess" ? String(Math.max(0, Math.ceil(wait))) : "",
    };
  }
}

export default kit<Shells>({
  make: (o) => new Shells(o),
  mind: (b, side, skill, temper, seed) => new ShellsMind(b, side, skill, temper, seed),
  Scene: ShellsScene,
});
