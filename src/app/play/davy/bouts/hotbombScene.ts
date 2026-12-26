import { backdrop } from "../core/backdrop";
import type { Cue, Side } from "../core/bout";
import { clamp, other } from "../core/bout";
import { Cast, CelName, idleLoop, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { ease, gold, ink, lettering, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Bomb, HotBomb, HotBombMind, Sailor, deck, throwDist } from "./hotbomb";
import { kit } from "./roster";

const floor = 430,
  tall = 178,
  bombSize = 86,
  mid = deck.wide / 2;
const y = (h: number) => floor - h;
const heatTone = (heat: number) => (heat >= 2 ? red : heat === 1 ? "#ff8a1f" : gold);

export class HotBombScene extends Scene<HotBomb> {
  private squash = [1, 1];
  private stride = [0, 0];
  private feet = [deck.wide - 190, 190];
  private heartPop = [0, 0];
  private bombSquash = 0;
  private spin = 0;
  private tick = 0;
  private tickPop = 0;
  private trail: { x: number; y: number }[] = [];
  /** Backdrop drops to speedlines on the biggest blasts. */
  private punch = -9;
  private punchAt = { x: mid, y: floor - 100 };

  protected setup() {
    this.feet = [this.bout.men[0].x, this.bout.men[1].x];
  }
  focus() {
    const [a, b] = this.bout.men,
      bx = this.bout.bomb?.x ?? mid;
    if (this.stage.w < this.stage.h) {
      // Portrait phone: track both pirates and the bomb closely so fighters stay large and readable.
      const lo = Math.min(a.x, b.x, bx) - 90,
        hi = Math.max(a.x, b.x, bx) + 90;
      const w = clamp(hi - lo, 480, 740);
      const cx = clamp((lo + hi) / 2, w / 2 - 14, deck.wide - w / 2 + 14);
      return { x: cx - w / 2, y: floor - 340, w, h: 416 };
    }
    return { x: mid - 430, y: floor - 350, w: 860, h: 422 };
  }
  private get big() {
    return this.stage.w < this.stage.h ? 1.35 : 1;
  }
  spot(side: Side) {
    return { x: this.bout.men[side].x, y: floor - 100 };
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this,
      s = c.side ?? 0,
      p = c.power ?? 0,
      x = c.x ?? mid,
      at = y(c.y ?? 108);
    switch (c.kind) {
      case "light":
        this.trail = [];
        this.spin = 0;
        this.tick = 0.25;
        sound.play("whistle", 0.35, 0.9);
        break;
      case "wind":
        sound.play("charge", 0.45, 1);
        this.squash[s] = 0.9;
        break;
      case "feint":
        sound.play("tick", 0.5, 1.3);
        fx.word("FAKE!", x, floor - tall - 18, 26 * this.big, "#a9d8ff", 0.48);
        this.squash[s] = 1.08;
        break;
      case "throw":
        sound.play("heave", 0.55 + p * 0.4, 0.95 + p * 0.2);
        fx.puff(bout.men[s].x, floor, 4, 11, 110);
        this.squash[s] = 1.12;
        this.bombSquash = 0.28;
        this.trail = [];
        break;
      case "swat":
        sound.play("swing", 0.45, 1.05);
        this.squash[s] = 0.92;
        break;
      case "arm":
        sound.play("tick", 0.5, 0.85);
        this.squash[s] = 0.94;
        break;
      case "block":
        sound.play("parry", 0.65, 1);
        sound.duck(0.2);
        fx.star(x, floor - 104, 52, paper, "#58d7ff");
        fx.ring(x, floor - 104, 68, "#c9f4ff");
        fx.word("BLOCKED!", x, floor - tall - 24, 28 * this.big, "#9beaff", 0.55);
        stage.shake(0.2);
        this.squash[s] = 1.1;
        break;
      case "steal":
        sound.play("slap", 0.75, 1.1);
        fx.star(x, floor - 104, 46, paper, gold);
        fx.shards(x, floor - 104, 7, 320, gold);
        fx.word("STOLEN!", x, floor - tall - 24, 28 * this.big, gold, 0.55);
        stage.shake(0.18);
        this.squash[s] = 0.88;
        this.bombSquash = -0.26;
        break;
      case "take":
        sound.play("pick", 0.55, 1 + p * 0.2);
        fx.puff(x, floor - 12, 4, 10, 95);
        this.squash[s] = 0.88;
        this.bombSquash = -0.22;
        break;
      case "stuck":
        sound.play("thud", 0.7 + p * 0.3, 0.95 + p * 0.25);
        fx.star(x, floor - 106, 36 + 22 * p, paper, heatTone(bout.heat));
        fx.puff(x, floor - 96, 5, 12, 120);
        if (bout.heat >= 1) fx.word(bout.heat === 2 ? "CAUGHT HOT!" : "TAGGED!", x, floor - tall - 24, 28 * this.big, heatTone(bout.heat), 0.55);
        stage.shake(0.14 + 0.16 * p);
        this.squash[s] = 0.84;
        this.bombSquash = -0.32;
        this.trail = [];
        break;
      case "return":
        sound.play("slam", 0.55 + 0.4 * p, 1.1 + p * 0.25);
        sound.play("slap", 0.6, 1.2);
        fx.star(x, floor - 104, 48 + 34 * p, paper, heatTone(bout.heat));
        fx.ring(x, floor - 104, 62 + 34 * p, paper);
        fx.shards(x, floor - 104, 8 + 6 * p, 380, gold, ink, s ? Math.PI : 0, 1.5);
        fx.word("SWATTED!", x, floor - tall - 26, 32 * this.big, gold, 0.55);
        stage.shake(0.24 + 0.2 * p);
        stage.kick(0.025);
        this.squash[s] = 0.86;
        this.bombSquash = 0.36;
        this.trail = [];
        break;
      case "land":
        sound.play("wood", 0.65, 0.85);
        fx.puff(x, floor, 4, 10, 110, "#e3cf9e", "#a87a4f");
        this.bombSquash = -0.3;
        this.trail = [];
        break;
      case "red":
        sound.play("warn", 0.65, 1.1);
        fx.word("HOT!", bout.bomb?.x ?? mid, y((bout.bomb?.h ?? 90) + 95), 32 * this.big, "#ff8a1f", 0.55);
        break;
      case "swell":
        sound.play("warn", 0.9, 1.45);
        fx.ring(x, y(bout.bomb?.h ?? 90), 80, red);
        stage.shake(0.15);
        break;
      case "coin":
        sound.play("coin", 0.55 + p * 0.3, 1 + p * 0.25);
        fx.shards(x, floor - tall - 4, 3 + Math.round(p * 3), 200, gold, ink, -Math.PI / 2, 1.2);
        fx.word(p >= 1 ? "+24" : p > 0 ? "+14" : "+7", x, floor - tall - 18, 22 * this.big, gold, 0.42);
        break;
      case "blow": {
        const by = Math.min(at, floor - 34);
        sound.play("boom", 0.85 + 0.15 * p);
        this.impact(p >= 1 ? "final" : "heavy", x, by);
        fx.star(x, by, 130 + 44 * p, "#ffe9a0", "#ff6b1f");
        fx.puff(x, by, 14, 34, 280, "#6b6280", "#3b3556");
        fx.shards(x, by, 18, 620, "#ffdc4b", ink);
        fx.shards(x, by, 10, 480, "#b9743b", ink);
        const label = c.text === "both" ? "BOTH BLASTED!" : c.text === "one" ? (c.side === 0 ? "BLASTED!" : "GOT 'EM!") : "BOOM!";
        const tone = c.text === "one" && c.side === 1 ? gold : c.text === "none" ? paper : red;
        fx.word(label, mid, floor - 235, 48 * this.big, tone, 0.9);
        if (c.text === "both") this.heartPop = [1, 1];
        else if (c.text === "one" && c.side !== undefined) this.heartPop[c.side] = 1;
        if (p >= 1 || c.text === "both") {
          this.punch = 0.15;
          this.punchAt = { x, y: by };
          sound.duck(0.3);
        }
        sound.play(c.text === "one" && c.side === 1 ? "cheer" : c.text === "one" ? "gasp" : "wood", p);
        if (p < 1 && c.text === "one") sound.play(c.side === 1 ? "point" : "bad");
        this.trail = [];
        break;
      }
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout, sound } = this,
      b = bout.bomb;
    this.punch -= dt;
    this.tickPop = Math.max(0, this.tickPop - dt);
    this.bombSquash = ease(this.bombSquash, 0, 14, dt);
    if (b) {
      sound.heat = mix(0.25, 1, sat(b.age / b.most) * 0.7 + (b.swell > 0 ? 0.3 : 0));
      if (b.state === "fly" && bout.freeze <= 0) {
        const dir = Math.sign(b.b - b.a) || 1;
        this.spin += dir * (5 + 6 * bout.heat) * dt;
        this.trail.push({ x: b.x, y: y(b.h) });
        if (this.trail.length > 9) this.trail.shift();
      } else {
        this.spin = ease(this.spin, 0, 10, dt);
      }
      // Faster tick as the fuse burns down; unmistakable cadence in the red and swell.
      if (b.state !== "drop" && !bout.verdict) {
        this.tick -= dt;
        if (this.tick <= 0) {
          const frac = sat(b.age / b.most);
          this.tick = b.swell > 0 ? 0.095 : bout.heat === 1 ? mix(0.26, 0.14, sat((b.age - b.safe) / Math.max(0.1, b.most - b.safe))) : mix(0.56, 0.28, frac);
          this.tickPop = 0.075;
          sound.play("tick", b.swell > 0 ? 0.75 : 0.45, b.swell > 0 ? 1.75 : bout.heat === 1 ? 1.35 : 0.95 + frac * 0.2);
          if (bout.heat >= 1) this.fx.shards(b.x + 8, y(b.h) - 42, 2, 170, b.swell > 0 ? red : gold, ink, -Math.PI / 2, 2.2);
        }
      }
    } else {
      sound.heat = 0.2;
    }
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 13, dt);
      this.heartPop[s] = ease(this.heartPop[s], 0, 9, dt);
      const m = bout.men[s],
        moved = Math.abs(m.x - this.feet[s]);
      this.feet[s] = m.x;
      if (m.way && moved < 40) {
        const before = Math.floor(this.stride[s] / 4);
        this.stride[s] += moved / 18;
        if (Math.floor(this.stride[s] / 4) !== before) sound.play("step");
      }
    }
  }

  private cel(m: Sailor, s: Side): CelName {
    const { bout } = this,
      b = bout.bomb;
    switch (m.act) {
      case "wind": return m.t < deck.wind ? "windup" : "coil";
      case "swat": return m.t < deck.swat.from ? "coil" : m.t < deck.swat.from + deck.swat.live ? "strike" : "follow";
      case "arm": return "guard";
      case "rest": return m.t < 0.08 ? "follow" : "idle1";
      case "stagger": return "hurt";
      case "blown": return bout.verdict && m.t > 0.35 ? "down" : m.t < 0.45 ? "hurt" : "crouch";
      case "win": return "win";
      default: {
        if (m.way) return runLoop[Math.floor(this.stride[s]) % 8];
        if (b && b.state === "fly" && b.by !== s && Math.abs(b.b - m.x) < 150) return "coil";
        if (b && b.owner === s && bout.heat >= 1) return "crouch";
        return Cast.loop(idleLoop, this.now + s * 0.4, 5.5);
      }
    }
  }

  private sailor(s: Side) {
    const c = this.stage.pen,
      { bout } = this,
      m = bout.men[s];
    let x = m.x,
      lift = 0,
      turn = 0,
      sy = 1;
    if (m.act === "blown") {
      const k = sat(m.t / 0.45);
      lift = Math.sin(k * Math.PI) * 62;
      turn = -m.face * Math.sin(k * Math.PI) * 0.45;
      if (bout.freeze > 0) x += Math.sin(this.now * 130) * 7;
    } else if (m.act === "wind") {
      const k = sat((m.t - deck.wind) / deck.charge);
      x += Math.sin(this.now * 75) * 2.2 * k;
      turn = -m.face * (0.06 + 0.1 * k);
      sy = 1 - 0.05 * k;
    } else if (m.act === "stagger") {
      turn = Math.sin(m.t * 16) * 0.07;
    } else if (m.act === "win") {
      lift = Math.abs(Math.sin(m.t * 8)) * 24 * sat(1.4 - m.t);
    } else if (m.way) {
      turn = m.way * 0.05;
    }
    const h = this.squash[s] * sy;
    shape(c, "#0c10244d", 0, () => c.ellipse(m.x, floor + 3, 46 - lift * 0.22, 8, 0, 0, 7));
    this.cast.draw(c, this.players[s], this.cel(m, s), x, floor - lift, tall, { face: m.face, sx: 1 / h, sy: h, turn });

    // Stiff-arm guard arc: visually clear counter to a steal.
    if (m.act === "arm" && m.t < deck.arm.live + 0.06) {
      for (const [w, tone] of [[10, ink], [5, "#8ff0ff"]] as const) {
        c.beginPath();
        c.arc(m.x + m.face * 22, floor - 96, 56, m.face > 0 ? -0.9 : Math.PI - 0.9, m.face > 0 ? 0.9 : Math.PI + 0.9);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
    }
    // Swat swipe crescent on live frames.
    if (m.act === "swat" && m.t >= deck.swat.from && m.t < deck.swat.from + deck.swat.live) {
      for (const [w, tone] of [[12, ink], [6, paper]] as const) {
        c.beginPath();
        c.arc(m.x + m.face * 18, floor - 96, deck.swat.reach - 18, m.face > 0 ? -0.7 : Math.PI - 0.7, m.face > 0 ? 0.65 : Math.PI + 0.65);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
    }
    // Staggered stars above head.
    if (m.act === "stagger") {
      for (let i = 0; i < 3; i++) {
        const a = this.now * 6.5 + (i * Math.PI * 2) / 3;
        shape(c, gold, 2.5, () => c.ellipse(m.x + Math.cos(a) * 32, floor - tall - 4 + Math.sin(a) * 7, 5.5, 5.5, 0, 0, 7));
      }
    }
  }

  /** Solid deck posts at both edges, plank continuation on tall phones, and the hearts + gold apron. */
  private deckProps() {
    const { stage, bout } = this,
      c = stage.pen;
    // Continue cel deck planks cleanly below the painting on tall portrait screens.
    if (stage.bottom > floor + 64) {
      c.fillStyle = "#91532d";
      c.fillRect(stage.left, floor + 64, stage.right - stage.left, stage.bottom - (floor + 64));
      c.fillStyle = "#6e3c1f";
      for (let py = floor + 74; py < stage.bottom; py += 28) c.fillRect(stage.left, py, stage.right - stage.left, 4);
    }
    // Chalk centre mark on the planks.
    c.fillStyle = "#ffe9b8";
    c.fillRect(mid - 3, floor + 6, 6, 18);
    // Boundary posts marking the playable deck rails.
    for (const s of [0, 1] as const) {
      const px = s ? deck.wide - deck.edge + 30 : deck.edge - 30,
        tone = s ? "#2f7fe0" : "#e8433a";
      shape(c, "#7d4525", 4, () => c.roundRect(px - 11, floor - 146, 22, 162, 6));
      c.fillStyle = "#5c3018";
      c.fillRect(px + (s ? -9 : 1), floor - 142, 8, 154);
      shape(c, tone, 3.5, () => c.roundRect(px - 14, floor - 134, 28, 22, 5));
      shape(c, "#f0d7a0", 3.5, () => c.ellipse(px, floor - 150, 14, 10, 0, 0, 7));
    }
    // Lower deck apron: three hearts and gold purse total per side (tracks camera center on portrait).
    const portrait = stage.w < stage.h,
      anchor = portrait ? clamp(stage.x, 225, deck.wide - 225) : mid,
      ay = portrait ? floor + 44 : floor + 37,
      scale = portrait ? 1.1 : 1;
    for (const s of [0, 1] as const) {
      const lefts = deck.blasts - bout.score[other(s)];
      const pop = 1 + this.heartPop[s] * 0.25;
      const dir = s ? 1 : -1;
      for (let i = 0; i < deck.blasts; i++) {
        const hx = anchor + dir * (126 + i * 33) * scale,
          alive = i < lefts;
        this.heart(hx, ay, (alive ? 14 * (i === lefts - 1 ? pop : 1) : 11.5) * scale, alive);
      }
      const gx = anchor + dir * 78 * scale,
        m = bout.men[s];
      this.cast.prop(c, "coins", gx, ay, 34 * scale);
      lettering(c, String(Math.floor(m.gold)), anchor + dir * 40 * scale, ay + 2, 22 * scale, bout.bomb?.owner === s ? gold : paper, { rim: 0.24 });
    }
  }

  private heart(x: number, hy: number, r: number, alive: boolean) {
    const c = this.stage.pen;
    c.save();
    c.translate(x, hy);
    shape(c, alive ? red : "#3b262d", 3.5, () => {
      c.moveTo(0, r * 0.9);
      c.bezierCurveTo(-r * 1.35, r * 0.1, -r * 1.2, -r * 0.95, 0, -r * 0.35);
      c.bezierCurveTo(r * 1.2, -r * 0.95, r * 1.35, r * 0.1, 0, r * 0.9);
      c.closePath();
    });
    if (alive) shape(c, "#ff917d", 0, () => c.ellipse(-r * 0.36, -r * 0.22, r * 0.24, r * 0.16, -0.5, 0, 7));
    c.restore();
  }

  /** Live arc and landing ring while the player holds A to choose throw distance. */
  private drawAim() {
    const { bout } = this,
      m = bout.men[0],
      b = bout.bomb;
    if (m.act !== "wind" || !b || b.owner !== 0) return;
    const c = this.stage.pen,
      land = clamp(m.x + m.face * throwDist(m.t), deck.edge, deck.wide - deck.edge),
      ax = m.x + m.face * 30,
      far = Math.abs(land - m.x),
      peak = 92 + far * 0.24,
      tone = heatTone(bout.heat);
    for (let i = 1; i <= 7; i++) {
      const k = i / 8,
        px = mix(ax, land, k),
        py = y(mix(118, 24, k) + peak * 4 * k * (1 - k));
      shape(c, tone, 3, () => c.ellipse(px, py, 6, 6, 0, 0, 7));
    }
    for (const [w, col] of [[10, ink], [5, tone]] as const) {
      c.beginPath();
      c.ellipse(land, floor + 4, 34, 9, 0, 0, 7);
      c.lineWidth = w;
      c.strokeStyle = col;
      c.stroke();
    }
  }

  /** Swat reach arc: turns warm gold at the exact instant an incoming hot bomb can be swatted back. */
  private drawReach() {
    const { bout } = this,
      b = bout.bomb,
      m = bout.men[0];
    if (!b || b.state !== "fly" || b.by !== 1 || bout.heat === 0 || m.act !== "free") return;
    const c = this.stage.pen,
      face = b.x >= m.x ? 1 : -1,
      gap = (b.x - m.x) * face,
      now = gap > -34 && gap < deck.swat.reach && b.h <= 220;
    for (const [w, tone] of [[now ? 12 : 8, ink], [now ? 7 : 4, now ? gold : paper]] as const) {
      c.beginPath();
      c.arc(m.x, floor - 96, deck.swat.reach, face > 0 ? -0.75 : Math.PI - 0.75, face > 0 ? 0.55 : Math.PI + 0.55);
      c.setLineDash(now ? [] : [2, 16]);
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.stroke();
    }
    c.setLineDash([]);
  }

  /** Visual position of the bomb: held out at chest height so faces stay clear, and cocked overhead on wind-up. */
  private bombPos(b: Bomb) {
    if (b.state === "held" && b.owner !== null) {
      const m = this.bout.men[b.owner];
      if (m.act === "wind") {
        const k = sat((m.t - deck.wind) / deck.charge);
        return { x: m.x - m.face * (18 + 14 * k), h: 168 + 10 * k };
      }
      return { x: m.x + m.face * 44, h: 86 };
    }
    return { x: b.x, h: b.h };
  }

  private drawBomb(b: Bomb) {
    const c = this.stage.pen,
      { bout } = this,
      pos = this.bombPos(b),
      at = y(pos.h),
      heat = bout.heat;

    // Ground markers: drop ring, flight landing spot, or swell blast radius.
    if (b.state === "drop") {
      const k = sat(1 - b.t / b.time);
      shape(c, "#0c10244d", 0, () => c.ellipse(b.x, floor + 4, 36 * (1 - 0.4 * k), 8, 0, 0, 7));
      for (const [w, tone] of [[9, ink], [4.5, paper]] as const) {
        c.beginPath();
        c.ellipse(b.x, floor + 4, 32 + 54 * k, 8 + 13 * k, 0, 0, 7);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
    } else if (b.state === "fly") {
      shape(c, "#0c10244d", 0, () => c.ellipse(b.x, floor + 4, Math.max(12, 30 - b.h * 0.05), 6, 0, 0, 7));
      const ringCol = heat >= 1 ? heatTone(heat) : paper;
      for (const [w, tone] of [[9, ink], [4.5, ringCol]] as const) {
        c.beginPath();
        c.ellipse(b.b, floor + 4, 34, 9, 0, 0, 7);
        c.setLineDash(heat >= 1 ? [] : [10, 8]);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
      c.setLineDash([]);
    } else if (b.state === "lie") {
      shape(c, "#0c10244d", 0, () => c.ellipse(b.x, floor + 4, 30, 7, 0, 0, 7));
    }

    // Swell danger zone on the planks: makes the blast radius readable before detonation.
    if (b.swell > 0) {
      const pulse = Math.floor(this.now * 16) % 2 === 0;
      for (const [w, tone] of [[10, ink], [5, pulse ? red : gold]] as const) {
        c.beginPath();
        c.ellipse(b.x, floor + 4, deck.blast, 22, 0, 0, 7);
        c.setLineDash([18, 12]);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
      c.setLineDash([]);
    }

    // Solid flat cel ribbon trail in flight.
    const t = this.trail;
    if (b.state === "fly" && t.length > 2) {
      const outer = heat === 0 ? "#9fdcff" : heatTone(heat);
      for (const [w, tone] of [[mix(16, 26, heat / 2), outer], [mix(6, 13, heat / 2), paper]] as const) {
        const left: [number, number][] = [],
          right: [number, number][] = [];
        t.forEach((p, i) => {
          const a = t[Math.max(0, i - 1)],
            nb = t[Math.min(t.length - 1, i + 1)],
            d = Math.hypot(nb.x - a.x, nb.y - a.y) || 1,
            r = (w * i) / (t.length - 1);
          left.push([p.x - ((nb.y - a.y) / d) * r, p.y + ((nb.x - a.x) / d) * r]);
          right.unshift([p.x + ((nb.y - a.y) / d) * r, p.y - ((nb.x - a.x) / d) * r]);
        });
        shape(c, tone, tone === paper ? 0 : 3.5, () => poly(c, [...left, ...right]));
      }
    }

    // Drawn bomb prop body (clipped tightly along the collar rim so zero baked-in spark peeks through).
    const swellK = sat(b.swell / deck.swell),
      grow = b.swell > 0 ? 1 + 0.34 * swellK + 0.08 * Math.sin(this.now * 58) : 1 + (this.tickPop > 0 ? 0.06 : 0),
      shiver = b.swell > 0 ? Math.sin(this.now * 90) * 5 : heat === 1 ? Math.sin(this.now * 60) * 2.2 : 0,
      stretch = 1 + this.bombSquash,
      k = bombSize / 286,
      ox = 10 * k,
      oy = -42 * k;

    c.save();
    c.translate(pos.x + shiver, at);
    c.scale(grow * stretch, grow / stretch);

    // Hot outer alarm rim while swelling.
    if (b.swell > 0) {
      const hot = Math.floor(this.now * 18) % 2 === 0;
      shape(c, hot ? red : gold, 4, () => c.arc(0, 0, 35, 0, Math.PI * 2));
    }

    // Rotate the iron body slightly in flight; keep fuse upright enough to read clearly.
    c.save();
    if (b.state === "fly") c.rotate(Math.sin(this.spin) * 0.25);
    c.beginPath();
    poly(c, [
      [-120 * k + ox, -68 * k + oy],
      [-34 * k + ox, -72 * k + oy],
      [34 * k + ox, -54 * k + oy],
      [48 * k + ox, -14 * k + oy],
      [120 * k + ox, -14 * k + oy],
      [120 * k + ox, 150 * k + oy],
      [-120 * k + ox, 150 * k + oy],
    ]);
    c.clip();
    this.cast.prop(c, "bomb", ox, oy, bombSize);
    c.restore();

    // Clean collar socket cap at top of the drawn iron bomb.
    const capX = ox - 1 * k,
      capY = oy - 59 * k;
    shape(c, "#2c3148", 3, () => c.ellipse(capX, capY, 10, 4.5, 0.16, 0, Math.PI * 2));

    // Visibly shortening fuse rope curving away from the carrier's face, with the uncertain red band marked.
    const remain = b.swell > 0 ? 0 : sat(1 - b.age / b.most),
      redFrac = sat((b.most - b.safe) / b.most),
      fuseDir = b.state === "held" && b.owner !== null ? this.bout.men[b.owner].face : 1;
    const fuseAt = (u: number): [number, number] => [
      capX + fuseDir * (12 * u + 44 * u * u),
      capY - 58 * u + 16 * u * u,
    ];
    const strokeFuse = (from: number, to: number, width: number, color: string, dash: number[] = []) => {
      if (to <= from + 0.005) return;
      c.beginPath();
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const [px, py] = fuseAt(mix(from, to, i / steps));
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.setLineDash(dash);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
      c.setLineDash([]);
    };

    if (remain > 0.01) {
      // Ink casing for the full remaining fuse.
      strokeFuse(0, remain, 14, ink);
      // Lower uncertain danger band in vivid crimson + pale gold hazard stripes.
      const redEnd = Math.min(remain, redFrac);
      strokeFuse(0, redEnd, 8.5, red);
      strokeFuse(0, redEnd, 5.5, "#fff2a6", [4, 7]);
      // Upper known-safe rope in warm cream-tan + darker twist ticks.
      if (remain > redFrac) {
        strokeFuse(redFrac, remain, 8.5, "#f7df9c");
        strokeFuse(redFrac, remain, 5.5, "#b8823c", [3, 6]);
        // Clear band cuff dividing safe fuse from the uncertain red danger zone.
        const [kx, ky] = fuseAt(redFrac);
        shape(c, red, 3, () => c.ellipse(kx, ky, 5.5, 5.5, 0, 0, Math.PI * 2));
      }
    }

    // Starburst spark at the burning tip (or sizzling on the cap while swelling).
    const [sx, sy] = fuseAt(remain);
    const sparkSize = (b.swell > 0 ? 22 : heat === 1 ? 18 : 14) * (this.tickPop > 0 ? 1.28 : 1),
      sparkSpin = this.now * (b.swell > 0 ? 14 : heat === 1 ? 9 : 4);
    this.spark(sx, sy, sparkSize, sparkSpin, b.swell > 0 ? red : "#e84a17");
    c.restore();
  }

  private spark(x: number, sy: number, r: number, turn: number, outer: string) {
    const c = this.stage.pen,
      pts = 14;
    c.save();
    c.translate(x, sy);
    c.rotate(turn);
    for (const [scale, fill, line] of [[1, outer, 3], [0.64, gold, 0], [0.28, paper, 0]] as const) {
      shape(c, fill, line, () => {
        for (let i = 0; i < pts; i++) {
          const rad = (i % 2 ? 0.44 : 1) * r * scale,
            a = (i / pts) * Math.PI * 2;
          if (i) c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else c.moveTo(rad, 0);
        }
        c.closePath();
      });
    }
    c.restore();
  }

  /** Speedlines flash behind big blasts. */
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
      c.fillRect(stage.left, floor + 10, stage.right - stage.left, stage.bottom - floor);
    } else {
      backdrop(c, stage, this.cast, "deck", floor + 14, 1340, mid, 0.82);
    }
    this.deckProps();
    this.drawAim();
    const front: Side = bout.bomb?.owner === 1 ? 1 : 0;
    this.sailor(other(front));
    this.sailor(front);
    this.drawReach();
    if (bout.bomb) this.drawBomb(bout.bomb);
    this.fx.draw(c);
  }

  hud(): Hud {
    const { bout } = this,
      b = bout.bomb,
      [me] = bout.men;
    let hint: string | undefined;
    if (me.act === "wind") hint = "Hold A for distance, let go to throw.";
    else if (b && b.owner === 0 && bout.heat === 2) hint = "SWELLING! Throw it now!";
    else if (b && b.state === "fly" && b.by === 1 && bout.heat >= 1) hint = "Press B to swat it back!";
    else if (bout.time < 5 && b && b.owner === null && (b.state === "lie" || b.h < 180)) hint = "Grab the bomb to earn gold.";
    else if (bout.time < 12 && b && b.owner === 0 && bout.heat === 1) hint = "In the red! Hold A to throw.";
    return {
      goal: deck.blasts,
      meters: [
        [{ label: "Gold", value: bout.men[0].gold / deck.purse, tone: gold, hot: bout.men[0].gold >= deck.purse * 0.78 }],
        [{ label: "Gold", value: bout.men[1].gold / deck.purse, tone: gold, hot: bout.men[1].gold >= deck.purse * 0.78 }],
      ],
      middle: String(Math.ceil(bout.clock)),
      hint,
    };
  }
}

export default kit<HotBomb>({
  make: (o) => new HotBomb(o),
  mind: (b, side, skill, temper, seed) => new HotBombMind(b, side, skill, temper, seed),
  Scene: HotBombScene,
});
