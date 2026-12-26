/* Bends a real card like a rubber sheet. The card is cut into strips that each show their
   own slice of it, and neighbouring strips always meet, so words and pictures bend with it. */

export type WarpKind = "peel" | "punch" | "accordion";

export interface WarpHit {
  /** Where on the card, in px from its left (peel) or top (punch) edge. */
  at: number;
  /** Which way a punch travels. */
  dir?: 1 | -1;
}

interface Sheet extends WarpHit {
  /** Size along the cut direction, and across it. */
  length: number;
  depth: number;
}

/** Seconds from grabbing the card to slamming it back down. */
export const PEEL_SLAM = 0.24;
const PUNCH_HOLD = 0.07;
const CLAP_HOLD = 0.13;
const FRAME = 1 / 24;
const BLEED = 26;
const INK = "#1b1136";

const bell = (d: number) => Math.exp(-(Math.abs(d) ** 1.6));
const farEdge = (s: Sheet) => Math.max(s.at, s.length - s.at);
const waveSpeed = (s: Sheet) => Math.max(1000, farEdge(s) / 0.5);

export function warpDuration(kind: WarpKind, sheet: Sheet) {
  if (kind === "peel") return PEEL_SLAM + (farEdge(sheet) + 260) / waveSpeed(sheet);
  return kind === "punch" ? 0.82 : 0.95;
}

/** Offset of one point on the sheet: along the cut direction, then across it. */
export function warpPoint(kind: WarpKind, sheet: Sheet, p: number, t: number, odd = false): [number, number] {
  const { at, length, depth, dir = 1 } = sheet;
  const d = p - at;
  if (kind === "peel") {
    const high = Math.min(104, 44 + depth * 0.28);
    if (t < PEEL_SLAM) {
      // Fists pull a tent out of the sheet, and its far ends slide in to feed it
      const pull = Math.sin((Math.min(1, t / (PEEL_SLAM * 0.8)) * Math.PI) / 2);
      return [-Math.sign(d) * Math.min(14, Math.abs(d) * 0.1) * pull, -high * pull * bell(d / 92)];
    }
    // Slammed down, the slack races to both ends as a whip
    const run = (t - PEEL_SLAM) * waveSpeed(sheet);
    const crest = Math.max(bell((d - run) / 78), bell((d + run) / 78));
    const wake = Math.max(bell((d - run + 135) / 62), bell((d + run - 135) / 62));
    const fresh = Math.min(1, run / 90);
    return [0, -high * 0.72 * crest + 13 * wake * fresh];
  }
  if (kind === "punch") {
    const s = Math.max(0, t - PUNCH_HOLD);
    const twang = Math.exp(-5.4 * s) * Math.cos(2 * Math.PI * 4.4 * s);
    // The dent under the fist opens out into the whole sheet ringing
    const spread = Math.min(1, s / 0.16);
    const bow = Math.sin(Math.PI * Math.max(0, Math.min(1, p / length))) - 0.35;
    const reach = Math.min(74, 30 + depth * 0.09);
    return [0, dir * reach * twang * (bell(d / 74) * (1 - spread) + bow * 0.7 * spread)];
  }
  const s = Math.max(0, t - CLAP_HOLD);
  const open = 1 - 0.86 * Math.exp(-5 * s) * Math.cos(2 * Math.PI * 2.7 * s);
  const pleat = Math.max(0, 1 - open) * 17;
  return [(p - length / 2) * (open - 1), odd ? pleat : -pleat];
}

/** Flat tones, stepped by how steeply a strip leans away from the light. */
function shade(slope: number): [string, number] {
  if (slope > 0.32) return [INK, 0.3];
  if (slope > 0.1) return [INK, 0.15];
  if (slope < -0.32) return ["#ffffff", 0.24];
  return [INK, 0];
}

interface Strip {
  box: HTMLElement;
  tone: HTMLElement;
  from: number;
  to: number;
}

export class RubberWarp {
  readonly root: HTMLElement;
  private strips: Strip[] = [];
  private time = 0;
  private drawn = -1;
  private readonly duration: number;

  /** Null when a card is too heavy to copy, or holds something a copy cannot show. */
  static on(el: HTMLElement, kind: WarpKind, hit: WarpHit): RubberWarp | null {
    const parent = el.parentElement;
    if (!parent || el.offsetWidth < 60 || el.offsetHeight < 30) return null;
    if (el.querySelector("video, iframe")) return null;
    if ([...el.querySelectorAll("canvas")].some((c) => c.offsetWidth > 320)) return null;
    const budget = Math.floor(5200 / (el.getElementsByTagName("*").length + 1));
    if (budget < 10) return null;
    return new RubberWarp(el, parent, kind, hit, budget);
  }

  private constructor(
    private readonly el: HTMLElement,
    parent: HTMLElement,
    private readonly kind: WarpKind,
    hit: WarpHit,
    budget: number
  ) {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const rows = kind === "punch";
    this.sheet = { ...hit, length: rows ? h : w, depth: rows ? w : h };
    this.duration = warpDuration(kind, this.sheet);

    const css = getComputedStyle(el);
    const root = document.createElement("div");
    root.className = "rubber-warp";
    root.setAttribute("aria-hidden", "true");
    root.inert = true;
    Object.assign(root.style, {
      left: `${el.offsetLeft}px`,
      top: `${el.offsetTop}px`,
      width: `${w}px`,
      height: `${h}px`,
      transform: css.transform,
      transformOrigin: css.transformOrigin,
      translate: el.style.translate,
      scale: el.style.scale,
      rotate: el.style.rotate,
    });

    if (kind === "peel") {
      const floor = document.createElement("div");
      floor.className = "rubber-warp-floor";
      floor.style.borderRadius = css.borderRadius;
      root.append(floor);
    }

    const source = this.copy(w, h);
    const count = Math.max(8, Math.min(budget, 46, Math.round(this.sheet.length / (kind === "accordion" ? 30 : 22))));
    for (let i = 0; i < count; i++) {
      const from = (this.sheet.length * i) / count;
      const to = (this.sheet.length * (i + 1)) / count;
      // The outer strips keep the card's shadow. The others overlap by a pixel, or seams show.
      const start = i ? from : -BLEED;
      const end = i < count - 1 ? to + 1 : to + BLEED;
      const box = document.createElement("div");
      box.className = "rubber-warp-strip";
      const inner = document.createElement("div");
      const tone = document.createElement("div");
      tone.style.borderRadius = css.borderRadius;
      const [x, y] = rows ? [-BLEED, start] : [start, -BLEED];
      Object.assign(box.style, {
        left: `${x}px`,
        top: `${y}px`,
        width: `${rows ? w + BLEED * 2 : end - start}px`,
        height: `${rows ? end - start : h + BLEED * 2}px`,
        transformOrigin: rows ? `${BLEED}px ${from - start}px` : `${from - start}px ${BLEED}px`,
      });
      Object.assign(inner.style, { left: `${-x}px`, top: `${-y}px`, width: `${w}px`, height: `${h}px` });
      inner.append(i ? source.cloneNode(true) : source, tone);
      box.append(inner);
      root.append(box);
      this.strips.push({ box, tone, from, to });
    }
    this.root = root;

    parent.append(root);
    // A transformed or contained ancestor can place it differently from offsetLeft
    const a = el.getBoundingClientRect();
    const b = root.getBoundingClientRect();
    root.style.left = `${el.offsetLeft + (a.left + a.width / 2 - b.left - b.width / 2)}px`;
    root.style.top = `${el.offsetTop + (a.top + a.height / 2 - b.top - b.height / 2)}px`;
    this.paintCanvases();
    el.style.visibility = "hidden";
    this.draw(0);
  }

  private readonly sheet: Sheet;

  private copy(w: number, h: number) {
    const copy = this.el.cloneNode(true) as HTMLElement;
    for (const node of [copy, ...copy.querySelectorAll("[id], [data-dominion]")]) {
      node.removeAttribute("id");
      node.removeAttribute("data-dominion");
    }
    Object.assign(copy.style, {
      position: "absolute",
      inset: "0 auto auto 0",
      width: `${w}px`,
      height: `${h}px`,
      minHeight: "0",
      maxWidth: "none",
      margin: "0",
      transform: "none",
      translate: "none",
      scale: "none",
      rotate: "none",
    });
    return copy;
  }

  /** Copied canvases start blank. */
  private paintCanvases() {
    const from = this.el.querySelectorAll("canvas");
    if (!from.length) return;
    for (const { box } of this.strips) {
      box.querySelectorAll("canvas").forEach((canvas, i) => {
        if (from[i]?.width) canvas.getContext("2d")?.drawImage(from[i], 0, 0);
      });
    }
  }

  /** False once the sheet has come to rest. */
  step(dt: number) {
    this.time += dt;
    if (this.time >= this.duration || !this.root.isConnected) return false;
    // Drawn at film rate, like Luffy
    const frame = Math.floor(this.time / FRAME);
    if (frame !== this.drawn) {
      this.drawn = frame;
      this.draw(frame * FRAME);
    }
    return true;
  }

  private draw(t: number) {
    const rows = this.kind === "punch";
    this.strips.forEach(({ box, tone, from, to }, i) => {
      const [a0, c0] = warpPoint(this.kind, this.sheet, from, t, i % 2 === 1);
      const [a1, c1] = warpPoint(this.kind, this.sheet, to, t, i % 2 === 0);
      const size = to - from;
      const along = ((size + a1 - a0) / size).toFixed(4);
      const slope = (c1 - c0) / size;
      box.style.transform = rows
        ? `matrix(1, 0, ${slope.toFixed(4)}, ${along}, ${c0.toFixed(2)}, ${a0.toFixed(2)})`
        : `matrix(${along}, ${slope.toFixed(4)}, 0, 1, ${a0.toFixed(2)}, ${c0.toFixed(2)})`;
      const [color, opacity] = shade(slope);
      tone.style.background = color;
      tone.style.opacity = String(opacity);
    });
  }

  dispose() {
    this.root.remove();
    this.el.style.visibility = "";
  }
}
