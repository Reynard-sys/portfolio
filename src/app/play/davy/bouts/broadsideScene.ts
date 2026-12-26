import type { Cue, Side } from "../core/bout";
import { backdrop } from "../core/backdrop";
import { Cast, CelName, idleLoop } from "../core/cast";
import { Hud, Scene } from "../core/scene";
import { Pen, ease, gold, ink, lettering, mix, paper, poly, puffPath, red, sat, shape } from "../core/stage";
import { Broadside, BroadsideMind, Ship, guns, landing, powerAt, speedAt } from "./broadside";
import { kit } from "./roster";

const tall = 150;
const paint = [
  { hull: "#c8402f", shade: "#8f2a26", trim: "#ffd24a", sail: "#fff3d6", stripe: "#e0503c" },
  { hull: "#2f74c9", shade: "#1f4f91", trim: "#ffd24a", sail: "#eef3ff", stripe: "#3f86dd" },
] as const;

export class BroadsideScene extends Scene<Broadside> {
  private squash = [1, 1];
  private flash = [0, 0];
  private firedAt = [-9, -9];
  private hurtAt = [-9, -9];
  private recoil = [0, 0];
  private feet = [0, 0];
  /** Power and angle of your last shot, marked on the gauge so a correction has something to start from. */
  private mark: { power: number; angle: number } | null = null;
  private clouds = 0;
  private smoke = 0;
  private notedGrape = false;

  private get narrow() {
    return this.stage.w < this.stage.h;
  }
  focus() {
    const [a, b] = this.bout.ships,
      left = a.x - 134,
      w = b.x + 134 - left,
      { stage } = this;
    // Tall screens spend their spare height on sky, where the shots go, not on water.
    const tallness = (stage.h - stage.inset.top - stage.inset.bottom) / (stage.w - stage.inset.left - stage.inset.right);
    const h = Math.max(530, w * tallness);
    return { x: left, y: 446 + Math.max(0, h - 560) * 0.3 - h, w, h };
  }
  spot(side: Side) {
    return { x: this.bout.ships[side].x, y: guns.water - 130 };
  }

  cue(c: Cue) {
    const { fx, sound, stage } = this,
      k = this.narrow ? 1.45 : 1,
      safe = (n: number) => Math.max(stage.left + 175, Math.min(stage.right - 175, n)),
      x = c.x ?? 465,
      y = c.y ?? 200,
      s = c.side ?? 0;
    switch (c.kind) {
      case "charge": if (!s) sound.play("charge", 0.4); break;
      case "fire": {
        const face = s ? -1 : 1;
        sound.play("cannon", 0.7);
        fx.star(x, y, 30, paper, gold);
        fx.puff(x + face * 14, y, 7, 17, 150);
        this.firedAt[s] = this.now;
        this.recoil[s] = 1;
        stage.shake(0.12);
        if (!s) this.mark = { power: c.power!, angle: this.bout.ships[0].angle };
        break;
      }
      case "loaded": if (!s) sound.play("tick", 0.6, 1.2); break;
      case "grape":
        sound.play("crack", 0.8);
        sound.play("cannon", 0.3);
        this.firedAt[s] = this.now;
        this.recoil[s] = 0.6;
        break;
      case "shot-down":
        sound.play("parry");
        fx.star(x, y, 58, paper, "#58d7ff");
        fx.shards(x, y, 12, 380, "#5a6076");
        fx.word("SHOT DOWN!", safe(x), y - 44, 34 * k, "#9beaff");
        stage.shake(0.25);
        break;
      case "collide":
        sound.play("boom", 0.6);
        fx.star(x, y, 64);
        fx.shards(x, y, 14, 420, "#5a6076");
        fx.word("CLASH!", x, y - 50, 36 * k, gold);
        stage.shake(0.35);
        break;
      case "splash": {
        const near = (c.power ?? 200) < 150;
        sound.play("splash", near ? 0.8 : 0.45);
        fx.drops(x, y, near ? 13 : 8, near ? 420 : 300);
        fx.ring(x, y + 4, 34, "#c9f4ff");
        if (!s) fx.word(c.text === "long" ? "LONG" : "SHORT", safe(x), y - 60, 30 * k, paper, 0.9);
        break;
      }
      case "hit": {
        const power = c.power ?? 0.3,
          final = power === 1;
        sound.play(power > 0.5 ? "slam" : "hit", power);
        sound.play("crack", power);
        this.impact(final ? "final" : power > 0.5 ? "heavy" : "light", x, y);
        fx.shards(x, y, 10 + power * 12, 430, "#a8693c", ink, -Math.PI / 2, 2.6);
        fx.puff(x, y, 5, 15, 130, "#8b8494", "#4a4358");
        this.flash[s] = 0.08;
        this.squash[s] = 0.9;
        this.hurtAt[s] = this.now;
        const word = c.text === "plunge" ? "THROUGH THE DECK!" : c.text === "chain" ? "SAILS TORN!" : c.text === "crew" ? "MAN DOWN!" : "HIT!";
        fx.word(word, safe(x), guns.water - 190, (power > 0.5 ? 36 : 32) * k, s ? gold : red, 0.95);
        if (final) sound.play("cheer", 1);
        else if (power > 0.5) sound.play("gasp");
        break;
      }
      case "gift":
        sound.play("coin");
        fx.star(x, y, 54);
        fx.shards(x, y, 12, 330, "#c98b4f");
        fx.word(c.text === "chain" ? "CHAIN SHOT!" : "PATCHED UP +2", safe(this.bout.ships[s].x), guns.water - 220, 32 * k, s ? "#9fd0ff" : gold, 1.1);
        this.squash[s] = 1.12;
        break;
      case "crate": sound.play("whistle"); break;
      case "lost": sound.play("splash", 0.4); fx.drops(x, guns.water, 7, 260); break;
      case "flag": sound.play("warn"); break;
      case "wind":
        sound.play("heave", 0.7);
        fx.streaks(465, 60, 12, c.power! > 0 ? 0 : Math.PI, 150);
        break;
      case "storm": sound.play("gasp"); fx.word("THE SEA IS UP!", 465, 110, 46, gold, 1.3); break;
      case "sudden": sound.play("warn"); fx.word("NEXT HIT WINS", 465, 110, 50, red, 1.4); break;
    }
  }

  step(dt: number) {
    super.step(dt);
    const { ships, stormy } = this.bout;
    this.clouds = ease(this.clouds, stormy ? 1 : 0, 1.6, dt);
    for (const s of [0, 1] as const) {
      this.squash[s] = ease(this.squash[s], 1, 11, dt);
      this.recoil[s] = ease(this.recoil[s], 0, 7, dt);
      this.flash[s] = Math.max(0, this.flash[s] - dt);
      const ship = ships[s];
      if (Math.abs(ship.x - this.feet[s]) > 24) {
        const way = Math.sign(ship.x - this.feet[s]);
        this.feet[s] = ship.x;
        if (Math.abs(ship.vx) > 90) this.fx.drops(ship.x + way * 84, guns.water, 3, 190);
      }
    }
    this.smoke -= dt;
    if (this.smoke < 0) {
      this.smoke = 0.28;
      for (const ship of ships) {
        if (ship.hull <= 3) this.fx.puff(ship.x - ship.face * 46, guns.water - 74, 1, 13, 50, "#8b8494", "#4a4358");
        if (ship.sunk > 0) this.fx.drops(ship.x + (Math.random() - 0.5) * 150, guns.water, 3, 260);
      }
    }
  }

  private cel(ship: Ship): CelName {
    const s = ship.side,
      { verdict } = this.bout,
      fired = this.now - this.firedAt[s];
    if (verdict) return verdict.winner === s ? "win" : ship.sunk > 0.25 ? "down" : "hurt";
    if (ship.stun > 0) return ship.stun > 0.3 ? "hurt" : "crouch";
    if (this.now - this.hurtAt[s] < 0.3) return "hurt";
    if (fired < 0.14) return "strike";
    if (fired < 0.36) return "follow";
    if (ship.hold >= 0) return ship.hold < 0.14 ? "windup" : "coil";
    // Loading is work: bend to the barrel, then shove the charge home.
    if (ship.load > 0.2) return Math.floor(ship.load * 3.2) % 2 ? "crouch" : "ram";
    if (Math.abs(ship.vx) > 100) return "brace";
    return Cast.loop(idleLoop, this.now + s * 0.4, 5.5);
  }

  private emblem(c: Pen, x: number, y: number, r: number, side: Side) {
    for (const k of [-1, 1]) {
      c.beginPath();
      c.moveTo(x - k * r * 1.35, y + r * 0.9);
      c.lineTo(x + k * r * 1.35, y + r * 1.7);
      c.lineWidth = r * 0.34;
      c.strokeStyle = ink;
      c.stroke();
    }
    shape(c, ink, 0, () => c.ellipse(x, y, r, r * 0.9, 0, 0, 7));
    shape(c, ink, 0, () => c.rect(x - r * 0.5, y + r * 0.5, r, r * 0.65));
    const eye = side ? "#eef3ff" : "#fff3d6";
    for (const k of [-1, 1]) shape(c, eye, 0, () => c.ellipse(x + k * r * 0.4, y + 1, r * 0.25, r * 0.3, 0, 0, 7));
    shape(c, eye, 0, () => poly(c, [[x, y + r * 0.3], [x - r * 0.13, y + r * 0.55], [x + r * 0.13, y + r * 0.55]]));
  }

  private ship(side: Side) {
    const { pen: c } = this.stage,
      { bout } = this,
      ship = bout.ships[side],
      tone = paint[side],
      f = ship.face;
    const hurt = 1 - ship.hull / guns.hull,
      sunk = ship.sunk;
    let x = ship.x;
    if (bout.freeze > 0 && this.now - this.hurtAt[side] < 0.3) x += Math.sin(this.now * 130) * 6;
    const y = guns.water + bout.swell(ship.x) + sunk * sunk * 70 + hurt * 7;
    const roll = (bout.swell(ship.x + 70) - bout.swell(ship.x - 70)) / 260 + (ship.vx / 160) * 0.045 - f * hurt * 0.05 - f * Math.min(0.55, sunk * 0.36);
    c.save();
    c.translate(x, y);
    c.rotate(roll);
    c.scale(f, 1);
    const wind = bout.wind * f,
      lift = Math.sin(this.now * 2.2 + side) * 3,
      deck = -guns.deck;

    // Mast, yard and sail sit behind the pirate.
    shape(c, "#8a5632", 4, () => c.rect(-13, deck - 282, 13, 290));
    const bulge = 12 + wind * 20 + lift,
      top = deck - 262,
      foot = deck - 146;
    const sail = () => {
      c.moveTo(-62, top);
      c.quadraticCurveTo(0, top - 9, 56, top);
      c.quadraticCurveTo(62 + bulge, (top + foot) / 2, 60, foot);
      c.quadraticCurveTo(0, foot + 15 + lift, -68, foot);
      c.quadraticCurveTo(-60 + bulge, (top + foot) / 2, -62, top);
    };
    shape(c, this.flash[side] > 0 ? "#fff" : tone.sail, 4.5, sail);
    c.save();
    c.beginPath();
    sail();
    c.clip();
    c.fillStyle = tone.stripe;
    for (const k of [-1, 1]) c.fillRect(k * 44 - 12 + bulge * 0.7, top - 14, 22, 150);
    if (ship.torn > 0) {
      // Torn canvas shows the sky through it.
      for (const [hx, hy, r] of [[-34, 40, 17], [22, 74, 22], [30, 22, 12]] as const)
        shape(c, "#8fd6f7", 4, () => poly(c, [[hx - r, top + hy], [hx - r * 0.2, top + hy - r], [hx + r, top + hy - r * 0.3], [hx + r * 0.4, top + hy + r], [hx - r * 0.5, top + hy + r * 0.7]]));
    }
    c.restore();
    shape(c, null, 4.5, sail);
    this.emblem(c, -2 + bulge * 0.7, (top + foot) / 2 - 4, 21, side);
    shape(c, "#8a5632", 4, () => c.roundRect(-76, top - 8, 146, 10, 5));
    // Pennant: always tells the truth about the wind.
    const blow = Math.sign(bout.wind || 1) * f * (26 + Math.abs(bout.wind) * 34);
    shape(c, tone.hull, 3.5, () => {
      const py = deck - 282;
      c.moveTo(-7, py);
      c.quadraticCurveTo(-7 + blow * 0.5, py + 2 + lift * 1.6, -7 + blow, py + 11 - lift);
      c.quadraticCurveTo(-7 + blow * 0.5, py + 14 + lift, -7, py + 20);
      c.closePath();
    });

    // The pirate, standing on the deck.
    const h = this.squash[side];
    this.cast.draw(c, this.players[side], this.cel(ship), -24, deck + 3, tall, { sx: 1 / h, sy: h, tone: this.flash[side] > 0 ? paper : undefined });

    this.cannon(c, ship, side);

    // Hull, over the pirate's boots.
    const hull = () => {
      c.moveTo(-94, deck - 20);
      c.lineTo(-62, deck - 18);
      c.quadraticCurveTo(-52, deck - 1, -36, deck);
      c.lineTo(66, deck);
      c.quadraticCurveTo(86, deck - 3, 104, deck - 16);
      c.quadraticCurveTo(96, -14, 66, 44);
      c.lineTo(-66, 44);
      c.quadraticCurveTo(-90, 0, -94, deck - 20);
      c.closePath();
    };
    shape(c, tone.hull, 5, hull);
    c.save();
    c.beginPath();
    hull();
    c.clip();
    c.fillStyle = tone.shade;
    c.beginPath();
    c.moveTo(-110, -16);
    c.quadraticCurveTo(0, -4, 110, -18);
    c.lineTo(110, 50);
    c.lineTo(-110, 50);
    c.fill();
    c.fillStyle = "#fff0c4";
    c.beginPath();
    c.moveTo(-110, deck + 14);
    c.quadraticCurveTo(0, deck + 22, 112, deck + 8);
    c.lineTo(112, deck + 17);
    c.quadraticCurveTo(0, deck + 31, -110, deck + 23);
    c.fill();
    c.restore();
    shape(c, null, 5, hull);
    for (const px of [-58, -24, 10, 44]) {
      shape(c, tone.trim, 3, () => c.ellipse(px, -24, 10, 10, 0, 0, 7));
      shape(c, "#2a2036", 2, () => c.ellipse(px, -24, 5.5, 5.5, 0, 0, 7));
    }
    // Every hit leaves its hole where it landed.
    ship.holes.forEach((hx, i) => {
      const hy = deck + 26 + ((i * 17) % 26),
        r = 11 + ((i * 7) % 6);
      shape(c, "#231a2e", 3.5, () => poly(c, [[hx - r, hy - 3], [hx - r * 0.4, hy - r * 0.6], [hx + 2, hy - r], [hx + r * 0.5, hy - r * 0.4], [hx + r, hy + 1], [hx + r * 0.3, hy + r * 0.5], [hx, hy + r], [hx - r * 0.6, hy + r * 0.5]]));
      shape(c, "#c98b4f", 2.5, () => poly(c, [[hx - r * 0.8, hy + 4], [hx + r * 0.2, hy - 3], [hx + r * 0.4, hy + 1], [hx - r * 0.6, hy + 9]]));
    });
    shape(c, tone.trim, 3.5, () => {
      c.moveTo(-97, deck - 25);
      c.lineTo(-60, deck - 23);
      c.quadraticCurveTo(-52, deck - 7, -36, deck - 6);
      c.lineTo(66, deck - 6);
      c.quadraticCurveTo(88, deck - 9, 108, deck - 22);
      c.lineTo(107, deck - 13);
      c.quadraticCurveTo(88, deck + 1, 66, deck + 3);
      c.lineTo(-38, deck + 3);
      c.quadraticCurveTo(-58, deck + 1, -65, deck - 15);
      c.lineTo(-97, deck - 16);
      c.closePath();
    });
    c.restore();
  }

  private cannon(c: Pen, ship: Ship, side: Side) {
    const deck = -guns.deck,
      kick = this.recoil[side],
      shake = ship.hold >= 0 ? Math.sin(this.now * 80) * 1.6 * sat(ship.hold / guns.charge) : 0;
    c.save();
    c.translate(52 - kick * 13 + shake, deck - 20);
    c.save();
    c.rotate((-ship.angle * Math.PI) / 180);
    c.scale(1 + kick * 0.1, 1 - kick * 0.12);
    const iron = this.flash[side] > 0 ? paper : "#4b5168";
    shape(c, iron, 4, () => {
      c.moveTo(-20, -13);
      c.quadraticCurveTo(-31, 0, -20, 13);
      c.lineTo(40, 10);
      c.lineTo(40, -10);
      c.closePath();
    });
    shape(c, "#33384d", 0, () => poly(c, [[-20, 3], [-18, 11], [38, 8], [38, 3]]));
    shape(c, "#e2a93b", 3, () => c.rect(-9, -14, 6, 28));
    shape(c, ship.chain ? gold : iron, 4, () => c.roundRect(36, -14, 11, 28, 4));
    c.restore();
    shape(c, "#8a5632", 4, () => poly(c, [[-24, 2], [16, 0], [24, 17], [-24, 17]]));
    for (const wx of [-14, 13]) {
      shape(c, "#5b3a26", 3.5, () => c.ellipse(wx, 18, 8, 8, 0, 0, 7));
      shape(c, "#e2a93b", 0, () => c.ellipse(wx, 18, 2.6, 2.6, 0, 0, 7));
    }
    c.restore();
  }

  /** Aim: the first third of the next arc, the power gauge, and where the last one went. */
  private aim() {
    const { pen: c } = this.stage,
      { bout } = this,
      ship = bout.ships[0];
    if (bout.verdict) return;
    const flown = bout.balls.some((b) => b.trail === ship.last);
    ship.last.forEach(([x, y], i) => i % 2 && shape(c, flown ? paper : "#ff9d8a", 0, () => c.arc(x, y, flown ? 3.6 : 3, 0, 7)));
    if (!flown && ship.last.length > 3) {
      const [x, y] = ship.last[ship.last.length - 1];
      for (const turn of [0.78, -0.78]) {
        c.save();
        c.translate(x, Math.min(y, guns.water - 2));
        c.rotate(turn);
        shape(c, "#ff9d8a", 2.5, () => c.roundRect(-12, -3.4, 24, 6.8, 3));
        c.restore();
      }
    }
    if (ship.stun > 0) return;
    const at = bout.muzzle(ship),
      a = (ship.angle * Math.PI) / 180,
      held = ship.hold >= 0,
      power = held ? powerAt(ship.hold) : this.mark?.power ?? 0.4,
      v = speedAt(power),
      vx = Math.cos(a) * v,
      vy = -Math.sin(a) * v,
      whole = landing(at.x, at.y, vx, vy, bout.wind, guns.water).t;
    for (let i = 1; i <= 7; i++) {
      const t = (whole / 3) * (i / 7);
      const x = at.x + vx * t + 0.5 * bout.wind * guns.wind.force * t * t,
        y = at.y + vy * t + 0.5 * guns.gravity * t * t;
      shape(c, held ? gold : ship.load > 0 ? "#b9c4d6" : paper, 2.5, () => c.arc(x, y, (held ? 6.4 : 5) - i * 0.4, 0, 7));
    }
    // Gauge beside the ship, inset well inside the visible glass edge on narrow portrait screens.
    const glassLeft = this.stage.x - this.stage.w / 2 / this.stage.scale + 22 / this.stage.scale,
      gx = Math.max(ship.x - 114, glassLeft),
      gy = guns.water - 84,
      height = 128;
    shape(c, ink, 0, () => c.roundRect(gx - 13, gy - height - 5, 26, height + 10, 8));
    for (let i = 0; i < 8; i++) {
      const lit = held && power * 8 > i;
      c.fillStyle = lit ? (i > 5 ? red : i > 2 ? "#ff9d3c" : gold) : "#39406a";
      c.fillRect(gx - 8, gy - ((i + 1) * height) / 8 + 2, 16, height / 8 - 4);
    }
    if (this.mark) {
      const my = gy - this.mark.power * height;
      shape(c, paper, 3, () => poly(c, [[gx + 9, my], [gx + 24, my - 9], [gx + 24, my + 9]]));
    }
  }

  private pellets(side: Side) {
    // Three shot under the bow: full means the grapeshot is ready, for either side to read.
    const { pen: c } = this.stage,
      ship = this.bout.ships[side],
      ready = 1 - ship.grape / guns.grape.cool;
    if (ship.sunk) return;
    for (let i = 0; i < 3; i++) {
      const on = ready * 3 >= i + 1;
      shape(c, on ? "#dfe6f5" : "#1c4f86", 3, () => c.arc(ship.x + (i - 1) * 21, guns.water + 34, on ? 7.5 : 5.5, 0, 7));
    }
  }

  private sea(front: boolean) {
    const { pen: c, left, right, bottom } = this.stage,
      { bout } = this,
      base = guns.water + (front ? 9 : -9);
    const line = (off: number) => {
      c.moveTo(left, bottom + 4);
      for (let x = left; x <= right + 20; x += 20) c.lineTo(x, base + off + bout.swell(x, bout.time + (front ? 0 : 1.7)) + Math.sin(x * 0.035 + this.now * (front ? 1.5 : -1.1)) * 3.5);
      c.lineTo(right + 20, bottom + 4);
      c.closePath();
    };
    shape(c, front ? "#d8f6ff" : "#7cc4ee", front ? 4 : 0, () => line(0));
    shape(c, front ? "#2a86d1" : "#2f7fc6", 0, () => line(front ? 7 : 5));
    if (front) shape(c, "#1f6cb3", 0, () => line(34));
  }

  private skyStorm() {
    const { pen: c, left, right, top } = this.stage,
      { bout } = this;
    if (this.clouds <= 0.02) return;
    const drop = (1 - this.clouds) * -190;
    for (let i = 0; i < 9; i++) {
      const x = left + ((i + 0.5) / 9) * (right - left) + Math.sin(this.now * 0.3 + i) * 14;
      shape(c, i % 2 ? "#5d6f95" : "#4c5c82", 4.5, () => puffPath(c, x, top + 8 + drop + (i % 3) * 13, 78, 7, i));
    }
    c.strokeStyle = "#dff4ff";
    c.lineWidth = 2.5;
    c.beginPath();
    for (let i = 0; i < 34; i++) {
      const span = right - left,
        x = left + (((i * 97.3 + this.now * bout.wind * 150) % span) + span) % span,
        y = top + ((i * 53.7 + this.now * 780) % (guns.water - top));
      c.moveTo(x, y);
      c.lineTo(x + bout.wind * 18, y + 24 * this.clouds);
    }
    c.stroke();
  }

  /** Pinned top-sky wind banner drawn over drifting crates so wind arrows stay readable. */
  private windBanner() {
    const { pen: c, y: cy, h, scale, inset } = this.stage,
      { bout } = this;
    const x = 465,
      // Anchor cleanly in the top-sky lane below HUD + hint pill, high above crates and cannon arcs.
      freeTop = cy - h / 2 / scale + (inset.top + 48) / scale,
      y = this.narrow ? freeTop + 164 : Math.max(-24, freeTop + 26),
      turning = bout.nextWind !== null && Math.sin(this.now * 16) > -0.5,
      boxH = turning ? 98 : 56,
      boxW = turning ? 220 : 194;
    shape(c, "#1a2544", 3.5, () => c.roundRect(x - boxW / 2, y - 18, boxW, boxH, 14), ink);
    const arrows = (force: number, ay: number, size: number, fill: string) => {
      const n = Math.max(1, Math.ceil(Math.abs(force) * 4 - 0.2)),
        way = Math.sign(force);
      for (let i = 0; i < n; i++) {
        const ax = x + (i - (n - 1) / 2) * size * 1.02 + Math.sin(this.now * 5 + i * way) * 2;
        shape(c, fill, 3.2, () => poly(c, [[ax - way * size * 0.55, ay - size * 0.55], [ax + way * size * 0.6, ay], [ax - way * size * 0.55, ay + size * 0.55], [ax - way * size * 0.22, ay]]));
      }
    };
    lettering(c, "WIND", x, y - 3, 20, paper, { rim: 0.14 });
    arrows(bout.wind, y + 22, 24, "#bfeaff");
    if (turning) {
      lettering(c, "TURNING", x, y + 48, 18, gold, { rim: 0.14 });
      arrows(bout.nextWind!, y + 68, 22, gold);
    }
  }

  private crate() {
    const { pen: c } = this.stage,
      crate = this.bout.crate;
    if (!crate) return;
    const turn = Math.sin(this.now * 1.9) * 0.1 + this.bout.wind * 0.12;
    this.cast.prop(c, "crate", crate.x, crate.y - 18, 124, { turn });
    c.save();
    c.translate(crate.x - Math.sin(turn) * 26, crate.y + 22);
    c.rotate(turn);
    shape(c, crate.gift === "chain" ? "#dfe6f5" : "#4ed07a", 4, () => c.arc(0, 0, 17, 0, 7));
    if (crate.gift === "chain") {
      for (const k of [-1, 1]) shape(c, ink, 0, () => c.arc(k * 8, 0, 5, 0, 7));
      c.fillStyle = ink;
      c.fillRect(-8, -1.8, 16, 3.6);
    } else {
      c.fillStyle = paper;
      c.fillRect(-3.4, -10, 6.8, 20);
      c.fillRect(-10, -3.4, 20, 6.8);
    }
    c.restore();
  }

  private balls() {
    const { pen: c, top } = this.stage;
    for (const b of this.bout.balls) {
      const n = b.trail.length;
      for (let i = Math.max(0, n - 6); i < n; i++) {
        const [x, y] = b.trail[i];
        shape(c, b.side ? "#cfe3ff" : "#ffe2bd", 0, () => c.arc(x, y, 3 + (i - n + 6) * 1.1, 0, 7));
      }
      if (b.y < top + 44) {
        // Above the frame: keep it on screen as a marker pointing up.
        const y = top + 104;
        shape(c, b.side ? "#7fb7ff" : "#ff9d8a", 4, () => poly(c, [[b.x, y - 26], [b.x + 15, y - 5], [b.x - 15, y - 5]]));
        this.cast.prop(c, "ball", b.x, y + 10, 22);
        continue;
      }
      if (b.chain) {
        const a = b.age * 13,
          dx = Math.cos(a) * 17,
          dy = Math.sin(a) * 17;
        for (const [w, tone] of [[7, ink], [3.5, "#b8c1d6"]] as const) {
          c.beginPath();
          c.moveTo(b.x - dx, b.y - dy);
          c.lineTo(b.x + dx, b.y + dy);
          c.lineWidth = w;
          c.strokeStyle = tone;
          c.stroke();
        }
        this.cast.prop(c, "ball", b.x - dx, b.y - dy, 22);
        this.cast.prop(c, "ball", b.x + dx, b.y + dy, 22);
      } else this.cast.prop(c, "ball", b.x, b.y, 31, { turn: b.age * 7 * (b.side ? -1 : 1) });
    }
    for (const ship of this.bout.ships) if (ship.burst > 0) {
      const k = 1 - ship.burst / guns.grape.for,
        at = this.bout.screen(ship),
        from = this.bout.muzzle(ship);
      for (let i = 0; i < 18; i++) {
        const a = i * 2.4,
          r = guns.grape.reach * Math.sqrt((i + 1) / 18),
          x = mix(from.x, at.x + Math.cos(a) * r, Math.sqrt(k)),
          y = mix(from.y, at.y + Math.sin(a) * r, Math.sqrt(k));
        shape(c, "#5a6076", 2.5, () => c.arc(x, y, 6 * (k > 0.7 ? (1 - k) / 0.3 : 1) + 1.5, 0, 7));
      }
    }
  }

  draw() {
    const { stage } = this,
      c = stage.pen;
    backdrop(c, stage, this.cast, "sea", 292, 1560, 465, 0.7);
    this.sea(false);
    this.skyStorm();
    this.crate();
    this.windBanner();
    this.ship(1);
    this.ship(0);
    this.sea(true);
    this.pellets(0);
    this.pellets(1);
    this.aim();
    this.balls();
    this.fx.draw(c);
  }
  hud(): Hud {
    const { ships, clock, sudden, time, nextWind, balls } = this.bout;
    const side = (s: Ship) => [
      { label: "Hull", value: s.hull / guns.hull, tone: s.hull <= 3 ? red : "#35c46b", hot: s.hull <= 3 },
      { label: "Cannon", value: s.load > 0 ? 1 - s.load / s.loadFor : 1, tone: s.load > 0 ? "#8d93a8" : gold },
    ];
    let hint: string | undefined;
    if (ships[0].grape > 0) this.notedGrape = true;
    if (time < 6.5 && ships[0].shots < 2) hint = "Hold {A} to charge, let go to fire";
    else if (nextWind !== null) hint = "The wind is turning";
    else if (ships[0].torn > 0) hint = "Sails torn, no steering";
    else if (!this.notedGrape && time < 25 && balls.some((b) => b.side && b.vy > 0)) hint = "Press {B} to shoot it down!";
    return { goal: 0, meters: [side(ships[0]), side(ships[1])], middle: sudden ? "!" : String(Math.ceil(clock)), hint };
  }
}

export default kit<Broadside>({
  make: (o) => new Broadside(o),
  mind: (b, side, skill, temper, seed) => new BroadsideMind(b, side, skill, temper, seed),
  Scene: BroadsideScene,
});
