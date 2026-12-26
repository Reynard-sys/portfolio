import { backdrop } from "../core/backdrop";
import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { Cast, CelName, idleLoop, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Dodge, DodgeMind, Man, Spar, top } from "./dodge";
import { kit } from "./roster";

const tall = 172,
  cx = 360,
  cy = 300,
  tilt = 0.34,
  rim = 336,
  tell = "#ff7a2e",
  arms = {
    low: { h: 27, tone: "#ff9d3b", dark: "#c9601c" },
    high: { h: 142, tone: "#a77bff", dark: "#6b45c4" },
  } as const,
  tones = ["#ff5a4c", "#3aa2ff"] as const;
/** From a place on the round deck to the picture. */
const at = (a: number, r: number, h = 0) => ({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * tilt - h });

export class DodgeScene extends Scene<Dodge> {
  private squash = [1, 1];
  private flash = [0, 0];
  private stride = [0, 0];
  private feet = [0, 0];
  private reach = 0;
  private fallen = 0;

  focus() {
    return { x: 6, y: 72, w: 708, h: 390 };
  }
  spot(side: Side) {
    const p = at(this.bout.men[side].at, top.radius, 80);
    return { x: mix(p.x, cx, 0.2), y: p.y };
  }
  private body(m: Man, h = 80) {
    return at(m.at, top.radius, m.lift + h);
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this,
      s = c.side ?? 0,
      m = bout.men[s],
      p = this.body(m),
      foot = this.body(m, 0);
    switch (c.kind) {
      case "jump": sound.play("swing", 0.5, s ? 1.2 : 1.5); fx.puff(foot.x, foot.y, 3, 10, 80); this.squash[s] = 1.2; break;
      case "land": sound.play("thud", 0.5); fx.puff(foot.x, foot.y, 3, 10, 90); this.squash[s] = 0.8; break;
      case "duck": sound.play("step"); this.squash[s] = 0.86; break;
      case "dive": sound.play("dash"); fx.streaks(p.x, p.y - 40, 4, Math.PI / 2, 60); break;
      case "whoosh": sound.play("heave", (c.power ?? 0.5) * 0.7, c.x ? 1.35 : 0.8); break;
      case "second": sound.play("warn"); fx.word("SECOND ARM! DUCK IT", cx, 142, 38, arms.high.tone, 1.4); break;
      case "tell":
        sound.play("warn", 0.8, c.text === "swap" ? 1.4 : 1);
        stage.shake(0.16);
        break;
      case "change":
        sound.play("wood", 1, 0.7);
        sound.play("heave", 0.8, 0.7);
        fx.puff(cx, cy - 40, 5, 13, 130);
        break;
      case "shove":
        sound.play("hit", 0.7);
        fx.star(p.x - (m.slide > 0 ? -30 : 30), p.y, 46);
        fx.puff(foot.x, foot.y, 5, 12, 140);
        if ((c.power ?? 0) > 0.8) fx.word("KNOCKED DOWN!", p.x, p.y - 124, 32, paper, 0.7);
        stage.shake(0.26);
        this.squash[s] = 0.84;
        break;
      case "braced":
        sound.play("clash", 0.6);
        fx.star(p.x, p.y + 10, 40, paper, "#58d7ff");
        fx.word("BRACED", p.x, p.y - 104, 34, "#9beaff", 0.7);
        this.squash[other(s)] = 0.85;
        break;
      case "clash": sound.play("slap", 0.7); fx.star(cx, cy + 10, 44); break;
      case "hit":
        sound.play("slam", c.power);
        sound.play("gasp");
        this.impact((c.power ?? 0) >= 1 ? "final" : "heavy", p.x, p.y + (c.x ? -50 : 60));
        fx.word(c.x ? "DUCK!" : "JUMP!", p.x, p.y - 128, 44, s ? gold : red, 0.8);
        this.flash[s] = 0.08;
        this.squash[s] = 1.2;
        break;
      case "both": fx.word("BOTH DOWN! ONE MORE", cx, 170, 38, gold, 1.3); break;
      case "verdict": sound.play("cheer", 1); fx.confetti(p.x, p.y - 110, 50); break;
    }
  }
  step(dt: number) {
    super.step(dt);
    if (this.bout.spars[1].live) this.reach = ease(this.reach, 1, 7, dt);
    if (this.bout.verdict) this.fallen += dt;
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 12, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      const m = this.bout.men[s],
        moved = Math.abs(m.at - this.feet[s]) * top.radius;
      this.feet[s] = m.at;
      if (m.act === "run" && moved < 40) {
        const before = Math.floor(this.stride[s] / 4);
        this.stride[s] += moved / 20;
        if (Math.floor(this.stride[s] / 4) !== before) this.sound.play("step");
      }
    }
  }

  // --- The fighting top

  private platform(c: Pen) {
    const { stage } = this;
    // Shrouds drop away below, so the height is felt.
    for (const way of [-1, 1]) for (const [line, tone] of [[9, ink], [4, "#d9a866"]] as const) {
      c.beginPath();
      for (const r of [150, 290]) {
        c.moveTo(cx + way * r, cy + 40);
        c.lineTo(cx + way * (r + 190), stage.bottom + 200);
      }
      c.lineWidth = line;
      c.strokeStyle = tone;
      c.stroke();
    }
    shape(c, "#8a5430", 6, () => c.rect(cx - 42, cy + 60, 84, stage.bottom - cy));
    c.fillStyle = "#6d3f26";
    c.fillRect(cx + 8, cy + 60, 31, stage.bottom - cy);
    for (const way of [-1, 1]) shape(c, "#7a4a2c", 5, () => poly(c, [[cx + way * 30, cy + 210], [cx + way * 40, cy + 236], [cx + way * 260, cy + 108], [cx + way * 226, cy + 100]]));
    shape(c, "#6d3f26", 6, () => {
      c.ellipse(cx, cy, rim, rim * tilt, 0, 0, Math.PI);
      c.lineTo(cx - rim, cy + 28);
      c.ellipse(cx, cy + 28, rim, rim * tilt, 0, Math.PI, 0, true);
      c.closePath();
    });
    shape(c, "#c98a50", 6, () => c.ellipse(cx, cy, rim, rim * tilt, 0, 0, 7));
    c.save();
    c.beginPath();
    c.ellipse(cx, cy, rim - 3, (rim - 3) * tilt, 0, 0, 7);
    c.clip();
    c.fillStyle = "#b87842";
    for (let i = -8; i < 8; i += 2) c.fillRect(cx + i * 44, cy - 130, 44, 260);
    c.fillStyle = "#7a4a2c";
    for (let i = -8; i <= 8; i++) c.fillRect(cx + i * 44 - 1.5, cy - 130, 3, 260);
    c.restore();
    // The painted track is where feet go. Its ends are where you run out of deck.
    c.lineCap = "butt";
    for (const [line, tone] of [[30, "#f6dca6"], [24, "#e3b878"]] as const) {
      c.beginPath();
      c.ellipse(cx, cy, top.radius, top.radius * tilt, 0, top.low - 0.14, top.high + 0.14);
      c.lineWidth = line * 0.62;
      c.strokeStyle = tone;
      c.stroke();
    }
    c.lineCap = "round";
  }
  private mast(c: Pen) {
    const { stage } = this;
    const up = stage.top - 10;
    shape(c, "#8a5430", 6, () => {
      c.moveTo(cx - 30, up);
      c.lineTo(cx + 30, up);
      c.lineTo(cx + 34, cy + 2);
      c.quadraticCurveTo(cx, cy + 18, cx - 34, cy + 2);
      c.closePath();
    });
    c.fillStyle = "#6d3f26";
    c.fillRect(cx + 6, up, 22, cy - up - 1);
    // The collar the boom turns on.
    for (const h of [arms.low.h, arms.high.h]) shape(c, "#8792a8", 5, () => c.roundRect(cx - 41, cy - h - 17, 82, 32, 9));
  }
  private height(s: Spar) {
    const k = sat(this.bout.swapped / 0.2),
      other = s.kind === "low" ? arms.high.h : arms.low.h;
    return mix(other, arms[s.kind].h, k);
  }
  private long(s: Spar) {
    return s.kind === "high" ? mix(40, 336, this.reach) : 336;
  }
  private shade(c: Pen, s: Spar) {
    if (!s.live) return;
    const a = at(s.a, 30),
      b = at(s.a, Math.min(rim - 8, this.long(s)));
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.lineWidth = 17;
    c.strokeStyle = "#0c10244d";
    c.stroke();
  }
  private spar(c: Pen, s: Spar) {
    if (!s.live) return;
    const { bout } = this,
      { tone, dark } = arms[s.kind];
    const jitter = bout.tell > 0 ? Math.sin(this.now * 75) * 4 : 0,
      h = this.height(s) + jitter,
      long = this.long(s);
    const a = at(s.a, 34, h),
      b = at(s.a, long, h);
    // Speed lines chase the tip along its circle: more of them the faster it turns.
    const trail = bout.tell > 0 ? 0 : bout.drive * bout.pace * 0.1;
    for (const [r, k] of [[long - 6, 1], [long - 58, 0.7]] as const) {
      if (trail < 0.08) break;
      c.beginPath();
      c.ellipse(cx, cy - h, r, r * tilt, 0, s.a - s.way * 0.08, s.a - s.way * (0.08 + trail * k), s.way > 0);
      c.lineWidth = 6 * k;
      c.strokeStyle = paper;
      c.stroke();
    }
    const wide = 1 + Math.sin(s.a) * 0.14;
    const bar = (width: number, color: string, from = 0, to = 1, off = 0) => {
      c.beginPath();
      c.moveTo(mix(a.x, b.x, from), mix(a.y, b.y, from) + off);
      c.lineTo(mix(a.x, b.x, to), mix(a.y, b.y, to) + off);
      c.lineWidth = width * wide;
      c.strokeStyle = color;
      c.stroke();
    };
    bar(33, ink);
    bar(24, dark);
    bar(13, tone, 0, 1, -4);
    c.lineCap = "butt";
    for (const f of [0.3, 0.52, 0.74]) {
      bar(24, paper, f, f + 0.075);
    }
    c.lineCap = "round";
    // The cap says what to do about it.
    const up = s.kind === "low",
      r = 24 * wide;
    shape(c, bout.tell > 0 ? tell : tone, 5, () => c.arc(b.x, b.y, r, 0, 7));
    const d = up ? -1 : 1;
    shape(c, paper, 3.5, () => poly(c, [[b.x, b.y + 15 * d], [b.x + 14, b.y], [b.x + 6, b.y], [b.x + 6, b.y - 12 * d], [b.x - 6, b.y - 12 * d], [b.x - 6, b.y], [b.x - 14, b.y]]));
  }
  /** What the boom is about to do, shown on the mast while it shudders. */
  private sign(c: Pen) {
    const { bout } = this;
    if (bout.tell <= 0) return;
    const y = cy - 206,
      k = 1 + Math.sin(this.now * 22) * 0.06;
    c.save();
    c.translate(cx, y);
    c.scale(k, k);
    shape(c, tell, 6, () => c.arc(0, 0, 42, 0, 7));
    const arrow = () => {
      c.lineWidth = 9;
      c.strokeStyle = paper;
      c.beginPath();
      if (bout.change === "swap") for (const w of [-1, 1]) {
        c.moveTo(w * 14, -20);
        c.lineTo(w * 14, 20);
        c.moveTo(w * 14 - 10, w * -20 + w * 10);
        c.lineTo(w * 14, w * -20);
        c.lineTo(w * 14 + 10, w * -20 + w * 10);
      } else {
        const way = -bout.spars[0].way;
        // On the near side a growing angle runs right to left.
        c.moveTo(way * 24, 0);
        c.lineTo(-way * 24, 0);
        c.moveTo(-way * 9, -15);
        c.lineTo(-way * 25, 0);
        c.lineTo(-way * 9, 15);
      }
      c.stroke();
    };
    arrow();
    c.restore();
  }

  // --- Fighters

  private cel(m: Man, s: Side): CelName {
    switch (m.act) {
      case "run": return runLoop[Math.floor(this.stride[s]) % 8];
      case "air": return m.rise > 150 ? "win" : m.rise > -500 ? "ram" : "reach";
      case "land":
      case "duck": return "crouch";
      case "stagger":
      case "hurt": return "hurt";
      case "out": return this.fallen < 0.25 ? "hurt" : "down";
      case "win": return m.t < 0.3 ? "follow" : "win";
      default: return m.cool <= 0 || m.steady > 0 ? Cast.loop(idleLoop, this.now + s * 0.4, 5.5) : "guard";
    }
  }
  private fighter(c: Pen, s: Side) {
    const m = this.bout.men[s],
      foe = this.bout.men[other(s)],
      ground = at(m.at, top.radius);
    let { x, y } = this.body(m, 0),
      face = foe.at < m.at ? 1 : -1,
      spin = 0;
    if (m.act === "run") face = m.way < 0 ? 1 : -1;
    let q = this.squash[s];
    if (m.act === "duck") q *= 0.8;
    if (m.act === "air") spin = face * mix(0.18, -0.12, sat((m.rise + 600) / 1500));
    if (m.act === "hurt") spin = -face * Math.min(0.5, m.t * 1.6);
    if (m.act === "stagger") spin = Math.sin(m.t * 26) * 0.12;
    if (this.bout.freeze > 0 && (m.act === "hurt" || m.act === "out")) x += Math.sin(this.now * 130) * 8;
    if (m.act === "out" && this.fallen > 0.05) {
      const k = this.fallen,
        way = Math.cos(m.at) >= 0 ? 1 : -1;
      x += way * k * 300;
      y += -260 * k + 720 * k * k;
      spin = way * k * 5;
    } else shape(c, "#0c10244d", 0, () => c.ellipse(ground.x, ground.y + 2, 50 - m.lift * 0.16, 11 - m.lift * 0.03, 0, 0, 7));
    const blink = m.safe > 0 && m.act !== "hurt" && Math.sin(this.now * 34) > 0.35;
    this.cast.draw(c, this.players[s], this.cel(m, s), x, y, tall, {
      face, sx: 1 / Math.sqrt(q), sy: q, turn: spin, tone: this.flash[s] > 0 || blink ? paper : undefined,
    });
    if (m.act === "out") return;
    // Hearts ride above the head: this is a bout about how many you have left.
    for (let i = 0; i < top.hearts; i++) {
      const hx = x + (i - 1) * 25,
        hy = y - tall * (m.act === "duck" ? 0.72 : 1) - 24,
        full = i < m.hearts,
        k = full ? (m.hearts === 1 ? 1 + Math.sin(this.now * 10) * 0.14 : 1) : 0.8;
      shape(c, full ? tones[s] : "#4a4f6e", 3.5, () => {
        c.moveTo(hx, hy + 10 * k);
        c.bezierCurveTo(hx - 20 * k, hy - 4 * k, hx - 10 * k, hy - 15 * k, hx, hy - 5 * k);
        c.bezierCurveTo(hx + 10 * k, hy - 15 * k, hx + 20 * k, hy - 4 * k, hx, hy + 10 * k);
      });
    }
    if (m.act === "stagger") for (let i = 0; i < 3; i++) {
      const a = this.now * 8 + (i * Math.PI * 2) / 3;
      shape(c, gold, 2.5, () => c.ellipse(x + Math.cos(a) * 32, y - tall + 6 + Math.sin(a) * 8, 5.5, 5.5, 0, 0, 7));
    }
  }
  /** Nearer the eye than this fighter, where the two cross on the picture. */
  private covers(s: Spar, m: Man) {
    const across = Math.cos(m.at) * top.radius,
      lean = Math.cos(s.a),
      r = Math.abs(lean) > 0.06 ? across / lean : -1;
    const depth = r > 0 && r < 350 ? Math.sin(s.a) * r : Math.sin(s.a) * 200;
    return depth > Math.sin(m.at) * top.radius;
  }
  /** A gull on the wind now and then: the only other thing up here. */
  private gull(c: Pen) {
    const k = (this.now * 0.07) % 1,
      flap = Math.sin(this.now * 9);
    this.cast.prop(c, "gull", mix(-420, 1140, k), 160 + Math.sin(this.now) * 20, 46, { sx: 1 + flap * 0.2, sy: 1 - flap * 0.12 });
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen,
      [low, high] = bout.spars;
    backdrop(c, stage, this.cast, "mast", 640, Math.max(1320, (stage.right - stage.left) * 1.05), cx, 0.9);
    this.gull(c);
    this.platform(c);
    this.shade(c, low);
    this.shade(c, high);
    const back = bout.spars.filter((s) => Math.sin(s.a) < 0),
      front = bout.spars.filter((s) => Math.sin(s.a) >= 0);
    for (const s of back) this.spar(c, s);
    this.mast(c);
    const men = [...bout.men].sort((a, b) => (a.act === "hurt" ? -1 : b.act === "hurt" ? 1 : Math.sin(a.at) - Math.sin(b.at)));
    for (const s of front) if (!men.some((m) => this.covers(s, m))) this.spar(c, s);
    for (const m of men) {
      this.fighter(c, m.side);
      for (const s of front) if (this.covers(s, m) && !men.slice(men.indexOf(m) + 1).some((n) => this.covers(s, n))) this.spar(c, s);
    }
    this.sign(c);
    this.fx.draw(c);
  }
  hud(): Hud {
    const { men, time, tell: soon, change } = this.bout;
    const side = (m: Man) => [{ label: "Shoulder", value: 1 - m.cool / top.shove.cool, tone: m.cool <= 0 ? gold : "#4bb8ff" }];
    return {
      goal: top.hearts,
      meters: [side(men[0]), side(men[1])],
      middle: String(Math.floor(time)),
      hint: soon > 0 ? (change === "swap" ? "The arms swap heights!" : "It turns back!")
        : time < 4 ? "Jump the orange arm."
        : time > top.second && time < top.second + 4 ? "Duck the purple arm."
        : time > 11 && time < 15 ? "Run into them to shove. Duck to brace."
        : undefined,
    };
  }
}

export default kit<Dodge>({
  make: (o) => new Dodge(o),
  mind: (b, side, skill, temper, seed) => new DodgeMind(b, side, skill, temper, seed),
  Scene: DodgeScene,
});
