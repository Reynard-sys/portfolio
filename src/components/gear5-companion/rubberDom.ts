import type { DomPlatform, PlatformKind, RubberBonkOptions, RubberCardState } from "./types";

/**
 * 1000x Extreme Non-Destructive DOM Rubberization Spring Engine.
 *
 * Uses ultra-juicy underdamped harmonic springs (`k=195, c=7.4`) so cards wobble
 * 4-5 times like vulcanized anime rubber, paper-thin Dawn Cymbal accordion squishes,
 * sympathetic neighbor jelly waves, and cartoonish loosened-pin tilts.
 *
 * Writes ONLY to individual CSS properties (`translate`, `scale`, `rotate`),
 * composing safely with existing transforms and resetting to `""` on settle or Toggle Off.
 */
export class RubberDomController {
  private cards = new Map<HTMLElement, RubberCardState>();
  private reducedMotion = false;

  setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced;
    if (reduced) this.resetAll();
  }

  private ensure(el: HTMLElement, kind: PlatformKind = "generic"): RubberCardState {
    let state = this.cards.get(el);
    if (!state) {
      state = {
        el,
        kind,
        sx: 1,
        vsx: 0,
        sy: 1,
        vsy: 0,
        tx: 0,
        vtx: 0,
        ty: 0,
        vty: 0,
        rot: 0,
        vrot: 0,
        active: false,
        looseTilt: 0,
        dizzyUntil: 0,
        eyesUntil: 0,
        jawUntil: 0,
        cymbalUntil: 0,
        peelUntil: 0,
        jellyUntil: 0,
        hakiUntil: 0,
        peelDir: 1,
      };
      this.cards.set(el, state);
    } else if (kind !== "generic") {
      state.kind = kind;
    }
    return state;
  }

  getOffset(el: HTMLElement): { tx: number; ty: number } | undefined {
    const state = this.cards.get(el);
    if (!state || !state.active) return undefined;
    return { tx: state.tx, ty: state.ty };
  }

  getActiveStates(): IterableIterator<RubberCardState> {
    return this.cards.values();
  }

  bonk(el: HTMLElement, kind: PlatformKind, opts: RubberBonkOptions = {}) {
    if (this.reducedMotion || !el.isConnected) return;
    if (
      document.activeElement &&
      el.contains(document.activeElement) &&
      document.activeElement.matches("input, textarea")
    ) {
      return;
    }

    const s = this.ensure(el, kind);
    const now = performance.now();
    const jellyBoost = kind === "poneglyph" ? 1.32 : 1.15;

    if (opts.sx !== undefined) s.vsx += (opts.sx - 1) * 29 * jellyBoost;
    if (opts.sy !== undefined) s.vsy += (opts.sy - 1) * 29 * jellyBoost;
    if (opts.tx !== undefined) s.vtx += opts.tx * 16 * jellyBoost;
    if (opts.ty !== undefined) s.vty += opts.ty * 16 * jellyBoost;
    if (opts.rot !== undefined) s.vrot += opts.rot * 18 * jellyBoost;

    if (opts.hitCountBump) {
      // Knock one cartoon pin slightly crooked (clamped so card stays 100% readable!)
      const dir = (opts.rot ?? 1) >= 0 ? 1 : -1;
      s.looseTilt = Math.max(-5.5, Math.min(5.5, s.looseTilt + dir * (1.2 + Math.random() * 1.4)));
    }

    if (opts.dizzyMs) s.dizzyUntil = Math.max(s.dizzyUntil, now + opts.dizzyMs);
    if (opts.eyesMs) s.eyesUntil = Math.max(s.eyesUntil, now + opts.eyesMs);
    if (opts.jawMs) s.jawUntil = Math.max(s.jawUntil, now + opts.jawMs);
    if (opts.cymbalMs) {
      s.cymbalUntil = Math.max(s.cymbalUntil, now + opts.cymbalMs);
      // Kick outward rebound impulse ready for release!
      s.vsx -= 16;
    }
    if (opts.peelMs) {
      s.peelUntil = Math.max(s.peelUntil, now + opts.peelMs);
      s.peelDir = (opts.rot ?? 1) >= 0 ? 1 : -1;
    }
    if (opts.jellyMs) s.jellyUntil = Math.max(s.jellyUntil, now + opts.jellyMs);
    if (opts.hakiMs) s.hakiUntil = Math.max(s.hakiUntil, now + opts.hakiMs);

    s.active = true;
  }

  /** Sympathetic rubber shock-ripple into neighboring cards! */
  rippleNeighbors(
    sourceEl: HTMLElement,
    platforms: DomPlatform[],
    cx: number,
    cy: number,
    radius = 520,
    strength = 1
  ) {
    if (this.reducedMotion) return;
    for (const p of platforms) {
      if (p.el === sourceEl || p.kind === "footer") continue;
      const px = (p.left + p.right) / 2;
      const py = (p.top + p.bottom) / 2;
      const dist = Math.hypot(px - cx, py - cy);
      if (dist > radius) continue;
      const falloff = (1 - dist / radius) * strength;
      const delay = Math.round(dist * 0.14);
      window.setTimeout(() => {
        this.bonk(p.el, p.kind, {
          sy: 1 - 0.14 * falloff,
          sx: 1 + 0.13 * falloff,
          ty: 14 * falloff,
          rot: (px >= cx ? 1 : -1) * 3.2 * falloff,
        });
      }, delay);
    }
  }

  /** Elastic taffy stretch while Clawline grabs a card */
  tug(el: HTMLElement, kind: PlatformKind, dx: number, dy: number) {
    if (this.reducedMotion || !el.isConnected) return;
    const s = this.ensure(el, kind);
    const clampedX = Math.max(-34, Math.min(34, dx * 0.22));
    const clampedY = Math.max(-28, Math.min(28, dy * 0.22));
    s.tx += (clampedX - s.tx) * 0.42;
    s.ty += (clampedY - s.ty) * 0.42;
    s.sx += (1 + Math.abs(clampedX) * 0.008 - s.sx) * 0.42;
    s.sy += (1 - Math.abs(clampedX) * 0.005 - s.sy) * 0.42;
    s.rot += (clampedX * 0.22 - s.rot) * 0.42;
    s.active = true;
  }

  step(dt: number, now: number) {
    if (this.reducedMotion) return;

    for (const [el, s] of this.cards) {
      if (!el.isConnected) {
        this.cards.delete(el);
        continue;
      }

      const hasTimers =
        s.dizzyUntil > now ||
        s.eyesUntil > now ||
        s.jawUntil > now ||
        s.cymbalUntil > now ||
        s.peelUntil > now ||
        s.jellyUntil > now ||
        s.hakiUntil > now;

      if (!s.active && !hasTimers && Math.abs(s.looseTilt) < 0.05) continue;

      // Extreme vulcanized rubber spring: bouncy, jiggly, multi-oscillation!
      const k = 195;
      const c = 7.4;

      // Paper-thin Dawn Cymbal clamp (0.09 width!) -> huge accordion springback on release!
      const isCymbal = s.cymbalUntil > now;
      const targetSx = isCymbal ? 0.09 : 1;
      const targetSy = isCymbal ? 1.42 : 1;
      const targetRot = s.looseTilt;

      s.vsx += (-k * (s.sx - targetSx) - c * s.vsx) * dt;
      s.sx += s.vsx * dt;

      s.vsy += (-k * (s.sy - targetSy) - c * s.vsy) * dt;
      s.sy += s.vsy * dt;

      s.vtx += (-k * s.tx - c * s.vtx) * dt;
      s.tx += s.vtx * dt;

      s.vty += (-k * s.ty - c * s.vty) * dt;
      s.ty += s.vty * dt;

      s.vrot += (-k * (s.rot - targetRot) - c * s.vrot) * dt;
      s.rot += s.vrot * dt;

      // Wide cartoon rubber envelope while staying safe & readable
      s.sx = Math.max(0.08, Math.min(1.56, s.sx));
      s.sy = Math.max(0.5, Math.min(1.58, s.sy));
      s.tx = Math.max(-58, Math.min(58, s.tx));
      s.ty = Math.max(-46, Math.min(46, s.ty));
      s.rot = Math.max(-14, Math.min(14, s.rot));

      const settled =
        Math.abs(s.sx - 1) < 0.002 &&
        Math.abs(s.vsx) < 0.02 &&
        Math.abs(s.sy - 1) < 0.002 &&
        Math.abs(s.vsy) < 0.02 &&
        Math.abs(s.tx) < 0.15 &&
        Math.abs(s.vtx) < 0.25 &&
        Math.abs(s.ty) < 0.15 &&
        Math.abs(s.vty) < 0.25 &&
        Math.abs(s.rot - targetRot) < 0.06 &&
        Math.abs(s.vrot) < 0.12 &&
        !isCymbal;

      if (settled && Math.abs(s.looseTilt) < 0.05) {
        s.sx = 1;
        s.sy = 1;
        s.tx = 0;
        s.ty = 0;
        s.rot = 0;
        s.vsx = s.vsy = s.vtx = s.vty = s.vrot = 0;
        s.active = false;
        el.style.translate = "";
        el.style.scale = "";
        el.style.rotate = "";
      } else {
        el.style.translate = `${s.tx.toFixed(1)}px ${s.ty.toFixed(1)}px`;
        el.style.scale = `${s.sx.toFixed(3)} ${s.sy.toFixed(3)}`;
        el.style.rotate = `${s.rot.toFixed(2)}deg`;
      }
    }
  }

  resetAll() {
    for (const [el] of this.cards) {
      if (el.isConnected) {
        el.style.translate = "";
        el.style.scale = "";
        el.style.rotate = "";
      }
    }
    this.cards.clear();
  }
}
