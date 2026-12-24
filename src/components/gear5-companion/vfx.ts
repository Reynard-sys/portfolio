import { ACTION_TIMING } from "./actionTiming";
import type { RubberDomController } from "./rubberDom";
import type { DomPlatform } from "./types";

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ShockRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  fill?: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

interface SfxWord {
  text: string;
  x: number;
  y: number;
  vy: number;
  rot: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface LightningBolt {
  pts: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  width: number;
}

interface SparkStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface VacuumCharge {
  x: number;
  y: number;
  elapsed: number;
  duration: number;
  readTime: () => number | null;
  onDetonate: () => void;
}

export class Gear5VfxLayer {
  private dust: DustParticle[] = [];
  private rings: ShockRing[] = [];
  private sfx: SfxWord[] = [];
  private bolts: LightningBolt[] = [];
  private sparks: SparkStar[] = [];
  private charges: VacuumCharge[] = [];

  private impactFrames = 0;
  private impactCx = 0;
  private impactCy = 0;
  private impactWord = "";
  private shakeTime = 0;
  private shakeAmp = 0;
  private conquerorTint = 0;
  private reducedMotion = false;

  setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced;
  }

  clear() {
    this.dust.length = 0;
    this.rings.length = 0;
    this.sfx.length = 0;
    this.bolts.length = 0;
    this.sparks.length = 0;
    this.charges.length = 0;
    this.impactFrames = 0;
    this.shakeTime = 0;
    this.conquerorTint = 0;
  }

  addDust(x: number, y: number, count = 6, color = "#FFFFFF") {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * Math.random();
      const spd = 60 + Math.random() * 170;
      const life = 0.36 + Math.random() * 0.28;
      this.dust.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 28,
        r: 7 + Math.random() * 12,
        life,
        maxLife: life,
        color,
      });
    }
  }

  addSparks(x: number, y: number, count = 8, color = "#FDE047") {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = 140 + Math.random() * 280;
      const life = 0.28 + Math.random() * 0.24;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 7 + Math.random() * 9,
        life,
        maxLife: life,
        color,
      });
    }
  }

  addRing(
    x: number,
    y: number,
    maxR = 115,
    color = "#FBBF24",
    lineWidth = 5,
    duration = 0.42,
    fill?: string
  ) {
    this.rings.push({
      x,
      y,
      r: 14,
      maxR,
      color,
      fill,
      lineWidth,
      life: duration,
      maxLife: duration,
    });
  }

  addSfx(text: string, x: number, y: number, color = "#FBBF24", size = 25) {
    this.sfx.push({
      text,
      x,
      y,
      vy: -56,
      rot: (Math.random() - 0.5) * 0.32,
      life: 0.96,
      maxLife: 0.96,
      color,
      size,
    });
  }

  addConquerorLightning(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    branches = 5,
    width = 10.5
  ) {
    for (let b = 0; b < branches; b++) {
      const pts: Array<{ x: number; y: number }> = [];
      const segs = 9;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const baseAngle = Math.atan2(dy, dx) + (b === 0 ? 0 : (Math.random() - 0.5) * 1.45);
      const len = b === 0 ? Math.max(90, Math.hypot(dx, dy)) : 140 + Math.random() * 320;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const jitter = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 48;
        pts.push({
          x: x1 + Math.cos(baseAngle) * len * t - Math.sin(baseAngle) * jitter,
          y: y1 + Math.sin(baseAngle) * len * t + Math.cos(baseAngle) * jitter,
        });
      }
      const life = 0.24 + Math.random() * 0.2;
      this.bolts.push({ pts, life, maxLife: life, width });
    }
  }

  /**
   * 2-Phase Emperor-Grade Conqueror's Haki Detonation:
   * 1) 110ms collapsing dark-ink vacuum charge into Luffy's eyes
   * 2) Full-screen 3-frame B&W sakuga cut + 20-bolt lightning storm + secondary re-strike + triple dome!
   */
  addConquerorBlast(cx: number, cy: number, readTime: () => number | null, onDetonate: () => void) {
    this.charges.push({
      x: cx,
      y: cy,
      elapsed: 0,
      duration: ACTION_TIMING.conquerorBlast.contact,
      readTime,
      onDetonate: () => {
        const reach = Math.hypot(window.innerWidth, window.innerHeight);
        this.conquerorTint = 0.65;
        this.triggerImpactFrame(cx, cy, 3, "DON!!");
        this.triggerShake(18, 0.48);

        this.addRing(cx, cy, reach * 1.05, "#FF1744", 20, 0.62, "rgba(255, 23, 68, 0.16)");
        this.addRing(cx, cy, reach * 0.82, "#0A080C", 16, 0.52);
        this.addRing(cx, cy, reach * 0.62, "#FBBF24", 9, 0.44);

        const volley = (count: number, w: number) => {
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.24;
            const dist = reach * (0.48 + Math.random() * 0.48);
            this.addConquerorLightning(cx, cy, cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 1, w);
          }
        };
        volley(20, 14);
        window.setTimeout(() => volley(12, 11), 150);

        this.addSparks(cx, cy, 18, "#FF2E93");
        this.addDust(cx, cy + 38, 16);
        this.addSfx("CONQUEROR'S HAKI!!", cx, cy - 92, "#FF1744", 32);
        onDetonate();
      },
    });
  }

  triggerImpactFrame(docX: number, docY: number, frames = 2, word = "") {
    if (this.reducedMotion) return;
    this.impactFrames = Math.max(this.impactFrames, frames);
    this.impactCx = docX;
    this.impactCy = docY;
    this.impactWord = word;
  }

  triggerShake(amp = 8, duration = 0.18) {
    if (this.reducedMotion) return;
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  step(dt: number) {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeAmp = 0;
    }
    if (this.conquerorTint > 0) {
      this.conquerorTint = Math.max(0, this.conquerorTint - dt);
    }

    for (let i = this.charges.length - 1; i >= 0; i--) {
      const c = this.charges[i];
      const elapsed = c.readTime();
      if (elapsed === null || elapsed >= c.duration) {
        this.charges.splice(i, 1);
        if (elapsed !== null) c.onDetonate();
      } else {
        c.elapsed = elapsed;
      }
    }

    for (let i = this.dust.length - 1; i >= 0; i--) {
      const p = this.dust[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.dust.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.93;
      p.vy *= 0.93;
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.92;
      sp.vy *= 0.92;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life -= dt;
      if (this.rings[i].life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.sfx.length - 1; i >= 0; i--) {
      const w = this.sfx[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.sfx.splice(i, 1);
        continue;
      }
      w.y += w.vy * dt;
      w.vy *= 0.92;
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }
  }

  getShakeOffset(): { x: number; y: number } {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this.shakeAmp * 2,
      y: (Math.random() - 0.5) * this.shakeAmp * 2,
    };
  }

  drawImpactBackdrop(ctx: CanvasRenderingContext2D, scrollX: number, scrollY: number) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Collapsing dark-ink vacuum anticipation ring right before Conqueror's Blast!
    for (const c of this.charges) {
      const p = Math.min(1, c.elapsed / c.duration);
      const sx = c.x - scrollX;
      const sy = c.y - scrollY;
      const rad = Math.max(12, (1 - p) * 240);
      ctx.save();
      ctx.fillStyle = `rgba(10, 6, 18, ${(p * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, vw, vh);
      ctx.strokeStyle = "#FF1744";
      ctx.lineWidth = 6 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.stroke();
      // Blazing crimson eye-glint star
      drawFourPointGlint(ctx, sx, sy - 14, 18 + p * 36, "#FF1744", "#FFFFFF");
      ctx.restore();
    }

    if (this.conquerorTint > 0 && !this.reducedMotion) {
      const alpha = Math.min(0.34, this.conquerorTint * 0.56);
      const grad = ctx.createRadialGradient(vw / 2, vh / 2, vw * 0.14, vw / 2, vh / 2, vw * 0.72);
      grad.addColorStop(0, "rgba(10, 6, 18, 0)");
      grad.addColorStop(1, `rgba(220, 20, 60, ${alpha.toFixed(3)})`);
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }

    if (this.impactFrames <= 0) return;
    this.impactFrames--;
    const invert = this.impactFrames % 2 === 0;
    const cx = this.impactCx - scrollX;
    const cy = this.impactCy - scrollY;

    ctx.save();
    ctx.fillStyle = invert ? "rgba(8, 4, 16, 0.9)" : "rgba(255, 255, 255, 0.94)";
    ctx.fillRect(0, 0, vw, vh);

    ctx.strokeStyle = invert ? "#FFFFFF" : "#0A0612";
    const lines = 64;
    for (let i = 0; i < lines; i++) {
      const a = (i / lines) * Math.PI * 2 + (invert ? 0.03 : 0);
      const inner = 68 + (i % 4) * 26;
      ctx.lineWidth = i % 3 === 0 ? 5.5 : 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * 2100, cy + Math.sin(a) * 2100);
      ctx.stroke();
    }

    if (this.impactWord && invert) {
      ctx.font = `900 112px var(--font-sfx), "Dela Gothic One", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeStyle = "#FF1744";
      ctx.lineWidth = 10;
      ctx.strokeText(this.impactWord, vw / 2, vh / 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(this.impactWord, vw / 2, vh / 2);
    }
    ctx.restore();
  }

  drawCardOverlays(
    ctx: CanvasRenderingContext2D,
    rubber: RubberDomController,
    now: number,
    pointerX: number,
    pointerY: number,
    platformByEl?: Map<HTMLElement, DomPlatform>,
    scrollX = 0,
    scrollY = 0
  ) {
    const nowSec = now / 1000;
    const vh = window.innerHeight;

    for (const s of rubber.getActiveStates()) {
      const wobbling =
        Math.abs(s.vsx) > 0.65 ||
        Math.abs(s.vsy) > 0.65 ||
        Math.abs(s.vrot) > 6;
      const hasAny =
        wobbling ||
        s.eyesUntil > now ||
        s.jawUntil > now ||
        s.dizzyUntil > now ||
        s.cymbalUntil > now ||
        s.peelUntil > now ||
        s.hakiUntil > now;
      if (!hasAny || !s.el.isConnected) continue;

      // Derive viewport bounds from cached platform terrain + live rubber offset
      // instead of calling getBoundingClientRect() on every active card every frame.
      const plat = platformByEl?.get(s.el);
      const r = plat
        ? {
            left: plat.left - scrollX + s.tx,
            right: plat.right - scrollX + s.tx,
            top: plat.top - scrollY + s.ty,
            bottom: plat.bottom - scrollY + s.ty,
            width: plat.width,
            height: plat.height,
          }
        : s.el.getBoundingClientRect();
      if (r.bottom < -90 || r.top > vh + 90) continue;

      // 0. Anime Rubber Wobble Motion Brackets `((  ))` when card is jiggling hard!
      if (wobbling) {
        ctx.save();
        ctx.strokeStyle = "#1B1136";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        const midY = r.top + r.height * 0.5;
        const span = Math.min(48, r.height * 0.28);
        for (const off of [10, 20]) {
          // Left bracket `(`
          ctx.beginPath();
          ctx.arc(r.left - off + 16, midY, span, Math.PI * 0.72, Math.PI * 1.28);
          ctx.stroke();
          // Right bracket `)`
          ctx.beginPath();
          ctx.arc(r.right + off - 16, midY, span, -Math.PI * 0.28, Math.PI * 0.28);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 1. Massive Cel-Shaded Ground Peel Rubber Wave Banner!
      if (s.peelUntil > now) {
        const remain = (s.peelUntil - now) / 1050;
        const amp = Math.sin(remain * Math.PI) * 34;
        ctx.save();
        ctx.beginPath();
        const steps = 24;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const px = r.left + r.width * t;
          const wave = Math.sin(t * Math.PI * 3.5 - nowSec * 26 * s.peelDir) * amp * Math.sin(t * Math.PI);
          const py = r.top + wave - amp * 0.35;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineTo(r.right, r.top + 8);
        ctx.lineTo(r.left, r.top + 8);
        ctx.closePath();
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.fill();
        ctx.strokeStyle = "#1B1136";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }

      // 2. Dawn Cymbal golden brass clash vibration arcs (hands themselves are now cel-animated sprites!)
      if (s.cymbalUntil > now) {
        ctx.save();
        ctx.strokeStyle = "#F59E0B";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(r.left - 34, r.top + r.height / 2, 26, Math.PI * 0.65, Math.PI * 1.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r.right + 34, r.top + r.height / 2, 26, -Math.PI * 0.35, Math.PI * 0.35);
        ctx.stroke();
        ctx.restore();
      }

      // 3. GIANT 1930s Stalk Googly Eyes (52px tall!) tracking cursor!
      if (s.eyesUntil > now) {
        const remain = (s.eyesUntil - now) / 1600;
        const pop = Math.sin(Math.min(1, (1 - remain) * 5) * Math.PI * 0.5) * 52;
        const wobble = Math.sin(nowSec * 22) * 5;
        const ex = r.left + r.width * 0.5;
        const ey = r.top - 2;

        ctx.save();
        [-24, 24].forEach((ox) => {
          const eyeX = ex + ox + wobble * (ox > 0 ? 1 : -1) * 0.4;
          const eyeY = ey - pop;
          ctx.strokeStyle = "#1B1136";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(ex + ox * 0.4, ey);
          ctx.quadraticCurveTo(eyeX + ox * 0.25, ey - pop * 0.55, eyeX, eyeY);
          ctx.stroke();

          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.ellipse(eyeX, eyeY, 15, 19, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          const ang = Math.atan2(pointerY - eyeY, pointerX - eyeX);
          const px = eyeX + Math.cos(ang) * 5;
          const py = eyeY + Math.sin(ang) * 6;
          // Concentric Nika ringed shock pupil!
          ctx.fillStyle = "#E11D48";
          ctx.beginPath();
          ctx.arc(px, py, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.stroke();
        });
        ctx.restore();
      }

      // 4. Dropped 1930s Cartoon Jaw with Piano-Key Teeth!
      if (s.jawUntil > now) {
        const remain = (s.jawUntil - now) / 1300;
        const drop = Math.sin(Math.min(1, (1 - remain) * 5) * Math.PI * 0.5) * 28;
        const jx = r.left + r.width * 0.5;
        const jy = r.top + 8;
        ctx.save();
        ctx.fillStyle = "#7F1D1D";
        ctx.strokeStyle = "#1B1136";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(jx - 32, jy, 64, 16 + drop, [6, 6, 22, 22]);
        ctx.fill();
        ctx.stroke();
        // Top & bottom cartoon piano-key tooth bands
        ctx.fillStyle = "#FFFDF7";
        ctx.fillRect(jx - 28, jy + 2, 56, 8);
        ctx.strokeRect(jx - 28, jy + 2, 56, 8);
        // Pink tongue wobbling!
        ctx.fillStyle = "#FB7185";
        ctx.beginPath();
        ctx.ellipse(jx, jy + 10 + drop * 0.72, 16, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 5. Tilted 3D Halo of Spinning Yellow Dizzy Stars + Tiny Chirping Cartoon Birds!
      if (s.dizzyUntil > now) {
        const cx = r.left + r.width * 0.5;
        const cy = r.top - 22;
        ctx.save();
        ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 66, 15, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 5; i++) {
          const a = nowSec * 5.6 + i * ((Math.PI * 2) / 5);
          const ox = cx + Math.cos(a) * 66;
          const oy = cy + Math.sin(a) * 15;
          if (i % 2 === 0) {
            drawCartoonStar(ctx, ox, oy, 9.5, "#FDE047", "#1B1136");
          } else {
            drawMiniBird(ctx, ox, oy, nowSec * 18 + i);
          }
        }
        ctx.restore();
      }

      // 6. Conqueror's Haki Crackling Crimson Flame Border Glow + Jagged Fracture Scars!
      if (s.hakiUntil > now) {
        ctx.save();
        ctx.strokeStyle = "#FF1744";
        ctx.shadowColor = "#FF2E93";
        ctx.shadowBlur = 18;
        ctx.lineWidth = 3.6;
        ctx.strokeRect(r.left - 3, r.top - 3, r.width + 6, r.height + 6);

        // Jagged black-and-crimson Conqueror crack lines shooting inward from corners
        ctx.shadowBlur = 8;
        ctx.lineWidth = 2.6;
        const corners = [
          [r.left + 8, r.top + 8, 1, 1],
          [r.right - 8, r.top + 8, -1, 1],
          [r.left + 8, r.bottom - 8, 1, -1],
        ] as const;
        for (const [cx, cy, dx, dy] of corners) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + dx * 22, cy + dy * 14);
          ctx.lineTo(cx + dx * 16, cy + dy * 30);
          ctx.lineTo(cx + dx * 44, cy + dy * 42);
          ctx.strokeStyle = "#FF1744";
          ctx.stroke();
          ctx.strokeStyle = "#0A080C";
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.lineWidth = 2.6;
        }
        ctx.restore();
      }
    }
  }

  /** Draw Roadrunner figure-8 motion arcs & speed lines around sprinting Luffy */
  drawWheelRunSmear(ctx: CanvasRenderingContext2D, screenX: number, screenY: number, face: 1 | -1, nowSec: number) {
    ctx.save();
    ctx.translate(screenX, screenY - 22);
    for (let i = 0; i < 6; i++) {
      const a = nowSec * 28 + i * 1.05;
      ctx.strokeStyle = i % 2 === 0 ? "#FDE047" : "#FFFFFF";
      ctx.lineWidth = i % 2 === 0 ? 3.5 : 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + (i % 3) * 6, a, a + 1.15);
      ctx.stroke();
    }
    // Trailing cartoon horizontal speed streaks behind heels
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.5;
    for (let s = 0; s < 3; s++) {
      const y = -16 + s * 14;
      const len = 32 + ((nowSec * 120 + s * 19) % 36);
      ctx.beginPath();
      ctx.moveTo(-face * 26, y);
      ctx.lineTo(-face * (26 + len), y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Subtle Clawline aim reticle at mouse cursor so E feels surgical */
  drawCursorReticle(ctx: CanvasRenderingContext2D, viewX: number, viewY: number, nowSec: number) {
    ctx.save();
    ctx.translate(viewX, viewY);
    ctx.rotate(nowSec * 1.4);
    ctx.strokeStyle = "rgba(109, 40, 217, 0.55)";
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(251, 191, 36, 0.85)";
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawWorldVfx(
    ctx: CanvasRenderingContext2D,
    scrollX: number,
    scrollY: number
  ) {
    ctx.save();
    ctx.translate(-scrollX, -scrollY);

    for (const ring of this.rings) {
      const p = 1 - ring.life / ring.maxLife;
      const rad = ring.r + (ring.maxR - ring.r) * p;
      ctx.save();
      if (ring.fill) {
        ctx.fillStyle = ring.fill;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = Math.max(0.8, ring.lineWidth * (1 - p));
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const bolt of this.bolts) {
      const frac = bolt.life / bolt.maxLife;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "miter";
      ctx.shadowColor = "#FF1744";
      ctx.shadowBlur = 18;
      ctx.strokeStyle = "#FF1744";
      ctx.lineWidth = Math.max(2, bolt.width * frac);
      ctx.beginPath();
      bolt.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#0A080C";
      ctx.lineWidth = Math.max(1.3, bolt.width * 0.48 * frac);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.dust) {
      const rad = Math.max(0.8, p.r * (p.life / p.maxLife));
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.strokeStyle = "#1B1136";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const sp of this.sparks) {
      const sz = Math.max(1, sp.size * (sp.life / sp.maxLife));
      drawCartoonStar(ctx, sp.x, sp.y, sz, sp.color, "#1B1136");
    }

    for (const w of this.sfx) {
      const s = w.life > w.maxLife - 0.11 ? 1.28 : Math.min(1, w.life * 4.5);
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(w.rot);
      ctx.scale(s, s);
      ctx.font = `900 ${w.size}px var(--font-sfx), "Dela Gothic One", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 6.5;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1B1136";
      ctx.strokeText(w.text, 0, 0);
      ctx.fillStyle = w.color;
      ctx.fillText(w.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}

function drawCartoonStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke: string
) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.44;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawMiniBird(ctx: CanvasRenderingContext2D, x: number, y: number, flap: number) {
  const wing = Math.sin(flap) * 5;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#38BDF8";
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Flapping wing
  ctx.beginPath();
  ctx.moveTo(-2, -1);
  ctx.quadraticCurveTo(-7, -8 + wing, -12, -2 + wing);
  ctx.stroke();
  // Yellow beak
  ctx.fillStyle = "#FBBF24";
  ctx.beginPath();
  ctx.moveTo(6, -2);
  ctx.lineTo(11, 0);
  ctx.lineTo(6, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFourPointGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  outer: string,
  inner: string
) {
  ctx.save();
  ctx.translate(x, y);
  for (const [rad, color] of [[r, outer], [r * 0.48, inner]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -rad);
    ctx.quadraticCurveTo(rad * 0.14, -rad * 0.14, rad, 0);
    ctx.quadraticCurveTo(rad * 0.14, rad * 0.14, 0, rad);
    ctx.quadraticCurveTo(-rad * 0.14, rad * 0.14, -rad, 0);
    ctx.quadraticCurveTo(-rad * 0.14, -rad * 0.14, 0, -rad);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
