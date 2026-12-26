import { useEffect, useRef } from "react";
import { cutOut } from "./cutOut";
import { createEgghead } from "./egghead";
import { createGlow, createTrail, drawSurge } from "./dominionInk";
import { getCanvasDpr } from "@/lib/perfProfile";

export type DominionWave = { x: number; y: number; card: boolean };

const panelSelector = "main [data-dominion]";
const origin = { x: 0, y: 0 };

function panelBody(el: HTMLElement, rightEdge: number) {
  const rect = el.getBoundingClientRect();
  return {
    el,
    rect,
    rightEdge,
    cx: rect.x + rect.width / 2,
    cy: rect.y + rect.height / 2,
    struck: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    goal: origin,
  };
}

type Body = ReturnType<typeof panelBody>;

function reset(body: Body) {
  body.el.style.translate = "";
  body.el.style.rotate = "";
  body.el.style.scale = "";
  body.x = body.y = body.vx = body.vy = 0;
  body.goal = origin;
}

// The selected card stays still. Surrounding cards carry their momentum between targets.
// Individual properties compose with the gear animation on transform.
function integrate(body: Body, dt: number) {
  const { el, goal } = body;
  body.vx += ((goal.x - body.x) * 100 - body.vx * 10) * dt;
  body.vy += ((goal.y - body.y) * 100 - body.vy * 10) * dt;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  const moving = Math.hypot(goal.x - body.x, goal.y - body.y, body.vx, body.vy) > 0.2;
  if (!moving) {
    if (goal === origin && (body.x || body.y)) reset(body);
    return false;
  }
  // Recede in depth where the edge of the screen or the dock limits sideways travel.
  const shrink = Math.min(0.1, Math.hypot(body.x, body.y) * 0.003);
  const tilt = body.x * 0.07 + body.y * 0.035;
  const room = body.rect.width * shrink * 0.5 - (body.rect.height * Math.abs(tilt) * Math.PI) / 180;
  const left = Math.min(0, 8 - body.rect.left - room);
  const right = Math.max(0, body.rightEdge - body.rect.right + room - 10);
  el.style.translate = `${Math.max(left, Math.min(right, body.x))}px ${body.y}px`;
  el.style.rotate = `${tilt}deg`;
  el.style.scale = String(1 - shrink);
  return moving;
}

export function useDominion(enabled: boolean, wave: DominionWave | null) {
  const fieldRef = useRef<HTMLCanvasElement>(null);
  const trailRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = fieldRef.current;
    if (!enabled || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const hover = matchMedia("(hover: hover) and (pointer: fine)");
    const trailCtx = trailRef.current?.getContext("2d");
    const trail = trailCtx && createTrail(trailCtx);
    let bodies: Body[] = [];
    let source: Body | undefined;
    const drawEgghead = createEgghead(ctx);
    let lastCel = -1;
    let entered = 0;
    let frame = 0;
    let last = 0;
    let surge: DominionWave | null = null;
    let glow: CanvasRenderingContext2D | null = null;
    let inkVisible = false;
    let touchTimer = 0;
    const started = performance.now();

    const clearInk = () => {
      if (!inkVisible) return;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      inkVisible = false;
    };

    const clear = () => {
      trail?.clear();
      window.clearTimeout(touchTimer);
      cancelAnimationFrame(frame);
      frame = 0;
      bodies.forEach(reset);
      bodies = [];
      source?.el.removeAttribute("data-egghead-source");
      source = undefined;
      canvas.removeAttribute("data-egghead");
      surge = null;
      glow = null;
      canvas.style.zIndex = "";
      clearInk();
    };

    const resize = () => {
      clear();
      const ratio = getCanvasDpr(1.5);
      const width = reduced.matches ? 1 : Math.round(innerWidth * ratio);
      const height = reduced.matches ? 1 : Math.round(innerHeight * ratio);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const measure = () => {
      bodies = Array.from(document.querySelectorAll<HTMLElement>(panelSelector), (el) =>
        panelBody(el, innerWidth),
      ).filter(
        ({ rect }) =>
          rect.bottom > 0 &&
          rect.top < innerHeight &&
          rect.right > 0 &&
          rect.left < innerWidth &&
          rect.width > 0,
      );
    };

    const paint = (now: number) => {
      frame = 0;
      if (document.hidden) {
        last = now;
        if (source || surge) frame = requestAnimationFrame(paint);
        return;
      }
      const dt = Math.min(0.04, Math.max(0, now - last) / 500);
      last = now;
      let animate = trail?.paint(now) ?? false;
      if (!source || surge) clearInk();
      if (surge) {
        const t = Math.max(0, now - started) / (surge.card ? 520 : 1240);
        if (t < 1) {
          ctx.save();
          ctx.translate(surge.x, surge.y);
          const reach = Math.hypot(
            Math.max(surge.x, innerWidth - surge.x),
            Math.max(surge.y, innerHeight - surge.y),
          );
          const radius = drawSurge(ctx, t, reach, surge.card, glow);
          inkVisible = true;
          if (!surge.card && radius) {
            for (const body of bodies) {
              const dx = body.cx - surge.x,
                dy = body.cy - surge.y;
              const distance = Math.hypot(dx, dy) || 1;
              if (body.struck || distance > radius) continue;
              body.struck = true;
              if (body === source || body.el.dataset.dominion === "poster") continue;
              const speed = innerWidth < 640 ? 320 : 760;
              body.vx += (dx / distance) * speed;
              body.vy += (dy / distance) * speed;
            }
          }
          ctx.restore();
        } else {
          surge = null;
          entered = now;
          glow = null;
          canvas.style.zIndex = "";
        }
      }
      if (source && !surge) {
        if (!source.el.isConnected) {
          clear();
          return;
        }
        // Hold each cel for 1/24 second. Only the neighboring springs
        // need to run at the display refresh rate.
        const seconds = Math.max(0, now - entered) / 1000;
        const cel = Math.floor(seconds * 24);
        if (cel !== lastCel) {
          if (lastCel < 0) {
            canvas.setAttribute("data-egghead", "");
            source.el.setAttribute("data-egghead-source", "");
          }
          lastCel = cel;
          clearInk();
          drawEgghead(source.el, seconds);
          cutOut(ctx, source.el);
          inkVisible = true;
        }
        animate = true;
      }
      animate ||= inkVisible;
      for (const body of bodies) {
        if (body === source) continue;
        if (integrate(body, dt)) animate = true;
      }
      if (animate) frame = requestAnimationFrame(paint);
    };

    const start = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(paint);
    };

    const focusPanel = (target: HTMLElement | null, x: number, y: number) => {
      if (!target && !source) return;
      if (target !== source?.el) {
        if (target && !bodies.some((b) => b.el === target)) {
          bodies.forEach(reset);
          measure();
        }
        source?.el.removeAttribute("data-egghead-source");
        source = bodies.find((b) => b.el === target);
        if (source) reset(source);
        else if (!surge) {
          clearInk();
          canvas.removeAttribute("data-egghead");
        }
        lastCel = -1;
        entered = performance.now();
      }
      for (const body of bodies) {
        if (body === source) continue;
        const { rect, cx, cy } = body;
        const dx = cx - x,
          dy = cy - y;
        const distance = Math.hypot(dx, dy) || 1;
        const edge = Math.hypot(
          Math.max(0, Math.abs(dx) - rect.width / 2),
          Math.max(0, Math.abs(dy) - rect.height / 2),
        );
        const force = source ? (32 * Math.max(0, 1 - edge / 720)) / distance : 0;
        body.goal = force ? { x: dx * force, y: dy * force } : origin;
      }
      start();
    };

    let pointer: { x: number; y: number } | undefined;
    const move = (event: PointerEvent) => {
      if (reduced.matches || !hover.matches || event.pointerType === "touch") return;
      if (!(event.target instanceof Element)) return;
      const target = event.target.hasAttribute("data-g4-hit-proxy")
        ? document.querySelector<HTMLElement>('[data-dominion][data-g4-hover="on"]')
        : event.target.closest<HTMLElement>(panelSelector);
      const { clientX: x, clientY: y } = event;
      pointer = { x, y };
      if (trail && !surge && !event.buttons && !event.target.closest("dialog")) {
        trail.move(x, y);
        start();
      }
      focusPanel(target, x, y);
    };

    // On touch, wait for a hold. A normal tap still opens the project,
    // and browser scrolling cancels the preview before it can start.
    const press = (event: PointerEvent) => {
      clear();
      pointer = undefined;
      if (reduced.matches || event.pointerType !== "touch" || !event.isPrimary) return;
      const target = event.target instanceof Element && event.target.closest<HTMLElement>(panelSelector);
      if (!target) return;
      touchTimer = window.setTimeout(() => {
        if (target.isConnected) focusPanel(target, event.clientX, event.clientY);
      }, 170);
    };
    const release = (event: PointerEvent) => {
      if (event.pointerType === "touch") clear();
    };

    const keyboardFocus = () => {
      const el = document.activeElement;
      if (reduced.matches || !(el instanceof HTMLElement) || !el.matches(panelSelector + ":focus-visible"))
        return;
      pointer = undefined;
      const rect = el.getBoundingClientRect();
      focusPanel(el, rect.left + rect.width / 2, rect.top + rect.height / 2);
    };
    const blurPanel = (event: FocusEvent) => {
      if (!pointer && event.target === source?.el) clear();
    };

    // Tabbing can scroll a focused card into view. Otherwise check whether
    // a different panel has landed under the stationary pointer.
    const resumeHover = () => {
      if (reduced.matches || !document.hasFocus()) return;
      if (!pointer) return keyboardFocus();
      if (!hover.matches) return;
      const { x, y } = pointer;
      const target = document.elementFromPoint(x, y)?.closest<HTMLElement>(panelSelector);
      if (target?.matches(":hover")) focusPanel(target, x, y);
    };

    resize();
    if (wave && !reduced.matches) {
      surge = wave;
      // Only the full release reaches above the masthead. A card tap opens
      // its dialog immediately with a smaller discharge behind it.
      if (!wave.card) {
        canvas.style.zIndex = "100";
        glow = createGlow();
        measure();
      }
      start();
    }
    // A chapter position correction can dispatch a scroll after the wave starts.
    let lastScroll = window.scrollY;
    const onScroll = () => {
      if (window.scrollY !== lastScroll) clear();
      lastScroll = window.scrollY;
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("scrollend", resumeHover);
    window.addEventListener("resize", resize);
    window.addEventListener("blur", clear);
    window.addEventListener("keydown", clear);
    window.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("focusin", keyboardFocus);
    window.addEventListener("focusout", blurPanel);
    document.addEventListener("pointerleave", clear);
    reduced.addEventListener("change", resize);
    return () => {
      clear();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("scrollend", resumeHover);
      window.removeEventListener("resize", resize);
      window.removeEventListener("blur", clear);
      window.removeEventListener("keydown", clear);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("focusin", keyboardFocus);
      window.removeEventListener("focusout", blurPanel);
      document.removeEventListener("pointerleave", clear);
      reduced.removeEventListener("change", resize);
    };
  }, [enabled, wave]);
  return { fieldRef, trailRef };
}
