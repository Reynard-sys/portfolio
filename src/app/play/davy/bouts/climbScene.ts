import type { Cue, Side } from "../core/bout";
import { other } from "../core/bout";
import type { CelName, PropName } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, lettering, mix, paper, poly, puffPath, red, sat, shape } from "../core/stage";
import { Climb, ClimbMind, Climber, Yard, rig } from "./climb";
import { posed } from "./figure";
import { kit } from "./roster";

const middle = ((rig.ropes - 1) * rig.gap) / 2,
  tall = 156,
  tell = "#ff7a2e",
  mine = ["#ff5a4c", "#3aa2ff"] as const;
const ropeX = (rope: number) => rope * rig.gap;

let strand: HTMLCanvasElement | null = null;
/** One length of rope, drawn once and laid end to end. */
function ropeTile() {
  if (strand) return strand;
  const t = (strand = document.createElement("canvas"));
  t.width = 48;
  t.height = 300;
  const c = t.getContext("2d")!;
  c.scale(2, 2);
  c.fillStyle = ink;
  c.fillRect(3, 0, 18, 150);
  c.fillStyle = "#e0b06c";
  c.fillRect(6, 0, 12, 150);
  c.save();
  c.beginPath();
  c.rect(6, 0, 12, 150);
  c.clip();
  c.strokeStyle = "#a36f35";
  c.lineWidth = 3;
  for (let y = -15; y < 165; y += 15) {
    c.beginPath();
    c.moveTo(4, y + 10);
    c.quadraticCurveTo(12, y + 8, 20, y);
    c.stroke();
  }
  c.restore();
  shape(c, "#c08a49", 3, () => c.roundRect(2, 62, 20, 22, 7));
  shape(c, "#e9c184", 0, () => c.roundRect(5, 65, 9, 8, 4));
  return t;
}

export class ClimbScene extends Scene<Climb> {
  private squash = [1, 1];
  private flash = [0, 0];
  private view = { top: 0, bottom: 0 };

  private far() {
    const [a, b] = this.bout.men;
    return Math.abs(a.h - b.h) > 380;
  }
  focus() {
    const [a, b] = this.bout.men;
    const high = this.far() ? a.h + 60 : Math.max(a.h, b.h),
      low = this.far() ? a.h - 60 : Math.min(a.h, b.h);
    const top = Math.min(high + 390, rig.top + 330),
      bottom = Math.max(-120, Math.min(low - 110, top - 620));
    return { x: middle - 325, y: -top, w: 684, h: top - bottom };
  }
  spot(side: Side) {
    const m = this.bout.men[side];
    return { x: ropeX(m.lane), y: -m.h - 90 };
  }
  private at(side: Side) {
    const m = this.bout.men[side];
    return { x: ropeX(m.lane) + (side ? 26 : -26), y: -m.h - 80 };
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this,
      s = c.side ?? 0,
      m = this.bout.men[s],
      { x, y } = this.at(s),
      top = this.view.top + 70;
    const loud = s ? 0.5 : 1;
    switch (c.kind) {
      case "pull": {
        const power = c.power ?? 0.6;
        sound.play(power > 0.8 ? "pick" : "row", 0.6 * loud, 0.85 + 0.07 * m.chain);
        sound.play("step");
        this.squash[s] = power > 0.8 ? 1.16 : 1.08;
        if (!s && power > 0.8) fx.star(ropeX(m.rope), y - 70, 24, paper, gold);
        if (!s && m.chain === rig.chain && power > 0.8) fx.streaks(x, y, 4, -Math.PI / 2, 60);
        break;
      }
      case "slip":
        sound.play("dash", 0.6);
        fx.puff(ropeX(m.rope), y - 40, 3, 9, 60);
        if (!s) fx.word("Too soon", x, y - 100, 28, "#a9d8ff");
        break;
      case "swing": sound.play("swing", 0.4 * loud, 0.8); this.squash[s] = 0.9; break;
      case "grab": sound.play("thud", 0.4 * loud, 1.4); this.squash[s] = 1.1; break;
      case "bump": sound.play("wood", 0.5 * loud); break;
      case "tired": if (!s) sound.play("tick", 0.4, 0.6); break;
      case "wind": sound.play("charge", 0.6); break;
      case "feint": fx.word("Fake!", x, y - 110, 28, paper); break;
      case "warn": sound.play("warn", 0.5, 0.8); break;
      case "gust": sound.play("heave", 0.7, 1.5); fx.streaks(ropeX(c.x ?? 0), this.view.bottom - 90, 6, -Math.PI / 2, 90); break;
      case "ride":
        sound.play("heave", 1, 1.8);
        fx.word("UPDRAFT!", x, y - 110, 36, "#c9f4ff");
        fx.puff(x, y + 70, 6, 16, 160, paper, "#bfe6ff");
        break;
      case "ram":
      case "kick":
        sound.play("slam", 0.7);
        this.impact("heavy", x, y - 30);
        fx.word(c.kind === "ram" ? "BARGED!" : "KICKED!", x, y - 130, 36, red);
        this.hurt(s);
        break;
      case "bonk":
        sound.play("hit", 0.8);
        sound.play("wood", 0.9, 0.7);
        this.impact("heavy", x, y - 60);
        fx.shards(x, y - 60, 8, 330, "#b77a45");
        this.hurt(s);
        break;
      case "verdict":
        stage.shake(0.3);
        sound.play("cheer", 1);
        fx.confetti(ropeX(m.lane), top + 80, 60);
        fx.word("TOP OF THE WORLD!", middle, y - 170, 40, gold, 1.4);
        break;
    }
  }
  private hurt(s: Side) {
    this.flash[s] = 0.07;
    this.squash[s] = 0.84;
  }

  step(dt: number) {
    super.step(dt);
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 12, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      const m = this.bout.men[s];
      if (m.act === "ride" && Math.random() < dt * 40) this.fx.streaks(ropeX(m.lane), -m.h + 20, 1, -Math.PI / 2, 90, paper);
    }
  }

  // --- Scenery

  private sky(c: Pen) {
    const { stage } = this,
      art = this.cast.art("stages/mast"),
      w = stage.right - stage.left,
      h = stage.bottom - stage.top;
    c.fillStyle = "#a3daff";
    c.fillRect(stage.left, stage.top, w, h);
    if (!art) return;
    // The middle of the plate only: its painted ladders would slide against the real ropes.
    const sx = art.width * 0.15,
      sw = art.width * 0.7,
      wide = Math.max(w * 1.05, h * 1.25),
      high = (wide * art.height) / sw;
    const climbed = sat((this.view.bottom * -1) / rig.top);
    const y = mix(stage.bottom - high * 0.98, stage.top - high * 0.02, climbed);
    c.drawImage(art, sx, 0, sw, art.height, stage.x - wide / 2, y, wide, high);
  }
  private mast(c: Pen) {
    const { stage } = this,
      top = Math.max(stage.top, -rig.top - 40),
      base = Math.min(stage.bottom, 60);
    if (base > top) {
      c.fillStyle = ink;
      c.fillRect(middle - 37, top, 74, base - top);
      c.fillStyle = "#9c6236";
      c.fillRect(middle - 33, top, 66, base - top);
      c.fillStyle = "#7b4a2b";
      c.fillRect(middle + 9, top, 24, base - top);
      for (let h = Math.floor(-base / 300) * 300; h < -top; h += 300) {
        if (h <= 0 || h > rig.top - 200) continue;
        shape(c, "#5d3a28", 4, () => c.roundRect(middle - 41, -h - 12, 82, 24, 6));
        if (h % 600 === 0) lettering(c, String(h / 100), middle, -h - 38, 24, "#ffe2a8", { rim: 0.22 });
      }
    }
    // Shrouds run on past the frame, so wide screens still feel tied to the ship.
    c.lineWidth = 5;
    c.strokeStyle = "#5b86a8";
    for (const way of [-1, 1]) {
      c.beginPath();
      for (const off of [330, 420]) {
        c.moveTo(middle + way * off, stage.top);
        c.lineTo(middle + way * off, stage.bottom);
      }
      for (let y = Math.ceil(stage.top / 110) * 110; y < stage.bottom; y += 110) {
        c.moveTo(middle + way * 330, y);
        c.lineTo(middle + way * 420, y + 10);
      }
      c.stroke();
    }
  }
  /** Working sails either side of the climb: they give the height something to pass. */
  private canvas(c: Pen) {
    const { stage } = this;
    if (stage.w / stage.scale < 760) return;
    const decks = [0, ...rig.yards, rig.top];
    for (let i = 1; i < decks.length; i++) {
      const top = -decks[i] + 6,
        foot = -decks[i - 1] - 90;
      if (top > stage.bottom || foot < stage.top) continue;
      const belly = Math.sin(this.now * 1.1 + i) * 9;
      for (const way of [-1, 1]) {
        const near = middle + way * 455,
          wide = middle + way * 1150;
        const cloth = (dy: number, dx: number) => () => {
          c.moveTo(near + dx * way, top);
          c.quadraticCurveTo(near + way * (74 + belly + dx), (top + foot) / 2, near + way * (4 + dx), foot - dy);
          c.quadraticCurveTo((near + wide) / 2, foot - 78 - dy + belly, wide, foot - dy);
          c.lineTo(wide, top);
          c.closePath();
        };
        shape(c, "#dfc79b", 5, cloth(0, 0));
        shape(c, "#fbeccb", 0, cloth(26, 26));
        c.fillStyle = "#e0705a";
        for (const at of [0.3, 0.62]) {
          const y = top + (foot - top) * at;
          c.beginPath();
          c.moveTo(near + way * (74 + belly * at), y);
          c.lineTo(wide, y - 10);
          c.lineTo(wide, y + 52);
          c.lineTo(near + way * (76 + belly * at), y + 62);
          c.closePath();
          c.fill();
        }
      }
    }
  }
  private yard(c: Pen, y: Yard, back: boolean) {
    const top = -y.h;
    if (top > this.stage.bottom + 200 || top < this.stage.top - 160) return;
    const left = middle - 1160,
      right = middle + 1160;
    if (back) {
      shape(c, "#5d3a28", 5, () => c.rect(left, top - 14, right - left, 16));
      return;
    }
    // Furled sail hangs under the closed stretches only: cloth means no way through.
    let from = left;
    const spans: [number, number][] = [];
    for (let r = 0; r < rig.ropes; r++) {
      if (!y.open[r]) continue;
      spans.push([from, ropeX(r) - 50]);
      from = ropeX(r) + 50;
    }
    spans.push([from, right]);
    for (const [a, b] of spans) {
      const n = Math.max(1, Math.round((b - a) / 78)),
        w = (b - a) / n;
      for (const [tone, grow] of [["#dfc79b", 1], ["#fff4d8", 0.62]] as const)
        shape(c, tone, grow === 1 ? 5 : 0, () => {
          c.moveTo(a, top);
          for (let i = 0; i < n; i++) c.quadraticCurveTo(a + w * (i + 0.5), top + 116 * grow, a + w * (i + 1), top + (i < n - 1 ? 12 : 0));
          c.closePath();
        });
      shape(c, "#8a5430", 5, () => c.roundRect(a, top - 26, b - a, 36, 10));
      shape(c, "#b9763f", 0, () => c.roundRect(a + 6, top - 21, b - a - 12, 11, 5));
      for (let i = 1; i < n; i++) shape(c, "#d9a866", 3, () => c.roundRect(a + w * i - 6, top - 30, 12, 46, 4));
      for (const x of [a, b]) if (x > left && x < right) shape(c, gold, 4, () => c.roundRect(x - 8, top - 32, 16, 48, 5));
    }
    for (let r = 0; r < rig.ropes; r++) {
      if (!y.open[r]) continue;
      // Way through: a gold arrow that bobs, never the warning colour.
      const x = ropeX(r),
        u = top + 58 + Math.sin(this.now * 5 + r) * 5;
      shape(c, gold, 4, () => poly(c, [[x, u - 28], [x + 27, u], [x + 12, u], [x + 12, u + 24], [x - 12, u + 24], [x - 12, u], [x - 27, u]]));
    }
  }
  private ropes(c: Pen) {
    const { stage, bout } = this,
      tile = ropeTile();
    // Nothing hangs above the nest.
    c.save();
    c.beginPath();
    c.rect(stage.left, -rig.top, stage.right - stage.left, rig.top + 10);
    c.clip();
    for (let r = 0; r < rig.ropes; r++) {
      const danger = bout.blocks.find((b) => b.rope === r && b.wait > 0);
      const x = ropeX(r) + (danger ? Math.sin(this.now * 60) * 3 : 0);
      for (let y = Math.max(Math.floor(stage.top / 150) * 150, -rig.top - 150); y < Math.min(stage.bottom, 0); y += 150)
        c.drawImage(tile, x - 12, y, 24, 151);
    }
    c.restore();
  }
  private nest(c: Pen, front: boolean) {
    const y = -rig.top - 6;
    if (y < this.stage.top - 260) return;
    const l = -60,
      r = ropeX(rig.ropes - 1) + 60;
    if (!front) {
      shape(c, "#6d4329", 5, () => c.roundRect(l + 20, y - 78, r - l - 40, 70, 10));
      shape(c, "#9c6236", 5, () => c.rect(middle - 10, y - 300, 20, 300));
      const flap = Math.sin(this.now * 5) * 10;
      shape(c, "#22264a", 5, () => {
        c.moveTo(middle + 10, y - 296);
        c.quadraticCurveTo(middle + 70, y - 310 + flap, middle + 130, y - 290 - flap);
        c.lineTo(middle + 118, y - 226 - flap);
        c.quadraticCurveTo(middle + 60, y - 236 + flap, middle + 10, y - 216);
        c.closePath();
      });
      lettering(c, "DBF", middle + 66, y - 260, 32, paper, { rim: 0 });
      return;
    }
    shape(c, "#8a5430", 5, () => poly(c, [[l, y - 46], [r, y - 46], [r - 24, y + 24], [l + 24, y + 24]]));
    for (let i = 1; i < 9; i++) shape(c, null, 3, () => poly(c, [[l + ((r - l) * i) / 9, y - 44], [l + 24 + ((r - l - 48) * i) / 9, y + 22]], false), "#5d3a28");
    shape(c, "#d9a866", 5, () => c.roundRect(l - 8, y - 58, r - l + 16, 20, 8));
  }
  private deck(c: Pen) {
    const { stage } = this;
    if (stage.bottom < -20) return;
    const w = stage.right - stage.left;
    c.fillStyle = ink;
    c.fillRect(stage.left, -4, w, stage.bottom + 4);
    c.fillStyle = "#c98a50";
    c.fillRect(stage.left, 1, w, 26);
    c.fillStyle = "#a86a3c";
    c.fillRect(stage.left, 31, w, stage.bottom - 20);
    for (const [name, x, size] of [["barrel", -170, 100], ["crate", 620, 110], ["rope", 540, 74]] as [PropName, number, number][])
      this.cast.prop(c, name, x, 4 - size * 0.42, size);
  }

  // --- Climbers

  /** Reaching and gathering, tipped back so feet and hands meet the rope. */
  private pose(m: Climber, s: Side): { cel: CelName; turn: number; dx: number; dy: number } {
    const id = this.players[s],
      drawn = posed(id, "reach", "strike") === "reach";
    const reach = drawn ? { cel: "reach" as CelName, turn: -0.6, dx: -44, dy: -14 } : { cel: "win" as CelName, turn: 0.12, dx: -44, dy: 0 };
    const gather = drawn ? { cel: "crouch" as CelName, turn: -0.5, dx: -40, dy: -6 } : { cel: "coil" as CelName, turn: -0.42, dx: -40, dy: 0 };
    const tuck = drawn ? { cel: (m.hand ? "run2" : "run6") as CelName, turn: -1, dx: -26, dy: -20 } : { cel: (m.hand ? "windup" : "guard") as CelName, turn: -0.3, dx: -36, dy: 0 };
    switch (m.act) {
      case "swing": return { cel: posed(id, "ram", "strike"), turn: -0.35, dx: -26, dy: -10 };
      case "slip": return { cel: "hurt", turn: -0.1 + Math.sin(m.t * 40) * 0.06, dx: -48, dy: 0 };
      case "hurt": return { cel: "hurt", turn: -m.t * 1.1, dx: -52, dy: 0 };
      case "ride": return { cel: "win", turn: Math.sin(this.now * 9) * 0.12, dx: -40, dy: 0 };
      case "win": return { cel: "win", turn: 0, dx: s ? -40 : -20, dy: 0 };
      case "beaten": return { ...gather, turn: gather.turn - 0.1 };
      case "boot": {
        if (m.t < rig.boot.wind) return { ...gather, turn: gather.turn + 0.25, dx: gather.dx - 8 };
        const kick: CelName = posed(id, "run4", "strike");
        if (m.aim === "down") return { cel: kick, turn: 0.55, dx: -30, dy: -10 };
        if (m.aim === "up") return { ...reach, turn: reach.turn - 0.25 };
        return { cel: kick, turn: -0.7, dx: -20, dy: -20 };
      }
      default: {
        // The hand goes up as the ring closes, and the body follows on the pull.
        if (m.since < rig.pull.for) return tuck;
        return m.since < m.beat * 0.55 ? gather : reach;
      }
    }
  }
  private climber(s: Side) {
    const c = this.stage.pen,
      m = this.bout.men[s],
      p = this.pose(m, s);
    // Red hangs on the left of the rope, blue on the right; a kick turns to face its target.
    let face = s ? -1 : 1;
    if (m.act === "boot" && (m.aim === "left" || m.aim === "right")) face = m.aim === "right" ? 1 : -1;
    let x = ropeX(m.lane) + p.dx * face,
      y = -m.h + p.dy;
    if (m.act === "win") y = -rig.top - 40;
    if (m.act === "swing") y -= Math.sin(sat(m.t / rig.swing) * Math.PI) * 22;
    if (m.act === "climb") y += Math.sin(this.now * 3 + s) * 2;
    if (m.act === "boot" && m.t < rig.boot.wind) x += Math.sin(this.now * 80) * 2.5;
    if (this.bout.freeze > 0 && m.act === "hurt") x += Math.sin(this.now * 130) * 8;
    const q = this.squash[s],
      blink = m.safe > 0 && m.act !== "hurt" && Math.sin(this.now * 34) > 0.4;
    this.cast.draw(c, this.players[s], p.cel, x, y, tall, {
      face, sx: 1 / q, sy: q, turn: p.turn * face, tone: this.flash[s] > 0 || blink ? paper : undefined,
    });
    if (s && m.act === "boot" && m.t < rig.boot.wind) {
      const head = y - tall - 26,
        k = 1 + Math.sin(this.now * 26) * 0.08;
      shape(c, tell, 5, () => puffPath(c, x, head, 25 * k, 7, this.now * 3));
      lettering(c, "!", x, head + 1, 34, paper, { rim: 0 });
    }
    // Only a shirt-coloured tag tells two similar pirates apart at a glance.
    const lift = s && m.act === "boot" && m.t < rig.boot.wind ? 40 : 0;
    if (m.act !== "win") shape(c, mine[s], 4, () => poly(c, [[x - 11, y - tall - 26 - lift], [x + 11, y - tall - 26 - lift], [x, y - tall - 9 - lift]]));
  }
  /** Where the next hand goes, and when. */
  private ring() {
    const m = this.bout.men[0],
      c = this.stage.pen;
    if (m.act !== "climb" || this.bout.verdict) return;
    const x = ropeX(m.rope),
      y = -m.h - 150,
      k = m.since / m.beat,
      left = m.beat - m.since,
      clean = Math.abs(left) <= rig.clean,
      ready = Math.abs(left) <= rig.good,
      near = left > rig.good && left <= rig.good * 1.8,
      late = left < -rig.good,
      isTouch = this.stage.names.a === "Red";
    // Sweet-spot halo pops bright gold the moment the press is live.
    if (ready) {
      const halo = clean ? 34 : 29;
      shape(c, clean ? "#ff9a2e" : gold, 4, () => c.arc(x, y, halo, 0, 7));
    }
    shape(c, ready ? gold : late ? "#d8b06e" : "#fff9dc", 5, () => c.arc(x, y, ready ? 23 : 19, 0, 7));
    if (late || ready) {
      if (isTouch) {
        shape(c, red, 3, () => c.arc(x, y, ready ? 11 : 9, 0, 7));
        shape(c, paper, 0, () => c.arc(x - 3, y - 3, 3.5, 0, 7));
      } else {
        lettering(c, this.stage.names.a, x, y + 1, 24, ink, { rim: 0 });
      }
      return;
    }
    const r = mix(74, 21, sat(k));
    for (const [w, tone] of [[11, ink], [5.5, near ? gold : paper]] as const) {
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.lineWidth = w;
      c.strokeStyle = tone;
      c.stroke();
    }
  }
  /** Vertical mini-mast progress ruler so both climbers' race standing stays visible at all times. */
  private ruler(c: Pen) {
    const { bout, stage } = this,
      portrait = stage.w < stage.h;
    const x = ropeX(rig.ropes - 1) + (portrait ? 78 : 96),
      topY = this.view.top + (portrait ? 172 : 78),
      botY = this.view.bottom - 52,
      span = botY - topY;
    if (span < 160) return;
    // Track plate & mini mast pole.
    shape(c, "#18203d", 3.5, () => c.roundRect(x - 16, topY - 26, 32, span + 42, 12));
    shape(c, "#9c6236", 2.5, () => c.roundRect(x - 4, topY, 8, span, 3));
    // Yardarm tick marks along the mini-mast.
    for (const yh of rig.yards) {
      const yy = mix(botY, topY, yh / rig.top);
      c.fillStyle = "#e0b06c";
      c.fillRect(x - 9, yy - 1.5, 18, 3);
    }
    // Golden crow's-nest cap at the finish.
    shape(c, gold, 3, () => poly(c, [[x - 13, topY - 16], [x + 13, topY - 16], [x + 9, topY - 3], [x - 9, topY - 3]]));
    // Player (red, left) and Rival (blue, right) race pips.
    for (const s of [1, 0] as const) {
      const frac = sat(bout.men[s].h / rig.top),
        yy = mix(botY, topY, frac),
        lead = bout.leader === s && bout.men[0].h !== bout.men[1].h,
        px = x + (s ? 14 : -14);
      shape(c, mine[s], 3.5, () => poly(c, [[x + (s ? 3 : -3), yy], [px, yy - 9], [px + (s ? 9 : -9), yy - 9], [px + (s ? 9 : -9), yy + 9], [px, yy + 9]]));
      if (lead) shape(c, gold, 2, () => c.arc(px + (s ? 4 : -4), yy, 3.5, 0, 7));
    }
  }

  // --- Weather

  private hazards(c: Pen) {
    const high = this.view.top + 62;
    for (const b of this.bout.blocks) {
      const x = ropeX(b.rope);
      if (b.wait > 0) {
        const k = 1 - b.wait / rig.block.warn;
        // Chevrons run down the rope that is about to be hit.
        for (let i = 0; i < 4; i++) {
          const y = high + 74 + i * 52 + ((this.now * 260) % 52),
            w = 20 - i * 3;
          shape(c, tell, 4, () => poly(c, [[x - w, y - 10], [x, y + 6], [x + w, y - 10], [x + w, y + 4], [x, y + 21], [x - w, y + 4]]));
        }
        this.cast.prop(c, b.kind, x, high - 46 + 46 * Math.min(1, k * 4), 78, { turn: Math.sin(this.now * 40) * 0.12 });
      } else this.cast.prop(c, b.kind, x + (b.hit ? Math.sin(b.id * 9) * (this.bout.men[0].h - b.h) * 0.12 : 0), -b.h - 40, 84, { turn: b.h * (b.hit ? 0.02 : 0.006) });
    }
  }
  private winds(c: Pen) {
    for (const g of this.bout.gusts) {
      const x = ropeX(g.rope),
        y = Math.min(-g.h, this.view.bottom - 70);
      for (let i = 0; i < 4; i++) {
        const t = this.now * 9 + i * 1.6,
          w = 46 - i * 5,
          yy = y - 40 + i * 30;
        for (const [line, tone] of [[13, "#4a9fc9"], [7, paper]] as const) {
          c.beginPath();
          for (let a = 0; a <= 10; a++) {
            const q = a / 10;
            const px = x + Math.cos(t + q * 4.6) * w * (0.5 + 0.5 * q),
              py = yy + Math.sin(t + q * 4.6) * 11 - q * 16;
            if (a) c.lineTo(px, py);
            else c.moveTo(px, py);
          }
          c.lineWidth = line;
          c.strokeStyle = tone;
          c.stroke();
        }
      }
      for (let i = 0; i < 3; i++) {
        const yy = y - 92 - ((this.now * 190 + i * 40) % 120);
        shape(c, "#c9f4ff", 4, () => poly(c, [[x - 17, yy + 9], [x, yy - 9], [x + 17, yy + 9], [x, yy + 1]]));
      }
    }
  }
  /** Points at a rival who has left the frame. */
  private pointer() {
    const foe = this.bout.men[1],
      c = this.stage.pen,
      above = -foe.h < this.view.top + 40,
      below = -foe.h - tall > this.view.bottom;
    if (!above && !below) return;
    const x = ropeX(foe.lane),
      y = above ? this.view.top + 58 : this.view.bottom - 58,
      way = above ? -1 : 1,
      bob = Math.sin(this.now * 7) * 5 * way;
    shape(c, mine[1], 5, () => poly(c, [[x, y + 42 * way + bob], [x + 32, y + bob], [x + 32, y - 30 * way + bob], [x - 32, y - 30 * way + bob], [x - 32, y + bob]]));
    lettering(c, String(Math.round(Math.abs(foe.h - this.bout.men[0].h) / 100)), x, y - 5 * way + bob, 32, paper, { rim: 0.16 });
  }

  draw() {
    const { stage, bout } = this,
      c = stage.pen;
    const half = stage.h / 2 / stage.scale;
    this.view.top = stage.y - half + stage.inset.top / stage.scale;
    this.view.bottom = stage.y + half - stage.inset.bottom / stage.scale;
    this.sky(c);
    this.canvas(c);
    this.mast(c);
    for (const y of bout.yards) this.yard(c, y, true);
    this.nest(c, false);
    this.deck(c);
    this.ropes(c);
    this.winds(c);
    for (const y of bout.yards) this.yard(c, y, false);
    const front: Side = bout.men[0].act === "hurt" ? 1 : 0;
    this.climber(other(front));
    this.climber(front);
    this.nest(c, true);
    this.hazards(c);
    this.ring();
    this.fx.draw(c);
    this.pointer();
    this.ruler(c);
  }
  hud(): Hud {
    const { men, clock, time } = this.bout;
    const side = (m: Climber) => [
      { label: "Height", value: m.h / rig.top, tone: "#35c46b" },
      { label: "Kick", value: 1 - m.cool / rig.boot.cool, tone: m.cool <= 0 ? gold : "#4bb8ff" },
    ];
    const me = men[0];
    return {
      goal: 0,
      meters: [side(me), side(men[1])],
      middle: String(Math.ceil(clock)),
      hint: time < 4.5 ? "Press {A} as the ring closes."
        : me.stuck ? "Blocked! Swing to a gold arrow."
        : me.cool <= 0 && me.act === "climb" && (["up", "down", "left", "right"] as const).some((a) => this.bout.reaches(me, men[1], a)) ? "In reach! Press {B} to kick."
        : undefined,
    };
  }
}

export default kit<Climb>({
  make: (o) => new Climb(o),
  mind: (b, side, skill, temper, seed) => new ClimbMind(b, side, skill, temper, seed),
  Scene: ClimbScene,
});
