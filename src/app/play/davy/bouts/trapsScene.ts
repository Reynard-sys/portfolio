import type { Cue, Side } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop, runLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, blue, ease, gold, ink, lettering, mix, paper, poly, red, sat, shape } from "../core/stage";
import { kit } from "./roster";
import { Traps, TrapsMind, Walker, colOf, deck, rowOf, trappable, trapsIn } from "./traps";

const CW = 80,
  CH = 54,
  thick = 14,
  wide = deck.cols * CW,
  deep = deck.rows * CH;

const wood = ["#c98a55", "#be7f4b"] as const;
const woodDark = "#8c5733";
const trodFill = ["#f3dca8", "#ebd098"] as const;
const solidFill = "#e3c987";
const endRed = "#b85042";
const endBlue = "#3b79b8";
const charFill = "#463a47";
const safeGreen = "#35c46b";
const warnOrange = "#ff8c24";

const cellX = (cell: number) => (colOf(cell) - (deck.cols - 1) / 2) * CW;
const cellY = (cell: number) => (rowOf(cell) + 0.5) * CH;
const hash = (n: number) => {
  const s = Math.sin(n * 73.17) * 43758.5453;
  return s - Math.floor(s);
};
const countColor = (n: number) => (n === 0 ? "#4e8c68" : n === 1 ? gold : n === 2 ? warnOrange : red);

export class TrapsScene extends Scene<Traps> {
  private squash = [1, 1];
  private flash = [0, 0];
  private stride = [0, 0];
  private tapCount = [-1, -1];
  private landedBlown = [false, false];
  /** Pop-in animation timestamps for freshly revealed/placed plank marks. */
  private pop = new Map<number, number>();
  private shipRoll = 0;

  private get tall() {
    return this.stage.h > this.stage.w ? 154 : 140;
  }

  focus() {
    const portrait = this.stage.h > this.stage.w,
      shortLand = !portrait && this.stage.h < 460;
    // Short landscape phones overlay two buttons on the bottom-right and a stick on the bottom-left: keep the deck completely clear of both.
    const w = shortLand ? wide + 60 : portrait ? wide + 48 : wide + 96;
    const shiftX = 0;
    const top = portrait ? -148 : -156;
    return {
      x: -w / 2 + shiftX,
      y: top,
      w,
      h: deep - top + 36,
    };
  }

  spot(side: Side) {
    const p = this.place(this.bout.men[side]);
    return { x: Math.max(-wide * 0.34, Math.min(wide * 0.34, p.x)), y: Math.max(-24, Math.min(deep - 50, p.y - 74)) };
  }

  private place(m: Walker) {
    if (m.act === "hop") {
      const k = sat(m.t / Math.max(0.01, m.pace)),
        lift = Math.sin(k * Math.PI) * 28;
      return {
        x: mix(cellX(m.from), cellX(m.cell), k),
        y: mix(cellY(m.from), cellY(m.cell), k) + 12,
        lift,
        k,
      };
    }
    if (m.act === "blown") {
      const flight = 0.44,
        k = sat(m.t / flight),
        lift = k < 1 ? Math.sin(k * Math.PI) * 145 : 0;
      return {
        x: mix(cellX(m.from), cellX(m.cell), k),
        y: mix(cellY(m.from), cellY(m.cell), k) + 12,
        lift,
        k,
      };
    }
    return { x: cellX(m.cell), y: cellY(m.cell) + 12, lift: 0, k: 1 };
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this,
      s = c.side ?? 0,
      cell = c.x ?? 0,
      x = cellX(cell),
      y = cellY(cell);
    switch (c.kind) {
      case "place":
        this.pop.clear();
        this.landedBlown = [false, false];
        if (bout.round > 1) {
          sound.play("count", 0.7);
          fx.word("ROUND " + bout.round, 0, deep * 0.45, 54, gold, 0.9);
        }
        break;
      case "tick":
      case "aim":
        sound.play("tick", 0.35, c.kind === "aim" ? 1.15 : 1);
        break;
      case "set":
        if (!s) {
          this.pop.set(cell, this.now);
          sound.play("wood", 0.65, 0.92);
          sound.play("pick", 0.45, 1.05);
          fx.puff(x, y, 4, 9, 75, "#ffe8b6", "#c98a55");
          this.squash[0] = 0.9;
        } else {
          this.squash[1] = 0.94;
        }
        break;
      case "lift":
        if (!s) {
          sound.play("wood", 0.4, 1.25);
          this.squash[0] = 1.06;
        }
        break;
      case "cross":
        sound.play("whistle", 0.7);
        this.pop.set(bout.men[0].cell, this.now);
        fx.word("CROSS!", 0, deep * 0.45, 58, gold, 0.85);
        break;
      case "hop":
        sound.play("step", 0.5, s ? 0.9 : 1.1);
        this.squash[s] = 1.1;
        break;
      case "land": {
        this.squash[s] = 0.84;
        if (c.power && !s) {
          this.pop.set(cell, this.now);
          const n = bout.reading(cell, 0);
          sound.play("wood", 0.55, 0.85 + n * 0.14);
          if (n >= 2) sound.play("warn", 0.3, 0.95);
        } else {
          sound.play("wood", 0.3, s ? 0.85 : 1);
        }
        fx.puff(x, y + 10, 3, 8, 70, "#ffe8b6", "#c98a55");
        break;
      }
      case "test":
        sound.play("tick", 0.5, 0.8);
        this.tapCount[s] = -1;
        break;
      case "solid":
        this.pop.set(cell, this.now);
        sound.play("coin", 0.55, 0.95);
        if (!s) fx.word("SAFE", x, y - 22, 24, safeGreen, 0.55);
        fx.puff(x, y, 3, 8, 65, "#d8ffd9", safeGreen);
        break;
      case "found": {
        this.pop.set(cell, this.now);
        sound.play("clash", 0.75, 1.15);
        sound.play("ready", 0.75);
        this.impact("light", x, y - 8);
        fx.shards(x, y - 4, 8, 280, s ? blue : red, ink);
        fx.word("DISARMED!", x, y - 34, 30, gold, 0.8);
        break;
      }
      case "loose":
        this.pop.set(cell, this.now);
        this.shipRoll = 0.45;
        sound.play("crack", 0.6, 0.9);
        fx.puff(x, y, 5, 10, 85, paper, "#d1a872");
        fx.word("LOOSE!", x, y - 28, 24, gold, 0.7);
        stage.shake(0.18);
        break;
      case "blast":
        this.pop.set(cell, this.now);
        this.landedBlown[s] = false;
        sound.play("boom", 1);
        sound.play("gasp", 0.7);
        this.impact("heavy", x, y - 16);
        fx.puff(x, y - 8, 10, 16, 170, paper, "#665c6b");
        fx.shards(x, y - 10, 14, 420, wood[0], ink);
        fx.word("BOOM!", x, y - 58, 46, red, 0.85);
        this.flash[s] = 0.1;
        this.squash[s] = 1.2;
        break;
      case "no":
        if (!s) sound.play("bad", 0.25);
        break;
      case "across":
        sound.play("cheer", 0.85);
        sound.play("point", 0.9);
        this.impact("heavy", cellX(bout.men[s].cell), cellY(bout.men[s].cell) - 48);
        fx.word(s ? "RIVAL WINS!" : "ACROSS!", 0, deep * 0.45, 52, s ? blue : gold, 1.1);
        break;
      case "verdict":
        sound.play(s ? "lose" : "win", 0.9);
        fx.confetti(cellX(bout.men[s].cell), cellY(bout.men[s].cell) - 110, 44);
        break;
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout, sound, fx } = this;
    this.shipRoll = Math.max(0, this.shipRoll - dt);
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 13, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      const m = bout.men[s];
      if (m.act === "hop") this.stride[s] += dt * 26;
      if (m.act === "test") {
        const beat = Math.floor(m.t / 0.34);
        if (beat !== this.tapCount[s] && bout.freeze <= 0) {
          this.tapCount[s] = beat;
          const ax = cellX(m.aim),
            ay = cellY(m.aim);
          sound.play("wood", 0.45, 1.15 + beat * 0.1);
          fx.shards(ax, ay, 3, 140, gold, ink, -Math.PI / 2, 1.8);
          this.squash[s] = 0.92;
        }
      } else {
        this.tapCount[s] = -1;
      }
      if (m.act === "blown" && m.t >= 0.44 && !this.landedBlown[s]) {
        this.landedBlown[s] = true;
        const lx = cellX(m.cell),
          ly = cellY(m.cell) + 10;
        sound.play("thud", 0.8);
        fx.puff(lx, ly, 6, 12, 110, paper, "#d1a872");
        this.squash[s] = 0.76;
        this.stage.shake(0.2);
      }
    }
  }

  /** Ship deck planks continuing past the game grid so tall portrait screens stay illustrated. */
  private floorPlanks(c: Pen) {
    const { stage } = this,
      span = stage.right - stage.left;
    c.fillStyle = "#8a532f";
    c.fillRect(stage.left, 24, span, stage.bottom - 24);
    for (let y = 24, i = 0; y < stage.bottom; y += 34, i++) {
      c.fillStyle = i % 2 ? "#7f4a28" : "#905834";
      c.fillRect(stage.left, y, span, 34);
      c.fillStyle = "#562f19";
      c.fillRect(stage.left, y, span, 2.5);
    }
    // Decorative props off the bottom corners of the deck on tall portrait views.
    if (stage.bottom > deep + 120) {
      this.cast.prop(c, "barrel", -wide * 0.34, deep + 108, 92, { turn: -0.08 });
      this.cast.prop(c, "rope", wide * 0.34, deep + 108, 86, { turn: 0.1 });
    }
  }

  /** Flat-cel spiked deck trap (armed mine/claws, or sprung/disarmed). */
  private trapIcon(c: Pen, x: number, y: number, r: number, fill: string, open = false) {
    c.save();
    c.translate(x, y);
    // Four iron clamp teeth around the rim.
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4,
        tx = Math.cos(a) * r * 0.92,
        ty = Math.sin(a) * r * 0.64;
      shape(c, "#6e7999", 2.2, () => c.arc(tx, ty, r * 0.28, 0, 7));
    }
    shape(c, "#38405c", 2.8, () => c.ellipse(0, 2, r * 0.96, r * 0.66, 0, 0, 7));
    shape(c, fill, 2.4, () => c.ellipse(0, 0, r * 0.68, r * 0.46, 0, 0, 7));
    if (open) {
      c.strokeStyle = paper;
      c.lineWidth = Math.max(2.4, r * 0.22);
      c.beginPath();
      c.moveTo(-r * 0.42, -r * 0.24);
      c.lineTo(r * 0.42, r * 0.24);
      c.moveTo(r * 0.42, -r * 0.24);
      c.lineTo(-r * 0.42, r * 0.24);
      c.stroke();
    } else {
      shape(c, gold, 1.8, () => c.arc(0, -1, r * 0.24, 0, 7));
    }
    c.restore();
  }

  /** Quiet flat-cel chalk reminder for the player's own traps during crossing (never looks like an enemy mine). */
  private ownChalk(c: Pen, x: number, y: number) {
    c.save();
    c.translate(x, y);
    c.strokeStyle = "#f4dfb2";
    c.lineWidth = 2.4;
    c.setLineDash([4, 3]);
    c.beginPath();
    c.ellipse(0, 0, 9.5, 6.5, 0, 0, 7);
    c.stroke();
    c.setLineDash([]);
    shape(c, "#c85b4d", 1.6, () => c.arc(0, 0, 3.2, 0, 7), "#6d2e28");
    c.restore();
  }
  private drawCheck(c: Pen, x: number, y: number, s: number) {
    c.save();
    c.translate(x, y);
    shape(c, safeGreen, 3, () => c.arc(0, 0, s, 0, 7));
    c.strokeStyle = paper;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-s * 0.46, 0);
    c.lineTo(-s * 0.1, s * 0.38);
    c.lineTo(s * 0.48, -s * 0.36);
    c.stroke();
    c.restore();
  }

  private drawDeck(c: Pen) {
    const { bout, now } = this,
      left = -wide / 2,
      rollY = this.shipRoll > 0 ? Math.sin(now * 28) * 3 * (this.shipRoll / 0.45) : 0;
    c.save();
    c.translate(0, rollY);

    // Flags perched inside the outer corners of the deck frame so they never clip on narrow portrait screens.
    this.cast.prop(c, "flagRed", left + 16, -28, 56, { turn: Math.sin(now * 3.1) * 0.05 });
    this.cast.prop(c, "flagBlue", left + wide - 16, -28, 56, { face: -1, turn: Math.sin(now * 3.1 + 1.4) * 0.05 });

    // During placement, show a neat row of trap-slot tokens resting along the top railing (never near the HUD).
    if (bout.phase === "place") {
      const most = trapsIn(bout.round),
        set = bout.hidden[0].size,
        gap = 34,
        startX = -((most - 1) * gap) / 2;
      shape(c, "#3d241b", 3.5, () => c.roundRect(startX - 24, -44, (most - 1) * gap + 48, 32, 16));
      for (let i = 0; i < most; i++) {
        const px = startX + i * gap,
          placed = i < set;
        if (placed) this.trapIcon(c, px, -28, 10, red, false);
        else shape(c, "#251715", 2.4, () => c.arc(px, -28, 8, 0, 7), "#8c5733");
      }
    }

    // Outer raised deck casing + underside shadow.
    shape(c, "#0c10244d", 0, () => c.roundRect(left - 12, 8, wide + 24, deep + thick + 10, 8));
    shape(c, "#593524", 4, () => c.roundRect(left - 8, 2, wide + 16, deep + thick + 4, 6));
    shape(c, "#7c4a2e", 4, () => c.roundRect(left - 8, -4, wide + 16, deep + 8, 6));

    // Draw every plank cell.
    for (let r = 0; r < deck.rows; r++) {
      for (let col = 0; col < deck.cols; col++) {
        const cell = r * deck.cols + col,
          x = left + col * CW,
          y = r * CH,
          cx = x + CW / 2,
          cy = y + CH / 2,
          isEnd = !trappable(cell),
          trod0 = bout.trod[0].has(cell),
          solid0 = bout.sound[0].has(cell),
          spentFoe = bout.spent[1].get(cell),
          spentMine = bout.spent[0].get(cell),
          hasMine = bout.hidden[0].has(cell),
          seed = hash(cell + bout.round * 41);

        let fill: string = wood[(r + col) % 2];
        if (isEnd) {
          fill = col === 0 ? endRed : endBlue;
        } else if (spentFoe === "blown" || spentMine === "blown") {
          fill = charFill;
        } else if (trod0) {
          fill = trodFill[(r + col) % 2];
        } else if (solid0) {
          fill = solidFill;
        }

        // Plank base & rim.
        shape(c, fill, 3, () => c.roundRect(x + 2, y + 2, CW - 4, CH - 4, 4));

        // Subtle plank grain lines & finish trim.
        if (isEnd) {
          c.fillStyle = col === 0 ? "#8e342b" : "#28588c";
          c.fillRect(x + 6, y + 6, CW - 12, 5);
          c.fillRect(x + 6, y + CH - 11, CW - 12, 5);
          // Gold goal stripes on the right finish column so player knows where to reach.
          if (col === deck.cols - 1) {
            c.fillStyle = gold;
            c.fillRect(x + CW - 11, y + 6, 5, CH - 12);
          }
        } else {
          c.strokeStyle = spentFoe === "blown" || spentMine === "blown" ? "#29212c" : trod0 ? "#cfb276" : woodDark;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(x + 7, y + CH * 0.34);
          c.lineTo(x + CW - 7, y + CH * 0.34);
          c.moveTo(x + 7, y + CH * 0.68);
          c.lineTo(x + CW - 7, y + CH * 0.68);
          c.moveTo(x + CW * (0.28 + seed * 0.42), y + CH * 0.34);
          c.lineTo(x + CW * (0.28 + seed * 0.42), y + CH * 0.68);
          c.stroke();
        }

        const born = this.pop.get(cell),
          age = born === undefined ? 9 : now - born,
          popScale = age < 0.14 ? mix(0.4, 1.18, age / 0.14) : age < 0.24 ? mix(1.18, 1, (age - 0.14) / 0.1) : 1;

        // Blown scorch crater & splinter cracks.
        if (spentFoe === "blown" || spentMine === "blown") {
          shape(c, "#251e29", 0, () => c.ellipse(cx, cy, 24, 15, 0, 0, 7));
          c.strokeStyle = ink;
          c.lineWidth = 3;
          c.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = seed * 6 + i * 1.05;
            c.moveTo(cx, cy);
            c.lineTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 17);
          }
          c.stroke();
        }

        // Player's own live traps: bold & central in place phase, quiet chalk mark in corner while crossing.
        if (hasMine) {
          c.save();
          if (bout.phase === "place") {
            c.translate(cx, cy);
            c.scale(popScale, popScale);
            this.trapIcon(c, 0, 0, 18, red, false);
          } else {
            this.ownChalk(c, x + 16, y + 13);
          }
          c.restore();
        }

        // Revealed rival traps (found or shaken loose).
        if (spentFoe && spentFoe !== "blown") {
          c.save();
          const corner = trod0;
          c.translate(corner ? x + CW - 16 : cx, corner ? y + 14 : cy);
          c.scale(popScale, popScale);
          this.trapIcon(c, 0, 0, corner ? 9 : 15, blue, true);
          c.restore();
        }

        // Player's own traps that the rival disarmed or loosed.
        if (spentMine && spentMine !== "blown") {
          c.save();
          c.translate(x + 15, y + CH - 13);
          this.trapIcon(c, 0, 0, 8.5, red, true);
          c.restore();
        }

        // Tested-solid checkmark (before stepping on it).
        if (solid0 && !trod0 && bout.phase !== "place") {
          c.save();
          c.translate(cx, cy);
          c.scale(popScale, popScale);
          this.drawCheck(c, 0, 0, 14);
          c.restore();
        }

        // Minesweeper clue number on every plank the player stepped on.
        if (trod0 && bout.phase !== "place") {
          const n = bout.reading(cell, 0);
          c.save();
          c.translate(cx, cy + 1);
          c.scale(popScale, popScale);
          if (n === 0) {
            // Crisp clean 0 in plain heavy sans so danger numbers (1, 2, 3) pop boldly.
            lettering(c, "0", 0, 0, 24, countColor(0), { bold: false, rim: 0.18 });
          } else {
            lettering(c, String(n), 0, 0, n === 1 ? 30 : 34, countColor(n), { rim: 0.24 });
          }
          c.restore();
        }
      }
    }

    // Placement cursor OR Crossing aim bracket for Player 0.
    if (bout.phase === "place") {
      this.drawBracket(c, bout.cursor[0], gold, 4.5, true);
    } else if (bout.phase === "cross") {
      const m0 = bout.men[0];
      if (m0.act === "free") {
        const aim = bout.target(0);
        if (aim !== null) {
          const blocked = aim === bout.men[1].cell,
            unk = bout.unknown(aim, 0);
          this.drawBracket(c, aim, blocked ? red : unk ? gold : safeGreen, 4.5, false);
          this.drawAimArrow(c, m0.cell, m0.dx, m0.dy, blocked ? red : unk ? gold : safeGreen);
        }
      } else if (m0.act === "test") {
        this.drawBracket(c, m0.aim, paper, 4, false);
      }
    }

    c.restore();
  }

  private drawBracket(c: Pen, cell: number, tone: string, width: number, showTrapGhost: boolean) {
    const cx = cellX(cell),
      cy = cellY(cell),
      pulse = 1 + Math.sin(this.now * 8) * 0.035,
      hw = (CW / 2 - 4) * pulse,
      hh = (CH / 2 - 4) * pulse;
    shape(c, null, width + 3, () => {
      for (const [ix, iy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        c.moveTo(cx + ix * hw, cy + iy * (hh - 12));
        c.lineTo(cx + ix * hw, cy + iy * hh);
        c.lineTo(cx + ix * (hw - 16), cy + iy * hh);
      }
    }, ink);
    shape(c, null, width, () => {
      for (const [ix, iy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        c.moveTo(cx + ix * hw, cy + iy * (hh - 12));
        c.lineTo(cx + ix * hw, cy + iy * hh);
        c.lineTo(cx + ix * (hw - 16), cy + iy * hh);
      }
    }, tone);
    if (showTrapGhost && !this.bout.hidden[0].has(cell) && this.bout.hidden[0].size < trapsIn(this.bout.round)) {
      shape(c, gold, 2.5, () => {
        c.moveTo(cx, cy - 8);
        c.lineTo(cx, cy + 8);
        c.moveTo(cx - 8, cy);
        c.lineTo(cx + 8, cy);
      });
    }
  }

  private drawAimArrow(c: Pen, fromCell: number, dx: number, dy: number, tone: string) {
    const x = cellX(fromCell) + dx * (CW * 0.44),
      y = cellY(fromCell) + dy * (CH * 0.44);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(dy, dx));
    shape(c, tone, 3.2, () => poly(c, [[-7, -10], [11, 0], [-7, 10]]));
    c.restore();
  }

  private ring(c: Pen, x: number, y: number, k: number, tone: string) {
    for (const [w, t, e] of [[12, ink, 1], [6.5, "#4a4260", 1], [6.5, tone, k]] as const) {
      c.lineWidth = w;
      c.strokeStyle = t;
      c.beginPath();
      c.arc(x, y, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e);
      c.stroke();
    }
  }

  private cel(m: Walker, s: Side): CelName {
    const won = this.bout.verdict?.winner;
    if (won !== undefined && won !== s) return "down";
    if (won === s || m.act === "win") return "win";
    if (this.bout.phase === "place") {
      return Math.floor(this.now * 3.5 + s * 1.5) % 2 ? "crouch" : "coil";
    }
    if (m.act === "hop") return runLoop[Math.floor(this.stride[s]) % 8];
    if (m.act === "test") return Math.floor(m.t / 0.17) % 2 ? "reach" : "crouch";
    if (m.act === "blown") return m.t < 0.44 ? "hurt" : m.t < 0.85 ? "down" : "hurt";
    return Cast.loop(idleLoop, this.now + s * 0.4, 5.5);
  }

  private drawPirate(c: Pen, s: Side) {
    const { bout, tall, now } = this,
      m = bout.men[s],
      p = this.place(m);
    let x = p.x,
      y = p.y,
      lift = p.lift,
      turn = 0;

    if (bout.freeze > 0 && m.act === "blown") x += Math.sin(now * 130) * 6;
    if (m.act === "win" || bout.verdict?.winner === s) lift = Math.abs(Math.sin(now * 9)) * 12;
    if (m.act === "test") {
      const poke = Math.sin(m.t * 18) * 5;
      x += m.dx * (8 + poke);
      y += m.dy * (5 + poke * 0.5);
    }
    if (m.act === "blown") {
      if (m.t < 0.44) turn = -m.face * (m.t / 0.44) * Math.PI * 1.6;
      else turn = Math.sin(m.t * 16) * 0.08;
    }

    const h = this.squash[s],
      shadowScale = sat(1 - lift / 260);
    // Flat contact shadow + team ring at feet.
    shape(c, "#0c10244d", 0, () => c.ellipse(p.x, p.y, 32 * shadowScale, 8 * shadowScale, 0, 0, 7));
    if (m.act !== "blown" || m.t >= 0.44) {
      shape(c, null, 3.8, () => c.ellipse(p.x, p.y, 35, 10, 0, 0, 7), s ? blue : red);
    }

    this.cast.draw(c, this.players[s], this.cel(m, s), x, y - lift, tall, { stride: this.stride[s],
      face: m.face,
      sx: 1 / h,
      sy: h,
      turn,
      tone: this.flash[s] > 0 ? paper : undefined,
    });

    // Progress ring when tapping a plank to test.
    if (m.act === "test") {
      const ax = cellX(m.aim),
        ay = cellY(m.aim);
      this.ring(c, ax, ay - 6, sat(m.t / bout.testTime(s)), s ? blue : gold);
    }

    // Orbiting dizzy stars after getting blown back.
    if (m.act === "blown" && m.t >= 0.44) {
      for (let i = 0; i < 3; i++) {
        const a = now * 7 + (i * Math.PI * 2) / 3;
        shape(c, gold, 2.5, () => c.ellipse(x + Math.cos(a) * 26, y - tall - 4 + Math.sin(a) * 7, 5.5, 5.5, 0, 0, 7));
      }
    }

    // Clear "YOU" tag during round 1 placement & opening seconds of crossing (under feet on row 0 or place phase so it never collides with flags or HUD).
    if (!s && bout.round === 1 && (bout.phase === "place" || (bout.phase === "cross" && bout.t < 3.5)) && m.act !== "blown") {
      const under = bout.phase === "place" || rowOf(m.cell) === 0;
      lettering(c, "YOU", x, under ? y + 24 : y - tall - 14, 22, paper);
    }
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "deck", 24, 1340, 0, 0.9);
    this.floorPlanks(c);
    this.drawDeck(c);

    // Depth-sort pirates by their foot Y.
    const order: Side[] = this.place(bout.men[0]).y <= this.place(bout.men[1]).y ? [0, 1] : [1, 0];
    for (const s of order) this.drawPirate(c, s);

    this.fx.draw(c);
  }

  hud(): Hud {
    const { bout } = this,
      most = trapsIn(bout.round);
    const meters: Hud["meters"] = bout.phase === "place"
      ? [
          [{ label: "Traps", value: bout.hidden[0].size / most, tone: gold }],
          [{ label: "Traps", value: bout.hidden[1].size / most, tone: blue }],
        ]
      : [
          [{ label: "Across", value: colOf(bout.men[0].cell) / (deck.cols - 1), tone: red }],
          [{ label: "Across", value: (deck.cols - 1 - colOf(bout.men[1].cell)) / (deck.cols - 1), tone: blue }],
        ];
    const middle = bout.phase === "place"
      ? String(Math.ceil(Math.max(0, deck.place - bout.t)))
      : bout.phase === "cross"
        ? String(Math.ceil(Math.max(0, deck.close - bout.t)))
        : `R${bout.round}`;

    let hint: string | undefined;
    if (bout.phase === "place") {
      const left = most - bout.hidden[0].size;
      hint = left > 0 ? `Hide ${left} ${left === 1 ? "trap" : "traps"} with {A}.` : "All traps hidden. Crossing starts soon.";
    } else if (bout.phase === "cross") {
      if (bout.t > deck.loose) hint = "The deck rolls! Traps are shaking loose.";
      else if (bout.round === 1 && bout.t < 7) hint = "Pick a plank. {A} steps, {B} taps to test.";
    }

    return { goal: deck.wins, meters, middle, hint };
  }
}

export default kit<Traps>({
  make: (o) => new Traps(o),
  mind: (b, side, skill, temper, seed) => new TrapsMind(b, side, skill, temper, seed),
  Scene: TrapsScene,
});
