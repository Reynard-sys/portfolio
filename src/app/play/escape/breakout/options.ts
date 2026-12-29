import type { Input } from "../engine";
import {
  GAMEPAD_BUTTON,
  pickGamepad,
  STICK_AIM_DEADZONE,
  STICK_MENU_DEADZONE,
  STICK_MOVE_DEADZONE,
  TRIGGER_PRESS_THRESHOLD,
  TRIGGER_RELEASE_THRESHOLD,
  type GamepadLike,
} from "../gamepad";
import { boonOf } from "./boons";

export const OPTIONS_KEY = "arcade:escape:options:1";
export const OPTIONS_VERSION = 1 as const;

export type KeyAction =
  | "left"
  | "right"
  | "up"
  | "down"
  | "jump"
  | "hit"
  | "parry"
  | "heal"
  | "cast"
  | "dash"
  | "claw"
  | "use"
  | "pause"
  | "minimap";

export type PadAction =
  | "jump"
  | "hit"
  | "parry"
  | "heal"
  | "cast"
  | "dash"
  | "claw"
  | "use"
  | "pause"
  | "minimap";

export type ReduceMode = "system" | "on" | "off";

/** Assist multipliers (all off / 1 by default). */
export type Assist = {
  /** Game speed multiplier (0.7..1, default 1). */
  speed: number;
  /** Extra hearts added to maxHP (0..4, default 0). */
  extraHearts: number;
  /** Multiplier on post-hit invulnerability & recovery grace (1..2, default 1). */
  graceScale: number;
  /** Multiplier on chase speed for Sphinx, Venom, and Abyss (0.65..1, default 1). */
  chaseScale: number;
};

export type GameOptions = {
  version: typeof OPTIONS_VERSION;
  keys: Record<KeyAction, string>;
  pad: Record<PadAction, number>;
  assist: Assist;
  reduceMotion: ReduceMode;
  shake: number;
  flash: number;
  music: number;
  sfx: number;
  dangerCues: boolean;
};

export const KEY_ACTIONS: readonly { id: KeyAction; label: string; pad?: PadAction }[] = [
  { id: "left", label: "Move left" },
  { id: "right", label: "Move right" },
  { id: "up", label: "Aim up" },
  { id: "down", label: "Aim down / Drop spring" },
  { id: "jump", label: "Jump", pad: "jump" },
  { id: "hit", label: "Strike / Pogo", pad: "hit" },
  { id: "parry", label: "Parry", pad: "parry" },
  { id: "heal", label: "Heal (hold)", pad: "heal" },
  { id: "cast", label: "Crest skill", pad: "cast" },
  { id: "dash", label: "Dash / Sprint", pad: "dash" },
  { id: "claw", label: "Clawline / Silk Soar", pad: "claw" },
  { id: "use", label: "Interact / Rest", pad: "use" },
  { id: "minimap", label: "Toggle Mini-Map", pad: "minimap" },
  { id: "pause", label: "Map / Pause", pad: "pause" },
];

export const PAD_ACTIONS: readonly PadAction[] = [
  "jump",
  "hit",
  "parry",
  "heal",
  "cast",
  "dash",
  "claw",
  "use",
  "minimap",
  "pause",
];

export const ACTION_LABELS: Record<KeyAction, string> = Object.fromEntries(
  KEY_ACTIONS.map((a) => [a.id, a.label]),
) as Record<KeyAction, string>;

export const DEFAULT_KEYS: Record<KeyAction, string> = {
  left: "KeyA",
  right: "KeyD",
  up: "KeyW",
  down: "KeyS",
  jump: "Space",
  hit: "KeyJ",
  parry: "KeyE",
  heal: "KeyF",
  cast: "KeyK",
  dash: "ShiftLeft",
  claw: "KeyQ",
  use: "KeyR",
  minimap: "Tab",
  pause: "KeyM",
};

/** Built-in secondary keys active only when untouched and unclaimed by any primary key. */
export const DEFAULT_KEY_ALTS: Partial<Record<KeyAction, readonly string[]>> = {
  left: ["ArrowLeft"],
  right: ["ArrowRight"],
  up: ["ArrowUp"],
  down: ["ArrowDown"],
  hit: ["KeyX"],
  parry: ["KeyZ", "KeyU"],
  cast: ["KeyC"],
  dash: ["ShiftRight", "KeyL"],
  claw: ["KeyV"],
  use: ["Enter"],
};

export const DEFAULT_PAD: Record<PadAction, number> = {
  jump: GAMEPAD_BUTTON.A,
  heal: GAMEPAD_BUTTON.B,
  hit: GAMEPAD_BUTTON.X,
  parry: GAMEPAD_BUTTON.LB,
  cast: GAMEPAD_BUTTON.RB,
  claw: GAMEPAD_BUTTON.LT,
  dash: GAMEPAD_BUTTON.RT,
  minimap: GAMEPAD_BUTTON.BACK,
  pause: GAMEPAD_BUTTON.START,
  use: GAMEPAD_BUTTON.DPAD_UP,
};

export const DEFAULT_ASSIST: Assist = {
  speed: 1,
  extraHearts: 0,
  graceScale: 1,
  chaseScale: 1,
};

export function defaultOptions(): GameOptions {
  return {
    version: OPTIONS_VERSION,
    keys: { ...DEFAULT_KEYS },
    pad: { ...DEFAULT_PAD },
    assist: { ...DEFAULT_ASSIST },
    reduceMotion: "system",
    shake: 1,
    flash: 1,
    music: 1,
    sfx: 1,
    dangerCues: true,
  };
}

const KEY_CODE_RE = /^[A-Za-z0-9]{1,24}$/;
const clampNum = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const roundStep = (v: number, step: number) => Math.round(v / step) * step;

function validKeyCode(v: unknown): v is string {
  return typeof v === "string" && KEY_CODE_RE.test(v) && v !== "Escape";
}

function validPadIndex(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 15;
}

/** Parse and sanitize persisted options. Survives corrupt JSON, wrong versions, and invalid fields. */
export function readOptions(raw: string | null | undefined): GameOptions {
  const base = defaultOptions();
  if (!raw || typeof raw !== "string") return base;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return base;
    const obj = parsed as Record<string, unknown>;
    if (obj.version !== OPTIONS_VERSION) return base;

    if (obj.keys && typeof obj.keys === "object" && !Array.isArray(obj.keys)) {
      const src = obj.keys as Record<string, unknown>;
      for (const { id } of KEY_ACTIONS) {
        if (Object.hasOwn(src, id) && validKeyCode(src[id])) {
          base.keys[id] = src[id];
        }
      }
    }
    if (obj.pad && typeof obj.pad === "object" && !Array.isArray(obj.pad)) {
      const src = obj.pad as Record<string, unknown>;
      for (const id of PAD_ACTIONS) {
        if (Object.hasOwn(src, id) && validPadIndex(src[id])) {
          base.pad[id] = src[id];
        }
      }
    }
    if (obj.assist && typeof obj.assist === "object" && !Array.isArray(obj.assist)) {
      const src = obj.assist as Record<string, unknown>;
      if (typeof src.speed === "number" && Number.isFinite(src.speed)) {
        base.assist.speed = Number(clampNum(roundStep(src.speed, 0.05), 0.7, 1).toFixed(2));
      }
      if (typeof src.extraHearts === "number" && Number.isFinite(src.extraHearts)) {
        base.assist.extraHearts = Math.round(clampNum(src.extraHearts, 0, 4));
      }
      if (typeof src.graceScale === "number" && Number.isFinite(src.graceScale)) {
        base.assist.graceScale = Number(clampNum(roundStep(src.graceScale, 0.25), 1, 2).toFixed(2));
      }
      if (typeof src.chaseScale === "number" && Number.isFinite(src.chaseScale)) {
        base.assist.chaseScale = Number(clampNum(roundStep(src.chaseScale, 0.05), 0.65, 1).toFixed(2));
      }
    }
    if (obj.reduceMotion === "system" || obj.reduceMotion === "on" || obj.reduceMotion === "off") {
      base.reduceMotion = obj.reduceMotion;
    }
    if (typeof obj.shake === "number" && Number.isFinite(obj.shake)) {
      base.shake = Number(clampNum(roundStep(obj.shake, 0.05), 0, 1).toFixed(2));
    }
    if (typeof obj.flash === "number" && Number.isFinite(obj.flash)) {
      base.flash = Number(clampNum(roundStep(obj.flash, 0.05), 0, 1).toFixed(2));
    }
    if (typeof obj.music === "number" && Number.isFinite(obj.music)) {
      base.music = Number(clampNum(roundStep(obj.music, 0.05), 0, 1).toFixed(2));
    }
    if (typeof obj.sfx === "number" && Number.isFinite(obj.sfx)) {
      base.sfx = Number(clampNum(roundStep(obj.sfx, 0.05), 0, 1).toFixed(2));
    }
    if (typeof obj.dangerCues === "boolean") {
      base.dangerCues = obj.dangerCues;
    }
    return base;
  } catch {
    return base;
  }
}

export function loadOptions(storage?: Pick<Storage, "getItem"> | null): GameOptions {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
    return readOptions(store?.getItem(OPTIONS_KEY) ?? null);
  } catch {
    return defaultOptions();
  }
}

export function saveOptions(opts: GameOptions, storage?: Pick<Storage, "setItem"> | null): boolean {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
    if (!store) return false;
    store.setItem(OPTIONS_KEY, JSON.stringify({ ...opts, version: OPTIONS_VERSION }));
    return true;
  } catch {
    return false;
  }
}

export function effectiveReduce(mode: ReduceMode, systemReduce: boolean): boolean {
  return mode === "on" ? true : mode === "off" ? false : systemReduce;
}

export function isAssistActive(assist: Assist): boolean {
  return assist.speed < 1 || assist.extraHearts > 0 || assist.graceScale > 1 || assist.chaseScale < 1;
}

/** Find every keyboard action sharing a key code with another action. */
export function findKeyConflicts(keys: Record<KeyAction, string>): Record<KeyAction, KeyAction[]> {
  const byCode = new Map<string, KeyAction[]>();
  for (const { id } of KEY_ACTIONS) {
    const code = keys[id];
    const list = byCode.get(code) ?? [];
    list.push(id);
    byCode.set(code, list);
  }
  const out = {} as Record<KeyAction, KeyAction[]>;
  for (const { id } of KEY_ACTIONS) {
    const group = byCode.get(keys[id]) ?? [];
    out[id] = group.length > 1 ? group.filter((other) => other !== id) : [];
  }
  return out;
}

/** Find every gamepad action sharing a button index with another action. */
export function findPadConflicts(pad: Record<PadAction, number>): Record<PadAction, PadAction[]> {
  const byBtn = new Map<number, PadAction[]>();
  for (const id of PAD_ACTIONS) {
    const btn = pad[id];
    const list = byBtn.get(btn) ?? [];
    list.push(id);
    byBtn.set(btn, list);
  }
  const out = {} as Record<PadAction, PadAction[]>;
  for (const id of PAD_ACTIONS) {
    const group = byBtn.get(pad[id]) ?? [];
    out[id] = group.length > 1 ? group.filter((other) => other !== id) : [];
  }
  return out;
}

export function countConflicts(opts: Pick<GameOptions, "keys" | "pad">): { keys: number; pad: number } {
  const kc = findKeyConflicts(opts.keys);
  const pc = findPadConflicts(opts.pad);
  return {
    keys: Object.values(kc).filter((v) => v.length > 0).length,
    pad: Object.values(pc).filter((v) => v.length > 0).length,
  };
}

/** Build a lookup from KeyboardEvent.code to all bound actions (including safe default alternates). */
export function buildKeyLookup(keys: Record<KeyAction, string>): Map<string, KeyAction[]> {
  const map = new Map<string, KeyAction[]>();
  const claimed = new Set<string>();
  for (const { id } of KEY_ACTIONS) {
    const code = keys[id];
    claimed.add(code);
    const list = map.get(code) ?? [];
    if (!list.includes(id)) list.push(id);
    map.set(code, list);
  }
  for (const { id } of KEY_ACTIONS) {
    if (keys[id] !== DEFAULT_KEYS[id]) continue;
    for (const alt of DEFAULT_KEY_ALTS[id] ?? []) {
      if (claimed.has(alt)) continue;
      const list = map.get(alt) ?? [];
      if (!list.includes(id)) list.push(id);
      map.set(alt, list);
    }
  }
  return map;
}

const KEY_NAMES: Record<string, string> = {
  Space: "Space",
  ShiftLeft: "Shift",
  ShiftRight: "R-Shift",
  ControlLeft: "Ctrl",
  ControlRight: "R-Ctrl",
  AltLeft: "Alt",
  AltRight: "R-Alt",
  Tab: "Tab",
  Enter: "Enter",
  Backspace: "Bksp",
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Minus: "-",
  Equal: "=",
  Backquote: "`",
};

export function formatKeyCode(code: string): string {
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if (code.startsWith("Key") && code.length === 4) return code.slice(3);
  if (code.startsWith("Digit") && code.length === 6) return code.slice(5);
  if (code.startsWith("Numpad")) return "Num " + code.slice(6);
  return code;
}

export const PAD_BUTTON_NAMES: Record<number, string> = {
  0: "A",
  1: "B",
  2: "X",
  3: "Y",
  4: "LB",
  5: "RB",
  6: "LT",
  7: "RT",
  8: "Back",
  9: "Start",
  10: "L3",
  11: "R3",
  12: "D-Up",
  13: "D-Down",
  14: "D-Left",
  15: "D-Right",
};

export function formatPadButton(index: number): string {
  return PAD_BUTTON_NAMES[index] ?? `B${index}`;
}

export type ControlRow = {
  name: string;
  key: string;
  pad: string;
};

/** Controls list rendered on the Field Guide page using the player's own bindings. */
export function controlRows(opts: Pick<GameOptions, "keys" | "pad">): ControlRow[] {
  const k = (id: KeyAction) => formatKeyCode(opts.keys[id]);
  const p = (id: PadAction) => formatPadButton(opts.pad[id]);
  const moveDefault =
    opts.keys.left === DEFAULT_KEYS.left &&
    opts.keys.right === DEFAULT_KEYS.right &&
    opts.keys.up === DEFAULT_KEYS.up &&
    opts.keys.down === DEFAULT_KEYS.down;
  const moveKey = moveDefault ? "WASD / Arrows" : `${k("up")} ${k("left")} ${k("down")} ${k("right")}`;
  const usePad = opts.pad.use === GAMEPAD_BUTTON.DPAD_UP ? "↑" : p("use");
  return [
    { name: "Move and aim", key: moveKey, pad: "Stick" },
    { name: "Jump · hold for height", key: k("jump"), pad: p("jump") },
    { name: "Pass a spring", key: `Hold ${k("down")}`, pad: "Hold ↓" },
    { name: "Interact / Rest", key: k("use"), pad: usePad },
    { name: "Strike · hold to charge Rubber", key: k("hit"), pad: p("hit") },
    { name: "Pogo (Foes / Saws / Watch snails)", key: `${k("down")} + ${k("hit")}`, pad: `↓ + ${p("hit")}` },
    { name: "Parry", key: k("parry"), pad: p("parry") },
    { name: "Heal · hold", key: k("heal"), pad: p("heal") },
    { name: "Crest skill", key: k("cast"), pad: p("cast") },
    { name: "Dash · hold to sprint", key: k("dash"), pad: p("dash") },
    { name: "Clawline (Horizontal)", key: k("claw"), pad: p("claw") },
    { name: "Silk Soar · hold until it launches", key: `Hold ${k("up")} + ${k("claw")}`, pad: `Hold ↑ + ${p("claw")}` },
    { name: "Dive in air", key: `${k("down")} + ${k("cast")}`, pad: `↓ + ${p("cast")}` },
    { name: "Haki Burst", key: `${k("up")} + ${k("cast")}`, pad: `↑ + ${p("cast")}` },
    { name: "Toggle Mini-Map", key: k("minimap"), pad: p("minimap") },
    { name: "Map / Pause", key: `${k("pause")} / Esc`, pad: p("pause") },
  ];
}

/** Dynamic boon instructions reflecting the player's own keyboard/gamepad keys. */
export function formatBoonHow(id: string, mode: 0 | 1 | 2, opts: Pick<GameOptions, "keys" | "pad">): string {
  const boon = boonOf(id);
  if (!boon) return "";
  if (mode === 2) return boon.how[2];
  const k = (a: KeyAction) => formatKeyCode(opts.keys[a]);
  const p = (a: PadAction) => formatPadButton(opts.pad[a]);
  if (id === "Dash") return mode === 0 ? k("dash") : p("dash");
  if (id === "Dive") return mode === 0 ? `In the air: ${k("down")} + ${k("cast")}` : `In the air: ↓ + ${p("cast")}`;
  if (id === "Climb") return mode === 0 ? `Jump, hold toward a wall, then ${k("jump")} again` : `Jump, hold toward a wall, then ${p("jump")} again`;
  if (id === "Stretch") return mode === 0 ? k("claw") : p("claw");
  if (id === "Double") return mode === 0 ? `In the air: ${k("jump")}` : `In the air: ${p("jump")}`;
  if (id === "Soar") return mode === 0 ? `Hold ${k("up")} + ${k("claw")}` : `Hold ↑ + ${p("claw")}`;
  if (id === "Ivankov") return mode === 0 ? `${k("up")} + ${k("cast")}` : `↑ + ${p("cast")}`;
  return boon.how[mode];
}

// ---------------------------------------------------------------- Remapped Gamepad Poller

function readRawButton(pad: GamepadLike, index: number, wasPressed: boolean): boolean {
  const btn = pad.buttons[index];
  if (!btn) return false;
  if (index === GAMEPAD_BUTTON.LT || index === GAMEPAD_BUTTON.RT) {
    if (typeof btn.value === "number" && btn.value > 0) {
      return wasPressed
        ? btn.value >= TRIGGER_RELEASE_THRESHOLD
        : btn.value >= TRIGGER_PRESS_THRESHOLD;
    }
    return Boolean(btn.pressed);
  }
  return Boolean(btn.pressed || (typeof btn.value === "number" && btn.value >= 0.5));
}

function readAxis(pad: GamepadLike, index: number): number {
  const v = pad.axes[index];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

export type RemappedPadButtons = Record<PadAction, boolean>;

export type RemappedPadPoll = {
  connected: boolean;
  id: string;
  index: number;
  hasActivity: boolean;
  justPressed: RemappedPadButtons;
  menuDx: -1 | 0 | 1;
  menuDy: -1 | 0 | 1;
  menuConfirm: boolean;
  menuBack: boolean;
  capturedButton: number | null;
};

const EMPTY_PAD_BUTTONS: RemappedPadButtons = {
  jump: false,
  hit: false,
  parry: false,
  heal: false,
  cast: false,
  dash: false,
  claw: false,
  use: false,
  pause: false,
  minimap: false,
};

/** Gamepad tracker supporting custom button bindings and live button capture for remapping. */
export class RemappedGamepad {
  private activeIndex: number | null = null;
  private prevRaw: boolean[] = Array(16).fill(false);
  private current: RemappedPadButtons = { ...EMPTY_PAD_BUTTONS };
  private latched: RemappedPadButtons & { aim: -1 | 0 | 1 } = { ...EMPTY_PAD_BUTTONS, aim: 0 };
  private dir: -1 | 0 | 1 = 0;
  private aim: -1 | 0 | 1 = 0;
  private menuX: -1 | 0 | 1 = 0;
  private menuY: -1 | 0 | 1 = 0;
  private connectedState = false;
  private padId = "";

  poll(pads: readonly (GamepadLike | null | undefined)[], bindings: Record<PadAction, number>): RemappedPadPoll {
    const picked = pickGamepad(pads, this.activeIndex);
    if (!picked) {
      this.activeIndex = null;
      this.connectedState = false;
      this.padId = "";
      this.prevRaw.fill(false);
      this.current = { ...EMPTY_PAD_BUTTONS };
      this.dir = this.aim = this.menuX = this.menuY = 0;
      this.clearTaps();
      return {
        connected: false,
        id: "",
        index: -1,
        hasActivity: false,
        justPressed: { ...EMPTY_PAD_BUTTONS },
        menuDx: 0,
        menuDy: 0,
        menuConfirm: false,
        menuBack: false,
        capturedButton: null,
      };
    }

    const switching = !this.connectedState || this.activeIndex !== picked.index;
    const raw: boolean[] = Array(16);
    let capturedButton: number | null = null;
    for (let i = 0; i < 16; i++) {
      raw[i] = readRawButton(picked.pad, i, switching ? false : this.prevRaw[i]);
      if (!switching && raw[i] && !this.prevRaw[i] && capturedButton === null) {
        capturedButton = i;
      }
    }

    const ax = readAxis(picked.pad, 0);
    const ay = readAxis(picked.pad, 1);
    const dpadDir = (Number(raw[GAMEPAD_BUTTON.DPAD_RIGHT]) - Number(raw[GAMEPAD_BUTTON.DPAD_LEFT])) as -1 | 0 | 1;
    const dpadAim = (Number(raw[GAMEPAD_BUTTON.DPAD_DOWN]) - Number(raw[GAMEPAD_BUTTON.DPAD_UP])) as -1 | 0 | 1;
    const stickDir: -1 | 0 | 1 = ax <= -STICK_MOVE_DEADZONE ? -1 : ax >= STICK_MOVE_DEADZONE ? 1 : 0;
    const stickAim: -1 | 0 | 1 = ay <= -STICK_AIM_DEADZONE ? -1 : ay >= STICK_AIM_DEADZONE ? 1 : 0;
    const dir: -1 | 0 | 1 = dpadDir !== 0 ? dpadDir : stickDir;
    const aim: -1 | 0 | 1 = dpadAim !== 0 ? dpadAim : stickAim;
    const stickMenuX: -1 | 0 | 1 = ax <= -STICK_MENU_DEADZONE ? -1 : ax >= STICK_MENU_DEADZONE ? 1 : 0;
    const stickMenuY: -1 | 0 | 1 = ay <= -STICK_MENU_DEADZONE ? -1 : ay >= STICK_MENU_DEADZONE ? 1 : 0;
    const nextMenuX: -1 | 0 | 1 = dpadDir !== 0 ? dpadDir : stickMenuX;
    const nextMenuY: -1 | 0 | 1 = dpadAim !== 0 ? dpadAim : stickMenuY;

    const claimed = new Set(Object.values(bindings));
    const yParryAlt = bindings.parry === DEFAULT_PAD.parry && !claimed.has(GAMEPAD_BUTTON.Y);

    const next: RemappedPadButtons = {
      jump: Boolean(raw[bindings.jump]),
      hit: Boolean(raw[bindings.hit]),
      parry: Boolean(raw[bindings.parry]) || (yParryAlt && Boolean(raw[GAMEPAD_BUTTON.Y])),
      heal: Boolean(raw[bindings.heal]),
      cast: Boolean(raw[bindings.cast]),
      dash: Boolean(raw[bindings.dash]),
      claw: Boolean(raw[bindings.claw]),
      use: Boolean(raw[bindings.use]),
      pause: Boolean(raw[bindings.pause]),
      minimap: Boolean(raw[bindings.minimap]),
    };

    const prev = this.current;
    const prevRawA = this.prevRaw[GAMEPAD_BUTTON.A];
    const prevRawB = this.prevRaw[GAMEPAD_BUTTON.B];
    const prevMenuX = this.menuX;
    const prevMenuY = this.menuY;

    this.activeIndex = picked.index;
    this.connectedState = true;
    this.padId = picked.pad.id ?? "";
    this.prevRaw = raw;
    this.current = next;
    this.dir = dir;
    this.aim = aim;
    this.menuX = nextMenuX;
    this.menuY = nextMenuY;

    const hasActivity = dir !== 0 || aim !== 0 || raw.some(Boolean);

    if (switching) {
      this.clearTaps();
      return {
        connected: true,
        id: this.padId,
        index: picked.index,
        hasActivity,
        justPressed: { ...EMPTY_PAD_BUTTONS },
        menuDx: 0,
        menuDy: 0,
        menuConfirm: false,
        menuBack: false,
        capturedButton: null,
      };
    }

    const justPressed: RemappedPadButtons = {
      jump: !prev.jump && next.jump,
      hit: !prev.hit && next.hit,
      parry: !prev.parry && next.parry,
      heal: !prev.heal && next.heal,
      cast: !prev.cast && next.cast,
      dash: !prev.dash && next.dash,
      claw: !prev.claw && next.claw,
      use: !prev.use && next.use,
      pause: !prev.pause && next.pause,
      minimap: !prev.minimap && next.minimap,
    };

    for (const id of PAD_ACTIONS) {
      if (justPressed[id]) this.latched[id] = true;
    }
    if ((justPressed.hit || justPressed.cast) && aim !== 0) this.latched.aim = aim;
    if (justPressed.dash && aim === -1) this.latched.aim = -1;

    const menuDx: -1 | 0 | 1 = nextMenuX !== 0 && nextMenuX !== prevMenuX ? nextMenuX : 0;
    const menuDy: -1 | 0 | 1 = nextMenuY !== 0 && nextMenuY !== prevMenuY ? nextMenuY : 0;
    const menuConfirm = justPressed.jump || (!prevRawA && Boolean(raw[GAMEPAD_BUTTON.A]));
    const menuBack = justPressed.heal || (!prevRawB && Boolean(raw[GAMEPAD_BUTTON.B]));

    return {
      connected: true,
      id: this.padId,
      index: picked.index,
      hasActivity,
      justPressed,
      menuDx,
      menuDy,
      menuConfirm,
      menuBack,
      capturedButton,
    };
  }

  consumeGameplayInput(): Input & { claw?: boolean; clawHeld?: boolean; dashHeld?: boolean; use?: boolean } {
    const out = {
      dir: this.dir,
      aim: this.aim !== 0 ? this.aim : this.latched.aim,
      jump: this.latched.jump,
      jumpHeld: this.current.jump,
      hit: this.current.hit || this.latched.hit,
      parry: this.latched.parry,
      heal: this.current.heal || this.latched.heal,
      dash: this.latched.dash,
      dashHeld: this.current.dash,
      cast: this.latched.cast,
      claw: this.latched.claw,
      clawHeld: this.current.claw,
      use: this.latched.use,
    };
    this.clearTaps();
    return out;
  }

  clearTaps() {
    for (const id of PAD_ACTIONS) this.latched[id] = false;
    this.latched.aim = 0;
  }
}
