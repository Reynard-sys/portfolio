import { Pad, idlePad } from "./bout";

const keys: Record<string, "left" | "right" | "up" | "down" | "a" | "b"> = {
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
  KeyW: "up", ArrowUp: "up",
  KeyS: "down", ArrowDown: "down",
  KeyJ: "a", KeyZ: "a", Space: "a", Enter: "a",
  KeyK: "b", KeyX: "b", ShiftLeft: "b", ShiftRight: "b",
};

/** Merges keyboard, touch and gamepad into one pad. Whatever is pressed on any device counts. */
export class Hands {
  private down = new Set<string>();
  touch = idlePad();
  private pointer: number | null = null;
  /** Buttons pressed since the last read, so a tap shorter than a frame is never lost. */
  private flick = { a: false, b: false };
  private padWasPaused = false;
  onPause?: () => void;
  onDevice?: (device: "keys" | "touch" | "pad") => void;

  constructor(private target: Window) {
    target.addEventListener("keydown", this.key);
    target.addEventListener("keyup", this.up);
    target.addEventListener("blur", this.clear);
  }
  dispose() {
    this.target.removeEventListener("keydown", this.key);
    this.target.removeEventListener("keyup", this.up);
    this.target.removeEventListener("blur", this.clear);
  }
  private key = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "Escape" || e.code === "KeyP") {
      if (!e.repeat) this.onPause?.();
      e.preventDefault();
      return;
    }
    const action = keys[e.code];
    if (!action) return;
    // A focused button keeps Space and Enter, or pause menus could not be used by keyboard.
    if ((e.target as HTMLElement | null)?.closest?.("button, a, input, select")) {
      if (e.code === "Space" || e.code === "Enter") return;
    }
    e.preventDefault();
    if (e.repeat) return;
    this.down.add(e.code);
    if (action === "a" || action === "b") this.flick[action] = true;
    this.onDevice?.("keys");
  };
  private up = (e: KeyboardEvent) => this.down.delete(e.code);
  clear = () => {
    this.down.clear();
    this.touch = idlePad();
    this.pointer = null;
    this.flick = { a: false, b: false };
  };
  /** Clicking the timing bar must not switch a keyboard player to the touch layout. */
  clickDown(id: number) {
    if (this.pointer !== null) return;
    this.pointer = id;
    this.flick.a = true;
  }
  clickUp(id: number) {
    if (this.pointer === id) this.pointer = null;
  }
  press(button: "a" | "b", on: boolean) {
    this.touch[button] = on;
    if (on) this.flick[button] = true;
    this.onDevice?.("touch");
  }
  private held(action: string) {
    for (const code of this.down) if (keys[code] === action) return true;
    return false;
  }
  read(): Pad {
    const pad: Pad = {
      x: Number(this.held("right")) - Number(this.held("left")) || this.touch.x,
      y: Number(this.held("down")) - Number(this.held("up")) || this.touch.y,
      a: this.held("a") || this.pointer !== null || this.touch.a || this.flick.a,
      b: this.held("b") || this.touch.b || this.flick.b,
    };
    this.flick = { a: false, b: false };
    const g = typeof navigator !== "undefined" && navigator.getGamepads
      ? Array.from(navigator.getGamepads()).find((p) => p?.connected)
      : null;
    if (g) {
      const on = (i: number) => !!g.buttons[i]?.pressed;
      let x = g.axes[0] ?? 0, y = g.axes[1] ?? 0;
      const reach = Math.hypot(x, y);
      if (reach < 0.25) x = y = 0;
      else {
        const n = Math.min(1, (reach - 0.25) / 0.7) / reach;
        x *= n;
        y *= n;
      }
      x = on(15) ? 1 : on(14) ? -1 : x;
      y = on(13) ? 1 : on(12) ? -1 : y;
      const a = on(0) || on(2) || on(7), b = on(1) || on(3) || on(5) || on(6);
      if (x || y || a || b) this.onDevice?.("pad");
      pad.x ||= x;
      pad.y ||= y;
      pad.a ||= a;
      pad.b ||= b;
      if (on(9) && !this.padWasPaused) this.onPause?.();
      this.padWasPaused = on(9);
    }
    return pad;
  }
}
