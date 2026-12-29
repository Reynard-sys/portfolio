import type { Input } from "./engine";

export type GamepadButtonLike = {
  readonly pressed: boolean;
  readonly value?: number;
};

export type GamepadLike = {
  readonly id?: string;
  readonly index?: number;
  readonly connected?: boolean;
  readonly mapping?: string;
  readonly axes: readonly number[];
  readonly buttons: readonly GamepadButtonLike[];
};

/**
 * Standard W3C Gamepad button indices (Xbox face labels).
 * - A (0): Jump / Confirm
 * - B (1): Focus Heal / Back
 * - X (2): Attack (4-directional with Left Stick)
 * - LB (4) or Y (3): Parry
 * - RB (5): Devil Fruit / Haki Skill
 * - RT (7): Shade Dash
 * - Start (9): Pause / Resume
 */
export const GAMEPAD_BUTTON = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  BACK: 8,
  START: 9,
  DPAD_UP: 12,
  DPAD_DOWN: 13,
  DPAD_LEFT: 14,
  DPAD_RIGHT: 15,
} as const;

export const STICK_MOVE_DEADZONE = 0.25;
export const STICK_AIM_DEADZONE = 0.45;
export const STICK_MENU_DEADZONE = 0.55;
export const TRIGGER_PRESS_THRESHOLD = 0.3;
export const TRIGGER_RELEASE_THRESHOLD = 0.15;

export type GamepadButtons = {
  jump: boolean;
  attack: boolean;
  parry: boolean;
  heal: boolean;
  dash: boolean;
  skill: boolean;
  claw: boolean;
  pause: boolean;
};

export type GamepadSnapshot = GamepadButtons & {
  connected: boolean;
  id: string;
  index: number;
  dir: -1 | 0 | 1;
  aim: -1 | 0 | 1;
  menuX: -1 | 0 | 1;
  menuY: -1 | 0 | 1;
  hasActivity: boolean;
};

export type GamepadPollResult = {
  connected: boolean;
  id: string;
  index: number;
  hasActivity: boolean;
  justPressed: GamepadButtons;
  menuDx: -1 | 0 | 1;
  menuDy: -1 | 0 | 1;
};

const EMPTY_BUTTONS: GamepadButtons = {
  jump: false,
  attack: false,
  parry: false,
  heal: false,
  dash: false,
  skill: false,
  claw: false,
  pause: false,
};

const EMPTY_SNAPSHOT: GamepadSnapshot = {
  ...EMPTY_BUTTONS,
  connected: false,
  id: "",
  index: -1,
  dir: 0,
  aim: 0,
  menuX: 0,
  menuY: 0,
  hasActivity: false,
};

export function readGamepads(): readonly (GamepadLike | null)[] {
  if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") {
    return [];
  }
  try {
    return Array.from(navigator.getGamepads() ?? []);
  } catch {
    return [];
  }
}

export function formatGamepadLabel(id?: string): string {
  if (!id) return "Controller";
  const cleaned = id
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "Controller";
}

function readButton(pad: GamepadLike, index: number): boolean {
  const btn = pad.buttons[index];
  if (!btn) return false;
  return Boolean(btn.pressed || (typeof btn.value === "number" && btn.value >= 0.5));
}

function readTrigger(pad: GamepadLike, index: number, wasPressed: boolean): boolean {
  const btn = pad.buttons[index];
  if (!btn) return false;
  if (typeof btn.value === "number" && btn.value > 0) {
    return wasPressed
      ? btn.value >= TRIGGER_RELEASE_THRESHOLD
      : btn.value >= TRIGGER_PRESS_THRESHOLD;
  }
  return Boolean(btn.pressed);
}

function axisValue(pad: GamepadLike, index: number): number {
  const v = pad.axes[index];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function padHasActivity(pad: GamepadLike): boolean {
  const ax = axisValue(pad, 0);
  const ay = axisValue(pad, 1);
  if (Math.abs(ax) >= STICK_MOVE_DEADZONE || Math.abs(ay) >= STICK_AIM_DEADZONE) {
    return true;
  }
  const watched = [
    GAMEPAD_BUTTON.A,
    GAMEPAD_BUTTON.B,
    GAMEPAD_BUTTON.X,
    GAMEPAD_BUTTON.LB,
    GAMEPAD_BUTTON.Y,
    GAMEPAD_BUTTON.RB,
    GAMEPAD_BUTTON.START,
    GAMEPAD_BUTTON.DPAD_UP,
    GAMEPAD_BUTTON.DPAD_DOWN,
    GAMEPAD_BUTTON.DPAD_LEFT,
    GAMEPAD_BUTTON.DPAD_RIGHT,
  ];
  for (const idx of watched) {
    if (readButton(pad, idx)) return true;
  }
  return readTrigger(pad, GAMEPAD_BUTTON.RT, false) || readTrigger(pad, GAMEPAD_BUTTON.LT, false);
}

export function pickGamepad(
  pads: readonly (GamepadLike | null | undefined)[],
  preferredIndex: number | null = null,
): { pad: GamepadLike; index: number } | null {
  const valid: Array<{ pad: GamepadLike; index: number }> = [];
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (!pad || pad.connected === false) continue;
    if (pad.buttons.length === 0 && pad.axes.length === 0) continue;
    valid.push({ pad, index: typeof pad.index === "number" ? pad.index : i });
  }
  if (valid.length === 0) return null;

  const preferred =
    preferredIndex !== null ? valid.find((entry) => entry.index === preferredIndex) : undefined;
  if (preferred && padHasActivity(preferred.pad)) {
    return preferred;
  }

  const active = valid.find((entry) => padHasActivity(entry.pad));
  if (active) return active;

  if (preferred) return preferred;

  const standard = valid.find((entry) => entry.pad.mapping === "standard");
  return standard ?? valid[0];
}

export function readGamepadSnapshot(
  pad: GamepadLike,
  index: number,
  wasDashPressed: boolean,
  wasClawPressed = false,
): GamepadSnapshot {
  const ax = axisValue(pad, 0);
  const ay = axisValue(pad, 1);

  const dpadLeft = readButton(pad, GAMEPAD_BUTTON.DPAD_LEFT);
  const dpadRight = readButton(pad, GAMEPAD_BUTTON.DPAD_RIGHT);
  const dpadUp = readButton(pad, GAMEPAD_BUTTON.DPAD_UP);
  const dpadDown = readButton(pad, GAMEPAD_BUTTON.DPAD_DOWN);

  const stickDir: -1 | 0 | 1 =
    ax <= -STICK_MOVE_DEADZONE ? -1 : ax >= STICK_MOVE_DEADZONE ? 1 : 0;
  const dpadDir: -1 | 0 | 1 = (Number(dpadRight) - Number(dpadLeft)) as -1 | 0 | 1;
  const dir: -1 | 0 | 1 = dpadDir !== 0 ? dpadDir : stickDir;

  const stickAim: -1 | 0 | 1 =
    ay <= -STICK_AIM_DEADZONE ? -1 : ay >= STICK_AIM_DEADZONE ? 1 : 0;
  const dpadAim: -1 | 0 | 1 = (Number(dpadDown) - Number(dpadUp)) as -1 | 0 | 1;
  const aim: -1 | 0 | 1 = dpadAim !== 0 ? dpadAim : stickAim;

  const stickMenuX: -1 | 0 | 1 =
    ax <= -STICK_MENU_DEADZONE ? -1 : ax >= STICK_MENU_DEADZONE ? 1 : 0;
  const stickMenuY: -1 | 0 | 1 =
    ay <= -STICK_MENU_DEADZONE ? -1 : ay >= STICK_MENU_DEADZONE ? 1 : 0;
  const menuX: -1 | 0 | 1 = dpadDir !== 0 ? dpadDir : stickMenuX;
  const menuY: -1 | 0 | 1 = dpadAim !== 0 ? dpadAim : stickMenuY;

  const jump = readButton(pad, GAMEPAD_BUTTON.A);
  const heal = readButton(pad, GAMEPAD_BUTTON.B);
  const attack = readButton(pad, GAMEPAD_BUTTON.X);
  const parry = readButton(pad, GAMEPAD_BUTTON.LB) || readButton(pad, GAMEPAD_BUTTON.Y);
  const skill = readButton(pad, GAMEPAD_BUTTON.RB);
  const claw = readTrigger(pad, GAMEPAD_BUTTON.LT, wasClawPressed);
  const dash = readTrigger(pad, GAMEPAD_BUTTON.RT, wasDashPressed);
  const pause = readButton(pad, GAMEPAD_BUTTON.START);

  const hasActivity =
    dir !== 0 ||
    aim !== 0 ||
    jump ||
    heal ||
    attack ||
    parry ||
    skill ||
    claw ||
    dash ||
    pause;

  return {
    connected: true,
    id: pad.id ?? "",
    index,
    dir,
    aim,
    menuX,
    menuY,
    jump,
    attack,
    parry,
    heal,
    dash,
    skill,
    claw,
    pause,
    hasActivity,
  };
}

/**
 * Stateful gamepad poller with rising-edge detection and tap latching so
 * button presses are never missed on high-refresh-rate displays (120Hz/144Hz+)
 * where requestAnimationFrame ticks faster than the 60Hz fixed physics step.
 */
export class GamepadTracker {
  private activeIndex: number | null = null;
  private current: GamepadSnapshot = { ...EMPTY_SNAPSHOT };
  private latched: GamepadButtons & { aim: -1 | 0 | 1 } = {
    ...EMPTY_BUTTONS,
    aim: 0,
  };

  get connected(): boolean {
    return this.current.connected;
  }

  get id(): string {
    return this.current.id;
  }

  poll(pads: readonly (GamepadLike | null | undefined)[]): GamepadPollResult {
    const picked = pickGamepad(pads, this.activeIndex);
    if (!picked) {
      this.activeIndex = null;
      this.current = { ...EMPTY_SNAPSHOT };
      this.clearTaps();
      return {
        connected: false,
        id: "",
        index: -1,
        hasActivity: false,
        justPressed: { ...EMPTY_BUTTONS },
        menuDx: 0,
        menuDy: 0,
      };
    }

    const switchingOrConnecting =
      !this.current.connected || this.activeIndex !== picked.index;
    const prev = this.current;
    const next = readGamepadSnapshot(
      picked.pad,
      picked.index,
      switchingOrConnecting ? false : prev.dash,
      switchingOrConnecting ? false : prev.claw,
    );

    this.activeIndex = picked.index;
    this.current = next;

    // On initial connection / device switch, sync held state without emitting phantom taps.
    if (switchingOrConnecting) {
      this.clearTaps();
      return {
        connected: true,
        id: next.id,
        index: next.index,
        hasActivity: next.hasActivity,
        justPressed: { ...EMPTY_BUTTONS },
        menuDx: 0,
        menuDy: 0,
      };
    }

    const justPressed: GamepadButtons = {
      jump: !prev.jump && next.jump,
      attack: !prev.attack && next.attack,
      parry: !prev.parry && next.parry,
      heal: !prev.heal && next.heal,
      dash: !prev.dash && next.dash,
      skill: !prev.skill && next.skill,
      claw: !prev.claw && next.claw,
      pause: !prev.pause && next.pause,
    };

    if (justPressed.jump) this.latched.jump = true;
    if (justPressed.parry) this.latched.parry = true;
    if (justPressed.attack) {
      this.latched.attack = true;
      if (next.aim !== 0) this.latched.aim = next.aim;
    }
    if (justPressed.heal) this.latched.heal = true;
    if (justPressed.dash) {
      this.latched.dash = true;
      if (next.aim === -1) this.latched.aim = -1;
    }
    if (justPressed.skill) {
      this.latched.skill = true;
      if (next.aim !== 0) this.latched.aim = next.aim;
    }
    if (justPressed.claw) this.latched.claw = true;
    if (justPressed.pause) this.latched.pause = true;

    const menuDx: -1 | 0 | 1 =
      next.menuX !== 0 && next.menuX !== prev.menuX ? next.menuX : 0;
    const menuDy: -1 | 0 | 1 =
      next.menuY !== 0 && next.menuY !== prev.menuY ? next.menuY : 0;

    return {
      connected: true,
      id: next.id,
      index: next.index,
      hasActivity: next.hasActivity,
      justPressed,
      menuDx,
      menuDy,
    };
  }

  consumeGameplayInput(): Input & { claw?: boolean; clawHeld?: boolean; dashHeld?: boolean } {
    const input: Input & { claw?: boolean; clawHeld?: boolean; dashHeld?: boolean } = {
      dir: this.current.dir,
      aim: this.current.aim !== 0 ? this.current.aim : this.latched.aim,
      jump: this.latched.jump,
      jumpHeld: this.current.jump,
      hit: this.current.attack || this.latched.attack,
      parry: this.latched.parry,
      heal: this.current.heal || this.latched.heal,
      dash: this.latched.dash,
      cast: this.latched.skill,
      claw: this.latched.claw,
      clawHeld: this.current.claw,
      dashHeld: this.current.dash,
    };
    this.clearTaps();
    return input;
  }

  clearTaps() {
    this.latched.jump = false;
    this.latched.attack = false;
    this.latched.parry = false;
    this.latched.heal = false;
    this.latched.dash = false;
    this.latched.skill = false;
    this.latched.claw = false;
    this.latched.pause = false;
    this.latched.aim = 0;
  }
}

export function mergeInputs(keyboard: Input, gamepad: Input): Input {
  const dir = Math.max(-1, Math.min(1, keyboard.dir + gamepad.dir));
  const aim = keyboard.aim || gamepad.aim || 0;
  return {
    dir,
    aim,
    jump: keyboard.jump || gamepad.jump,
    jumpHeld: Boolean(keyboard.jumpHeld || gamepad.jumpHeld),
    hit: keyboard.hit || gamepad.hit,
    ...(keyboard.parry || gamepad.parry ? { parry: true } : {}),
    heal: Boolean(keyboard.heal || gamepad.heal),
    dash: Boolean(keyboard.dash || gamepad.dash),
    cast: keyboard.cast || gamepad.cast,
  };
}

let lastRumbleAt = -1000;
let lastRumblePower = 0;

/** A short thump in the hands (40 ms debounced so rapid multi-hits never lock motors). Pads without a motor simply ignore it. */
export function rumble(ms: number, strong: number, weak: number) {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  const power = Math.max(strong, weak);
  if (now - lastRumbleAt < 40 && power <= lastRumblePower) return;
  lastRumbleAt = now;
  lastRumblePower = power;
  const duration = Math.max(25, ms);
  for (const pad of readGamepads()) {
    const motor = (pad as unknown as Gamepad | null)?.vibrationActuator;
    void motor
      ?.playEffect?.("dual-rumble", { duration, strongMagnitude: strong, weakMagnitude: weak })
      .catch(() => {});
  }
}
