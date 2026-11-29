"use client";

import type { GearLevel } from "./portfolioData";

const DEFAULT_OP_CALLOUTS = [
  "GOMU GOMU NO!",
  "SHI SHI SHI!",
  "SANTORYU!!",
  "SUUUUPER!!",
  "COUP DE BURST!",
  "YOHOHOHO!",
  "MUGIWARA!!",
  "BIG NEWS!!",
];

let calloutCursor = 0;

/**
 * Spawns a crisp, GPU-animated authentic One Piece Dela Gothic One manga stamp
 * (zero random Japanese katakana!) in Straw Hat Gold & Crimson ink colors.
 */
export function spawnOnePieceCallout(
  x: number,
  y: number,
  text?: string,
  options?: { color?: string; shadow?: string; size?: "sm" | "md" | "lg" }
) {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const phrase =
    text || DEFAULT_OP_CALLOUTS[calloutCursor++ % DEFAULT_OP_CALLOUTS.length];
  const isDark = document.documentElement.dataset.theme === "blackbeard";
  const color = options?.color ?? (isDark ? "#F59E0B" : "#FBBF24");
  const shadow = options?.shadow ?? (isDark ? "#4C1D95" : "#DC2626");
  const outline = isDark ? "#08050E" : "#1B1136";
  const fontSize =
    options?.size === "lg" ? "28px" : options?.size === "sm" ? "16px" : "21px";

  const node = document.createElement("span");
  node.textContent = phrase;
  node.setAttribute("aria-hidden", "true");
  const clampedX = Math.max(90, Math.min(window.innerWidth - 90, x));
  const clampedY = Math.max(60, Math.min(window.innerHeight - 60, y));
  const rot = (Math.random() > 0.5 ? 1 : -1) * (4 + Math.random() * 6);

  node.style.cssText = `
    position: fixed;
    left: ${clampedX}px;
    top: ${clampedY}px;
    z-index: 995;
    pointer-events: none;
    white-space: nowrap;
    font-family: var(--font-dela), sans-serif;
    font-size: ${fontSize};
    letter-spacing: 0.03em;
    color: ${color};
    text-shadow: 3px 3px 0 ${shadow}, -1.5px -1.5px 0 ${outline}, 1.5px -1.5px 0 ${outline}, -1.5px 1.5px 0 ${outline}, 1.5px 1.5px 0 ${outline};
    transform: translate3d(-50%, -50%, 0) rotate(${rot.toFixed(1)}deg) scale(0.75);
    will-change: transform;
  `;

  document.body.appendChild(node);

  const anim = node.animate(
    [
      {
        transform: `translate3d(-50%, -40%, 0) rotate(${rot}deg) scale(0.72, 1.18)`,
      },
      {
        offset: 0.28,
        transform: `translate3d(-50%, -95%, 0) rotate(${(rot * 0.6).toFixed(1)}deg) scale(1.12, 0.94)`,
      },
      {
        offset: 0.72,
        transform: `translate3d(-50%, -125%, 0) rotate(${rot}deg) scale(1, 1)`,
      },
      {
        transform: `translate3d(-50%, -155%, 0) rotate(${rot}deg) scale(0.08, 0.08)`,
      },
    ],
    {
      duration: 740,
      easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      fill: "forwards",
    }
  );

  anim.onfinish = () => node.remove();
}

/**
 * Spawns a full-viewport Gear 2 Soru vertical speed-warp flash (260ms)
 * to visually sell INSTANT 0ms teleportation on scroll!
 */
export function fireGear2SoruWarp(goingDown: boolean) {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  const w = window.innerWidth;
  const h = window.innerHeight;
  const maxDpr = window.matchMedia("(pointer: coarse)").matches ? 1.5 : 2;
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:985;";
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const duration = 260;
  const start = performance.now();

  const draw = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const scale = 1 - t;
    ctx.clearRect(0, 0, w, h);

    // Split-second crimson-pink afterimage flash
    if (t < 0.32) {
      ctx.fillStyle = `rgba(225, 29, 72, ${(0.18 * (1 - t / 0.32)).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // High-velocity vertical Soru speed-streaks across viewport
    const count = 36;
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count) * w + Math.sin(i * 7.3) * 14;
      const edgeBias = Math.abs(x - w / 2) / (w / 2);
      if (edgeBias < 0.25 && i % 3 !== 0) continue;
      const len = h * (0.28 + (i % 4) * 0.16) * scale;
      const travel = (goingDown ? -1 : 1) * t * 180;
      const yStart = (((i * 97) % h) + travel + h * 2) % h;
      ctx.beginPath();
      ctx.moveTo(x, yStart);
      ctx.lineTo(x, yStart + (goingDown ? len : -len));
      ctx.strokeStyle = i % 3 === 0 ? "#FDA4AF" : "#E11D48";
      ctx.lineWidth = (i % 2 === 0 ? 4.5 : 2) * scale;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    if (t < 1) {
      requestAnimationFrame(draw);
    } else {
      canvas.remove();
    }
  };

  requestAnimationFrame(draw);
}

/**
 * Custom Gear-Aware Scroll!
 * - Base / G3 / G4 / G5: silky, immediate-start ease-out quartic rAF scroll using
 *   `behavior: "instant"` per frame so CSS `html { scroll-behavior: smooth }` never
 *   fights or delays the start of the animation, plus instant user-scroll interruption.
 * - Gear 2 (Jet Velocity): TRUE 0ms INSTANT SORU TELEPORT + full-screen vertical speed-warp streaks!
 */
let activeScrollRaf = 0;
let activeScrollCleanup: (() => void) | null = null;

function cancelActiveScroll() {
  if (activeScrollRaf) {
    cancelAnimationFrame(activeScrollRaf);
    activeScrollRaf = 0;
  }
  if (activeScrollCleanup) {
    activeScrollCleanup();
    activeScrollCleanup = null;
  }
}

export function scrollToSection(targetId: string, gearMode: GearLevel = 0) {
  if (typeof window === "undefined") return;
  const el = document.getElementById(targetId);
  if (!el) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const headerOffset = 84;
  const targetY = Math.max(
    0,
    el.getBoundingClientRect().top + window.scrollY - headerOffset
  );

  cancelActiveScroll();

  const startY = window.scrollY;
  const delta = targetY - startY;
  if (Math.abs(delta) < 4) return;

  // Gear 2: TRUE INSTANT 0ms jump + Soru speed-warp lines to sell blinding velocity!
  if (gearMode === 2 || reduced) {
    window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
    if (gearMode === 2 && !reduced) {
      document.documentElement.dataset.jetDash = "on";
      fireGear2SoruWarp(delta > 0);
      spawnOnePieceCallout(
        window.innerWidth - 130,
        window.innerHeight * 0.42,
        "JET PISTOL!!",
        { color: "#FDA4AF", shadow: "#BE123C", size: "md" }
      );
      window.setTimeout(() => {
        delete document.documentElement.dataset.jetDash;
      }, 240);
    }
    return;
  }

  // Distance-adaptive duration (snappy ~300ms for adjacent sections, silky ~520ms for full-page jumps)
  const duration = Math.min(520, Math.max(280, 230 + Math.abs(delta) * 0.08));
  const startTime = performance.now();

  // Interrupt immediately if user manually scrolls or touches screen
  const onUserInterrupt = () => cancelActiveScroll();
  window.addEventListener("wheel", onUserInterrupt, { passive: true, once: true });
  window.addEventListener("touchstart", onUserInterrupt, { passive: true, once: true });
  activeScrollCleanup = () => {
    window.removeEventListener("wheel", onUserInterrupt);
    window.removeEventListener("touchstart", onUserInterrupt);
  };

  const step = (now: number) => {
    const t = Math.min(1, (now - startTime) / duration);
    // Strong ease-out quartic: launches immediately on frame 1 and glides smoothly into rest
    const eased = 1 - Math.pow(1 - t, 4);
    window.scrollTo({
      top: startY + delta * eased,
      behavior: "instant" as ScrollBehavior,
    });

    if (t < 1) {
      activeScrollRaf = requestAnimationFrame(step);
    } else {
      cancelActiveScroll();
    }
  };

  activeScrollRaf = requestAnimationFrame(step);
}

/**
 * Fires Sakuga Canvas puffs/bursts/donuts + an authentic One Piece callout stamp
 * (replaces the old Japanese `fx.sfx` katakana words).
 */
export function fireGear5Pop(
  el: Element | null,
  options?: {
    word?: string;
    sfxText?: string;
    withBurst?: boolean;
    withDonut?: boolean;
    intensity?: "soft" | "loud";
    silentText?: boolean;
  }
) {
  if (typeof window === "undefined" || !el) return;
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.35;

  const fx = window.SakugaFX;
  const loud = options?.intensity === "loud";

  if (fx && !fx.calm && fx.at) {
    const c = fx.at(el, 0.5, 0.5);

    if (options?.withBurst && fx.burst) {
      fx.burst(c.x, c.y, {
        r: loud ? 105 : 64,
        spikes: loud ? 17 : 11,
        life: loud ? 0.48 : 0.34,
      });
    }

    if (fx.puff) {
      const offsets = loud
        ? [
          [-1, -0.7],
          [1, -0.8],
          [-1, 0.8],
          [1, 0.7],
        ]
        : [
          [-0.8, -0.5],
          [0.8, -0.5],
        ];
      for (const [dx, dy] of offsets) {
        fx.puff(c.x + dx * (c.w * 0.38), c.y + dy * (c.h * 0.32), {
          size: loud ? 16 : 11,
          n: loud ? 5 : 3,
          vx: dx * (loud ? 55 : 34),
          vy: dy * (loud ? 38 : 22) - 10,
          life: loud ? 0.92 : 0.65,
        });
      }
    }

    if (fx.ticks) {
      fx.ticks(c.x, c.y - c.h * 0.45, {
        dir: -Math.PI / 2,
        n: loud ? 5 : 3,
        r: 8,
        len: loud ? 24 : 15,
        fan: 0.7,
        life: 0.45,
      });
    }

    if (options?.withDonut && fx.donut) {
      fx.donut(c.x + 12, c.y - c.h * 0.35, {
        r: loud ? 30 : 20,
        vx: 26,
        vy: -56,
        life: 1.15,
      });
    }

    if (loud && fx.shards) {
      fx.shards(c.x, c.y, {
        n: 10,
        speed: 250,
        size: 8,
        life: 0.85,
        arc: 6.28,
        grav: 280,
      });
    }
  }

  if (!options?.silentText) {
    spawnOnePieceCallout(cx, cy - 18, options?.sfxText, {
      size: loud ? "lg" : "sm",
    });
  }
}

export function fireArmamentClang(el: Element | null, sfxText = "BUSOSHOKU KOKA!") {
  if (typeof window === "undefined" || !el) return;
  const rect = el.getBoundingClientRect();
  const fx = window.SakugaFX;
  if (fx && !fx.calm && fx.at) {
    const c = fx.at(el, 0.5, 0.5);
    fx.ring?.(c.x, c.y, { r: 78, life: 0.42 });
    fx.shards?.(c.x, c.y, {
      n: 12,
      speed: 280,
      size: 7,
      life: 0.65,
      arc: 6.28,
      grav: 240,
    });
    fx.kira?.(c.x, c.y, { r: 22, life: 0.6 });
  }
  spawnOnePieceCallout(rect.left + rect.width * 0.5, rect.top - 10, sfxText, {
    color: "#E9DFFC",
    shadow: "#7C3AED",
    size: "md",
  });
}

export function fireKiraSpark(el: Element | null) {
  if (typeof window === "undefined" || !el) return;
  const fx = window.SakugaFX;
  if (!fx || fx.calm || !fx.at) return;
  const c = fx.at(el, 0.85, 0.2);
  fx.kira?.(c.x, c.y, { r: 16, life: 0.85 });
  fx.ticks?.(c.x + 8, c.y - 8, { dir: -0.75, n: 3, r: 6, len: 14, life: 0.4 });
}
