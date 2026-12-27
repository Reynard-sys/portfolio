import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { ease, gold, ink, lettering, paper, red, sat, shape } from "../core/stage";
import { Blades, BladesMind, Fighter, blade } from "./blades";
import { kit } from "./roster";

const floor = 430,
  tall = 196;

export class BladesScene extends Scene<Blades> {
  /** Squash per fighter, springing back to 1. */
  private squash = [1, 1];
  private flash = [0, 0];
  private stride = [0, 0];
  private hurtAt = [0, 0];
  private seen = [0, 0];
  private feet = [0, 0];

  focus() {
    const [a, b] = this.bout.men,
      gap = Math.abs(a.x - b.x),
      portrait = this.stage.h > this.stage.w;
    const w = portrait ? Math.min(720, Math.max(410, gap + 210)) : Math.min(960, Math.max(560, gap + 330));
    // Keep the frame on the deck when someone is cornered.
    const middle = Math.max(w / 2 - 20, Math.min(980 - w / 2, (a.x + b.x) / 2));
    return { x: middle - w / 2, y: floor - (portrait ? 268 : 285), w, h: portrait ? 320 : 350 };
  }
  spot(side: Side) {
    return { x: this.bout.men[side].x, y: floor - 110 };
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this,
      x = c.x ?? 480,
      y = c.y ?? 300,
      s = c.side ?? 0;
    switch (c.kind) {
      case "draw": sound.play("clash", 0.4); fx.word("DRAW!", 480, 200, 64, gold); break;
      case "round": sound.play("count"); break;
      case "sudden": sound.play("warn"); fx.word("NEXT CUT WINS", 480, 190, 46, red, 1.3); break;
      case "swing": sound.play("swing", 0.5); break;
      case "charge": sound.play("charge", 0.5); break;
      case "heave":
        sound.play("heave", c.power);
        fx.puff(x, floor, 5, 13, 130);
        break;
      case "winded":
        fx.word("WINDED!", x, floor - tall - 10, 30, "#a9d8ff");
        sound.play("gasp");
        break;
      case "dash":
        sound.play("dash");
        fx.puff(x, floor - 4, 4, 12, 110);
        this.squash[s] = 0.86;
        this.trail(s);
        break;
      case "guard": sound.play("tick"); break;
      case "block":
        sound.play("clash", 0.35);
        fx.star(x, y, 26);
        fx.shards(x, y, 5, 260, gold);
        stage.shake(0.14);
        break;
      case "parry":
        sound.play("parry");
        sound.duck(0.4);
        fx.star(x, y, 74, paper, "#58d7ff");
        fx.ring(x, y, 96, "#c9f4ff");
        fx.shards(x, y, 12, 460, "#c9f4ff");
        fx.word("PARRY!", x, y - 120, 40, "#9beaff");
        stage.shake(0.3);
        stage.kick(0.04);
        break;
      case "clash":
        sound.play("clash", 1);
        fx.star(x, y, 58);
        fx.shards(x, y, 14, 420, gold);
        fx.word("CLASH!", x, y - 110, 36);
        stage.shake(0.4);
        break;
      case "break":
        sound.play("crack", 1);
        this.impact("heavy", x, y);
        fx.word("GUARD BREAK", x, y - 130, 34, red);
        this.squash[s] = 1.14;
        break;
      case "hit": {
        const power = c.power ?? 0.4;
        sound.play(power > 0.5 ? "slam" : "hit", power);
        this.impact(power > 0.5 ? "heavy" : "light", x, y);
        fx.slash(x, y, 90 + 60 * power, this.bout.men[other(s)].face * -0.5);
        fx.shards(x, y, 6 + power * 10, 380, paper, ink, this.bout.men[other(s)].face > 0 ? 0 : Math.PI, 1.6);
        this.flash[s] = 0.07;
        this.squash[s] = 1.12;
        this.hurtAt[s] = this.now;
        if (power > 0.5) sound.play("gasp");
        break;
      }
      case "fall":
        sound.play("cheer", c.power);
        if (c.text) fx.word(c.text, 480, 200, 60, gold);
        else this.impact("final", x, y);
        break;
    }
  }
  private trail(side: Side) {
    const f = this.bout.men[side];
    this.fx.streaks(f.x - f.dir * 35, floor - 71, 6, f.dir > 0 ? Math.PI : 0, 76);
  }

  step(dt: number) {
    super.step(dt);
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 13, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      const f = this.bout.men[s],
        moved = (f.x - this.feet[s])*f.face;
      this.feet[s] = f.x;
      if (f.act === "walk" && Math.abs(moved) < 40) {
        const before = Math.floor(this.stride[s] / 4);
        this.stride[s] += this.cast.stride(this.players[s], tall, moved);
        if (Math.floor(this.stride[s] / 4) !== before) this.sound.play("step");
      }
      // Fully wound heavy: one clear glint, so holding longer is a visible choice.
      if (f.act === "charge" && f.t > blade.heavy.full && this.seen[s] !== f.id) {
        this.seen[s] = f.id;
        this.sound.play("ready");
        this.fx.star(f.x - f.face * 40, floor - tall - 6, 30, paper, red);
      }
    }
  }

  private cel(f: Fighter, s: Side): CelName {
    switch (f.act) {
      case "walk": return runLoop[((Math.floor(this.stride[s]) % 8)+8)%8];
      case "cut":
      case "chain": {
        const m = blade[f.act];
        const wind = m.wind + f.lag;
        return f.t < wind * 0.32 ? "windup" : f.t < wind - .048 ? "coil" : f.t < wind + m.live + 0.04 ? "strike" : "follow";
      }
      case "charge": return f.t < 0.24 ? "windup" : "coil";
      case "heavy": return f.t < blade.heavy.live + 0.1 ? "strike" : "follow";
      case "guard": return "guard";
      case "dash": return "coil";
      case "stagger":
      case "hurt": return "hurt";
      case "down": return f.t < 0.24 ? "hurt" : "down";
      case "win": return f.t < 0.35 ? "follow" : "win";
      default: return Cast.loop(idleLoop, this.now + s * 0.4, 5.5);
    }
  }
  private fighter(s: Side) {
    const { pen: c } = this.stage,
      f = this.bout.men[s];
    let x = f.x,
      y = floor,
      turn = 0,
      sy = 1;
    // Hit-stop holds the drawing still and shakes only the one who was struck.
    if (this.bout.freeze > 0 && (f.act === "hurt" || f.act === "stagger" || f.act === "down"))
      x += Math.sin(this.now * 130) * 7 * sat(this.bout.freeze / 0.1);
    if (f.act === "charge") {
      const k = sat(f.t / blade.heavy.full);
      x += Math.sin(this.now * 75) * 2.4 * k;
      sy = 1 - 0.05 * k;
    } else if (f.act === "heavy" && f.t < 0.14) sy = 0.94;
    else if (f.act === "down" && f.t < 0.24) {
      const k = f.t / 0.24;
      y -= Math.sin(k * Math.PI) * 70;
      turn = -f.face * Math.sin(k * Math.PI) * .44;
    } else if (f.act === "stagger") turn = Math.sin(f.t * 14) * 0.05;
    // Leave enough room for the two hats at clinch range. Both fighters
    // still stand within a half-step of their simulation positions.
    const gap = Math.abs(f.x - this.bout.men[other(s)].x);
    x -= f.face * Math.max(0, 116 - gap) * 0.47 * sat((gap - 48) / 28);
    const h = this.squash[s] * sy;
    // Contact shadow: one flat shape, never a blur.
    shape(c, "#0c10244d", 0, () => c.ellipse(x, floor + 3, 52 - (floor - y) * 0.2, 9, 0, 0, 7));
    this.cast.draw(c, this.players[s], this.cel(f, s), x, y, tall, { sword: true, stride: this.stride[s],
      face: f.face, sx: 1 / h, sy: h, turn, tone: this.flash[s] > 0 ? paper : undefined,
    });
    // Warm-gold charge glint on the raised blade so both fighters can read heavy timing.
    if (f.act === "charge") {
      const k = sat((f.t - blade.heavy.hold) / (blade.heavy.full - blade.heavy.hold)),
        ready = f.t >= blade.heavy.wind,
        gx = x - f.face * 32,
        gy = y - tall * 0.86,
        r = 14 + 18 * k + (ready ? Math.sin(this.now * 42) * 3 : 0);
      c.save();
      c.translate(gx, gy);
      c.rotate(this.now * (ready ? 6 : 2.5));
      shape(c, ready ? "#ff6a2b" : gold, 3.5, () => {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2, d = i % 2 ? r * 0.36 : r;
          if (i) c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
          else c.moveTo(d, 0);
        }
        c.closePath();
      });
      shape(c, paper, 0, () => c.arc(0, 0, r * 0.32, 0, 7));
      c.restore();
    }
    // Bold cel-shaded slash crescent during active cut, chain, and heavy strikes.
    const slash = this.swingArc(f);
    if (slash) {
      const { k, big, fill, shade } = slash,
        r = big ? 132 : 106,
        thick = (big ? 34 : 24) * (1 - k * 0.68),
        cx = x + f.face * 18,
        cy = y - tall * 0.52;
      c.save();
      c.translate(cx, cy);
      c.scale(f.face, 1);
      const a0 = -1.15 + k * 0.35, a1 = 0.72 + k * 0.15;
      shape(c, shade, 4, () => {
        c.arc(0, 0, r, a0, a1);
        c.arc(0, 0, Math.max(20, r - thick), a1, a0, true);
        c.closePath();
      });
      shape(c, fill, 0, () => {
        c.arc(0, 0, r - 3, a0 + 0.08, a1 - 0.05);
        c.arc(0, 0, Math.max(24, r - thick * 0.56), a1 - 0.05, a0 + 0.08, true);
        c.closePath();
      });
      c.restore();
    }
    if (f.act === "guard") {
      const k = f.parrying ? 1 : 0.55;
      c.lineCap = "round";
      for (const [w, tone] of [[9 * k, ink], [5 * k, f.parrying ? "#8ff0ff" : paper]] as const) {
        c.beginPath();
        c.arc(f.x + f.face * 14, floor - 100, 74, f.face > 0 ? -0.85 : Math.PI - 0.85, f.face > 0 ? 0.85 : Math.PI + 0.85);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
    }
    if (f.act === "stagger") for (let i = 0; i < 3; i++) {
      const a = this.now * 6 + (i * Math.PI * 2) / 3;
      shape(c, gold, 2.5, () => c.ellipse(f.x + Math.cos(a) * 34, floor - tall - 2 + Math.sin(a) * 8, 6, 6, 0, 0, 7));
    }
  }

  private swingArc(f: Fighter) {
    if (f.act === "heavy" && f.t < blade.heavy.live + 0.08) {
      return { k: sat(f.t / (blade.heavy.live + 0.08)), big: true, fill: gold, shade: "#ff6a2b" };
    }
    if (f.act === "cut" || f.act === "chain") {
      const m = blade[f.act], wind = m.wind + f.lag, past = f.t - wind;
      if (past >= -0.01 && past < m.live + 0.06) {
        return {
          k: sat((past + 0.01) / (m.live + 0.07)),
          big: false,
          fill: paper,
          shade: f.act === "chain" ? gold : "#9fdcff",
        };
      }
    }
    return null;
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "deck", floor + 18, 1380, 480, 0.82);
    // Chalk line marks the middle; the ends of the deck are where you run out of room.
    c.fillStyle = "#ffe9b8";
    c.fillRect(478, floor + 6, 4, 22);
    const [a, b] = bout.men;
    const front: Side = a.act === "hurt" || a.act === "down" ? 1 : b.act === "hurt" || b.act === "down" ? 0 : a.id >= b.id ? 0 : 1;
    this.fighter(other(front));
    this.fighter(front);
    this.fx.draw(c);
    if (bout.phase === "ready" && bout.round > 1) lettering(c, "ROUND " + bout.round, stage.x, floor - 250, 54, gold);
  }
  hud(): Hud {
    const { men, clock, sudden, round, phase } = this.bout,
      foe = men[1];
    const side = (f: Fighter) => [
      { label: "Health", value: f.hp / blade.hp, tone: f.hp <= 2 ? red : "#35c46b", hot: f.hp <= 2 },
      { label: "Breath", value: f.poise / blade.poise, tone: "#4bb8ff", hot: f.poise < blade.effort.cut },
    ];
    let hint: string | undefined;
    if (phase === "fight" && !sudden) {
      if (foe.act === "charge" && round === 1) hint = "Heavy coming! Guard late with {B} to parry.";
      else if (foe.act === "guard" && round === 1 && clock > 24) hint = "Hold {A} for a heavy to break their guard.";
      else if (round === 1 && clock > blade.clock - 4.5) hint = "{A} cuts (hold: heavy). {B} guards late to parry.";
    }
    return {
      goal: blade.rounds,
      meters: [side(men[0]), side(men[1])],
      middle: sudden ? "!" : String(Math.ceil(clock)),
      hint,
    };
  }
}

export default kit<Blades>({
  make: (o) => new Blades(o),
  mind: (b, side, skill, temper, seed) => new BladesMind(b, side, skill, temper, seed),
  Scene: BladesScene,
});
