import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { Cast, CelName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { ease, gold, ink, lettering, paper, red, sat, shape } from "../core/stage";
import { Bluff, BluffMind, Bid, Tell, dice, tells } from "./bluff";
import { bubble, die, mid, nudgeMark, say, sitter, tallScreen, tavern } from "./parlour";
import { kit } from "./roster";

const edge = 372;
const saying: Record<Tell, string> = { sweat: "sweats", glance: "looks away", grin: "grins", tap: "taps the cup" };
const numbers = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
const green = "#2fae63";

export class BluffScene extends Scene<Bluff> {
  private squash = [1, 1];
  private actedAt = [-9, -9];
  private act: [CelName, CelName] = ["reach", "reach"];
  private lift = [0, 0];
  private pop = 0;
  private tick = 0;
  /** When each matching die was counted, so it can jump. */
  private jumped = new Map<string, number>();
  private countedTo = 0;
  private gone: Side | null = null;

  private get g() {
    if (tallScreen(this.stage)) {
      return { w: 640, h: 850, top: -140, x: [292, 668], tall: 400, foot: 548, talk: -42, pick: 98, dice: 470, my: [196, 62, 54], cup: 668, notes: [480, 640] };
    }
    // Landscape phone touch buttons reach into the bottom-right corner: tuck rival dice inward and add bottom lift.
    if (this.stage.inset.right > 0) {
      return { w: 1040, h: 596, top: 18, x: [182, 778], tall: 410, foot: 548, talk: 136, pick: 262, dice: 444, my: [176, 56, 50], cup: 696, notes: [478, 456] };
    }
    return { w: 980, h: 512, top: 26, x: [158, 802], tall: 424, foot: 548, talk: 142, pick: 270, dice: 446, my: [186, 66, 58], cup: 762, notes: [546, 466] };
  }
  focus() {
    const { w, h, top } = this.g;
    return { x: mid - w / 2, y: top, w, h };
  }
  spot(side: Side) {
    return { x: this.g.x[side], y: 290 };
  }
  private does(side: Side, cel: CelName, squash = 1.06) {
    this.act[side] = cel;
    this.actedAt[side] = this.now;
    this.squash[side] = squash;
  }

  cue(c: Cue) {
    const { fx, sound, stage, g } = this,
      s = c.side ?? 0;
    switch (c.kind) {
      case "roll":
        sound.play("dice");
        this.jumped.clear();
        this.countedTo = 0;
        this.gone = null;
        break;
      case "turn": if (!s) sound.play("tick", 0.6, 1.3); break;
      case "shift": if (!s) sound.play("tick", 0.4, 0.8 + (c.power ?? 0) * 0.8); break;
      case "stuck": if (!s) sound.play("thud", 0.3); break;
      case "hurry": sound.play("count", 0.4); break;
      case "bid":
        sound.play("wood", 0.7, 0.9 + (c.power ?? 0) * 0.5);
        this.does(s, "reach");
        this.pop = 1;
        if (s && this.bout.tell) sound.play(({ sweat: "gulp", glance: "swing", grin: "pick", tap: "wood" } as const)[this.bout.tell], 0.5, 0.8);
        break;
      case "call":
        sound.play("slam", 0.8);
        sound.duck(1.2);
        this.does(s, "strike", 0.9);
        this.does(other(s), "guard", 0.94);
        fx.word("LIAR!", mid, g.pick - 18, 76, red, 0.7);
        stage.shake(0.35);
        stage.kick(0.05);
        break;
      case "lift":
        fx.bits = fx.bits.filter((b) => b.kind !== "word");
        sound.play("heave", 0.6);
        sound.play("gasp");
        break;
      case "match": {
        const k = c.power ?? 0;
        sound.play(k >= 1 ? "ready" : "coin", 0.6, 0.8 + Math.min(1.4, k) * 0.4);
        this.tick = 1;
        break;
      }
      case "judge": {
        const lie = c.text === "lie",
          x = g.x[s];
        this.does(s, "hurt", 1.1);
        this.does(other(s), "win", 1.08);
        this.gone = s;
        sound.play(s ? "point" : "bad");
        sound.play("crack", 0.8);
        fx.word(lie ? "IT WAS A LIE!" : c.text === "exact" ? "DEAD RIGHT! +1 DIE" : "IT WAS TRUE!", mid, g.pick, tallScreen(stage) ? 46 : 54, lie ? red : c.text === "exact" ? gold : "#7dedb0", 1.35);
        fx.star(x, 300, c.power === 1 ? 70 : 48, paper, red);
        fx.shards(s ? g.cup : g.my[0] + g.my[1] * 1.5, g.dice, 12, 380, paper);
        stage.shake(c.power === 1 ? 0.5 : 0.3);
        if (this.bout.verdict) this.impact("final", x, 300);
        break;
      }
      case "double": sound.play("warn"); fx.word("DOUBLE STAKES", mid, g.pick, 48, gold, 1.2); break;
      case "verdict": sound.play("cheer", 1); break;
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout } = this;
    this.pop = ease(this.pop, 0, 9, dt);
    this.tick = ease(this.tick, 0, 10, dt);
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 9, dt);
      const up = s ? bout.phase === "lift" || bout.phase === "count" || bout.phase === "settle" : bout.phase !== "roll";
      this.lift[s] = ease(this.lift[s], up ? 1 : 0, up ? 9 : 16, dt);
    }
    if (bout.phase === "count" && bout.counted > this.countedTo) {
      const n = bout.counted - 1,
        mine = bout.hand(0, 0)!.length;
      this.jumped.set(n < mine ? "0:" + n : "1:" + (n - mine), this.now);
      this.countedTo = bout.counted;
    }
    // A tapping rival can be heard as well as seen.
    if (bout.tell === "tap" && bout.phase === "bid" && !bout.turn && Math.floor(this.now * 4) !== Math.floor((this.now - dt) * 4)) this.sound.play("tick", 0.2, 0.5);
  }

  private cel(s: Side): CelName {
    const { bout } = this,
      since = this.now - this.actedAt[s];
    if (bout.verdict) return bout.verdict.winner === s ? "win" : "hurt";
    if (since < (bout.phase === "settle" || bout.phase === "call" || bout.phase === "lift" || bout.phase === "count" ? 9 : 0.5) && since < 4) return this.act[s];
    if (bout.phase === "roll") return "crouch";
    if (bout.phase === "bid" && bout.turn === s) return "brace";
    return Cast.loop(idleLoop, this.now + s * 0.5, 4.5);
  }

  private person(s: Side) {
    const { pen: c } = this.stage,
      { bout, g } = this;
    const tell = s && bout.phase === "bid" && !bout.turn && this.now - this.actedAt[1] > 0.45 ? bout.tell : null;
    let x: number = g.x[s],
      squash = this.squash[s],
      face = 1;
    if (tell === "grin") squash *= 1 + Math.abs(Math.sin(this.now * 9)) * 0.02;
    if (tell === "glance") face = -1;
    if (bout.freeze > 0 && bout.loser === s) x += Math.sin(this.now * 130) * 6;
    if (this.cel(s) === "crouch") x += Math.sin(this.now * 34 + s) * 4;
    sitter(c, this.cast, this.players[s], s, this.cel(s), x, g.foot, g.tall, { squash, face });
    if (!tell) return;
    const hx = x - 26,
      hy = g.foot - g.tall + 60;
    if (tell === "sweat") for (let i = 0; i < 3; i++) {
      const k = (this.now * 0.9 + i / 3) % 1,
        dx = hx - 46 + i * 52,
        dy = hy + 6 + k * 78,
        r = 11 * (k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1);
      if (r > 1) shape(c, "#8fe3ff", 3.5, () => {
        c.moveTo(dx, dy - r * 1.7);
        c.quadraticCurveTo(dx + r * 1.5, dy + r * 0.6, dx, dy + r);
        c.quadraticCurveTo(dx - r * 1.5, dy + r * 0.6, dx, dy - r * 1.7);
      });
    }
    if (tell === "grin") {
      const r = 15 + Math.sin(this.now * 7) * 5;
      c.save();
      c.translate(hx - 20, hy + 70);
      c.rotate(this.now * 0.8);
      shape(c, paper, 3.5, () => {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2,
            q = i % 2 ? r * 0.35 : r * 1.4;
          if (i) c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
          else c.moveTo(q, 0);
        }
        c.closePath();
      });
      c.restore();
    }
    lettering(c, saying[tell], x + (tallScreen(this.stage) ? 44 : 0), g.foot - g.tall - 20, 28, "#ffb648");
  }

  private row(s: Side) {
    const { pen: c } = this.stage,
      { bout, g } = this,
      hand = bout.hand(s, 0);
    const n = hand?.length ?? bout.left[s],
      [x0, gap, size] = g.my,
      from = s ? g.cup - (gap * (n - 1)) / 2 : x0;
    if (hand && (s || bout.phase !== "roll")) hand.forEach((f, i) => {
      const at = this.jumped.get(s + ":" + i),
        since = at === undefined ? 9 : this.now - at,
        counted = at !== undefined,
        hop = since < 0.24 ? Math.sin((since / 0.24) * Math.PI) * 26 : 0;
      shape(c, "#0c10244d", 0, () => c.ellipse(from + i * gap, g.dice + size * 0.52, size * 0.5, 7, 0, 0, 7));
      die(c, from + i * gap, g.dice - hop, size, f, { tone: counted ? "#ffb648" : paper, grow: 1 + (hop / 26) * 0.18, turn: Math.sin(i * 5 + bout.round) * 0.07 });
    });
    const k = this.lift[s],
      shaking = bout.phase === "roll" && !bout.verdict;
    // Your cup hides the roll and then slides out of the way; theirs stays put until someone calls.
    const cx = s ? g.cup + k * 14 : x0 + gap * 1.5 - k * (tallScreen(this.stage) ? 0 : 0),
      cy = g.dice - 26 - k * 190,
      big = 158;
    if (k < 0.97) {
      const sway = shaking ? Math.sin(this.now * 38 + s) * 9 : s && bout.tell === "tap" && bout.phase === "bid" && !bout.turn ? Math.max(0, Math.sin(this.now * 25)) * 4 : 0;
      const shrink = k > 0.7 ? sat((0.97 - k) / 0.27) : 1;
      if (k < 0.3) shape(c, "#0c10244d", 0, () => c.ellipse(cx, g.dice + 44, 74, 12, 0, 0, 7));
      this.cast.prop(c, "cup", cx + sway, cy, big * shrink, { turn: sway * 0.012 });
    }
    if (s && k < 0.2 && !shaking) {
      // How many are under there is public.
      for (let i = 0; i < bout.left[1]; i++) shape(c, paper, 3, () => c.roundRect(g.cup - bout.left[1] * 13 + i * 26 + 3, g.dice + 56, 20, 20, 5));
    }
  }

  private call(bid: Bid, x: number, y: number, size: number, fill: string) {
    const { pen: c } = this.stage;
    lettering(c, String(bid.count), x - size * 1.02, y, size, fill, { rim: 0.16 });
    lettering(c, "×", x - size * 0.22, y, size * 0.6, fill, { rim: 0.2 });
    die(c, x + size * 0.72, y, size * 0.98, bid.face);
  }

  private talk() {
    const { pen: c } = this.stage,
      { bout, g } = this,
      open = bout.phase === "call" || bout.phase === "lift" || bout.phase === "count" || bout.phase === "settle";
    if (bout.verdict) return;
    if (bout.bid) {
      const s = bout.bidder,
        y = g.talk,
        grow = 1 + this.pop * 0.12;
      c.save();
      c.translate(mid, y);
      c.scale(grow, grow);
      c.translate(-mid, -y);
      bubble(c, mid, y, 268, 132, { x: s ? g.x[1] - 104 : g.x[0] + 104, y: y + (tallScreen(this.stage) ? 172 : 128) }, s ? "#dcebff" : "#ffe3d6");
      this.call(bout.bid, mid, y - 17, 64, s ? "#2f7fd8" : red);
      say(c, `of the ${open && bout.phase !== "call" ? bout.hand(0, 0)!.length + bout.hand(1, 0)!.length : bout.total} dice on the table`, mid, y + 43, 20);
      c.restore();
    }
    if (open && bout.phase !== "call") {
      const done = bout.found >= bout.bid!.count;
      if (bout.phase !== "settle") lettering(c, `${bout.found}`, mid, g.pick, 92 * (1 + this.tick * 0.35), done ? "#7dedb0" : paper);
      if (bout.phase !== "settle") say(c, `need ${bout.bid!.count}`, mid, g.pick + 62, 24, paper);
      return;
    }
    if (bout.phase !== "bid") return;
    if (bout.turn) {
      const dots = ".".repeat(1 + (Math.floor(this.now * 4) % 3));
      lettering(c, dots, mid, g.pick, 60, paper);
      return;
    }
    // Your choice: the count goes up and down, the face goes left and right.
    const at = bout.cursor[0],
      y = g.pick,
      bob = Math.sin(this.now * 6) * 3;
    shape(c, ink, 0, () => c.roundRect(mid - 134, y - 66, 268, 150, 20));
    this.call(at, mid, y, 70, gold);
    nudgeMark(c, mid - 72, y - 51 - bob * 0.6, 15, -Math.PI / 2, at.count < bout.total ? gold : "#5b628c");
    nudgeMark(c, mid - 72, y + 51 + bob * 0.6, 15, Math.PI / 2, bout.legal({ face: at.face, count: at.count - 1 }) ? gold : "#5b628c");
    nudgeMark(c, mid + 4, y + 2, 15, Math.PI);
    nudgeMark(c, mid + 104 + bob * 0.6, y + 2, 15, 0);
    say(c, `At least ${numbers[at.count] ?? at.count} ${at.face}${at.count > 1 ? "s" : ""}`, mid + (at.count ? 30 : 0), y + 58, 20, paper);
  }

  /** What each habit has meant so far. Only fills in when cups have been lifted. */
  private notebook() {
    const { pen: c } = this.stage,
      { bout, g } = this,
      [x, y] = g.notes,
      w = 198,
      h = 134;
    c.save();
    c.translate(x, y);
    c.rotate(-0.03);
    shape(c, "#f3e2b4", 4, () => c.roundRect(-w / 2, -h / 2, w, h, 8));
    shape(c, "#d9bf83", 0, () => c.rect(-w / 2 + 2, -h / 2 + 2, w - 4, 7));
    tells.forEach((t, i) => {
      const { lies, truths } = bout.notes[t],
        ty = -h / 2 + 26 + i * 29,
        live = bout.tell === t && bout.phase === "bid" && !bout.turn;
      if (live) shape(c, "#ffb648", 0, () => c.roundRect(-w / 2 + 5, ty - 14, w - 10, 28, 6));
      say(c, saying[t], -w / 2 + 14, ty, 20, ink, "left");
      // A cross for a lie, a tick for the truth: no legend needed.
      const marks = [...Array(Math.min(5, lies)).fill(red), ...Array(Math.min(5, truths)).fill(green)].slice(0, 4);
      c.lineWidth = 4.5;
      marks.forEach((m, k) => {
        const mx = w / 2 - 15 - k * 17;
        c.strokeStyle = m;
        c.beginPath();
        if (m === red) {
          c.moveTo(mx - 5, ty - 5);
          c.lineTo(mx + 5, ty + 5);
          c.moveTo(mx + 5, ty - 5);
          c.lineTo(mx - 5, ty + 5);
        } else {
          c.moveTo(mx - 6, ty);
          c.lineTo(mx - 1, ty + 5);
          c.lineTo(mx + 6, ty - 6);
        }
        c.stroke();
      });
    });
    c.restore();
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen,
      table = tavern(c, stage, this.cast, edge, "#2c6657", "#d9a441");
    this.person(0);
    this.person(1);
    table();
    this.notebook();
    this.row(0);
    this.row(1);
    this.talk();
    if (bout.phase === "bid" && !bout.turn) {
      const [x0, gap, size] = this.g.my;
      nudgeMark(c, x0 - gap * 0.5 - size * 0.32, this.g.dice, 13, 0, gold);
    }
    this.fx.draw(c);
  }
  hud(): Hud {
    const { left, phase, turn, clock, round, bid, stake } = this.bout;
    const side = (s: Side) => [{ label: "Dice left", value: left[s] / dice.each, tone: left[s] === 1 ? red : s ? "#4b9bf0" : "#ff6a4d", hot: left[s] <= stake }];
    let hint: string | undefined;
    if (phase === "bid" && !turn) {
      if (round === 1) hint = !bid ? "Skulls are wild. Press {A} to bid" : "Go higher ({A}), or call lie ({B})";
      else if (round === 2) hint = "Read their face";
      else if (stake > 1) hint = "Two dice at stake";
    }
    return { goal: 0, meters: [side(0), side(1)], middle: phase === "bid" ? String(Math.max(0, Math.ceil(clock))) : "", hint };
  }
}

export default kit<Bluff>({
  make: (o) => new Bluff(o),
  mind: (b, side, skill, temper, seed) => new BluffMind(b, side, skill, temper, seed),
  Scene: BluffScene,
});
