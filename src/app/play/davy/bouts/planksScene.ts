import type { Cue, Side } from "../core/bout";
import { clamp, other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, lettering, mix, paper, poly, sat, shape } from "../core/stage";
import { Hopper, Plank, Planks, PlanksMind, planks } from "./planks";
import { kit } from "./roster";

const W = 98, H = 60, thick = 20;
const wood = ["#bd8052", "#ad7146"], woodDark = "#8b5735", side = "#64402c", sideDark = "#4b2f24", iron = "#8f9bb8", ironDark = "#5d6885";
const sea = "#1f4677", seaLight = "#3f78ad", foam = "#cfeaf8", danger = "#ff5a2b";
const px = (x: number) => (x - (planks.cols - 1) / 2) * W,
  py = (y: number) => (y - (planks.rows - 1) / 2) * H;
const hash = (n: number) => { const s = Math.sin(n * 91.7) * 9301.3; return s - Math.floor(s); };

export class PlanksScene extends Scene<Planks> {
  private squash = [1, 1];
  private flash = [0, 0];
  private face = [1, -1];
  private dunked = [0, 0];
  private stride = [0, 0];
  private geysers: { x: number; y: number; age: number; life: number }[] = [];

  private get tall() { return this.stage.h > this.stage.w ? 178 : 158; }
  focus() {
    const w = planks.cols * W + 24, tall = this.stage.h > this.stage.w ? w : w + 120;
    return { x: -tall / 2, y: py(0) - H / 2 - this.tall * 0.82, w: tall, h: planks.rows * H + this.tall * 0.82 + thick + 26 };
  }
  private place(m: Hopper) {
    const long = m.act === "leap" ? planks.leap.air : m.act === "pushed" ? planks.step * 1.5 : m.act === "step" ? planks.step : 0,
      k = long ? sat(m.t / long) : 1, e = m.act === "pushed" ? 1 - (1 - k) ** 2 : k;
    const lift = m.act === "leap" ? Math.sin(k * Math.PI) * 78 : m.act === "pushed" ? Math.sin(k * Math.PI) * 34 : m.act === "step" ? Math.sin(k * Math.PI) * 10 : 0;
    return { x: mix(px(m.fromX), px(m.x), e), y: mix(py(m.fromY), py(m.y), e) + 14, lift, k };
  }
  spot(s: Side) {
    const p = this.place(this.bout.men[s]),
      l = this.place(this.bout.men[other(s)]);
    // Keep both the victor and the falling loser / splash inside the KO zoom frame.
    return { x: clamp(mix(p.x, l.x, 0.35), -190, 190), y: clamp(mix(p.y, l.y, 0.3), -90, 110) - 54 };
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this, s = c.side ?? 0, x = px(c.x ?? 3), y = py(c.y ?? 2) + 10, power = c.power ?? 0.5;
    switch (c.kind) {
      case "step": sound.play("step", 0.5, s ? 0.85 : 1.1); break;
      case "land":
        if (power > 0.4) { sound.play("thud", 0.8); fx.puff(x, y, 5, 11, 110); this.squash[s] = 0.82; stage.shake(0.12); }
        else { sound.play("wood", 0.3, 0.8 + 0.3 * Math.random()); this.squash[s] = 0.94; }
        break;
      case "leap": sound.play("swing", 0.7); fx.puff(x, y, 4, 11, 100); this.squash[s] = 1.14; break;
      case "sink":
        sound.play("crack", 0.35, 0.8 + 0.4 * Math.random());
        fx.shards(x, y, 5, 200, wood[0]);
        break;
      case "wave":
        sound.play("splash", 0.45, 0.7);
        sound.play("warn", 0.4, 0.7);
        break;
      case "wind": sound.play("charge", 0.6); break;
      case "miss": sound.play("heave", 0.5); fx.streaks(x, y - 50, 5, Math.atan2(this.bout.men[s].fy, this.bout.men[s].fx), 60); break;
      case "hit":
        sound.play("slam", 0.8);
        this.impact("heavy", x, y - 54);
        fx.word("SHOVED!", x, y - this.tall - 24, 36, s ? gold : danger);
        this.flash[s] = 0.07;
        this.squash[s] = 1.14;
        break;
      case "clash":
        sound.play("clash", 0.5);
        sound.play("thud", 1);
        fx.star(x, y - 54, 54);
        fx.word("CLASH!", x, y - this.tall - 16, 32);
        stage.shake(0.32);
        break;
      case "slip": sound.play("gasp"); fx.word("!", x, y - this.tall - 12, 44, danger, 0.4); break;
      case "fall":
        sound.play("bad", 0.5);
        this.dunked[s] = 0;
        stage.shake(0.24);
        stage.kick(power === 1 ? 0.07 : 0.04);
        break;
      case "round": sound.play("count"); break;
      case "verdict": sound.play("cheer", 1); break;
    }
  }
  step(dt: number) {
    super.step(dt);
    for (const g of this.geysers) g.age += dt;
    this.geysers = this.geysers.filter((g) => g.age < g.life);
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 13, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      const m = this.bout.men[s];
      if (m.fx) this.face[s] = m.fx;
      if (m.act === "step") this.stride[s] += dt * 26;
      if (m.act === "fall" && m.t > 0.24 && !this.dunked[s]) {
        this.dunked[s] = 1;
        const x = px(m.x), y = py(m.y) + 38;
        this.sound.play("splash", 1);
        this.sound.play("cheer", 0.6);
        this.geysers.push({ x, y, age: 0, life: 0.55 });
        this.fx.drops(x, y, 32, 560, foam, seaLight);
        this.fx.puff(x, y, 8, 22, 180, foam, seaLight);
        this.fx.ring(x, y, 86, foam);
        this.fx.word(this.bout.verdict ? "OVERBOARD!" : "SPLASH!", x, y - 92, 48, gold, 0.95);
        this.stage.shake(0.55);
      }
    }
  }

  private water(c: Pen) {
    const { stage, now } = this, top = py(0) - H / 2 - 66;
    shape(c, sea, 0, () => c.rect(stage.left, top, stage.right - stage.left, stage.bottom - top));
    // Rolling crests in two flat tones. Rows slide against each other, so the sea never looks still under the deck.
    for (let row = 0; row < 12; row++) {
      const y = top + 8 + row * 48;
      if (y > stage.bottom) break;
      const way = row % 2 ? 1 : -1, gap = 190, shift = ((now * (24 + row * 3) * way) % gap) + (row % 3) * 60;
      for (let x = Math.floor(stage.left / gap) * gap - gap; x < stage.right + gap; x += gap) {
        const at = x + shift, high = 13 + 6 * Math.sin(now * 1.7 + x * 0.01 + row);
        shape(c, seaLight, 0, () => { c.moveTo(at - 62, y); c.quadraticCurveTo(at - 14, y - high * 1.6, at + 12, y - high); c.quadraticCurveTo(at + 30, y - 4, at + 66, y); c.quadraticCurveTo(at + 8, y - high * 0.4, at - 62, y); });
      }
    }
  }
  private plank(c: Pen, p: Plank, x: number, y: number) {
    const { bout, now } = this, i = y * planks.cols + x, seed = hash(i + bout.round * 60);
    let cx = px(x), cy = py(y), size = 1;
    if (p.gone) {
      const t = bout.time - p.goneAt;
      if (t > 0.42) return;
      size = 1 - t / 0.46;
      cy += t * t * 420;
    }
    const on = bout.men.findIndex((m) => m.x === x && m.y === y && (m.act === "stand" || m.act === "wind" || m.act === "shove" || m.act === "slip"));
    const strain = on < 0 ? sat(p.wear / 1.5) : sat(p.wear / bout.bear(on as Side)), going = p.doom > 0;
    if (!p.gone && (strain > 0.55 || going || p.wave > 0)) {
      const amp = going ? 2.6 : p.wave > 0 ? 1.4 : 2.8 * (strain - 0.4);
      cx += Math.sin(now * 74 + i) * amp;
      cy += Math.cos(now * 63 + i) * amp * 0.5 + (going ? (1 - p.doom / planks.drop) * 9 : strain * 4);
    }
    const w = (W - 3) * size, h = (H - 3) * size, l = cx - w / 2, t = cy - h / 2;
    const alarm = !p.gone && on >= 0 && strain > 0.6 && Math.floor(now * mix(7, 15, strain)) % 2 === 0,
      wet = !p.gone && p.wave > 0 && Math.floor(p.wave * 7) % 2 === 0;
    const top = alarm ? danger : wet ? "#79c3e8" : going ? woodDark : wood[(x + y) % 2];
    shape(c, going || p.gone ? sideDark : side, 4, () => c.rect(l, t + h - 4, w, (thick + 4) * size));
    shape(c, top, 4, () => c.roundRect(l, t, w, h, 4));
    c.strokeStyle = going ? sideDark : woodDark;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(l + 5, t + h * 0.36); c.lineTo(l + w - 5, t + h * 0.36);
    c.moveTo(l + 5, t + h * 0.7); c.lineTo(l + w - 5, t + h * 0.7);
    c.moveTo(l + w * (0.25 + seed * 0.4), t + h * 0.36); c.lineTo(l + w * (0.25 + seed * 0.4), t + h * 0.7);
    c.stroke();
    if (p.iron && p.life > 1) {
      for (const q of [0.09, 0.91]) shape(c, iron, 3, () => c.rect(l + w * q - 8, t, 16, h));
      shape(c, ironDark, 0, () => { for (const q of [0.09, 0.91]) for (const r of [0.2, 0.8]) { c.moveTo(l + w * q + 3, t + h * r); c.arc(l + w * q, t + h * r, 3.4, 0, 7); } });
    }
    // Cracks spread from the middle as it tires.
    const worn = going || p.gone ? 1 : Math.max(strain, p.life < 1 || (p.iron && p.life === 1) ? 0.35 : 0);
    if (worn > 0.08) {
      c.strokeStyle = ink;
      c.lineWidth = 3.2 * size;
      c.beginPath();
      for (let n = 0; n < 5; n++) {
        const a = seed * 6 + n * 1.257, long = (14 + 34 * worn) * size;
        if (n > 1 + worn * 5) break;
        c.moveTo(cx, cy);
        c.lineTo(cx + Math.cos(a) * long * 0.5 + 3, cy + Math.sin(a) * long * 0.28);
        c.lineTo(cx + Math.cos(a + 0.4) * long, cy + Math.sin(a + 0.4) * long * 0.58);
      }
      c.stroke();
    }
  }
  /** Water climbing over a plank it is about to take. Drawn over the whole deck, so no row hides it. */
  private crest(c: Pen, p: Plank, x: number, y: number) {
    if (p.gone || p.wave <= 0) return;
    const w = W - 3, h = H - 3, l = px(x) - w / 2, t = py(y) - h / 2;
    const k = 1 - p.wave / planks.wave.warn, up = 10 + 26 * k;
    shape(c, seaLight, 4, () => {
      c.moveTo(l - 6, t + h + 16);
      c.quadraticCurveTo(l + w * 0.18, t + h - up, l + w * 0.36, t + h + 2);
      c.quadraticCurveTo(l + w * 0.55, t + h - up * 1.25, l + w * 0.72, t + h + 2);
      c.quadraticCurveTo(l + w * 0.88, t + h - up, l + w + 6, t + h + 16);
      c.closePath();
    });
    shape(c, foam, 0, () => { for (const q of [0.2, 0.55, 0.88]) { c.moveTo(l + w * q + 9, t + h - up * 0.4); c.arc(l + w * q, t + h - up * 0.4, 8 + 5 * k, 0, 7); } });
  }
  /** The planks a shove will run along. The rival's line is the thing to step off. */
  private line(c: Pen, s: Side) {
    const m = this.bout.men[s], { x, y } = this.place(m);
    if (this.bout.phase !== "fight") return;
    if (m.act !== "wind") {
      // A small arrow at the toes: which way a shove or a leap will go.
      if (s || m.act === "fall" || m.act === "win") return;
      c.save();
      c.translate(x + m.fx * 56, y - 12 + m.fy * 38);
      c.scale(1, H / W);
      c.rotate(Math.atan2(m.fy, m.fx));
      shape(c, m.spring ? paper : gold, 4, () => poly(c, [[-9, -17], [17, 0], [-9, 17]]));
      c.restore();
      return;
    }
    const k = sat(m.t / planks.shove.wind);
    let far = 0;
    while (far < planks.shove.reach && this.bout.floor(m.x + m.fx * (far + 1), m.y + m.fy * (far + 1))) far++;
    if (!far) return;
    const unit = m.fx ? W : W, long = (far + 0.35) * unit * mix(0.45, 1, k), wide = 15 + 6 * k;
    c.save();
    c.translate(x, y - 14);
    c.scale(1, H / W);
    c.rotate(Math.atan2(m.fy, m.fx));
    shape(c, s ? danger : paper, 5, () => poly(c, [[38, -wide], [long - 34, -wide], [long - 34, -wide * 2.1], [long + 8, 0], [long - 34, wide * 2.1], [long - 34, wide], [38, wide]]));
    c.restore();
  }

  private cel(m: Hopper, s: Side): CelName {
    switch (m.act) {
      case "step": return runLoop[Math.floor(this.stride[s]) % 8];
      case "wind": return "crouch";
      case "shove": return m.t < 0.16 ? "ram" : "crouch";
      case "leap": return m.t < planks.leap.air * 0.7 ? "ram" : "crouch";
      case "pushed": return "hurt";
      case "slip": return Math.floor(this.now * 14) % 2 ? "hurt" : "reach";
      case "fall": return m.t < 0.14 ? "reach" : "hurt";
      case "win": return m.t < 0.1 ? "crouch" : "win";
    }
    if (m.stun > 0.12) return "hurt";
    return Cast.loop(idleLoop, this.now + s * 0.4, 5.5);
  }
  private man(c: Pen, s: Side) {
    const { bout, tall } = this, m = bout.men[s], p = this.place(m);
    let { x, y } = p, turn = 0, sy = 1, size = 1, lift = p.lift;
    if (bout.freeze > 0 && m.act === "pushed") x += Math.sin(this.now * 130) * 7;
    if (m.act === "fall") {
      const k = sat(m.t / 0.45);
      if (k >= 1) return;
      size = 1 - 0.45 * k;
      y += k * k * 74;
      lift = Math.sin(Math.min(1, k * 2) * Math.PI) * 16;
      turn = -this.face[s] * k * 1.1;
    } else {
      if (m.act === "wind") { x += Math.sin(this.now * 75) * 3 * sat(m.t / planks.shove.wind); x -= m.fx * 7; sy = 0.94; }
      if (m.act === "pushed") turn = this.face[s] * -0.35 * Math.sin(p.k * Math.PI);
      if (m.act === "slip") turn = Math.sin(this.now * 40) * 0.12;
      if (m.act === "win") lift = Math.abs(Math.sin(m.t * 9)) * 14;
      const here = bout.at(m.x, m.y);
      if (here && here.wear > bout.bear(s) * 0.6 && m.act === "stand") x += Math.sin(this.now * 60) * 1.8;
      shape(c, "#0c10244d", 0, () => c.ellipse(p.x, p.y, 38 - lift * 0.14, 12 - lift * 0.05, 0, 0, 7));
      shape(c, null, 3.5, () => c.ellipse(p.x, p.y, 43, 14, 0, 0, 7), s ? "#1f8ef1" : "#fa4035");
    }
    const h = this.squash[s] * sy;
    this.cast.draw(c, this.players[s], this.cel(m, s), x, y - lift, tall * size, { stride: this.stride[s], face: this.face[s], sx: 1 / h, sy: h, turn, tone: this.flash[s] > 0 ? paper : undefined });
    if (m.stun > 0.1 && m.act === "stand") for (let i = 0; i < 3; i++) {
      const a = this.now * 7 + (i * Math.PI * 2) / 3;
      shape(c, gold, 2.5, () => c.ellipse(x + Math.cos(a) * 30, y - tall - 2 + Math.sin(a) * 8, 6, 6, 0, 0, 7));
    }
  }

  draw() {
    const { stage, bout } = this, c = stage.pen, height = 867, seam = py(0) - H / 2 - 66;
    backdrop(c, stage, this.cast, "storm", seam - height * 0.69 + height * 0.8, 1300, 0, 0.92);
    this.water(c);
    for (let y = 0; y < planks.rows; y++) {
      for (let x = 0; x < planks.cols; x++) this.plank(c, bout.at(x, y)!, x, y);
      for (const s of [0, 1] as const) if (bout.men[s].act === "fall" && Math.min(planks.rows - 1, Math.max(0, bout.men[s].y)) === y) this.man(c, s);
    }
    bout.deck.forEach((p, i) => this.crest(c, p, i % planks.cols, Math.floor(i / planks.cols)));
    for (const s of [0, 1] as const) this.line(c, s);
    const order = ([0, 1] as Side[]).filter((s) => bout.men[s].act !== "fall").sort((a, b) => this.place(bout.men[a]).y - this.place(bout.men[b]).y);
    for (const s of order) this.man(c, s);
    this.splashColumns(c);
    this.fx.draw(c);
    if (bout.round > 1 && bout.since < 0.7 && bout.phase === "fight") lettering(c, "ROUND " + bout.round, 0, py(0) - 92, 54, gold);
  }
  /** Tall two-tone cel water geyser when a pirate plunges into the storm sea. */
  private splashColumns(c: Pen) {
    for (const g of this.geysers) {
      const k = sat(g.age / g.life),
        rise = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75,
        h = 152 * rise,
        w = (42 + 16 * k) * Math.max(0.15, rise);
      if (h < 6) continue;
      shape(c, seaLight, 4, () => {
        c.moveTo(g.x - w, g.y + 8);
        c.quadraticCurveTo(g.x - w * 0.7, g.y - h * 0.55, g.x - w * 1.15, g.y - h * 0.86);
        c.quadraticCurveTo(g.x, g.y - h * 1.16, g.x + w * 1.15, g.y - h * 0.86);
        c.quadraticCurveTo(g.x + w * 0.7, g.y - h * 0.55, g.x + w, g.y + 8);
        c.closePath();
      });
      shape(c, foam, 0, () => {
        c.moveTo(g.x - w * 0.55, g.y + 4);
        c.quadraticCurveTo(g.x - w * 0.35, g.y - h * 0.5, g.x - w * 0.75, g.y - h * 0.82);
        c.quadraticCurveTo(g.x, g.y - h * 1.04, g.x + w * 0.75, g.y - h * 0.82);
        c.quadraticCurveTo(g.x + w * 0.35, g.y - h * 0.5, g.x + w * 0.55, g.y + 4);
        c.closePath();
      });
      shape(c, foam, 3, () => c.ellipse(g.x, g.y + 6, w * 1.25, 14 * rise, 0, 0, 7));
    }
  }
  hud(): Hud {
    const { men, time } = this.bout, [me, foe] = men;
    const meter = (m: Hopper) => [
      { label: "Leap", value: 1 - m.spring / planks.leap.cooldown, tone: m.spring ? "#4bb8ff" : gold },
    ];
    const line = foe.act === "wind" && (foe.x === me.x || foe.y === me.y) && this.bout.reach(foe, me) > 0;
    return {
      goal: planks.rounds,
      meters: [meter(me), meter(foe)],
      middle: String(this.bout.deck.filter((p) => !p.gone).length),
      hint: line && time < 40 ? "Get off their line! Step or {B} to leap." : time < 6 ? "Keep moving! {A} shoves, {B} leaps a gap." : undefined,
    };
  }
}

export default kit<Planks>({
  make: (o) => new Planks(o),
  mind: (b, s, skill, temper, seed) => new PlanksMind(b, s, skill, temper, seed),
  Scene: PlanksScene,
});
