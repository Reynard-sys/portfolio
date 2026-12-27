import type { Cue, Side } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, blue, ease, gold, ink, lettering, mix, paper, poly, red, sat, shape, wave } from "../core/stage";
import { Dig, DigMind, Heat, cellAt, middle, sand, squash } from "./dig";
import { kit } from "./roster";

const wide = sand.cols * sand.cw,
  deep = sand.rows * sand.ch,
  tall = 132;
/** Colour, name and mark for each reading, so it never rests on colour alone. */
const reading = [
  { word: "COLD", main: "#3f9be0", dark: "#1f5f9f" },
  { word: "WARM", main: "#ff9f2e", dark: "#b85f12" },
  { word: "HOT!", main: "#fa4035", dark: "#96202c" },
  { word: "", main: "#5b3a2a", dark: "#38231c" },
] as const;

export class DigScene extends Scene<Dig> {
  private stride = [0, 0];
  private feet = [0, 0];
  private face = [1, -1];
  private squash = [1, 1];
  private flash = [0, 0];
  /** Holes as drawn: the old ones stay until the wave has covered them. */
  private shown = new Map<number, { heat: Heat; born: number }>();
  private wash = 9;
  private gull: { x: number; y: number; at: number } | null = null;
  private prize: { x: number; y: number; at: number; side: Side } | null = null;
  private scoop = [0, 0];
  private spread = [0, 0];

  focus() {
    return { x: -368, y: -128, w: 736, h: 446 };
  }
  spot(side: Side) {
    return { x: this.bout.men[side].x, y: this.bout.men[side].y - 70 };
  }

  cue(c: Cue) {
    const { sound, fx, stage, bout } = this,
      x = c.x ?? 0,
      y = c.y ?? 0,
      s = c.side ?? 0;
    switch (c.kind) {
      case "tide":
        this.prize = null;
        if (bout.round === 1) break;
        this.wash = 0;
        sound.play("splash", 1);
        break;
      case "hunt": sound.play("whistle", 0.6); break;
      case "dig": sound.play("row", 0.6); this.squash[s] = 0.9; break;
      case "haul": sound.play("heave", 0.6); this.squash[s] = 0.88; break;
      case "no": sound.play("bad", 0.2); break;
      case "brace": sound.play("step"); this.squash[s] = 0.84; break;
      case "bounce":
        sound.play("block", 0.8);
        this.impact("light", x, y - 55);
        fx.word("HELD!", x, y - tall - 14, 30, gold);
        break;
      case "shove": sound.play("dash"); fx.puff(x, y, 3, 9, 90); break;
      case "hit": {
        const heavy = c.power! > 0.5;
        sound.play(heavy ? "slam" : "slap", 0.8);
        this.impact(heavy ? "heavy" : "light", x, y - 55);
        const dir = Math.atan2(bout.men[s].vy, bout.men[s].vx || (s ? 1 : -1));
        fx.puff(x, y - 16, heavy ? 8 : 5, heavy ? 13 : 10, 150, "#fff0c4", "#d9a85c");
        fx.streaks(x, y - 54, heavy ? 6 : 3, dir, 46, gold);
        this.flash[s] = 0.08;
        this.squash[s] = 1.18;
        if (heavy) fx.word("OFF!", x, y - tall - 14, 34, gold);
        break;
      }
      case "hole": {
        const heat = c.power! * 2;
        this.shown.set(cellAt(x, y), { heat: heat as Heat, born: this.now });
        const r = reading[heat];
        fx.word(r.word, x, y - 34, heat === 2 ? 34 : 26, r.main, 0.8);
        fx.puff(x, y - 6, 5, 11, 110, "#fff0c4", "#d9a85c");
        sound.play("thud", 0.5);
        sound.play(heat === 2 ? "ready" : "tick", 0.6, [0.6, 0.9, 1.1][heat]);
        if (heat === 2) sound.play("gasp");
        if (c.text === "gull") {
          this.gull = { x, y, at: this.now };
          sound.play("bite", 0.6, 1.6);
        }
        break;
      }
      case "found":
        this.shown.set(cellAt(x, y), { heat: 3, born: this.now });
        sound.play("wood", 1, 0.7);
        sound.play("ready", 1);
        sound.play("gasp");
        fx.star(x, y - 28, 54, paper, gold);
        fx.ring(x, y - 28, 72, gold);
        fx.word("CHEST!", x, y - 158, 50, gold, 0.9);
        fx.puff(x, y - 6, 9, 14, 170, "#fff0c4", "#d9a85c");
        stage.shake(0.38);
        break;
      case "take":
        sound.play("coin", 1);
        sound.play("cheer", 0.8);
        this.impact("heavy", x, y - 40);
        fx.shards(x, y - 50, 16, 460, gold);
        this.prize = { x, y, at: this.now, side: s };
        break;
      case "verdict": fx.confetti(bout.men[s].x, bout.men[s].y - 120, 40); break;
    }
  }
  step(dt: number) {
    super.step(dt);
    const { bout, sound, fx } = this;
    this.wash += dt;
    if (this.wash > 0.62 && this.wash - dt <= 0.62) this.shown.clear();
    for (const s of [0, 1] as const) {
      const m = bout.men[s],
        gone = Math.hypot(m.x - this.feet[s], 0) + (m.moving ? sand.speed * 0.4 * dt * Math.abs(m.fy) : 0);
      this.feet[s] = m.x;
      if (m.moving && gone < 40) {
        const was = Math.floor(this.stride[s] / 4);
        this.stride[s] += this.cast.stride(this.players[s], tall, gone);
        if (Math.floor(this.stride[s] / 4) !== was) {
          sound.play("step");
        }
      }
      if (Math.abs(m.fx) > 0.2) this.face[s] = Math.sign(m.fx);
      this.squash[s] = ease(this.squash[s], 1, 12, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      // Each stroke of the shovel throws sand.
      if (m.act === "dig") {
        const n = Math.floor(m.t / 0.25);
        if (n !== this.scoop[s] && bout.freeze <= 0) {
          this.scoop[s] = n;
          sound.play("row", 0.7, 1 + n * 0.1);
          fx.shards(m.x + this.face[s] * 20, m.y - 8, 5, 260, "#f2cf8c", "#a8763b", -Math.PI / 2 - this.face[s] * 0.6, 1);
          this.squash[s] = 0.94;
        }
      } else this.scoop[s] = -1;
      if (m.act === "haul" && Math.floor(m.t / 0.26) !== Math.floor((m.t - dt) / 0.26)) sound.play("wood", 0.5, 0.8 + m.t * 0.5);
    }
    const [m0, m1] = bout.men,
      dx = m1.x - m0.x,
      dy = m1.y - m0.y;
    let push0 = 0,
      push1 = 0;
    if (Math.abs(dy) < 56 && Math.abs(dx) < 92) {
      const side = dx === 0 ? 1 : Math.sign(dx),
        need = (92 - Math.abs(dx)) * sat(1 - Math.abs(dy) / 68);
      if (m0.act === "haul" && m1.act !== "haul") push1 = side * need;
      else if (m1.act === "haul" && m0.act !== "haul") push0 = -side * need;
      else {
        push0 = -side * need * 0.5;
        push1 = side * need * 0.5;
      }
    }
    this.spread[0] = ease(this.spread[0], push0, 14, dt);
    this.spread[1] = ease(this.spread[1], push1, 14, dt);
    sound.heat = sat(0.25 + 0.14 * (bout.score[0] + bout.score[1]) + (bout.chest !== null ? 0.25 : 0));
  }

  private ground(c: Pen) {
    const { stage, bout } = this;
    c.fillStyle = "#fbe0a9";
    c.fillRect(stage.left, 60, stage.right - stage.left, stage.bottom - 60);
    for (let row = 0; row < sand.rows; row++) for (let col = 0; col < sand.cols; col++) {
      c.fillStyle = (row + col) % 2 ? "#f3cd86" : "#f9d997";
      c.fillRect(-wide / 2 + col * sand.cw, row * sand.ch, sand.cw + 0.5, sand.ch + 0.5);
    }
    // Rope round the digging ground.
    for (const [w, tone] of [[9, ink], [5, "#c98544"]] as const) {
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.strokeRect(-wide / 2, 0, wide, deep);
    }
    if (bout.phase === "hunt") for (const s of [1, 0] as const) {
      const m = bout.men[s];
      if (m.act !== "free" && m.act !== "dig") continue;
      const at = middle(m.act === "dig" ? m.cell : cellAt(m.x, m.y)),
        w = sand.cw / 2 - 4 - s * 5,
        h = sand.ch / 2 - 4 - s * 4;
      shape(c, null, s ? 3 : 4.5, () => {
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          c.moveTo(at.x + i * w, at.y + j * (h - 11));
          c.lineTo(at.x + i * w, at.y + j * h);
          c.lineTo(at.x + i * (w - 16), at.y + j * h);
        }
      }, s ? blue : red);
    }
  }
  private flame(c: Pen, x: number, y: number, s: number) {
    shape(c, "#fff3ac", 2.5, () => {
      c.moveTo(x, y - 11 * s);
      c.quadraticCurveTo(x + 9 * s, y - 1 * s, x + 6 * s, y + 5 * s);
      c.quadraticCurveTo(x, y + 11 * s, x - 6 * s, y + 5 * s);
      c.quadraticCurveTo(x - 9 * s, y, x - 3 * s, y - 4 * s);
      c.closePath();
    });
  }
  private hole(c: Pen, cell: number, heat: Heat, born: number) {
    const { x, y } = middle(cell),
      age = this.now - born,
      k = age < 0.16 ? mix(0.3, 1.15, age / 0.16) : mix(1.15, 1, sat((age - 0.16) / 0.12)),
      r = reading[heat];
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    shape(c, "#d9a65d", 3.5, () => c.ellipse(0, 2, 33, 21, 0, 0, 7));
    shape(c, r.dark, 3, () => c.ellipse(0, 1, 26, 15, 0, 0, 7));
    shape(c, r.main, 0, () => c.ellipse(0, 4, 21, 10, 0, 0, 7));
    if (heat === 0) shape(c, paper, 2.5, () => c.roundRect(-10, 1, 20, 6, 3));
    if (heat === 1) this.flame(c, 0, 2, 0.95);
    if (heat === 2) {
      this.flame(c, -9, 2, 1 + Math.sin(this.now * 9) * 0.06);
      this.flame(c, 9, 2, 1 - Math.sin(this.now * 9) * 0.06);
    }
    c.restore();
  }
  private chest(c: Pen) {
    const { bout } = this;
    if (bout.chest === null || bout.phase !== "hunt") return;
    const at = middle(bout.chest);
    let k = 0;
    for (const m of bout.men) if (m.act === "haul") k = Math.max(k, sat(m.t / sand.haul));
    const shake = k > 0 ? Math.sin(this.now * 50) * 2.5 : 0;
    c.save();
    c.beginPath();
    c.rect(at.x - 50, at.y - 110, 100, 116);
    c.clip();
    this.cast.prop(c, "chest", at.x + shake, at.y + 12 - k * 34, 62);
    c.restore();
    shape(c, "#d9a65d", 3, () => c.ellipse(at.x, at.y + 10, 30, 8, 0, 0, Math.PI));
  }
  /** Progress runs round the hole at their feet, on the sand, where the eyes already are. */
  private ring(c: Pen, x: number, y: number, k: number, tone: string) {
    for (const [w, t, e] of [[14, ink, 1], [7, "#fff0c4", 1], [7, tone, k]] as const) {
      c.lineWidth = w;
      c.strokeStyle = t;
      c.beginPath();
      c.ellipse(x, y, 50, 19, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e);
      c.stroke();
    }
  }
  private digger(s: Side) {
    const { pen: c } = this.stage,
      m = this.bout.men[s],
      face = this.face[s],
      won = this.bout.verdict?.winner;
    let cel: CelName = Cast.loop(idleLoop, this.now + s * 0.4, 5.5),
      mx = m.x + this.spread[s],
      x = mx,
      y = 0,
      turn = 0;
    const beat = (m.t % 0.25) / 0.25;
    if (won !== undefined && won !== s) cel = "down";
    else if (won === s || m.act === "win") { cel = "win"; y = -Math.abs(Math.sin(this.now * 9)) * 11; }
    else if (m.act === "dig") cel = beat < 0.45 ? "coil" : "follow";
    else if (m.act === "haul") { cel = Math.floor(m.t / 0.26) % 2 ? "crouch" : "brace"; x += Math.sin(this.now * 40) * 1.5; }
    else if (m.act === "shove") cel = m.t < sand.shove.wind ? "crouch" : "ram";
    else if (m.act === "miss") cel = "follow";
    else if (m.act === "brace") cel = "brace";
    else if (m.act === "stun") { cel = "hurt"; turn = Math.sin(m.t * 15) * 0.06; if (this.bout.freeze > 0) x += Math.sin(this.now * 130) * 6; }
    else if (m.moving) cel = runLoop[Math.floor(this.stride[s]) % 8];
    const h = this.squash[s];
    shape(c, "#0c10244d", 0, () => c.ellipse(mx, m.y + 2, 34, 8, 0, 0, 7));
    if (m.act === "dig" || m.act === "haul") this.ring(c, mx, m.y + 3, sat(m.t / (m.act === "dig" ? this.bout.digTime(s) : sand.haul)), m.act === "haul" ? gold : s ? blue : red);
    // Whose pirate is whose stays clear even when both are the same colour.
    else shape(c, null, 4, () => c.ellipse(mx, m.y + 2, 37, 10, 0, 0, 7), s ? blue : red);
    this.cast.draw(c, this.players[s], cel, x, m.y + y, tall, { stride: this.stride[s], face, sx: 1 / h, sy: h, turn, tone: this.flash[s] > 0 ? paper : undefined });
    if (m.act === "dig")
      this.cast.prop(c, "shovel", mx + face * mix(30, 40, beat), m.y - mix(46, 24, beat), 62, { face: -face, turn: face * mix(-0.9, 0.5, beat) });
    if (m.act === "stun") for (let i = 0; i < 3; i++) {
      const a = this.now * 7 + (i * Math.PI * 2) / 3;
      shape(c, gold, 2.5, () => c.ellipse(mx + Math.cos(a) * 26, m.y - tall - 2 + Math.sin(a) * 7, 5, 5, 0, 0, 7));
    }
    if (!s && this.bout.time > 0.7 && this.bout.time < 5 && m.act !== "dig") lettering(c, "YOU", mx, m.y - tall - 16, 22, paper);
  }
  /** The shoulder is down and the line is fixed: this is where they are about to go. Drawn over both, or the target would hide it. */
  private lunge(c: Pen, s: Side) {
    const m = this.bout.men[s];
    if (m.act !== "shove" || m.t >= sand.shove.wind) return;
    const long = 58 + 34 * sat(m.t / sand.shove.wind);
    c.save();
    c.translate(m.x + this.spread[s], m.y - 26);
    c.rotate(Math.atan2(m.fy * squash, m.fx));
    shape(c, s ? "#ff5a2b" : gold, 5, () => poly(c, [[26, -10], [long, -10], [long, -24], [long + 30, 0], [long, 24], [long, 10], [26, 10]]));
    c.restore();
  }
  private tide(c: Pen) {
    if (this.wash > 1.5) return;
    const { stage } = this,
      k = Math.sin(sat(this.wash / 1.45) * Math.PI),
      edge = mix(-50, deep + 60, k),
      t = this.now * 4;
    const edgeAt = (x: number, dy: number) => edge + dy + wave(t, x, 9, 190) + wave(-t * 0.7, x, 5, 83);
    const water = (dy: number, tone: string) => shape(c, tone, 0, () => {
      c.moveTo(stage.left, -36);
      c.lineTo(stage.right, -36);
      for (let x = stage.right; x >= stage.left; x -= 24) c.lineTo(x, Math.max(-36, edgeAt(x, dy)));
      c.closePath();
    });
    water(16, paper);
    water(0, "#35c8d8");
    water(-46, "#7ae3e6");
    water(-120, "#35c8d8");
    shape(c, null, 4, () => { for (let x = stage.left; x <= stage.right; x += 24) c.lineTo(x, edgeAt(x, 18)); });
  }
  /** Each crew's boat waits at the waterline and fills up as they win. */
  private boat(c: Pen, s: Side) {
    const x = (s ? 1 : -1) * 268,
      y = -62 + Math.sin(this.now * 1.6 + s * 2) * 2.5,
      flying = this.prize?.side === s && this.now - this.prize.at < sand.prize - 0.1 ? 1 : 0;
    c.save();
    c.beginPath();
    c.rect(x - 90, y - 110, 180, 118);
    c.clip();
    for (let i = 0; i < this.bout.score[s] - flying; i++) this.cast.prop(c, "chest", x + (i - 1) * 36, y - 34 - (i % 2) * 6, 50);
    c.restore();
    this.cast.prop(c, s ? "dinghyBlue" : "dinghyRed", x, y + 6, 150, { face: s ? -1 : 1, turn: Math.sin(this.now * 1.3 + s) * 0.03 });
  }
  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "beach", 34, 1300, 0, 0.9);
    this.boat(c, 0);
    this.boat(c, 1);
    this.ground(c);
    for (const [cell, h] of this.shown) this.hole(c, cell, h.heat, h.born);
    this.tide(c);
    const first: Side = bout.men[0].y <= bout.men[1].y ? 0 : 1,
      chestY = bout.chest === null ? -1 : middle(bout.chest).y + 8;
    let placed = false;
    for (const s of [first, first ? 0 : 1] as Side[]) {
      if (!placed && bout.men[s].y > chestY) { this.chest(c); placed = true; }
      this.digger(s);
    }
    if (!placed) this.chest(c);
    if (this.gull) {
      const age = this.now - this.gull.at,
        up = Math.max(0, age - 0.9);
      if (age > 2.2) this.gull = null;
      else this.cast.prop(c, "gull", this.gull.x + 22 + up * 200, this.gull.y - 26 - Math.abs(Math.sin(age * 12)) * 8 - up * up * 500, 54, { turn: Math.sin(age * 12) * 0.12 });
    }
    if (this.prize) {
      const m = bout.men[this.prize.side],
        mx = m.x + this.spread[this.prize.side],
        k = sat((this.now - this.prize.at) / 0.3),
        out = k * (2 - k),
        py = Math.max(-72, mix(this.prize.y - 20, m.y - tall - 44, out) - Math.sin(k * Math.PI) * 32);
      this.cast.prop(c, "chestOpen", mix(this.prize.x, mx, out), py, 84, { turn: Math.sin(this.now * 8) * 0.06 });
    }
    if (this.bout.phase === "hunt") for (const s of [0, 1] as const) this.lunge(c, s);
    this.fx.draw(c);
  }
  hud(): Hud {
    const { bout } = this,
      side = (s: Side) => [{ label: "Shove", value: 1 - bout.men[s].rest / sand.shove.rest, tone: gold }];
    return {
      goal: sand.wins,
      meters: [side(0), side(1)],
      middle: bout.time < sand.bell ? String(Math.ceil(sand.bell - bout.time)) : "!",
      hint: bout.chest !== null && bout.phase === "hunt" ? (bout.men[1].act === "haul" ? "Shove them off ({B})!" : bout.men[0].act === "haul" ? (bout.men[1].act === "shove" ? "Heels in ({B})!" : "Hold on!") : "Haul the chest ({A})!")
        : bout.time > sand.bell && !bout.verdict ? "Next lead wins."
        : bout.round === 1 && bout.phase === "hunt" ? (bout.holes.size ? "Two flames: right beside it. One: two away." : "Press {A} to dig for a reading.")
        : undefined,
    };
  }
}

export default kit<Dig>({
  make: (o) => new Dig(o),
  mind: (b, side, skill, temper, seed) => new DigMind(b, side, skill, temper, seed),
  Scene: DigScene,
});
