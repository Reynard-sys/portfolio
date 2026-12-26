import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Ring, RingMind, Wrestler, ring } from "./ring";
import { kit } from "./roster";

/** The ring is seen from above at a slant: depth counts for a little over half. */
const tilt = 0.55,
  tall = 184,
  thick = 30,
  wedge = (Math.PI * 2) / ring.sectors;
const clay = "#e9b06a", clayLight = "#f4c98a", clayDark = "#c98a4b", side = "#8d5533", straw = "#f8e6b4";
const water = "#2f9fd8", waterLight = "#7fd4f2";
const danger = "#ff5a2b";

export class RingScene extends Scene<Ring> {
  private squash = [1, 1];
  private flash = [0, 0];
  private stride = [0, 0];
  private face = [1, -1];
  private reach = ring.radius as number;
  private cheerAt = 0;

  focus() {
    const r = this.reach + 46,
      wide = r * 2 + 40;
    return { x: -wide / 2, y: -r * tilt - tall * 0.86, w: wide, h: r * tilt * 2 + tall * 0.92 + thick + 34 };
  }
  spot(s: Side) {
    const m = this.bout.men[s];
    return { x: m.x, y: m.y * tilt - 80 };
  }
  cue(c: Cue) {
    const { fx, sound, stage } = this,
      x = c.x ?? 0, y = (c.y ?? 0) * tilt, s = c.side ?? 0, power = c.power ?? 0.5;
    switch (c.kind) {
      case "charge": sound.play("charge", 0.5); break;
      case "ram":
        sound.play("dash", power);
        fx.puff(x, y - 4, 4 + power * 5, 13, 130);
        this.squash[s] = 0.84;
        this.trail(s);
        break;
      case "brace": sound.play("thud", 0.4, 1.3); this.squash[s] = 0.9; break;
      case "reflect":
        sound.play("parry");
        sound.duck(0.4);
        fx.star(x, y - 70, 78, paper, "#58d7ff");
        fx.ring(x, y - 70, 104, "#c9f4ff");
        fx.word("STOPPED!", x, y - 190, 40, "#9beaff");
        stage.shake(0.36);
        stage.kick(0.035);
        this.flash[other(s)] = 0.07;
        break;
      case "clash":
        sound.play("slam", 0.6);
        fx.star(x, y - 70, 66);
        fx.puff(x, y, 8, 15, 190);
        fx.word("CLASH!", x, y - 180, 36);
        stage.shake(0.4);
        break;
      case "hit":
        sound.play(power > 0.55 ? "slam" : "hit", power);
        this.impact(power > 0.55 ? "heavy" : "light", x, y - 70);
        fx.puff(x, y, 3 + power * 6, 14, 170);
        this.flash[s] = 0.07;
        this.squash[s] = 1.14;
        if (power > 0.7) sound.play("gasp");
        break;
      case "fumble":
        sound.play("bad", 0.4);
        fx.word("OVERHEATED!", x, y - tall - 12, 30, "#a9d8ff");
        break;
      case "teeter": sound.play("warn"); sound.play("gasp"); fx.puff(x, y, 3, 10, 80); break;
      case "saved":
        sound.play("ready");
        fx.word("SAVED!", x, y - tall - 14, 34, gold);
        break;
      case "fall":
        sound.play("cheer", power);
        // Anchor OUT! directly over where the fighter went over the rim instead of far above center.
        fx.word(power === 1 ? "RING OUT!" : "OUT!", x, y - 92, power === 1 ? 70 : 60, gold, 1.0);
        break;
      case "splash":
        sound.play("splash", 1);
        fx.drops(x, y + 12, 34, 520);
        fx.puff(x, y + 8, 8, 22, 180, "#e6f8ff", "#7fd4f2");
        fx.ring(x, y + 14, 86, "#d6f5ff");
        stage.shake(0.4);
        break;
      case "back": fx.drops(this.bout.men[s].x, this.bout.men[s].y * tilt + 10, 12, 300); sound.play("swing", 0.4); break;
      case "ready": sound.play("whistle", 0.4); for (const m of this.bout.men) fx.puff(m.x, m.y * tilt, 3, 10, 90); break;
      case "warn": sound.play("crack", 0.35, 0.8); break;
      case "crumble":
        sound.play("splash", 0.5);
        fx.drops(x, y + thick, 7, 260);
        fx.puff(x, y, 3, 15, 90, clayLight, clayDark);
        stage.shake(0.12);
        break;
      case "verdict": this.cheerAt = this.now; break;
    }
  }
  private trail(s: Side) {
    const m = this.bout.men[s];
    for (let i = 1; i < 4; i++) {
      const face = this.face[s];
      this.fx.ghost(m.x - m.ax * i * 20, (m.y - m.ay * i * 20) * tilt, 0.14 + i * 0.04, (c, k) =>
        this.cast.draw(c, this.players[s], "ram", 0, 0, tall, { face, sx: k, sy: 0.7 + 0.3 * k, tone: s ? "#7fb7ff" : "#ffb09b" }));
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout } = this;
    let far = 0;
    for (let i = 0; i < ring.sectors; i++) {
      const a = (i + 0.5) * wedge;
      far = Math.max(far, bout.rim(Math.cos(a), Math.sin(a)));
    }
    this.reach = ease(this.reach, far, 1.6, dt);
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 13, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      const m = bout.men[s], v = Math.hypot(m.vx, m.vy);
      if (bout.freeze > 0) continue;
      if (m.act === "free" || m.act === "charge") {
        const before = Math.floor(this.stride[s] / 4);
        this.stride[s] += (v * dt) / 22;
        if (Math.floor(this.stride[s] / 4) !== before && v > 90) this.sound.play("step");
      }
      const look = m.act === "free" && v > 120 && Math.abs(m.vx) > 70 ? m.vx : m.act === "hurt" ? -m.kx : m.ax;
      if (Math.abs(look) > 0.12) this.face[s] = Math.sign(look);
    }
  }

  /** Slab outline on the tilted floor. */
  private slab(c: Pen, sector: number, inner: number, outer: number, dx: number, dy: number, grow = 1) {
    const a = sector * wedge, b = a + wedge, mid = (inner + outer) / 2, half = ((outer - inner) / 2) * grow;
    const p: [number, number][] = [];
    for (let i = 0; i <= 4; i++) { const t = a + ((b - a) * i) / 4; p.push([Math.cos(t) * (mid + half) + dx, Math.sin(t) * (mid + half) * tilt + dy]); }
    for (let i = 4; i >= 0; i--) { const t = a + ((b - a) * i) / 4; p.push([Math.cos(t) * (mid - half) + dx, Math.sin(t) * (mid - half) * tilt + dy]); }
    poly(c, p);
  }
  private outline(c: Pen, dy: number, inset = 0) {
    for (let i = 0; i < ring.sectors; i++) {
      const r = this.bout.rim(Math.cos((i + 0.5) * wedge), Math.sin((i + 0.5) * wedge)) - inset;
      for (let j = 0; j <= 5; j++) {
        const t = (i + j / 5) * wedge, x = Math.cos(t) * r, y = Math.sin(t) * r * tilt + dy;
        if (i || j) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
    }
    c.closePath();
  }
  private sinking(c: Pen, front: boolean) {
    for (const s of this.bout.slabs) {
      const t = this.bout.time - s.goneAt;
      if (s.state !== "gone" || t > 0.55) continue;
      const a = (s.sector + 0.5) * wedge;
      if (Math.sin(a) > 0 !== front) continue;
      const band = ring.bands[s.band], k = t / 0.55, dy = k * k * 74;
      shape(c, side, 4, () => this.slab(c, s.sector, band.in, band.out, Math.cos(a) * 16 * k, dy + 14 * (1 - k), 1 - 0.75 * k));
      shape(c, clayDark, 3, () => this.slab(c, s.sector, band.in, band.out, Math.cos(a) * 16 * k, dy, 1 - 0.75 * k));
    }
  }
  private floor(c: Pen) {
    const { bout } = this;
    // Moat: a stone bank, then flat water with two slow rings of light.
    shape(c, "#cfae7c", 5, () => c.ellipse(0, 20, ring.moat + 26, (ring.moat + 26) * tilt, 0, 0, 7));
    shape(c, "#a98658", 4, () => c.ellipse(0, 24, ring.moat + 4, (ring.moat + 4) * tilt, 0, 0, 7));
    shape(c, water, 4, () => c.ellipse(0, 32, ring.moat - 4, (ring.moat - 8) * tilt, 0, 0, 7));
    c.save();
    c.beginPath();
    c.ellipse(0, 32, ring.moat - 6, (ring.moat - 10) * tilt, 0, 0, 7);
    c.clip();
    c.strokeStyle = waterLight;
    c.lineWidth = 5;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2, r = this.reach + 46 + ((i * 37) % 50), long = 0.12 + 0.03 * Math.sin(this.now * 1.7 + i);
      c.beginPath();
      c.ellipse(0, 36 + Math.sin(this.now * 1.3 + i) * 2, r, r * tilt, 0, a - long, a + long);
      c.stroke();
    }
    this.sinking(c, false);
    // Foam where the platform meets the water, then its wall.
    shape(c, "#d6f5ff", 0, () => this.outline(c, thick + 6, -7 - Math.sin(this.now * 2) * 2));
    shape(c, side, 5, () => this.outline(c, thick));
    for (const dy of [22, 14, 7]) shape(c, side, 0, () => this.outline(c, dy));
    c.restore();
    shape(c, clay, 5, () => this.outline(c, 0));
    c.save();
    c.beginPath();
    this.outline(c, 0);
    c.clip();
    c.strokeStyle = clayDark;
    c.lineWidth = 2.5;
    for (const r of [ring.bands[0].in, ring.bands[1].in, ring.bands[2].in]) {
      c.beginPath();
      c.ellipse(0, 0, r, r * tilt, 0, 0, 7);
      c.stroke();
    }
    c.beginPath();
    for (let i = 0; i < ring.sectors; i++) {
      const a = i * wedge;
      c.moveTo(Math.cos(a) * 140, Math.sin(a) * 140 * tilt);
      c.lineTo(Math.cos(a) * 300, Math.sin(a) * 300 * tilt);
    }
    c.stroke();
    shape(c, clayLight, 0, () => c.ellipse(0, 0, 122, 122 * tilt, 0, 0, 7));
    // A skull chalked in the middle.
    c.save();
    c.scale(1, tilt);
    c.fillStyle = clay;
    c.beginPath();
    c.arc(0, -14, 52, 0, 7);
    c.rect(-29, 18, 58, 42);
    c.fill();
    c.fillStyle = clayLight;
    c.beginPath();
    c.ellipse(-20, -8, 14, 17, 0, 0, 7);
    c.ellipse(20, -8, 14, 17, 0, 0, 7);
    c.rect(-11, 40, 5, 22);
    c.rect(6, 40, 5, 22);
    c.fill();
    c.restore();
    c.restore();
    for (const s of bout.slabs) {
      if (s.state !== "shaking") continue;
      const band = ring.bands[s.band], k = sat(-s.at / ring.warn), blink = Math.floor(-s.at * mix(5, 13, k)) % 2 === 0;
      const dx = Math.sin(this.now * 60 + s.sector) * 2.6 * k, dy = Math.cos(this.now * 71 + s.sector) * 2 * k + k * 3;
      shape(c, blink ? danger : "#ffb173", 4, () => this.slab(c, s.sector, band.in, band.out, dx, dy, 0.97));
      const a = (s.sector + 0.5) * wedge, r = (band.in + band.out) / 2, x = Math.cos(a) * r + dx, y = Math.sin(a) * r * tilt + dy;
      c.strokeStyle = ink;
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const t = i * 1.257 + s.sector, long = 10 + 26 * k;
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(t) * long * 0.5 + 3, y + Math.sin(t) * long * 0.3);
        c.lineTo(x + Math.cos(t + 0.35) * long, y + Math.sin(t + 0.35) * long * tilt);
      }
      c.stroke();
    }
    // Straw rope around the lip, so the edge reads at a glance whatever is left of the ring.
    c.setLineDash([]);
    shape(c, null, 15, () => this.outline(c, -3, 7));
    shape(c, null, 9, () => this.outline(c, -3, 7), straw);
    c.setLineDash([3, 15]);
    c.lineCap = "butt";
    shape(c, null, 9, () => this.outline(c, -3, 7), "#c9a25e");
    c.setLineDash([]);
    c.lineCap = "round";
    this.sinking(c, true);
  }
  /** The line a ram will take. The rival's is the warning to watch. */
  private aim(c: Pen, s: Side) {
    const m = this.bout.men[s];
    if (m.act !== "charge" && m.act !== "coil") return;
    const k = m.act === "coil" ? m.power : sat(m.t / ring.charge.full),
      long = Ring.reach(k) + 18, wide = 15 + 9 * k,
      full = k >= 1 && Math.floor(this.now * 12) % 2 === 0;
    c.save();
    c.translate(m.x, m.y * tilt);
    c.scale(1, tilt);
    c.rotate(Math.atan2(m.ay, m.ax));
    shape(c, s ? (full ? "#ffd0a0" : danger) : full ? gold : paper, 5, () =>
      poly(c, [[34, -wide * 0.62], [long - 34, -wide * 0.62], [long - 38, -wide * 1.6], [long + 12, 0], [long - 38, wide * 1.6], [long - 34, wide * 0.62], [34, wide * 0.62]]));
    c.restore();
  }

  private cel(m: Wrestler, s: Side): CelName {
    switch (m.act) {
      case "charge":
      case "coil": return "crouch";
      case "ram": return "ram";
      case "recover": return m.t < 0.1 ? "ram" : "crouch";
      case "brace": return "brace";
      case "hurt":
      case "stagger": return "hurt";
      case "teeter": return Math.floor(m.t * 11) % 2 ? "hurt" : "reach";
      case "fall": return m.t < 0.16 ? "hurt" : "down";
      case "back": return s === this.fell ? "reach" : runLoop[Math.floor(m.t * 18) % 8];
      case "win": return m.t < 0.12 ? "crouch" : "win";
      default: return Math.hypot(m.vx, m.vy) > 45 ? runLoop[Math.floor(this.stride[s]) % 8] : Cast.loop(idleLoop, this.now + s * 0.4, 5.5);
    }
  }
  private get fell(): Side {
    return this.bout.men[0].tired === 0 ? 0 : 1;
  }
  private man(c: Pen, s: Side) {
    const m = this.bout.men[s];
    let x = m.x, y = m.y * tilt, turn = 0, sy = 1, lift = 0;
    const speed = Math.hypot(m.kx, m.ky);
    if (this.bout.freeze > 0 && (m.act === "hurt" || m.act === "stagger" || m.act === "fall")) x += Math.sin(this.now * 130) * 7 * sat(this.bout.freeze / 0.08);
    if (m.act === "charge") {
      const k = sat(m.t / ring.charge.full), late = sat((m.t - 0.9) / 0.4);
      x += Math.sin(this.now * 75) * (1 + 2.4 * k + 4 * late);
      sy = 1 - 0.07 * k;
    } else if (m.act === "coil") sy = 0.86;
    else if (m.act === "brace") sy = 0.95 + 0.05 * sat(m.t * 9);
    else if (m.act === "hurt") {
      lift = Math.sin(sat(m.t / 0.22) * Math.PI) * Math.min(34, speed * 0.04 + 10);
      turn = -this.face[s] * Math.min(0.5, speed / 1500);
    } else if (m.act === "stagger") turn = Math.sin(m.t * 15) * 0.07;
    else if (m.act === "teeter") turn = Math.sin(m.t * 17) * 0.16 + (m.x > 0 ? 0.16 : -0.16);
    else if (m.act === "fall") {
      const k = sat(m.t / ring.drop);
      if (k >= 1) return;
      lift = Math.sin(k * Math.PI * 0.8) * 70 - k * k * 78;
      turn = (m.x > 0 ? 1 : -1) * k * 2.1;
    } else if (m.act === "back") lift = Math.sin(sat(m.t / 0.38) * Math.PI) * (s === this.fell ? 130 : 34);
    else if (m.act === "win") lift = Math.abs(Math.sin(m.t * 9)) * 14 * sat(m.t * 4);
    const h = this.squash[s] * sy, floor = y;
    if (m.act !== "fall" || m.t < 0.12) {
      shape(c, "#0c10244d", 0, () => c.ellipse(m.x, floor + 2, 46 - Math.min(18, lift * 0.14), 13, 0, 0, 7));
      // A coloured ring underfoot keeps the two apart in a scramble.
      shape(c, null, 3.5, () => c.ellipse(m.x, floor + 2, 54, 17, 0, 0, 7), s ? "#1f8ef1" : "#fa4035");
      // The rival winding up is the one thing you must not miss, even when bodies hide the arrow.
      if (s && (m.act === "charge" || m.act === "coil")) {
        const grow = 1 + 0.35 * sat(m.t / ring.charge.full) + 0.06 * Math.sin(this.now * 30);
        shape(c, null, 10, () => c.ellipse(m.x, floor + 2, 58 * grow, 20 * grow, 0, 0, 7));
        shape(c, null, 5, () => c.ellipse(m.x, floor + 2, 58 * grow, 20 * grow, 0, 0, 7), danger);
      }
    }
    this.cast.draw(c, this.players[s], this.cel(m, s), x, y - lift, tall, { face: this.face[s], sx: 1 / h, sy: h, turn, tone: this.flash[s] > 0 ? paper : undefined });
    if (m.act === "brace" && m.t <= ring.brace.live) {
      for (const [w, tone] of [[10, ink], [5.5, "#8ff0ff"]] as const) shape(c, null, w, () => c.ellipse(m.x, y - 66, 74, 84, 0, this.face[s] > 0 ? -0.95 : Math.PI - 0.95, this.face[s] > 0 ? 0.95 : Math.PI + 0.95), tone);
    }
    const dizzy = m.act === "stagger" ? 3 : m.act !== "fall" && m.act !== "back" && m.act !== "win" && m.tired > 60 ? 2 : 0;
    for (let i = 0; i < dizzy; i++) {
      const a = this.now * (m.act === "stagger" ? 7 : 4) + (i * Math.PI * 2) / dizzy;
      shape(c, m.act === "stagger" ? gold : "#bfe9ff", 2.5, () => c.ellipse(m.x + Math.cos(a) * 34, y - lift - tall - 2 + Math.sin(a) * 8, 6, 6, 0, 0, 7));
    }
    if (m.act === "teeter") {
      // Time left to scramble back, right where the eyes already are.
      const left = 1 - m.t / ring.teeter.last;
      shape(c, ink, 0, () => c.rect(m.x - 40, y - tall - 26, 80, 14));
      shape(c, danger, 0, () => c.rect(m.x - 37, y - tall - 23, 74 * left, 8));
    }
  }

  draw() {
    const { stage, bout } = this, c = stage.pen;
    backdrop(c, stage, this.cast, "arena", -18, 1330, 0, 0.94);
    this.floor(c);
    const order = ([0, 1] as Side[]).sort((a, b) => bout.men[a].y - bout.men[b].y || (bout.men[a].act === "ram" ? 1 : -1));
    for (const s of [0, 1] as const) this.aim(c, s);
    for (const s of order) this.man(c, s);
    this.fx.draw(c);
  }
  hud(): Hud {
    const { men, time } = this.bout, me = men[0];
    const meter = (m: Wrestler) => [{ label: "Groggy", value: m.tired / 100, tone: m.tired > 60 ? red : "#ff9b3d", hot: m.tired > 60 }];
    const shaking = this.bout.slabs.some((s) => s.state === "shaking");
    return {
      goal: ring.falls,
      meters: [meter(men[0]), meter(men[1])],
      middle: String(Math.max(0, Math.ceil(ring.bell - time))),
      hint: me.act === "teeter" ? "Push back toward the middle!" : time < 5 ? "Hold {A} to wind up, release to ram. {B} braces." : shaking && time < 22 ? "The edge is breaking off!" : undefined,
    };
  }
}

export default kit<Ring>({
  make: (o) => new Ring(o),
  mind: (b, s, skill, temper, seed) => new RingMind(b, s, skill, temper, seed),
  Scene: RingScene,
});
