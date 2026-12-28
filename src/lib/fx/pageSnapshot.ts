import { getPerfTier } from "@/lib/perfProfile";

/**
 * Lets the cinematics grab the real page. Same-document View Transitions hand us the
 * page (and any named element) as GPU textures, so cards can fly without touching layout.
 */

export interface Piece {
  name: string;
  /** Centre relative to the middle of the viewport, in CSS pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
}

const SKIP = "script,style,svg,canvas,video,iframe,[data-theme-fx],[data-theme-keep-together],[hidden],sakuga-tooltip";

/** Walks down from the page root until blocks are card-sized, and names those on screen. */
export function nameVisiblePieces(prefix: string): { pieces: Piece[]; release: () => void } {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const area = w * h;
  const tier = getPerfTier();
  const limit = tier === "high" ? 16 : tier === "medium" ? 11 : 7;
  const root = document.getElementById("theme-rubber-stage");
  const found: { el: HTMLElement; rect: DOMRect }[] = [];
  let queue: Element[] = root ? [...root.children] : [];
  for (let visited = 0; queue.length && visited < 260 && found.length < limit * 2; ) {
    const next: Element[] = [];
    for (const el of queue) {
      if (++visited > 260) break;
      if (!(el instanceof HTMLElement) || el.matches(SKIP)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 8 || rect.top > h - 8 || rect.right < 8 || rect.left > w - 8) {
        // An off-screen wrapper can still hold fixed or overflowing children.
        if (rect.width * rect.height === 0) next.push(...el.children);
        continue;
      }
      const shown =
        (Math.min(rect.right, w) - Math.max(rect.left, 0)) * (Math.min(rect.bottom, h) - Math.max(rect.top, 0));
      // A block that is mostly off screen would drag its unseen part into view.
      const peeking = shown < rect.width * rect.height * 0.45;
      if (shown > area * 0.3 || rect.height > h * 1.15 || peeking) next.push(...el.children);
      else if (shown > area * 0.0016) found.push({ el, rect });
    }
    queue = next;
  }
  const chosen = found
    .filter(({ el }) => {
      const style = getComputedStyle(el);
      return style.visibility === "visible" && style.display !== "inline" && style.opacity !== "0";
    })
    .sort((a, b) => b.rect.width * b.rect.height - a.rect.width * a.rect.height)
    .slice(0, limit);
  const pieces = chosen.map(({ el, rect }, i) => {
    const name = `${prefix}-${i}`;
    el.style.setProperty("view-transition-name", name);
    return {
      name,
      x: rect.left + rect.width / 2 - w / 2,
      y: rect.top + rect.height / 2 - h / 2,
      w: rect.width,
      h: rect.height,
    };
  });
  return {
    pieces,
    release: () => chosen.forEach(({ el }) => el.style.removeProperty("view-transition-name")),
  };
}

export function canSnapshot() {
  return typeof document.startViewTransition === "function" && document.visibilityState === "visible";
}

/** Runs a Web Animation on one of the snapshot layers. */
export function animateLayer(
  layer: string,
  keyframes: Keyframe[] | PropertyIndexedKeyframes,
  timing: KeyframeAnimationOptions
) {
  return document.documentElement.animate(keyframes, {
    fill: "both",
    ...timing,
    pseudoElement: `::view-transition-${layer}`,
  });
}
