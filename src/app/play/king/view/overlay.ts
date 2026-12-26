import { isleById } from "../sim/map";
import { clamp } from "../sim/math";
import type { Sea } from "../sim/sea";
import { GUNS } from "../sim/tuning";
import type { SeaEvent, Vec } from "../sim/types";
import type { Input } from "../input";
import type { Stage } from "./stage";

const INK = "#101c37";
const GOLD = "#ffd54b";
const RED = "#ff4238";
type Word = Vec & { text: string; color: string; t: number; life: number; size: number };

/** Flat marks over the 3D picture: hull bars, the reticle, and what lies outside the frame. */
export class Overlay {
  private g: CanvasRenderingContext2D;
  private size = { w: 1, h: 1 };
  private words: Word[] = [];
  private ghosts = new Map<number, number>();
  private p = { x: 0, y: 0 };
  private font: string;
  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext("2d")!;
    this.font = getComputedStyle(canvas).fontFamily;
    this.resize();
  }
  resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.size = { w: this.canvas.clientWidth, h: this.canvas.clientHeight };
    this.canvas.width = Math.round(this.size.w * ratio);
    this.canvas.height = Math.round(this.size.h * ratio);
    this.g.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  event(e: SeaEvent) {
    const say = (text: string, color: string, size = 24) => {
      this.words = this.words.filter((w) => w.text !== text);
      this.words.push({ x: e.x, y: e.y, text, color, t: 0, life: 0.75, size });
    };
    if (e.type === "perfect") say("Perfect!", "#7df3ff", 28);
    else if (e.type === "parry") say(e.count > 1 ? "Parry ×" + e.count : "Parry!", GOLD, 28);
    else if (e.type === "hit" && e.critical) say("Critical!", "#ffffff", 22);
    else if (e.type === "heal" && e.amount) say("+" + e.amount, "#6ef0a1", 26);
  }
  private marker(at: Vec, a: number, r: number, color: string) {
    const g = this.g;
    g.save();
    g.translate(at.x, at.y);
    g.rotate(a);
    g.beginPath();
    g.moveTo(r, 0); g.lineTo(-r * 0.7, r * 0.8); g.lineTo(-r * 0.3, 0); g.lineTo(-r * 0.7, -r * 0.8);
    g.closePath();
    g.lineJoin = "round";
    g.lineWidth = 5;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = color;
    g.fill();
    g.restore();
  }
  /** Where a point outside the frame meets its edge, or null when it is inside. */
  private edge(at: Vec, pad: number): { x: number; y: number; a: number } | null {
    const { w, h } = this.size;
    if (at.x > pad * 0.4 && at.x < w - pad * 0.4 && at.y > pad * 0.4 && at.y < h - pad * 0.4) return null;
    const dx = at.x - w / 2;
    const dy = at.y - h / 2;
    const k = Math.min((w / 2 - pad) / Math.max(1, Math.abs(dx)), (h / 2 - pad) / Math.max(1, Math.abs(dy)));
    const x = w / 2 + dx * k;
    let y = h / 2 + dy * k;
    // Below the goal or the boss bar in the middle of the top edge
    if (y < 86 && Math.abs(x - w / 2) < Math.max(150, w * 0.24)) y = 86;
    return { x, y, a: Math.atan2(dy, dx) };
  }
  draw(sea: Sea, stage: Stage, input: Input, dt: number) {
    const g = this.g;
    const { w, h } = this.size;
    const p = this.p;
    g.clearRect(0, 0, w, h);
    if (sea.phase !== "sail" && sea.phase !== "sunk") return;
    const hero = sea.hero;
    const small = Math.min(w, h) < 520;

    // Hull bars, only once a ship has been scratched
    for (const f of sea.foes) {
      if (f.boss || f.dead || f.dive > 0.5 || f.hp >= f.maxHp) continue;
      stage.project(f.x, f.y - f.length * 0.3, 7, p);
      if (p.x < -50 || p.x > w + 50 || p.y < -20 || p.y > h + 20) continue;
      const wide = clamp(26 + f.maxHp * 0.35, 32, 78);
      const share = f.hp / f.maxHp;
      const ghost = Math.max(share, (this.ghosts.get(f.id) ?? 1) - dt * 0.7);
      this.ghosts.set(f.id, ghost);
      const x = Math.round(p.x - wide / 2);
      const y = Math.round(p.y);
      g.fillStyle = INK;
      g.fillRect(x - 2, y - 2, wide + 4, 9);
      g.fillStyle = "#fff1c9";
      g.fillRect(x, y, wide * ghost, 5);
      g.fillStyle = f.stun > 0 || f.frozen > 0 ? "#7df3ff" : RED;
      g.fillRect(x, y, wide * share, 5);
    }
    if (this.ghosts.size > 60) this.ghosts.clear();

    // Threats outside the frame
    if (sea.phase === "sail") {
      for (const f of sea.foes) {
        if (f.dead || !f.mind.awake || f.dive > 0.8) continue;
        stage.project(f.x, f.y, 1, p);
        const e = this.edge(p, 34);
        if (e) this.marker(e, e.a, f.windup > 0.2 ? 15 : 10, f.windup > 0.2 ? RED : "#ff9c8f");
      }
      if (!sea.pressed) {
        const side = !sea.siege && sea.rumour && isleById(sea.rumour.at);
        if (side) {
          stage.project(side.x, side.y, 0, p);
          const s = this.edge(p, small ? 66 : 96);
          if (s) this.marker(s, s.a, 11, "#8ff0d2");
        }
        const goal = sea.goal.at;
        stage.project(goal.x, goal.y, 0, p);
        const d = Math.hypot(goal.x - hero.x, goal.y - hero.y);
        const e = this.edge(p, small ? 66 : 96);
        if (e) {
          // Below the round log pose, not under it
          if (e.x > this.size.w - (small ? 170 : 240) && e.y < (small ? 120 : 175)) e.y = small ? 120 : 175;
          this.marker(e, e.a, 17 + Math.sin(performance.now() / 260) * 1.5, GOLD);
          this.text(Math.round(d / 10) * 10 + " m", e.x - Math.cos(e.a) * 48, Math.max(e.y - Math.sin(e.a) * 34, e.x > this.size.w - 290 && e.y < 195 ? e.y : 0), 15, "#fff");
        }
      }
    }

    // Reticle: a ring that fills as the guns reload
    const { x: hx, y: hy } = stage.project(hero.x, hero.y, 0.5, { x: 0, y: 0 });
    let at: Vec | null = null;
    if (input.device === "mouse" && input.mouse) at = input.mouse;
    else if (sea.phase === "sail") {
      const t = sea.inCombat ? sea.target() : null;
      if (t) at = stage.project(t.x, t.y, 1, { x: 0, y: 0 });
    }
    if (at && sea.phase === "sail") {
      const abeam = Math.abs(Math.sin(hero.aim - hero.a)) > GUNS.abeam;
      const ready = 1 - clamp(sea.reload / sea.reloadTime, 0, 1);
      const color = sea.edge > 0 ? "#7df3ff" : abeam ? GOLD : "#ffffff";
      const r = (abeam ? 17 : 11) - (ready < 1 ? 0 : 1);
      g.lineCap = "butt";
      g.beginPath();
      g.arc(at.x, at.y, r, 0, 7);
      g.lineWidth = 6;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.arc(at.x, at.y, r, -Math.PI / 2, -Math.PI / 2 + ready * Math.PI * 2);
      g.lineWidth = 3;
      g.strokeStyle = color;
      g.stroke();
      if (abeam)
        for (const s of [-1, 1]) {
          g.fillStyle = INK;
          g.fillRect(at.x + s * (r + 6) - 5, at.y - 3, 10, 6);
          g.fillStyle = color;
          g.fillRect(at.x + s * (r + 6) - 3.5, at.y - 1.5, 7, 3);
        }
      g.fillStyle = color;
      g.beginPath();
      g.arc(at.x, at.y, 2, 0, 7);
      g.fill();
    }
    // A thin arc under the stern while the dash comes back
    if (sea.dashes < sea.maxDashes && sea.phase === "sail") {
      const share = 1 - clamp(sea.dashWait / 1.05, 0, 1);
      g.lineWidth = 5;
      g.strokeStyle = "#101c3799";
      g.beginPath();
      g.arc(hx, hy + 6, 44, 0.9, Math.PI - 0.9);
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = "#fff";
      g.beginPath();
      g.arc(hx, hy + 6, 44, Math.PI - 0.9 - share * (Math.PI - 1.8), Math.PI - 0.9);
      g.stroke();
    }

    for (const word of this.words) {
      word.t += dt;
      stage.project(word.x, word.y, 9, p);
      const t = word.t / word.life;
      const pop = t < 0.14 ? 0.6 + (t / 0.14) * 0.55 : 1 + Math.max(0, 0.24 - t) * 0.6;
      g.globalAlpha = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      g.save();
      g.translate(p.x, p.y - 14 - t * 16);
      g.rotate(-0.08);
      g.scale(pop, pop);
      this.text(word.text, 0, 0, word.size * (small ? 0.8 : 1), word.color, 7);
      g.restore();
      g.globalAlpha = 1;
    }
    this.words = this.words.filter((word) => word.t < word.life);

    if (input.stick) {
      const { from, to } = input.stick;
      g.beginPath();
      g.arc(from.x, from.y, 62, 0, 7);
      g.fillStyle = "#101c3740";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = "#ffffff88";
      g.stroke();
      g.beginPath();
      g.arc(to.x, to.y, 26, 0, 7);
      g.fillStyle = "#fff8dfdd";
      g.fill();
      g.strokeStyle = INK;
      g.stroke();
    }
  }
  private text(text: string, x: number, y: number, size: number, color: string, outline = 4) {
    const g = this.g;
    g.font = `400 ${size}px ${this.font}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = outline;
    g.strokeStyle = INK;
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }
}
