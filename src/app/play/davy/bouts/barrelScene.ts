import type { Cue, Side } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Barrel, BarrelMind, Roller, barrel } from "./barrel";
import { kit } from "./roster";

/** The barrel is drawn end-on, its length running up and to the right. */
const R = 176,
  near = { x: -130, y: 176 },
  deep = { x: 258, y: -104 },
  tall = 184,
  sea = 196,
  lean = 0.76;
const stave = "#b5713a", staveDark = "#8f5429", cap = "#d79a55", capDark = "#bb7d3f", hoop = "#7c86a6", hoopLight = "#a9b3cf";
const water = "#3a95d6", waterLight = "#7fd0f5", waterDeep = "#2a7ec2", foam = "#e6f8ff", danger = "#ff5a2b";

export class BarrelScene extends Scene<Barrel> {
  private squash = [1, 1];
  private stride = [0, 0];
  private flash = [0, 0];
  private face = [1, -1];
  private wet = [false, false];
  private rock = 0;

  focus() {
    return this.stage.h > this.stage.w ? { x: -318, y: -290, w: 640, h: 570 } : { x: -430, y: -326, w: 860, h: 582 };
  }
  spot(s: Side) {
    const p = this.feet(s);
    return { x: p.x, y: p.y - 80 };
  }
  private get bob() { return Math.sin(this.now * 1.9) * 5 + this.rock; }
  /** Where a pirate's feet are on the curve, and how far they lean there. */
  private feet(s: Side, offset = this.bout.men[s].s) {
    const a = (offset / barrel.edge) * lean, along = s ? 0.88 : 0.08;
    return { x: near.x + deep.x * along + Math.sin(a) * R, y: near.y + deep.y * along - Math.cos(a) * R + this.bob, a };
  }
  private fallen(s: Side) {
    const m = this.bout.men[s], from = this.feet(s, m.way * barrel.edge), k = sat(m.t / 0.5);
    return { x: from.x + m.way * (60 + Math.abs(m.drift) * 0.2) * k, y: mix(from.y, sea + 20, k * k) - Math.sin(k * Math.PI) * 44, k };
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this, s = c.side ?? 0, power = c.power ?? 0.5, at = this.feet(s);
    switch (c.kind) {
      case "wind": sound.play("charge", 0.6, 1.2); this.squash[s] = 1.08; break;
      case "kick":
        sound.play("slam", 0.5 + power * 0.5);
        sound.play("wood", 1, 0.7);
        this.impact(power > 0.6 ? "heavy" : "light", at.x, at.y - 6);
        fx.puff(at.x, at.y, 6, 14, 180);
        fx.word("TURN!", at.x, at.y - tall + 8, 38, s ? danger : gold, 0.6);
        this.rock = 12;
        fx.drops(near.x + Math.sign(bout.spin) * R, sea - 40, 12, 380);
        this.squash[s] = 0.84;
        break;
      case "land": sound.play("thud", 0.5); fx.puff(at.x, at.y, 3, 11, 90); this.squash[s] = 0.86; break;
      case "grip": sound.play("thud", 0.6, 1.5); this.squash[s] = 0.88; break;
      case "feint": fx.word("FAKE!", at.x, at.y - tall + 8, 34, "#8ff0ff", 0.65); sound.play("tick"); break;
      case "winded": sound.play("gasp"); fx.word("WINDED!", at.x, at.y - tall + 8, 32, "#ff9a76", 0.7); break;
      case "swell": sound.play("splash", 0.3, 0.7); break;
      case "wave":
        sound.play("splash", 0.8);
        fx.drops(near.x - power * R + (power < 0 ? deep.x : 0), sea - 30, 16, 420);
        stage.shake(0.24);
        this.rock = -14;
        break;
      case "dunk":
        sound.play("gasp");
        this.wet[s] = false;
        this.flash[s] = 0.06;
        stage.kick(0.03);
        break;
      case "back": sound.play("swing", 0.5); fx.drops(this.fallen(s).x, sea + 10, 12, 340); break;
      case "ready": sound.play("whistle", 0.4); for (const q of [0, 1] as const) { const p = this.feet(q); fx.puff(p.x, p.y, 3, 10, 80); } break;
    }
    if (c.kind === "verdict") sound.play("cheer", 1);
    if (bout.freeze > 0 && c.kind === "kick") this.flash[s] = 0;
  }
  step(dt: number) {
    super.step(dt);
    this.rock = ease(this.rock, 0, 4, dt);
    for (const s of [0, 1] as const) {
      const m = this.bout.men[s];
      this.squash[s] = ease(this.squash[s], 1, 13, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      if (m.act === "fall" && m.t > 0.5 && !this.wet[s]) {
        this.wet[s] = true;
        const { x } = this.fallen(s);
        this.sound.play("splash", 1);
        this.sound.play("cheer", 0.6);
        this.fx.drops(x, sea + 14, 30, 560);
        this.fx.ring(x, sea + 18, 84, foam);
        this.fx.word("SPLASH!", x, sea - 110, 46, gold);
        this.stage.shake(0.55);
      }
      if (this.bout.freeze > 0) continue;
      const before = Math.floor(this.stride[s] / 4);
      this.stride[s] += this.cast.stride(this.players[s], tall, Math.abs(m.r)*dt);
      if ((m.act === "run" || m.act === "winded") && Math.floor(this.stride[s] / 4) !== before) this.sound.play("step");
      if (m.act === "run" && Math.abs(m.r) > 70) this.face[s] = Math.sign(m.r);
      else if (m.act !== "run" || Math.abs(m.r) < 30) this.face[s] = s ? -1 : 1;
    }
  }

  private wood(c: Pen) {
    const turn = this.bout.angle / R, y = near.y + this.bob, far = { x: near.x + deep.x, y: y + deep.y };
    const tilt = Math.atan2(deep.y, deep.x), dent = 9;
    // Body: the sweep between the two ends.
    const nx = -Math.sin(tilt), ny = Math.cos(tilt);
    shape(c, stave, 6, () => {
      c.arc(far.x, far.y, R - dent, tilt - Math.PI / 2, tilt + Math.PI / 2);
      c.quadraticCurveTo(near.x + deep.x / 2 + nx * (R + 7), y + deep.y / 2 + ny * (R + 7), near.x + nx * (R - dent), y + ny * (R - dent));
      c.arc(near.x, y, R - dent, tilt + Math.PI / 2, tilt - Math.PI / 2, true);
      c.quadraticCurveTo(near.x + deep.x / 2 - nx * (R + 7), y + deep.y / 2 - ny * (R + 7), far.x - nx * (R - dent), far.y - ny * (R - dent));
    });
    const line = (a: number, grow: number) => {
      const x = Math.cos(a) * grow, h = Math.sin(a) * grow;
      return [near.x + x, y + h, far.x + x, far.y + h] as const;
    };
    const count = 18;
    for (let i = 0; i < count; i++) {
      const a = turn + (i / count) * Math.PI * 2, b = a + (Math.PI * 2) / count;
      if (Math.cos(a - tilt) < 0.02 && Math.cos(b - tilt) < 0.02) continue;
      const lo = Math.max(-1.55, Math.atan2(Math.sin(a - tilt), Math.cos(a - tilt))) + tilt, up = Math.min(1.55, Math.atan2(Math.sin(b - tilt), Math.cos(b - tilt))) + tilt;
      if (up < lo) continue;
      const p = line(lo, R - dent), q = line(up, R - dent);
      if (i % 2) shape(c, staveDark, 0, () => poly(c, [[p[0], p[1]], [p[2], p[3]], [q[2], q[3]], [q[0], q[1]]]));
      if (Math.cos(a - tilt) > 0.02) shape(c, null, 2.5, () => { c.moveTo(p[0], p[1]); c.lineTo(p[2], p[3]); });
    }
    for (const t of [0.24, 0.72, 0.98]) for (const [w, tone] of [[27, ink], [18, hoop], [6, hoopLight]] as const)
      shape(c, null, w, () => c.arc(near.x + deep.x * t, y + deep.y * t, R - 5, tilt - Math.PI / 2, tilt + Math.PI / 2), tone);
    // Water creeps in from both sides as the round goes on: that is how far the wood has turned slick.
    const top = -Math.PI / 2, soak = this.bout.phase === "fight" ? 0.5 * this.bout.wet : 0;
    if (soak > 0.02) {
      const brim = (k: number) => top + lean * 1.12 - soak + Math.sin(this.now * 3 + k * 9) * 0.03;
      shape(c, waterLight, 4, () => {
        const pts: [number, number][] = [];
        for (let k = 0; k <= 1.001; k += 0.125) pts.push([near.x + deep.x * k + Math.cos(brim(k)) * R, y + deep.y * k + Math.sin(brim(k)) * R]);
        for (let k = 1; k >= -0.001; k -= 0.25) pts.push([near.x + deep.x * k + Math.cos(top + lean * 1.12) * R, y + deep.y * k + Math.sin(top + lean * 1.12) * R]);
        poly(c, pts);
      }, "#1d6fb0");
    }
    // End cap: it carries the skull, so the turn can be read from across the room.
    shape(c, hoop, 6, () => c.arc(near.x, y, R, 0, 7));
    shape(c, null, 4, () => c.arc(near.x, y, R - 7, -2.6, -0.8), hoopLight);
    if (soak > 0.02) for (const k of [-1, 1]) for (const [w, tone] of [[20, ink], [12, this.bout.wet > 0.7 ? danger : waterLight]] as const)
      shape(c, null, w, () => c.arc(near.x, y, R - 4, top + k * lean * 1.12, top + k * (lean * 1.12 - soak), k > 0), tone);
    shape(c, cap, 5, () => c.arc(near.x, y, R - 17, 0, 7));
    c.save();
    c.beginPath();
    c.arc(near.x, y, R - 19, 0, 7);
    c.clip();
    c.translate(near.x, y);
    c.rotate(turn);
    c.fillStyle = capDark;
    for (const x of [-126, -42, 42, 126]) c.fillRect(x - 21, -R, 42, R * 2);
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.beginPath();
    for (let x = -147; x <= 147; x += 42) { c.moveTo(x, -R); c.lineTo(x, R); }
    c.stroke();
    // Crossed bones, then the skull.
    c.lineCap = "round";
    for (const [w, tone] of [[34, ink], [24, paper]] as const) for (const k of [-1, 1]) shape(c, null, w, () => { c.moveTo(-88, -66 * k); c.lineTo(88, 66 * k); }, tone);
    shape(c, paper, 6, () => { c.arc(0, -14, 62, 0.75, Math.PI - 0.75, true); c.lineTo(-34, 58); c.lineTo(34, 58); c.closePath(); });
    shape(c, ink, 0, () => { c.ellipse(-24, -10, 16, 19, 0.2, 0, 7); c.ellipse(24, -10, 16, 19, -0.2, 0, 7); poly(c, [[0, 12], [9, 28], [-9, 28]]); c.rect(-13, 40, 5, 18); c.rect(8, 40, 5, 18); });
    c.restore();
    // Which way it turns and how hard, on the rim where both pairs of feet are.
    const v = this.bout.spin, fast = sat(Math.abs(v) / barrel.spin.most), way = Math.sign(v);
    if (fast > 0.1) {
      const long = 0.25 + fast * 0.95, from = -Math.PI / 2 - (way * long) / 2, to = from + way * long, r = R - 40, tone = fast > 0.72 ? danger : gold;
      for (const [w, t] of [[23, ink], [13, tone]] as const) shape(c, null, w, () => c.arc(near.x, y, r, from, to, way < 0), t);
      const hx = near.x + Math.cos(to) * r, hy = y + Math.sin(to) * r, d = to + (way * Math.PI) / 2;
      c.save();
      c.translate(hx, hy);
      c.rotate(d);
      shape(c, tone, 5, () => poly(c, [[-6, -21], [28, 0], [-6, 21]]));
      c.restore();
    }
  }
  private waves(c: Pen, y: number, tone: string, size: number, speed: number, line = true) {
    const { left, right, bottom } = this.stage, first = Math.floor(left / 90) * 90;
    shape(c, tone, line ? 4 : 0, () => {
      c.moveTo(left - 100, bottom + 20);
      c.lineTo(first - 90, y);
      for (let x = first - 90; x < right + 90; x += 90) c.quadraticCurveTo(x + 45, y - size - Math.sin(this.now * speed + x * 0.02) * size * 0.7, x + 90, y);
      c.lineTo(right + 100, bottom + 20);
      c.closePath();
    }, "#1d6fb0");
  }
  private swell(c: Pen) {
    const { swell, phase } = this.bout;
    if (phase !== "fight" || swell.at > barrel.swell.warn) return;
    const k = 1 - swell.at / barrel.swell.warn, w = swell.way, wide = Math.min(430, (this.stage.right - this.stage.left) / 2 - 40);
    // A narrow phone has no open water either side, so there the wave breaks across the front.
    const side = w > 0 ? near.x - R : near.x + deep.x + R, x = mix(-w * wide, side + w * (this.stage.h > this.stage.w ? 170 : -40), k), h = 74 + 76 * Math.sin(Math.min(1, k * 1.3) * Math.PI * 0.6);
    // A breaker rolling in: it says which way the barrel is about to be shoved.
    c.save();
    c.translate(x, sea + 34);
    c.scale(w, 1);
    shape(c, "#6cc8f0", 6, () => {
      c.moveTo(-190, 10);
      c.quadraticCurveTo(-60, -h * 0.3, -14, -h);
      c.quadraticCurveTo(44, -h * 1.22, 62, -h * 0.48);
      c.quadraticCurveTo(30, -h * 0.72, 22, -h * 0.34);
      c.quadraticCurveTo(24, 0, 86, 10);
      c.closePath();
    });
    shape(c, foam, 4, () => {
      c.moveTo(-34, -h * 0.84);
      c.quadraticCurveTo(44, -h * 1.34, 66, -h * 0.42);
      c.quadraticCurveTo(36, -h * 0.86, -34, -h * 0.84);
    });
    c.restore();
  }

  private cel(m: Roller, s: Side): CelName {
    switch (m.act) {
      case "wind": return "windup";
      case "air": return "ram";
      case "grip": return "brace";
      case "winded": return Math.abs(m.r) > 90 ? runLoop[Math.floor(this.stride[s]) % 8] : "hurt";
      case "fall": return m.t < 0.2 ? "hurt" : "down";
      case "win": return "win";
      case "back": return s === this.loser ? "reach" : Cast.loop(idleLoop, this.now, 5.5);
    }
    if (Math.abs(m.s) > barrel.edge * 0.74 && Math.sign(m.drift) === Math.sign(m.s)) return Math.floor(this.now * 11) % 2 ? "hurt" : "reach";
    return Math.abs(m.r) > 60 ? runLoop[Math.floor(this.stride[s]) % 8] : Cast.loop(idleLoop, this.now + s * 0.4, 5.5);
  }
  private loser: Side = 0;
  private man(c: Pen, s: Side) {
    const m = this.bout.men[s];
    let { x, y } = this.feet(s), turn = this.feet(s).a * 0.62, sy = 1, lift = 0;
    if (m.act === "fall") {
      this.loser = s;
      const p = this.fallen(s);
      if (p.k >= 1) return;
      x = p.x; y = p.y;
      turn = m.way * (0.5 + p.k * 1.9);
    } else if (m.act === "back" && s === this.loser) {
      const k = sat(m.t / 0.42), from = this.fallen(s);
      x = mix(from.x, x, k);
      y = mix(sea + 30, y, k) - Math.sin(k * Math.PI) * 120;
      turn = 0;
    } else {
      const lost = Math.abs(m.s) > barrel.edge * 0.74;
      if (lost && m.act !== "grip") turn += Math.sin(this.now * 19) * 0.1;
      if (m.act === "air") lift = Math.sin(sat(m.t / barrel.kick.air) * Math.PI) * 54;
      if (m.act === "wind") { x += Math.sin(this.now * 70) * 3 * sat(m.t / barrel.kick.wind); lift = sat(m.t / barrel.kick.wind) * 7; }
      if (m.act === "grip") sy = 0.93;
      if (m.act === "win") lift = Math.abs(Math.sin(m.t * 9)) * 14;
      if (m.act === "run" && Math.abs(m.r) > 60) turn += this.face[s] * 0.07;
      c.save();
      c.translate(this.feet(s).x, this.feet(s).y + 3);
      c.rotate(this.feet(s).a);
      shape(c, "#0c10244d", 0, () => c.ellipse(0, 0, 46 - lift * 0.3, 9, 0, 0, 7));
      if (m.act === "wind") {
        const k = sat(m.t / barrel.kick.wind), grow = 1.5 - 0.6 * k;
        for (const [w, tone] of [[11, ink], [6, s ? danger : gold]] as const) shape(c, null, w, () => c.ellipse(0, 0, 56 * grow, 17 * grow, 0, 0, 7), tone);
        // Clear reverse-spin tell above the kicking foot so the opponent can read and grip.
        const rev = -Math.sign(this.bout.spin || 1);
        for (const [w, tone] of [[11, ink], [5, s ? danger : gold]] as const)
          shape(c, null, w, () => c.arc(0, -28, 32, -Math.PI * 0.85, -Math.PI * 0.15), tone);
        const ax = rev * 29, ay = -42;
        shape(c, s ? danger : gold, 3.5, () => poly(c, [[ax, ay - 10], [ax + rev * 16, ay + 4], [ax - rev * 6, ay + 9]]));
      }
      c.restore();
    }
    const h = this.squash[s] * sy;
    this.cast.draw(c, this.players[s], this.cel(m, s), x, y - lift, tall, { stride: this.stride[s], face: this.face[s], sx: 1 / h, sy: h, turn, tone: this.flash[s] > 0 ? paper : undefined });
    if (m.act !== "fall" && m.act !== "back" && Math.abs(m.s) > barrel.edge * 0.62 && m.act !== "grip") {
      // Sweat / slip marks when leaning near the rim.
      const leanWay = Math.sign(m.s);
      for (let i = 0; i < 2; i++) {
        const syOff = -tall * 0.78 + i * 16, sxOff = leanWay * (44 + i * 8);
        shape(c, "#8ff0ff", 2.5, () => c.ellipse(x + sxOff, y - lift + syOff, 7, 4, leanWay * 0.5, 0, 7));
      }
    }
    if (m.act === "grip") {
      // Two clenched arcs at the feet: planted, and for how much longer.
      const k = sat(m.breath / 0.6), at = this.feet(s);
      for (const [w, tone] of [[10, ink], [5, "#8ff0ff"]] as const) for (const q of [-1, 1]) shape(c, null, w, () => { c.moveTo(at.x + q * 62, at.y - 26 * k - 6); c.lineTo(at.x + q * 48, at.y + 4); c.lineTo(at.x + q * 32, at.y + 4); }, tone);
    }
  }

  draw() {
    const { stage, bout } = this, c = stage.pen, top = -596;
    backdrop(c, stage, this.cast, "harbour", top + 800, 1500, 60, 0.9);
    shape(c, "#4aa3dc", 0, () => c.rect(stage.left, 92, stage.right - stage.left, stage.bottom - 92));
    this.waves(c, 128, waterDeep, 7, 1.4);
    if (bout.phase !== "fight" || bout.men[1].act !== "fall" || bout.men[1].way > 0) this.waves(c, sea - 34, water, 10, 1.8);
    const low = (s: Side) => bout.men[s].act === "fall" && bout.men[s].way < 0 && s === 1;
    if (low(1)) this.man(c, 1);
    this.wood(c);
    if (!low(1)) this.man(c, 1);
    this.man(c, 0);
    this.swell(c);
    // Foam collar where the barrel sits in the water.
    const churn = sat(Math.abs(bout.spin) / 300);
    shape(c, foam, 4, () => {
      const from = near.x - R - 20, to = near.x + deep.x + R + 6;
      c.moveTo(from, sea + 16);
      for (let i = 0; i < 9; i++) c.quadraticCurveTo(mix(from, to, (i + 0.5) / 9), sea - 12 - churn * 18 - Math.sin(this.now * (4 + churn * 9) + i * 1.7) * 6, mix(from, to, (i + 1) / 9), sea + 14);
      c.lineTo(to, sea + 40);
      c.lineTo(from, sea + 40);
    });
    this.waves(c, sea + 26, water, 12, 2.2);
    this.waves(c, sea + 74, waterLight, 8, 1.6, false);
    this.waves(c, sea + 84, waterDeep, 8, 1.6, false);
    this.fx.draw(c);
  }
  hud(): Hud {
    const { men, time, phase } = this.bout, [me, foe] = men;
    const meter = (m: Roller) => [{ label: "Breath", value: m.breath, tone: m.breath < barrel.kick.cost ? red : "#4bb8ff", hot: m.breath < 0.15 }];
    return {
      goal: barrel.rounds,
      meters: [meter(me), meter(foe)],
      middle: String(Math.max(0, Math.ceil(barrel.bell - time))),
      hint: phase !== "fight" ? undefined : foe.act === "wind" && time < 30 ? "They are turning it! Hold {B} to grip." : time < 5 ? "Run against the spin. {A} kicks, {B} grips." : undefined,
    };
  }
}

export default kit<Barrel>({
  make: (o) => new Barrel(o),
  mind: (b, s, skill, temper, seed) => new BarrelMind(b, s, skill, temper, seed),
  Scene: BarrelScene,
});
