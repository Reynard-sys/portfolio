import { backdrop } from "../core/backdrop";
import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { Cast, CelName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { ease, gold, ink, lettering, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Knives, KnivesMind, Lane, Thrower, hold } from "./knives";
import { kit } from "./roster";

const base = 430,
  step = 134,
  tall = 132,
  mid = hold.wide / 2,
  shelf = 178;
const floorOf = (lane: number) => base - lane * step;
const chest = (lane: number) => floorOf(lane) - 66;

export class KnivesScene extends Scene<Knives> {
  private squash = [1, 1];
  private shake = [0, 0];

  focus() {
    const w = this.stage.w < this.stage.h ? 624 : 700;
    return { x: mid - w / 2, y: floorOf(2) - 142, w, h: 2 * step + 142 + 78 };
  }
  spot(side: Side) {
    const m = this.bout.men[side];
    return { x: mix(m.x, mid, 0.28), y: floorOf(m.lane) - 60 };
  }
  cue(c: Cue) {
    const { fx, sound, stage, bout } = this,
      s = c.side ?? 0,
      m = bout.men[s],
      face = s ? -1 : 1,
      big = stage.w < stage.h ? 1.25 : 1,
      y = c.y === undefined ? chest(m.lane) : chest(c.y);
    switch (c.kind) {
      case "hop":
        sound.play("dash", 0.3);
        this.squash[s] = 1.16;
        fx.puff(m.x, floorOf(m.from), 3, 9, 90, "#cbb7a0", "#8d7564");
        break;
      case "wind": sound.play("swing", 0.25, 0.8); this.squash[s] = 0.93; break;
      case "fan":
        sound.play("ready");
        sound.play("charge");
        fx.star(m.x - face * 30, y - 58, 34, paper, red);
        break;
      case "throw":
        sound.play((c.power ?? 0) > 0.5 ? "heave" : "swing", 0.8, 1.25);
        fx.streaks(m.x + face * 50, y, 3, s ? Math.PI : 0, 40);
        break;
      case "feint": sound.play("tick"); fx.word("fake", m.x, floorOf(m.lane) - tall - 6, 24 * big, "#a9d8ff", 0.45); break;
      case "none": sound.play("bad"); fx.word("no knives", m.x, floorOf(m.lane) - tall - 6, 24 * big, "#a9d8ff"); break;
      case "reach": sound.play("swing", 0.4, 0.8); break;
      case "boot": sound.play("tick"); break;
      case "pull": sound.play("pick", 0.5); this.squash[s] = 0.92; break;
      case "stick": {
        const x = s ? hold.wide - hold.wall : hold.wall;
        sound.play("wood", 0.7, 1.3);
        fx.shards(x, y, 4, 220, "#c98a52", ink, s ? Math.PI : 0, 1.6);
        this.shake[s] = 1;
        break;
      }
      case "clash":
        sound.play("clash", 0.8, 1.15);
        fx.star(c.x ?? mid, y, 42);
        fx.shards(c.x ?? mid, y, 9, 380, "#dfe9f5");
        stage.shake(0.12);
        break;
      case "snatch":
        sound.play("parry", 0.6, 1.1);
        sound.duck(0.25);
        fx.star(m.x + face * 36, y, 56, paper, "#58d7ff");
        fx.ring(m.x + face * 36, y, 72, "#c9f4ff");
        fx.word("SNATCHED!", m.x + face * 60, y - 62, 30 * big, "#9beaff", 0.6);
        stage.shake(0.2);
        this.squash[s] = 0.88;
        break;
      case "hit":
        sound.play("hit", 1);
        sound.play("slam", 0.5, 1.2);
        this.impact((c.power ?? 0) >= 1 ? "final" : "heavy", m.x + face * 14, y);
        fx.shards(m.x, y, 10, 420, paper, ink, s ? 0 : Math.PI, 1.5);
        sound.play((c.power ?? 0) >= 1 ? "cheer" : s ? "point" : "gasp");
        this.squash[s] = 1.16;
        break;
      case "sudden": sound.play("warn"); fx.word("NEXT KNIFE WINS", mid, chest(2) + 30, 44, red, 1.3); break;
    }
  }
  step(dt: number) {
    super.step(dt);
    this.sound.heat = mix(0.25, 1, this.bout.pace);
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 13, dt);
      this.shake[s] = ease(this.shake[s], 0, 7, dt);
    }
  }

  private cel(m: Thrower): CelName {
    const { bout } = this;
    switch (m.act) {
      case "hop": return m.lane > m.from ? "run3" : "run7";
      case "wind": return m.t < bout.wind * 0.45 ? "windup" : "coil";
      case "fan": return "coil";
      case "rest": return m.t < 0.05 ? "strike" : "follow";
      case "snatch": return "reach";
      case "open": return "brace";
      case "caught": return "guard";
      case "hurt": return bout.verdict && m.t > 0.45 ? "down" : "hurt";
      case "win": return "win";
      default: {
        const danger = bout.air.some((k) => k.from !== m.side && !k.past && k.lane === m.lane);
        return danger ? "crouch" : Cast.loop(idleLoop, this.now + m.side * 0.4, 6);
      }
    }
  }
  private pirate(s: Side) {
    const c = this.stage.pen,
      { bout } = this,
      m = bout.men[s],
      face = s ? -1 : 1;
    let y = floorOf(m.lane),
      x = m.x,
      turn = 0;
    if (m.act === "hop") {
      const k = sat(m.t / hold.hop);
      y = mix(floorOf(m.from), y, k * (2 - k)) - Math.sin(k * Math.PI) * 22;
    } else if (m.act === "hurt") {
      const k = sat(m.t / 0.3);
      if (bout.freeze > 0) x += Math.sin(this.now * 130) * 6;
      else x -= face * Math.sin(k * Math.PI) * 20;
      turn = -face * 0.18 * Math.sin(k * Math.PI);
    } else if (m.act === "fan") x += Math.sin(this.now * 80) * 2 * sat(m.t / hold.fan.wind);
    const h = this.squash[s];
    if (m.act !== "hop") shape(c, "#0c102466", 0, () => c.ellipse(x, floorOf(m.lane) + 2, 38, 6, 0, 0, 7));
    this.cast.draw(c, this.players[s], this.cel(m), x, y, tall, { face, sx: 1 / h, sy: h, turn });
    // Untouchable for a moment after a hit: small stars, not a flicker.
    if (m.safe > 0 && !bout.verdict) for (let i = 0; i < 3; i++) {
      const a = this.now * 7 + (i * Math.PI * 2) / 3;
      shape(c, gold, 2.5, () => c.ellipse(x + Math.cos(a) * 26, y - tall - 2 + Math.sin(a) * 6, 5, 5, 0, 0, 7));
    }
    if (m.act === "fan") for (const i of [-1, 0, 1]) this.cast.prop(c, "knife", x - face * 40 + i * 13, y - tall - 2 - (i ? 0 : 7), 44, { turn: -Math.PI / 2 + i * 0.5 });
    if (m.act === "caught") this.cast.prop(c, "knife", x + face * 40, y - 74, 52, { face: -face, turn: -face * 0.5 });
    if (m.act === "snatch") {
      for (const [w, tone] of [[10, ink], [5, "#8ff0ff"]] as const) {
        c.beginPath();
        c.arc(x + face * 24, y - 66, 46, face > 0 ? -1 : Math.PI - 1, face > 0 ? 1 : Math.PI + 1);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
    }
  }
  private racks() {
    const c = this.stage.pen;
    for (const s of [0, 1] as const) {
      const inner = s ? hold.wide - shelf : shelf,
        wall = s ? hold.wide : 0,
        way = s ? 1 : -1,
        tone = s ? "#2f7fe0" : "#e8433a";
      // The post the misses stick in, with the ship's ribs left showing behind it.
      shape(c, "#a86b3e", 4, () => c.rect(s ? wall - 26 : wall, floorOf(2) - 150, 26, 2 * step + 162));
      c.fillStyle = "#8d5733";
      for (let i = 0; i < 6; i++) c.fillRect(s ? wall - 24 : wall + 2, floorOf(2) - 104 + i * 66, 22, 4);
      for (const lane of [0, 1, 2]) {
        const y = floorOf(lane) + this.shake[s] * Math.sin(this.now * 70) * 1.6;
        const from = Math.min(wall, inner),
          w = Math.abs(inner - wall) + 8;
        if (lane) {
          // Braces under the shelf, then the shelf itself with a lit top edge.
          shape(c, "#5f3a26", 3.5, () => poly(c, [[wall - way * 26, y + 58], [wall - way * 26, y + 38], [wall - way * 78, y + 12], [wall - way * 104, y + 12]]));
        }
        shape(c, "#9a5f38", 4, () => c.roundRect(from - (s ? 8 : 0), y, w, 17, 4));
        c.fillStyle = "#c98a52";
        c.fillRect(from - (s ? 5 : -3), y + 2, w - 6, 5);
        const hasStuck = this.bout.men[s].stuck[lane as Lane] > 0;
        shape(c, hasStuck ? gold : tone, 3, () => c.roundRect(inner - 6 - (s ? 8 : 0) + (s ? 4 : -2), y - 2, 12, 21, 4));
      }
    }
  }
  private stuck() {
    const c = this.stage.pen;
    for (const m of this.bout.men) for (const lane of [0, 1, 2] as Lane[]) {
      const count = m.stuck[lane];
      if (!count) continue;
      const wall = m.side ? hold.wide - 42 : 42,
        cy = chest(lane),
        shiver = this.shake[m.side] * Math.sin(this.now * 80) * 0.14,
        pulse = 1 + Math.sin(this.now * 7 + lane * 2) * 0.14;
      // Warm cel pickup ring & glint behind wall-stuck knives so the ammo-steal loop reads at a glance.
      shape(c, gold, 3.5, () => c.arc(wall, cy, 24 * pulse, 0, 7));
      shape(c, paper, 0, () => c.arc(wall, cy, 14 * pulse, 0, 7));
      for (let i = 0; i < Math.min(4, count); i++) {
        this.cast.prop(c, "knife", wall, cy - 12 + i * 13, 62, { turn: (m.side ? 0 : Math.PI) + shiver + (i - 1) * 0.1 });
      }
      // 4-point star glint + count tag.
      const gx = wall + (m.side ? -16 : 16),
        gy = cy - 22,
        gr = 9 * pulse;
      shape(c, paper, 2.5, () => poly(c, [[gx, gy - gr], [gx + gr * 0.3, gy - gr * 0.3], [gx + gr, gy], [gx + gr * 0.3, gy + gr * 0.3], [gx, gy + gr], [gx - gr * 0.3, gy + gr * 0.3], [gx - gr, gy], [gx - gr * 0.3, gy - gr * 0.3]]));
      lettering(c, `+${count}`, wall + (m.side ? -22 : 22), cy + 24, 21, gold, { rim: 0.24 });
    }
  }
  /** Where a throw is going, drawn while the arm is still back. The rival's is warm: that one is for you. */
  private lines() {
    const c = this.stage.pen,
      { bout } = this;
    for (const m of bout.men) {
      if (m.act !== "wind" && m.act !== "fan") continue;
      const face = m.side ? -1 : 1,
        k = m.act === "fan" ? sat(m.t / hold.fan.wind) : sat(m.t / bout.wind),
        far = hold.wide - 2 * hold.stand - 90;
      for (const lane of m.act === "fan" ? [0, 1, 2] : [m.lane]) {
        const x = m.x + face * 46,
          y = chest(lane),
          to = x + face * far * (0.25 + 0.75 * k),
          w = m.side ? 7 : 6;
        shape(c, m.side ? "#ff8a1f" : "#9fdcff", 3, () => poly(c, [[x, y - w], [to, y - 2], [to + face * 14, y], [to, y + 2], [x, y + w]]));
      }
    }
  }
  private flying() {
    const c = this.stage.pen;
    for (const k of this.bout.air) {
      const y = chest(k.lane),
        way = Math.sign(k.v),
        m = this.bout.men[other(k.from)],
        gap = Math.abs(m.x - k.x);
      const tail = Math.min(120, Math.abs(k.v) * 0.09);
      for (const [w, tone] of [[13, k.from ? "#ff8a1f" : "#9fdcff"], [6, paper]] as const)
        shape(c, tone, tone === paper ? 0 : 3, () => poly(c, [[k.x, y - w], [k.x - way * tail, y], [k.x, y + w]]));
      // Whole turns only, so it always arrives point first.
      const turns = k.past ? 0 : (gap / 250) * Math.PI * 2;
      this.cast.prop(c, "knife", k.x, y, 66, { turn: (way > 0 ? 0 : Math.PI) - way * turns });
    }
  }
  /** What each pirate has left, big enough to count at a glance on a solid rack tray. */
  private belt(s: Side) {
    const c = this.stage.pen,
      n = this.bout.men[s].knives,
      trayW = 216,
      tx = s ? hold.wide - trayW - 6 : 6,
      ty = base + 22;
    shape(c, "#3a231c", 3.5, () => c.roundRect(tx, ty, trayW, 44, 10));
    c.fillStyle = s ? "#2f7fe0" : "#e8433a";
    c.fillRect(tx + 6, ty + 3, trayW - 12, 5);
    for (let i = 0; i < hold.most; i++) {
      const x = s ? hold.wide - 30 - i * 33 : 30 + i * 33,
        y = ty + 23;
      if (i < n) this.cast.prop(c, "knife", x, y, 42, { turn: -Math.PI / 2 + 0.12 });
      else shape(c, "#211413", 2, () => c.ellipse(x, y + 2, 5, 5, 0, 0, 7), "#5d3f35");
    }
  }
  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "hold", base + 14, 1000, mid, 0.85);
    this.racks();
    this.stuck();
    this.belt(0);
    this.belt(1);
    this.lines();
    const front: Side = bout.men[0].act === "hurt" ? 1 : 0;
    this.pirate(other(front));
    this.pirate(front);
    this.flying();
    this.fx.draw(c);
  }
  hud(): Hud {
    const { bout } = this,
      [me, foe] = bout.men;
    const ammo = (m: Thrower) => [{ label: "Knives", value: m.knives / hold.most, tone: m.knives >= hold.fan.cost ? gold : m.knives === 0 ? red : "#9beaff", hot: m.knives >= hold.fan.cost }];
    const hint =
      foe.act === "fan" ? "All three! Press {B} to snatch."
      : me.knives === 0 && me.stuck.some(Boolean) ? "Out of knives! Grab a gold one from your wall."
      : me.knives === 0 ? "Out of knives! Snatch ({B}) or wait."
      : bout.time < 5 ? "Press {A} to throw along your shelf."
      : bout.time < 12 && me.stuck.some(Boolean) ? "Hop to a gold knife in your wall to grab it."
      : bout.time < 16 && me.knives >= 3 ? "Hold {A} to throw on all three shelves."
      : undefined;
    return { goal: hold.wins, meters: [ammo(me), ammo(foe)], middle: bout.sudden ? "!" : String(Math.ceil(bout.clock)), hint };
  }
}

export default kit<Knives>({
  make: (o) => new Knives(o),
  mind: (b, side, skill, temper, seed) => new KnivesMind(b, side, skill, temper, seed),
  Scene: KnivesScene,
});
