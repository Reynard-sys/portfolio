import { backdrop } from "../core/backdrop";
import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import { Cast, CelName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, blue, ease, gold, ink, lettering, paper, poly, red, sat, shape } from "../core/stage";
import { Glyphs, GlyphsMind, colOf, rowOf, rune } from "./glyphs";
import { tallScreen } from "./parlour";
import { kit } from "./roster";
import { turnClock } from "./turnClock";

/** Six jewel hues for lit glyphs, paired by kindred carved family (0-1, 2-3, 4-5). */
const glyphFill = ["#3ce3d0", "#4bb8ff", "#ffdc4b", "#ff9340", "#ff5c77", "#c58bff"] as const;
const glyphBack = ["#144d54", "#173c68", "#574115", "#5a2f15", "#591d30", "#3a225c"] as const;
const glyphPitch = [0.78, 0.9, 1.04, 1.18, 1.34, 1.52] as const;
const sideFill = [red, blue] as const;
const sideLight = ["#ff8a7a", "#78c2ff"] as const;

type Layout = {
  tall: boolean;
  focus: { x: number; y: number; w: number; h: number };
  ground: number;
  pirateX: readonly [number, number];
  pirateTall: number;
  slab: { x: number; y: number; w: number; h: number; pad: number; gap: number };
  ribbonY: number;
  clockY: number;
  clockW: number;
};

/**
 * Six original invented carved glyphs (not any real script).
 * Families: 0/1 curved arcs, 2/3 angular facets, 4/5 three-spoke emblems.
 */
function drawGlyph(c: Pen, id: number, cx: number, cy: number, r: number, color: string, outline: string, carved = false) {
  const stroke = (path: () => void, scale = 1) => {
    if (carved) {
      // Chiseled stone bevel: bright lower lip, then deep carved groove on top.
      c.save();
      c.translate(2.5, 3);
      c.beginPath();
      path();
      c.lineWidth = r * 0.24 * scale;
      c.strokeStyle = outline;
      c.stroke();
      c.restore();

      c.beginPath();
      path();
      c.lineWidth = r * 0.23 * scale;
      c.strokeStyle = color;
      c.stroke();
      return;
    }
    c.beginPath();
    path();
    c.lineWidth = r * 0.36 * scale;
    c.strokeStyle = outline;
    c.stroke();
    c.lineWidth = r * 0.22 * scale;
    c.strokeStyle = color;
    c.stroke();
    c.lineWidth = r * 0.07 * scale;
    c.strokeStyle = paper;
    c.stroke();
  };

  const dot = (x: number, y: number, rad: number) => {
    if (carved) {
      shape(c, outline, 0, () => c.arc(x + 2, y + 2.5, rad, 0, 7));
      shape(c, color, 0, () => c.arc(x, y, rad, 0, 7));
    } else {
      shape(c, color, r * 0.08, () => c.arc(x, y, rad, 0, 7), outline);
      shape(c, paper, 0, () => c.arc(x - rad * 0.2, y - rad * 0.2, rad * 0.34, 0, 7));
    }
  };

  c.save();
  c.translate(cx, cy);
  c.lineCap = "round";
  c.lineJoin = "round";

  switch (id) {
    case 0: {
      // Tide Bowl: deep upward crescent cradle with outward winged tips + hovering orb (twin of Deep Arch, distinct from Three-Fork).
      stroke(() => {
        c.arc(0, -r * 0.16, r * 0.66, 0.12 * Math.PI, 0.88 * Math.PI);
      });
      // Outward flared wing ticks on left and right rim.
      stroke(() => {
        c.moveTo(-r * 0.62, r * 0.08);
        c.lineTo(-r * 0.88, -r * 0.12);
        c.moveTo(r * 0.62, r * 0.08);
        c.lineTo(r * 0.88, -r * 0.12);
      }, 0.88);
      // Floating crescent-core orb inside the bowl.
      dot(0, -r * 0.24, r * 0.22);
      break;
    }
    case 1: {
      // Deep Arch: downward bridge dome + horizontal footing bar + hanging center drop.
      stroke(() => {
        c.arc(0, r * 0.22, r * 0.68, 1.12 * Math.PI, 1.88 * Math.PI);
      });
      stroke(() => {
        c.moveTo(-r * 0.76, r * 0.66);
        c.lineTo(r * 0.76, r * 0.66);
      });
      dot(0, r * 0.16, r * 0.21);
      break;
    }
    case 2: {
      // Hollow Eye: wide horizontal lozenge + center pupil + top/bottom ticks.
      stroke(() => {
        poly(c, [
          [-r * 0.82, 0],
          [0, -r * 0.56],
          [r * 0.82, 0],
          [0, r * 0.56],
        ]);
      }, 0.92);
      stroke(() => {
        c.moveTo(0, -r * 0.58);
        c.lineTo(0, -r * 0.84);
        c.moveTo(0, r * 0.58);
        c.lineTo(0, r * 0.84);
      }, 0.85);
      dot(0, 0, r * 0.2);
      break;
    }
    case 3: {
      // Pinched Blade: tall crossed hourglass with top/bottom caps and waist pips.
      stroke(() => {
        c.moveTo(-r * 0.58, -r * 0.72);
        c.lineTo(r * 0.58, -r * 0.72);
        c.lineTo(-r * 0.58, r * 0.72);
        c.lineTo(r * 0.58, r * 0.72);
        c.closePath();
      }, 0.92);
      dot(-r * 0.62, 0, r * 0.15);
      dot(r * 0.62, 0, r * 0.15);
      break;
    }
    case 4: {
      // Three-Fork: central mast splitting into twin sweeping antlers + low crossbar.
      stroke(() => {
        c.moveTo(0, r * 0.78);
        c.lineTo(0, -r * 0.76);
      });
      stroke(() => {
        c.moveTo(-r * 0.68, -r * 0.54);
        c.quadraticCurveTo(-r * 0.42, r * 0.04, 0, r * 0.04);
        c.quadraticCurveTo(r * 0.42, r * 0.04, r * 0.68, -r * 0.54);
      }, 0.95);
      stroke(() => {
        c.moveTo(-r * 0.46, r * 0.46);
        c.lineTo(r * 0.46, r * 0.46);
      }, 0.88);
      break;
    }
    default: {
      // Spoked Coil: bold 3/4 open ring with 3 chunky radial fins and center core.
      stroke(() => {
        c.arc(0, 0, r * 0.5, 0.18 * Math.PI, 1.54 * Math.PI);
      }, 1.02);
      stroke(() => {
        for (const a of [-Math.PI / 2, (5 * Math.PI) / 6, Math.PI / 6]) {
          c.moveTo(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52);
          c.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
        }
      }, 0.94);
      dot(0, 0, r * 0.2);
      break;
    }
  }
  c.restore();
}

export class GlyphsScene extends Scene<Glyphs> {
  private squash = [1, 1];
  private actedAt = [-9, -9];
  private act: [CelName, CelName] = ["reach", "reach"];
  private tilePop = [0, 0, 0, 0, 0, 0];
  private slabSplit = 0;
  private banner = { text: "", fill: gold, for: 0 };

  private get g(): Layout {
    const tall = tallScreen(this.stage);
    if (tall) {
      return {
        tall: true,
        focus: { x: 170, y: 12, w: 620, h: 742 },
        ground: 266,
        pirateX: [292, 668],
        pirateTall: 212,
        slab: { x: 192, y: 378, w: 576, h: 356, pad: 18, gap: 14 },
        ribbonY: 298,
        clockY: 344,
        clockW: 248,
      };
    }
    return {
      tall: false,
      focus: { x: 0, y: 20, w: 960, h: 500 },
      ground: 486,
      pirateX: [142, 818],
      pirateTall: 230,
      slab: { x: 252, y: 184, w: 456, h: 288, pad: 16, gap: 12 },
      ribbonY: 102,
      clockY: 148,
      clockW: 216,
    };
  }

  focus() {
    return this.g.focus;
  }

  spot(side: Side) {
    const { g } = this;
    return { x: g.pirateX[side], y: g.ground - g.pirateTall * 0.55 };
  }

  private tileRect(id: number) {
    const { x, y, w, h, pad, gap } = this.g.slab;
    const tw = (w - pad * 2 - gap * (rune.cols - 1)) / rune.cols;
    const th = (h - pad * 2 - gap * (rune.rows - 1)) / rune.rows;
    const c = colOf(id),
      r = rowOf(id);
    const tx = x + pad + c * (tw + gap);
    const ty = y + pad + r * (th + gap);
    return { x: tx, y: ty, w: tw, h: th, cx: tx + tw / 2, cy: ty + th / 2 };
  }

  private does(side: Side, cel: CelName, squash = 1.07) {
    this.act[side] = cel;
    this.actedAt[side] = this.now;
    this.squash[side] = squash;
  }

  cue(c: Cue) {
    const { fx, sound, stage, bout } = this;
    const s = c.side ?? 0;
    const gid = c.x ?? 0;
    switch (c.kind) {
      case "slab":
        this.slabSplit = 0;
        sound.play("ready", 0.55, 0.9);
        this.banner = { text: `SLAB ${bout.slab}`, fill: gold, for: 0.55 };
        break;
      case "show_glyph": {
        const t = this.tileRect(gid);
        this.tilePop[gid] = 1;
        sound.play("pick", 0.55, glyphPitch[gid]);
        sound.play("wood", 0.25, glyphPitch[gid]);
        fx.ring(t.cx, t.cy, 44, glyphFill[gid]);
        break;
      }
      case "turn":
        sound.play("step", 0.5);
        this.does(s, "crouch", 0.95);
        break;
      case "cursor":
        sound.play("tick", 0.35, 1.15);
        break;
      case "right": {
        const t = this.tileRect(gid);
        this.tilePop[gid] = 1;
        this.does(s, "reach", 1.06);
        sound.play("pick", 0.6, glyphPitch[gid]);
        sound.play("wood", 0.35, glyphPitch[gid]);
        fx.star(t.cx, t.cy, 34, paper, glyphFill[gid]);
        fx.puff(t.cx, t.cy + t.h * 0.3, 3, 9, 75, "#d4cabd", "#8d847c");
        break;
      }
      case "add_start":
        sound.play("ready", 0.55, 1.18);
        if (s === 0) fx.word("ADD ONE!", 480, this.g.tall ? 148 : this.g.slab.y + this.g.slab.h / 2, 44, gold, 0.65);
        break;
      case "added": {
        const t = this.tileRect(gid);
        this.tilePop[gid] = 1.2;
        this.does(s, "strike", 1.1);
        sound.play("ready", 0.7, glyphPitch[gid]);
        sound.play("thud", 0.45, 0.95);
        fx.star(t.cx, t.cy, 52, paper, gold);
        fx.ring(t.cx, t.cy, 66, glyphFill[gid]);
        fx.shards(t.cx, t.cy, 6, 220, glyphFill[gid], ink);
        break;
      }
      case "peek":
        this.does(s, "guard", 1.08);
        sound.play("ready", 0.8, 1.25);
        sound.play("gasp", 0.35);
        fx.word(s === 0 ? "PEEK!" : "RIVAL PEEKS!", 480, this.g.tall ? 176 : this.g.slab.y + this.g.slab.h / 2, 46, "#7df2e6", 0.9);
        break;
      case "peek_done":
        sound.play("tick", 0.5, 1.3);
        break;
      case "flaw": {
        const t = this.tileRect(gid);
        this.tilePop[gid] = 0.8;
        this.does(s, "coil", 0.92);
        sound.play("wood", 0.55, 0.52);
        sound.play("step", 0.45, 0.6);
        fx.puff(t.cx, t.cy, 4, 11, 80, "#d8cbb8", "#6d645f");
        break;
      }
      case "false_call":
        this.does(s, "hurt", 0.93);
        sound.play("bad", 0.45, 0.8);
        fx.word("CLEAN!", 480, this.g.slab.y + 34, 30, paper, 0.7);
        break;
      case "caught": {
        const t = this.tileRect(gid);
        this.does(s, "strike", 1.14);
        this.does(other(s), "hurt", 0.88);
        sound.play("whistle", 0.85);
        sound.duck(0.5);
        fx.word(s === 0 ? "CAUGHT! +TIME" : "CAUGHT!", 480, this.g.slab.y + 30, 56, gold, 1.15);
        fx.star(t.cx, t.cy, 88, paper, gold);
        fx.shards(t.cx, t.cy, 14, 380, gold, ink);
        break;
      }
      case "slip": {
        const t = this.tileRect(gid);
        this.does(s, "hurt", 0.9);
        sound.play("bad", 0.7);
        sound.play("crack", 0.6);
        stage.shake(0.26);
        fx.shards(t.cx, t.cy, 8, 260, "#c8beb2", ink);
        fx.word("CRACKED!", t.cx, t.cy - 18, 34, "#ffb648", 0.85);
        break;
      }
      case "hurry":
        sound.play("count", 0.5);
        break;
      case "shatter": {
        const loser = other(s);
        this.slabSplit = 1;
        this.does(s, "win", 1.12);
        this.does(loser, "hurt", 0.88);
        sound.play("crack", 1);
        sound.play("slam", 0.85);
        sound.play(s === 0 ? "point" : "bad", 0.9);
        const cx = 480,
          cy = this.g.slab.y + this.g.slab.h / 2;
        this.impact(bout.verdict ? "final" : "heavy", cx, cy);
        fx.shards(cx, cy, 18, 420, "#bfb4a6", ink);
        fx.puff(cx, cy, 8, 22, 140, "#dfd6c8", "#8f857b");
        if (c.text === "timeout") fx.word("TIME UP!", 480, this.g.slab.y + 34, 52, red, 1.1);
        else if (c.text !== "caught") fx.word(s === 0 ? "SLAB WON!" : "SLAB LOST!", 480, this.g.slab.y + 34, 52, s === 0 ? gold : red, 1.1);
        if (s === 0) fx.confetti(this.g.pirateX[0], this.g.ground - this.g.pirateTall, 22);
        break;
      }
      case "verdict":
        sound.play("cheer", 1);
        fx.confetti(this.g.pirateX[s], this.g.ground - this.g.pirateTall, 48);
        break;
    }
  }

  step(dt: number) {
    super.step(dt);
    this.banner.for = Math.max(0, this.banner.for - dt);
    for (let i = 0; i < rune.glyphs; i++) this.tilePop[i] = ease(this.tilePop[i], 0, 12, dt);
    for (const s of [0, 1]) this.squash[s] = ease(this.squash[s], 1, 11, dt);
    if (this.bout.phase === "resolve") this.slabSplit = ease(this.slabSplit, 1.35, 6, dt);
    else this.slabSplit = ease(this.slabSplit, 0, 10, dt);
  }

  private cel(s: Side): CelName {
    const { bout } = this;
    const since = this.now - this.actedAt[s];
    if (bout.verdict) return bout.verdict.winner === s ? "win" : since < 1.1 ? "hurt" : "down";
    if (bout.phase === "resolve") return bout.slabWinner === s ? "win" : "hurt";
    if (since < 0.3) return this.act[s];
    if (bout.phase === "show" || bout.phase === "peek") return "brace";
    if (bout.phase === "flaw") return s === bout.actor ? "coil" : "windup";
    if (bout.phase === "repeat" || bout.phase === "add") {
      if (s === bout.actor) return bout.clock < 0.8 ? "coil" : "crouch";
      return "brace";
    }
    return Cast.loop(idleLoop, this.now + s * 0.55, 4.8);
  }

  private drawPirate(c: Pen, s: Side) {
    const { bout, g } = this;
    let x = g.pirateX[s];
    if (bout.freeze > 0 && bout.phase === "resolve" && bout.slabWinner !== s) x += Math.sin(this.now * 130) * 6;
    const active = (bout.phase === "repeat" || bout.phase === "add") && bout.actor === s;
    const lean = active ? (s ? -0.025 : 0.025) : bout.phase === "flaw" && bout.watcher === s ? (s ? -0.04 : 0.04) : 0;
    const h = this.squash[s];
    shape(c, "#0c10244d", 0, () => c.ellipse(x, g.ground + 6, 62, 10, 0, 0, 7));
    this.cast.draw(c, this.players[s], this.cel(s), x, g.ground + 4, g.pirateTall, {
      face: s ? -1 : 1,
      sx: 1 / h,
      sy: h,
      turn: lean,
    });
  }

  /** Sequence progress ribbon above the slab: one stone bead per glyph in the row + add slot. */
  private drawRibbon(c: Pen) {
    const { bout, g } = this;
    const n = Math.max(rune.startLen, bout.rowLen);
    const showPlus = bout.phase === "repeat" || bout.phase === "add" || bout.phase === "flaw";
    const total = n + (showPlus ? 1 : 0);
    const maxW = g.slab.w - 36;
    const spacing = Math.min(44, maxW / Math.max(1, total));
    const r = Math.min(16, spacing * 0.39);
    const startX = 480 - ((total - 1) * spacing) / 2;
    const y = g.ribbonY;

    // Backing stone rail.
    const railW = Math.max(210, total * spacing + 34);
    shape(c, "#252c44", 4.5, () => c.roundRect(480 - railW / 2, y - 24, railW, 48, 24));
    shape(c, "#384263", 0, () => c.roundRect(480 - railW / 2 + 6, y - 19, railW - 12, 16, 10));

    for (let i = 0; i < n; i++) {
      const bx = startX + i * spacing;
      let fill = "#495272";
      let rad = r;
      if (bout.phase === "show" || bout.phase === "peek") {
        if (i === bout.showIdx && bout.shownGlyph >= 0) {
          fill = glyphFill[bout.shownGlyph];
          rad = r * 1.24;
        } else if (i < bout.showIdx) {
          fill = "#838fa8";
        }
      } else if (bout.phase === "repeat" || bout.phase === "add" || bout.phase === "pass" || bout.phase === "flaw") {
        if (i < bout.progress) {
          const gVal = bout.revealed[i];
          fill = gVal !== undefined ? glyphFill[gVal] : gold;
        } else if (i === bout.progress && bout.phase === "flaw") {
          fill = "#ffb648";
          rad = r * (1.15 + Math.sin(this.now * 26) * 0.12);
        } else if (i === bout.progress && bout.phase === "repeat") {
          fill = sideFill[bout.actor];
          rad = r * (1.12 + Math.sin(this.now * 10) * 0.08);
        } else if (bout.phase === "pass" && i === n - 1) {
          fill = gold;
          rad = r * 1.22;
        }
      } else if (bout.phase === "resolve") {
        fill = sideFill[bout.slabWinner];
      }
      shape(c, fill, 3.5, () => c.arc(bx, y, rad, 0, 7));
      if (i < bout.progress && (bout.phase === "repeat" || bout.phase === "add" || bout.phase === "flaw")) {
        shape(c, paper, 0, () => c.arc(bx - rad * 0.22, y - rad * 0.24, rad * 0.3, 0, 7));
      }
    }

    if (showPlus) {
      const px = startX + n * spacing;
      const adding = bout.phase === "add";
      const rad = adding ? r * (1.2 + Math.sin(this.now * 12) * 0.1) : r;
      shape(c, adding ? gold : "#2d3550", 3.5, () => c.arc(px, y, rad, 0, 7));
      lettering(c, "+", px, y + 1, rad * 1.5, adding ? ink : "#95a3c4", { rim: 0 });
    }
  }

  /** Side badges aligned cleanly left and right of the turnClock (never overlapping it). */
  private drawSideBadges(c: Pen) {
    const { bout, g } = this;
    const { x, w } = g.slab;
    const by = g.clockY + 5;
    for (const s of [0, 1] as const) {
      const bx = s === 0 ? x + 26 : x + w - 26;
      const dir = s === 0 ? 1 : -1;
      // Peek crystal badge (lit teal when available, dark broken socket when spent).
      const hasPeek = bout.peekLeft[s];
      shape(c, hasPeek ? "#22344d" : "#242636", 3.5, () => c.roundRect(bx - 22, by - 16, 44, 32, 9));
      if (hasPeek) {
        shape(c, "#4ce8dc", 2.8, () => poly(c, [[bx, by - 11], [bx + 12, by], [bx, by + 11], [bx - 12, by]]));
        if (s === 0) {
          if (this.stage.names.b === "Blue") shape(c, blue, 2, () => c.arc(bx, by, 5, 0, 7));
          else lettering(c, this.stage.names.b, bx, by + 0.5, 13, ink, { rim: 0 });
        } else shape(c, paper, 0, () => c.arc(bx, by, 3.6, 0, 7));
      } else {
        shape(c, "#4d5268", 0, () => poly(c, [[bx - 7, by - 5], [bx + 7, by + 5], [bx + 4, by + 8], [bx - 10, by - 2]]));
        shape(c, "#4d5268", 0, () => poly(c, [[bx + 7, by - 5], [bx - 7, by + 5], [bx - 4, by + 8], [bx + 10, by - 2]]));
      }

      // Two intact/cracked stone pips right beside the peek socket toward center.
      for (let i = 0; i < rune.cracksMax; i++) {
        const px = bx + dir * (38 + i * 22);
        const intact = i < rune.cracksMax - bout.cracks[s];
        shape(c, intact ? sideFill[s] : "#2b2f44", 3, () => c.arc(px, by, intact ? 8 : 6.5, 0, 7));
        if (intact) shape(c, sideLight[s], 0, () => c.arc(px - 2, by - 2.5, 2.5, 0, 7));
      }

      // Sharp-eye bonus plaque anchored cleanly on the upper corner of their side of the slab.
      if (bout.bonus[s] > 0) {
        const tx = s === 0 ? x + 52 : x + w - 52,
          ty = g.slab.y + 2;
        shape(c, "#252c44", 3, () => c.roundRect(tx - 40, ty - 12, 80, 24, 9), gold);
        lettering(c, "+TIME", tx, ty + 1, 15, gold, { rim: 0.12 });
      }
    }
  }

  /** Flat cel cave crystals sprouting at the bottom corners of the monolith. */
  private drawCrystals(c: Pen, sx: number, sy: number, sw: number, sh: number) {
    const base = sy + sh;
    const inset = this.g.tall ? 14 : 0;
    for (const k of [-1, 1]) {
      const ox = k < 0 ? sx - 4 + inset : sx + sw + 4 - inset;
      shape(c, "#2c9b9b", 4, () =>
        poly(c, [
          [ox, base + 8],
          [ox + k * 24, base - 36],
          [ox + k * 12, base - 54],
          [ox - k * 10, base - 16],
          [ox - k * 8, base + 8],
        ]),
      );
      shape(c, "#5de0d8", 0, () =>
        poly(c, [
          [ox + k * 2, base + 2],
          [ox + k * 18, base - 33],
          [ox + k * 11, base - 46],
          [ox - k * 2, base - 14],
        ]),
      );
      shape(c, "#257f86", 4, () =>
        poly(c, [
          [ox - k * 14, base + 10],
          [ox - k * 30, base - 18],
          [ox - k * 18, base - 28],
          [ox - k * 2, base + 10],
        ]),
      );
    }
  }

  private drawSlab(c: Pen) {
    const { bout, g } = this;
    const { x, y, w, h } = g.slab;
    const split = this.slabSplit;

    // Ground contact shadow + carved stone plinth under the monolith.
    shape(c, "#0c10244d", 0, () => c.ellipse(480, y + h + 16, w * 0.55, 14, 0, 0, 7));
    shape(c, "#6f6760", 4.5, () => poly(c, [[x + 12, y + h - 4], [x + w - 12, y + h - 4], [x + w + 8, y + h + 12], [x - 8, y + h + 12]]));

    // Draw the carved stone monolith (splits open dramatically on shatter!).
    const drawHalf = (half: -1 | 1) => {
      c.save();
      if (split > 0.02) {
        c.translate(480 + half * split * 26, y + h);
        c.rotate(half * split * 0.08);
        c.translate(-480, -(y + h));
      }
      // Outer dark basalt rim + main limestone face.
      const cham = 18;
      const outlinePath = () => {
        if (split <= 0.02) {
          poly(c, [
            [x + cham, y],
            [x + w - cham, y],
            [x + w, y + cham],
            [x + w, y + h - 8],
            [x + w - 10, y + h],
            [x + 10, y + h],
            [x, y + h - 8],
            [x, y + cham],
          ]);
        } else if (half < 0) {
          poly(c, [
            [x + cham, y],
            [476, y],
            [490, y + h * 0.34],
            [466, y + h * 0.66],
            [482, y + h],
            [x + 10, y + h],
            [x, y + h - 8],
            [x, y + cham],
          ]);
        } else {
          poly(c, [
            [484, y],
            [x + w - cham, y],
            [x + w, y + cham],
            [x + w, y + h - 8],
            [x + w - 10, y + h],
            [488, y + h],
            [474, y + h * 0.66],
            [496, y + h * 0.34],
          ]);
        }
      };
      shape(c, "#9d9286", 5.5, outlinePath);
      // Top sunlit bevel strip.
      c.save();
      c.beginPath();
      outlinePath();
      c.clip();
      shape(c, "#bfb4a6", 0, () => c.rect(x, y, w, 15));
      shape(c, "#736a63", 0, () => c.rect(x, y + h - 14, w, 16));
      c.restore();
      shape(c, null, 5.5, outlinePath);
      c.restore();
    };

    if (split > 0.02) {
      drawHalf(-1);
      drawHalf(1);
    } else {
      drawHalf(-1);
      // Recessed dark slate tray for the 6 glyph stones.
      shape(c, "#252b42", 4.5, () => c.roundRect(x + 10, y + 10, w - 20, h - 20, 12));
    }

    this.drawCrystals(c, x, y, w, h);

    // Hairline cracks carved onto a pirate's side of the slab if they took a slip.
    if (split <= 0.02) {
      for (const s of [0, 1] as const) {
        if (bout.cracks[s] <= 0) continue;
        const cx = s === 0 ? x + 6 : x + w - 6;
        const dir = s === 0 ? 1 : -1;
        c.beginPath();
        c.moveTo(cx, y + 48);
        c.lineTo(cx + dir * 24, y + 70);
        c.lineTo(cx + dir * 12, y + 96);
        c.lineTo(cx + dir * 32, y + 124);
        c.lineWidth = 5;
        c.strokeStyle = ink;
        c.stroke();
        c.lineWidth = 2;
        c.strokeStyle = "#ff8a5c";
        c.stroke();
      }
    }

    if (split > 0.15) return;

    // Draw the 6 carved glyph tiles.
    const activeTurn = bout.phase === "repeat" || bout.phase === "add";
    for (let id = 0; id < rune.glyphs; id++) {
      const t = this.tileRect(id);
      const isShown = (bout.phase === "show" || bout.phase === "peek") && bout.shownGlyph === id;
      const isLit = isShown || (bout.litFor > 0 && bout.litGlyph === id);
      const isFlaw = bout.phase === "flaw" && bout.flawGlyph === id;
      const isCursor = activeTurn && bout.cursor === id;
      const pop = this.tilePop[id];

      const jitterX = isFlaw ? Math.sin(this.now * 68) * 4.5 : 0;
      const scale = 1 + pop * 0.065;
      const glyphR = Math.min(t.w, t.h) * 0.34;

      c.save();
      c.translate(t.cx + jitterX, t.cy);
      c.scale(scale, scale);

      const hw = t.w / 2,
        hh = t.h / 2;

      // Stone tile body (two flat tones + ink rim).
      const face = isFlaw ? "#6c3921" : isLit ? glyphBack[id] : "#595562";
      const bevel = isFlaw ? "#ffb648" : isLit ? glyphFill[id] : "#787382";
      const lip = isFlaw ? "#3d1e12" : isLit ? "#151a30" : "#3a3848";

      shape(c, face, 4.5, () => c.roundRect(-hw, -hh, t.w, t.h, 13));
      shape(c, bevel, 0, () => c.roundRect(-hw + 4, -hh + 4, t.w - 8, 9, 5));
      shape(c, lip, 0, () => c.roundRect(-hw + 4, hh - 12, t.w - 8, 8, 4));
      shape(c, null, 4.5, () => c.roundRect(-hw, -hh, t.w, t.h, 13));

      // Crisp inner highlight frame when lit, or jewel corner gem + accent lip when unlit so shape & bead colour reinforce each other.
      if (isLit || isFlaw) {
        shape(c, null, 4, () => c.roundRect(-hw + 7, -hh + 7, t.w - 14, t.h - 14, 8), isFlaw ? "#ffb648" : glyphFill[id]);
      } else {
        // Subtle colour-matched jewel gem in the top-left corner and thin bottom inlay bar linking each tile to its ribbon bead colour.
        const gx = -hw + 16,
          gy = -hh + 17;
        shape(c, glyphFill[id], 2.5, () => poly(c, [[gx, gy - 7.5], [gx + 7.5, gy], [gx, gy + 7.5], [gx - 7.5, gy]]));
        shape(c, glyphFill[id], 0, () => c.roundRect(-hw + 14, hh - 9.5, t.w - 28, 4, 2));
      }

      // The carved glyph itself!
      if (isFlaw) {
        drawGlyph(c, id, 0, 0, glyphR, "#ffb648", ink, false);
      } else if (isLit) {
        drawGlyph(c, id, 0, 0, glyphR, glyphFill[id], ink, false);
      } else {
        drawGlyph(c, id, 0, 0, glyphR, "#202338", "#807a8a", true);
      }

      // Active cursor brackets (red for player, blue for rival, gold when adding a new glyph).
      if (isCursor) {
        const frameColor = bout.phase === "add" ? gold : sideFill[bout.actor];
        const pulse = Math.sin(this.now * 11) * 2.5;
        const bx = hw + 3 + pulse,
          by = hh + 3 + pulse,
          arm = 24;
        for (const [lw, col] of [
          [11, ink],
          [6, frameColor],
        ] as const) {
          c.beginPath();
          for (const [sx, sy] of [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ] as const) {
            c.moveTo(sx * bx, sy * (by - arm));
            c.lineTo(sx * bx, sy * by);
            c.lineTo(sx * (bx - arm), sy * by);
          }
          c.lineWidth = lw;
          c.strokeStyle = col;
          c.stroke();
        }
        // Crisp inner corner diamond marker on the player's cursor (stays inside the slab!).
        if (bout.actor === 0) {
          shape(c, frameColor, 3, () => poly(c, [[0, -hh - 1], [10, -hh + 10], [-10, -hh + 10]]));
        }
      }

      c.restore();
    }

    // Blunder tell during rival's flaw: clear warm call-out pill for the watcher.
    if (bout.phase === "flaw" && bout.actor === 1 && !bout.callLocked) {
      const t = this.tileRect(bout.flawGlyph);
      const bob = Math.sin(this.now * 24) * 3;
      const py = t.cy - t.h * 0.44 + bob;
      const touch = this.stage.names.b === "Blue";
      shape(c, "#ffb648", 4.5, () => c.roundRect(t.cx - 60, py - 20, 120, 40, 20));
      if (touch) {
        shape(c, blue, 3, () => c.arc(t.cx - 38, py, 10, 0, 7));
        lettering(c, "CALL!", t.cx + 12, py + 1, 21, ink, { rim: 0 });
      } else {
        lettering(c, this.stage.keyed("{B} CALL!"), t.cx, py + 1, 22, ink, { rim: 0 });
      }
    }
  }

  private drawClock(c: Pen) {
    const { bout, g } = this;
    const x = 480 - g.clockW / 2;
    if (bout.phase === "repeat" || bout.phase === "add") {
      const k = sat(bout.clock / Math.max(0.1, bout.clockMax));
      turnClock(c, x, g.clockY, g.clockW, k, bout.actor, this.now, bout.clock < 0.75);
      return;
    }
    if (bout.phase === "flaw") {
      const max = bout.cracks[bout.actor] === 0 ? rune.flawFirst : rune.flawSecond;
      turnClock(c, x, g.clockY, g.clockW, sat(bout.wait / max), bout.watcher, this.now, true);
      return;
    }
    // Resting clock rail during show/peek/pass.
    shape(c, "#3a2236", 3, () => c.roundRect(x - 2, g.clockY - 2, g.clockW + 4, 14, 7));
  }

  draw() {
    const { stage, bout, g } = this;
    const c = stage.pen;
    const backW = g.tall ? 1140 : Math.max(1220, (stage.right - stage.left) * 1.04);
    backdrop(c, stage, this.cast, "cave", g.ground - (g.tall ? 4 : 18), backW, 480, 0.85);

    this.drawPirate(c, 0);
    this.drawPirate(c, 1);
    this.drawRibbon(c);
    this.drawClock(c);
    this.drawSlab(c);
    this.drawSideBadges(c);

    // Clear phase tag: placed between the two pirates on portrait, or above active pirate on wide (never covering glyphs or HUD hint).
    if (this.banner.for > 0) {
      lettering(c, this.banner.text, 480, g.tall ? 146 : g.ribbonY, 34, this.banner.fill);
    } else if (g.tall) {
      if (bout.phase === "show") lettering(c, "WATCH", 480, 146, 30, paper);
      else if (bout.phase === "add") lettering(c, bout.actor === 0 ? "ADD ONE!" : "ADDING...", 480, 146, 28, gold);
      else if (bout.phase === "repeat") lettering(c, bout.actor === 0 ? "YOUR TURN" : "THEIR TURN", 480, 146, 26, sideLight[bout.actor]);
    } else if (bout.phase === "repeat" || bout.phase === "add") {
      // Compact badge right above the active pirate's head — clear of top-center HUD hint!
      const px = g.pirateX[bout.actor];
      const py = g.ground - g.pirateTall - 26;
      const label = bout.phase === "add" ? (bout.actor === 0 ? "ADD ONE" : "ADDING") : bout.actor === 0 ? "YOUR TURN" : "RIVAL";
      lettering(c, label, px, py, 24, bout.phase === "add" ? gold : sideLight[bout.actor]);
    }

    this.fx.draw(c);
  }

  hud(): Hud {
    const { bout } = this;
    const { phase, actor, slab, callLocked, peekLeft, clock } = bout;
    let hint: string | undefined;
    if (!bout.verdict) {
      if (phase === "show") hint = "Watch the carved glyphs.";
      else if (phase === "peek") hint = actor === 0 ? "Showing the row again." : "They spent their peek.";
      else if (phase === "flaw") hint = actor === 1 ? (!callLocked ? "Wrong glyph! Press {B} to call it." : "They slipped!") : "Wrong glyph!";
      else if (phase === "add") hint = actor === 0 ? "Now add one glyph of your choice ({A})." : "Watch what they add.";
      else if (phase === "repeat") {
        if (actor === 0) hint = slab === 1 ? (peekLeft[0] ? "Repeat the row with {A}. {B} peeks once." : "Repeat the row with {A}.") : undefined;
        else if (slab === 1 && !callLocked) hint = "Watch closely. Press {B} if they slip.";
      }
    }
    const middle =
      phase === "repeat" || phase === "add"
        ? String(Math.max(0, Math.ceil(clock)))
        : phase === "show" || phase === "peek"
          ? `${bout.rowLen}`
          : "";
    return {
      goal: rune.goal,
      meters: [[], []],
      middle,
      hint,
    };
  }
}

export default kit<Glyphs>({
  make: (o) => new Glyphs(o),
  mind: (b, side, skill, temper, seed) => new GlyphsMind(b, side, skill, temper, seed),
  Scene: GlyphsScene,
});
