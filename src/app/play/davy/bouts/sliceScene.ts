import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, PropName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, blue, ease, gold, ink, lettering, mix, paper, poly, red, sat, shape } from "../core/stage";
import { Flying, Lane, ObjKind, Slice, SliceMind, Slicer, Volley, deck } from "./slice";
import { kit } from "./roster";

const floor = 430,
  tall = 184;
const yOf = (h: number) => floor - h;

const fishProps: readonly PropName[] = ["fishSilver", "fishBig", "fishGold"];
const propSize: Record<ObjKind, number> = {
  ball: 56,
  barrel: 68,
  crate: 72,
  fish: 76,
  keg: 74,
};

type Piece = {
  kind: ObjKind;
  variant: number;
  half: -1 | 1;
  face: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  age: number;
  life: number;
};

type SlashArc = {
  side: Side;
  x: number;
  y: number;
  heavy: boolean;
  lane: Lane;
  age: number;
  life: number;
  tone: string;
};

function propFor(kind: ObjKind, variant: number): PropName {
  if (kind === "fish") return fishProps[variant % fishProps.length];
  return kind;
}

export class SliceScene extends Scene<Slice> {
  private squash = [1, 1];
  private flash = [0, 0];
  private pieces: Piece[] = [];
  private slashes: SlashArc[] = [];
  private lightning = -9;
  private boltX = 400;

  focus() {
    // Portrait uses a slightly tighter width so fighters stay bold and readable at 390 px.
    const portrait = this.stage.w < this.stage.h;
    const w = portrait ? 730 : 820;
    return { x: deck.mid - w / 2, y: portrait ? floor - 322 : floor - 314, w, h: portrait ? 410 : 386 };
  }
  private get big() {
    return this.stage.w < this.stage.h ? 1.32 : 1;
  }
  spot(side: Side) {
    return { x: this.bout.men[side].x, y: floor - 105 };
  }

  private splitDebris(kind: ObjKind, variant: number, x: number, y: number, face: number, hard: boolean) {
    for (const half of [-1, 1] as const) {
      if (this.pieces.length > 36) this.pieces.shift();
      this.pieces.push({
        kind,
        variant,
        half,
        face: -face,
        x,
        y,
        vx: face * (hard ? 160 : 90) + (Math.random() - 0.5) * 90,
        vy: half * (hard ? 220 : 150) - 110,
        turn: (Math.random() - 0.5) * 0.5,
        spin: half * (hard ? 9 : 6),
        age: 0,
        life: hard ? 0.52 : 0.44,
      });
    }
  }

  private materialFx(kind: ObjKind, x: number, y: number, face: number, power: number) {
    const { fx, sound } = this;
    const toward = face > 0 ? 0 : Math.PI;
    if (kind === "ball") {
      sound.play("clash", 0.55 + 0.35 * power, 1.05);
      fx.shards(x, y, 7, 360, gold, ink, toward, 1.9);
    } else if (kind === "fish") {
      sound.play("splash", 0.5 + 0.3 * power, 1.15);
      fx.drops(x, y, 7, 290);
    } else {
      sound.play("wood", 0.65 + 0.3 * power, 0.95 + 0.2 * power);
      fx.shards(x, y, 7, 320, "#c88242", ink, toward, 2.0);
    }
  }

  private parseKind(text?: string): [ObjKind, number] {
    if (!text) return ["barrel", 0];
    const [k, v] = text.split(":");
    return [(k as ObjKind) || "barrel", Number(v) || 0];
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this;
    const s = c.side ?? 0;
    const f = bout.men[s];
    const x = c.x ?? f.x;
    const at = yOf(c.y ?? 100);
    const p = c.power ?? 0.5;

    switch (c.kind) {
      case "swing": {
        const lane = (c.text as Lane) || "high";
        sound.play("swing", 0.55, lane === "high" ? 1.15 : 0.86);
        this.squash[s] = lane === "high" ? 1.09 : 0.86;
        this.slashes.push({
          side: s,
          x: f.x + f.face * 58,
          y: yOf(deck.laneH[lane]),
          heavy: false,
          lane,
          age: 0,
          life: 0.14,
          tone: s ? "#9beaff" : paper,
        });
        break;
      }
      case "charge":
        sound.play("charge", 0.45);
        this.squash[s] = 0.88;
        break;
      case "armed":
        sound.play("ready", 0.7);
        fx.star(f.x - f.face * 18, floor - 135, 34, paper, gold);
        break;
      case "heave":
        sound.play("heave", 0.9);
        this.squash[s] = 1.14;
        fx.puff(f.x, floor, 5, 13, 130);
        this.slashes.push({
          side: s,
          x: f.x + f.face * 92,
          y: floor - 104,
          heavy: true,
          lane: "high",
          age: 0,
          life: 0.2,
          tone: gold,
        });
        break;
      case "cut": {
        const [kind, variant] = this.parseKind(c.text);
        this.materialFx(kind, x, at, f.face, 0.35);
        this.splitDebris(kind, variant, x, at, f.face, false);
        fx.star(x, at, 30, paper, "#9fdcff");
        fx.slash(x, at, 62, f.face * -0.4);
        stage.shake(0.12);
        break;
      }
      case "heavyCut": {
        const [kind, variant] = this.parseKind(c.text);
        this.materialFx(kind, x, at, f.face, 0.7);
        this.splitDebris(kind, variant, x, at, f.face, true);
        fx.star(x, at, 48, paper, gold);
        fx.slash(x, at, 92, f.face * -0.65, paper, gold);
        stage.shake(0.24);
        break;
      }
      case "perfect":
      case "counter": {
        const [kind, variant] = this.parseKind(c.text);
        const isCounter = c.kind === "counter";
        this.materialFx(kind, x, at, f.face, 0.8);
        sound.play("parry", 0.75, isCounter ? 1.2 : 1.0);
        this.splitDebris(kind, variant, x, at, f.face, true);
        fx.star(x, at, isCounter ? 66 : 54, paper, gold);
        fx.ring(x, at, isCounter ? 84 : 68, s ? "#9beaff" : gold);
        fx.slash(x, at, 88, f.face * -0.5, paper, gold);
        fx.word(isCounter ? "COUNTER!" : "PERFECT!", x, at - 86, (isCounter ? 36 : 31) * this.big, isCounter ? "#9beaff" : gold, 0.66);
        stage.shake(isCounter ? 0.32 : 0.22);
        stage.kick(0.025);
        if (isCounter && this.lightning < -1.1) {
          this.lightning = 0.11;
          this.boltX = x;
        }
        break;
      }
      case "cleave": {
        const [kind, variant] = this.parseKind(c.text);
        this.materialFx(kind, x, at, f.face, 1);
        sound.play("slam", 0.85);
        this.splitDebris(kind, variant, x, at, f.face, true);
        this.impact("heavy", x, at);
        fx.word("CLEAVE!", x, at - 92, 38 * this.big, gold, 0.72);
        if (this.lightning < -1.1) {
          this.lightning = 0.12;
          this.boltX = x;
        }
        break;
      }
      case "sentArrive":
        sound.play("tick", 0.45, 1.35);
        fx.ring(x, at, 44, s ? gold : "#9beaff");
        break;
      case "pass":
        sound.play("tick", 0.3, 1.25);
        fx.puff(f.x - f.face * 24, at, 3, 9, 70, "#b8c7de", "#6b7ea0");
        break;
      case "deflect":
        sound.play("thud", 0.35, 1.2);
        fx.puff(x, at, 4, 11, 110);
        break;
      case "hurt": {
        sound.play("hit", 0.8);
        sound.play("gasp", 0.55);
        this.impact(p >= 1 ? "final" : "light", x, at);
        this.flash[s] = 0.09;
        this.squash[s] = 1.15;
        fx.shards(f.x, floor - 110, 7, 240, red, ink);
        break;
      }
      case "boom": {
        sound.play("boom", 0.95);
        sound.play("bad", 0.6);
        this.impact(p >= 1 ? "final" : "heavy", x, at);
        fx.star(x, at, 96, "#ffe9a0", "#ff7a2b");
        fx.puff(x, at, 9, 24, 220, "#6b6280", "#3a3352");
        fx.shards(x, at, 12, 460, "#c88242", ink);
        fx.word("BOOM!", x, at - 92, 38 * this.big, red, 0.76);
        this.flash[s] = 0.11;
        this.squash[s] = 1.18;
        fx.shards(f.x, floor - 110, 9, 280, red, ink);
        break;
      }
      case "sudden":
        sound.play("warn", 0.9);
        sound.play("cannon", 0.75);
        fx.word("SUDDEN GALE!", deck.mid, floor - 235, 44 * this.big, red, 1.2);
        this.lightning = 0.14;
        this.boltX = deck.mid;
        break;
      case "finish":
        sound.play("cheer", 1);
        if (c.text) fx.word(c.text, deck.mid, floor - 220, 56 * this.big, gold, 1.0);
        else {
          this.impact("final", x, floor - 120);
          fx.confetti(x, floor - 140, 26);
        }
        break;
    }
  }

  step(dt: number) {
    super.step(dt);
    this.sound.heat = mix(0.22, 1, this.bout.heat);
    this.lightning -= dt;
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 13, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
    }
    for (const pc of this.pieces) {
      pc.age += dt;
      pc.x += pc.vx * dt;
      pc.y += pc.vy * dt;
      pc.vy += 860 * dt;
      pc.turn += pc.spin * dt;
    }
    this.pieces = this.pieces.filter((pc) => pc.age < pc.life);

    for (const sl of this.slashes) sl.age += dt;
    this.slashes = this.slashes.filter((sl) => sl.age < sl.life);
  }

  private drawLightning(c: Pen) {
    const { stage } = this;
    c.fillStyle = "#121a3e";
    c.fillRect(stage.left, stage.top, stage.right - stage.left, stage.bottom - stage.top);
    const bx = this.boltX;
    const pts: [number, number][] = [
      [bx + 42, stage.top],
      [bx - 24, floor - 250],
      [bx + 18, floor - 235],
      [bx - 36, floor - 120],
      [bx + 8, floor - 110],
      [bx - 22, floor + 10],
      [bx + 24, floor - 115],
      [bx - 8, floor - 125],
      [bx + 44, floor - 245],
      [bx + 2, floor - 258],
      [bx + 68, stage.top],
    ];
    shape(c, "#8ff0ff", 4, () => poly(c, pts));
    shape(c, paper, 0, () => poly(c, pts.map(([px, py]) => [px + 4, py])));
  }

  private drawRain(c: Pen) {
    if (this.stage.calm) return;
    const { stage, now } = this;
    const w = stage.right - stage.left;
    const h = stage.bottom - stage.top;
    const count = 26 + Math.floor(this.bout.heat * 18);
    c.lineCap = "round";
    c.lineWidth = 2;
    c.strokeStyle = "#8eb8e0";
    c.beginPath();
    for (let i = 0; i < count; i++) {
      const seed = (i * 197.3) % 1;
      const speed = 640 + (i % 5) * 90 + this.bout.heat * 180;
      const rx = stage.left + (((i * 73.1 + now * 240) % w) + w) % w;
      const ry = stage.top + (((seed * h + now * speed) % h) + h) % h;
      const len = 18 + (i % 4) * 7;
      c.moveTo(rx, ry);
      c.lineTo(rx - len * 0.36, ry + len);
    }
    c.stroke();
  }

  /** Illustrated foreground deck planks below the storm plate so tall portrait screens stay rich. */
  private drawForegroundDeck(c: Pen) {
    const { stage } = this;
    const topY = floor + 22;
    if (stage.bottom <= topY) return;
    const left = stage.left;
    const width = stage.right - stage.left;
    const plankH = 34;

    c.fillStyle = "#52352d";
    c.fillRect(left, topY, width, stage.bottom - topY);

    let row = 0;
    for (let y = topY; y < stage.bottom; y += plankH, row++) {
      // Alternating subtle flat plank tones + crisp ink seam.
      c.fillStyle = row % 2 === 0 ? "#5a3b31" : "#4b3029";
      c.fillRect(left, y, width, plankH);
      c.fillStyle = "#261822";
      c.fillRect(left, y, width, 3);
      // Staggered vertical plank joints + nail dots.
      const offset = (row % 3) * 78;
      for (let x = Math.floor((left - offset) / 210) * 210 + offset; x < stage.right; x += 210) {
        c.fillStyle = "#261822";
        c.fillRect(x, y, 3, plankH);
        c.fillStyle = "#31202b";
        c.fillRect(x - 10, y + 9, 4, 4);
        c.fillRect(x - 10, y + plankH - 11, 4, 4);
        c.fillRect(x + 9, y + 9, 4, 4);
        c.fillRect(x + 9, y + plankH - 11, 4, 4);
      }
    }

    // Two flat cel rainwater puddles on the lower deck planks (matching storm.webp style).
    shape(c, "#46658c", 3, () => c.ellipse(200, floor + 108, 72, 14, 0, 0, 7));
    shape(c, "#7095bd", 0, () => c.ellipse(186, floor + 104, 34, 5, 0, 0, 7));
    shape(c, "#46658c", 3, () => c.ellipse(610, floor + 148, 86, 15, 0, 0, 7));
    shape(c, "#7095bd", 0, () => c.ellipse(594, floor + 144, 40, 5, 0, 0, 7));
  }

  private drawDeckGuides(c: Pen) {
    const { bout } = this;
    // Chalk divider between the two halves of the storm deck.
    shape(c, "#ffe9b8", 2.5, () => c.roundRect(deck.mid - 4, floor + 4, 8, 54, 3));

    // Subtle wind-lane guides showing the two slice heights cleanly.
    c.lineWidth = 2.5;
    c.strokeStyle = "#7a9cc4";
    c.setLineDash([12, 18]);
    for (const lane of ["high", "low"] as const) {
      const ly = yOf(deck.laneH[lane]);
      c.beginPath();
      c.moveTo(this.stage.left, ly);
      c.lineTo(deck.stance[0] - 88, ly);
      c.moveTo(deck.stance[1] + 88, ly);
      c.lineTo(this.stage.right, ly);
      c.stroke();
    }
    c.setLineDash([]);

    // Player's two strike gates clearly in front of the fighter: warm gold on cut, red X on lit keg!
    const p = bout.men[0];
    const reach = bout.reachOf(0, false);
    for (const lane of ["high", "low"] as const) {
      const ly = yOf(deck.laneH[lane]);
      const inZone = bout.items.filter(
        (it) => it.alive && !it.passed && it.side === 0 && it.lane === lane && bout.ahead(p, it.x) > 4 && bout.ahead(p, it.x) <= reach,
      );
      const hasKeg = inZone.some((it) => it.kind === "keg");
      const hasCut = inZone.some((it) => it.kind !== "keg");
      const inPerfect = inZone.some((it) => it.kind !== "keg" && bout.ahead(p, it.x) <= bout.perfectSpan(0, it.speed));

      // Gate sits cleanly at ahead = 64 in front of the player, well clear of their weapon/body.
      const gateX = p.x - 64;
      const r = 30;
      const hot = hasCut || hasKeg;
      const stroke = hasKeg ? red : inPerfect ? gold : hasCut ? "#ffe999" : "#cde3ff";
      const wOuter = inPerfect ? 15 : hot ? 10 : 7;
      const wInner = inPerfect ? 9 : hot ? 6 : 3.5;

      c.setLineDash(hot ? [] : [6, 8]);
      for (const [w, tone] of [[wOuter, ink], [wInner, stroke]] as const) {
        c.beginPath();
        c.arc(gateX + 16, ly, r, Math.PI * 0.68, Math.PI * 1.32);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
      c.setLineDash([]);

      // Bold gold diamond flash on the strike gate when an object hits the perfect sweet spot.
      if (inPerfect && !hasKeg) {
        const dx = gateX - 14;
        shape(c, gold, 3, () => poly(c, [[dx, ly - 12], [dx + 10, ly], [dx, ly + 12], [dx - 10, ly]]));
        shape(c, paper, 0, () => poly(c, [[dx, ly - 6], [dx + 5, ly], [dx, ly + 6], [dx - 5, ly]]));
      }

      // When a lit keg enters the zone, draw a crisp red X right on the gate so "do not cut" reads instantly.
      if (hasKeg) {
        for (const [w, tone] of [[9, ink], [4.5, red]] as const) {
          c.beginPath();
          c.moveTo(gateX - 18, ly - 14);
          c.lineTo(gateX + 4, ly + 14);
          c.moveTo(gateX + 4, ly - 14);
          c.lineTo(gateX - 18, ly + 14);
          c.lineWidth = w;
          c.strokeStyle = tone;
          c.stroke();
        }
      }

      // Compact lane button badge (key letter on keyboard/pad, colored dot on touch) pinned near the left rail.
      const bx = gateX - 58;
      const isTouch = this.stage.names.a === "Red";
      const badgeTone = lane === "high" ? red : blue;
      if (isTouch) {
        shape(c, badgeTone, 3, () => c.arc(bx, ly, 11, 0, 7));
        shape(c, paper, 0, () => c.arc(bx - 3, ly - 3, 3.5, 0, 7));
      } else {
        shape(c, badgeTone, 3, () => c.roundRect(bx - 13, ly - 13, 26, 26, 7));
        lettering(c, lane === "high" ? this.stage.names.a : this.stage.names.b, bx, ly + 1, 17, paper, { rim: 0.14 });
      }
    }

    // Highlight tight cross-lane cuttable clusters with a gold link bar to telegraph Heavy Sweep (CLEAVE!).
    const incoming = bout.items
      .filter((it) => it.alive && !it.passed && it.side === 0 && it.kind !== "keg" && bout.ahead(p, it.x) > 30 && bout.ahead(p, it.x) < deck.sight)
      .sort((a, b) => bout.ahead(p, a.x) - bout.ahead(p, b.x));
    for (let i = 0; i < incoming.length - 1; i++) {
      const a = incoming[i],
        b = incoming[i + 1];
      if (a.lane === b.lane) continue;
      if (Math.abs(a.x - b.x) > 105) continue;
      const kegBetween = bout.items.some(
        (k) => k.alive && !k.passed && k.side === 0 && k.kind === "keg" && Math.abs(k.x - (a.x + b.x) / 2) < 120,
      );
      if (kegBetween) continue;
      const ay = yOf(deck.laneH[a.lane]),
        by = yOf(deck.laneH[b.lane]);
      for (const [w, tone] of [[9, ink], [4.5, gold]] as const) {
        c.beginPath();
        c.moveTo(a.x, ay);
        c.lineTo(b.x, by);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
      break;
    }

    // Brief lane labels after FIGHT! clears so a new player maps High and Low cleanly.
    if (bout.time > 0.65 && bout.time < 4.5) {
      const k = bout.time > 3.8 ? sat((4.5 - bout.time) / 0.7) : 1;
      const sz = 21 * this.big * k;
      if (sz > 4) {
        lettering(c, "HIGH", 136, yOf(deck.laneH.high) - 44, sz, paper);
        lettering(c, "LOW", 136, yOf(deck.laneH.low) - 44, sz, paper);
      }
    }
  }

  private cel(f: Slicer, s: Side): CelName {
    const { bout } = this;
    switch (f.act) {
      case "wind": return "windup";
      case "charge": return "coil";
      case "cut": return "strike";
      case "heavy": return f.t < deck.heavy.live * 0.72 ? "strike" : "follow";
      case "rest":
        // Heavy recovery shows a deep winded follow-through / crouch so the gap is unmistakable.
        return f.hold > 0.3 ? (f.t < 0.22 ? "follow" : "crouch") : "follow";
      case "hurt": return "hurt";
      case "down": return f.t < 0.2 ? "hurt" : "down";
      case "win": return "win";
      default: {
        // Anticipation coil when an incoming cuttable object is close.
        const close = bout.items.some(
          (it) => it.alive && !it.passed && it.side === s && it.kind !== "keg" && bout.ahead(f, it.x) < 165,
        );
        if (close) return "coil";
        return Cast.loop(idleLoop, this.now + s * 0.45, 5.5);
      }
    }
  }

  private drawFighter(s: Side) {
    const c = this.stage.pen;
    const f = this.bout.men[s];
    let x = f.x;
    let y = floor;
    let turn = 0;
    let sy = 1;

    if (this.bout.freeze > 0 && (f.act === "hurt" || f.act === "down")) {
      x += Math.sin(this.now * 130) * 6 * sat(this.bout.freeze / 0.1);
    }

    if (f.act === "charge") {
      const k = sat((f.t - deck.wind.hold) / (deck.heavy.arm - deck.wind.hold));
      x += Math.sin(this.now * 78) * 2.5 * k - f.face * 8 * k;
      sy = 1 - 0.08 * k;
    } else if (f.act === "cut") {
      x += f.face * 10;
      if (f.lane === "high") turn = f.face * -0.09;
      else sy = 0.85;
    } else if (f.act === "heavy") {
      x += f.face * 20;
      turn = f.face * 0.07;
      sy = 0.94;
    } else if (f.act === "rest" && f.hold > 0.3) {
      x += f.face * 10;
      sy = 0.92;
      turn = f.face * 0.06;
    } else if (f.act === "hurt") {
      const k = sat(f.t / f.hold);
      x -= f.face * Math.sin(k * Math.PI) * 26;
      y -= Math.sin(k * Math.PI) * 26;
      turn = -f.face * Math.sin(k * Math.PI) * 0.22;
    } else if (f.act === "down" && f.t < 0.22) {
      const k = f.t / 0.22;
      y -= Math.sin(k * Math.PI) * 58;
      turn = -f.face * k * 1.1;
    } else if (f.act === "win") {
      y -= Math.abs(Math.sin(f.t * 8)) * 18 * sat(1.4 - f.t);
    }

    const h = this.squash[s] * sy;
    shape(c, "#0c10244d", 0, () => c.ellipse(x, floor + 3, 48 - (floor - y) * 0.22, 9, 0, 0, 7));

    // Heavy charge ring around the coiled pirate: fills up and turns bright gold when armed!
    if (f.act === "charge") {
      const k = sat((f.t - deck.wind.hold) / (deck.heavy.arm - deck.wind.hold));
      const rx = f.x - f.face * 12;
      const ry = floor - 116;
      for (const [w, tone, arc] of [
        [10, ink, 1],
        [5, "#36466e", 1],
        [5, f.armed ? gold : "#8ff0ff", k],
      ] as const) {
        c.beginPath();
        c.arc(rx, ry, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * arc);
        c.lineWidth = w;
        c.strokeStyle = tone;
        c.stroke();
      }
    }

    this.cast.draw(c, this.players[s], this.cel(f, s), x, y, tall, { sword: true,
      face: f.face,
      sx: 1 / h,
      sy: h,
      turn,
      tone: this.flash[s] > 0 ? paper : undefined,
    });

    // Sweat drop / recovery tell during the long heavy cut gap.
    if (f.act === "rest" && f.hold > 0.3 && f.t < f.hold - 0.06) {
      const dropY = floor - 172 + (f.t / f.hold) * 26;
      const dropX = f.x - f.face * 24;
      shape(c, "#8ff0ff", 2.5, () => {
        c.moveTo(dropX, dropY - 10);
        c.quadraticCurveTo(dropX + 9, dropY + 4, dropX, dropY + 10);
        c.quadraticCurveTo(dropX - 9, dropY + 4, dropX, dropY - 10);
      });
    }
  }

  private drawSlashes(c: Pen) {
    for (const sl of this.slashes) {
      const left = 1 - sat(sl.age / sl.life);
      const face = this.bout.men[sl.side].face;
      c.save();
      c.translate(sl.x, sl.y);
      c.scale(face, 1);
      if (sl.heavy) {
        // Giant sweeping anime crescent covering both high and low lanes.
        const r = 114;
        const thick = 34 * left;
        for (const [grow, fill, line] of [
          [1, gold, 4],
          [0.52, paper, 0],
        ] as const) {
          shape(c, fill, line, () => {
            c.arc(-30, 0, r, -1.12, 1.12);
            c.arc(-30 - thick * grow, 0, r * 0.94, 1.05, -1.05, true);
            c.closePath();
          });
        }
      } else {
        // Snappy single-lane crescent cut.
        const r = 64;
        const thick = 20 * left;
        const tilt = sl.lane === "high" ? -0.18 : 0.22;
        c.rotate(tilt);
        for (const [grow, fill, line] of [
          [1, sl.tone, 3.5],
          [0.48, paper, 0],
        ] as const) {
          shape(c, fill, line, () => {
            c.arc(-18, 0, r, -0.92, 0.92);
            c.arc(-18 - thick * grow, 0, r * 0.9, 0.85, -0.85, true);
            c.closePath();
          });
        }
      }
      c.restore();
    }
  }

  /** Draws one clipped half (-1 = upper, +1 = lower) of a prop so slicing actually splits the art. */
  private drawHalfProp(c: Pen, kind: ObjKind, variant: number, x: number, y: number, size: number, half: -1 | 1, face: number, turn: number) {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.beginPath();
    if (half < 0) c.rect(-size, -size, size * 2, size);
    else c.rect(-size, 0, size * 2, size);
    c.clip();
    this.cast.prop(c, propFor(kind, variant), 0, 0, size, { face });
    c.restore();
  }

  private drawItem(c: Pen, it: Flying) {
    const f = this.bout.men[it.side];
    const d = this.bout.ahead(f, it.x);
    // Passed kegs dip cleanly behind the railing as they exit.
    const drop = it.passed ? Math.max(0, -d - 8) * 1.1 : 0;
    const x = it.x;
    const y = yOf(deck.laneH[it.lane]) + drop;
    const size = propSize[it.kind];
    const movingRight = it.side === 0;
    const dir = movingRight ? 1 : -1;

    // Contact shadow on the deck below.
    if (!it.passed) {
      const shR = it.lane === "low" ? 26 : 18;
      shape(c, "#0c10244d", 0, () => c.ellipse(x, floor + 4, shR, 6, 0, 0, 7));
    }

    // Lit keg: bold unmistakable danger ring + spitting fuse sparks!
    if (it.kind === "keg" && !it.passed) {
      const pulse = 36 + Math.sin(this.now * 18 + it.id) * 4;
      c.lineWidth = 5;
      c.strokeStyle = ink;
      c.beginPath();
      c.arc(x, y, pulse, 0, 7);
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = red;
      c.setLineDash([10, 7]);
      c.beginPath();
      c.arc(x, y, pulse, this.now * 3, this.now * 3 + Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
    }

    // Sent halves from the rival: bright team speed trail + two parted halves!
    if (it.sent) {
      const trailTone = it.side === 0 ? "#48b6ff" : red;
      const coreTone = it.side === 0 ? "#c9f4ff" : gold;
      const tailLen = 82;
      const baseX = x - dir * 10;
      shape(c, trailTone, 3, () =>
        poly(c, [
          [baseX, y - 16],
          [baseX - dir * tailLen, y],
          [baseX, y + 16],
        ]),
      );
      shape(c, coreTone, 0, () =>
        poly(c, [
          [baseX - dir * 4, y - 8],
          [baseX - dir * (tailLen * 0.68), y],
          [baseX - dir * 4, y + 8],
        ]),
      );
      const spin = this.now * 11 * dir + it.id;
      const gap = 7;
      const nx = -Math.sin(spin) * gap;
      const ny = Math.cos(spin) * gap;
      this.drawHalfProp(c, it.kind, it.variant, x - nx, y - ny, size * 0.94, -1, dir, spin);
      this.drawHalfProp(c, it.kind, it.variant, x + nx, y + ny, size * 0.94, 1, dir, spin);
      // Gleaming cut seam between the two racing halves.
      c.lineWidth = 4;
      c.strokeStyle = paper;
      c.beginPath();
      c.moveTo(x - Math.cos(spin) * 24, y - Math.sin(spin) * 24);
      c.lineTo(x + Math.cos(spin) * 24, y + Math.sin(spin) * 24);
      c.stroke();
      return;
    }

    // Standard incoming stream object.
    let turn = 0;
    if (it.kind === "ball") turn = this.now * 9 * dir + it.id;
    else if (it.kind === "barrel") turn = this.now * 5.2 * dir + it.id;
    else if (it.kind === "crate") turn = Math.sin(this.now * 6 + it.id) * 0.14;
    else if (it.kind === "fish") turn = Math.sin(this.now * 10 + it.id) * 0.1;
    else if (it.kind === "keg") turn = Math.sin(this.now * 8 + it.id) * 0.12;

    // Crisp wind streak behind fast cannonballs and fish.
    if (it.kind === "ball" || it.kind === "fish") {
      shape(c, paper, 0, () =>
        poly(c, [
          [x - dir * 18, y - 5],
          [x - dir * 56, y],
          [x - dir * 18, y + 5],
        ]),
      );
    }

    const face = it.kind === "fish" ? dir : 1;
    this.cast.prop(c, propFor(it.kind, it.variant), x, y, size, { face, turn });

    // Extra crisp cel sparks spitting from a lit keg's fuse!
    if (it.kind === "keg" && !it.passed) {
      const fx = x + 6;
      const fy = y - size * 0.44;
      for (let i = 0; i < 3; i++) {
        const phase = (this.now * 9 + i * 0.33 + it.id) % 1;
        const ang = -Math.PI / 2 + Math.sin(i * 2.4 + it.id) * 1.1;
        const sx = fx + Math.cos(ang) * phase * 22;
        const sy = fy + Math.sin(ang) * phase * 22;
        const sr = 5.5 * (1 - phase);
        if (sr > 1) shape(c, i % 2 ? gold : red, 1.5, () => c.arc(sx, sy, sr, 0, 7));
      }
    }
  }

  private drawVolley(c: Pen, v: Volley) {
    const k = sat(v.t / v.duration);
    const foe = this.bout.men[v.to];
    const endX = foe.x + foe.face * (deck.sight - 8);
    const endY = yOf(deck.laneH[v.lane]);
    const startY = yOf(v.startH);
    const peakLift = 165;

    const posAt = (u: number) => ({
      x: mix(v.startX, endX, u),
      y: mix(startY, endY, u) - Math.sin(u * Math.PI) * peakLift,
    });

    const cur = posAt(k);
    const tone = v.from === 0 ? gold : "#62c7ff";
    const edgeTone = v.from === 0 ? red : blue;

    // Tapered cel ribbon arcing across the storm sky so both players track the counter-attack.
    const steps = 8;
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const u = Math.max(0, k - (1 - i / steps) * 0.32);
      const p = posAt(u);
      const q = posAt(Math.min(1, u + 0.02));
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const r = 13 * (i / steps);
      left.push([p.x - (dy / d) * r, p.y + (dx / d) * r]);
      right.unshift([p.x + (dy / d) * r, p.y - (dx / d) * r]);
    }
    shape(c, edgeTone, 3, () => poly(c, [...left, ...right]));

    const spin = this.now * 14 * (v.from ? -1 : 1) + v.id;
    const size = propSize[v.kind] * 0.78;
    const nx = -Math.sin(spin) * 5;
    const ny = Math.cos(spin) * 5;
    this.drawHalfProp(c, v.kind, v.variant, cur.x - nx, cur.y - ny, size, -1, 1, spin);
    this.drawHalfProp(c, v.kind, v.variant, cur.x + nx, cur.y + ny, size, 1, 1, spin);
    shape(c, tone, 2, () => c.arc(cur.x, cur.y, 7, 0, 7));
  }

  private drawPieces(c: Pen) {
    for (const pc of this.pieces) {
      const k = 1 - sat(pc.age / pc.life);
      const sz = propSize[pc.kind] * k;
      if (sz < 4) continue;
      this.drawHalfProp(c, pc.kind, pc.variant, pc.x, pc.y, sz, pc.half, pc.face, pc.turn);
    }
  }

  draw() {
    const { stage, bout } = this;
    const c = stage.pen;

    if (this.lightning > 0 && !stage.calm) {
      this.drawLightning(c);
      c.fillStyle = "#2d3b59";
      c.fillRect(stage.left, floor + 10, stage.right - stage.left, stage.bottom - floor);
    } else {
      backdrop(c, stage, this.cast, "storm", floor + 18, 1380, deck.mid, 0.85);
      this.drawForegroundDeck(c);
    }

    this.drawRain(c);
    this.drawDeckGuides(c);

    // Passed kegs draw behind fighters as they sail off the deck.
    for (const it of bout.items) if (it.passed) this.drawItem(c, it);

    // Fighters stand back-to-back as the stars of the storm deck.
    this.drawFighter(1);
    this.drawFighter(0);
    this.drawSlashes(c);

    // Active incoming objects, flying sky volleys, and freshly cut debris.
    for (const it of bout.items) if (!it.passed) this.drawItem(c, it);
    for (const v of bout.volleys) this.drawVolley(c, v);
    this.drawPieces(c);
    this.fx.draw(c);
  }

  hud(): Hud {
    const { bout } = this;
    const side = (f: Slicer) => [
      { label: "Hearts", value: f.hearts / deck.hearts, tone: f.hearts <= 2 ? red : "#ff5a6e", hot: f.hearts <= 2 },
    ];
    let hint: string | undefined;
    const p = bout.men[0];
    const kegSoon =
      bout.time < 16 &&
      bout.items.some((it) => it.alive && !it.passed && it.side === 0 && it.kind === "keg" && bout.ahead(p, it.x) < 280);
    if (bout.sudden) hint = "Sudden gale! Next hit wins.";
    else if (kegSoon) hint = "Let the lit keg pass!";
    else if (bout.time < 4.5) hint = "Press {A} high, {B} low. Hold to sweep both.";

    return {
      goal: 0,
      meters: [side(bout.men[0]), side(bout.men[1])],
      middle: bout.sudden ? "!" : String(Math.ceil(bout.clock)),
      hint,
    };
  }
}

export default kit<Slice>({
  make: (o) => new Slice(o),
  mind: (b, side, skill, temper, seed) => new SliceMind(b, side, skill, temper, seed),
  Scene: SliceScene,
});
