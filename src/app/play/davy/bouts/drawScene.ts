import { backdrop } from "../core/backdrop";
import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { Cast, CelName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { ease, gold, ink, lettering, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Draw, DrawMind, duel } from "./draw";
import { kit } from "./roster";

const floor = 430,
  tall = 206,
  apart = 172,
  eye = floor - 128;

export class DrawScene extends Scene<Draw> {
  private squash = [1, 1];
  private closed = 0;
  private near = 0;
  private bang = 0;
  /** Seconds of the inked freeze-frame left, and who cut whom. */
  private still = 0;
  private forfeit = false;
  private leaf = { x: -500, y: 0 };
  private beat = 0;
  /** Reaction times, kept on screen into the next stare. */
  private times: { text: string; best: boolean }[] | null = null;
  private timesAt = 0;

  focus() {
    const upright = this.stage.w < this.stage.h,
      w = mix(upright ? 610 : 700, upright ? 560 : 560, this.near);
    const h = mix(350, 300, this.near);
    return { x: -w / 2, y: floor + 48 - h, w, h };
  }
  spot(side: Side) {
    if (this.still > 0) return { x: 0, y: floor - 110 };
    return { x: -this.home(side) * 0.82, y: floor - 110 };
  }
  private home(side: Side) {
    return side ? apart : -apart;
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this,
      s = c.side ?? 0;
    switch (c.kind) {
      case "hush": sound.play("gasp"); break;
      case "round": sound.play("count", 0.6, 1 + 0.08 * (c.power ?? 1)); break;
      case "signal":
        this.bang = 0.55;
        sound.play("cannon");
        sound.play("ready");
        stage.shake(0.22);
        break;
      case "decoy":
        sound.play(c.text === "pearl" ? "ready" : "pick", 0.6, c.text === "gull" ? 0.8 : 1.1);
        fx.puff(0, eye, 5, 12, 120, "#eaf6ff", "#9cc6e4");
        break;
      case "twitch":
        sound.play("swing", 0.7, 1.25);
        sound.play("step");
        this.squash[s] = 0.86;
        fx.puff(this.home(s), floor, 3, 10, 100, "#fff0c4", "#dcb878");
        break;
      case "draw": sound.play("swing", 1); break;
      case "late": sound.play("tick"); this.clockUp(); break;
      case "foul":
        sound.play("bad");
        fx.word("TOO EARLY!", this.home(s) * 0.75, floor - tall - 28, 34, red, 0.9);
        this.squash[s] = 1.12;
        fx.puff(this.home(s) * 0.7, floor, 6, 12, 150, "#fff0c4", "#dcb878");
        stage.shake(0.2);
        break;
      case "asleep": fx.word("NOBODY MOVED", 0, eye - 90, 34); break;
      case "clash":
        sound.play("parry");
        this.impact("heavy", 0, eye);
        fx.shards(0, eye, 18, 520, gold);
        fx.word("DEAD HEAT!", 0, eye - 104, 44, gold, 0.8);
        this.clockUp();
        break;
      case "cut":
        this.forfeit = c.text === "forfeit";
        this.still = (c.power ?? 0) >= 1 ? 0.42 : 0.3;
        sound.play("slam", 1, 1.15);
        sound.play("parry");
        sound.duck(0.8);
        stage.shake(0.55);
        if (!this.forfeit) this.clockUp();
        break;
    }
  }
  private clockUp() {
    const [a, b] = this.bout.men;
    const text = (t: number | null) => (t === null ? "---" : `${Math.round((t - duel.blade) * 1000)} ms`);
    this.times = [a, b].map((m, i) => ({ text: text(m.took), best: (m.took ?? 9) < ([b, a][i].took ?? 9) }));
    this.timesAt = this.now;
  }

  step(dt: number) {
    super.step(dt);
    const { bout, sound } = this,
      hush = bout.phase === "hush";
    this.near = ease(this.near, hush ? sat(bout.t / 3.2) : 0, hush ? 3 : 9, dt);
    this.closed = ease(this.closed, bout.phase === "stare" || hush ? 1 : 0, 8, dt);
    this.bang -= dt;
    this.still -= dt;
    sound.heat = hush ? 0 : 0.45;
    if (this.times && this.now - this.timesAt > 1.9) this.times = null;
    // Two heartbeats that crowd together: the wait is the game.
    if (hush && (this.beat -= dt) <= 0) {
      this.beat = mix(0.92, 0.5, sat(bout.t / 3.5));
      sound.play("thud", 0.4, 0.7);
    }
    this.leaf.x += dt * (hush ? 120 : 60);
    if (this.leaf.x > 560) this.leaf.x = -560 - Math.random() * 500;
    for (const s of [0, 1] as const) this.squash[s] = ease(this.squash[s], 1, 13, dt);
  }

  private pirate(s: Side) {
    const { bout } = this,
      c = this.stage.pen,
      m = bout.men[s],
      face = s ? -1 : 1;
    let x = this.home(s),
      cel: CelName = Cast.loop(idleLoop, this.now + s * 0.5, 4.5),
      look = face,
      lift = 0,
      turn = 0;
    if (bout.phase === "slash") {
      // They have already passed each other. Nobody moves for a breath, then one of them drops.
      const t = bout.t;
      if (m.act === "win") {
        x = -x * 0.82;
        cel = t < 0.62 ? "follow" : "win";
      } else {
        x = -x * 0.62;
        const fall = sat((t - 0.42) / 0.26);
        cel = t < 0.5 ? "hurt" : t < 0.66 ? "hurt" : "down";
        turn = -face * 0.5 * fall * (t < 0.66 ? 1 : 0);
        lift = Math.sin(fall * Math.PI) * 26;
      }
    } else if (bout.phase === "clash") {
      const k = sat(bout.t / 0.3);
      x = mix(face * -62, x, k * k);
      cel = bout.t < 0.12 ? "strike" : k < 1 ? "guard" : "coil";
    } else if (m.act === "foul") {
      x += face * 46 * Math.sin(sat(m.t / 0.9) * Math.PI);
      cel = m.t < 0.16 ? "strike" : m.t < 0.55 ? "follow" : "crouch";
      turn = m.t < 0.5 ? face * 0.12 : 0;
    } else if (m.act === "twitch") {
      const k = m.t / duel.twitch;
      // For two drawings it is exactly a real draw. That is what makes it a fake.
      cel = m.t < 0.075 ? "strike" : k < 0.75 ? "windup" : "coil";
      x += face * 40 * Math.sin(sat(k) * Math.PI);
    } else if (m.act === "draw") {
      cel = "strike";
      x += face * 60 * sat(m.t / 0.05);
    } else if (bout.phase === "hush" || bout.phase === "signal") {
      cel = "coil";
      x += Math.sin(this.now * 60 + s) * 0.9 * sat((bout.t - 1) / 2);
    }
    const breathe = cel === "coil" ? 1 + 0.018 * Math.sin(this.now * 3.4 + s * 2) : 1,
      h = this.squash[s] * breathe;
    shape(c, "#7a5a2c4d", 0, () => c.ellipse(x, floor + 3, 58 - lift * 0.4, 10, 0, 0, 7));
    this.cast.draw(c, this.players[s], cel, x, floor - lift, tall, { face: look, sx: 1 / h, sy: h, turn });
    if (bout.phase !== "slash") for (let i = 0; i < m.strikes; i++) this.cross(x + (i * 34 - (m.strikes - 1) * 17), floor + 30);
  }
  private cross(x: number, y: number) {
    const c = this.stage.pen;
    for (const [w, tone] of [[13, ink], [7, red]] as const) {
      c.beginPath();
      c.moveTo(x - 9, y - 7);
      c.lineTo(x + 9, y + 7);
      c.moveTo(x + 9, y - 7);
      c.lineTo(x - 9, y + 7);
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.stroke();
    }
  }
  /** The cut itself: two flat silhouettes and one line of light. */
  private frozen() {
    const { stage } = this,
      c = stage.pen,
      w = this.bout.winner,
      l = other(w),
      way = w ? -1 : 1;
    c.fillStyle = "#d8322f";
    c.fillRect(stage.left, stage.top, stage.right - stage.left, stage.bottom - stage.top);
    shape(c, "#ff6a4a", 0, () => c.arc(0, eye, 190, 0, 7));
    c.fillStyle = "#7c1524";
    c.fillRect(stage.left, floor + 2, stage.right - stage.left, stage.bottom - floor);
    this.cast.draw(c, this.players[l], "hurt", this.home(w) * 0.5, floor, tall, { face: -way, tone: ink });
    this.cast.draw(c, this.players[w], "strike", this.home(l) * 0.72, floor, tall, { face: way, tone: ink });
    const k = sat(1 - this.still / 0.3),
      thick = mix(17, 5, k),
      far = stage.right - stage.left;
    shape(c, paper, 0, () => poly(c, [[-far, eye + way * 46], [0, eye - thick], [far, eye - way * 46], [0, eye + thick]]));
  }
  private popup() {
    const { bout } = this,
      c = this.stage.pen;
    if (this.bang > 0 && bout.phase !== "slash") {
      const age = 0.55 - this.bang,
        size = age < 0.05 ? mix(0.75, 1.15, age / 0.05) : age < 0.4 ? 1 : sat(this.bang / 0.15);
      c.save();
      c.translate(0, eye);
      c.scale(size, size);
      for (const [r, tone, line] of [[112, "#ff8a1f", 6], [84, gold, 0]] as const)
        shape(c, tone, line, () => {
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2 + 0.06,
              d = i % 2 ? r * 0.64 : r * (0.9 + 0.16 * ((i * 5) % 4) / 3);
            if (i) c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
            else c.moveTo(Math.cos(a) * d, Math.sin(a) * d);
          }
          c.closePath();
        });
      lettering(c, "!", 0, 4, 104, paper, { rim: 0.16 });
      c.restore();
    } else if (bout.decoy && bout.phase === "hush") {
      const age = bout.time - bout.decoy.at;
      if (age > 0.75) return;
      const size = age < 0.07 ? age / 0.07 : age < 0.55 ? 1 : sat((0.75 - age) / 0.2);
      c.save();
      c.translate(0, eye);
      c.scale(size, size);
      shape(c, "#8fc3e8", 5, () => c.arc(0, 0, 62, 0, 7));
      shape(c, "#dff1fb", 0, () => c.arc(-4, -5, 50, 0, 7));
      this.cast.prop(c, bout.decoy.kind, 0, 0, bout.decoy.kind === "pearl" ? 62 : 96, { turn: 0.1 * Math.sin(this.now * 30) });
      c.restore();
    }
  }
  /** Symmetric cinema bars creep smoothly in from the free viewport edges during the hush. */
  private bars() {
    const { stage } = this,
      c = stage.pen,
      tension = this.bout.phase === "hush" ? sat(this.bout.t / 3.4) : 0,
      barH = this.closed * (14 + 26 * tension);
    if (barH < 0.5) return;
    const topEdge = stage.y + (stage.inset.top - stage.h / 2) / stage.scale,
      botEdge = stage.y + (stage.h / 2 - stage.inset.bottom) / stage.scale;
    c.fillStyle = ink;
    c.fillRect(stage.left, topEdge - 2, stage.right - stage.left, barH + 2);
    c.fillRect(stage.left, botEdge - barH, stage.right - stage.left, barH + (stage.bottom - botEdge) + 2);
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    if (this.still > 0 && bout.phase === "slash") {
      if (!stage.calm) return this.frozen();
    }
    backdrop(c, stage, this.cast, "beach", floor - 40, 1130, 0, 0.7);
    // One leaf on the wind. The only thing moving in the hush.
    const lx = this.leaf.x,
      ly = floor - 74 + Math.sin(lx * 0.021) * 30;
    c.save();
    c.translate(lx, ly);
    c.rotate(Math.sin(lx * 0.03) * 1.2);
    shape(c, "#4fae4a", 3, () => {
      c.moveTo(-17, 0);
      c.quadraticCurveTo(0, -12, 18, 0);
      c.quadraticCurveTo(0, 9, -17, 0);
    });
    c.restore();
    const front: Side = bout.phase === "slash" ? bout.winner : 0;
    this.pirate(other(front));
    this.pirate(front);
    this.popup();
    this.bars();
    this.fx.draw(c);
    if (this.times) {
      const age = this.now - this.timesAt,
        pop = age < 0.1 ? 0.6 + age * 5 : age > 1.7 ? sat((1.9 - age) / 0.2) : 1,
        big = stage.w < stage.h ? 1.15 : 1,
        safeTop = stage.y + (stage.inset.top + 30 - stage.h / 2) / stage.scale,
        ty = Math.max(safeTop, floor - tall - 34);
      if (pop > 0.02)
        this.times.forEach((t, s) => {
          const m = bout.men[s];
          const tx = bout.phase === "slash" ? -this.home(s as Side) * (m.act === "win" ? 0.82 : 0.62) : (s ? 1 : -1) * 138;
          lettering(c, t.text, tx, ty, 34 * pop * big * (t.best ? 1.15 : 0.9), t.best ? gold : paper);
        });
    }
    if (bout.phase === "stare" && bout.live && bout.round > 1 && !this.times)
      lettering(c, bout.score[0] === 2 && bout.score[1] === 2 ? "LAST DRAW" : "ROUND " + bout.round, 0, eye - 60, 44, paper);
  }
  hud(): Hud {
    const { bout } = this,
      [a, b] = bout.men;
    const nerve = (n: number) => [{ label: "Fakes", value: n / duel.nerve, tone: "#4bb8ff" }];
    const hint =
      bout.phase === "hush" && bout.round < 3
        ? bout.decoy && bout.time - bout.decoy.at < 0.8
          ? "Decoy! Wait for the gold burst."
          : bout.round === 1
            ? "Wait for gold, then press {A}."
            : "Wait for gold ({A}). Press {B} to fake."
        : bout.phase === "foul"
          ? "Two fouls lose the round."
          : undefined;
    return { goal: duel.wins, meters: [nerve(a.nerve), nerve(b.nerve)], middle: "", hint };
  }
}

export default kit<Draw>({
  make: (o) => new Draw(o),
  mind: (b, side, skill, temper, seed) => new DrawMind(b, side, skill, temper, seed),
  Scene: DrawScene,
});
