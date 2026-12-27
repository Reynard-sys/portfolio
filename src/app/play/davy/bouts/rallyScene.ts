import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { ease, gold, ink, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Batter, Rally, RallyMind, court } from "./rally";
import { kit } from "./roster";

const floor = 430,
  tall = 172,
  size = 74,
  mid = court.wide / 2;
const y = (h: number) => floor - h;
const heatTone = (speed: number) => (speed > 0.6 ? red : speed > 0.28 ? "#ff9a2e" : gold);

export class RallyScene extends Scene<Rally> {
  private squash = [1, 1];
  private stride = [0, 0];
  private kegSquash = 0;
  private spin = 0;
  private trail: { x: number; y: number }[] = [];
  /** The backdrop drops out behind the hardest hits. */
  private punch = -9;
  private punchAt = { x: 0, y: 0 };
  private tick = 0;

  focus() {
    // On a phone the court is as wide as the glass allows; elsewhere leave the side walls some air.
    const w = this.stage.w < this.stage.h ? 800 : 860;
    return { x: mid - w / 2, y: floor - 336, w, h: 400 };
  }
  /** Phones see the whole court from further away, so words are cut larger. */
  private get big() {
    return this.stage.w < this.stage.h ? 1.4 : 1;
  }
  spot(side: Side) {
    return { x: this.bout.men[side].x, y: floor - 100 };
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this,
      s = c.side ?? 0,
      p = c.power ?? 0,
      x = c.x ?? mid,
      at = y(c.y ?? 100);
    switch (c.kind) {
      case "serve":
        this.trail = [];
        sound.play("tick");
        break;
      case "swing": sound.play("swing", 0.3 + 0.5 * bout.speed); break;
      case "bounce": {
        const top = c.y === 1,
          by = y(top ? court.high + 24 : court.low - 24);
        sound.play("wood", 0.4 + p, 0.9 + p * 0.5);
        fx.puff(x, by, 3 + Math.round(p * 3), 9 + p * 8, 110);
        if (p > 0.35) fx.shards(x, by, 4, 260, "#b9743b");
        this.kegSquash = -0.24;
        stage.shake(0.08 + 0.2 * p);
        break;
      }
      case "bat":
      case "lob":
        sound.play("hit", 0.4 + p * 0.5, 0.9 + p * 0.5);
        sound.play("wood", 0.5, 1 + p * 0.4);
        fx.star(x, at, 34 + 44 * p, paper, heatTone(p));
        fx.shards(x, at, 5 + p * 8, 300 + 300 * p, gold, ink, s ? Math.PI : 0, 1.8);
        stage.shake(0.12 + 0.3 * p);
        this.hit(s);
        break;
      case "perfect":
        sound.play("slam", 0.55 + 0.45 * p, 1 + p * 0.3);
        sound.play("clash", 0.4);
        fx.star(x, at, 58 + 58 * p, paper, red);
        fx.ring(x, at, 70 + 70 * p);
        fx.shards(x, at, 10 + p * 12, 460 + 340 * p, paper, ink, s ? Math.PI : 0, 1.4);
        fx.word(p > 0.6 ? "SMASH!" : "PERFECT!", x, at - 92, (32 + 18 * p) * this.big, gold, 0.55);
        stage.shake(0.26 + 0.36 * p);
        stage.kick(0.02 + 0.04 * p);
        // Never more than one of these a second: it is a big change of light.
        if (p > 0.55 && this.punch < -1.2) {
          this.punch = 0.13;
          this.punchAt = { x, y: at };
          sound.duck(0.25);
        }
        this.hit(s);
        break;
      case "catch":
        sound.play("slap", 0.6);
        fx.puff(x, at, 5, 12, 140);
        fx.word("CAUGHT", x, at - 84, 26 * this.big);
        this.squash[s] = 0.84;
        this.kegSquash = -0.3;
        break;
      case "fake":
        sound.play("swing", 0.3, 1.2);
        this.squash[s] = 1.08;
        break;
      case "throw":
        sound.play("heave", 0.5 + p);
        fx.puff(this.bout.men[s].x, floor, 4, 11, 120);
        this.hit(s);
        break;
      case "blow": {
        const by = Math.min(at, floor - 40);
        sound.play("boom", p);
        this.impact(p >= 1 ? "final" : "heavy", x, by);
        fx.star(x, by, 120 + 50 * p, "#ffe9a0", "#ff7a2b");
        fx.puff(x, by, 12, 30, 260, "#6b6280", "#40395c");
        fx.shards(x, by, 16, 620, "#b9743b", ink);
        fx.word({ past: s ? "PAST THEM!" : "PAST YOU!", hands: "TOO LONG!", fuse: "BOOM!", floor: "DROPPED!" }[c.text as "past"], mid, floor - 225, 50 * this.big, s ? gold : paper, 0.9);
        sound.play("cheer", p);
        this.squash[s] = 1.16;
        this.trail = [];
        if (!c.power || p < 1) sound.play(s ? "point" : "bad");
        break;
      }
    }
  }
  private hit(s: Side) {
    this.squash[s] = 0.88;
    this.kegSquash = 0.34;
    this.trail = [];
  }

  step(dt: number) {
    super.step(dt);
    const { bout, sound } = this,
      { keg } = bout;
    sound.heat = mix(0.2, 1, bout.speed);
    this.punch -= dt;
    this.kegSquash = ease(this.kegSquash, 0, 14, dt);
    if (!keg.held && bout.freeze <= 0) this.spin += Math.sign(keg.vx) * (3 + 16 * bout.speed) * dt;
    else if (keg.held) this.spin = ease(this.spin, 0, 14, dt);
    if (this.spin > Math.PI * 2) this.spin -= Math.PI * 2;
    if (this.spin < -Math.PI * 2) this.spin += Math.PI * 2;
    if (keg.live && !keg.held && bout.freeze <= 0) {
      this.trail.push({ x: keg.x, y: y(keg.h) });
      if (this.trail.length > 9) this.trail.shift();
    }
    // The fuse ticks faster as it shortens. Your ears should know before your eyes.
    if (bout.phase === "play" && keg.live) {
      this.tick -= dt * (keg.held ? 2.2 : 1);
      if (this.tick <= 0) {
        this.tick = mix(0.1, 0.62, sat(bout.fuse / 9));
        sound.play("tick", 0.4, bout.fuse < 3.5 ? 1.5 : 1);
      }
    }
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 13, dt);
      const m = bout.men[s];
      if (m.moving) {
        const before = Math.floor(this.stride[s] / 4);
        this.stride[s] += this.cast.stride(this.players[s], tall, dt * court.run * m.moving * m.face);
        if (Math.floor(this.stride[s] / 4) !== before) sound.play("step");
      }
    }
  }

  private cel(m: Batter, s: Side): CelName {
    const { bout } = this;
    switch (m.act) {
      case "swing": return m.t < 0.035 ? "coil" : "strike";
      case "stance": return "reach";
      case "rest": return m.t < 0.17 ? "follow" : "idle1";
      case "hold": return "reach";
      case "throw": return "windup";
      case "fake": return m.t < 0.13 ? "windup" : m.t < 0.2 ? "coil" : "reach";
      case "hurt": return m.t < 0.3 || bout.verdict ? (bout.verdict && m.t > 0.4 ? "down" : "hurt") : "crouch";
      case "win": return bout.verdict || m.t < 0.6 ? "win" : "idle0";
      default: {
        if (m.moving) return runLoop[((Math.floor(this.stride[s]) % 8) + 8) % 8];
        const { keg } = bout;
        // Weight drops as it closes in: the anticipation before the swing.
        if (!keg.held && keg.live && keg.to === s && Math.abs(keg.x - m.x) < 330) return "coil";
        return Cast.loop(idleLoop, this.now + s * 0.4, 6);
      }
    }
  }
  private batter(s: Side) {
    const c = this.stage.pen,
      m = this.bout.men[s];
    let lift = 0,
      turn = 0,
      x = m.x;
    if (m.act === "hurt") {
      const k = sat(m.t / 0.34);
      lift = Math.sin(k * Math.PI) * 54;
      turn = -m.face * Math.sin(k * Math.PI) * 0.35;
      if (this.bout.freeze > 0) x += Math.sin(this.now * 130) * 7;
    } else if (m.act === "win" && !this.bout.verdict) lift = Math.abs(Math.sin(m.t * 9)) * 26 * sat(1.2 - m.t);
    else if (m.moving) turn = m.moving * 0.05;
    const h = this.squash[s];
    shape(c, "#0c10244d", 0, () => c.ellipse(m.x, floor + 3, 46 - lift * 0.25, 8, 0, 0, 7));
    this.cast.draw(c, this.players[s], this.cel(m, s), x, floor - lift, tall, { stride: this.stride[s], face: m.face, sx: 1 / h, sy: h, turn });
  }

  /** Posts, a lashed spar overhead and padded walls: everything the keg can touch is drawn as solid. */
  private frame() {
    const c = this.stage.pen,
      top = y(court.high + 34);
    c.fillStyle = "#ffe9b8";
    c.fillRect(mid - 3, floor + 8, 6, 26);
    for (const s of [0, 1] as const) {
      const x = s ? court.wide : 0,
        out = s ? 1 : -1,
        tone = s ? "#2f7fe0" : "#e8433a",
        dark = s ? "#1c56a6" : "#ad2a2c";
      shape(c, "#8a4f2c", 4, () => c.rect(x + (out > 0 ? 0 : -26), top - 20, 26, floor - top + 32));
      c.fillStyle = "#6d3a22";
      c.fillRect(x + (out > 0 ? 14 : -26), top - 18, 11, floor - top + 28);
      // One continuous painted bumper rail per goal post (not segmented pips).
      const bx = x + (out > 0 ? -3 : -11);
      shape(c, tone, 3.5, () => c.roundRect(bx, top + 6, 14, floor - top, 6));
      c.fillStyle = dark;
      c.fillRect(x + (out > 0 ? 4 : -9), top + 10, 5, floor - top - 8);
      for (const ly of [top + 30, floor - 28]) {
        shape(c, "#f0d7a0", 2.5, () => c.roundRect(bx - 3, ly, 20, 12, 4));
      }
    }
    shape(c, "#a8683a", 4, () => c.roundRect(-44, top - 18, court.wide + 88, 20, 8));
    c.fillStyle = "#7c4526";
    c.fillRect(-40, top - 7, court.wide + 80, 7);
    for (let i = 0; i <= 5; i++) {
      const x = (i * court.wide) / 5;
      shape(c, "#f0d7a0", 3, () => c.roundRect(x - 9, top - 22, 18, 28, 5));
      c.fillStyle = "#c9a566";
      c.fillRect(x - 6, top - 10, 12, 3);
    }
  }
  private drawKeg() {
    const { keg, fuse, speed, phase } = this.bout;
    if (!keg.live) return;
    const c = this.stage.pen,
      at = y(keg.h),
      flying = !keg.held;
    if (keg.pull) {
      const k = sat((keg.h - court.low) / 270);
      shape(c, "#0c10244d", 0, () => c.ellipse(keg.land, floor + 5, 40, 9, 0, 0, 7));
      for (const [w, tone] of [[10, ink], [5, paper]] as const) {
        c.beginPath();
        c.ellipse(keg.land, floor + 5, 40 + 62 * k, 9 + 14 * k, 0, 0, 7);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
    } else if (flying) shape(c, "#0c10244d", 0, () => c.ellipse(keg.x, floor + 4, 30 - keg.h * 0.05, 6, 0, 0, 7));
    // One solid tail that thins to a point. It gets longer, wider and hotter with speed.
    const t = this.trail;
    if (flying && t.length > 2 && speed > 0.02) {
      for (const [w, tone] of [[mix(17, 32, speed), heatTone(speed)], [mix(7, 17, speed), paper]] as const) {
        const left: [number, number][] = [],
          right: [number, number][] = [];
        t.forEach((p, i) => {
          const a = t[Math.max(0, i - 1)],
            b = t[Math.min(t.length - 1, i + 1)],
            d = Math.hypot(b.x - a.x, b.y - a.y) || 1,
            r = (w * i) / (t.length - 1);
          left.push([p.x - ((b.y - a.y) / d) * r, p.y + ((b.x - a.x) / d) * r]);
          right.unshift([p.x + ((b.y - a.y) / d) * r, p.y - ((b.x - a.x) / d) * r]);
        });
        shape(c, tone, tone === paper ? 0 : 3.5, () => poly(c, [...left, ...right]));
      }
    }
    const along = flying ? Math.atan2(-keg.vh, keg.vx) : 0,
      stretch = 1 + this.kegSquash + (flying ? 0.16 * speed : 0),
      shiver = fuse < 3.5 && phase === "play" ? Math.sin(this.now * 60) * 2.5 : 0;
    c.save();
    c.translate(keg.x + shiver, at);
    c.rotate(along);
    c.scale(stretch, 1 / stretch);
    c.rotate(-along);
    this.cast.prop(c, "keg", 0, 0, size, { turn: this.spin });
    c.restore();
    // Fuse left, as a ring you can read without looking away from the keg.
    if (phase === "play" && (keg.held || fuse < 5)) {
      const k = sat(fuse / court.fuse);
      for (const [w, tone, arc] of [[11, ink, 1], [6, "#6b4a35", 1], [6, fuse < 3.5 ? red : gold, k]] as const) {
        c.beginPath();
        c.arc(keg.x, at, 50, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * arc);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
    }
  }
  /** Your bat's reach. It turns warm while the keg is inside it: that is the moment to swing. */
  private reach() {
    const { keg, men, phase } = this.bout,
      m = men[0];
    if (phase !== "play" || keg.to !== 0 || keg.held || m.act !== "ready") return;
    const c = this.stage.pen,
      ahead = keg.x - m.x,
      now = ahead > -16 && ahead < court.reach && keg.h < court.zone,
      sweet = now && (keg.pull > 0 ? keg.h < 85 : ahead < Math.max(32, Math.abs(keg.vx) * 0.042));
    for (const [w, tone] of [[sweet ? 15 : now ? 12 : 8, ink], [sweet ? 9 : now ? 7 : 4, sweet ? "#ff7a2b" : now ? gold : paper]] as const) {
      c.beginPath();
      c.arc(m.x - 10, floor - 92, court.reach + 12, -0.75, 0.6);
      c.setLineDash(now ? [] : [2, 17]);
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.stroke();
    }
    c.setLineDash([]);
  }
  /** Hardest hits drop the harbour for a beat: only the two of them and the keg. */
  private burst() {
    const { stage } = this,
      c = stage.pen,
      { x, y: at } = this.punchAt;
    c.fillStyle = "#1b2150";
    c.fillRect(stage.left, stage.top, stage.right - stage.left, stage.bottom - stage.top);
    c.fillStyle = "#ff7a2b";
    c.beginPath();
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + 0.1 * Math.sin(i * 5),
        w = 0.05 + 0.03 * Math.sin(i * 3.7);
      c.moveTo(x + Math.cos(a) * 110, at + Math.sin(a) * 110);
      c.lineTo(x + Math.cos(a - w) * 1700, at + Math.sin(a - w) * 1700);
      c.lineTo(x + Math.cos(a + w) * 1700, at + Math.sin(a + w) * 1700);
    }
    c.fill();
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    if (this.punch > 0 && !stage.calm) {
      this.burst();
      c.fillStyle = "#3a2447";
      c.fillRect(stage.left, floor + 12, stage.right - stage.left, stage.bottom - floor);
    } else backdrop(c, stage, this.cast, "harbour", floor - 36, 1280, mid, 0.8);
    this.frame();
    const front: Side = bout.keg.to;
    this.batter(other(front));
    this.batter(front);
    this.reach();
    this.drawKeg();
    this.fx.draw(c);
  }
  hud(): Hud {
    const { bout } = this,
      m = bout.men[0];
    let hint: string | undefined;
    if (bout.phase === "serve") hint = bout.server === 0 ? "Your serve. Aim and press {A}." : "Their serve.";
    else if (m.act === "hold") hint = "Aim, then release {A}. ({B} to fake)";
    else if (bout.points < 2 && bout.keg.to === 0 && !bout.keg.held && bout.keg.live)
      hint = bout.keg.pull ? "Meet the lob on the ring!" : bout.points === 0 ? "Press {A} on gold. Hold to catch." : "Press {A} on gold, or {B} to lob.";
    return {
      goal: court.goal,
      meters: [[], []],
      middle: bout.phase === "play" ? String(Math.max(0, Math.ceil(bout.fuse))) : "",
      hint,
    };
  }
}

export default kit<Rally>({
  make: (o) => new Rally(o),
  mind: (b, side, skill, temper, seed) => new RallyMind(b, side, skill, temper, seed),
  Scene: RallyScene,
});
