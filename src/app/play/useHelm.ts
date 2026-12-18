import { useRef, useState, useEffect } from "react";
import { clamp, Point } from "./battle";
import type { Voyage } from "./voyage";

export function useHelm<
  T extends { v: Voyage; activate: () => void; step: (dt: number, move: Point) => void },
>(
  b: T,
  running: boolean,
  update: () => void,
  paint: (
    c: CanvasRenderingContext2D,
    b: T,
    w: number,
    h: number,
    stick: { start: Point; end: Point } | null,
    reduced: boolean,
  ) => void,
  command: (key: string) => void,
) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [, tick] = useState(0);
  const v = b.v;
  useEffect(() => {
    const el = canvas.current!,
      ctx = el.getContext("2d")!;
    const keys = new Set<string>();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 1,
      h = 1,
      frame = 0,
      last = 0,
      buffer = 0,
      rendered = 0;
    let stick: { start: Point; end: Point; id: number } | null = null;
    function resize() {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      w = el.clientWidth;
      h = el.clientHeight;
      if (!w || !h) return;
      el.width = w * ratio;
      el.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint(ctx, b, w, h, null, reduced);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    const blur = () => {
      if (running) command("Pause");
    };
    function down(e: KeyboardEvent) {
      if (e.code === "Escape") {
        command("Escape");
        return;
      }
      if (!running) return;
      if (e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) b.activate();
      }
      if (!e.repeat) command(e.code);
      if (e.code.startsWith("Arrow")) e.preventDefault();
      keys.add(e.code);
    }
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    function pointer(e: PointerEvent) {
      if (!running || stick) return;
      const r = el.getBoundingClientRect(),
        start = { x: e.clientX - r.left, y: e.clientY - r.top };
      el.setPointerCapture(e.pointerId);
      stick = { start, end: start, id: e.pointerId };
    }
    function drag(e: PointerEvent) {
      if (!stick || stick.id !== e.pointerId) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - r.left - stick.start.x,
        dy = e.clientY - r.top - stick.start.y;
      const scale = 42 / Math.max(42, Math.hypot(dx, dy));
      stick.end = { x: stick.start.x + dx * scale, y: stick.start.y + dy * scale };
    }
    function release(e: PointerEvent) {
      if (stick?.id === e.pointerId) stick = null;
    }
    const pressed = (a: string, d: string) => Number(keys.has(a) || keys.has(d));
    function loop(now: number) {
      buffer += last ? clamp(0, (now - last) / 1000, 0.1) : 0;
      last = now;
      const input = stick
        ? { x: (stick.end.x - stick.start.x) / 35, y: (stick.end.y - stick.start.y) / 35 }
        : {
            x: pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft"),
            y: pressed("KeyS", "ArrowDown") - pressed("KeyW", "ArrowUp"),
          };
      while (buffer >= 1 / 60 && v.phase === "combat") {
        b.step(1 / 60, input);
        buffer -= 1 / 60;
      }
      if (v.phase !== "combat") {
        update();
        return;
      }
      if (w && h) paint(ctx, b, w, h, stick, reduced);
      if (now - rendered >= 80) {
        tick((n) => n + 1);
        rendered = now;
      }
      frame = requestAnimationFrame(loop);
    }
    if (running) frame = requestAnimationFrame(loop);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", blur);
    el.addEventListener("pointerdown", pointer);
    el.addEventListener("pointermove", drag);
    el.addEventListener("lostpointercapture", release);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", blur);
      el.removeEventListener("pointerdown", pointer);
      el.removeEventListener("pointermove", drag);
      el.removeEventListener("lostpointercapture", release);
    };
  }, [b, running, update, v, paint, command]);
  return canvas;
}
