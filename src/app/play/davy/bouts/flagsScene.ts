import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, blue, ease, gold, ink, lettering, mix, paper, red, sat, shape } from "../core/stage";
import { Flags, FlagsMind, rack } from "./flags";
import { kit } from "./roster";
import { turnClock } from "./turnClock";

const cell = 58,
  half = (rack.cols * cell) / 2,
  foot = -48,
  top = foot - rack.rows * cell,
  hover = top - 44,
  tall = 196;
const cx = (col: number) => (col - (rack.cols - 1) / 2) * cell,
  cy = (row: number) => foot - cell / 2 - row * cell;

type Body = { y: number; vy: number; col: number; side: Side; still: boolean };
type Loose = { x: number; y: number; vx: number; vy: number; turn: number; spin: number; age: number; side: Side };

function sheet(w: number, h: number, scale: number, paint: (c: Pen) => void) {
  const made = document.createElement("canvas");
  made.width = Math.ceil(w * scale);
  made.height = Math.ceil(h * scale);
  const c = made.getContext("2d")!;
  c.scale(scale, scale);
  c.lineJoin = c.lineCap = "round";
  paint(c);
  return made;
}
/** Red carries a skull and blue carries crossed bones, so colour is never the only difference. */
function token(side: Side) {
  return sheet(60, 60, 3, (c) => {
    c.translate(30, 30);
    const [main, dark] = side ? [blue, "#1564b4"] : [red, "#b91f2c"];
    shape(c, dark, 4, () => c.arc(0, 0, 25, 0, 7));
    shape(c, main, 0, () => c.arc(-1.5, -2, 21, 0, 7));
    if (side) {
      for (const [w, tone] of [[11, ink], [6, paper]] as const) {
        c.strokeStyle = c.fillStyle = tone;
        c.lineWidth = w;
        for (const k of [1, -1]) {
          c.beginPath();
          c.moveTo(-9 * k, -9);
          c.lineTo(9 * k, 9);
          c.stroke();
          for (const e of [-1, 1]) for (const [ox, oy] of [[3, -1], [-1, 3]]) {
            c.beginPath();
            c.arc(e * (9 + ox) * k, e * (9 + oy), w / 2 + 0.6, 0, 7);
            c.fill();
          }
        }
      }
    } else {
      shape(c, paper, 3, () => {
        c.moveTo(-6, 13);
        c.lineTo(-6, 7);
        c.bezierCurveTo(-19, 3, -14, -14, 0, -14);
        c.bezierCurveTo(14, -14, 19, 3, 6, 7);
        c.lineTo(6, 13);
        c.closePath();
      });
      for (const x of [-5, 5]) shape(c, ink, 0, () => c.arc(x, -1, 3.6, 0, 7));
      shape(c, null, 2.4, () => { c.moveTo(0, 8); c.lineTo(0, 13); });
    }
  });
}

export class FlagsScene extends Scene<Flags> {
  private bodies = new Map<number, Body>();
  private loose: Loose[] = [];
  private tokens!: HTMLCanvasElement[];
  private front!: HTMLCanvasElement;
  private hand!: number[];
  private act!: { cel: CelName; until: number }[];
  private squash = [1, 1];
  private lunge = [0, 0];
  private knocked = false;
  private showAt = 0;
  private no = 0;
  private rackShake = 0;
  private note = "";
  private noteUntil = 0;

  constructor(...args: ConstructorParameters<typeof Scene<Flags>>) {
    super(...args);
    this.hand = [cx(3), cx(3)];
    this.act = [{ cel: "idle0", until: 0 }, { cel: "idle0", until: 0 }];
    this.tokens = [token(0), token(1)];
    this.front = sheet(half * 2 + 8, rack.rows * cell + 8, 2.5, (c) => {
      c.translate(half + 4, -top + 4);
      const holes = () => {
        for (let x = 0; x < rack.cols; x++) for (let y = 0; y < rack.rows; y++) {
          c.moveTo(cx(x) + 23, cy(y));
          c.arc(cx(x), cy(y), 23, 0, Math.PI * 2, true);
        }
      };
      c.save();
      c.beginPath();
      c.rect(-half, top, half * 2, rack.rows * cell);
      holes();
      c.clip("evenodd");
      for (let y = 0; y < rack.rows; y++) {
        c.fillStyle = y % 2 ? "#c98544" : "#d4914d";
        c.fillRect(-half, cy(y) - cell / 2, half * 2, cell);
      }
      c.strokeStyle = "#8d5429";
      c.lineWidth = 3;
      c.beginPath();
      for (let y = 1; y < rack.rows; y++) {
        c.moveTo(-half, cy(y) + cell / 2);
        c.lineTo(half, cy(y) + cell / 2);
      }
      c.stroke();
      c.restore();
      c.lineWidth = 4;
      c.strokeStyle = ink;
      c.beginPath();
      holes();
      c.stroke();
      // Lit lower lip on every hole gives the board its thickness.
      c.lineWidth = 3;
      c.strokeStyle = "#f3bd77";
      for (let x = 0; x < rack.cols; x++) for (let y = 0; y < rack.rows; y++) {
        c.beginPath();
        c.arc(cx(x), cy(y), 26.5, 0.5, Math.PI - 0.5);
        c.stroke();
      }
    });
  }
  focus() {
    const w = 756;
    // Sideways phones: a wide stick sits over the lower left, so leave it some room.
    const thumb = this.stage.inset.left && this.stage.h < 460 ? 130 : 0;
    return { x: -w / 2 - thumb, y: -440, w: w + thumb, h: 470 };
  }
  spot(side: Side) {
    return { x: this.home(side), y: -120 };
  }
  private home(side: Side) {
    return (side ? 1 : -1) * (this.stage.w > this.stage.h ? 312 : 288);
  }
  private pose(side: Side, cel: CelName, seconds: number) {
    this.act[side] = { cel, until: this.now + seconds };
  }
  private tell(text: string, seconds = 1.8) {
    this.note = text;
    this.noteUntil = this.now + seconds;
  }

  cue(c: Cue) {
    const { sound, fx, stage } = this,
      s = c.side ?? 0;
    switch (c.kind) {
      case "tick": sound.play("tick", 0.4, s ? 0.8 : 1); break;
      case "hurry": sound.play("warn", 0.5); break;
      case "turn":
        this.squash[s] = 1.07;
        if (!s) sound.play("ready", 0.3);
        break;
      case "no": sound.play("bad", 0.3); this.no = 0.25; break;
      case "drop": sound.play("swing", 0.4); this.pose(s, "reach", 0.34); this.squash[s] = 0.9; break;
      case "late":
        sound.play("bad");
        this.pose(s, "hurt", 0.7);
        fx.word("TOO SLOW", 0, top - 60, 44, paper);
        this.loose.push({ x: this.hand[s], y: hover, vx: (s ? 1 : -1) * 150, vy: -220, turn: 0, spin: 9, age: 0, side: s });
        break;
      case "knock":
        sound.play("slam", 0.8);
        sound.play("wood", 1);
        this.pose(s, "ram", 0.32);
        this.lunge[s] = 1;
        this.knocked = true;
        this.rackShake = 1;
        this.impact("heavy", cx(c.x!), cy(0));
        fx.word("KNOCK!", cx(c.x!), foot + 8, 44, gold);
        break;
      case "line": {
        this.showAt = this.now;
        sound.play("point", 1, 1 + 0.12 * this.bout.chain);
        sound.play("gasp");
        fx.word(this.bout.chain > 1 ? "CHAIN!" : this.bout.lines.length > 1 ? "DOUBLE!" : this.bout.need === 3 ? "THREE!" : "FOUR!", 0, top - 62, 62, gold, 0.95);
        break;
      }
      case "score":
        sound.play("cannon", 0.8);
        sound.play("cheer", 0.6);
        stage.kick(0.05);
        stage.shake(0.5);
        this.pose(s, "win", 1);
        this.pose(other(s), "hurt", 0.7);
        if (!this.bout.verdict) this.tell(s ? "Your kick is ready again." : "Their kick is ready again.");
        break;
      case "floor":
        sound.play("crack", 1);
        this.rackShake = 1;
        fx.word("THE FLOOR GOES!", 0, top - 60, 40, red, 1.1);
        break;
      case "verdict":
        sound.play("cheer", 1);
        fx.confetti(this.home(s), -230, 40);
        break;
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout, fx, sound } = this;
    const alive = new Set<number>();
    bout.columns.forEach((column, col) => column.forEach((f, row) => {
      alive.add(f.id);
      let b = this.bodies.get(f.id);
      if (!b) this.bodies.set(f.id, (b = { y: hover, vy: 0, col, side: f.side, still: false }));
      const rest = cy(row);
      if (b.y < rest - 0.5 || b.vy < 0) {
        b.still = false;
        b.vy += 3300 * dt;
        b.y += b.vy * dt;
        if (b.y >= rest) {
          b.y = rest;
          if (b.vy > 260) {
            const hard = sat(b.vy / 1500);
            sound.play("wood", 0.4 + hard * 0.6, 1.3 - row * 0.06 - hard * 0.5);
            sound.play("thud", hard);
            this.stage.shake(0.1 + hard * 0.12);
            if (!row) fx.puff(cx(col), foot + 2, 3, 9, 80);
            b.vy *= -0.24;
          } else b.vy = 0;
        }
      } else {
        b.y = rest;
        b.vy = 0;
        b.still = true;
      }
    }));
    for (const [id, b] of this.bodies) if (!alive.has(id)) {
      this.bodies.delete(id);
      if (this.knocked) {
        this.knocked = false;
        this.loose.push({ x: cx(b.col), y: b.y, vx: (b.col < 3 ? -1 : 1) * 190 - 40 + Math.random() * 80, vy: -640, turn: 0, spin: 13, age: 0, side: b.side });
      } else {
        fx.star(cx(b.col), b.y, 40, paper, b.side ? blue : red);
        fx.shards(cx(b.col), b.y, 5, 420, b.side ? blue : red);
      }
    }
    for (const l of this.loose) {
      l.age += dt;
      l.vy += 1500 * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.turn += l.spin * dt;
    }
    this.loose = this.loose.filter((l) => l.age < 1.1);
    for (const s of [0, 1] as const) {
      this.hand[s] = ease(this.hand[s], cx(bout.cursor[s]), 26, dt);
      this.squash[s] = ease(this.squash[s], 1, 12, dt);
      this.lunge[s] = ease(this.lunge[s], 0, 8, dt);
    }
    this.no = Math.max(0, this.no - dt);
    this.rackShake = ease(this.rackShake, 0, 7, dt);
    sound.heat = sat(0.25 + 0.3 * (bout.score[0] + bout.score[1]) + bout.time / 160);
  }

  private stamp(side: Side, x: number, y: number, size = 60, turn = 0) {
    const { pen: c } = this.stage;
    if (size <= 0) return;
    c.save();
    c.translate(x, y);
    if (turn) c.rotate(turn);
    c.drawImage(this.tokens[side], -size / 2, -size / 2, size, size);
    c.restore();
  }
  private fighter(s: Side) {
    const { pen: c } = this.stage,
      { bout } = this,
      face = s ? -1 : 1,
      won = bout.verdict?.winner;
    let cel: CelName = Cast.loop(idleLoop, this.now + s * 0.4, 5.5);
    const act = this.act[s];
    if (won !== undefined) cel = won === s ? "win" : bout.t < 0.35 ? "hurt" : "down";
    else if (this.now < act.until) cel = act.cel;
    // Thinking is a posture too: chin down, weight rocking.
    else if (bout.phase === "aim" && bout.turn === s && bout.left < bout.limit(s) - 0.5) cel = "brace";
    const cheer = cel === "win" ? Math.abs(Math.sin(this.now * 9)) * 13 : 0,
      x = this.home(s) + face * this.lunge[s] * 46,
      h = this.squash[s] * (cel === "brace" ? 1 + Math.sin(this.now * 5) * 0.018 : 1);
    shape(c, "#0c10244d", 0, () => c.ellipse(x, 3, 54 - cheer * 0.6, 9, 0, 0, 7));
    this.cast.draw(c, this.players[s], cel, x, -cheer, tall, { face, sx: 1 / h, sy: h });
  }
  private frame(c: Pen) {
    for (const k of [-1, 1]) {
      const x = k * (half + 11);
      shape(c, "#0c10244d", 0, () => c.ellipse(x, 2, 40, 7, 0, 0, 7));
      shape(c, "#7a4526", 4, () => c.rect(x - 28, -15, 56, 15));
      shape(c, "#a9642f", 4, () => c.rect(x - 12, top - 14, 24, -top + 2));
      shape(c, "#7a4526", 0, () => c.rect(x + (k > 0 ? 3 : -10), top - 12, 7, -top - 4));
      shape(c, gold, 4, () => c.arc(x, top - 22, 12, 0, 7));
      shape(c, "#fff3ac", 0, () => c.arc(x - 3, top - 26, 4, 0, 7));
    }
  }
  private clock(c: Pen) {
    const { bout } = this,
      s = bout.turn,
      k = bout.phase === "aim" ? sat(bout.left / bout.limit(s)) : 0;
    shape(c, "#7a4526", 4, () => c.rect(-half, foot, half * 2, 30));
    turnClock(c, -half + 12, foot + 10, half * 2 - 24, k, s, this.now, bout.left < 2);
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "arena", 14, 1380, 0, 0.85);
    c.save();
    c.translate(Math.sin(this.now * 90) * 7 * this.rackShake, 0);
    this.frame(c);
    shape(c, "#3a2236", 0, () => c.rect(-half, top, half * 2, rack.rows * cell));
    for (const b of this.bodies.values()) {
      const line = b.still ? 0 : sat(b.vy / 2600);
      if (line > 0.12) shape(c, b.side ? "#8cc6ff" : "#ff9a86", 0, () => c.rect(cx(b.col) - 9, b.y - 26 - line * 70, 18, line * 70));
      this.stamp(b.side, cx(b.col), b.y, 56);
    }
    // Where the player's flag would come to rest.
    const me = bout.cursor[0],
      row = bout.columns[me].length;
    if (bout.phase === "aim" && bout.turn === 0 && row < rack.rows)
      shape(c, null, 5, () => c.arc(cx(me), cy(row), 15 + Math.sin(this.now * 7) * 1.5, 0, 7), "#ff9a86");
    c.drawImage(this.front, -half - 4, top - 4, half * 2 + 8, rack.rows * cell + 8);
    shape(c, null, 5, () => c.rect(-half, top, half * 2, rack.rows * cell));
    this.clock(c);
    if (bout.phase === "aim" && bout.turn === 0 && bout.knocks[0] > 0) this.kickHint(c, me);
    if (bout.phase === "aim") this.pointer(c);
    if (bout.phase === "show") this.winning(c);
    c.restore();
    this.fighter(0);
    this.fighter(1);
    if (bout.phase === "aim" && bout.turn === 0 && bout.taken[0] < 3) lettering(c, "YOU", this.home(0), -tall - 22, 22, paper);
    for (const l of this.loose) this.stamp(l.side, l.x, l.y, 60 * Math.min(1, 1.25 - Math.max(0, l.age - 0.6) * 2.4), l.turn);
    this.fx.draw(c);
  }
  private kickHint(c: Pen, col: number) {
    const { bout } = this,
      pulse = Math.sin(this.now * 8) * 2.5,
      touch = this.stage.names.b === "Blue";
    // Subtle gold chevrons below every non-empty column show Kick is armed across the rack.
    for (let i = 0; i < rack.cols; i++) {
      if (!bout.columns[i].length || i === col) continue;
      const ox = cx(i);
      shape(c, "#f3bd77", 2.4, () => {
        c.moveTo(ox - 7, -6);
        c.lineTo(ox + 7, -6);
        c.lineTo(ox, -14);
        c.closePath();
      });
    }
    if (!bout.columns[col].length) return;
    const x = cx(col),
      y = cy(0);
    // Target ring around the kickable bottom disc.
    shape(c, null, 7, () => c.arc(x, y, 27 + pulse * 0.4, 0, 7), ink);
    shape(c, null, 4, () => c.arc(x, y, 27 + pulse * 0.4, 0, 7), gold);
    // Upward kick chevron + key/colour tag tucked cleanly below the rack bar.
    const by = 4;
    shape(c, gold, 3, () => {
      c.moveTo(x - 10, by - 11);
      c.lineTo(x + 10, by - 11);
      c.lineTo(x, by - 22);
      c.closePath();
    });
    shape(c, "#1e2747", 3.5, () => c.roundRect(x - 54, by - 10, 108, 30, 10), gold);
    shape(c, blue, 2.8, () => c.arc(x - 36, by + 5, 10, 0, 7));
    if (!touch) lettering(c, this.stage.names.b, x - 36, by + 6, 14, paper, { rim: 0.14 });
    lettering(c, "KICK", x + 14, by + 6, 17, gold, { rim: 0.14 });
  }
  private pointer(c: Pen) {
    const { bout } = this,
      s = bout.turn,
      full = bout.columns[bout.cursor[s]].length >= rack.rows,
      x = this.hand[s] + (this.no > 0 && s === 0 ? Math.sin(this.now * 60) * 6 : 0),
      y = hover + Math.sin(this.now * 5) * 3;
    this.stamp(s, x, y, 62);
    shape(c, full ? "#8c8394" : s ? blue : red, 3.5, () => {
      c.moveTo(x - 11, y + 32);
      c.lineTo(x + 11, y + 32);
      c.lineTo(x, y + 45);
      c.closePath();
    });
  }
  private winning(c: Pen) {
    const k = sat((this.now - this.showAt) / 0.28);
    for (const l of this.bout.lines) {
      const [a, b] = [l.spots[0], l.spots[l.spots.length - 1]],
        [x, y] = [mix(cx(a[0]), cx(b[0]), k), mix(cy(a[1]), cy(b[1]), k)];
      for (const [w, tone] of [[62, ink], [53, gold]] as const) {
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.beginPath();
        c.moveTo(cx(a[0]), cy(a[1]));
        c.lineTo(x, y);
        c.stroke();
      }
      l.spots.forEach(([col, row], i) => this.stamp(l.side, cx(col), cy(row), 50 + 7 * Math.max(0, Math.sin((this.now - this.showAt) * 13 - i * 0.8))));
    }
  }
  hud(): Hud {
    const { bout } = this,
      side = (s: Side) => [{ label: "Kick", value: bout.ready(s), tone: gold, hot: bout.knocks[s] > 0 }];
    const mine = bout.phase === "aim" && bout.turn === 0;
    return {
      goal: rack.goal,
      meters: [side(0), side(1)],
      middle: bout.phase === "aim" ? String(Math.max(1, Math.ceil(bout.left))) : "·",
      hint: this.now < this.noteUntil ? this.note
        : bout.need === 3 && bout.time < rack.sudden + 5 ? "Three in a line scores now."
        : mine && bout.taken[0] === 0 ? "Your turn. Pick a column and drop ({A})."
        : mine && bout.taken[0] <= 2 && bout.knocks[0] > 0 && bout.columns[bout.cursor[0]].length > 0 ? "Drop ({A}), or kick out the bottom ({B})."
        : mine && bout.left < 2.5 ? "Drop it ({A})!"
        : undefined,
    };
  }
}

export default kit<Flags>({
  make: (o) => new Flags(o),
  mind: (b, side, skill, temper, seed) => new FlagsMind(b, side, skill, temper, seed),
  Scene: FlagsScene,
});
