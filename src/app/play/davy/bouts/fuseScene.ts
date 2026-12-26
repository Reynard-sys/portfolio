import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, blue, ease, gold, ink, lettering, mix, paper, red, sat, shape } from "../core/stage";
import { Cord, Fuse, FuseMind, crate } from "./fuse";
import { kit } from "./roster";
import { spikes, turnClock } from "./turnClock";

const tall = 196,
  gap = 31,
  beam = -344,
  lid = -124,
  half = 216,
  home = 306;
type Fallen = { x: number; knot: boolean; age: number; cutAt: number; trigger: boolean };

export class FuseScene extends Scene<Fuse> {
  /** Where each cord hangs this round. */
  private at = new Map<number, number>();
  private row: Cord[] = [];
  private fallen: Fallen[] = [];
  private act: { cel: CelName; until: number }[] = [{ cel: "idle0", until: 0 }, { cel: "idle0", until: 0 }];
  private squash = [1, 1];
  private hand = 0;
  private drop = 1;
  private whole = true;
  private soot = 0;
  private gone = 0;
  private said = 0;
  private count = 1;

  constructor(...args: ConstructorParameters<typeof Scene<Fuse>>) {
    super(...args);
    this.lay();
  }
  private lay() {
    const { cords } = this.bout;
    this.at.clear();
    this.row = cords.slice();
    cords.forEach((c, i) => this.at.set(c.id, (i - (cords.length - 1) / 2) * gap));
    this.whole = true;
    this.drop = 1;
    this.hand = this.at.get(cords[0].id)!;
  }
  focus() {
    return { x: -384, y: -428, w: 768, h: 460 };
  }
  spot(side: Side) {
    return { x: (side ? 1 : -1) * home, y: -120 };
  }
  private pose(side: Side, cel: CelName, seconds: number) {
    this.act[side] = { cel, until: this.now + seconds };
  }

  cue(c: Cue) {
    const { sound, fx, stage, bout } = this,
      s = c.side ?? 0;
    switch (c.kind) {
      case "deal":
        this.lay();
        sound.play("heave", 0.5);
        break;
      case "turn":
        this.squash[s] = 1.07;
        if (!s) sound.play("ready", 0.3);
        break;
      case "hurry": sound.play("warn", 0.5); break;
      case "no": sound.play("bad", 0.3); break;
      case "late": fx.word("TOO SLOW", 0, beam + 90, 44, paper); sound.play("bad"); break;
      case "peek":
        sound.play("pick", 0.5, s ? 0.8 : 1.1);
        this.pose(s, "crouch", crate.peek + 0.1);
        if (s) fx.word("PEEKED", home - 30, -tall - 34, 26, "#8cc6ff", 1);
        else for (const cord of bout.cords.slice(0, Math.min(crate.sees, bout.cords.length - 1)))
          fx.shards(this.at.get(cord.id)!, (beam + lid) / 2, 3, 200, "#e9d9ae");
        break;
      case "cut": {
        const x = this.at.get(c.x!)!,
          y = (beam + lid) / 2 + 24;
        const trigger = !c.y;
        const cord = this.row.find((r) => r.id === c.x)!;
        this.fallen.push({ x, knot: cord.knot, age: 0, cutAt: y, trigger });
        this.pose(s, "strike", 0.2);
        this.squash[s] = 0.92;
        this.count = 1.35;
        fx.slash(x, y, 46, -0.35);
        sound.play("slap", 0.6, 1.3);
        if (!trigger) fx.shards(x, y, 5, 260, "#e9d9ae");
        if (c.power) {
          fx.bits = fx.bits.filter((b) => b.kind !== "word");
          fx.word("KNOT!", x, y - 66, 40, gold, 0.8);
          sound.play("crack", 0.8);
          stage.shake(0.35);
          sound.play("gasp");
        } else sound.play("tick", 0.6, 1 + (1 - bout.cords.length / bout.size) * 0.6);
        break;
      }
      case "spark":
        sound.play("charge", 1, 1.6);
        this.pose(s, "hurt", 0.6);
        break;
      case "boom": {
        sound.play("boom", 1);
        sound.play("cheer", 1);
        this.whole = false;
        this.soot = 0.5;
        this.gone = this.now;
        this.squash[s] = 1.2;
        fx.star(0, lid, 230, paper, gold);
        fx.ring(0, lid, 280, gold);
        fx.ring(0, lid, 190, red);
        fx.puff(0, lid, 16, 44, 420, "#6f6683", "#4a4260");
        fx.shards(0, lid, 24, 760, "#a9642f");
        stage.flash(paper, 0.06);
        stage.shake(0.9);
        stage.kick(0.09);
        sound.duck();
        this.pose(other(s), "win", 1.6);
        fx.word("KABOOM!", 0, beam + 100, 88, gold, 1.15);
        break;
      }
      case "verdict": fx.confetti((s ? 1 : -1) * home, -230, 40); break;
    }
  }
  step(dt: number) {
    super.step(dt);
    const { bout } = this;
    for (const s of [0, 1]) this.squash[s] = ease(this.squash[s], 1, 11, dt);
    this.drop = ease(this.drop, 0, 9, dt);
    this.soot = Math.max(0, this.soot - dt);
    this.count = ease(this.count, 1, 10, dt);
    for (const f of this.fallen) f.age += dt;
    this.fallen = this.fallen.filter((f) => f.age < (f.trigger ? 0.6 : 0.36));
    if (bout.cords.length) this.hand = ease(this.hand, this.at.get(bout.cords[0].id) ?? this.hand, 22, dt);
    // A rattled rival is worth pointing out, once per look.
    if (bout.fidget[1] && bout.turn === 1 && this.said !== bout.turns) {
      this.said = bout.turns;
      this.sound.play("tick", 0.4, 0.6);
    }
    this.sound.heat = sat(0.2 + (1 - bout.cords.length / bout.size) * 0.7);
  }

  private rope(c: Pen, x: number, y0: number, y1: number, tone: string, wide = 7, sway = 0) {
    if (Math.abs(y1 - y0) < 2) return;
    for (const [w, t] of [[wide + 5, ink], [wide, tone]] as const) {
      c.lineWidth = w;
      c.strokeStyle = t;
      c.beginPath();
      c.moveTo(x, y0);
      c.quadraticCurveTo(x + sway, (y0 + y1) / 2, x + sway * 1.6, y1);
      c.stroke();
    }
  }
  private twist(c: Pen, x: number, y0: number, y1: number) {
    c.lineWidth = 2;
    c.strokeStyle = "#b98a4c";
    c.beginPath();
    for (let y = y0 + 9; y < y1 - 4; y += 13) {
      c.moveTo(x - 3, y + 3);
      c.lineTo(x + 3, y - 3);
    }
    c.stroke();
  }
  private cord(c: Pen, cord: Cord, i: number) {
    const { bout } = this,
      x = this.at.get(cord.id)!,
      last = i === bout.cords.length - 1,
      mid = (beam + lid) / 2,
      next = i === 0 && (bout.phase === "turn" || bout.phase === "peek"),
      sway = next ? Math.sin(this.now * 9) * 1.4 : 0;
    this.rope(c, x, beam + 10, lid + 8, last ? red : "#e7c27f", last ? 12 : 7, sway);
    if (!last) this.twist(c, x, beam + 14, lid);
    if (last) {
      // The trigger wears its warning, so nobody has to be told which one it is.
      shape(c, paper, 4, () => c.roundRect(x - 17, mid - 22, 34, 44, 6));
      for (const e of [-1, 1]) shape(c, ink, 0, () => c.arc(x + e * 6.5, mid - 4, 4.6, 0, 7));
      shape(c, null, 3, () => { for (const e of [-5, 0, 5]) { c.moveTo(x + e, mid + 8); c.lineTo(x + e, mid + 15); } });
      return;
    }
    if (bout.seen[0].has(cord.id)) {
      if (cord.knot) {
        // Seen and knotted: tied to its neighbour, plain as day.
        const to = this.at.get(bout.cords[i + 1].id)!;
        for (const [w, t] of [[11, ink], [6, gold]] as const) {
          c.lineWidth = w;
          c.strokeStyle = t;
          c.beginPath();
          c.moveTo(x, mid);
          c.quadraticCurveTo((x + to) / 2, mid + 22, to, mid);
          c.stroke();
        }
        shape(c, gold, 3.5, () => c.ellipse(x - 6, mid - 9, 9, 6, 0.7, 0, 7));
        shape(c, gold, 3.5, () => c.ellipse(x + 6, mid - 9, 9, 6, -0.7, 0, 7));
        shape(c, "#e0a92c", 3.5, () => c.arc(x, mid, 8, 0, 7));
      }
    } else {
      shape(c, "#d9c38f", 3.5, () => c.roundRect(x - 11, mid - 25, 22, 50, 5));
      shape(c, "#f1e2b8", 0, () => c.roundRect(x - 9, mid - 23, 12, 46, 4));
      c.fillStyle = "#a58449";
      c.fillRect(x - 9.5, mid - 16, 19, 3.5);
      c.fillRect(x - 9.5, mid + 12.5, 19, 3.5);
      lettering(c, "?", x, mid + 1, 20, "#5e4524", { rim: 0, bold: false });
    }
    // Cords the rival has looked under carry their mark: you may not know what they saw, but you know where.
    if (bout.seen[1].has(cord.id)) {
      const y = mid - 48;
      shape(c, paper, 3, () => { c.moveTo(x - 12, y); c.quadraticCurveTo(x, y - 13, x + 12, y); c.quadraticCurveTo(x, y + 13, x - 12, y); });
      shape(c, blue, 0, () => c.arc(x, y, 4.6, 0, 7));
    }
  }
  private falling(c: Pen, f: Fallen) {
    const tone = f.trigger ? red : f.knot ? gold : "#e7c27f";
    if (f.trigger) {
      // Fire runs down what is left of the last cord.
      const k = sat(f.age / 0.5),
        y = mix(f.cutAt, lid, k);
      this.rope(c, f.x, beam + 10, mix(f.cutAt, beam + 20, sat(k * 3)), tone, 12);
      this.rope(c, f.x, y, lid + 8, tone, 12);
      const r = 24 + Math.sin(this.now * 60) * 6;
      shape(c, gold, 4, () => spikes(c, f.x, y, r, this.now * 12));
      shape(c, paper, 0, () => spikes(c, f.x, y, r * 0.5, this.now * 12));
      return;
    }
    const k = sat(f.age / 0.36),
      out = k * k;
    this.rope(c, f.x, beam + 10, mix(f.cutAt, beam + 14, Math.sqrt(k)), tone, 7 * (1 - k * 0.5), Math.sin(f.age * 40) * 8 * (1 - k));
    this.rope(c, f.x, mix(f.cutAt, lid + 6, out), lid + 8, tone, 7, 26 * k);
  }
  private box(c: Pen) {
    const { bout } = this,
      n = bout.cords.length;
    c.save();
    c.translate(0, -this.drop * 420);
    shape(c, "#0c10244d", 0, () => c.ellipse(0, 4, half + 20, 12, 0, 0, 7));
    shape(c, "#241a30", 5, () => c.rect(-half + 6, lid - 4, half * 2 - 12, 24));
    for (let y = 0; y < 3; y++) shape(c, y % 2 ? "#a9642f" : "#b8743a", 4, () => c.rect(-half, lid + 12 + y * 38, half * 2, 38));
    for (const k of [-1, 1]) {
      shape(c, "#7a4526", 4, () => c.rect(k * half - 14, lid + 4, 28, -lid));
      for (const y of [lid + 20, -18]) shape(c, gold, 3, () => c.arc(k * half, y, 5, 0, 7));
      this.cast.prop(c, "keg", k * 150, -48, 104);
    }
    shape(c, "#2f2140", 4, () => c.roundRect(-82, lid + 24, 164, 60, 8));
    lettering(c, String(n), -38, lid + 55, (n > 9 ? 38 : 48) * this.count, n <= 4 ? "#ff9a86" : paper, { rim: 0.12 });
    lettering(c, "LEFT", 38, lid + 57, 23, paper, { rim: 0.12 });
    c.restore();
    // Three notches: how many of this turn's cuts are spent.
    if (bout.phase === "turn" || bout.phase === "snip" || bout.phase === "peek") {
      turnClock(c, -78, -26, 156, bout.phase === "turn" ? sat(bout.left / (bout.cuts ? crate.again : bout.limit())) : 0, bout.turn, this.now, bout.left < 1.2);
    }
  }
  private wreckage(c: Pen) {
    // Charred scorch and splintered crate planks stay on deck after a blast.
    shape(c, "#1a1426", 0, () => c.ellipse(0, 2, half + 10, 20, 0, 0, 7));
    shape(c, "#362a42", 0, () => c.ellipse(0, 1, half - 40, 12, 0, 0, 7));
    const planks: readonly [number, number, number, number, number][] = [
      [-136, -6, 86, 16, -0.22],
      [-32, -3, 98, 17, 0.14],
      [88, -7, 88, 16, -0.18],
      [-70, 5, 70, 14, 0.06],
      [30, 4, 74, 14, -0.09],
    ];
    for (const [px, py, pw, ph, rot] of planks) {
      c.save();
      c.translate(px, py);
      c.rotate(rot);
      shape(c, "#5c3622", 3.5, () => c.rect(-pw / 2, -ph / 2, pw, ph));
      shape(c, "#2a1c2e", 0, () => c.rect(-pw / 2 + 2, -ph / 2 + 2, pw * 0.42, ph - 4));
      c.restore();
    }
    const age = this.now - this.gone;
    if (age < 1.8) {
      for (const ox of [-64, 0, 58]) {
        const k = (age * 0.9 + (ox + 70) / 140) % 1;
        const r = 18 * (1 - k * 0.85);
        if (r > 3) shape(c, "#6f6683", 3, () => c.arc(ox + Math.sin(this.now * 5 + ox) * 8, -14 - k * 84, r, 0, 7));
      }
    }
  }
  private actionBadge(c: Pen) {
    const { bout, stage } = this;
    if (bout.phase !== "turn" || bout.turn !== 0) return;
    const action = bout.cuts ? "STOP" : bout.peeks[0] ? "PEEK" : null;
    if (!action) return;
    const x = -278,
      y = -tall - 48,
      touch = stage.names.b === "Blue";
    shape(c, "#1e2747", 4, () => c.roundRect(x - 74, y - 21, 148, 42, 12));
    shape(c, blue, 3.5, () => c.roundRect(x - 66, y - 14, 28, 28, 14));
    if (!touch) lettering(c, stage.names.b, x - 52, y + 1, 18, paper, { rim: 0.14 });
    lettering(c, action, x + 16, y + 1, 22, action === "PEEK" ? gold : paper, { rim: 0.16 });
  }
  private knife(c: Pen) {
    const { bout } = this,
      s = bout.turn,
      y = (beam + lid) / 2 + 44,
      way = s ? -1 : 1,
      reach = bout.phase === "turn" ? 30 + Math.sin(this.now * 6) * 4 : 14;
    this.cast.prop(c, "knife", this.hand - way * reach, y, 70, { face: way, turn: way * -0.25 });
    // Cuts left this turn ride along with the blade.
    for (let i = 0; i < crate.cuts; i++)
      shape(c, i < bout.cuts ? "#4a4260" : s ? blue : red, 3, () => c.arc(this.hand + (i - 1) * 17, beam - 16, 6.5, 0, 7));
    if (!s) {
      shape(c, red, 3, () => c.roundRect(this.hand - 30, beam - 2, 60, 20, 6));
      lettering(c, "YOU", this.hand, beam + 8, 17, paper, { rim: 0.14 });
    }
  }
  private fighter(s: Side) {
    const { pen: c } = this.stage,
      { bout } = this,
      face = s ? -1 : 1,
      won = bout.verdict?.winner,
      hit = bout.loser === s && bout.boomed,
      since = this.now - this.gone;
    let cel: CelName = Cast.loop(idleLoop, this.now + s * 0.4, 5.5),
      x = face * -home,
      y = 0,
      turn = 0;
    const act = this.act[s],
      mine = bout.turn === s && bout.phase === "turn";
    if (hit) {
      const k = sat(since / 0.6);
      cel = k < 1 ? "hurt" : "down";
      y = -Math.sin(k * Math.PI) * 120;
      x -= face * k * 34;
      turn = k < 1 ? -face * k * 1.1 : 0;
    } else if (won === s) cel = "win";
    else if (this.now < act.until) cel = act.cel;
    else if (mine) cel = bout.cuts ? "coil" : "windup";
    else if (bout.cords.length <= 4 && bout.phase !== "blast") cel = "brace";
    if (bout.fidget[s] && mine && s) x += Math.sin(this.now * 55) * 4;
    const cheer = cel === "win" ? Math.abs(Math.sin(this.now * 9)) * 13 : 0,
      h = this.squash[s] * (1 + Math.sin(this.now * 5 + s) * 0.012);
    shape(c, "#0c10244d", 0, () => c.ellipse(x, 3, 54 + y * 0.2, 9, 0, 0, 7));
    this.cast.draw(c, this.players[s], cel, x, y - cheer, tall, { face, sx: 1 / h, sy: h, turn, tone: hit && this.soot > 0 ? "#2f2140" : undefined });
    if (bout.fidget[s] && mine && s) for (const k of [0, 1]) {
      const a = (this.now * 2.2 + k * 0.5) % 1;
      shape(c, "#b9f3ff", 3, () => {
        const px = x - face * (30 + a * 26), py = -tall + 6 - a * 22 + a * a * 40, r = 7 * (1 - a * 0.6);
        c.moveTo(px, py - r * 1.7);
        c.quadraticCurveTo(px + r * 1.3, py + r, px, py + r);
        c.quadraticCurveTo(px - r * 1.3, py + r, px, py - r * 1.7);
      });
    }
  }
  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "hold", 14, 1240, 0, 0.85);
    // The beam the cords hang from.
    for (const k of [-1, 1]) shape(c, "#5f6b86", 4, () => c.rect(k * (half - 22) - 5, stage.top, 10, beam - stage.top));
    shape(c, "#7a4526", 5, () => c.rect(-half - 6, beam - 4, half * 2 + 12, 22));
    shape(c, "#a9642f", 0, () => c.rect(-half - 2, beam, half * 2 + 4, 8));
    this.fighter(other(bout.turn));
    if (this.whole) {
      c.save();
      c.translate(0, -this.drop * 420);
      bout.cords.forEach((cord, i) => this.cord(c, cord, i));
      c.restore();
      for (const f of this.fallen) this.falling(c, f);
      this.box(c);
    } else this.wreckage(c);
    if (bout.phase === "turn" || bout.phase === "snip" || bout.phase === "peek") this.knife(c);
    this.actionBadge(c);
    this.fighter(bout.turn);
    this.fx.draw(c);
  }
  hud(): Hud {
    const { bout } = this,
      side = (s: Side) => [{ label: "Peek", value: Math.min(1, bout.peeks[s]), tone: gold }];
    const mine = bout.phase === "turn" && bout.turn === 0;
    return {
      goal: crate.wins,
      meters: [side(0), side(1)],
      middle: bout.phase === "turn" ? String(Math.max(1, Math.ceil(bout.left))) : "·",
      hint: mine && bout.round === 1 && bout.turns < 3 ? (bout.cuts ? "Cut again ({A}), or stop ({B})." : "Your turn. Press {A} to cut 1 to 3.")
        : mine && !bout.cuts && bout.peeks[0] && bout.cords.length <= 7 ? "Good time to peek ({B})."
        : bout.phase === "peek" && bout.turn === 0 ? "Knots drag the next one down."
        : bout.fidget[1] && bout.turn === 1 && bout.phase === "turn" ? "They look worried. Or want to."
        : undefined,
    };
  }
}

export default kit<Fuse>({
  make: (o) => new Fuse(o),
  mind: (b, side, skill, temper, seed) => new FuseMind(b, side, skill, temper, seed),
  Scene: FuseScene,
});
