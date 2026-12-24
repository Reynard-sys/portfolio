import type { DomPlatform, PlatformKind } from "./types";

const PLATFORM_SELECTOR = [
  "main .manga-panel",
  "main .manga-panel-skew",
  "main .bento-tile",
  "main .poneglyph-slab",
  "main .op-poneglyph-frame",
  "main .op-pinned-poster",
  "main .op-marine-warrant",
  "main .op-target-scroll-card",
  "main .op-logbook-cover",
  "main .op-dispatch-panel",
  "main .poster-swing",
  "main .rubber-card",
  "main [data-dominion]",
  "#gl-arcade a[data-game]",
  "main .rubber-pill[data-bounce-divider]",
  "footer",
].join(", ");

function classifyElement(el: HTMLElement): PlatformKind {
  if (el.tagName === "FOOTER") return "footer";
  if (el.matches(".poneglyph-slab, .op-poneglyph-frame")) return "poneglyph";
  if (el.matches("[data-dominion='poster']") || el.querySelector("[data-dominion-portrait]")) {
    return "portrait";
  }
  if (el.matches(".poster-swing, .op-marine-warrant, .op-target-scroll-card")) return "wanted";
  if (el.matches("[data-game]")) return "arcade";
  if (el.matches(".bento-tile, .op-pinned-poster")) return "project";
  if (el.closest("#gl-top")) return "hero";
  if (el.matches(".rubber-pill")) return "divider";
  return "generic";
}

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (el.offsetWidth === 0 && el.offsetHeight === 0) return false;
  if (el.closest("[aria-hidden='true']")) return false;
  if (el.closest("[role='dialog']")) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
    return false;
  }
  if (style.position === "fixed") return false;
  return true;
}

/**
 * Scans live portfolio DOM cards, posters, Poneglyphs, and dividers into
 * document-space 2D platformer terrain. Subtracts any active rubber inline
 * translation so platform surfaces stay rock-steady while bouncing.
 */
export function scanDomPlatforms(
  getOffset?: (el: HTMLElement) => { tx: number; ty: number } | undefined
): DomPlatform[] {
  const seen = new Set<HTMLElement>();
  const parentWidthCache = new Map<HTMLElement, number>();
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(PLATFORM_SELECTOR));
  const sx = window.scrollX;
  const sy = window.scrollY;
  const vwThreshold = window.innerWidth * 0.85;
  const platforms: DomPlatform[] = [];
  let nextId = 1;

  for (const el of nodes) {
    if (seen.has(el)) continue;
    // Skip nested .rubber-card inside an already-captured .bento-tile or .poster-swing
    const parent = el.parentElement?.closest<HTMLElement>(PLATFORM_SELECTOR);
    if (parent && parent.tagName !== "FOOTER") {
      let pw = parentWidthCache.get(parent);
      if (pw === undefined) {
        pw = parent.getBoundingClientRect().width;
        parentWidthCache.set(parent, pw);
      }
      if (pw < vwThreshold) continue;
    }
    if (!isElementVisible(el)) continue;
    seen.add(el);

    const rect = el.getBoundingClientRect();
    if (rect.width < 48 || rect.height < 24) continue;

    const off = getOffset?.(el);
    const left = rect.left + sx - (off?.tx ?? 0);
    const top = rect.top + sy - (off?.ty ?? 0);
    const right = left + rect.width;
    const bottom = top + rect.height;
    const kind = classifyElement(el);

    platforms.push({
      id: nextId++,
      el,
      kind,
      left,
      right,
      top,
      bottom,
      width: rect.width,
      height: rect.height,
      climbableLeft: rect.height >= 96 && kind !== "footer" && kind !== "divider",
      climbableRight: rect.height >= 96 && kind !== "footer" && kind !== "divider",
    });
  }

  // Sort top-to-bottom for deterministic one-way landing sweeps
  platforms.sort((a, b) => a.top - b.top);
  return platforms;
}

export function getWorldBounds() {
  const docEl = document.documentElement;
  const width = Math.max(window.innerWidth, docEl.clientWidth);
  const height = Math.max(window.innerHeight, docEl.scrollHeight);
  return { width, height };
}
