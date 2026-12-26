import { backdrop } from "../core/backdrop";
import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import type { CelName } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, lettering, paper, poly, puffPath, red, shape } from "../core/stage";
import { Beat, Drums, DrumsMind, war } from "./drums";
import { kit } from "./roster";

const tall = 212,
  floor = 440,
  middle = 360,
  /** The board: one bar of the beat, left to right. */
  board = { x: 74, y: 78, w: 572, h: 104 },
  cell = board.w / war.steps,
  tones = ["#ff5a4c", "#3aa2ff"] as const,
  darks = ["#a8242b", "#1d5fae"] as const,
  donTone = "#ff6b4a",
  kaTone = "#35c3d8";
const stepX = (i: number) => board.x + cell * (i + 0.5);
const laneY = board.y + board.h / 2;

export class DrumsScene extends Scene<Drums> {
  private squash = [1, 1];
  private skin = [0, 0];
  private pulse = 0;
  private flash = [0, 0];
  private sulk = [0, 0];
  /** How far each note has popped in, so a stroke lands on the board with weight. */
  private pop = Array.from({ length: war.steps }, () => 0);

  focus() {
    return { x: -4, y: 26, w: 728, h: 466 };
  }
  private at(side: Side) {
    return side ? 548 : 172;
  }
  private drumAt(side: Side) {
    return side ? 512 : 208;
  }
  spot(side: Side) {
    return { x: this.at(side) + (side ? -40 : 40), y: floor - 95 };
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this,
      s = c.side ?? 0,
      x = stepX(c.x ?? 0);
    switch (c.kind) {
      case "beat":
        // This bout is its own music. The house band would fight the beat.
        this.pulse = 1;
        if (c.power) sound.play(c.x === 0 ? "thud" : "tick", c.x === 0 ? 0.5 : 0.35, c.x === 0 ? 0.6 : 0.7);
        else sound.play("count", 0.4, 1 + (c.x ?? 0) * 0.25);
        break;
      case "don":
      case "ka": {
        const don = c.kind === "don";
        if (don) {
          sound.play("hit", 0.7, s ? 0.78 : 1);
          sound.play("thud", 1, s ? 0.8 : 1);
        } else sound.play("wood", 1, s ? 1.35 : 1.75);
        this.skin[s] = 1;
        this.squash[s] = don ? 0.86 : 0.93;
        fx.ring(this.drumAt(s) + (don ? 0 : s ? 52 : -52), floor - 74, don ? 40 : 26, don ? donTone : kaTone);
        break;
      }
      case "lead":
        this.pop.fill(0);
        if (!s) fx.word("YOUR LEAD", middle, 286, 40, tones[0], 0.75);
        break;
      case "echo":
        this.pop.fill(0);
        fx.word(s ? "THEIR ECHO" : "ECHO IT!", middle, 286, s ? 34 : 46, s ? tones[1] : gold, 0.75);
        break;
      case "note": this.pop[c.x ?? 0] = 1; break;
      case "match":
        this.pop[c.x ?? 0] = 1;
        if ((c.power ?? 0) > 0.8) fx.star(x, laneY, 34, paper, gold);
        break;
      case "fumble": fx.word("off beat", x, laneY - 74, 24, "#cfd8e6", 0.6); break;
      case "full": if (!s) sound.play("tick", 0.4, 0.5); break;
      case "slip":
        this.pop[c.x ?? 0] = 1;
        sound.play("bad", 0.7);
        fx.shards(x, laneY, 7, 260, red);
        this.flash[s] = 0.06;
        stage.shake(0.2);
        break;
      case "break": {
        const at = this.drumAt(s);
        sound.play("crack", 1);
        sound.play("slam", 0.8);
        this.impact("heavy", at, floor - 70);
        fx.shards(at, floor - 60, 16, 420, "#f3dcb0");
        fx.word(s ? "BROKEN!" : "BEAT LOST!", at, floor - 224, 48, s ? gold : red, 0.95);
        this.sulk[s] = 1.5;
        sound.play(s ? "cheer" : "gasp", 0.7);
        break;
      }
      case "flawless":
        sound.play("point");
        sound.play("cheer", 0.5);
        fx.word("PERFECT! +1 NOTE", middle, 286, 36, gold, 0.9);
        fx.confetti(this.drumAt(s), floor - 120, 16);
        break;
      case "held": sound.play("cheer", 0.2); fx.word("HELD", middle, 286, 34, paper, 0.6); break;
      case "shaky": sound.play("gasp"); fx.word("JUST HELD", middle, 286, 34, "#ffd9a0", 0.6); break;
      case "weak": sound.play("lose"); fx.word("NO BEAT, NO TURN", middle, 286, 32, "#cfd8e6", 0.9); break;
      case "sudden": sound.play("warn"); sound.heat = 1; fx.word("ONE SLIP BREAKS IT", middle, 294, 38, red, 1.3); break;
      case "verdict":
        sound.play("cheer", 1);
        fx.confetti(this.at(s), floor - 210, 60);
        break;
    }
    if (c.kind === "verdict") this.sulk[other(bout.verdict?.winner ?? 0)] = 99;
  }
  step(dt: number) {
    super.step(dt);
    this.pulse = ease(this.pulse, 0, 9, dt);
    this.pop = this.pop.map((p) => ease(p, 0, 9, dt));
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 15, dt);
      this.skin[s] = ease(this.skin[s], 0, 12, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      this.sulk[s] = Math.max(0, this.sulk[s] - dt);
    }
  }

  // --- The board

  private token(c: Pen, x: number, y: number, beat: Beat, size: number, dull = false) {
    const isTouch = this.stage.names.a === "Red";
    // Round for the skin, diamond for the rim: colour and shape match the device's buttons.
    if (beat === 1) {
      const fill = dull ? "#b9a98a" : isTouch ? red : donTone;
      shape(c, fill, 5, () => c.arc(x, y, 25 * size, 0, 7));
      if (!dull) shape(c, isTouch ? "#ff8c80" : "#ffa184", 0, () => c.ellipse(x - 7 * size, y - 8 * size, 9 * size, 6 * size, -0.6, 0, 7));
      if (isTouch) shape(c, paper, 0, () => c.arc(x, y, 8.5 * size, 0, 7));
    } else {
      const fill = dull ? "#b9a98a" : isTouch ? "#1f8ef1" : kaTone;
      shape(c, fill, 5, () => poly(c, [[x, y - 29 * size], [x + 29 * size, y], [x, y + 29 * size], [x - 29 * size, y]]));
      if (isTouch) shape(c, paper, 0, () => poly(c, [[x, y - 11 * size], [x + 11 * size, y], [x, y + 11 * size], [x - 11 * size, y]]));
    }
    if (!isTouch) lettering(c, beat === 1 ? this.stage.names.a : this.stage.names.b, x, y + 1, 26 * size, paper, { rim: 0.24 });
  }
  private slate(c: Pen) {
    const { bout } = this,
      { x, y, w, h } = board,
      actor: Side = bout.phase === "echo" ? bout.follower : bout.leader,
      lead = bout.phase !== "echo";
    // Hung from the painted rope of flags by two cords.
    for (const at of [x + 60, x + w - 60]) {
      c.beginPath();
      c.moveTo(at, y);
      c.lineTo(at + (at < middle ? -40 : 40), this.stage.top - 10);
      c.lineWidth = 9;
      c.strokeStyle = ink;
      c.stroke();
      c.lineWidth = 4;
      c.strokeStyle = "#e0b06c";
      c.stroke();
    }
    shape(c, darks[actor], 6, () => c.roundRect(x - 20, y - 16, w + 40, h + 32, 24));
    shape(c, tones[actor], 0, () => c.roundRect(x - 13, y - 9, w + 26, h + 14, 18));
    shape(c, "#fbe7bd", 5, () => c.roundRect(x - 4, y, w + 8, h, 12));
    if (bout.phase !== "breath") {
      c.fillStyle = "#f1d49a";
      for (let i = 0; i < war.steps; i += 4) c.fillRect(x + i * cell + (i ? 0 : -1), y + 4, cell * 2, h - 8);
      // Bold quarter-beat dividers + clear half-beat ticks & slot dots so rests feel clean.
      for (let i = 1; i < war.steps; i++) {
        const main = i % 2 === 0;
        c.fillStyle = main ? "#7d4f28" : "#b8844c";
        c.fillRect(x + i * cell - (main ? 2 : 1.5), y + (main ? 6 : 22), main ? 4 : 3, h - (main ? 12 : 44));
      }
      const curBeat = Math.floor(bout.t / bout.beat);
      for (let i = 0; i < war.steps; i++) {
        const px = stepX(i),
          main = i % 2 === 0;
        // Subtle rest-slot marker centered on every step.
        shape(c, main ? "#a5733e" : "#cfa168", 0, () => c.arc(px, laneY, main ? 5 : 3.5, 0, 7));
        // Visual metronome pulse pip on the top rim of each of the 4 main beats.
        if (main) {
          const active = Math.floor(i / 2) === curBeat,
            pr = active ? 7 + this.pulse * 3.5 : 4.5;
          shape(c, active ? gold : "#f3dcb0", active ? 3 : 2, () => c.arc(px, y + 1, pr, 0, 7));
        }
      }
    }
    // Arrow under the board: whose hands are on it.
    const tip = actor ? this.drumAt(1) : this.drumAt(0);
    shape(c, tones[actor], 5, () => poly(c, [[tip - 20, y + h + 15], [tip + 20, y + h + 15], [tip, y + h + 40]]));

    const showing = bout.phase === "breath" ? null : lead ? bout.phrase : null;
    for (let i = 0; i < war.steps; i++) {
      const px = stepX(i),
        grow = 1 + this.pop[i] * 0.45;
      if (showing) {
        if (showing[i]) this.token(c, px, laneY, showing[i], grow);
        continue;
      }
      if (bout.phase !== "echo") continue;
      const e = bout.echo[i];
      if (!e) continue;
      if (e.mark === "clean" || e.mark === "good") {
        if (e.mark === "clean") shape(c, gold, 4, () => c.arc(px, laneY, 35 * grow, 0, 7));
        this.token(c, px, laneY, e.want, grow * 0.92);
      } else if (e.mark === "wrong" || e.mark === "miss") {
        // Show what it should have been, struck through, so a loss teaches the phrase.
        if (e.want) this.token(c, px, laneY, e.want, 0.86, true);
        for (const [line, tone] of [[17, ink], [9, red]] as const) {
          c.beginPath();
          c.moveTo(px - 19 * grow, laneY - 19 * grow);
          c.lineTo(px + 19 * grow, laneY + 19 * grow);
          c.moveTo(px + 19 * grow, laneY - 19 * grow);
          c.lineTo(px - 19 * grow, laneY + 19 * grow);
          c.lineWidth = line;
          c.strokeStyle = tone;
          c.stroke();
        }
      } else if (bout.broken && e.want) this.token(c, px, laneY, e.want, 0.86, true);
    }
    if (bout.phase === "breath" || bout.t < 0) {
      const left = Math.max(1, Math.ceil((bout.phase === "breath" ? bout.rest : 0) - bout.t / bout.beat));
      lettering(c, left > 4 ? "Feel the beat" : (bout.phase === "echo" ? (actor ? "They answer in " : "Play it back in ") : actor ? "They lead in " : "You lead in ") + left, middle, laneY + 1, 38, darks[actor], { edge: "#fbe7bd", rim: 0 });
      return;
    }
    // Playhead.
    const k = bout.t / bout.bar,
      px = x + cell / 2 + k * w;
    if (px < x + w) {
      shape(c, tones[actor], 4, () => c.roundRect(px - 4, y - 14, 8, h + 28, 4));
      shape(c, paper, 4, () => c.arc(px, y - 14, 10 + this.pulse * 6, 0, 7));
    }
    if (lead) {
      // Strokes left to spend.
      for (let i = 0; i < bout.budget; i++) {
        const spent = i < bout.used;
        shape(c, spent ? darks[actor] : gold, 3, () => c.arc(middle + (i - (bout.budget - 1) / 2) * 24, y + h + 29, spent ? 5 : 8, 0, 7));
      }
    } else for (let i = 0; i < bout.limit; i++) this.heart(c, middle + (i - (bout.limit - 1) / 2) * 38, y + h + 29, i < bout.limit - bout.slips);
  }
  private heart(c: Pen, x: number, y: number, full: boolean) {
    const s = full ? 1 + this.pulse * 0.16 : 0.9;
    shape(c, full ? red : "#6b4a55", 4, () => {
      c.moveTo(x, y + 13 * s);
      c.bezierCurveTo(x - 26 * s, y - 5 * s, x - 13 * s, y - 20 * s, x, y - 7 * s);
      c.bezierCurveTo(x + 13 * s, y - 20 * s, x + 26 * s, y - 5 * s, x, y + 13 * s);
    });
  }

  // --- Drummers

  private cel(s: Side): CelName {
    const { bout, now } = this,
      since = bout.time - bout.hit[s].at;
    if (bout.verdict) return bout.verdict.winner === s ? "win" : "hurt";
    if (this.sulk[s] > 0.4) return "hurt";
    if (since < 0.15) return bout.hit[s].beat === 1 ? "crouch" : "reach";
    const acting = bout.phase === "echo" ? bout.follower === s : bout.leader === s;
    if (acting) return since < 0.34 ? "windup" : "guard";
    return bout.phase === "lead" ? "brace" : (["idle0", "idle1", "idle2", "idle3"] as const)[Math.floor(now * 5) % 4];
  }
  private drummer(c: Pen, s: Side) {
    const flip = s ? -1 : 1,
      x = this.at(s),
      acting = this.bout.phase === "echo" ? this.bout.follower === s : this.bout.leader === s,
      // Both nod with the beat; the one playing digs in.
      nod = this.pulse * (acting ? 0.07 : 0.045),
      q = this.squash[s] * (1 - nod);
    shape(c, "#0c10244d", 0, () => c.ellipse(x, floor - 6, 62, 11, 0, 0, 7));
    this.cast.draw(c, this.players[s], this.cel(s), x, floor - 8, tall, {
      face: flip, sx: 1 / q, sy: q, turn: this.sulk[s] > 0.4 ? -0.08 * flip : 0, tone: this.flash[s] > 0 ? paper : undefined,
    });
  }
  private drum(c: Pen, s: Side) {
    const x = this.drumAt(s),
      y = floor + 24,
      hit = this.skin[s],
      wide = 78;
    c.save();
    c.translate(x, y);
    c.scale(0.86 * (1 + hit * 0.07), 0.8 * (1 - hit * 0.1));
    shape(c, "#0c10244d", 0, () => c.ellipse(0, 4, wide + 26, 16, 0, 0, 7));
    const wall = () => {
      c.moveTo(-wide, -116);
      c.bezierCurveTo(-wide - 26, -80, -wide - 20, -30, -wide + 12, 0);
      c.quadraticCurveTo(0, 22, wide - 12, 0);
      c.bezierCurveTo(wide + 20, -30, wide + 26, -80, wide, -116);
      c.closePath();
    };
    shape(c, tones[s], 6, wall);
    c.save();
    c.beginPath();
    wall();
    c.clip();
    c.fillStyle = darks[s];
    c.fillRect(s ? -120 : 34, -120, 90, 150);
    c.restore();
    shape(c, null, 6, wall);
    // Lacing.
    c.beginPath();
    for (let i = 0; i <= 6; i++) {
      const px = -wide + (i * wide * 2) / 6,
        low = i % 2;
      const at: [number, number] = [px * (low ? 0.84 : 1.02), low ? -4 + 14 * Math.cos((px / wide) * 1.4) : -92 + 14 * Math.cos((px / wide) * 1.4)];
      if (i) c.lineTo(...at);
      else c.moveTo(...at);
    }
    c.lineWidth = 9;
    c.strokeStyle = ink;
    c.stroke();
    c.lineWidth = 4;
    c.strokeStyle = "#f3dcb0";
    c.stroke();
    shape(c, gold, 5, () => c.ellipse(0, -110, wide + 9, 27, 0, 0, 7));
    shape(c, "#f7e6c4", 4, () => c.ellipse(0, -114, wide - 2, 20, 0, 0, 7));
    shape(c, hit > 0.15 ? donTone : "#e2c892", 0, () => c.ellipse(0, -113 + hit * 5, (wide - 34) * (1 - hit * 0.15), 11, 0, 0, 7));
    if (this.sulk[s] > 0) shape(c, "#3a2140", 4, () => poly(c, [[-40, -118], [-12, -110], [-20, -102], [8, -108], [30, -100], [22, -114], [44, -120], [6, -118], [-6, -124]]));
    c.restore();
    // Which button is which, right where the hand goes.
    if (!s && this.bout.time < 9) {
      this.token(c, x - 12, y - 42, 1, 0.86);
      this.token(c, x + 44, y - 42, 2, 0.74);
    }
  }
  /** Torches either side burn on the beat. */
  private torch(c: Pen, x: number, y: number) {
    shape(c, "#7a4a2c", 5, () => poly(c, [[x - 9, y + 96], [x - 13, y], [x + 13, y], [x + 9, y + 96]]));
    const r = 22 + this.pulse * 12;
    shape(c, "#ff8a3c", 5, () => puffPath(c, x, y - 18, r, 6, this.now * 2));
    shape(c, gold, 0, () => puffPath(c, x, y - 13, r * 0.55, 5, -this.now * 3));
  }

  draw() {
    const { stage } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "arena", 350, Math.max(1240, (stage.right - stage.left) * 1.02), middle, 0.9);
    if (stage.w / stage.scale > 960) {
      this.torch(c, -96, 350);
      this.torch(c, 816, 350);
    }
    shape(c, "#e2b56a", 0, () => c.ellipse(middle, floor + 22, 420, 46, 0, 0, 7));
    this.drummer(c, 0);
    this.drummer(c, 1);
    this.drum(c, 0);
    this.drum(c, 1);
    this.slate(c);
    this.fx.draw(c);
  }
  hud(): Hud {
    const { bout } = this,
      mineLead = bout.leader === 0;
    return {
      goal: war.breaks,
      meters: [[], []],
      middle: String(bout.turn + 1),
      hint: bout.verdict || bout.turn > 3 ? undefined
        : bout.phase === "breath" ? (mineLead ? "Make a beat with {A} and {B}." : "Listen! You echo next.")
        : bout.phase === "lead" ? (mineLead ? "Rests count too." : "Remember this.")
        : mineLead ? "Now they copy you." : "Play it back in time ({A} and {B}).",
    };
  }
}

export default kit<Drums>({
  make: (o) => new Drums(o),
  mind: (b, side, skill, temper, seed) => new DrumsMind(b, side, skill, temper, seed),
  Scene: DrumsScene,
});
