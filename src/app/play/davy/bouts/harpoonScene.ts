import { backdrop } from "../core/backdrop";
import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { Cast, CelName, PropName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, lettering, mix, paper, puffPath, red, sat, shape } from "../core/stage";
import { Fish, Harpoon, HarpoonMind, Kind, Thrower, catches, handOf, sea } from "./harpoon";
import { kit } from "./roster";

const tall = 152,
  stand = 60,
  tell = "#ff7a2e",
  floor = sea.deep + 26;
const picture: Record<Kind, [PropName, number]> = {
  silver: ["fishSilver", 74], big: ["fishBig", 128], gold: ["fishGold", 76], octopus: ["octopus", 96],
};

export class HarpoonScene extends Scene<Harpoon> {
  private squash = [1, 1];
  private lean = [0, 0];
  /** What each boat has landed, newest last. */
  private pile: [Kind[], Kind[]] = [[], []];
  private leap: { side: Side; kind: Kind; t: number }[] = [];
  private wet = [0, 0];

  focus() {
    return { x: -14, y: -205, w: sea.wide + 28, h: floor + 235 };
  }
  spot(side: Side) {
    return { x: this.deckX(side), y: -80 };
  }
  private deckX(side: Side) {
    return side ? sea.wide - stand : stand;
  }
  private bob(side: Side) {
    return Math.sin(this.now * 1.9 + side * 2) * 4;
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this,
      s = c.side ?? 0,
      hand = handOf(s),
      x = c.x ?? hand.x,
      y = c.y ?? hand.y,
      flip = s ? -1 : 1;
    switch (c.kind) {
      case "charge": sound.play("charge", 0.4, s ? 0.85 : 1); break;
      case "throw":
        sound.play("heave", 0.5 + 0.5 * (c.power ?? 0));
        this.squash[s] = 0.88;
        this.lean[s] = 0.16;
        break;
      case "miss": sound.play("tick", 0.4, 0.6); fx.puff(x, Math.min(y, floor - 6), 3, 9, 50, paper, "#bfe6ff"); break;
      case "hook":
        sound.play("hit", 0.35 + 0.4 * (c.power ?? 0));
        this.impact("light", x, y);
        break;
      case "steal":
        sound.play("parry");
        this.impact("heavy", x, y);
        fx.word("STOLEN!", x, y - 62, 42, s ? red : gold, 0.9);
        this.squash[other(s)] = 1.18;
        this.lean[other(s)] = -0.3;
        sound.play("gasp");
        break;
      case "yank":
        sound.play("row", 0.9, 1.3);
        this.lean[s] = -0.26;
        this.squash[s] = 1.08;
        fx.streaks(x, y, 4, Math.atan2(hand.y - y, hand.x - x), 40);
        break;
      case "ink":
        sound.play("splash", 0.7);
        sound.play("bad", 0.5);
        fx.puff(x, y, 12, 30, 170, "#3d2a58", "#22183a");
        fx.puff(hand.x, hand.y - 40, 8, 20, 120, "#3d2a58", "#22183a");
        fx.word("INKED!", hand.x + 40 * flip, -190, 34, "#d9a8ff");
        this.wet[s] = sea.ink;
        break;
      case "land": {
        const kind = c.text as Kind,
          { worth } = catches[kind];
        this.leap.push({ side: s, kind, t: 0 });
        sound.play("splash", 0.4 + (c.power ?? 0) * 0.5);
        sound.play(kind === "silver" ? "pick" : "coin", 0.6, kind === "gold" ? 1.25 : 1);
        fx.drops(hand.x, 0, kind === "silver" ? 6 : 14, 330);
        fx.word("+" + worth, hand.x + 34 * flip, -128, kind === "silver" ? 34 : 54, kind === "silver" ? paper : gold, 0.9);
        if (kind !== "silver") stage.shake(0.22);
        break;
      }
      case "rush":
        sound.play("whistle");
        sound.heat = 1;
        fx.word("GOLD RUSH!", sea.wide / 2, -96, 58, gold, 1.4);
        break;
      case "sudden":
        sound.play("warn");
        fx.word("NEXT CATCH WINS", sea.wide / 2, -96, 46, red, 1.4);
        break;
      case "verdict":
        sound.play("cheer", 1);
        fx.confetti(this.deckX(s), -160, 50);
        break;
    }
  }
  step(dt: number) {
    super.step(dt);
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 11, dt);
      this.lean[s] = ease(this.lean[s], 0, 7, dt);
      this.wet[s] = Math.max(0, this.wet[s] - dt);
      const m = this.bout.men[s];
      if (m.act === "fly" || (m.act === "reel" && m.tug > 0)) if (m.tip.y > 0 && Math.random() < dt * 45)
        this.fx.puff(m.tip.x, m.tip.y, 1, 6, 20, "#c9f0ff", "#7cc4ea");
    }
    for (const f of this.bout.fish) if (f.dart > 0 && f.held === null && Math.random() < dt * 40)
      this.fx.streaks(f.x - f.way * 40, f.y, 1, f.way > 0 ? Math.PI : 0, 20);
    for (const l of this.leap) l.t += dt;
    for (const l of this.leap) if (l.t >= 0.38) {
      this.pile[l.side].push(l.kind);
      this.squash[l.side] = 0.93;
      this.sound.play("thud", 0.5);
    }
    this.leap = this.leap.filter((l) => l.t < 0.38);
  }

  // --- The sea, cut open

  private water(c: Pen) {
    const { stage, now } = this,
      { left, right } = stage;
    const band = (y: number, tone: string, height: number, pace: number, line = 0) => {
      const path = () => {
        for (let x = left; x <= right + 24; x += 24) {
          const at = y + Math.sin(x / 74 + now * pace) * height + Math.sin(x / 31 - now * pace * 1.3) * height * 0.35;
          if (x === left) c.moveTo(x, at);
          else c.lineTo(x, at);
        }
        // Each band stops just under the next one, so the sea is not painted five times over.
        c.lineTo(right + 30, y + 190);
        c.lineTo(left - 10, y + 190);
        c.closePath();
      };
      shape(c, tone, line, path);
    };
    band(0, paper, 4, 1.5, 5);
    band(9, "#49b4e6", 4, 1.5);
    // Sunbeams are just a paler blue: flat, with a hard edge.
    c.fillStyle = "#5fc1ee";
    for (let i = 0; i < 6; i++) {
      const x = -120 + i * 190 + Math.sin(now * 0.4 + i) * 12,
        w = 34 + (i % 3) * 20;
      c.beginPath();
      c.moveTo(x, 16);
      c.lineTo(x + w, 16);
      c.lineTo(x + w - 70, 170);
      c.lineTo(x - 84, 170);
      c.fill();
    }
    band(142, "#3797d3", 9, 0.7);
    // Far shoals, one tone, only there for depth.
    c.fillStyle = "#4aa7de";
    for (let i = 0; i < 9; i++) {
      const x = ((i * 47 + now * 26) % 1100) - 180,
        y = 214 + Math.sin(i * 2.4) * 26;
      c.beginPath();
      c.ellipse(x, y, 11, 4.5, 0, 0, 7);
      c.moveTo(x - 9, y);
      c.lineTo(x - 18, y - 6);
      c.lineTo(x - 18, y + 6);
      c.fill();
    }
    band(286, "#2a7ab8", 11, 0.5);
    // Seabed.
    c.fillStyle = "#226499";
    c.beginPath();
    c.moveTo(left, stage.bottom);
    for (let x = left; x <= right + 40; x += 40) c.lineTo(x, floor - 50 - Math.sin(x / 90) * 20 - Math.sin(x / 37) * 9);
    c.lineTo(right, stage.bottom);
    c.fill();
    shape(c, "#e9cd92", 5, () => {
      c.moveTo(left - 10, stage.bottom + 10);
      for (let x = left - 10; x <= right + 40; x += 40) c.lineTo(x, floor - 6 + Math.sin(x / 120) * 7);
      c.lineTo(right + 40, stage.bottom + 10);
      c.closePath();
    });
    c.fillStyle = "#cfa96c";
    for (let i = -4; i < 14; i++) {
      c.beginPath();
      c.ellipse(i * 83 + 20, floor + 18 + (i % 3) * 5, 25, 4, 0, 0, 7);
      c.fill();
    }
    this.cast.prop(c, "rock", 148, floor - 24, 100);
    this.cast.prop(c, "rock", 640, floor - 18, 80, { face: -1 });
    for (const [x, h, tone, shade] of [[30, 120, "#46b183", "#2b7f66"], [62, 84, "#5cc794", "#2b7f66"], [262, 74, "#46b183", "#2b7f66"], [520, 96, "#5cc794", "#2b7f66"], [545, 134, "#46b183", "#2b7f66"], [700, 104, "#5cc794", "#2b7f66"]] as const) this.kelp(c, x, h, tone, shade);
    for (const [x, tone] of [[222, "#ff8d7a"], [470, "#ffb25c"], [604, "#ff8d7a"]] as const)
      for (let i = -2; i <= 2; i++) {
        c.lineCap = "round";
        for (const [w, paint] of [[15, ink], [9, tone]] as const) {
          c.beginPath();
          c.moveTo(x, floor + 2);
          c.quadraticCurveTo(x + i * 7, floor - 16, x + i * 15, floor - 32 + Math.abs(i) * 7);
          c.lineWidth = w;
          c.strokeStyle = paint;
          c.stroke();
        }
      }
  }
  private kelp(c: Pen, x: number, h: number, tone: string, shade: string) {
    const sway = (k: number) => Math.sin(this.now * 1.2 + x + k * 2.2) * 13 * k;
    shape(c, tone, 4, () => {
      c.moveTo(x - 8, floor + 4);
      c.quadraticCurveTo(x - 22 + sway(0.5), floor - h * 0.5, x + sway(1), floor - h);
      c.quadraticCurveTo(x + 24 + sway(0.5), floor - h * 0.45, x + 8, floor + 4);
      c.closePath();
    });
    c.beginPath();
    c.moveTo(x, floor);
    c.quadraticCurveTo(x + sway(0.5), floor - h * 0.45, x + sway(0.9), floor - h * 0.78);
    c.lineWidth = 4;
    c.strokeStyle = shade;
    c.stroke();
  }

  private swimmer(c: Pen, f: Fish) {
    const [name, size] = picture[f.kind],
      beat = Math.sin(this.now * (f.dart > 0 ? 34 : f.kind === "big" ? 6 : 11) + f.id);
    if (f.held !== null) {
      const hand = handOf(f.held),
        a = Math.atan2(hand.y - f.y, hand.x - f.x),
        back = hand.x < f.x;
      this.cast.prop(c, name, f.x, f.y, size, { face: back ? -1 : 1, turn: (back ? a - Math.PI : a) + Math.sin(this.now * 38) * 0.16, sx: 1 + beat * 0.06 });
      return;
    }
    if (f.kind === "octopus") {
      this.cast.prop(c, name, f.x, f.y, size, { sx: 1 + Math.sin(f.sway * 2) * 0.09, sy: 1 - Math.sin(f.sway * 2) * 0.09 });
      return;
    }
    this.cast.prop(c, name, f.x, f.y, size, { face: f.way, turn: Math.cos(f.sway) * 0.09 * f.way, sx: 1 + beat * 0.05 });
    if (f.kind === "gold") {
      const k = (this.now * 1.6 + f.id) % 1,
        r = 9 * Math.sin(k * Math.PI);
      if (r > 1) shape(c, paper, 2.5, () => {
        const x = f.x + 20 - k * 30, y = f.y - 20;
        c.moveTo(x, y - r);
        c.quadraticCurveTo(x, y, x + r, y);
        c.quadraticCurveTo(x, y, x, y + r);
        c.quadraticCurveTo(x, y, x - r, y);
        c.quadraticCurveTo(x, y, x, y - r);
      });
    }
  }

  // --- Throwers

  private cel(m: Thrower): CelName {
    switch (m.act) {
      case "charge": return m.t < 0.1 ? "windup" : "coil";
      case "fly": return m.t < 0.16 ? "strike" : "follow";
      case "reel": return m.tug > 0 ? "hurt" : Math.sin(this.now * 9 + m.side) > 0 ? "brace" : "crouch";
      case "back": return "reach";
      case "ink": return m.t < 0.9 ? "hurt" : "guard";
      case "win": return "win";
      case "lose": return "hurt";
      default: return Cast.loop(idleLoop, this.now + m.side * 0.4, 5);
    }
  }
  private boat(c: Pen, s: Side) {
    const m = this.bout.men[s],
      x = this.deckX(s),
      y = this.bob(s),
      flip = s ? -1 : 1,
      q = this.squash[s],
      rock = Math.sin(this.now * 1.5 + s * 2) * 0.03 + this.lean[s] * 0.25 * flip;
    const pull = m.act === "reel" ? -0.13 : 0;
    const haul = m.act === "reel" && m.prey?.kind === "big" ? Math.sin(this.now * 50) * 1.8 : 0;
    this.cast.draw(c, this.players[s], this.cel(m), x + haul - 6 * flip, y - 12, tall, {
      face: flip, sx: 1 / q, sy: q, turn: (this.lean[s] + pull) * flip,
    });
    if (this.wet[s] > 0) {
      const k = sat(this.wet[s] * 2);
      for (const [dx, dy, r] of [[2, -112, 25], [22, -92, 17], [-20, -84, 15]] as const)
        shape(c, "#2d1f45", 3, () => puffPath(c, x + dx * flip, y + dy + (1 - k) * 26, r * k, 6, dx));
    }
    // The catch piles up in the stern, so the score can be seen as well as read.
    this.pile[s].slice(-9).forEach((kind, i) => {
      const [name, size] = picture[kind];
      this.cast.prop(c, name, x - (46 - (i % 3) * 17) * flip, y - 20 - Math.floor(i / 3) * 13, size * 0.52, { face: flip, turn: (-0.9 + (i % 3) * 0.3) * flip });
    });
    this.cast.prop(c, s ? "dinghyBlue" : "dinghyRed", x, y + 4, 176, { face: flip, turn: rock });
    // Bow wave hides the keel.
    shape(c, "#49b4e6", 0, () => c.ellipse(x, y * 0.4 + 48, 92, 24, 0, 0, 7));
    shape(c, paper, 3, () => {
      c.moveTo(x - 92, 10);
      for (let i = 0; i <= 8; i++) c.quadraticCurveTo(x - 92 + i * 23 - 11, 18 + Math.sin(this.now * 5 + i) * 4, x - 92 + i * 23, 8);
      c.quadraticCurveTo(x, 34, x - 92, 10);
    });
  }
  private line(c: Pen, m: Thrower) {
    const s = m.side,
      flip = s ? -1 : 1,
      hand = handOf(s),
      hy = hand.y + this.bob(s);
    const out = m.act === "fly" || m.act === "reel" || m.act === "back";
    if (!out) {
      if (m.act === "ink" || m.act === "win" || m.act === "lose") return;
      const back = m.act === "charge" ? 22 * m.power : 0,
        shake = m.act === "charge" && m.power >= 1 ? Math.sin(this.now * 70) * 2 : 0;
      this.cast.prop(c, "harpoon", hand.x - (back - 6) * Math.cos(m.angle) * flip, hy - back * Math.sin(m.angle) + shake, 104, { face: flip, turn: m.angle * flip });
      return;
    }
    const taut = m.act === "reel",
      sag = taut ? 0 : 26;
    const angle = taut || m.act === "back" ? Math.atan2(m.tip.y - hand.y, (m.tip.x - hand.x) * flip) : m.angle;
    const tail = { x: m.tip.x - Math.cos(angle) * 84 * flip, y: m.tip.y - Math.sin(angle) * 84 };
    for (const [w, tone] of [[8, ink], [4, m.tug > 0 ? paper : "#e8c98d"]] as const) {
      c.beginPath();
      c.moveTo(hand.x, hy);
      c.quadraticCurveTo((hand.x + tail.x) / 2, (hy + tail.y) / 2 + sag + (taut ? Math.sin(this.now * 60) * 3 : 0), tail.x, tail.y);
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.stroke();
    }
    this.cast.prop(c, "harpoon", m.tip.x - Math.cos(angle) * 42 * flip, m.tip.y - Math.sin(angle) * 42, 92, { face: flip, turn: angle * flip });
  }
  /** Beads along the throw: they reach as far as the harpoon will. */
  private sight(c: Pen) {
    const m = this.bout.men[0];
    if ((m.act !== "aim" && m.act !== "charge") || this.bout.verdict) return;
    const reach = mix(sea.range[0], sea.range[1], m.act === "charge" ? m.power : 0),
      hand = handOf(0);
    for (let d = 84, i = 0; d <= reach + 1; d += 30, i++) {
      const x = hand.x + Math.cos(m.angle) * d,
        y = hand.y + Math.sin(m.angle) * d;
      if (y > floor - 8 || x > sea.wide + 10) break;
      const last = d + 30 > reach;
      shape(c, last ? gold : paper, 3, () => c.arc(x, y, last ? 8 : 4.6, 0, 7));
    }
  }
  /** A harpoon on its way to the line you are reeling. */
  private raided() {
    const [me, foe] = this.bout.men;
    if (me.act !== "reel" || foe.act !== "fly") return false;
    return Math.abs((me.tip.x - foe.tip.x) * foe.way.y - (me.tip.y - foe.tip.y) * foe.way.x) < 70;
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "sea", -62, Math.max(1250, (stage.right - stage.left) * 1.02), sea.wide / 2);
    this.water(c);
    for (const f of bout.fish) if (f.held === null) this.swimmer(c, f);
    this.sight(c);
    for (const m of bout.men) this.line(c, m);
    for (const f of bout.fish) if (f.held !== null) this.swimmer(c, f);
    this.boat(c, 1);
    this.boat(c, 0);
    for (const l of this.leap) {
      const k = l.t / 0.38,
        hand = handOf(l.side),
        flip = l.side ? -1 : 1,
        [name, size] = picture[l.kind];
      this.cast.prop(c, name, mix(hand.x + 24 * flip, this.deckX(l.side) - 34 * flip, k), hand.y - Math.sin(k * Math.PI) * 120 + k * 40, size * mix(1, 0.55, k), { face: flip, turn: -k * 5 * flip });
    }
    const [me, foe] = bout.men;
    // Highlight stealable rival catch with a pulsing warm gold target ring.
    if (foe.act === "reel" && foe.prey && foe.prey.fresh <= 0 && !bout.verdict) {
      const pf = foe.prey,
        r = catches[pf.kind].size + 14 + Math.sin(this.now * 14) * 3;
      c.setLineDash([12, 8]);
      for (const [w, tone] of [[9, ink], [4.5, gold]] as const) {
        c.beginPath();
        c.arc(pf.x, pf.y, r, this.now * 2, this.now * 2 + Math.PI * 2);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
      c.setLineDash([]);
    }
    if (this.raided()) {
      const r = 46 + Math.sin(this.now * 24) * 5;
      for (const [w, tone] of [[13, ink], [7, tell]] as const) {
        c.beginPath();
        c.arc(me.tip.x, me.tip.y, r, 0, 7);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
    }
    // Pulsing reel-tug meter + YANK badge right beside the player's hooked fish.
    if (me.act === "reel" && me.prey && !bout.verdict) {
      const bx = Math.max(96, Math.min(sea.wide - 96, me.tip.x)),
        by = Math.max(38, me.tip.y - catches[me.prey.kind].size - 28),
        ready = me.cool <= 0,
        isTouch = this.stage.names.b === "Blue";
      if (ready) {
        const pulse = 1 + Math.sin(this.now * 16) * 0.06;
        c.save();
        c.translate(bx, by);
        c.scale(pulse, pulse);
        shape(c, this.raided() ? tell : "#1f8ef1", 4, () => c.roundRect(-58, -17, 116, 34, 12));
        if (isTouch) {
          shape(c, paper, 2.5, () => c.arc(-38, 0, 7, 0, 7));
          lettering(c, "YANK!", 10, 1, 20, paper, { rim: 0.16 });
        } else {
          lettering(c, this.stage.keyed("YANK {B}!"), 0, 1, 20, gold, { rim: 0.16 });
        }
        c.restore();
      } else {
        const frac = sat(1 - me.cool / sea.yank.cool);
        shape(c, "#18203d", 3.5, () => c.roundRect(bx - 42, by - 7, 84, 14, 7));
        if (frac > 0.04) shape(c, "#4bb8ff", 0, () => c.roundRect(bx - 39, by - 4, 78 * frac, 8, 4));
      }
    }
    this.fx.draw(c);
  }
  hud(): Hud {
    const { men, clock, sudden, time } = this.bout;
    const side = (m: Thrower) => [
      m.act === "reel"
        ? { label: "Yank", value: 1 - m.cool / sea.yank.cool, tone: m.cool <= 0 ? gold : "#4bb8ff" }
        : { label: "Throw", value: m.act === "charge" ? m.power : 0, tone: "#ff9d3b", hot: m.act === "charge" && m.power >= 1 },
    ];
    const me = men[0];
    return {
      goal: 99,
      meters: [side(me), side(men[1])],
      middle: sudden ? "!" : String(Math.ceil(clock)),
      hint: this.raided() ? "They want your fish! Press {B} to yank!"
        : time < 4 ? "Hold {A}, release to throw."
        : me.act === "reel" && time < 14 ? "Reeling in! Press {B} to yank the line."
        : men[1].act === "reel" && men[1].prey?.kind === "big" && me.act === "aim" ? "They hooked a big one! Hit it to steal."
        : undefined,
    };
  }
}

export default kit<Harpoon>({
  make: (o) => new Harpoon(o),
  mind: (b, side, skill, temper, seed) => new HarpoonMind(b, side, skill, temper, seed),
  Scene: HarpoonScene,
});
