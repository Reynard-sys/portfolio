import type { DomPlatform } from "./types";
import type { Gear5SfxAudio } from "./sfxAudio";
import type { Gear5VfxLayer } from "./vfx";
import { isLowEndDevice } from "@/lib/perfProfile";

interface RubberShard {
  node: HTMLElement;
  /** Document coordinates */
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  sx: number;
  sy: number;
  bounces: number;
  age: number;
  maxAge: number;
  kind: "letter" | "image" | "chip";
}

interface SplitTextRecord {
  parent: Node;
  original: Text;
  wrapper: HTMLElement;
}

interface HiddenSpanRecord {
  span: HTMLElement;
  prevVisibility: string;
}

interface ClippedImageRecord {
  img: HTMLElement;
  prevClipPath: string;
  hits: number;
}

interface MaskedBorderRecord {
  el: HTMLElement;
  prevMask: string;
  prevWebkitMask: string;
  holes: string[];
}

const MAX_ACTIVE_SHARDS = 180;
const SHARD_GRAVITY = 1580;

/**
 * Hornet-inspired 100% Reversible Rubber-Breaking DOM Engine!
 *
 * Breaks live text into individual bouncing rubber letters, punches jagged craters
 * out of images with flying rubber shards, and chips cartoon holes out of card borders.
 *
 * - ZERO layout reflow (original glyphs stay in flow with `visibility: hidden`).
 * - Shards bounce off live DOM platforms & viewport walls with cartoon squash-and-stretch!
 * - `restoreAll()` cleanly restores EVERY mutated Text node, image clip-path, and border mask!
 */
export class RubberDomBreaker {
  private shards: RubberShard[] = [];
  private splitTexts: SplitTextRecord[] = [];
  private wrappedTextSet = new WeakSet<HTMLElement>();
  private hiddenSpans: HiddenSpanRecord[] = [];
  private brokenSpans = new WeakSet<HTMLElement>();
  private clippedImages = new Map<HTMLElement, ClippedImageRecord>();
  private maskedBorders = new Map<HTMLElement, MaskedBorderRecord>();
  private container: HTMLDivElement | null = null;
  private reducedMotion = false;

  setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced;
    if (reduced) this.restoreAll();
  }

  private ensureContainer(): HTMLDivElement {
    if (!this.container || !this.container.isConnected) {
      const div = document.createElement("div");
      div.setAttribute("data-gear5-shards", "true");
      div.setAttribute("aria-hidden", "true");
      div.style.cssText =
        "position:fixed;inset:0;pointer-events:none;z-index:71;overflow:clip;contain:layout style;";
      document.body.appendChild(div);
      this.container = div;
    }
    return this.container;
  }

  /** Lazily wrap text nodes inside a struck element into individual letter spans (preserving exact layout) */
  private ensureLetterSpans(root: HTMLElement): HTMLElement[] {
    if (!this.wrappedTextSet.has(root)) {
      this.wrappedTextSet.add(root);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const text = node.nodeValue;
          if (!text || !text.trim()) return NodeFilter.FILTER_REJECT;
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          if (parent.closest("script, style, svg, input, textarea, [data-gear5-letter-wrap]")) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      });

      const textNodes: Text[] = [];
      let cur = walker.nextNode();
      while (cur) {
        textNodes.push(cur as Text);
        cur = walker.nextNode();
      }

      for (const textNode of textNodes) {
        const parent = textNode.parentNode;
        if (!parent) continue;
        const wrapper = document.createElement("span");
        wrapper.setAttribute("data-gear5-letter-wrap", "true");
        const chars = Array.from(textNode.nodeValue ?? "");
        const frag = document.createDocumentFragment();
        for (const ch of chars) {
          if (/\s/.test(ch)) {
            frag.appendChild(document.createTextNode(ch));
          } else {
            const sp = document.createElement("span");
            sp.setAttribute("data-gear5-ch", "1");
            sp.style.display = "inline-block";
            sp.textContent = ch;
            frag.appendChild(sp);
          }
        }
        wrapper.appendChild(frag);
        parent.replaceChild(wrapper, textNode);
        this.splitTexts.push({ parent, original: textNode, wrapper });
      }
    }

    return Array.from(root.querySelectorAll<HTMLElement>("[data-gear5-ch='1']")).filter(
      (sp) => !this.brokenSpans.has(sp)
    );
  }

  /** Shatter letters near an impact point into bouncy cartoon rubber letters! */
  breakTextInElement(
    el: HTMLElement,
    impactDocX: number,
    impactDocY: number,
    opts: {
      radius?: number;
      maxLetters?: number;
      forceX?: number;
      forceY?: number;
      squeezeUp?: boolean;
    } = {}
  ): number {
    if (this.reducedMotion || !el.isConnected) return 0;
    const candidates = this.ensureLetterSpans(el);
    if (candidates.length === 0) return 0;

    const sx = window.scrollX;
    const sy = window.scrollY;
    const radius = opts.radius ?? 190;
    const maxLetters = opts.maxLetters ?? 14;

    // Score letters by closeness to impact
    const scored: Array<{ span: HTMLElement; rect: DOMRect; dist: number }> = [];
    const vh = window.innerHeight;
    for (const sp of candidates) {
      const r = sp.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.bottom < -40 || r.top > vh + 40) continue;
      const cx = r.left + r.width / 2 + sx;
      const cy = r.top + r.height / 2 + sy;
      const dist = Math.hypot(cx - impactDocX, cy - impactDocY);
      if (dist <= radius) {
        scored.push({ span: sp, rect: r, dist });
      }
    }

    scored.sort((a, b) => a.dist - b.dist);
    const chosen = scored.slice(0, maxLetters);
    const container = this.ensureContainer();
    const styleCache = new Map<HTMLElement, CSSStyleDeclaration>();

    let count = 0;
    for (const { span, rect } of chosen) {
      this.brokenSpans.add(span);
      this.hiddenSpans.push({ span, prevVisibility: span.style.visibility });
      span.style.visibility = "hidden";

      const styleOwner = span.parentElement ?? span;
      let cs = styleCache.get(styleOwner);
      if (!cs) {
        cs = window.getComputedStyle(styleOwner);
        styleCache.set(styleOwner, cs);
      }
      const clone = document.createElement("span");
      clone.textContent = span.textContent;
      clone.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        display: inline-block;
        font-family: ${cs.fontFamily};
        font-size: ${cs.fontSize};
        font-weight: ${cs.fontWeight};
        line-height: ${cs.lineHeight};
        color: ${cs.color};
        text-shadow: 2px 2px 0 rgba(27,17,54,0.32);
        will-change: transform;
        transform-origin: center center;
        user-select: none;
      `;
      container.appendChild(clone);

      const docX = rect.left + sx + rect.width / 2;
      const docY = rect.top + sy + rect.height / 2;
      const dx = docX - impactDocX;
      const dy = docY - impactDocY;
      const d = Math.max(12, Math.hypot(dx, dy));

      const vx = opts.squeezeUp
        ? (Math.random() - 0.5) * 460
        : (opts.forceX ?? 0) + (dx / d) * (240 + Math.random() * 340) + (Math.random() - 0.5) * 180;
      const vy = opts.squeezeUp
        ? -(580 + Math.random() * 440)
        : (opts.forceY ?? -340) + (dy / d) * 180 - Math.random() * 260;

      this.pushShard({
        node: clone,
        x: docX,
        y: docY,
        vx,
        vy,
        w: Math.max(10, rect.width),
        h: Math.max(14, rect.height),
        rot: (Math.random() - 0.5) * 20,
        vrot: (Math.random() - 0.5) * 760,
        sx: 1.35,
        sy: 0.72,
        bounces: 0,
        age: 0,
        maxAge: 9.5,
        kind: "letter",
      });
      count++;
    }
    return count;
  }

  /** Punch a jagged cartoon crater into an image inside `el` + launch bouncing rubber image shards! */
  fractureImagesInElement(
    el: HTMLElement,
    impactDocX: number,
    impactDocY: number,
    forceX = 0,
    ignoreDistance = false
  ) {
    if (this.reducedMotion || !el.isConnected) return;
    const imgs = Array.from(el.querySelectorAll<HTMLImageElement>("img"));
    if (imgs.length === 0) return;

    const sx = window.scrollX;
    const sy = window.scrollY;
    const vh = window.innerHeight;
    const container = this.ensureContainer();

    for (const img of imgs) {
      const r = img.getBoundingClientRect();
      if (r.width < 40 || r.height < 40) continue;
      if (r.bottom < -40 || r.top > vh + 40) continue;
      const cx = r.left + r.width / 2 + sx;
      const cy = r.top + r.height / 2 + sy;
      if (
        !ignoreDistance &&
        Math.hypot(cx - impactDocX, cy - impactDocY) > Math.max(r.width, r.height) * 0.95
      ) {
        continue;
      }

      const hitX = ignoreDistance ? cx + (Math.random() - 0.5) * r.width * 0.4 : impactDocX;
      const hitY = ignoreDistance ? cy + (Math.random() - 0.5) * r.height * 0.4 : impactDocY;

      let rec = this.clippedImages.get(img);
      if (!rec) {
        rec = { img, prevClipPath: img.style.clipPath, hits: 0 };
        this.clippedImages.set(img, rec);
      }
      rec.hits++;

      // Build jagged cartoon bite/crater clip-path around the hit quadrant
      const u = Math.max(0.15, Math.min(0.85, (hitX - (r.left + sx)) / r.width));
      const v = Math.max(0.15, Math.min(0.85, (hitY - (r.top + sy)) / r.height));
      const rad = Math.min(0.38, 0.16 + rec.hits * 0.06);
      const holePts: string[] = [];
      const spikes = 10;
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2;
        const rr = rad * (i % 2 === 0 ? 1.15 : 0.68);
        const px = Math.max(2, Math.min(98, (u + Math.cos(a) * rr) * 100));
        const py = Math.max(2, Math.min(98, (v + Math.sin(a) * rr) * 100));
        holePts.push(`${px.toFixed(1)}% ${py.toFixed(1)}%`);
      }
      // Outer rectangle + inner crater using evenodd rule!
      img.style.clipPath = `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${holePts.join(", ")}, ${holePts[0]})`;

      // Launch 5 bouncy rubber image shards!
      const src = img.currentSrc || img.src;
      for (let i = 0; i < 5; i++) {
        const shardSize = 22 + Math.random() * 20;
        const shard = document.createElement("div");
        const offX = (u * r.width - shardSize / 2) * -1;
        const offY = (v * r.height - shardSize / 2) * -1;
        shard.style.cssText = `
          position: fixed;
          top: 0;
          left: 0;
          width: ${shardSize.toFixed(0)}px;
          height: ${shardSize.toFixed(0)}px;
          background-image: url("${src}");
          background-size: ${r.width.toFixed(0)}px ${r.height.toFixed(0)}px;
          background-position: ${offX.toFixed(0)}px ${offY.toFixed(0)}px;
          border: 2.5px solid #1B1136;
          border-radius: 6px;
          box-shadow: 2px 2px 0 #C4B5FD;
          clip-path: polygon(10% 0%, 100% 15%, 88% 100%, 0% 82%);
          will-change: transform;
        `;
        container.appendChild(shard);
        this.pushShard({
          node: shard,
          x: impactDocX + (Math.random() - 0.5) * 30,
          y: impactDocY + (Math.random() - 0.5) * 30,
          vx: forceX * 0.5 + (Math.random() - 0.5) * 520,
          vy: -(320 + Math.random() * 420),
          w: shardSize,
          h: shardSize,
          rot: Math.random() * 360,
          vrot: (Math.random() - 0.5) * 860,
          sx: 1.25,
          sy: 0.78,
          bounces: 0,
          age: 0,
          maxAge: 8.5,
          kind: "image",
        });
      }
    }
  }

  /** Punch a cartoon bite/chip out of a card's border + launch bouncing cel-shaded ink chips! */
  chipCardBorder(el: HTMLElement, impactDocX: number, impactDocY: number, chipCount = 6) {
    if (this.reducedMotion || !el.isConnected) return;
    const r = el.getBoundingClientRect();
    const sx = window.scrollX;
    const sy = window.scrollY;
    const localX = Math.max(12, Math.min(r.width - 12, impactDocX - (r.left + sx)));
    const localY = Math.max(12, Math.min(r.height - 12, impactDocY - (r.top + sy)));

    // Snap hole to closest border edge for clean Hornet border-bite effect
    const dTop = localY;
    const dBot = r.height - localY;
    const dLeft = localX;
    const dRight = r.width - localX;
    const minD = Math.min(dTop, dBot, dLeft, dRight);
    let hx = localX;
    let hy = localY;
    if (minD === dTop) hy = 0;
    else if (minD === dBot) hy = r.height;
    else if (minD === dLeft) hx = 0;
    else hx = r.width;

    let rec = this.maskedBorders.get(el);
    if (!rec) {
      rec = {
        el,
        prevMask: el.style.mask,
        prevWebkitMask: el.style.webkitMask,
        holes: [],
      };
      this.maskedBorders.set(el, rec);
    }

    if (rec.holes.length < 12) {
      const size = 22 + Math.round(Math.random() * 18);
      rec.holes.push(
        `radial-gradient(circle ${size}px at ${hx.toFixed(0)}px ${hy.toFixed(0)}px, transparent 96%, black 100%)`
      );
      const maskVal = rec.holes.join(", ");
      el.style.mask = maskVal;
      el.style.maskComposite = "intersect";
      el.style.webkitMask = maskVal;
      el.style.webkitMaskComposite = "source-in";
    }

    const container = this.ensureContainer();
    const palette = ["#1B1136", "#6D28D9", "#D91B7A", "#FBBF24", "#FFFFFF"];
    for (let i = 0; i < chipCount; i++) {
      const w = 8 + Math.random() * 10;
      const h = 6 + Math.random() * 8;
      const chip = document.createElement("div");
      const bg = palette[i % palette.length];
      chip.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: ${w.toFixed(0)}px;
        height: ${h.toFixed(0)}px;
        background: ${bg};
        border: 2px solid #1B1136;
        border-radius: 3px;
        will-change: transform;
      `;
      container.appendChild(chip);
      this.pushShard({
        node: chip,
        x: r.left + sx + hx,
        y: r.top + sy + hy,
        vx: (Math.random() - 0.5) * 620,
        vy: -(280 + Math.random() * 440),
        w,
        h,
        rot: Math.random() * 360,
        vrot: (Math.random() - 0.5) * 980,
        sx: 1.3,
        sy: 0.72,
        bounces: 0,
        age: 0,
        maxAge: 6.5,
        kind: "chip",
      });
    }
  }

  /** Ground Peel popcorn launch: blasts all nearby resting/flying shards sky-high! */
  popShardsInRadius(cx: number, cy: number, radius = 380) {
    for (const sh of this.shards) {
      const dist = Math.hypot(sh.x - cx, sh.y - cy);
      if (dist <= radius) {
        sh.vy = -(620 + Math.random() * 460);
        sh.vx += (sh.x - cx) * 1.4 + (Math.random() - 0.5) * 260;
        sh.vrot = (Math.random() - 0.5) * 960;
        sh.sx = 0.65;
        sh.sy = 1.55;
      }
    }
  }

  private pushShard(shard: RubberShard) {
    const cap = isLowEndDevice() ? 72 : MAX_ACTIVE_SHARDS;
    while (this.shards.length >= cap) {
      const oldest = this.shards.shift();
      oldest?.node.remove();
    }
    this.shards.push(shard);
  }

  step(
    dt: number,
    platforms: DomPlatform[],
    worldWidth: number,
    worldHeight: number,
    vfx: Gear5VfxLayer,
    audio: Gear5SfxAudio
  ) {
    if (this.shards.length === 0) return;

    const sx = window.scrollX;
    const sy = window.scrollY;
    const floorY = worldHeight - 12;

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      sh.age += dt;
      if (sh.age >= sh.maxAge) {
        sh.node.remove();
        this.shards.splice(i, 1);
        continue;
      }

      const prevY = sh.y;
      sh.vy += SHARD_GRAVITY * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.vrot * dt;

      // Rubber spring recover back toward 1,1
      sh.sx += (1 - sh.sx) * Math.min(1, dt * 11);
      sh.sy += (1 - sh.sy) * Math.min(1, dt * 11);

      // Bounce off left/right viewport edges like rubber balls!
      if (sh.x < 14) {
        sh.x = 14;
        sh.vx = Math.abs(sh.vx) * 0.78;
        sh.sx = 0.52;
        sh.sy = 1.48;
      } else if (sh.x > worldWidth - 14) {
        sh.x = worldWidth - 14;
        sh.vx = -Math.abs(sh.vx) * 0.78;
        sh.sx = 0.52;
        sh.sy = 1.48;
      }

      // Bounce off live DOM platforms!
      if (sh.vy > 0) {
        let hitY: number | null = null;
        for (const p of platforms) {
          if (sh.x >= p.left && sh.x <= p.right && prevY <= p.top + 10 && sh.y >= p.top) {
            hitY = p.top;
            break;
          }
        }
        if (hitY === null && sh.y >= floorY) {
          hitY = floorY;
        }
        if (hitY !== null) {
          const impact = sh.vy;
          sh.y = hitY - 2;
          if (impact > 110) {
            // Super bouncy Gear 5 rubber restitution (0.72)!
            sh.vy = -impact * 0.72;
            sh.vx *= 0.86;
            sh.vrot *= 0.78;
            sh.sx = 1.52;
            sh.sy = 0.56;
            sh.bounces++;
            if (impact > 220 && sh.bounces <= 3) {
              audio.playShardPlink(impact);
              if (sh.kind !== "chip" && Math.random() < 0.45) {
                vfx.addDust(sh.x, hitY, 1);
              }
            }
          } else {
            sh.vy = 0;
            sh.vx *= 0.8;
            sh.vrot *= 0.65;
          }
        }
      }

      // Shrink-to-exit during final 0.45s (Sakuga rule!)
      const exitScale =
        sh.age > sh.maxAge - 0.45 ? Math.max(0.01, (sh.maxAge - sh.age) / 0.45) : 1;

      const vxScreen = sh.x - sx - sh.w / 2;
      const vyScreen = sh.y - sy - sh.h / 2;
      sh.node.style.transform = `translate3d(${vxScreen.toFixed(1)}px, ${vyScreen.toFixed(1)}px, 0) rotate(${sh.rot.toFixed(1)}deg) scale(${(sh.sx * exitScale).toFixed(3)}, ${(sh.sy * exitScale).toFixed(3)})`;
    }
  }

  /** 100% clean DOM restoration on Reset or Toggle Off */
  restoreAll() {
    for (const sh of this.shards) {
      sh.node.remove();
    }
    this.shards.length = 0;

    for (const rec of this.hiddenSpans) {
      if (rec.span.isConnected) {
        rec.span.style.visibility = rec.prevVisibility;
      }
    }
    this.hiddenSpans.length = 0;

    // Replace split letter wrappers back with exact original Text nodes
    for (let i = this.splitTexts.length - 1; i >= 0; i--) {
      const rec = this.splitTexts[i];
      if (rec.wrapper.parentNode === rec.parent) {
        rec.parent.replaceChild(rec.original, rec.wrapper);
      }
    }
    this.splitTexts.length = 0;
    this.wrappedTextSet = new WeakSet<HTMLElement>();
    this.brokenSpans = new WeakSet<HTMLElement>();

    for (const [img, rec] of this.clippedImages) {
      if (img.isConnected) {
        img.style.clipPath = rec.prevClipPath;
      }
    }
    this.clippedImages.clear();

    for (const [el, rec] of this.maskedBorders) {
      if (el.isConnected) {
        el.style.mask = rec.prevMask;
        el.style.maskComposite = "";
        el.style.webkitMask = rec.prevWebkitMask;
        el.style.webkitMaskComposite = "";
      }
    }
    this.maskedBorders.clear();

    if (this.container) {
      this.container.remove();
      this.container = null;
    }
  }
}
