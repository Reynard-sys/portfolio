import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { ease, gold, ink, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Dish, Eater, Feast, FeastMind, menu, table } from "./feast";
import { celFor, limb } from "./limbs";
import { kit } from "./roster";

const cx = 480,
  top = 398,
  lip = 452,
  floor = 474,
  tall = 286,
  /** The one colour that means act now. */
  tell = "#ff6a2b";
const size: Record<Dish, number> = {
  cake: 92, fishplate: 122, meat: 104, pancakes: 118, lobster: 134, ham: 142, goldmeat: 138, chili: 100, bombplate: 104,
};
const out = (k: number) => 1 - (1 - k) ** 3;

export class FeastScene extends Scene<Feast> {
  private squash = [1, 1];
  private flash = [0, 0];
  private round = [0, 0];
  private helping = [1, 1];
  private lift = 0;
  private drop = 0;
  private burst = 9;
  private sore = [0, 0];
  private soot = [9, 9];
  private fire = [9, 9];
  private lastDish: Dish = "meat";
  private hands = [{ x: 0, y: 0 }, { x: 0, y: 0 }];

  private get far() {
    return this.stage.h > this.stage.w ? 208 : 300;
  }
  private seat(s: Side) {
    return cx + (s ? 1 : -1) * this.far;
  }
  private face(s: Side) {
    return s ? -1 : 1;
  }
  private mouth(s: Side) {
    return { x: this.seat(s) + this.face(s) * 46, y: floor - tall * 0.52 };
  }
  private shoulder(s: Side) {
    return { x: this.seat(s) + this.face(s) * 14, y: floor - tall * 0.37 };
  }
  focus() {
    const w = this.far * 2 + 250;
    return { x: cx - w / 2, y: 166, w, h: 330 };
  }
  spot(side: Side) {
    return { x: this.seat(side), y: 330 };
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this,
      s = c.side ?? 0,
      face = this.face(s),
      at = this.mouth(s);
    switch (c.kind) {
      case "land":
        sound.play("wood", 0.7);
        this.drop = 1;
        fx.puff(cx, top + 22, 4, 11, 120);
        break;
      case "peek": sound.play("tick", 0.6, 1.3); break;
      case "open":
        sound.play("pick", 0.8, c.text === "bombplate" ? 0.6 : 1);
        this.burst = 0;
        this.lastDish = c.text as Dish;
        break;
      case "reach": sound.play("dash"); break;
      case "swat": sound.play("swing", 0.5); break;
      case "feint": sound.play("tick"); break;
      case "hold": sound.play("thud", 0.4); break;
      case "bang":
        sound.play("clash", 0.25, 0.7);
        this.sore[s] = 0.6;
        this.drop = 0.8;
        fx.star(cx, top - 56, 30);
        fx.word("BONK!", cx, top - 118, 32, paper);
        stage.shake(0.16);
        break;
      case "late": sound.play("slap", 0.2); break;
      case "whiff":
        sound.play("slap", 0.4, 0.8);
        fx.puff(cx - face * 8, top + 20, 4, 11, 130);
        stage.shake(0.14);
        break;
      case "clap":
        sound.play("slap", 1);
        fx.star(cx, top - 26, 52);
        fx.word("CLAP!", cx, top - 118, 38, gold);
        stage.shake(0.3);
        break;
      case "slapped":
        sound.play("slap", 1);
        this.impact((c.power ?? 0) > 0.7 ? "heavy" : "light", cx, top - 6);
        fx.word("SLAP!", cx, top - 122, 44, gold);
        fx.shards(cx, top - 10, 7, 330, paper);
        this.flash[s] = 0.07;
        this.squash[s] = 0.84;
        this.sore[s] = 1;
        break;
      case "split":
        sound.play("crack", 0.7);
        fx.star(cx, top - 20, 54);
        fx.word("HALF EACH", cx, top - 122, 36);
        stage.shake(0.25);
        this.helping = [Math.max(1, Math.floor(menu[this.lastDish].value / 2)), Math.max(1, Math.floor(menu[this.lastDish].value / 2))];
        break;
      case "take":
        sound.play("bite", 0.8);
        this.helping[s] = Math.max(1, Math.round((c.power ?? 0.2) * 5));
        this.squash[s] = 1.1;
        if (c.text === "goldmeat" || c.text === "ham") {
          fx.word(c.text === "ham" ? "BIG ONE" : "GOLDEN!", at.x, at.y - 116, 34, gold);
          sound.play("cheer", 0.2);
        }
        break;
      case "bite":
        sound.play("bite", 0.5, 0.9 + Math.random() * 0.3);
        this.squash[s] = 0.93;
        fx.shards(at.x, at.y, 3, 170, "#f0b35a", ink, -Math.PI / 2 + face * 0.6, 1.6);
        break;
      case "gulp":
        sound.play("gulp", 0.6, mix(1.25, 0.8, c.power ?? 0));
        this.squash[s] = 1.08;
        this.after(0.42, () => {
          if (this.bout.verdict || Math.random() > 0.35 + (c.power ?? 0) * 0.5) return;
          const big = (c.power ?? 0) > 0.55;
          sound.play("gulp", 1, big ? 0.42 : 0.6);
          fx.word(big ? "BURRRP!" : "BURP!", at.x + face * 20, at.y - 100, big ? 36 : 28, "#cfe9a0");
          fx.puff(at.x + face * 14, at.y - 4, big ? 5 : 3, big ? 13 : 9, 110, "#e6f3c4", "#a9c37a");
          this.squash[s] = 0.9;
        });
        break;
      case "mumble": sound.play("tick", 0.4, 0.5); this.squash[s] = 1.05; break;
      case "bat":
        sound.play("slap", 0.8, 1 + (c.power ?? 0) * 0.5);
        fx.star(this.bomb().x, this.bomb().y, 40, paper, tell);
        stage.shake(0.2);
        break;
      case "chili":
        sound.play("heave", 1, 1.4);
        this.fire[s] = 0;
        this.squash[s] = 1.2;
        fx.word("HOT HOT HOT", at.x, at.y - 118, 30, tell, 1.2);
        break;
      case "blast":
        sound.play("boom", 1);
        this.impact("heavy", at.x, at.y + 20);
        fx.puff(at.x, at.y + 20, 14, 26, 260, "#6d6a7c", "#3c394c");
        fx.word(this.round[s] > 0.05 ? "-3" : "BOOM", at.x, at.y - 118, 46, red);
        stage.flash(paper);
        this.soot[s] = 0;
        this.squash[s] = 0.8;
        break;
      case "fizzle": sound.play("dash"); fx.puff(cx, top - 30, 5, 15, 90, "#8b889a", "#5a576a"); break;
      case "rush":
        sound.play("warn");
        sound.heat = 1;
        fx.word("SECOND HELPINGS", cx, 216, 44, gold, 1.5);
        fx.word("every bite counts double", cx, 256, 22, paper, 1.5);
        break;
      case "sudden": sound.play("warn"); fx.word("NEXT BITE WINS", cx, 226, 44, red, 1.5); break;
      case "full":
        sound.play("cheer", 1);
        this.impact("final", at.x, at.y);
        fx.confetti(at.x, at.y - 60, 40);
        fx.word("STUFFED!", at.x, at.y - 130, 50, gold, 1.4);
        break;
    }
  }
  private later: { at: number; run: () => void }[] = [];
  private after(wait: number, run: () => void) {
    this.later.push({ at: this.now + wait, run });
  }

  step(dt: number) {
    super.step(dt);
    const due = this.later.filter((l) => l.at <= this.now);
    this.later = this.later.filter((l) => l.at > this.now);
    for (const l of due) l.run();
    const { bout } = this;
    this.sound.heat = bout.rush ? 1 : 0.2 + bout.heat * 0.5;
    this.burst += dt;
    this.drop = ease(this.drop, 0, 9, dt);
    this.lift = ease(this.lift, bout.phase === "open" ? 1 : bout.phase === "lid" ? bout.lid * 0.44 : bout.phase === "serve" ? 0 : 1, bout.phase === "open" ? 13 : 16, dt);
    for (const s of [0, 1] as const) {
      const e = bout.men[s];
      this.squash[s] = ease(this.squash[s], 1, 11, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      this.sore[s] = Math.max(0, this.sore[s] - dt * 0.7);
      this.soot[s] += dt;
      this.fire[s] += dt;
      this.round[s] = ease(this.round[s], sat(e.belly / table.goal), 5, dt);
    }
  }

  private cel(e: Eater, s: Side): CelName {
    const id = this.players[s];
    const v = this.bout.verdict;
    if (v) return v.winner === s ? "win" : "hurt";
    switch (e.act) {
      case "reach":
      case "haul":
      case "slap":
      case "whiff":
      case "clap": return celFor(id, "ram");
      case "bang":
      case "stun":
      case "burn": return "hurt";
      default:
        if (e.mouth) return celFor(id, "brace");
        return this.bout.phase === "lid" ? celFor(id, "crouch") : celFor(id, "crouch") === "crouch" ? "crouch" : Cast.loop(idleLoop, this.now + s * 0.4, 5.5);
    }
  }
  private eater(s: Side) {
    const { pen: c } = this.stage,
      e = this.bout.men[s],
      face = this.face(s);
    let x = this.seat(s),
      y = floor,
      turn = 0,
      breathe = Math.sin(this.now * 3.2 + s * 2) * 0.012;
    if (e.act === "stun") x += Math.sin(this.now * 60) * 4 * sat(1 - e.t * 2.4) - face * 10 * sat(1 - e.t);
    if (e.act === "reach" || e.act === "haul") {
      const k = e.act === "reach" ? out(sat(e.t / table.reach)) : 1 - 0.8 * sat(e.t / Math.max(0.01, e.hold));
      x += face * 26 * k;
      turn = face * 0.08 * k;
    }
    if (e.act === "slap") x += face * 16;
    if (e.act === "burn" && this.fire[s] < table.burn.chili) {
      y -= Math.abs(Math.sin(this.now * 17)) * 14;
      turn = -face * 0.12;
    }
    if (e.mouth) breathe = Math.sin(this.now * 19) * 0.022;
    if (this.bout.phase === "lid" && !e.mouth && e.act === "ready") {
      // Leaning in, waiting for the lid.
      x += face * 12;
      breathe += Math.sin(this.now * 7) * 0.006;
    }
    const h = this.squash[s] * (1 + breathe),
      wide = 1 + 0.26 * this.round[s];
    const tone = this.flash[s] > 0 ? paper : this.soot[s] < 0.55 ? "#2b2838" : undefined;
    this.cast.draw(c, this.players[s], this.cel(e, s), x, y, tall, { face, sx: wide / h, sy: h, turn, tone });
  }

  /** Where the shared dish sits right now. */
  private bomb() {
    const { bout } = this;
    if (bout.phase !== "fly") return { x: cx, y: top - 14, turn: 0 };
    const from = bout.bats === 1 ? cx : this.seat(other(bout.flyTo)) + this.face(other(bout.flyTo)) * 80,
      to = this.seat(bout.flyTo) + this.face(bout.flyTo) * 56,
      k = sat(bout.flight);
    return { x: mix(from, to, k), y: top - 30 - Math.sin(k * Math.PI) * 74 - k * 34, turn: (bout.flyTo ? 1 : -1) * k * 4 };
  }
  private reachArm(s: Side) {
    const { pen: c } = this.stage,
      e = this.bout.men[s],
      face = this.face(s),
      from = this.shoulder(s),
      id = this.players[s];
    const rest = { x: this.seat(s) + face * 74, y: top + 4 },
      goal = { x: cx - face * 30, y: top - 12 };
    let x = rest.x,
      y = rest.y,
      hand: "open" | "fist" = "open",
      bend = face * 16,
      show = false;
    if (e.act === "reach") {
      const k = out(sat(e.t / table.reach));
      x = mix(rest.x, goal.x, k);
      y = mix(rest.y, goal.y, k) - Math.sin(k * Math.PI) * 16;
      show = true;
    } else if (e.act === "haul") {
      const k = sat(e.t / Math.max(0.01, e.hold));
      x = mix(goal.x, rest.x, k);
      y = goal.y - Math.sin(k * Math.PI) * 10;
      hand = "fist";
      show = true;
    } else if (e.act === "slap") {
      const k = sat(e.t / table.slap.wind);
      x = mix(rest.x, cx - face * 8, k);
      y = mix(rest.y - 100, top - 8, k * k);
      bend = -face * 40;
      show = true;
    } else if (e.act === "whiff" || e.act === "clap" || e.act === "bang" || e.act === "back" || e.act === "stun") {
      const slow = e.act === "back" ? 0.02 : e.act === "stun" ? 0.12 : 0.24;
      const k = out(sat((e.t - slow) / Math.max(0.08, e.hold * 0.7)));
      const last = this.hands[s];
      if (k < 0.96) {
        x = mix(last.x || goal.x, rest.x, k);
        y = mix(last.y || goal.y, rest.y, k) - (e.act === "stun" ? Math.abs(Math.sin(this.now * 24)) * 16 : 0) - Math.sin(k * Math.PI) * 20;
        show = true;
      }
    }
    if (e.act !== "whiff" && e.act !== "clap" && e.act !== "bang" && e.act !== "back" && e.act !== "stun" && show) this.hands[s] = { x, y };
    if (!show) return;
    limb(c, id, from.x, from.y, x, y, { bend, wide: 36, hand, sleeve: 0.46, flash: this.flash[s] > 0 });
    if (this.sore[s] > 0.15) {
      // A struck hand throbs: two flat red blobs and three marks.
      const r = 15 + Math.sin(this.now * 20) * 3;
      shape(c, red, 3, () => c.ellipse(x + face * 6, y - 6, r, r * 0.8, 0, 0, 7));
      shape(c, "#ff8d7c", 0, () => c.ellipse(x + face * 3, y - 10, r * 0.5, r * 0.34, 0, 0, 7));
    }
  }

  private board() {
    const { pen: c } = this.stage,
      w = this.far + 122;
    // Legs, apron, then the top with its boards running toward the players.
    for (const x of [cx - w + 60, cx + w - 60])
      shape(c, "#5d2f22", 5, () => poly(c, [[x - 20, lip + 20], [x + 20, lip + 20], [x + 13, lip + 120], [x - 13, lip + 120]]));
    shape(c, "#6d3826", 5, () => c.roundRect(cx - w, lip - 8, w * 2, 40, 8));
    c.fillStyle = "#54291f";
    c.fillRect(cx - w + 6, lip + 16, w * 2 - 12, 13);
    shape(c, "#c67a42", 5, () => poly(c, [[cx - w + 34, top - 8], [cx + w - 34, top - 8], [cx + w, lip], [cx - w, lip]]));
    c.fillStyle = "#de9655";
    c.beginPath();
    poly(c, [[cx - w + 34, top - 5], [cx + w - 34, top - 5], [cx + w - 22, top + 14], [cx - w + 22, top + 14]]);
    c.fill();
    c.strokeStyle = "#8f4f2c";
    c.lineWidth = 2.5;
    for (const y of [top + 14, top + 32]) {
      const k = (y - top + 8) / (lip - top + 8);
      c.beginPath();
      c.moveTo(cx - w + 34 * (1 - k) + 3, y);
      c.lineTo(cx + w - 34 * (1 - k) - 3, y);
      c.stroke();
    }
    // A runner marks the shared middle.
    shape(c, "#b8323b", 3.5, () => poly(c, [[cx - 108, top - 8], [cx + 108, top - 8], [cx + 122, lip], [cx - 122, lip]]));
    shape(c, "#dd4a48", 0, () => poly(c, [[cx - 96, top - 4], [cx + 96, top - 4], [cx + 104, lip - 6], [cx - 104, lip - 6]]));
    c.strokeStyle = gold;
    c.lineWidth = 3;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(cx + s * 90, top - 4);
      c.lineTo(cx + s * 99, lip - 4);
      c.stroke();
    }
  }
  private plates(s: Side) {
    const { pen: c } = this.stage,
      n = this.bout.men[s].plates.length,
      x = this.seat(s) - this.face(s) * 62;
    this.cast.prop(c, "tankard", this.seat(s) + this.face(s) * 118, top - 6, 58, { face: this.face(s) });
    for (let i = 0; i < n; i++) {
      const wobble = Math.sin(this.now * 3 + i * 0.35) * Math.max(0, i - 2) * 0.7;
      this.cast.prop(c, "plate", x + wobble + ((i * 7) % 5) - 2, lip - 14 - i * 9, 92);
    }
  }
  private food(dish: Dish, x: number, y: number, k = 1, turn = 0) {
    const { pen: c } = this.stage;
    if ((dish === "meat" || dish === "goldmeat") && k === 1 && !turn) this.cast.prop(c, "plate", x, y + 24, size[dish] * 1.1);
    this.cast.prop(c, dish, x, y, size[dish] * k, { turn });
  }
  private centre() {
    const { pen: c } = this.stage,
      { bout, cast } = this;
    const { phase } = bout;
    if (phase === "fly") {
      const b = this.bomb();
      shape(c, "#0c10244d", 0, () => c.ellipse(b.x, top + 26, 34, 7, 0, 0, 7));
      cast.prop(c, "bomb", b.x, b.y, 84 + Math.sin(this.now * 30) * 5, { turn: b.turn });
      return;
    }
    const falling = phase === "serve" ? sat(bout.t / 0.38) : 1,
      drop = (1 - falling * falling) * -330,
      squash = 1 - this.drop * 0.22;
    const fallen = phase === "taken";
    if (!fallen) {
      shape(c, "#0c10244d", 0, () => c.ellipse(cx, top + 27, 76 * (0.4 + 0.6 * falling), 11, 0, 0, 7));
      if (bout.seen) {
        // Only the open dish gets the act-now burst. A teased lid never does.
        if (phase === "open" && this.burst < 0.3) {
          const k = 1 - this.burst / 0.3;
          for (const [grow, fill] of [[1, tell], [0.66, "#ffd25e"]] as const)
            shape(c, fill, grow === 1 ? 4 : 0, () => {
              for (let i = 0; i < 22; i++) {
                const a = (i / 22) * Math.PI * 2 + 0.1,
                  r = (i % 2 ? 62 : 128 + (i % 3) * 14) * grow * (0.45 + 0.55 * k);
                if (i) c.lineTo(cx + Math.cos(a) * r, top - 22 + Math.sin(a) * r * 0.8);
                else c.moveTo(cx + Math.cos(a) * r, top - 22 + Math.sin(a) * r * 0.8);
              }
              c.closePath();
            });
        }
        const holder = bout.holder;
        let x = cx,
          y = top - 10,
          pop = phase === "open" ? 1 + 0.25 * sat(1 - bout.t / 0.16) : 1;
        if (holder !== null) {
          const e = bout.men[holder],
            k = sat(e.t / Math.max(0.01, e.hold));
          x = mix(cx, this.seat(holder) + this.face(holder) * 104, k);
          y -= Math.sin(k * Math.PI) * 12;
        } else if (phase === "open" && bout.seen === "bombplate") pop += Math.sin(this.now * 26) * 0.035;
        this.food(bout.seen, x, y, pop === 1 ? 1 : pop * 0.999);
      }
    }
    // The lid hangs from the cook's hook and clips cleanly below the HUD bar so it never touches the clock.
    const rattle = phase === "lid" && !bout.lid ? Math.sin(this.now * 58) * (Math.sin(this.now * 5.1) > 0.1 ? 3.4 : 0.8) : 0,
      up = this.lift * 380,
      ly = top - 24 + drop - up,
      hook = ly - 62,
      roof = Math.max(176, this.stage.y - (this.stage.h / 2 - this.stage.inset.top - 8) / this.stage.scale);
    if (phase !== "taken" && ly + 92 > roof) {
      c.save();
      c.beginPath();
      c.rect(this.stage.left, roof, this.stage.right - this.stage.left, this.stage.bottom - roof);
      c.clip();
      c.strokeStyle = ink;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(cx, roof - 4);
      c.lineTo(cx + rattle * 0.5, hook);
      c.stroke();
      c.strokeStyle = "#d9b27a";
      c.lineWidth = 4;
      c.stroke();
      cast.prop(c, "cloche", cx + rattle, ly, 184, { turn: rattle * 0.012 + (bout.lid === 0.42 ? -0.24 : 0), sx: 1 / squash, sy: squash });
      c.restore();
    }
  }
  private feeding(s: Side) {
    const { pen: c } = this.stage,
      e = this.bout.men[s],
      at = this.mouth(s),
      face = this.face(s);
    if (e.mouth) {
      const k = Math.sqrt(sat(e.bites / this.helping[s])),
        bob = Math.sin(this.now * 19) * 3;
      const x = at.x + face * 24,
        y = at.y - 12 + bob;
      this.cast.prop(c, e.mouth, x, y, size[e.mouth] * (0.36 + 0.4 * k), { face, turn: face * -0.12 });
      limb(c, this.players[s], this.shoulder(s).x, this.shoulder(s).y + 20, x + face * 10, y + 24, { bend: face * -22, wide: 32, hand: "fist", sleeve: 0.5 });
    }
    if (e.act === "burn" && this.fire[s] < table.burn.chili) {
      // The head is thrown back, so the mouth is higher and further from the table.
      at.x -= face * 34;
      at.y -= tall * 0.2;
      const life = sat((table.burn.chili - this.fire[s]) / 0.3) * sat(this.fire[s] / 0.1);
      for (const [grow, fill] of [[1, "#f2542d"], [0.68, "#ffb52e"], [0.36, "#fff3b0"]] as const) {
        const far = (168 + Math.sin(this.now * 31) * 18) * grow * life,
          fat = (46 + Math.sin(this.now * 23) * 6) * grow * life;
        shape(c, fill, grow === 1 ? 4 : 0, () => {
          c.moveTo(at.x, at.y);
          c.quadraticCurveTo(at.x + face * far * 0.4, at.y - fat * 1.5, at.x + face * far, at.y - fat * 0.7 - 14);
          c.quadraticCurveTo(at.x + face * far * 0.72, at.y - 6, at.x + face * far * 0.95, at.y + fat * 0.4);
          c.quadraticCurveTo(at.x + face * far * 0.4, at.y + fat * 1.3, at.x, at.y);
        });
      }
    }
    if (e.act === "stun" && !this.bout.verdict) for (let i = 0; i < 3; i++) {
      const a = this.now * 6 + (i * Math.PI * 2) / 3;
      shape(c, gold, 2.5, () => c.ellipse(this.seat(s) + Math.cos(a) * 40, floor - tall - 6 + Math.sin(a) * 9, 7, 7, 0, 0, 7));
    }
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "tavern", lip + 24, 1180, cx, 0.9);
    this.eater(0);
    this.eater(1);
    this.board();
    this.plates(0);
    this.plates(1);
    // The hand that arrived last is the one on top.
    const front: Side = bout.men[0].id >= bout.men[1].id ? 0 : 1;
    this.feeding(0);
    this.feeding(1);
    this.centre();
    this.reachArm(other(front));
    this.reachArm(front);
    this.fx.draw(c);
  }
  hud(): Hud {
    const { bout } = this,
      me = bout.men[0];
    const side = (e: Eater, s: Side) => [
      { label: "Belly", value: e.belly / table.goal, tone: "#ff9d3c", hot: e.belly >= table.goal - 4 },
      { label: "Chewing", value: e.mouth ? (e.bites - 1 + sat(e.chew / table.bite)) / this.helping[s] : 0, tone: "#f3dfb0" },
    ];
    let hint: string | undefined;
    if (bout.phase === "fly" && bout.flyTo === 0) hint = "Slap it back with {B}!";
    else if (bout.serving <= 2 && !me.mouth) hint = bout.phase === "open" ? "{A} grabs, {B} slaps!" : "Wait for the lid.";
    else if (me.mouth && bout.phase === "open" && bout.time < 25) hint = "Mouth full! Slap with {B}!";
    return {
      goal: 0,
      meters: [side(bout.men[0], 0), side(bout.men[1], 1)],
      middle: bout.sudden ? "!" : String(Math.ceil(bout.clock)),
      hint,
    };
  }
}

export default kit<Feast>({
  make: (o) => new Feast(o),
  mind: (b, side, skill, temper, seed) => new FeastMind(b, side, skill, temper, seed),
  Scene: FeastScene,
});
