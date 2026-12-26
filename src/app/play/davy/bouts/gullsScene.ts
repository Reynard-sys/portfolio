import { backdrop } from "../core/backdrop";
import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { Cast, CelName, idleLoop } from "../core/cast";
import { props } from "../core/cels";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, lettering, mix, paper, red, sat, shape } from "../core/stage";
import { Bird, Gulls, GullsMind, Perch, Whacker, columnOf, roost, rowOf } from "./gulls";
import { kit } from "./roster";

const tall = 176,
  middle = 360,
  tones = ["#ff5a4c", "#3aa2ff"] as const,
  darks = ["#a8242b", "#1d5fae"] as const;
const rows = [{ y: 160, k: 0.84 }, { y: 270, k: 0.94 }, { y: 394, k: 1.06 }];
/** Bottom centre of a barrel, and how big things are at that depth. */
const spotOf = (at: number) => {
  const { y, k } = rows[rowOf(at)];
  return { x: middle + (columnOf(at) - 1) * 142 * k, y, k };
};
const homeOf = (side: Side) => ({ x: side ? 664 : 56, y: 316, k: 1 });

let gilt: HTMLCanvasElement | null = null;
/** The gull drawing dyed gold, line work kept. */
function goldGull(cast: Cast) {
  if (gilt) return gilt;
  const at = props.gull,
    sheet = at && cast.art(at[0]);
  if (!at || !sheet) return null;
  const [, x, y, w, h] = at,
    made = document.createElement("canvas");
  made.width = w;
  made.height = h;
  const c = made.getContext("2d")!;
  c.drawImage(sheet, x, y, w, h, 0, 0, w, h);
  c.globalCompositeOperation = "multiply";
  c.fillStyle = "#ffc93a";
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(sheet, x, y, w, h, 0, 0, w, h);
  return (gilt = made);
}

export class GullsScene extends Scene<Gulls> {
  private squash = [1, 1];
  private flash = [0, 0];
  private jolt = Array.from({ length: 9 }, () => 0);
  /** Cursors glide between barrels instead of blinking. */
  private mark = ([0, 1] as const).map((s) => ({ ...spotOf(s ? 5 : 3) }));

  focus() {
    return { x: -22, y: -58, w: 764, h: 500 };
  }
  spot(side: Side) {
    const { x, y } = this.place(this.bout.men[side]);
    return { x, y: y - 80 };
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this,
      s = c.side ?? 0,
      at = spotOf(c.x ?? 4),
      x = at.x,
      y = at.y - 78 * at.k;
    switch (c.kind) {
      case "pop":
        sound.play(c.text === "parrot" ? "gulp" : c.text === "gold" ? "ready" : "tick", 0.5, c.text === "parrot" ? 1.5 : 1.3 + (c.x ?? 0) * 0.04);
        this.jolt[c.x ?? 0] = 0.6;
        break;
      case "mark": if (!s) sound.play("tick", 0.25, 1.7); break;
      case "leap": {
        const home = homeOf(s);
        sound.play("swing", 0.6, s ? 0.85 : 1);
        fx.puff(home.x, home.y, 4, 12, 110);
        this.squash[s] = 0.84;
        break;
      }
      case "whack": {
        const big = (c.power ?? 0) > 0.6;
        sound.play(big ? "slam" : "hit", big ? 0.7 : 0.55, 1 + 0.05 * this.bout.men[s].run);
        if (big) sound.play("coin", 0.7);
        this.impact(big ? "heavy" : "light", x, y);
        fx.shards(x, y, big ? 14 : 8, 330, big ? gold : paper, ink, -Math.PI / 2, 2.6);
        fx.word(c.text || "+1", x, y - 54, big || c.text ? 50 : 36, tones[s], 0.6);
        this.jolt[c.x ?? 0] = 1;
        this.squash[s] = 1.12;
        break;
      }
      case "parrot":
        sound.play("slap", 0.8);
        sound.play("bad", 0.8);
        this.impact("light", x, y);
        fx.shards(x, y, 12, 330, "#6bd13c", ink, -Math.PI / 2, 2.6);
        fx.word("NOT THE PARROT!", x, y - 62, 34, red, 0.9);
        this.flash[s] = 0.07;
        this.jolt[c.x ?? 0] = 1;
        break;
      case "beaten":
        sound.play("clash", 0.6);
        fx.star(x, y, 56);
        // Only your own misses are news. Theirs show on them.
        if (!s) fx.word("TOO SLOW!", x, y - 128, 34, red, 0.6);
        stage.shake(0.3);
        this.flash[s] = 0.07;
        this.squash[s] = 1.2;
        break;
      case "whiff":
        sound.play("wood", 0.6, 0.8);
        fx.puff(x, y + 20, 4, 11, 90);
        this.jolt[c.x ?? 0] = 0.7;
        break;
      case "shout": {
        const home = homeOf(s);
        sound.play("whistle", 0.4);
        fx.word("SHOO!", home.x + (s ? -34 : 34), home.y - tall - 16, 32, tones[s], 0.6);
        this.squash[s] = 1.14;
        break;
      }
      case "shooed":
        sound.play("dash");
        fx.puff(x, y, 5, 11, 130, paper, "#cfd8e6");
        break;
      case "frenzy":
        sound.play("whistle");
        sound.heat = 1;
        fx.word("FEEDING FRENZY!", middle, 60, 52, gold, 1.3);
        break;
      case "sudden":
        sound.play("warn");
        fx.word("NEXT GULL WINS", middle, 60, 46, red, 1.4);
        break;
      case "verdict":
        sound.play("cheer", 1);
        fx.confetti(this.spot(s).x, 90, 50);
        break;
    }
  }
  step(dt: number) {
    super.step(dt);
    this.jolt = this.jolt.map((j) => ease(j, 0, 11, dt));
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 13, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      const to = spotOf(this.bout.men[s].at),
        m = this.mark[s];
      m.x = ease(m.x, to.x, 34, dt);
      m.y = ease(m.y, to.y, 34, dt);
      m.k = ease(m.k, to.k, 34, dt);
    }
  }

  // --- Barrels and birds

  private barrel(c: Pen, i: number, p: Perch) {
    const { x, y, k } = spotOf(i),
      j = this.jolt[i];
    c.save();
    c.translate(x + Math.sin(this.now * 70) * j * 3, y);
    c.scale(k * (1 + j * 0.07), k * (1 - j * 0.08));
    shape(c, "#0c10244d", 0, () => c.ellipse(4, 0, 64, 15, 0, 0, 7));
    // The last stretch is played on golden barrels, hopping in turn.
    const gilt = this.bout.frenzy && !this.bout.verdict;
    if (gilt) c.translate(0, -Math.max(0, Math.sin(this.now * 9 + i * 0.7)) * 7);
    const hasParrot = p.bird === "parrot" && p.state === "up";
    shape(c, "#2a1830", 5, () => c.ellipse(0, -60, 47, 15, 0, 0, 7), hasParrot ? red : ink);
    this.bird(c, p);
    // The front wall hides whatever is still inside.
    shape(c, gilt ? "#ffc63d" : "#b36f3c", 5, () => {
      c.moveTo(-47, -60);
      c.bezierCurveTo(-60, -40, -58, -14, -42, 0);
      c.quadraticCurveTo(0, 15, 42, 0);
      c.bezierCurveTo(58, -14, 60, -40, 47, -60);
      c.bezierCurveTo(40, -40, -40, -40, -47, -60);
      c.closePath();
    });
    c.fillStyle = gilt ? "#e0942a" : "#8a4f2c";
    c.beginPath();
    c.moveTo(47, -57);
    c.bezierCurveTo(58, -40, 56, -14, 41, -1);
    c.quadraticCurveTo(28, 5, 16, 6);
    c.bezierCurveTo(28, -14, 28, -32, 22, -48);
    c.quadraticCurveTo(38, -50, 47, -57);
    c.fill();
    c.strokeStyle = "#7a4427";
    c.lineWidth = 3;
    for (const o of [-24, -2, 18]) {
      c.beginPath();
      c.moveTo(o * 0.95, -44);
      c.quadraticCurveTo(o * 1.25, -20, o * 0.95, 6);
      c.stroke();
    }
    for (const [yy, w] of [[-35, 55], [-8, 50]] as const) for (const [line, tone] of [[13, ink], [7, "#8792a8"]] as const) {
      c.beginPath();
      c.moveTo(-w, yy);
      c.quadraticCurveTo(0, yy + 24, w, yy);
      c.lineWidth = line;
      c.strokeStyle = tone;
      c.stroke();
    }
    c.restore();
  }
  private bird(c: Pen, p: Perch) {
    if (!p.bird || p.state === "fly" || p.state === "empty") return;
    let lift = 0,
      sx = 1,
      sy = 1;
    if (p.state === "up") {
      const k = sat(p.t / roost.rise);
      // Pops past its height, then settles.
      lift = 88 * (k < 0.75 ? 1.12 * Math.sin((k / 0.75) * Math.PI * 0.5) : mix(1.12, 1, (k - 0.75) / 0.25));
      sy = k < 1 ? 1.1 : 1 + Math.sin(this.now * 9 + p.id) * 0.03;
      sx = 2 - sy;
      // Fidgets when it is about to go.
      if (p.stay - p.t < 0.3) sx *= 1 + Math.sin(this.now * 50) * 0.05;
    } else if (p.state === "down") lift = 88 * (1 - sat(p.t / roost.duck));
    else {
      const k = sat(p.t / 0.34);
      lift = 62 * (1 - k * k);
      sx = 1.35;
      sy = 0.5;
    }
    c.save();
    c.beginPath();
    c.rect(-90, -230, 180, 222);
    c.clip();
    const leaving = p.state === "up" && p.bird !== "parrot" && p.stay - p.t < 0.32;
    this.plumage(c, p.bird, 0, -lift + 8 + (leaving ? 8 : 0), 96, sx, sy);
    // Clear red prohibition badge (no-symbol) on green parrots so "do not hit" reads at a glance.
    if (p.bird === "parrot" && p.state === "up" && p.t >= roost.bare * 0.5) {
      const bx = 30,
        by = -lift - 24,
        r = 15;
      shape(c, paper, 3.5, () => c.arc(bx, by, r, 0, 7), red);
      c.lineWidth = 4.5;
      c.strokeStyle = red;
      c.beginPath();
      c.arc(bx, by, r - 1, 0, 7);
      c.moveTo(bx - 9, by - 9);
      c.lineTo(bx + 9, by + 9);
      c.stroke();
    }
    // Duck-soon sweat-drop tell on gulls about to disappear.
    if (leaving && Math.floor(this.now * 16) % 2 === 0) {
      const dx = 32,
        dy = -lift - 28;
      shape(c, "#8ff0ff", 2.5, () => {
        c.moveTo(dx, dy - 10);
        c.quadraticCurveTo(dx + 8, dy + 4, dx, dy + 9);
        c.quadraticCurveTo(dx - 8, dy + 4, dx, dy - 10);
      });
    }
    if (p.state === "hit") for (let i = 0; i < 3; i++) {
      const a = this.now * 9 + i * 2.1;
      shape(c, gold, 2.5, () => c.ellipse(Math.cos(a) * 40, -lift - 26 + Math.sin(a) * 9, 6, 6, 0, 0, 7));
    }
    c.restore();
  }
  private plumage(c: Pen, bird: Bird, x: number, y: number, size: number, sx = 1, sy = 1, turn = 0) {
    if (bird === "parrot") return this.cast.prop(c, "parrot", x, y, size * 1.02, { sx, sy, turn });
    const made = bird === "gold" ? goldGull(this.cast) : null;
    if (!made) return this.cast.prop(c, "gull", x, y, size, { sx, sy, turn });
    const k = (size * 1.08) / Math.max(made.width, made.height);
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(sx * k, sy * k);
    c.drawImage(made, -made.width / 2, -made.height / 2);
    c.restore();
    this.cast.prop(c, "crown", x + 1, y - size * 0.5 * sy, 40, { turn });
  }
  private flights(c: Pen) {
    this.bout.perches.forEach((p, i) => {
      if (p.state !== "fly" || !p.bird) return;
      const a = spotOf(p.from),
        b = spotOf(i),
        k = sat(p.t / roost.shoo.fly),
        flap = Math.sin(this.now * 42);
      this.plumage(c, p.bird, mix(a.x, b.x, k), mix(a.y, b.y, k) - 78 - Math.sin(k * Math.PI) * 74, 92, 1 + flap * 0.16, 1 - flap * 0.1, (b.x > a.x ? 1 : -1) * 0.22);
    });
  }
  private reticle(c: Pen, s: Side) {
    const { x, y, k } = this.mark[s],
      pulse = 1 + Math.sin(this.now * 9 + s * 2) * 0.04,
      m = this.bout.men[s];
    if (s === 1) {
      // Rival keeps four blue corner brackets cleanly around the barrel base.
      const w = 78 * k;
      c.save();
      c.translate(x, y - 3);
      c.scale(pulse, pulse);
      for (const [line, tone] of [[11, ink], [5, tones[1]]] as const) {
        c.lineWidth = line;
        c.strokeStyle = tone;
        for (let i = 0; i < 4; i++) {
          c.beginPath();
          c.ellipse(0, 0, w, w * 0.36, 0, i * (Math.PI / 2) + 0.28, i * (Math.PI / 2) + Math.PI / 2 - 0.28);
          c.stroke();
        }
      }
      c.restore();
      return;
    }
    // Player reticle lifted cleanly onto the barrel rim with crisp crosshair ticks so it never hides under rims or blurs with blue.
    const ry = y - 58 * k,
      rx = 56 * k,
      ryRad = 20 * k;
    c.save();
    c.translate(x, ry);
    c.scale(pulse, pulse);
    for (const [line, tone] of [[11, ink], [5.5, gold], [2.5, tones[0]]] as const) {
      c.lineWidth = line;
      c.strokeStyle = tone;
      c.beginPath();
      c.ellipse(0, 0, rx, ryRad, 0, 0, 7);
      c.stroke();
    }
    // Four bold outer corner pointers.
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const px = dx * (rx + 12),
        py = dy * (ryRad + 11);
      shape(c, tones[0], 3, () => {
        if (dx) {
          c.moveTo(px - dx * 9, py);
          c.lineTo(px + dx * 6, py - 7);
          c.lineTo(px + dx * 6, py + 7);
        } else {
          c.moveTo(px, py - dy * 8);
          c.lineTo(px - 7, py + dy * 5);
          c.lineTo(px + 7, py + dy * 5);
        }
        c.closePath();
      });
    }
    c.restore();
    if (m.cool <= 0 && this.bout.time < 6) {
      const isTouch = this.stage.names.a === "Red";
      const by = y + 26 * k;
      if (isTouch) {
        shape(c, red, 3, () => c.arc(x, by, 10, 0, 7));
        shape(c, paper, 0, () => c.arc(x - 3, by - 3, 3.5, 0, 7));
      } else {
        shape(c, tones[0], 3, () => c.roundRect(x - 14, by - 13, 28, 26, 7));
        lettering(c, this.stage.names.a, x, by + 1, 18, paper, { rim: 0.14 });
      }
    }
  }

  // --- Fighters

  private place(m: Whacker) {
    const home = homeOf(m.side),
      flip = m.side ? -1 : 1,
      at = spotOf(m.goal);
    const there = { x: at.x - 66 * flip * at.k, y: at.y - 8, k: at.k };
    let k = 0,
      up = 0;
    if (m.act === "leap") {
      k = sat(m.t / m.long);
      up = Math.sin(k * Math.PI) * 92 + k * 10;
      k = k * k * (3 - 2 * k);
    } else if (m.act === "smash") k = 1;
    else if (m.act === "stun") k = 1 - sat((m.t - 0.12) / 0.22);
    else if (m.act === "home") {
      const q = sat(m.t / m.long);
      k = 1 - q;
      up = Math.sin(q * Math.PI) * 46;
    }
    return { x: mix(home.x, there.x, k), y: mix(home.y, there.y, k), k: mix(1, there.k, k), up };
  }
  private cel(m: Whacker): CelName {
    switch (m.act) {
      case "leap": return m.t < m.long * 0.3 ? "windup" : m.t < m.long * 0.85 ? "coil" : "strike";
      case "smash": return m.t < 0.1 ? "strike" : "follow";
      case "home": return "ram";
      case "stun": return "hurt";
      case "shoo": return m.t < 0.05 ? "windup" : "reach";
      case "win": return "win";
      case "lose": return "hurt";
      default: return Cast.loop(idleLoop, this.now + m.side * 0.4, 5.5);
    }
  }
  private fighter(c: Pen, s: Side) {
    const m = this.bout.men[s],
      p = this.place(m),
      flip = s ? -1 : 1,
      q = this.squash[s];
    const shake = this.bout.freeze > 0 && m.act === "stun" ? Math.sin(this.now * 130) * 6 : 0;
    const size = tall * p.k;
    shape(c, "#0c10244d", 0, () => c.ellipse(p.x, p.y + 2, (50 - p.up * 0.18) * p.k, 10 * p.k, 0, 0, 7));
    this.cast.draw(c, this.players[s], this.cel(m), p.x + shake, p.y - p.up, size, {
      face: m.act === "home" ? -flip : flip, sx: 1 / q, sy: q,
      turn: m.act === "leap" ? flip * mix(-0.25, 0.3, sat(m.t / m.long)) : m.act === "stun" ? Math.sin(m.t * 15) * 0.09 : 0,
      tone: this.flash[s] > 0 ? paper : undefined,
    });
    if (m.act === "stun") for (let i = 0; i < 3; i++) {
      const a = this.now * 7 + (i * Math.PI * 2) / 3;
      shape(c, gold, 2.5, () => c.ellipse(p.x + Math.cos(a) * 32, p.y - size - 4 + Math.sin(a) * 8, 6, 6, 0, 0, 7));
    }
  }
  /** Each side's boards: a mat in their colour, so home is never in doubt. */
  private mat(c: Pen, s: Side) {
    const { x, y } = homeOf(s);
    shape(c, darks[s], 5, () => c.ellipse(x, y + 5, 74, 21, 0, 0, 7));
    shape(c, tones[s], 0, () => c.ellipse(x, y + 1, 64, 15, 0, 0, 7));
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen,
      wide = Math.max(1560, (stage.right - stage.left) * 1.02);
    // The painted boards run on toward the camera, wider as they come.
    backdrop(c, stage, this.cast, "harbour", 118 + wide * 0.056, wide, middle, 0.9);
    c.fillStyle = "#a8693c";
    const edge = 118 + wide * 0.056 + (wide * 2) / 3 * 0.2 - 2;
    if (edge < stage.bottom) {
      const w = stage.right - stage.left;
      let y = edge,
        i = 0;
      while (y < stage.bottom) {
        const h = 46 + i * 9;
        c.fillStyle = i % 2 ? "#cf8d5f" : "#ab6b58";
        c.fillRect(stage.left, y, w, h);
        c.fillStyle = "#6d3c3a";
        c.fillRect(stage.left, y, w, 4);
        y += h;
        i++;
      }
    }
    this.mat(c, 0);
    this.mat(c, 1);
    const men = ([0, 1] as const).map((s) => ({ y: this.place(bout.men[s]).y, draw: () => this.fighter(c, s) }));
    const queue = [
      ...bout.perches.map((p, i) => ({ y: spotOf(i).y, draw: () => this.barrel(c, i, p) })),
      { y: this.mark[1].y - 40, draw: () => this.reticle(c, 1) },
      { y: this.mark[0].y + 1, draw: () => this.reticle(c, 0) },
      ...men,
    ].sort((a, b) => a.y - b.y);
    for (const q of queue) q.draw();
    this.flights(c);
    this.fx.draw(c);
  }
  hud(): Hud {
    const { men, clock, sudden, time } = this.bout;
    const side = (m: Whacker) => [
      { label: "Shoo", value: 1 - m.cool / roost.shoo.cool, tone: m.cool <= 0 ? gold : "#4bb8ff" },
    ];
    const foe = men[1];
    return {
      goal: 99,
      meters: [side(men[0]), side(foe)],
      middle: sudden ? "!" : String(Math.ceil(clock)),
      hint: time < 4 ? "Aim the red ring, press {A} to whack. Skip parrots!"
        : time > 7 && time < 11 ? "Press {B} to shoo a gull to your side."
        : men[other(foe.side)].run % 4 === 3 ? "One more in a row for a bonus!"
        : undefined,
    };
  }
}

export default kit<Gulls>({
  make: (o) => new Gulls(o),
  mind: (b, side, skill, temper, seed) => new GullsMind(b, side, skill, temper, seed),
  Scene: GullsScene,
});
