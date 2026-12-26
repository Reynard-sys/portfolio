import type { Cue, Side } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { CelName, idleLoop, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { ease, gold, lettering, mix, paper, poly, red, sat, shape } from "../core/stage";
import { celFor, tint } from "./limbs";
import { Item, Kind, Loot, LootMind, Thief, banks, hold, posts, worth } from "./loot";
import { kit } from "./roster";

const tall = 122,
  wall = 196,
  /** The one colour that means act now. */
  tell = "#ff6a2b";
const size: Record<Kind, number> = { coins: 50, goblet: 48, map: 50, ruby: 48, crown: 56, chest: 84 };

export class LootScene extends Scene<Loot> {
  private stride = [0, 0];
  private feet = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  private squash = [1, 1];
  private flash = [0, 0];
  private sway = [0, 0];
  private swayV = [0, 0];
  private hop = [0, 0];
  private trail = 0;

  focus() {
    const portrait = this.stage.h > this.stage.w;
    return portrait ? { x: 116, y: 112, w: 728, h: 444 } : { x: 90, y: 104, w: 780, h: 448 };
  }
  spot(side: Side) {
    const m = this.bout.men[side];
    return { x: mix(m.x, 480, 0.2), y: m.y - 60 };
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this,
      s = c.side ?? 0,
      m = this.bout.men[s],
      x = c.x ?? m.x,
      y = c.y ?? m.y;
    switch (c.kind) {
      case "land":
        if (c.text === "chest") {
          sound.play("slam", 1);
          stage.shake(0.5);
          fx.puff(x, y, 14, 24, 260);
          fx.ring(x, y, 110);
        } else {
          sound.play("thud", 0.4);
          fx.puff(x, y, 3, 9, 90);
        }
        break;
      case "chest":
        sound.play("warn");
        fx.word("CAPTAIN'S CHEST!", 480, 216, 44, gold, 1.3);
        break;
      case "pick":
        sound.play("pick", 0.7, 0.8 + m.sack.length * 0.09);
        this.squash[s] = 0.9;
        this.swayV[s] += 2;
        fx.word("+" + worth[c.text as Kind], x, y - 40, 24, paper, 0.5);
        break;
      case "bank":
        sound.play("coin", 0.8, 0.9 + (c.power ?? 0) * 0.5);
        this.hop[s] = 1;
        fx.word(c.text!, banks[s].x + (Math.random() - 0.5) * 40, banks[s].y - 92, 28 + 16 * (c.power ?? 0), gold, 0.8);
        fx.shards(banks[s].x, banks[s].y - 40, 4, 260, gold);
        break;
      case "drop": sound.play("tick", 0.6, 0.7); break;
      case "wind": sound.play("charge", 0.4, 1.3); break;
      case "lunge": sound.play("dash"); fx.puff(x, y, 4, 11, 130); break;
      case "whiff": sound.play("thud", 0.6); fx.puff(x, y, 6, 14, 150); this.squash[s] = 0.8; break;
      case "crash":
        sound.play("crack", 0.6);
        fx.star(x + m.dx * 26, y - 30, 40);
        fx.word("BONK!", x, y - tall - 6, 38, paper);
        stage.shake(0.25);
        break;
      case "clash":
        sound.play("slam", 0.5);
        this.impact("heavy", x, y - 50);
        fx.word("CRACK!", x, y - tall - 16, 34, gold);
        break;
      case "tackled": {
        const big = (c.power ?? 0) > 0.75;
        sound.play(big ? "slam" : "hit", c.power);
        if ((c.power ?? 0) > 0.4) sound.play("coin", 0.5, 0.7);
        this.impact(big ? "heavy" : "light", x, y - 50);
        fx.shards(x, y - 60, 4 + 12 * (c.power ?? 0), 380, gold);
        fx.word(big ? "ROBBED!" : "TACKLE!", x, y - tall - 18, big ? 46 : 40, gold);
        if (big) sound.play("gasp");
        this.flash[s] = 0.07;
        this.squash[s] = 0.8;
        break;
      }
      case "rush":
        sound.play("warn");
        fx.word("DOUBLE GOLD", 480, 222, 54, gold, 1.4);
        break;
      case "sudden": sound.play("warn"); fx.word("LAST CROWN WINS", 480, 222, 44, red, 1.5); break;
      case "verdict":
        sound.play("cheer", 1);
        fx.confetti(m.x, m.y - 120, 46);
        fx.word("RICH!", m.x, m.y - tall - 34, 46, gold, 1.4);
        break;
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout } = this;
    this.sound.heat = bout.rush ? 1 : 0.25 + 0.4 * (1 - bout.clock / hold.bell);
    this.trail -= dt;
    for (const s of [0, 1] as const) {
      const m = bout.men[s],
        was = this.feet[s],
        moved = Math.hypot(m.x - was.x, m.y - was.y);
      if (m.moving && moved < 40) {
        const before = Math.floor(this.stride[s] / 4);
        this.stride[s] += moved / 13;
        if (Math.floor(this.stride[s] / 4) !== before) {
          this.sound.play("step", 0.4, m.load > 4 ? 0.7 : 1);
          if (m.load > 4) this.fx.puff(m.x, m.y, 1, 8, 50);
        }
      }
      // The pile lags behind the runner like a stack of plates.
      const pull = clampMove((m.x - was.x) / Math.max(dt, 1 / 240)) * -0.0016;
      this.swayV[s] += ((pull - this.sway[s]) * 130 - this.swayV[s] * 9) * dt;
      this.sway[s] += this.swayV[s] * dt;
      this.feet[s] = { x: m.x, y: m.y };
      this.squash[s] = ease(this.squash[s], 1, 12, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      this.hop[s] = ease(this.hop[s], 0, 9, dt);
      if (m.act === "tackle" && this.trail <= 0) {
        this.trail = 0.035;
        const id = this.players[s],
          { face } = m;
        this.fx.ghost(m.x, m.y, 0.15, (c, k) => this.cast.draw(c, id, celFor(id, "ram"), 0, 0, tall, { face, sx: k, sy: 0.7 + 0.3 * k, tone: tint(s) }));
      }
    }
  }

  private cel(m: Thief, s: Side): CelName {
    const id = this.players[s];
    switch (m.act) {
      case "win": return "win";
      case "lose": return "hurt";
      case "wind": return celFor(id, "crouch");
      case "tackle": return celFor(id, "ram");
      case "prone": return m.t < hold.tackle.prone - 0.16 ? "down" : celFor(id, "crouch");
      case "stun": return "hurt";
      case "catch": return celFor(id, "reach");
      default: return m.moving ? celFor(id, runLoop[Math.floor(this.stride[s]) % 8]) : idleLoop[Math.floor((this.now + s * 0.4) * 5.5) % 4];
    }
  }
  private room() {
    const { pen: c, left, right, bottom } = this.stage;
    // Planks run across the hold; two tones, one line between.
    c.fillStyle = "#8a5638";
    c.fillRect(left, wall, right - left, bottom - wall);
    const rows = 9,
      deep = 46;
    for (let i = 0; i < rows + 6; i++) {
      const y = wall + i * deep;
      if (y > bottom) break;
      if (i % 2) {
        c.fillStyle = "#93603f";
        c.fillRect(left, y, right - left, deep);
      }
      c.fillStyle = "#5d3625";
      c.fillRect(left, y, right - left, 3.5);
      for (let x = Math.floor(left / 260) * 260 + (i % 3) * 88; x < right; x += 260) c.fillRect(x, y, 3.5, deep);
    }
    c.fillStyle = "#3b2119";
    c.fillRect(left, wall - 6, right - left, 12);
    // Side walls close the room in where the thieves have to stop.
    for (const [x, way] of [[hold.left - 40, -1], [hold.right + 40, 1]] as const) {
      const out = way < 0 ? left : right;
      shape(c, "#4a2b20", 5, () => poly(c, [[x, wall - 4], [x + way * 26, bottom + 20], [out + way * 20, bottom + 20], [out + way * 20, wall - 4]]));
      c.fillStyle = "#6b4130";
      c.beginPath();
      poly(c, [[x + way * 3, wall], [x + way * 28, bottom + 20], [x + way * 44, bottom + 20], [x + way * 17, wall]]);
      c.fill();
    }
  }
  private bank(s: Side) {
    const { pen: c } = this.stage,
      b = banks[s],
      n = Math.min(16, this.bout.score[s]),
      foe = this.bout.men[s],
      home = Math.hypot(foe.x - b.x, foe.y - b.y) < hold.bank.reach,
      [dark, light] = s ? ["#1c5597", "#2f7fd0"] : ["#97262a", "#d8433a"];
    shape(c, dark, 5, () => c.ellipse(b.x, b.y + 6, hold.bank.reach + 12, 44, 0, 0, 7));
    shape(c, light, 0, () => c.ellipse(b.x, b.y + 4, hold.bank.reach + 1, 35, 0, 0, 7));
    c.lineWidth = 4;
    c.strokeStyle = home || (foe.sack.length && Math.sin(this.now * 9) > 0) ? gold : "#fff9dc";
    c.setLineDash([15, 11]);
    c.lineDashOffset = -this.now * 26;
    c.beginPath();
    c.ellipse(b.x, b.y + 4, hold.bank.reach - 7, 29, 0, 0, 7);
    c.stroke();
    c.setLineDash([]);
    this.cast.prop(c, "chestOpen", b.x, b.y - 34 - this.hop[s] * 10, 88 * (1 + this.hop[s] * 0.12), { face: s ? -1 : 1 });
    // Double pay stays on show for the whole rush.
    if (this.bout.rush && !this.bout.verdict) lettering(c, "2x", b.x, b.y - 96 - Math.abs(Math.sin(this.now * 6)) * 7, 40, gold);
    // The heap is the score you can see from across the room.
    for (let i = 0; i < n; i++) {
      const a = i * 2.4,
        r = 32 + (i % 4) * 7;
      shape(c, i % 3 ? gold : "#f3b52c", 3, () => c.ellipse(b.x + Math.cos(a) * r * 1.25, b.y + 14 + Math.sin(a) * r * 0.34, 10, 7, 0, 0, 7));
    }
  }
  private loose(i: Item) {
    const { pen: c } = this.stage,
      up = i.fall > 0 ? (i.fall / (i.kind === "chest" ? 1.6 : 0.65)) ** 2 : 0,
      z = up * 240,
      big = i.kind === "chest";
    if (i.fall > 0) {
      const k = 1 - up;
      shape(c, "#0c10244d", 0, () => c.ellipse(i.x, i.y + 4, (big ? 54 : 24) * (0.35 + 0.65 * k), (big ? 16 : 8) * (0.35 + 0.65 * k), 0, 0, 7));
      if (big) {
        c.lineWidth = 6;
        c.strokeStyle = Math.sin(this.now * 18) > 0 ? tell : paper;
        c.beginPath();
        c.ellipse(i.x, i.y + 4, 78 - 20 * k, 26 - 7 * k, 0, 0, 7);
        c.stroke();
      }
    } else shape(c, "#0c10244d", 0, () => c.ellipse(i.x, i.y + 5, big ? 40 : 20, big ? 10 : 6, 0, 0, 7));
    const bob = i.fall > 0 ? 0 : Math.sin(this.now * 4 + i.id) * 3 - 3;
    if (i.fall > 0) {
      // Clip falling loot below the HUD bar so drops never cross over the clock.
      const roof = Math.max(142, this.stage.y - (this.stage.h / 2 - this.stage.inset.top - 10) / this.stage.scale);
      c.save();
      c.beginPath();
      c.rect(this.stage.left, roof, this.stage.right - this.stage.left, this.stage.bottom - roof);
      c.clip();
      this.cast.prop(c, i.kind, i.x, i.y - size[i.kind] * 0.34 - z + bob, size[i.kind], { turn: i.vx * 0.0012 + up * 0.6 });
      c.restore();
    } else {
      this.cast.prop(c, i.kind, i.x, i.y - size[i.kind] * 0.34 + bob, size[i.kind], { turn: i.vx * 0.0012 });
    }
  }
  private post(p: (typeof posts)[number], n: number) {
    const { pen: c } = this.stage;
    shape(c, "#0c10244d", 0, () => c.ellipse(p.x, p.y + 6, 46, 15, 0, 0, 7));
    if (n) this.cast.prop(c, "barrel", p.x, p.y - 34, 96);
    else {
      // A squat crate, drawn to match the hold.
      shape(c, "#a9673a", 5, () => c.roundRect(p.x - 37, p.y - 66, 74, 76, 5));
      shape(c, "#c98549", 4, () => c.roundRect(p.x - 37, p.y - 82, 74, 24, 5));
      shape(c, "#8a4f2c", 3.5, () => poly(c, [[p.x - 31, p.y + 2], [p.x + 19, p.y - 52], [p.x + 31, p.y - 52], [p.x - 19, p.y + 2]]));
    }
  }
  private thief(s: Side) {
    const { pen: c } = this.stage,
      m = this.bout.men[s],
      heavy = sat(m.load / 9);
    let { x, y } = m,
      turn = 0,
      sy = 1;
    if (this.bout.freeze > 0 && m.act === "stun") x += Math.sin(this.now * 130) * 6;
    const lift = m.act === "tackle" ? Math.sin(sat(m.t / hold.tackle.go) * Math.PI) * 26 : m.act === "stun" && m.t < 0.22 ? Math.sin((m.t / 0.22) * Math.PI) * 28 : 0;
    if (m.act === "run") {
      turn = m.moving ? m.face * (0.04 + heavy * 0.1) : 0;
      sy = 1 - heavy * 0.07 + (m.moving ? 0 : Math.sin(this.now * 3 + s) * 0.012);
    } else if (m.act === "wind") sy = 0.86;
    else if (m.act === "tackle") turn = m.face * 0.32;
    // A flat coloured ring keeps you findable in a scramble.
    shape(c, "#0c10244d", 0, () => c.ellipse(m.x, m.y + 3, 32, 9, 0, 0, 7));
    c.lineWidth = 4;
    c.strokeStyle = s ? "#46a7f5" : "#ff6257";
    c.beginPath();
    c.ellipse(m.x, m.y + 3, 37, 12, 0, 0, 7);
    c.stroke();
    y -= lift;
    const blink = m.safe > 0 && Math.sin(this.now * 34) > 0.2,
      h = this.squash[s] * sy;
    if (m.act === "run" || m.act === "wind") this.pile(m, s, x, y, sy);
    this.cast.draw(c, this.players[s], this.cel(m, s), x, y, tall, {
      face: m.face, sx: 1 / h, sy: h, turn, tone: this.flash[s] > 0 || blink ? paper : undefined,
    });
    if (m.act === "wind") {
      // The dive is aimed: the marks point along it.
      for (const off of [-0.5, 0, 0.5]) {
        const a = Math.atan2(m.dy, m.dx) + off,
          tx = Math.cos(a),
          ty = Math.sin(a) * 0.8,
          cx = m.x,
          cy = m.y - 42;
        shape(c, tell, 3.5, () => poly(c, [[cx + tx * 56 - ty * 7, cy + ty * 56 + tx * 7], [cx + tx * 84, cy + ty * 84], [cx + tx * 56 + ty * 7, cy + ty * 56 - tx * 7]]));
      }
    }
    if (m.act === "stun" || m.act === "prone") for (let i = 0; i < 3; i++) {
      const a = this.now * 6 + (i * Math.PI * 2) / 3,
        up = m.act === "prone" ? 52 : tall + 4;
      shape(c, gold, 2.5, () => c.ellipse(m.x + Math.cos(a) * 26, m.y - up + Math.sin(a) * 7, 5, 5, 0, 0, 7));
    }
  }
  /** Everything carried rides on the back, one piece on another. */
  private pile(m: Thief, s: Side, x: number, y: number, sy: number) {
    const { pen: c } = this.stage,
      jog = m.moving ? Math.abs(Math.sin(this.stride[s] * 0.8)) * 4 : 0;
    let up = tall * 0.42 * sy + jog;
    m.sack.forEach((kind, i) => {
      const lean = this.sway[s] * (i + 1) * 13,
        px = x - m.face * (31 + i * 1.5) + lean + ((i * 5) % 7) - 3;
      this.cast.prop(c, kind, px, y - up, size[kind] * 0.88, { face: m.face, turn: this.sway[s] * (0.3 + i * 0.12) - m.face * 0.1 });
      up += size[kind] * (kind === "chest" ? 0.5 : 0.4);
    });
    if (m.load >= 3) lettering(c, String(m.load), x - m.face * 34 + this.sway[s] * m.sack.length * 13, y - up - 10, 27, gold);
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "hold", wall, 1010, 480, 1);
    this.room();
    this.bank(0);
    this.bank(1);
    const order: { y: number; draw: () => void }[] = [
      ...bout.items.map((i) => ({ y: i.fall > 0 ? i.y + 300 : i.y, draw: () => this.loose(i) })),
      ...posts.map((p, n) => ({ y: p.y + 4, draw: () => this.post(p, n) })),
      ...([0, 1] as const).map((s) => ({ y: bout.men[s].y, draw: () => this.thief(s) })),
    ];
    for (const o of order.sort((p, q) => p.y - q.y)) o.draw();
    this.fx.draw(c);
  }
  hud(): Hud {
    const { bout } = this,
      [me, foe] = bout.men;
    const side = (m: Thief) => [{ label: "Load", value: sat(m.load / 10), tone: gold, hot: m.load >= 7 }];
    let hint: string | undefined;
    if (bout.rush && !bout.sudden && bout.clock > hold.rush - 3) hint = "Banking pays double!";
    else if (bout.clock > hold.bell - 9) hint = me.sack.length ? "Take it to your chest." : "Grab the loot.";
    else if (bout.clock > hold.bell - 24 && foe.load >= 4) hint = "They are loaded. Press {A} to tackle!";
    else if (bout.clock > hold.bell - 24 && me.load >= 6) hint = "Too heavy? {B} drops a piece.";
    return { goal: 99, meters: [side(me), side(foe)], middle: bout.sudden ? "!" : String(Math.ceil(bout.clock)), hint };
  }
}
const clampMove = (v: number) => Math.max(-300, Math.min(300, v));

export default kit<Loot>({
  make: (o) => new Loot(o),
  mind: (b, side, skill, temper, seed) => new LootMind(b, side, skill, temper, seed),
  Scene: LootScene,
});
