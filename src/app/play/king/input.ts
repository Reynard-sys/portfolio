import type { Controls } from "./sim/sea";
import type { Vec } from "./sim/types";

export type Command = "dock" | "swap" | "pause" | "chart";
type Press = "dash" | "guard" | "fruit" | "ration";
const PRESS: Record<string, Press> = {
  Space: "dash", ShiftLeft: "guard", ShiftRight: "guard", KeyK: "guard", KeyQ: "fruit", KeyL: "fruit", KeyR: "ration",
};
const COMMAND: Record<string, Command> = { KeyE: "dock", Enter: "dock", KeyF: "swap", Escape: "pause", KeyP: "pause", KeyM: "chart" };
const STEER: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
export type Device = "mouse" | "keys" | "touch" | "pad";

/** Keyboard, mouse, touch and gamepad in, one Controls object out. */
export class Input {
  device: Device = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches ? "touch" : "keys";
  /** Mouse position on the canvas in CSS pixels. */
  mouse: Vec | null = null;
  stick: { from: Vec; to: Vec } | null = null;
  enabled = false;
  touchFire = false;
  private keys = new Set<string>();
  private pressed = new Set<Press>();
  private mouseFire = false;
  private stickId = -1;
  private stop = new AbortController();
  private pads: boolean[] = [];

  constructor(private canvas: HTMLElement, private command: (c: Command) => void, private woke: () => void) {
    const { signal } = this.stop;
    const inField = (e: Event) => (e.target as HTMLElement).closest?.("input, textarea, select");
    window.addEventListener("keydown", (e) => {
      this.woke();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const c = COMMAND[e.code];
      if (c && !e.repeat && (this.enabled || c === "pause" || c === "chart")) {
        if (!(inField(e) && c !== "pause")) {
          e.preventDefault();
          this.command(c);
        }
        return;
      }
      if (!this.enabled || inField(e)) return;
      if (STEER[e.code] || PRESS[e.code] || e.code === "KeyJ") {
        e.preventDefault();
        if (!e.repeat && PRESS[e.code]) this.pressed.add(PRESS[e.code]);
        this.keys.add(e.code);
        if (e.code === "KeyJ") this.device = "keys";
      }
    }, { signal });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code), { signal });
    window.addEventListener("blur", () => this.release(), { signal });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
    canvas.addEventListener("pointerdown", (e) => {
      this.woke();
      if (!this.enabled) return;
      e.preventDefault();
      const p = this.at(e);
      if (e.pointerType === "touch") {
        this.device = "touch";
        if (this.stickId < 0) {
          this.stickId = e.pointerId;
          this.stick = { from: p, to: p };
          canvas.setPointerCapture(e.pointerId);
        }
        return;
      }
      this.device = "mouse";
      this.mouse = p;
      if (e.button === 2) this.pressed.add("guard");
      else if (e.button === 0) this.mouseFire = true;
    }, { signal });
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") {
        if (e.pointerId !== this.stickId || !this.stick) return;
        const to = this.at(e);
        const { from } = this.stick;
        const d = Math.hypot(to.x - from.x, to.y - from.y);
        // The base trails a thumb that wanders off
        if (d > 62) this.stick.from = { x: to.x - ((to.x - from.x) / d) * 62, y: to.y - ((to.y - from.y) / d) * 62 };
        this.stick.to = to;
      } else {
        // Let go outside the window
        if (!(e.buttons & 1)) this.mouseFire = false;
        // A second button pressed while the first is held arrives as a move, not as a press
        if (this.enabled && canvas.contains(e.target as Node)) {
          if (e.button === 2 && e.buttons & 2) this.pressed.add("guard");
          // Also when the press began on a button and was dragged out to sea
          if (e.buttons & 1) this.mouseFire = true;
        }
        if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.device = "mouse";
        this.mouse = this.at(e);
      }
    }, { signal });
    const up = (e: PointerEvent) => {
      if (e.pointerId === this.stickId) {
        this.stickId = -1;
        this.stick = null;
      }
      if (e.pointerType !== "touch" && e.button === 0) this.mouseFire = false;
    };
    window.addEventListener("pointerup", up, { signal });
    window.addEventListener("pointercancel", up, { signal });
    canvas.addEventListener("lostpointercapture", up, { signal });
  }
  private at(e: PointerEvent): Vec {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  press(p: Press) { this.pressed.add(p); }
  release() {
    this.keys.clear();
    this.pressed.clear();
    this.mouseFire = this.touchFire = false;
    this.stick = null;
    this.stickId = -1;
  }
  /** Buttons that were pressed since the last step count once, even on a slow frame. */
  read(aim: (px: number, py: number) => number | null): Controls {
    let x = 0;
    let y = 0;
    for (const k of this.keys) if (STEER[k]) { x += STEER[k][0]; y += STEER[k][1]; }
    if (this.stick) {
      const dx = this.stick.to.x - this.stick.from.x;
      const dy = this.stick.to.y - this.stick.from.y;
      const d = Math.hypot(dx, dy);
      if (d > 9) { x = (dx / d) * Math.min(1, d / 34); y = (dy / d) * Math.min(1, d / 34); }
    }
    let angle = this.device === "mouse" && this.mouse ? aim(this.mouse.x, this.mouse.y) : null;
    let fire = this.mouseFire || this.keys.has("KeyJ") || this.touchFire;
    const pad = navigator.getGamepads?.().find((g) => g?.connected);
    if (pad) {
      const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes;
      if (Math.hypot(lx, ly) > 0.25) { x = lx; y = ly; this.device = "pad"; }
      if (Math.hypot(rx, ry) > 0.4) angle = Math.atan2(ry, rx);
      const down = pad.buttons.map((b) => b.pressed);
      const hit = (i: number) => down[i] && !this.pads[i];
      if (down.some(Boolean)) this.device = "pad";
      if (hit(0) || hit(5)) this.pressed.add("dash");
      if (hit(4) || hit(6)) this.pressed.add("guard");
      if (hit(2)) this.pressed.add("fruit");
      if (hit(1)) this.pressed.add("ration");
      if (hit(3)) this.command("dock");
      if (hit(9)) this.command("pause");
      if (hit(8)) this.command("chart");
      if (hit(12)) this.command("swap");
      if (down[7]) { fire = true; this.device = "pad"; }
      down[12] ||= ly < -0.6;
      down[13] ||= ly > 0.6;
      down[14] ||= lx < -0.6;
      down[15] ||= lx > 0.6;
      this.pads = down;
    }
    const c = {
      x, y, aim: angle, fire,
      dash: this.pressed.has("dash"), guard: this.pressed.has("guard"), fruit: this.pressed.has("fruit"), ration: this.pressed.has("ration"),
    };
    this.pressed.clear();
    return c;
  }
  /** In menus the pad moves the focus: stick or arrows to move, A to press, B or Start to close. */
  menu(root: ParentNode, close: () => void) {
    const pad = navigator.getGamepads?.().find((g) => g?.connected);
    if (!pad) return;
    const down = pad.buttons.map((b) => b.pressed);
    // The stick counts as the arrow buttons
    const [lx = 0, ly = 0] = pad.axes;
    down[12] ||= ly < -0.6;
    down[13] ||= ly > 0.6;
    down[14] ||= lx < -0.6;
    down[15] ||= lx > 0.6;
    const hit = (i: number) => down[i] && !this.pads[i];
    const list = [...root.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input, select, summary")].filter((e) => e.getClientRects().length);
    const at = list.indexOf(document.activeElement as HTMLElement);
    const slider = list[at] instanceof HTMLInputElement && (list[at] as HTMLInputElement).type === "range" ? (list[at] as HTMLInputElement) : null;
    const choice = list[at] instanceof HTMLSelectElement ? (list[at] as HTMLSelectElement) : null;
    const across = slider || choice;
    const step = hit(13) || (hit(15) && !across) ? 1 : hit(12) || (hit(14) && !across) ? -1 : 0;
    if (step && list.length) list[(at + step + list.length) % list.length].focus();
    else if (slider && (hit(14) || hit(15))) {
      if (hit(15)) slider.stepUp(); else slider.stepDown();
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (choice && (hit(0) || hit(14) || hit(15))) {
      const n = choice.options.length;
      choice.selectedIndex = (choice.selectedIndex + (hit(14) ? n - 1 : 1)) % n;
      choice.dispatchEvent(new Event("change", { bubbles: true }));
    } else if (hit(0)) list[at]?.click();
    else if (hit(1) || hit(9) || hit(8)) close();
    if (down.some(Boolean)) this.device = "pad";
    this.pads = down;
  }
  dispose() { this.stop.abort(); }
}
