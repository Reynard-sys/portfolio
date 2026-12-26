import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { Cast, CelName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, blue, ease, gold, ink, lettering, mix, paper, poly, puffPath, red, sat, shape } from "../core/stage";
import { kit } from "./roster";
import { Chart, Stars, StarsMind, sky } from "./stars";

type CardBox = { x: number; y: number; w: number; h: number };
type Layout = {
  portrait: boolean;
  target: CardBox;
  cards: CardBox[];
  board: CardBox;
  fighters: readonly [{ x: number; y: number; tall: number }, { x: number; y: number; tall: number }];
};

/** Deterministic decorative night-sky stars behind the mast (never inside charts). */
const bgStars: readonly { x: number; y: number; r: number; phase: number; bright: boolean }[] = Array.from({ length: 44 }, (_, i) => {
  const h1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const h2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  const fx = h1 - Math.floor(h1);
  const fy = h2 - Math.floor(h2);
  return {
    x: (fx - 0.5) * 1400,
    y: -480 + fy * 640,
    r: i % 5 === 0 ? 4.2 : i % 2 === 0 ? 2.6 : 1.9,
    phase: i * 1.7,
    bright: i % 4 === 0,
  };
});

/** Four-point flat star path for the North Star landmark (chunky points so ink never eats them). */
function fourStar(c: Pen, x: number, y: number, r: number) {
  const inner = r * 0.48;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : inner;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

/** Smooth flat cel cloud bank silhouette (overlapping rounded puffs on a flat horizon base). */
function cloudBank(c: Pen, x: number, y: number, scale: number) {
  const puffs = [[-54, 10, 26], [-26, 0, 34], [10, -8, 38], [44, 4, 30], [70, 14, 22]] as const;
  for (const [dx, dy, r] of puffs) {
    c.moveTo(x + dx * scale + r * scale, y + dy * scale);
    c.arc(x + dx * scale, y + dy * scale, r * scale, 0, Math.PI * 2);
  }
}

export class StarsScene extends Scene<Stars> {
  private curPos: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  private curReady = false;
  private act: [{ cel: CelName; until: number }, { cel: CelName; until: number }] = [
    { cel: "idle0", until: 0 },
    { cel: "idle0", until: 0 },
  ];
  private squash = [1, 1];
  private flash = [0, 0];
  private shakeCard = new Map<number, number>();
  private dealAt = 0;
  private cloudAt = [0, 0];
  private wrongAt = [-9, -9];
  private hoverFor = [0, 0];
  private lastCell = [-1, -1];
  private boardShake = 0;

  private isPortrait() {
    return this.stage.h > this.stage.w;
  }

  focus() {
    if (this.isPortrait()) return { x: -228, y: -336, w: 456, h: 636 };
    return { x: -404, y: -272, w: 808, h: 530 };
  }

  /** Responsive world geometry shared between draw, cursors, and particle origins. */
  private layout(): Layout {
    const portrait = this.isPortrait();
    const { cols, rows } = this.bout;
    const cards: CardBox[] = [];
    if (portrait) {
      const target: CardBox = { x: 0, y: -162, w: 170, h: 126 };
      const cw = 136;
      const ch = rows === 2 ? 124 : 104;
      const gx = 12, gy = 10;
      const totalW = cols * cw + (cols - 1) * gx;
      const totalH = rows * ch + (rows - 1) * gy;
      const topY = rows === 2 ? -36 : -56;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          cards.push({
            x: -totalW / 2 + cw / 2 + c * (cw + gx),
            y: topY + ch / 2 + r * (ch + gy),
            w: cw,
            h: ch,
          });
        }
      }
      return {
        portrait,
        target,
        cards,
        board: { x: 0, y: topY + totalH / 2, w: totalW + 22, h: totalH + 22 },
        fighters: [
          { x: -158, y: -92, tall: 128 },
          { x: 158, y: -92, tall: 128 },
        ],
      };
    }
    const target: CardBox = { x: 0, y: -158, w: 180, h: 122 };
    const cw = rows === 2 ? 152 : 154;
    const ch = rows === 2 ? 116 : 98;
    const gx = 12, gy = 9;
    const totalW = cols * cw + (cols - 1) * gx;
    const totalH = rows * ch + (rows - 1) * gy;
    const topY = rows === 2 ? -54 : -72;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cards.push({
          x: -totalW / 2 + cw / 2 + c * (cw + gx),
          y: topY + ch / 2 + r * (ch + gy),
          w: cw,
          h: ch,
        });
      }
    }
    return {
      portrait,
      target,
      cards,
      board: { x: 0, y: topY + totalH / 2, w: totalW + 26, h: totalH + 24 },
      fighters: [
        { x: -326, y: 174, tall: 196 },
        { x: 326, y: 174, tall: 196 },
      ],
    };
  }

  spot(side: Side) {
    const f = this.layout().fighters[side];
    return { x: f.x, y: f.y - f.tall * 0.55 };
  }

  private pose(side: Side, cel: CelName, seconds: number) {
    this.act[side] = { cel, until: this.now + seconds };
  }

  cue(c: Cue) {
    const { sound, fx, bout } = this;
    const s = c.side ?? 0;
    const lay = this.layout();
    const card = c.x !== undefined ? lay.cards[c.x] : undefined;
    switch (c.kind) {
      case "deal":
        this.dealAt = this.now;
        this.shakeCard.clear();
        this.curReady = false;
        if (bout.round > 1) sound.play("pick", 0.5, 1 + bout.round * 0.04);
        break;
      case "open":
        sound.play("tick", 0.35, 1.15);
        break;
      case "move":
        sound.play("tick", s ? 0.25 : 0.45, s ? 0.82 : 1.05);
        this.squash[s] = 1.05;
        break;
      case "no":
        sound.play("bad", 0.25);
        break;
      case "wrong":
        sound.play("bad", 0.75);
        sound.play("thud", 0.55);
        this.wrongAt[s] = this.now;
        this.pose(s, "hurt", 0.55);
        this.squash[s] = 0.86;
        this.flash[s] = 0.08;
        if (c.x !== undefined) this.shakeCard.set(c.x, 0.35);
        if (card) {
          this.impact("light", card.x, card.y);
          fx.word(s ? "MISS!" : "LOCKED!", card.x, card.y - 24, 32, s ? blue : red, 0.72);
        }
        break;
      case "cloud": {
        const foe = other(s);
        this.cloudAt[foe] = this.now;
        sound.play("heave", 0.85, 0.9);
        sound.play("dash", 0.7);
        this.pose(s, "strike", 0.38);
        this.pose(foe, "guard", 0.6);
        this.squash[s] = 1.14;
        this.boardShake = 0.5;
        const at = lay.fighters[foe];
        fx.puff(at.x, at.y - at.tall * 0.65, 9, 20, 140, "#bccbe8", "#5b6d94");
        if (foe === 0) {
          fx.puff(lay.board.x, lay.board.y, 12, 26, 170, "#bccbe8", "#5b6d94");
          fx.word("CLOUDED!", 0, lay.board.y - 10, 44, "#8fdcf7", 0.9);
        } else {
          fx.word("CLOUDED!", at.x, at.y - at.tall - 22, 34, "#8fdcf7", 0.85);
        }
        break;
      }
      case "fade":
        if (card) fx.puff(card.x, card.y, 5, 14, 90, "#798cb5", "#35446b");
        sound.play("dash", 0.35, 1.3);
        break;
      case "match": {
        const wonMatch = bout.score[s] >= sky.goal || !!bout.verdict;
        sound.play("point", 0.9, 1 + bout.score[s] * 0.06);
        sound.play("coin", 0.85, 1.1);
        if (wonMatch) sound.play("cheer", 0.85);
        this.pose(s, "win", 0.85);
        this.pose(other(s), "hurt", 0.55);
        this.squash[s] = 1.18;
        if (card) {
          this.impact(wonMatch ? "final" : "heavy", card.x, card.y);
          fx.shards(card.x, card.y, wonMatch ? 20 : 12, 420, gold, ink);
          fx.word(wonMatch ? "CHARTED!" : "MATCH!", card.x, card.y - 26, wonMatch ? 50 : 40, gold, 0.82);
        }
        break;
      }
      case "verdict": {
        const f = lay.fighters[s];
        sound.play("cheer", 1);
        fx.confetti(f.x, f.y - f.tall, 44);
        break;
      }
    }
  }

  step(dt: number) {
    super.step(dt);
    const { bout, sound } = this;
    const lay = this.layout();
    for (const s of [0, 1] as const) {
      const idx = bout.cursor[s];
      const box = lay.cards[idx];
      if (box) {
        if (!this.curReady) {
          this.curPos[s].x = box.x;
          this.curPos[s].y = box.y;
        } else {
          this.curPos[s].x = ease(this.curPos[s].x, box.x, 30, dt);
          this.curPos[s].y = ease(this.curPos[s].y, box.y, 30, dt);
        }
      }
      if (idx === this.lastCell[s] && bout.phase === "play") this.hoverFor[s] += dt;
      else {
        this.lastCell[s] = idx;
        this.hoverFor[s] = 0;
      }
      this.squash[s] = ease(this.squash[s], 1, 12, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
    }
    this.curReady = true;
    for (const [k, v] of this.shakeCard) {
      if (v - dt <= 0) this.shakeCard.delete(k);
      else this.shakeCard.set(k, v - dt);
    }
    this.boardShake = ease(this.boardShake, 0, 9, dt);
    sound.heat = sat(0.2 + 0.1 * (bout.score[0] + bout.score[1]) + (bout.totalCharts >= 9 ? 0.2 : 0));
  }

  /** Flat cel night sky, moon, twinkling background stars, sea horizon, clouds, and ship mast rigging. */
  private drawNightSky(c: Pen, lay: Layout) {
    const { stage } = this;
    const W = stage.right - stage.left;
    const H = stage.bottom - stage.top;

    // Flat navy night sky + cel horizon bands.
    c.fillStyle = "#0e1733";
    c.fillRect(stage.left, stage.top, W, H);
    const band1 = lay.portrait ? 160 : 70;
    const band2 = lay.portrait ? 235 : 145;
    c.fillStyle = "#16254d";
    c.fillRect(stage.left, band1, W, stage.bottom - band1);
    c.fillStyle = "#1f3466";
    c.fillRect(stage.left, band2, W, stage.bottom - band2);

    // Distant twinkling background stars (size-stepped, no alpha fade).
    for (const st of bgStars) {
      const pulse = Math.sin(this.now * 2.4 + st.phase) > 0.7 ? 1.35 : 1;
      const r = st.r * pulse;
      c.fillStyle = st.bright ? "#a9c2f0" : "#4b649e";
      if (st.bright) {
        c.beginPath();
        fourStar(c, st.x, st.y, r * 1.45);
        c.fill();
      } else {
        c.beginPath();
        c.arc(st.x, st.y, r, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Flat crescent moon in the upper-left sky.
    const mx = lay.portrait ? -184 : -310;
    const my = lay.portrait ? -278 : -178;
    shape(c, "#fff3ac", 3.5, () => c.arc(mx, my, 24, 0, Math.PI * 2));
    shape(c, "#0e1733", 0, () => c.arc(mx + 10, my - 5, 20, 0, Math.PI * 2));

    // Distant night cloud banks near the sea horizon (smooth cel puffs, no cusps).
    const seaY = lay.portrait ? 290 : 216;
    const banks = lay.portrait
      ? [[-170, seaY - 12, 0.95], [160, seaY - 8, 0.9]] as const
      : [[-330, seaY - 14, 1.25], [315, seaY - 10, 1.2]] as const;
    for (const [bx, by, sc] of banks) {
      shape(c, "#1a2b57", 0, () => cloudBank(c, bx, by, sc));
      shape(c, "#253c73", 0, () => cloudBank(c, bx - 4, by - 5, sc * 0.8));
    }

    // Flat dark night sea along the bottom edge with cel wave highlight.
    c.fillStyle = "#0a1329";
    c.fillRect(stage.left, seaY, W, stage.bottom - seaY);
    c.strokeStyle = "#26447a";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(stage.left, seaY);
    c.lineTo(stage.right, seaY);
    c.stroke();

    // Central mast timber and rigging rope ladders on both outer edges.
    shape(c, "#59311c", 4, () => c.rect(-24, stage.top, 48, stage.bottom - stage.top));
    shape(c, "#7d4828", 0, () => c.rect(-16, stage.top, 16, stage.bottom - stage.top));

    const outer = lay.portrait ? 226 : 368;
    for (const dir of [-1, 1]) {
      const topX = dir * (outer - 18), botX = dir * (outer + 32);
      const topX2 = topX + dir * 28, botX2 = botX + dir * 32;
      // Rungs between the twin shroud ropes.
      for (let ry = stage.top + 35; ry < stage.bottom; ry += 56) {
        const k = (ry - stage.top) / Math.max(1, stage.bottom - stage.top);
        const x1 = mix(topX, botX, k);
        const x2 = mix(topX2, botX2, k);
        shape(c, null, 6, () => { c.moveTo(x1, ry); c.lineTo(x2, ry); }, ink);
        shape(c, null, 3, () => { c.moveTo(x1, ry); c.lineTo(x2, ry); }, "#b87e3e");
      }
      for (const [tx, bx] of [[topX, botX], [topX2, botX2]] as const) {
        shape(c, null, 7, () => { c.moveTo(tx, stage.top); c.lineTo(bx, stage.bottom); }, ink);
        shape(c, null, 3.5, () => { c.moveTo(tx, stage.top); c.lineTo(bx, stage.bottom); }, "#c98f4b");
      }
    }

    // Yardarm crossbeam supporting the target chart and perches.
    const beamY = lay.portrait ? -96 : 174;
    const beamW = lay.portrait ? 444 : 788;
    shape(c, "#6b3b20", 4, () => c.roundRect(-beamW / 2, beamY, beamW, 24, 8));
    shape(c, "#9e5c30", 0, () => c.rect(-beamW / 2 + 6, beamY + 3, beamW - 12, 8));
    // Wooden crow's nest railings behind the pirates.
    for (const f of lay.fighters) {
      const rw = lay.portrait ? 110 : 140;
      shape(c, "#542d1a", 3.5, () => c.roundRect(f.x - rw / 2, f.y - 26, rw, 28, 6));
      shape(c, "#8c512a", 3.5, () => c.roundRect(f.x - rw / 2 - 6, f.y - 34, rw + 12, 11, 5));
    }
  }

  /** Draws one constellation inside a chart inner rectangle. */
  private drawConstellation(
    c: Pen,
    chart: Chart,
    box: CardBox,
    padX: number,
    padY: number,
    opts: { lineColor: string; starColor: string; northColor: string; starR: number; northR: number; lineW: number; showGrid: boolean },
  ) {
    const innerW = box.w - padX * 2;
    const innerH = box.h - padY * 2;
    const stepX = innerW / (sky.span - 1);
    const stepY = innerH / (sky.span - 1);
    const left = box.x - innerW / 2;
    const top = box.y - innerH / 2;
    const px = (gx: number) => left + gx * stepX;
    const py = (gy: number) => top + gy * stepY;

    // Subtle 5x5 star-chart coordinate dots so 1-step shifts are crystal clear on phones.
    if (opts.showGrid) {
      c.fillStyle = "#263b73";
      for (let gx = 0; gx < sky.span; gx++) {
        for (let gy = 0; gy < sky.span; gy++) {
          c.beginPath();
          c.arc(px(gx), py(gy), 1.7, 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    // Constellation lines: dark ink casing + bright inner line.
    c.lineCap = "round";
    for (const [w, tone] of [[opts.lineW + 3.2, "#080d20"], [opts.lineW, opts.lineColor]] as const) {
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.beginPath();
      for (const [a, b] of chart.links) {
        c.moveTo(px(chart.stars[a][0]), py(chart.stars[a][1]));
        c.lineTo(px(chart.stars[b][0]), py(chart.stars[b][1]));
      }
      c.stroke();
    }

    // Regular stars (index 1..n-1): degree-1 tips get a distinct warm-cyan size/colour so shapes pop without eye-strain.
    const deg = new Int8Array(chart.stars.length);
    for (const [a, b] of chart.links) {
      deg[a]++;
      deg[b]++;
    }
    for (let i = 1; i < chart.stars.length; i++) {
      const [gx, gy] = chart.stars[i];
      const x = px(gx), y = py(gy);
      const tip = deg[i] <= 1;
      const r = tip ? opts.starR * 1.18 : opts.starR * 0.88;
      const fill = tip && opts.starColor === paper ? "#ff9e5e" : opts.starColor;
      shape(c, fill, 2.8, () => c.arc(x, y, r, 0, Math.PI * 2));
    }

    // Anchor North Star (index 0): bold gold 4-point star with bright core so it pops instantly.
    const [nx, ny] = chart.stars[0];
    const nxp = px(nx), nyp = py(ny);
    shape(c, null, 4.5, () => fourStar(c, nxp, nyp, opts.northR), ink);
    shape(c, opts.northColor, 0, () => fourStar(c, nxp, nyp, opts.northR));
    shape(c, paper, 0, () => c.arc(nxp, nyp, opts.northR * 0.24, 0, Math.PI * 2));
  }

  private drawTarget(c: Pen, lay: Layout) {
    const { target } = lay;
    const age = this.now - this.dealAt;
    const pop = age < 0.22 ? mix(0.75, 1.06, age / 0.22) : age < 0.34 ? mix(1.06, 1, (age - 0.22) / 0.12) : 1;

    c.save();
    c.translate(target.x, target.y);
    c.scale(pop, pop);

    // Brass navigator's frame around the target constellation.
    const local: CardBox = { x: 0, y: 0, w: target.w, h: target.h };
    shape(c, "#0c10244d", 0, () => c.roundRect(-target.w / 2 + 4, -target.h / 2 + 6, target.w, target.h, 14));
    shape(c, "#c98544", 4, () => c.roundRect(-target.w / 2 - 7, -target.h / 2 - 7, target.w + 14, target.h + 14, 15));
    shape(c, gold, 3.5, () => c.roundRect(-target.w / 2 - 2, -target.h / 2 - 2, target.w + 4, target.h + 4, 12));
    shape(c, "#0d1636", 3, () => c.roundRect(-target.w / 2 + 6, -target.h / 2 + 6, target.w - 12, target.h - 12, 8));

    // Corner rivets.
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      shape(c, "#fff3ac", 2, () => c.arc(sx * (target.w / 2 + 1), sy * (target.h / 2 + 1), 3.4, 0, Math.PI * 2));
    }

    this.drawConstellation(c, this.bout.target, local, 24, 20, {
      lineColor: "#8ed8ff",
      starColor: paper,
      northColor: gold,
      starR: 5.8,
      northR: 11.4,
      lineW: 3.8,
      showGrid: true,
    });

    // Crisp "TARGET" header pill on top of the brass frame (20 world units).
    shape(c, ink, 0, () => c.roundRect(-48, -target.h / 2 - 20, 96, 22, 8));
    lettering(c, "TARGET", 0, -target.h / 2 - 9, 20, gold, { rim: 0.16 });
    c.restore();
  }

  private drawBoardAndCards(c: Pen, lay: Layout) {
    const { bout } = this;
    const { board, cards } = lay;
    const bShake = Math.sin(this.now * 85) * 6 * this.boardShake;

    c.save();
    c.translate(bShake, 0);

    // Timber chart-rack backing behind the candidate cards + brass corner bolts.
    shape(c, "#0c10244d", 0, () => c.roundRect(board.x - board.w / 2 + 5, board.y - board.h / 2 + 7, board.w, board.h, 14));
    shape(c, "#5c331d", 4, () => c.roundRect(board.x - board.w / 2, board.y - board.h / 2, board.w, board.h, 14));
    shape(c, "#7d4828", 0, () => c.roundRect(board.x - board.w / 2 + 6, board.y - board.h / 2 + 6, board.w - 12, 10, 4));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      shape(c, gold, 2.2, () => c.arc(board.x + sx * (board.w / 2 - 8), board.y + sy * (board.h / 2 - 8), 3.6, 0, Math.PI * 2));
    }

    const compact = bout.rows === 3 && !lay.portrait;
    const starR = compact ? 5.2 : 5.6;
    const northR = compact ? 10.4 : 11.2;
    const lineW = compact ? 3.8 : 4.2;
    const padX = compact ? 18 : 20;
    const padY = compact ? 14 : 17;

    const dealAge = this.now - this.dealAt;
    const playerClouded = bout.cloud[0] > 0;

    for (let i = 0; i < cards.length; i++) {
      const box = cards[i];
      const chart = bout.charts[i];
      if (!chart) continue;
      if (bout.faded.has(i)) continue;

      const isWinner = bout.phase === "show" && bout.revealed === i;
      const isTried = bout.tried[0].has(i);
      const cardShake = this.shakeCard.get(i) ?? 0;
      const jx = cardShake > 0 ? Math.sin(this.now * 90) * 6 * (cardShake / 0.35) : 0;

      // Snappy staggered deal scale-in.
      const localAge = Math.max(0, dealAge - i * 0.025);
      const scale =
        bout.phase === "deal"
          ? mix(0.35, 1, sat(localAge / 0.16))
          : isWinner
            ? 1.07 + Math.sin(this.now * 16) * 0.02
            : 1;

      c.save();
      c.translate(box.x + jx, box.y);
      c.scale(scale, scale);

      const local: CardBox = { x: 0, y: 0, w: box.w, h: box.h };
      const rimFill = isWinner ? gold : isTried ? "#a39d99" : paper;
      const bgFill = isWinner ? "#192d63" : isTried ? "#181f38" : "#121e44";

      // Parchment card + dark star field.
      shape(c, "#0c10244d", 0, () => c.roundRect(-box.w / 2 + 3, -box.h / 2 + 4, box.w, box.h, 10));
      shape(c, rimFill, 3.5, () => c.roundRect(-box.w / 2, -box.h / 2, box.w, box.h, 10));
      shape(c, bgFill, 2.5, () => c.roundRect(-box.w / 2 + 5, -box.h / 2 + 5, box.w - 10, box.h - 10, 7));

      // Draw constellation unless player's view is hidden by a cloud.
      if (!playerClouded) {
        this.drawConstellation(c, chart, local, padX, padY, {
          lineColor: isWinner ? gold : isTried ? "#4e5e87" : "#7ec8ff",
          starColor: isTried ? "#9aa3bd" : paper,
          northColor: isTried ? "#b89f54" : gold,
          starR,
          northR,
          lineW,
          showGrid: true,
        });
      }

      // Red X stamp on charts the player already called wrong this round.
      if (isTried && !playerClouded) {
        const rx = -box.w / 2 + 16, ry = -box.h / 2 + 16;
        for (const [w, tone] of [[8, ink], [4.5, red]] as const) {
          c.lineWidth = w;
          c.strokeStyle = tone;
          c.beginPath();
          c.moveTo(rx - 7, ry - 7); c.lineTo(rx + 7, ry + 7);
          c.moveTo(rx + 7, ry - 7); c.lineTo(rx - 7, ry + 7);
          c.stroke();
        }
      }

      // Storm cloud cover over each chart when the player is clouded (exits by shrinking!).
      if (playerClouded) {
        const left = bout.cloud[0];
        const inK = sat((this.now - this.cloudAt[0]) / 0.14);
        const outK = sat(left / 0.24);
        const ck = Math.min(inK, outK);
        const cr = Math.min(box.w, box.h) * 0.34 * ck;
        if (cr > 2) {
          shape(c, "#4d5e87", 3.5, () => puffPath(c, -box.w * 0.16, 4, cr * 0.92, 6, i));
          shape(c, "#778bb8", 3.5, () => puffPath(c, box.w * 0.14, -2, cr * 0.98, 6, i + 1.5));
          shape(c, "#b3c5e6", 0, () => puffPath(c, box.w * 0.08, -7, cr * 0.62, 6, i + 1.5));
        }
      }

      c.restore();
    }

    // Cursors drawn on top of cards so both fighters are always unmistakable.
    if (bout.phase === "play") {
      this.drawRivalCursor(c, lay);
      this.drawPlayerCursor(c, lay);
    }

    // Cloud countdown bar seated cleanly on the top wooden trim of the chart rack.
    if (playerClouded) {
      const k = sat(bout.cloud[0] / sky.cloud);
      const bw = Math.min(220, board.w - 56);
      const by = board.y - board.h / 2 + 2;
      shape(c, ink, 0, () => c.roundRect(-bw / 2 - 3, by - 6, bw + 6, 12, 6));
      shape(c, "#2a3559", 0, () => c.roundRect(-bw / 2, by - 3.5, bw, 7, 3.5));
      if (k > 0.01) shape(c, "#64d3f0", 0, () => c.roundRect(-bw / 2, by - 3.5, bw * k, 7, 3.5));
    }

    // Compass prop tucked onto the bottom-right rim of the chart rack.
    if (!lay.portrait) {
      this.cast.prop(c, "compass", board.x + board.w / 2 - 4, board.y - board.h / 2 + 4, 46, { turn: 0.22 });
    }

    c.restore();
  }

  /** Rival's blue inset corner-bracket cursor + cloud puff if rival is clouded. */
  private drawRivalCursor(c: Pen, lay: Layout) {
    const { bout } = this;
    const card = lay.cards[bout.cursor[1]];
    if (!card) return;
    const x = this.curPos[1].x;
    const y = this.curPos[1].y;
    const locked = bout.lock[1] > 0;
    const tone = locked ? "#6d6a80" : blue;
    const hw = card.w / 2 - 5;
    const hh = card.h / 2 - 5;
    const arm = 18;

    for (const [w, stroke] of [[9, ink], [4.8, tone]] as const) {
      c.lineWidth = w;
      c.strokeStyle = stroke;
      c.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        c.moveTo(x + sx * hw, y + sy * (hh - arm));
        c.lineTo(x + sx * hw, y + sy * hh);
        c.lineTo(x + sx * (hw - arm), y + sy * hh);
      }
      c.stroke();
    }

    // Blue rival badge pip at top-right corner of their selected card.
    shape(c, tone, 3, () => c.arc(x + hw - 2, y - hh + 2, 7.5, 0, Math.PI * 2));

    // Tiny cloud over rival's cursor when their view is clouded.
    if (bout.cloud[1] > 0) {
      const k = Math.min(sat((this.now - this.cloudAt[1]) / 0.14), sat(bout.cloud[1] / 0.24));
      const r = 16 * k;
      if (r > 2) {
        shape(c, "#6b7ea8", 3, () => puffPath(c, x + hw - 6, y - hh + 4, r, 5, this.now * 2));
        shape(c, "#b3c5e6", 0, () => puffPath(c, x + hw - 8, y - hh + 2, r * 0.6, 5, this.now * 2));
      }
    }
  }

  /** Player's bold outer red frame cursor + lockout countdown bar. */
  private drawPlayerCursor(c: Pen, lay: Layout) {
    const { bout } = this;
    const card = lay.cards[bout.cursor[0]];
    if (!card) return;
    const x = this.curPos[0].x;
    const y = this.curPos[0].y;
    const locked = bout.lock[0] > 0;
    const pulse = locked ? 0 : Math.sin(this.now * 9) * 1.6;
    const hw = card.w / 2 + 3 + pulse;
    const hh = card.h / 2 + 3 + pulse;
    const tone = locked ? "#76738a" : red;

    // Thick flat outer frame.
    shape(c, null, 10, () => c.roundRect(x - hw, y - hh, hw * 2, hh * 2, 12), ink);
    shape(c, null, 5.5, () => c.roundRect(x - hw, y - hh, hw * 2, hh * 2, 12), tone);

    // Bold pointer triangle on top edge of selected card.
    shape(c, tone, 3, () => poly(c, [[x - 10, y - hh - 9], [x + 10, y - hh - 9], [x, y - hh + 2]]));

    // Lockout countdown bar along the bottom of the player's cursor.
    if (locked) {
      const k = sat(bout.lock[0] / bout.lockTime(0));
      const bw = card.w - 16;
      shape(c, ink, 0, () => c.roundRect(x - bw / 2 - 2, y + hh - 6, bw + 4, 10, 5));
      shape(c, "#2d2a3d", 0, () => c.roundRect(x - bw / 2, y + hh - 4, bw, 6, 3));
      if (k > 0.01) shape(c, red, 0, () => c.roundRect(x - bw / 2, y + hh - 4, bw * k, 6, 3));
    }

    if (bout.time < 4 && bout.round === 1) {
      lettering(c, "YOU", x, y - hh - 22, 22, paper);
    }
  }

  private drawFighter(c: Pen, s: Side, lay: Layout) {
    const { bout } = this;
    const f = lay.fighters[s];
    const face = s ? -1 : 1;
    const won = bout.verdict?.winner;
    const act = this.act[s];

    let cel: CelName = Cast.loop(idleLoop, this.now + s * 0.45, 5.5);
    let dy = 0;
    let turn = 0;

    if (won !== undefined) {
      cel = won === s ? "win" : "down";
      if (won === s) dy = -Math.abs(Math.sin(this.now * 9)) * 12;
    } else if (this.now < act.until) {
      cel = act.cel;
      if (cel === "win") dy = -Math.abs(Math.sin(this.now * 10)) * 10;
    } else if (bout.lock[s] > 0) {
      cel = "crouch";
      turn = Math.sin(this.now * 14) * 0.05;
    } else if (bout.cloud[s] > 0) {
      cel = "guard";
    } else if (bout.phase === "play" && this.hoverFor[s] > 0.45) {
      // Squinting intently at a chart!
      cel = "brace";
    }

    const h = this.squash[s] * (cel === "brace" ? 1 + Math.sin(this.now * 6) * 0.02 : 1);
    shape(c, "#0c10244d", 0, () => c.ellipse(f.x, f.y + 3, f.tall * 0.28, 8, 0, 0, Math.PI * 2));
    this.cast.draw(c, this.players[s], cel, f.x, f.y + dy, f.tall, {
      face,
      sx: 1 / h,
      sy: h,
      turn,
      tone: this.flash[s] > 0 ? paper : undefined,
    });

    // Dizzy orbiting stars while locked out.
    if (bout.lock[s] > 0) {
      for (let i = 0; i < 3; i++) {
        const a = this.now * 7 + (i * Math.PI * 2) / 3;
        shape(c, gold, 2.2, () => fourStar(c, f.x + Math.cos(a) * 28, f.y - f.tall - 6 + Math.sin(a) * 7, 6.5));
      }
    }

    // Flat cel storm cloud swirling around the rival's head when clouded.
    if (bout.cloud[s] > 0) {
      const k = Math.min(sat((this.now - this.cloudAt[s]) / 0.14), sat(bout.cloud[s] / 0.24));
      const r = 24 * k;
      if (r > 2) {
        const cy = f.y - f.tall * 0.78;
        const drift = Math.sin(this.now * 6) * 5;
        shape(c, "#4d5e87", 3.5, () => puffPath(c, f.x - 16 + drift, cy + 4, r * 0.9, 6, 0.4));
        shape(c, "#778bb8", 3.5, () => puffPath(c, f.x + 14 - drift, cy - 2, r, 6, 1.8));
        shape(c, "#b3c5e6", 0, () => puffPath(c, f.x + 8 - drift, cy - 7, r * 0.62, 6, 1.8));
      }
    }

    // Side color badge on the crow's nest rail under each pirate.
    shape(c, s ? blue : red, 3, () => c.roundRect(f.x - 18, f.y + 7, 36, 9, 4));
  }

  draw() {
    const { stage } = this;
    const c = stage.pen;
    const lay = this.layout();

    this.drawNightSky(c, lay);
    this.drawFighter(c, 0, lay);
    this.drawFighter(c, 1, lay);
    this.drawTarget(c, lay);
    this.drawBoardAndCards(c, lay);
    this.fx.draw(c);
  }

  hud(): Hud {
    const { bout } = this;
    const sideMeters = (s: Side) => {
      const foe = other(s);
      const list = [
        {
          label: "Cloud",
          value: bout.cloud[foe] > 0 ? sat(bout.cloud[foe] / sky.cloud) : bout.clouds[s],
          tone: "#64d3f0",
          hot: bout.cloud[foe] > 0,
        },
      ];
      if (bout.lock[s] > 0) {
        list.push({
          label: "Lock",
          value: sat(bout.lock[s] / bout.lockTime(s)),
          tone: red,
          hot: true,
        });
      }
      return list;
    };

    const hint =
      bout.cloud[0] > 0
        ? "Clouded! Wait for the sky to clear."
        : bout.lock[0] > 0
          ? "Wrong chart! Locked out."
          : bout.cloud[1] > 0
            ? "Rival clouded! Call the match ({A})."
            : bout.time > sky.sudden && !bout.verdict
              ? "Sudden death. Next chart wins."
              : bout.round === 1 && bout.time < 3.6
                ? "Match the top chart ({A}). Cloud rival ({B})."
                : bout.totalCharts === 9 && bout.score[0] + bout.score[1] === 4 && bout.t < 3.5
                  ? "Nine charts! Spot one odd star."
                  : undefined;

    return {
      goal: sky.goal,
      meters: [sideMeters(0), sideMeters(1)],
      middle: bout.time < sky.sudden ? String(Math.max(1, Math.ceil(sky.sudden - bout.time))) : "!",
      hint,
    };
  }
}

export default kit<Stars>({
  make: (o) => new Stars(o),
  mind: (b, side, skill, temper, seed) => new StarsMind(b, side, skill, temper, seed),
  Scene: StarsScene,
});
