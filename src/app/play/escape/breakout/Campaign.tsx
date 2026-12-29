"use client";
import Link from "next/link";
import { memo, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  ChevronsRight,
  ChevronsUp,
  Compass,
  Flame,
  Hand,
  Heart,
  LockKeyhole,
  Map as MapIcon,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { leaning } from "./steer";
import { Tale } from "./TaleView";
import { allyResult, chapters, HOLD, inkMarks, lettersShown, recap } from "./tale";
import { Atlas } from "./Atlas";
import { BOSS_NAMES, MiniMap } from "./PrisonMap";
import { draw, loadArt } from "./draw";
import { Run, readSave, SAVE, type Save } from "./run";
import { boonOf } from "./boons";
import { trailOf } from "./escapes";
import { captives, crests, fruitFrames, floorNumber, floors, SOAR_CHARGE, world, type Crest, type Kind } from "./world";
import type { BossId } from "../bosses";
import { readGamepads, rumble } from "../gamepad";
import { soundBank } from "../sound";
import { afterLandscapeTime, onTurn, upright } from "../../turn/turn";
import { ambience } from "./score";
import { combatAudio, voices, type Play } from "./voices";
import {
  ACTION_LABELS,
  buildKeyLookup,
  controlRows,
  countConflicts,
  DEFAULT_ASSIST,
  DEFAULT_KEYS,
  DEFAULT_PAD,
  defaultOptions,
  effectiveReduce,
  findKeyConflicts,
  findPadConflicts,
  formatBoonHow,
  formatKeyCode,
  formatPadButton,
  isAssistActive,
  KEY_ACTIONS,
  loadOptions,
  RemappedGamepad,
  saveOptions,
  type GameOptions,
  type KeyAction,
  type PadAction,
  type ReduceMode,
} from "./options";
import s from "./campaign.module.css";

const ways = [
  ["up", ArrowUp],
  ["left", ArrowLeft],
  ["right", ArrowRight],
  ["down", ArrowDown],
] as const;
const touch = [
  ["use", Hand],
  ["heal", Heart],
  ["parry", Shield],
  ["dash", ChevronsRight],
  ["claw", Anchor],
  ["cast", Zap],
  ["hit", Swords],
  ["jump", ArrowUp],
] as const;
/** What each blow feels like in the hands: milliseconds, heavy motor, light motor. */
const THUMP: Partial<Record<string, [number, number, number]>> = {
  pogoHit: [65, 0.42, 0.65],
  clawLatch: [55, 0.5, 0.35],
  clawFling: [75, 0.16, 0.48],
  parryPerfect: [90, 0.55, 0.9],
  postureBreak: [160, 0.95, 0.75],
  cast: [125, 0.7, 0.55],
  dash: [30, 0.12, 0.28],
  wallKick: [30, 0.12, 0.28],
  doubleJump: [28, 0.1, 0.24],
  guard: [55, 0.4, 0.5],
  hurt: [170, 0.88, 0.68],
  slam: [210, 0.95, 0.55],
};

function bossIdOf(kind?: Kind): BossId | undefined {
  switch (kind) {
    case "alpha":
      return "blugori";
    case "bull":
      return "minotaurus";
    case "rhino":
      return "rhino";
    case "hanny":
      return "hannyabal";
    case "venom":
    case "demon":
      return "magellan";
    case "sphinx":
      return "manticore";
    default:
      return undefined;
  }
}

function makeMasterCeiling(ctx: AudioContext, limit = 0.87) {
  const ws = ctx.createWaveShaper();
  const curve = new Float32Array(1025);
  const knee = 0.65;
  const span = limit - knee;
  for (let i = 0; i < curve.length; i++) {
    const x = i / 512 - 1;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < knee ? a : knee + span * Math.tanh((a - knee) / span));
  }
  ws.curve = curve;
  ws.oversample = "2x";
  return ws;
}
const clock = (v: number) => {
  const safe = Number.isFinite(v) ? Math.max(0, v) : 0;
  return Math.floor(safe / 60) + ":" + String(Math.floor(safe % 60)).padStart(2, "0");
};

export const RES_STEPS = [1.75, 1.5, 1.25, 1] as const;
export const RES_SESSION_KEY = "arcade:escape:res-step:1";
const HOT_MS = 12;
const HOT_HOLD_S = 2;
const CALM_MS = 7.5;
const CALM_HOLD_S = 15;
const SAMPLE_WINDOW = 31;

type SessionBag = Pick<Storage, "getItem" | "setItem">;

/** Adaptive backing-store scale: starts up to 1.75x, drops one step if median frame cost stays >12ms for 2s, never below 1, and steps back up only after a long calm outside fights/chases. */
export class AdaptiveScale {
  private index = 0;
  private samples = new Float64Array(SAMPLE_WINDOW);
  private scratch = new Float64Array(SAMPLE_WINDOW);
  private head = 0;
  private count = 0;
  private hot = 0;
  private calm = 0;
  private bag: SessionBag | null;

  constructor(bag?: SessionBag | null) {
    this.bag = bag ?? null;
    try {
      // Merely naming it throws when the browser blocks site storage
      if (bag === undefined && typeof sessionStorage !== "undefined") this.bag = sessionStorage;
      const raw = this.bag?.getItem(RES_SESSION_KEY);
      if (raw) {
        const val = Number(raw);
        const idx = RES_STEPS.findIndex((s) => s === val);
        if (idx >= 0) this.index = idx;
      }
    } catch {}
  }

  get cap(): number {
    return RES_STEPS[this.index];
  }

  ratio(dpr: number): number {
    const d = Number.isFinite(dpr) && dpr > 0 ? Math.max(1, dpr) : 1;
    return Math.min(d, this.cap);
  }

  median(): number {
    const n = this.count;
    if (!n) return 0;
    for (let i = 0; i < n; i++) this.scratch[i] = this.samples[i];
    // Small insertion sort (n <= 31) with zero allocation
    for (let i = 1; i < n; i++) {
      const x = this.scratch[i];
      let j = i - 1;
      while (j >= 0 && this.scratch[j] > x) {
        this.scratch[j + 1] = this.scratch[j];
        j--;
      }
      this.scratch[j + 1] = x;
    }
    return this.scratch[n >> 1];
  }

  resetWindow() {
    this.head = 0;
    this.count = 0;
    this.hot = 0;
    this.calm = 0;
  }

  private setIndex(next: number) {
    this.index = Math.max(0, Math.min(RES_STEPS.length - 1, next));
    this.resetWindow();
    try {
      this.bag?.setItem(RES_SESSION_KEY, String(this.cap));
    } catch {}
  }

  record(costMs: number, dt: number, dpr: number, busy: boolean): boolean {
    if (!Number.isFinite(costMs) || costMs < 0) return false;
    const stepDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.25, dt) : 0;
    this.samples[this.head] = costMs;
    this.head = (this.head + 1) % SAMPLE_WINDOW;
    if (this.count < SAMPLE_WINDOW) this.count++;
    if (this.count < 5) return false;

    const med = this.median();
    const eff = this.ratio(dpr);
    if (med > HOT_MS) {
      this.calm = 0;
      this.hot += stepDt;
      if (this.hot >= HOT_HOLD_S && eff > 1) {
        let next = this.index + 1;
        while (next < RES_STEPS.length - 1 && RES_STEPS[next] >= eff) next++;
        this.setIndex(next);
        return true;
      }
      return false;
    }
    this.hot = 0;
    const maxCap = Math.min(Math.max(1, Number.isFinite(dpr) ? dpr : 1), RES_STEPS[0]);
    if (!busy && med <= CALM_MS && this.cap < maxCap && this.index > 0) {
      this.calm += stepDt;
      if (this.calm >= CALM_HOLD_S) {
        this.setIndex(this.index - 1);
        return true;
      }
    } else if (busy || med > CALM_MS + 1) {
      this.calm = 0;
    }
    return false;
  }
}

export function isCombatOrChase(g: Run): boolean {
  if (g.activeArena || g.abyssActive || g.venomActive || g.sphinxActive || g.hurt > 0 || g.dying > 0) return true;
  if (g.time - g.lastStrike < 3) return true;
  for (let i = 0; i < g.enemies.length; i++) {
    const e = g.enemies[i];
    if (e.awake && e.hp > 0 && Math.abs(e.x - g.x) < 760 && Math.abs(e.y - g.y) < 480) return true;
  }
  return false;
}

/** Tracks touch steering and buttons by pointerId, isolated from keyboard holds so menus/grazing fingers never stick or cancel inputs. */
export class TouchTracker {
  steerId: number | null = null;
  readonly steerWays = new Set<string>();
  readonly buttons = new Map<number, string>();
  private readonly counts = new Map<string, number>();

  steerDown(id: number, nx: number, ny: number): string[] {
    if (this.steerId !== null && this.steerId !== id) return [];
    this.steerId = id;
    return this.updateSteer(nx, ny);
  }
  steerMove(id: number, nx: number, ny: number): string[] {
    if (this.steerId !== id) return [];
    return this.updateSteer(nx, ny);
  }
  steerUp(id: number): boolean {
    if (this.steerId !== id) return false;
    this.steerId = null;
    this.steerWays.clear();
    return true;
  }
  private updateSteer(nx: number, ny: number): string[] {
    const lean = leaning(nx, ny);
    const newly: string[] = [];
    for (const [way] of ways) {
      const on = lean.includes(way);
      if (on && !this.steerWays.has(way)) newly.push(way);
      if (on) this.steerWays.add(way);
      else this.steerWays.delete(way);
    }
    return newly;
  }
  buttonDown(id: number, action: string): boolean {
    if (this.steerId === id) return false;
    const prev = this.buttons.get(id);
    if (prev === action) return false;
    if (prev) this.dec(prev);
    this.buttons.set(id, action);
    this.counts.set(action, (this.counts.get(action) ?? 0) + 1);
    // A second finger on Jump is a second press, for the double jump
    return true;
  }
  buttonUp(id: number): boolean {
    const prev = this.buttons.get(id);
    if (!prev) return false;
    this.buttons.delete(id);
    this.dec(prev);
    return true;
  }
  private dec(action: string) {
    const n = (this.counts.get(action) ?? 1) - 1;
    if (n <= 0) this.counts.delete(action);
    else this.counts.set(action, n);
  }
  has(action: string): boolean {
    return this.steerWays.has(action) || (this.counts.get(action) ?? 0) > 0;
  }
  clear() {
    this.steerId = null;
    this.steerWays.clear();
    this.buttons.clear();
    this.counts.clear();
  }
}

export function nextBestSeconds(raw: string | null, seconds: number): number | null {
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  const cur = Math.max(1, Math.ceil(Math.min(seconds, 360_000)));
  const prev = raw === null || raw === "" ? Number.NaN : Number(raw);
  const validPrev = Number.isFinite(prev) && prev > 0 && prev <= 360_000;
  return !validPrev || cur < prev ? cur : null;
}

export type HudTrack = {
  heading: string;
  headingAt: number;
  hp: number;
  hpFrom: number;
  hpAt: number;
  haki: number;
  crest: Crest;
  hakiAt: number;
};

export function createHudTrack(): HudTrack {
  return { heading: "", headingAt: 0, hp: -1, hpFrom: -1, hpAt: -9, haki: -1, crest: "Rubber", hakiAt: 0 };
}

export function syncHudTrack(g: Run, tr: HudTrack) {
  const heading = g.room.id + g.objective;
  if (tr.heading !== heading || tr.headingAt > g.time) {
    tr.heading = heading;
    tr.headingAt = g.time;
  }
  if (tr.hp < 0 || tr.hpAt > g.time) {
    tr.hp = g.hp;
    tr.hpFrom = g.hp;
    tr.hpAt = -9;
  } else if (tr.hp !== g.hp) {
    tr.hpFrom = tr.hp;
    tr.hp = g.hp;
    tr.hpAt = g.time;
  }
  const flHaki = Math.floor(g.haki);
  if (tr.haki < 0 || tr.hakiAt > g.time || tr.haki !== flHaki || tr.crest !== g.crest) {
    tr.haki = flHaki;
    tr.crest = g.crest;
    tr.hakiAt = g.time;
  }
}

/** Fingerprint of everything the HUD or Tale overlay currently displays; unchanged while idle so React skips reconciliation. */
export function hudSnapshotKey(g: Run, tr: HudTrack, compact: boolean): string {
  if (g.tale) {
    const tale = g.tale;
    const shown = tale.scene.kind === "mark" ? tale.scene.beats[tale.beat].text.length : lettersShown(tale, g.taleCalm);
    return `T|${tale.id}|${tale.beat}|${shown}|${Math.round(Math.min(1, tale.hold / HOLD) * 40)}|${g.taleCalm ? 1 : 0}`;
  }
  if (g.ending > 0) return `E|${g.notice > 0 ? g.message : ""}`;
  syncHudTrack(g, tr);
  const urgent = Boolean(g.activeArena) || g.abyssActive || g.venomActive || g.sphinxActive;
  const zoneQuiet = g.time - tr.headingAt > 4.0;
  const hpFresh = g.time - tr.hpAt < 0.42;
  const hakiQuiet = !urgent && !g.poisoned && !g.fury && g.focus <= 0 && g.time - tr.hakiAt > 3.2;
  const ready = g.clawCD <= 0 && g.airClaw && !g.claw;
  const lockKind = g.hasClawline && ready ? (g.clawTarget?.kind ?? "") : "";
  const soarPct = g.hasSoar ? (g.soar > 0 ? 101 : g.soarCharge > 0 ? Math.min(100, Math.round((g.soarCharge / SOAR_CHARGE) * 100)) : 0) : -1;
  let bossStr = "";
  for (let i = 0; i < g.enemies.length; i++) {
    const e = g.enemies[i];
    if (e.boss) bossStr += `${e.id}:${Math.round(e.hp * 10)}/${e.max}:${e.act === "stagger" ? 1 : 0};`;
  }
  const inChase =
    g.room.id === "shaft" ||
    g.room.id === "bridge" ||
    (g.abyssActive && (g.room.id === "threshold" || g.room.id === "throat" || g.room.id === "bulkhead"));
  const chasePct = inChase ? Math.round(100 * g.chaseProgress) : -1;
  const dockTip = g.room.id === "dock" && !compact && g.x < 1270 ? (g.x < 380 ? 1 : g.x < 765 ? 2 : 3) : 0;
  const touchKey = compact ? `${g.has("Dash") ? 1 : 0}${g.hasClawline ? 1 : 0}${lockKind ? 1 : 0}${soarPct > 0 ? 1 : 0}` : "";
  return (
    `P|${g.hp}/${g.maxHP}|${hpFresh ? tr.hpFrom : -1}|${g.poisoned ? 1 : 0}|` +
    `${Math.floor(g.haki)}|${Math.round((g.haki / g.maxHaki) * 100)}/${g.maxHaki}|${g.crest}|${g.fury}|${hakiQuiet ? 1 : 0}|` +
    `${g.focus > 0 ? Math.round((g.focus / g.healTime) * 100) : 0}|` +
    `${g.hasClawline ? 1 : 0}|${ready ? 1 : 0}|${lockKind}|${soarPct}|${urgent ? 1 : 0}|` +
    `${g.room.id}|${g.room.floor}|${g.objective}|${g.crew.length}|${zoneQuiet ? 1 : 0}|` +
    `${inChase ? (g.abyssActive ? 2 : 1) : 0}:${chasePct}|${bossStr}|${g.card ? g.card.at : 0}|` +
    `${g.depthMeters}|${g.zone.floor >= 8 ? 1 : 0}|` +
    `${g.floorBannerTimer > 0 ? `${g.floorBanner}~${g.floorBannerSub}` : ""}|` +
    `${g.notice > 0 ? g.message : ""}|${g.prompt}|${g.learning ?? ""}|${g.time < g.crestTill ? 1 : 0}|${dockTip}|${touchKey}`
  );
}
type Screen = "title" | "help" | "options" | "restart" | "notes" | Run["panel"];
type OptionsTab = "display" | "assist" | "remap";
type ListenTarget = { kind: "key"; action: KeyAction } | { kind: "pad"; action: PadAction } | null;

function KeyList({ options }: { options: GameOptions }) {
  const rows = controlRows(options);
  return (
    <div className={s.keys}>
      {rows.map((row) => (
        <div key={row.name}>
          <span>{row.name}</span>
          <kbd>{row.key}</kbd>
          <small>{row.pad}</small>
        </div>
      ))}
    </div>
  );
}

/** What he has just gained, and the keys for it. It cannot be dismissed by the press that picked it up. */
function BoonCard({ id, pad, options, close }: { id: string; pad: 0 | 1 | 2; options: GameOptions; close: () => void }) {
  const [ready, setReady] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => afterLandscapeTime(650, () => setReady(true)), []);
  useEffect(() => {
    if (ready) button.current?.focus();
  }, [ready]);
  const boon = boonOf(id);
  if (!boon) return null;
  const Icon = boonIcon[id] ?? Sparkles;
  const Button = boonButton[id];
  return (
    <div className={s.boon}>
      <b className={s.boonKicker}>{id in crests ? "New crest" : "New ability"}</b>
      <span className={s.boonSeal}>
        {id === "Flame" ? <span className={s.vivre} aria-hidden /> : id in crests ? <CrestIcon name={id as Crest} /> : <Icon size={46} />}
      </span>
      <h2>{boon.name}</h2>
      <p>{boon.line}</p>
      <kbd>
        {pad === 2 && Button && <Button size={17} aria-hidden />} {formatBoonHow(id, pad, options)}
      </kbd>
      <button ref={button} className={s.primary} disabled={!ready} onClick={close}>
        Continue
      </button>
    </div>
  );
}
const boonIcon: Record<string, typeof Zap> = { Dash: ChevronsRight, Dive: ArrowDown, Climb: Hand, Stretch: Anchor, Double: ChevronsUp, Soar: ArrowUp, Ivankov: Zap };
/** The picture on the touch button that does it. */
const boonButton: Record<string, typeof Zap> = { Dash: ChevronsRight, Dive: Zap, Climb: ArrowUp, Stretch: Anchor, Double: ArrowUp, Soar: Anchor, Ivankov: Zap };
function CrestIcon({ name }: { name: Crest }) {
  const frame = fruitFrames.indexOf(name);
  const Icon = name === "Flame" ? Flame : Sparkles;
  return (
    <span className={s.fruit} style={{ color: crests[name].color }}>
      {frame >= 0 ? (
        <span aria-hidden className={s.fruitArt} style={{ backgroundPosition: `${(frame % 2) * 100}% ${Math.floor(frame / 2) * 100}%` }} />
      ) : name === "Rubber" ? (
        <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M19 9C19 4 24 1 29 5M18 10C5 4 0 25 12 30C20 34 30 29 31 20C32 11 20 6 15 14C11 22 21 28 24 20Q25 16 20 17" />
        </svg>
      ) : (
        <Icon size={26} />
      )}
    </span>
  );
}
function InkHeart({ fillPct, poisoned }: { fillPct: number; poisoned: boolean }) {
  const clip = Math.max(0, Math.min(100, Math.round((1 - fillPct) * 100)));
  const body = poisoned ? "#8d40bc" : "#d84340";
  const lit = poisoned ? "#c986ed" : "#f48e6e";
  const shade = poisoned ? "#591e7e" : "#93222a";
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {/* Hollow iron-inked vessel */}
      <path
        d="M12.2 21.1 4.1 13.7C1.6 11.2 1.8 6.9 4.5 4.7 6.8 2.9 10.1 3.7 11.9 6.2 13.7 3.5 17.2 2.8 19.6 4.8 22.3 7.1 22.1 11.4 19.5 13.9Z"
        fill="#191324"
        stroke="#0b0712"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M5.4 6.2C6.8 5.1 8.8 5.4 10.2 6.8" fill="none" stroke="#362b47" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M12.1 8.8 10.8 12.1 12.6 14.3 11.7 17.2" fill="none" stroke="#0d0916" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      {/* Flat cel filled heart */}
      {clip < 100 && (
        <g style={{ clipPath: `inset(0 ${clip}% 0 0)` }}>
          <path
            d="M12.2 21.1 4.1 13.7C1.6 11.2 1.8 6.9 4.5 4.7 6.8 2.9 10.1 3.7 11.9 6.2 13.7 3.5 17.2 2.8 19.6 4.8 22.3 7.1 22.1 11.4 19.5 13.9Z"
            fill={body}
          />
          <path d="M19.5 6.4C21 8.5 20.4 11.6 18.2 13.6L12.2 19.3 10.4 17.6C14.1 15.1 17.2 11.1 17.8 6.8Z" fill={shade} />
          <path d="M5.1 6.4C6.6 4.8 8.9 5 10.1 6.5 8.5 6.6 6.8 7.8 6.1 9.6 4.8 8.9 4.4 7.3 5.1 6.4Z" fill={lit} />
          {/* Second cue besides colour: jagged venom thorn slash across poisoned hearts */}
          {poisoned && (
            <path
              d="M7.2 9.4 10.6 11.4 9.5 13.7 14.2 14.8 16.5 10.3"
              fill="none"
              stroke="#f2e6ff"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          <path
            d="M12.2 21.1 4.1 13.7C1.6 11.2 1.8 6.9 4.5 4.7 6.8 2.9 10.1 3.7 11.9 6.2 13.7 3.5 17.2 2.8 19.6 4.8 22.3 7.1 22.1 11.4 19.5 13.9Z"
            fill="none"
            stroke="#0b0712"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}

/** Hand-inked iron plumb-line depth gauge (replaces rectangular web box). */
function DepthPlumb({
  depth,
  depthPct,
  ascending,
  hidden,
  quiet,
}: {
  depth: number;
  depthPct: number;
  ascending: boolean;
  hidden: boolean;
  quiet: boolean;
}) {
  const trackTop = 26;
  const trackH = 114;
  const fillH = Math.max(0, Math.min(trackH, (depthPct / 100) * trackH));
  const markY = trackTop + fillH;
  const fillMain = ascending ? "#d4424b" : "#49b5b0";
  const fillLit = ascending ? "#f28c7d" : "#9ce7e0";
  const markerMain = ascending ? "#e5564d" : "#ecc264";
  const markerLit = ascending ? "#f8b4a8" : "#faeaaf";
  const notches = [0.12, 0.27, 0.44, 0.58, 0.76, 0.89];

  return (
    <div
      className={s.depthGauge}
      hidden={hidden}
      data-ascent={ascending}
      data-quiet={quiet}
      aria-label={`Depth ${depth} meters`}
    >
      <span className={s.depthCap}>0m</span>
      <svg className={s.depthSvg} viewBox="0 0 54 166" aria-hidden="true">
        {/* Top mooring shackle */}
        <path
          d="M21 12 C21 5 33 5 33 12 C33 17 29.8 20.5 27 21.5 C24.2 20.5 21 17 21 12 Z"
          fill="none"
          stroke="#0b0712"
          strokeWidth="5.4"
          strokeLinejoin="round"
        />
        <path
          d="M21 12 C21 5 33 5 33 12 C33 17 29.8 20.5 27 21.5 C24.2 20.5 21 17 21 12 Z"
          fill="none"
          stroke={ascending ? "#c7585d" : "#8b734e"}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Hand-cut wrought-iron sounding channel (uneven silhouette) */}
        <path
          d="M21.4 22.5 32.8 21.8 33.6 58 32.2 104 33.4 142.2 21 143 20.4 98 21.8 54 Z"
          fill="#120d1b"
          stroke="#0b0712"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M22.8 24.4 25.4 24.2 24.9 140.5 22.6 140.8 Z"
          fill="#281f38"
        />
        {/* Uneven forged iron depth ticks along the spine (L/M/S rhythm) */}
        {notches.map((u, idx) => {
          const ny = trackTop + u * trackH;
          const len = idx % 3 === 0 ? 7.5 : idx % 2 === 0 ? 5.2 : 3.6;
          return (
            <g key={idx}>
              <line x1={33} y1={ny} x2={33 + len} y2={ny + (idx % 2 ? 0.6 : -0.5)} stroke="#0b0712" strokeWidth="3" strokeLinecap="round" />
              <line x1={33} y1={ny} x2={33 + len - 0.6} y2={ny + (idx % 2 ? 0.6 : -0.5)} stroke={ascending ? "#c96662" : "#9c8256"} strokeWidth="1.3" strokeLinecap="round" />
            </g>
          );
        })}
        {/* Filled depth band with uneven nib */}
        {fillH > 1 && (
          <g>
            <path
              d={`M23.5 ${trackTop} L30.8 ${trackTop} L30.4 ${markY - 2} L27.6 ${markY + 1.5} L23.4 ${markY - 1} Z`}
              fill={fillMain}
            />
            <path
              d={`M23.5 ${trackTop} L26.2 ${trackTop} L25.9 ${Math.max(trackTop, markY - 1.5)} L23.4 ${Math.max(trackTop, markY - 1.5)} Z`}
              fill={fillLit}
            />
            {/* Second cue besides colour: upward danger chevrons on ascent/chase */}
            {ascending &&
              [0.2, 0.45, 0.7, 0.9].map((u, idx) => {
                const cy = trackTop + u * fillH;
                if (cy < trackTop + 8 || cy > markY - 6) return null;
                return (
                  <path
                    key={idx}
                    d={`M24.2 ${cy + 2.4} L27.1 ${cy - 1.8} L30 ${cy + 2.4}`}
                    fill="none"
                    stroke="#0b0712"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              })}
          </g>
        )}
        {/* Bottom weighted iron plumb-cap */}
        <path
          d="M19.5 141.5 34.8 141 31.2 153.5 27.1 162.5 22.8 153.2 Z"
          fill="#1a1326"
          stroke="#0b0712"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path d="M21.4 143 27 142.8 26.8 158 23.6 152.4 Z" fill="#312645" />
        {/* Forged directional plumb marker (▲ on ascent, ▼ on descent) */}
        <g transform={`translate(27, ${markY})`}>
          {ascending ? (
            <>
              <path d="M0 -9.5 10.2 5.5 0 2.6 -10.2 5.5 Z" fill={markerMain} stroke="#0b0712" strokeWidth="2.6" strokeLinejoin="round" />
              <path d="M0 -7.2 -1 1.4 -7.5 3.6 Z" fill={markerLit} />
            </>
          ) : (
            <>
              <path d="M0 9.5 10.2 -5.5 0 -2.6 -10.2 -5.5 Z" fill={markerMain} stroke="#0b0712" strokeWidth="2.6" strokeLinejoin="round" />
              <path d="M0 7.2 -1 -1.4 -7.5 -3.6 Z" fill={markerLit} />
            </>
          )}
        </g>
      </svg>
      <span className={s.depthCap}>−950</span>
      <strong className={s.depthReadout}>
        {depth === 0 ? "0m" : depth + "m"} {ascending ? "▲" : "▼"}
      </strong>
    </div>
  );
}

const Hud = memo(function Hud({
  g,
  gamepad,
  compact,
  options,
  track,
}: {
  g: Run;
  gamepad: boolean;
  compact: boolean;
  options: GameOptions;
  track: HudTrack;
  rev: number;
}) {
  const bosses = g.enemies.filter((e) => e.boss);
  const ready = g.clawCD <= 0 && g.airClaw && !g.claw;
  const lock = g.hasClawline && ready ? g.clawTarget : null;
  const prompt = g.prompt;
  const depth = g.depthMeters;
  const depthPct = Math.max(0, Math.min(100, (-depth / 950) * 100));
  const ascending = g.zone.floor >= 8;
  // Say where to go once, then give the whole view back to the room
  syncHudTrack(g, track);
  const hpFresh = g.time - track.hpAt < 0.42;
  const inChase =
    g.room.id === "shaft" ||
    g.room.id === "bridge" ||
    (g.abyssActive && (g.room.id === "threshold" || g.room.id === "throat" || g.room.id === "bulkhead"));
  const urgent = Boolean(g.activeArena) || g.abyssActive || g.venomActive || g.sphinxActive;
  // Area plaque leaves after a few seconds so the screen returns to quiet
  const zoneQuiet = g.time - track.headingAt > 4.0;
  const hakiQuiet = !urgent && !g.poisoned && !g.fury && g.focus <= 0 && g.time - track.hakiAt > 3.2;
  const clawQuiet = !urgent && !((Boolean(lock) && ready) || !ready);
  const soarQuiet = !urgent && !(g.soarCharge > 0 || g.soar > 0);
  const k = (id: KeyAction) => formatKeyCode(options.keys[id]);
  const p = (id: PadAction) => formatPadButton(options.pad[id]);
  const useHint = gamepad ? (options.pad.use === 12 ? "↑" : p("use")) : k("use");
  const clawHint = gamepad ? p("claw") : k("claw");
  const soarHint = gamepad ? `↑+${p("claw")}` : `${k("up")}+${k("claw")}`;

  // Nothing over the last scene but the shout that starts it
  if (g.ending > 0) return g.notice > 0 ? <div className={s.toast} role="status">{g.message}</div> : null;
  return (
    <>
      <div className={s.hudLeft}>
        <div className={s.health}>
          <CrestIcon name={g.crest} />
          <div>
            <div className={s.hearts} data-poisoned={g.poisoned} data-low={g.hp > 0 && g.hp <= 1} aria-label={g.hp + " of " + g.maxHP + " health"}>
              {Array.from({ length: g.maxHP }, (_, i) => {
                const fillPct = Math.max(0, Math.min(1, g.hp - i));
                const fx =
                  hpFresh && track.hp < track.hpFrom && i >= g.hp && i < track.hpFrom
                    ? "loss"
                    : hpFresh && track.hp > track.hpFrom && i < g.hp && i >= track.hpFrom
                      ? "gain"
                      : undefined;
                return (
                  <span key={i} data-fx={fx}>
                    <InkHeart fillPct={fillPct} poisoned={g.poisoned} />
                  </span>
                );
              })}
            </div>
            <div className={s.meter} data-kind="haki" data-full={g.haki >= g.maxHaki}>
              <i style={{ width: (g.haki / g.maxHaki) * 100 + "%" }} />
            </div>
            <small className={s.crestTag} data-quiet={hakiQuiet}>
              <span className={s.crestName}>{g.crest}</span>
              <i className={s.crestDot} aria-hidden="true" />
              <span>
                {Math.floor(g.haki)} / {g.maxHaki} Haki{g.fury ? " · Fury " + g.fury : ""}
              </span>
            </small>
            {g.poisoned && (
              <strong className={s.poison}>
                <AlertTriangle size={12} aria-hidden="true" /> Poisoned · Weaker blows
              </strong>
            )}
            {g.focus > 0 && (
              <div className={s.meter} data-kind="focus">
                <i style={{ width: (g.focus / g.healTime) * 100 + "%" }} />
              </div>
            )}
            {(g.hasClawline || g.hasSoar) && (
              <div className={s.abilityChips}>
                {g.hasClawline && (
                  <div
                    className={s.clawChip}
                    data-locked={Boolean(lock) && ready}
                    data-ready={ready}
                    data-quiet={clawQuiet}
                  >
                    <Anchor size={12} />
                    <span>
                      {!ready ? "Clawline" : lock ? `Lock · ${lock.kind}` : "Clawline ready"}
                    </span>
                    <kbd>{clawHint}</kbd>
                  </div>
                )}
                {g.hasSoar && (
                  <div
                    className={s.soarChip}
                    data-active={g.soarCharge > 0 || g.soar > 0}
                    data-soaring={g.soar > 0}
                    data-quiet={soarQuiet}
                  >
                    <i
                      className={s.soarFill}
                      style={{
                        width:
                          (g.soar > 0 ? 100 : Math.min(100, (g.soarCharge / SOAR_CHARGE) * 100)) + "%",
                      }}
                    />
                    <ArrowUp size={12} />
                    <span>
                      {g.soar > 0
                        ? "Silk Soar · Launch"
                        : g.soarCharge > 0
                          ? "Silk Soar · Charging"
                          : "Silk Soar"}
                    </span>
                    <kbd>{soarHint}</kbd>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div className={s.zone} data-quiet={zoneQuiet}>
          <b>
            {g.room.floor >= 8 ? "Red Alert" : "Level " + floorNumber[g.room.floor]} · {g.crew.length}/6
            crew
          </b>
          <h3>{g.room.name}</h3>
          <small>{g.objective}</small>
        </div>
        {inChase && (
          <div className={s.chaseWrap} data-abyss={g.abyssActive ? "true" : undefined}>
            <span className={s.chaseLabel}>{g.abyssActive ? "▲ Escape the Abyss" : "▲ Escape"}</span>
            <div
              className={s.chase}
              data-abyss={g.abyssActive ? "true" : undefined}
              role="progressbar"
              aria-label={g.abyssActive ? "Escape the Abyss progress" : "Escape progress"}
              aria-valuenow={Math.round(100 * g.chaseProgress)}
            >
              {[0, 1, 2, 3].map((i) => (
                <span key={i}>
                  <i
                    style={{ width: Math.min(100, Math.max(0, 400 * g.chaseProgress - i * 100)) + "%" }}
                  />
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      {bosses.length > 0 && (
        <div className={s.boss}>
          {bosses.map((e) => (
            <div key={e.id} data-open={e.act === "stagger"}>
              <div className={s.bossTitle}>
                <span>{BOSS_NAMES[e.kind] ?? e.kind}</span>
                {e.act === "stagger" && <b className={s.staggerTag}>◆ Open</b>}
              </div>
              <div className={s.meter} role="meter" aria-label={`${BOSS_NAMES[e.kind] ?? e.kind} health`} aria-valuenow={Math.max(0, Math.round((100 * e.hp) / e.max))}>
                <em style={{ width: Math.max(0, (100 * e.hp) / e.max) + "%" }} />
                <i style={{ width: Math.max(0, (100 * e.hp) / e.max) + "%" }} />
              </div>
            </div>
          ))}
        </div>
      )}
      {g.card && (
        <div className={s.card} data-right={g.card.right} key={g.card.at} role="status">
          <small>{g.card.title}</small>
          <strong>{g.card.name}</strong>
        </div>
      )}
      <DepthPlumb
        depth={depth}
        depthPct={depthPct}
        ascending={ascending}
        hidden={bosses.length > 0}
        quiet={g.floorBannerTimer <= 0 && !urgent}
      />
      {g.floorBannerTimer > 0 && (
        <div className={s.floorBanner} data-ascent={ascending} role="status">
          <b>{g.floorBannerSub}</b>
          <strong>{g.floorBanner}</strong>
        </div>
      )}
      {g.notice > 0 && !prompt && (
        <div className={s.toast} data-boss={bosses.length > 0} data-card={Boolean(g.card)} role="status">
          {g.message}
        </div>
      )}
      {prompt && (
        <div className={s.prompt}>
          {!prompt.startsWith("Requires") &&
            !prompt.startsWith("Jump") &&
            !prompt.startsWith("Locked") &&
            !prompt.startsWith("Silk Soar") && (
              <kbd>{compact ? <Hand size={14} aria-label="Interact" /> : useHint}</kbd>
            )}{" "}
          {prompt}
        </div>
      )}
      {g.learning && !prompt && !g.notice && boonOf(g.learning) && (
        <div className={s.newMove}>
          New move · {boonOf(g.learning)!.name} <kbd>{formatBoonHow(g.learning, gamepad ? 1 : compact ? 2 : 0, options)}</kbd>
        </div>
      )}
      {!g.learning && !prompt && !g.notice && g.time < g.crestTill && <div className={s.prompt}>Equip your new crest at a snail</div>}
      {g.room.id === "dock" && !compact && !g.notice && !prompt && !g.learning && g.x < 1270 && (
        <div className={s.tips}>
          {g.x < 380 ? (
            <><kbd>{gamepad ? "Stick" : `${k("left")} ${k("right")}`}</kbd> Move</>
          ) : g.x < 765 ? (
            <><kbd>{gamepad ? p("jump") : k("jump")}</kbd> Hold for a higher jump</>
          ) : (
            <><kbd>{gamepad ? p("hit") : k("hit")}</kbd> Strike　 <kbd>{gamepad ? p("parry") : k("parry")}</kbd> Parry</>
          )}
        </div>
      )}
    </>
  );
});

/** Stepped inked bar control (works cleanly by keyboard, gamepad, mouse and touch). */
function StepControl({
  label,
  hint,
  valueText,
  pct,
  canDec,
  canInc,
  onDec,
  onInc,
}: {
  label: string;
  hint?: string;
  valueText: string;
  pct: number;
  canDec: boolean;
  canInc: boolean;
  onDec: () => void;
  onInc: () => void;
}) {
  return (
    <div className={s.optRow}>
      <div className={s.optInfo}>
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </div>
      <div className={s.optStepper}>
        <button
          type="button"
          className={s.stepBtn}
          disabled={!canDec}
          aria-label={`Decrease ${label}`}
          onClick={onDec}
        >
          −
        </button>
        <div className={s.stepBar} aria-hidden="true">
          <i style={{ width: Math.max(0, Math.min(100, pct)) + "%" }} />
        </div>
        <span className={s.stepVal}>{valueText}</span>
        <button
          type="button"
          className={s.stepBtn}
          disabled={!canInc}
          aria-label={`Increase ${label}`}
          onClick={onInc}
        >
          +
        </button>
      </div>
    </div>
  );
}

/** Hand-inked options sheet for display/audio, assist, and keyboard/gamepad remapping. */
function OptionsPanel({
  options,
  tab,
  setTab,
  listening,
  setListening,
  onUpdate,
  onOpenControls,
  onBack,
}: {
  options: GameOptions;
  tab: OptionsTab;
  setTab: (t: OptionsTab) => void;
  listening: ListenTarget;
  setListening: (t: ListenTarget) => void;
  onUpdate: (fn: (prev: GameOptions) => GameOptions) => void;
  onOpenControls: () => void;
  onBack: () => void;
}) {
  const keyConflicts = findKeyConflicts(options.keys);
  const padConflicts = findPadConflicts(options.pad);
  const conflictTotals = countConflicts(options);
  const totalConflicts = conflictTotals.keys + conflictTotals.pad;
  const assistOn = isAssistActive(options.assist);

  const cyclePadButton = (action: PadAction, dir: -1 | 1) => {
    onUpdate((prev) => ({
      ...prev,
      pad: { ...prev.pad, [action]: (prev.pad[action] + dir + 16) % 16 },
    }));
  };

  const stepNum = (val: number, delta: number, lo: number, hi: number) =>
    Number(Math.max(lo, Math.min(hi, Math.round((val + delta) * 100) / 100)).toFixed(2));

  const graceOptions = [
    { val: 1, label: "Standard" },
    { val: 1.5, label: "1.5×" },
    { val: 2, label: "2×" },
  ] as const;
  const chaseOptions = [
    { val: 1, label: "Standard" },
    { val: 0.8, label: "80%" },
    { val: 0.65, label: "65%" },
  ] as const;
  const reduceOptions: readonly { val: ReduceMode; label: string }[] = [
    { val: "system", label: "System" },
    { val: "on", label: "On" },
    { val: "off", label: "Off" },
  ];

  return (
    <div className={s.optionsWrap}>
      <b>Impel Down · Options</b>
      <h2>Settings</h2>
      <div className={s.optTabs} role="tablist" aria-label="Options sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "display"}
          data-active={tab === "display"}
          onClick={() => {
            setListening(null);
            setTab("display");
          }}
        >
          Display & Audio
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "assist"}
          data-active={tab === "assist"}
          onClick={() => {
            setListening(null);
            setTab("assist");
          }}
        >
          Assist {assistOn && <em className={s.tabTag}>On</em>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "remap"}
          data-active={tab === "remap"}
          onClick={() => {
            setListening(null);
            setTab("remap");
          }}
        >
          Controls {totalConflicts > 0 && <em className={s.tabWarn}>⚠ {totalConflicts}</em>}
        </button>
      </div>

      {tab === "display" && (
        <div className={s.optList} role="tabpanel" aria-label="Display and audio">
          <div className={s.optRow}>
            <div className={s.optInfo}>
              <strong>Reduced motion</strong>
              <small>Quiets screen drift, pulse animations, and rumble</small>
            </div>
            <div className={s.optSeg} role="group" aria-label="Reduced motion">
              {reduceOptions.map((item) => (
                <button
                  key={item.val}
                  type="button"
                  aria-pressed={options.reduceMotion === item.val}
                  data-chosen={options.reduceMotion === item.val}
                  onClick={() => onUpdate((p) => ({ ...p, reduceMotion: item.val }))}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <StepControl
            label="Screen shake"
            hint="Camera impact jolt and controller rumble"
            valueText={`${Math.round(options.shake * 100)}%`}
            pct={options.shake * 100}
            canDec={options.shake > 0}
            canInc={options.shake < 1}
            onDec={() => onUpdate((p) => ({ ...p, shake: stepNum(p.shake, -0.25, 0, 1) }))}
            onInc={() => onUpdate((p) => ({ ...p, shake: stepNum(p.shake, 0.25, 0, 1) }))}
          />
          <StepControl
            label="Flash strength"
            hint="Hit-flash contrast, sirens, and telegraph glints"
            valueText={`${Math.round(options.flash * 100)}%`}
            pct={options.flash * 100}
            canDec={options.flash > 0}
            canInc={options.flash < 1}
            onDec={() => onUpdate((p) => ({ ...p, flash: stepNum(p.flash, -0.25, 0, 1) }))}
            onInc={() => onUpdate((p) => ({ ...p, flash: stepNum(p.flash, 0.25, 0, 1) }))}
          />
          <StepControl
            label="Music volume"
            hint="Score, keeper themes, and room ambience"
            valueText={`${Math.round(options.music * 100)}%`}
            pct={options.music * 100}
            canDec={options.music > 0}
            canInc={options.music < 1}
            onDec={() => onUpdate((p) => ({ ...p, music: stepNum(p.music, -0.1, 0, 1) }))}
            onInc={() => onUpdate((p) => ({ ...p, music: stepNum(p.music, 0.1, 0, 1) }))}
          />
          <StepControl
            label="Effects volume"
            hint="Strikes, footsteps, voices, and alarms"
            valueText={`${Math.round(options.sfx * 100)}%`}
            pct={options.sfx * 100}
            canDec={options.sfx > 0}
            canInc={options.sfx < 1}
            onDec={() => onUpdate((p) => ({ ...p, sfx: stepNum(p.sfx, -0.1, 0, 1) }))}
            onInc={() => onUpdate((p) => ({ ...p, sfx: stepNum(p.sfx, 0.1, 0, 1) }))}
          />
          <div className={s.optRow}>
            <div className={s.optInfo}>
              <strong>Danger shape cues</strong>
              <small>Pair shapes with colour on attacks, locks, and gauges</small>
            </div>
            <div className={s.optSeg} role="group" aria-label="Danger shape cues">
              <button
                type="button"
                aria-pressed={options.dangerCues}
                data-chosen={options.dangerCues}
                onClick={() => onUpdate((p) => ({ ...p, dangerCues: true }))}
              >
                On
              </button>
              <button
                type="button"
                aria-pressed={!options.dangerCues}
                data-chosen={!options.dangerCues}
                onClick={() => onUpdate((p) => ({ ...p, dangerCues: false }))}
              >
                Off
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "assist" && (
        <div className={s.optList} role="tabpanel" aria-label="Assist options">
          <p className={s.optNote}>
            Tailor the pace and margin to suit your run. Every option starts off and can be adjusted at any time.
          </p>
          <StepControl
            label="Game speed"
            hint="Slows movement, fights, and timing together (70–100%)"
            valueText={`${Math.round(options.assist.speed * 100)}%`}
            pct={((options.assist.speed - 0.7) / 0.3) * 100}
            canDec={options.assist.speed > 0.7}
            canInc={options.assist.speed < 1}
            onDec={() =>
              onUpdate((p) => ({
                ...p,
                assist: { ...p.assist, speed: stepNum(p.assist.speed, -0.05, 0.7, 1) },
              }))
            }
            onInc={() =>
              onUpdate((p) => ({
                ...p,
                assist: { ...p.assist, speed: stepNum(p.assist.speed, 0.05, 0.7, 1) },
              }))
            }
          />
          <StepControl
            label="Extra hearts"
            hint="Adds extra heart vessels to your maximum health"
            valueText={options.assist.extraHearts === 0 ? "Off" : `+${options.assist.extraHearts}`}
            pct={(options.assist.extraHearts / 4) * 100}
            canDec={options.assist.extraHearts > 0}
            canInc={options.assist.extraHearts < 4}
            onDec={() =>
              onUpdate((p) => ({
                ...p,
                assist: { ...p.assist, extraHearts: Math.max(0, p.assist.extraHearts - 1) },
              }))
            }
            onInc={() =>
              onUpdate((p) => ({
                ...p,
                assist: { ...p.assist, extraHearts: Math.min(4, p.assist.extraHearts + 1) },
              }))
            }
          />
          <div className={s.optRow}>
            <div className={s.optInfo}>
              <strong>Grace after a hit</strong>
              <small>Extends recovery time after taking damage</small>
            </div>
            <div className={s.optSeg} role="group" aria-label="Grace after a hit">
              {graceOptions.map((item) => (
                <button
                  key={item.val}
                  type="button"
                  aria-pressed={options.assist.graceScale === item.val}
                  data-chosen={options.assist.graceScale === item.val}
                  onClick={() =>
                    onUpdate((p) => ({ ...p, assist: { ...p.assist, graceScale: item.val } }))
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className={s.optRow}>
            <div className={s.optInfo}>
              <strong>Chase pace</strong>
              <small>Gives extra breathing room in the Sphinx, Venom, and Abyss climbs</small>
            </div>
            <div className={s.optSeg} role="group" aria-label="Chase pace">
              {chaseOptions.map((item) => (
                <button
                  key={item.val}
                  type="button"
                  aria-pressed={options.assist.chaseScale === item.val}
                  data-chosen={options.assist.chaseScale === item.val}
                  onClick={() =>
                    onUpdate((p) => ({ ...p, assist: { ...p.assist, chaseScale: item.val } }))
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className={s.optSubActions}>
            <button
              type="button"
              className={s.secondary}
              disabled={!assistOn}
              onClick={() => onUpdate((p) => ({ ...p, assist: { ...DEFAULT_ASSIST } }))}
            >
              <RotateCcw size={15} aria-hidden="true" /> Reset assist
            </button>
          </div>
        </div>
      )}

      {tab === "remap" && (
        <div className={s.optList} role="tabpanel" aria-label="Remap controls">
          {totalConflicts > 0 && (
            <div className={s.conflictBanner} role="alert">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>
                Binding conflict detected ({conflictTotals.keys > 0 ? `${conflictTotals.keys} keyboard` : ""}
                {conflictTotals.keys > 0 && conflictTotals.pad > 0 ? " · " : ""}
                {conflictTotals.pad > 0 ? `${conflictTotals.pad} gamepad` : ""}). Rebind or reset.
              </span>
            </div>
          )}
          {listening && (
            <div className={s.listenBanner} role="status" aria-live="polite">
              <span>
                {listening.kind === "key"
                  ? `Press any key for ${ACTION_LABELS[listening.action]} (Esc cancels)`
                  : `Press any gamepad button for ${ACTION_LABELS[listening.action]}`}
              </span>
              <button type="button" className={s.stepBtn} onClick={() => setListening(null)}>
                Cancel
              </button>
            </div>
          )}
          <div className={s.optSubActions}>
            <button
              type="button"
              className={s.secondary}
              onClick={() => {
                setListening(null);
                onUpdate((p) => ({ ...p, keys: { ...DEFAULT_KEYS } }));
              }}
            >
              <RotateCcw size={15} aria-hidden="true" /> Reset keys
            </button>
            <button
              type="button"
              className={s.secondary}
              onClick={() => {
                setListening(null);
                onUpdate((p) => ({ ...p, pad: { ...DEFAULT_PAD } }));
              }}
            >
              <RotateCcw size={15} aria-hidden="true" /> Reset gamepad
            </button>
            <button
              type="button"
              className={s.secondary}
              onClick={() => {
                setListening(null);
                onOpenControls();
              }}
            >
              Controls guide
            </button>
          </div>
          <div className={s.remapHead}>
            <span>Action</span>
            <span>Keyboard</span>
            <span>Gamepad</span>
          </div>
          <div className={s.remapRows}>
            {KEY_ACTIONS.map(({ id, label, pad }) => {
              const kClash = keyConflicts[id];
              const pClash = pad ? padConflicts[pad] : [];
              const listeningKey = listening?.kind === "key" && listening.action === id;
              const listeningPad = Boolean(pad && listening?.kind === "pad" && listening.action === pad);
              return (
                <div
                  key={id}
                  className={s.remapRow}
                  data-conflict={kClash.length > 0 || pClash.length > 0 || undefined}
                >
                  <div className={s.remapName}>
                    <span>{label}</span>
                    {kClash.length > 0 && (
                      <small className={s.conflictTag}>
                        <AlertTriangle size={11} aria-hidden="true" /> Key clash: {kClash.map((c) => ACTION_LABELS[c]).join(", ")}
                      </small>
                    )}
                    {pClash.length > 0 && (
                      <small className={s.conflictTag}>
                        <AlertTriangle size={11} aria-hidden="true" /> Pad clash: {pClash.map((c) => ACTION_LABELS[c]).join(", ")}
                      </small>
                    )}
                  </div>
                  <button
                    type="button"
                    className={s.bindBtn}
                    data-listening={listeningKey || undefined}
                    data-conflict={kClash.length > 0 || undefined}
                    aria-label={`Rebind keyboard ${label}, currently ${formatKeyCode(options.keys[id])}`}
                    onClick={() => setListening(listeningKey ? null : { kind: "key", action: id })}
                  >
                    <kbd>{listeningKey ? "Press…" : formatKeyCode(options.keys[id])}</kbd>
                  </button>
                  <div className={s.padCell}>
                    {pad ? (
                      <>
                        <button
                          type="button"
                          className={s.bindBtn}
                          data-listening={listeningPad || undefined}
                          data-conflict={pClash.length > 0 || undefined}
                          aria-label={`Rebind gamepad ${label}, currently ${formatPadButton(options.pad[pad])}`}
                          onClick={() => setListening(listeningPad ? null : { kind: "pad", action: pad })}
                        >
                          <kbd>{listeningPad ? "Press…" : formatPadButton(options.pad[pad])}</kbd>
                        </button>
                        <button
                          type="button"
                          className={s.miniCycle}
                          aria-label={`Next gamepad button for ${label}`}
                          title="Cycle button"
                          onClick={() => cyclePadButton(pad, 1)}
                        >
                          ›
                        </button>
                      </>
                    ) : (
                      <span className={s.padFixed}>Stick</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className={s.optFoot}>
        <button
          type="button"
          className={s.secondary}
          onClick={() => {
            setListening(null);
            onUpdate(() => defaultOptions());
          }}
        >
          Reset all
        </button>
        <button type="button" className={s.primary} autoFocus onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}

const LAB = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ESCAPE_LAB === "1";
const lab: { run?: Run; hold?: boolean } = {};
if (LAB && typeof window !== "undefined")
  (window as unknown as { __escape: typeof lab }).__escape = lab;

export default function Campaign() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLElement>(null);
  const game = useRef<Run | null>(null);
  const [screen, setScreen] = useState<Screen>("title");
  const current = useRef<Screen>("title");
  const [saved, setSaved] = useState<Save | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [muted, setMuted] = useState(false);
  const silent = useRef(false);
  const [gamepad, setGamepad] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(false);
  const [compact, setCompact] = useState(false);
  const [systemReduce, setSystemReduce] = useState(false);
  const [options, setOptions] = useState<GameOptions>(() => defaultOptions());
  const optionsRef = useRef<GameOptions>(options);
  const [optionsTab, setOptionsTab] = useState<OptionsTab>("display");
  const [listening, setListening] = useState<ListenTarget>(null);
  const listeningRef = useRef<ListenTarget>(null);
  const [hudRev, refresh] = useState(0);
  const down = useRef(new Set<string>()),
    taps = useRef(new Set<string>());
  const touchPad = useRef(new TouchTracker());
  const taleTouch = useRef(false);
  const steerEl = useRef<HTMLDivElement>(null);
  const hudTrack = useRef<HudTrack>(createHudTrack());
  const lastHudKey = useRef("");
  const miniMapTick = useRef<((ms: number) => void) | null>(null);
  const showMiniMapRef = useRef(showMiniMap);
  showMiniMapRef.current = showMiniMap;
  const bank = useRef<ReturnType<typeof soundBank> | null>(null);
  const score = useRef<ReturnType<typeof ambience> | null>(null);
  const combat = useRef<ReturnType<typeof combatAudio> | null>(null);
  const musicBus = useRef<GainNode | null>(null);
  const sfxBus = useRef<GainNode | null>(null);
  const redraw = useRef<(() => void) | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const voicePlay = useRef<Play | null>(null);
  const masterVol = useRef<GainNode | null>(null);

  function setListen(next: ListenTarget) {
    listeningRef.current = next;
    setListening(next);
  }

  function applyAudioGains(opts: GameOptions) {
    const now = audio.current?.currentTime;
    if (now === undefined) return;
    musicBus.current?.gain.setTargetAtTime(opts.music, now, 0.02);
    sfxBus.current?.gain.setTargetAtTime(opts.sfx, now, 0.02);
    masterVol.current?.gain.setTargetAtTime(silent.current ? 0.0001 : 1, now, 0.015);
  }

  function updateOptions(fn: (prev: GameOptions) => GameOptions) {
    const next = fn(optionsRef.current);
    optionsRef.current = next;
    setOptions(next);
    if (!saveOptions(next)) setUnavailable(true);
    game.current?.setAssist(next.assist);
    applyAudioGains(next);
    music();
    redraw.current?.();
  }
  function uiSound(name: "ui:tick" | "ui:confirm" | "ui:equip", crest?: Crest) {
    if (upright() || silent.current || !voicePlay.current) return;
    voicePlay.current(name, crest ? { crest } : undefined);
  }
  function syncSteerDom() {
    const pad = steerEl.current;
    if (!pad) return;
    for (const [way] of ways) {
      pad.querySelector(`[data-way="${way}"]`)?.setAttribute("data-on", String(touchPad.current.steerWays.has(way)));
    }
  }
  function clearTouch() {
    touchPad.current.clear();
    taleTouch.current = false;
    syncSteerDom();
  }
  // A turn or tab switch can leave Safari waiting for another user gesture.
  function resumeAudio() {
    const ctx = audio.current;
    if (ctx && ctx.state !== "running" && !silent.current && !document.hidden && !upright()) void ctx.resume();
  }
  function show(next: Screen) {
    const from = current.current;
    current.current = next;
    setScreen(next);
    setListen(null);
    // Keyboard holds survive menus, but touch controls unmount off-play so touch pointers always release cleanly.
    if (next !== "play") clearTouch();
    if (next !== "play" && next !== "chart" && next !== "cell" && next !== "boon") down.current.clear();
    taps.current.clear();
    if (next !== "play") combat.current?.silenceLoops();
    if (from !== next && (next === "chart" || next === "cell" || next === "help" || next === "options" || next === "notes")) uiSound("ui:confirm");
    if (game.current && next !== "help" && next !== "options" && next !== "notes" && next !== "title" && next !== "restart")
      game.current.panel = next;
    // Only reading the card puts it away. A map opened while he is still holding it up does not
    if (next === "play" && from === "boon") game.current?.closeBoon();
    if (next === "play") {
      lastHudKey.current = "";
      resumeAudio();
    }
    music();
  }
  const openChart = useCallback(() => show("chart"), []);
  /** The score follows the room, swells for fights & chases in layers, and rests with the menus. */
  function music() {
    const g = game.current;
    const opts = optionsRef.current;
    if (!g) return score.current?.({ biome: "dock", danger: 0, playing: false });
    const escape = g.abyssActive ? "abyss" : g.venomActive ? "venom" : g.sphinxActive ? "sphinx" : undefined;
    const lead =
      escape === "abyss"
        ? g.abyssY - g.y
        : escape === "venom"
          ? g.venomY - g.y
          : escape === "sphinx"
            ? trailOf(g.x, g.y) - g.sphinxS
            : 999;
    const threatProx = escape ? Math.max(0, Math.min(1, 1 - lead / 420)) : 0;
    const keeper = g.enemies.find((e) => e.boss && e.arenaId);
    score.current?.({
      biome: g.zone.biome,
      boss: keeper?.kind,
      phase: keeper?.phase,
      escape,
      progress: escape ? g.chaseProgress : 0,
      threatProx,
      respite: g.respite > 0,
      stagger: keeper?.act === "stagger",
      hush: keeper?.act === "dying",
      low: g.hp > 0 && g.hp <= 1,
      talk: Boolean(g.tale),
      slowmo: g.slowmo > 0,
      danger: escape || g.enemies.some((e) => e.boss && e.arenaId) ? 2 : g.activeArena ? 1 : 0,
      playing: current.current === "play" && !silent.current && opts.music > 0,
    });
  }
  function playSound() {
    if (upright()) return;
    try {
      if (!audio.current) {
        const ctx = new AudioContext();
        audio.current = ctx;
        // Shared master bus: mixer -> gentle limiter -> soft ceiling (<-1 dBFS) -> mute/volume -> destination
        const busIn = ctx.createGain();
        const masterComp = ctx.createDynamicsCompressor();
        masterComp.threshold.value = -10;
        masterComp.knee.value = 6;
        masterComp.ratio.value = 8;
        masterComp.attack.value = 0.002;
        masterComp.release.value = 0.1;
        const ceiling = makeMasterCeiling(ctx, 0.87);
        const vol = ctx.createGain();
        vol.gain.value = silent.current ? 0.0001 : 1;
        busIn.connect(masterComp).connect(ceiling).connect(vol).connect(ctx.destination);
        masterVol.current = vol;

        // Music and effects have their own volume in the options
        const mBus = ctx.createGain(), sBus = ctx.createGain();
        mBus.gain.value = optionsRef.current.music;
        sBus.gain.value = optionsRef.current.sfx;
        mBus.connect(busIn);
        sBus.connect(busIn);
        musicBus.current = mBus;
        sfxBus.current = sBus;

        score.current = ambience(ctx, mBus, sBus);
        const duckScore = (depth: number, hold: number, rel: number) => score.current?.duck(depth, hold, rel);
        bank.current = soundBank(ctx, sBus, duckScore);
        voicePlay.current = voices(ctx, sBus, duckScore);
        combat.current = combatAudio(voicePlay.current);
      }
      if (!silent.current) void audio.current.resume();
    } catch {}
  }
  function start(save?: Save | null) {
    if (upright()) return;
    playSound();
    const g = new Run(save);
    g.setAssist(optionsRef.current.assist);
    let lastPogoTick = -1;
    let lastSlamTick = -1;
    g.cue = (cue, step) => {
      const opts = optionsRef.current;
      const reduced = effectiveReduce(opts.reduceMotion, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      const buzz = (ms: number, heavy: number, light: number) => rumble(ms, heavy * opts.shake, light * opts.shake);
      // Contextual gamepad rumble (debounced, suppressed on boss-death sparkles, gentle on cutscene cuts)
      if (!reduced && opts.shake > 0) {
        if (cue === "hit") {
          const hitFoe = g.enemies.find((e) => e.hitAt === g.time);
          const bossDying = !hitFoe && g.enemies.some((e) => e.boss && e.act === "dying");
          if (!bossDying) {
            if (g.flurry > 0) buzz(25, 0.1, 0.18);
            else if (g.strong || (hitFoe && hitFoe.hp <= 0)) buzz(85, 0.62, 0.52);
            else buzz(38, 0.22, 0.34);
          }
        } else if (cue === "land") {
          if ((step ?? 0) >= 0.95) buzz(90, 0.52, 0.28);
        } else if (cue === "slam") {
          if (lastSlamTick !== g.tickCount) {
            if (g.tale) buzz(75, 0.22, 0.1);
            else buzz(210, 0.95, 0.55);
          }
        } else {
          const thump = THUMP[cue];
          if (thump) buzz(...thump);
        }
      }
      if (cue === "pogoHit") lastPogoTick = g.tickCount;
      if (cue === "slam") {
        if (lastSlamTick === g.tickCount) return;
        lastSlamTick = g.tickCount;
      }
      if (silent.current || opts.sfx <= 0) return;
      if ((cue === "land" || cue === "step") && score.current)
        return score.current.footstep(g.footfalls.material, cue === "land", step ?? 1);
      // Merge pogo material collision: suppress redundant same-tick clink/crystal right after pogoHit
      if ((cue === "clink" || cue === "crystal") && lastPogoTick === g.tickCount) return;
      if (combat.current?.cue(cue, g)) return;
      const activeBoss = g.enemies.find((e) => e.boss && e.arenaId) ?? g.enemies.find((e) => e.boss);
      bank.current?.(
        cue as Parameters<NonNullable<typeof bank.current>>[0],
        g.crest === "Ice" || g.crest === "Flame"
          ? g.crest
          : g.crest === "Light"
            ? "Lightning"
            : "Rubber",
        bossIdOf(activeBoss?.kind),
        step,
      );
    };
    g.persist = (data) => {
      if (!data) {
        try {
          const next = nextBestSeconds(localStorage.getItem("arcade:escape:campaign-best"), g.seconds);
          if (next !== null) localStorage.setItem("arcade:escape:campaign-best", String(next));
        } catch {
          setUnavailable(true);
        }
      }
      setSaved(data);
      try {
        if (data) localStorage.setItem(SAVE, JSON.stringify(data));
        else localStorage.removeItem(SAVE);
      } catch {
        setUnavailable(true);
      }
    };
    g.tellStories();
    g.taleCalm = effectiveReduce(optionsRef.current.reduceMotion, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    game.current = g;
    hudTrack.current = createHudTrack();
    lastHudKey.current = "";
    // Lets the playtest rig hold the clock and look at single ticks. Never in a normal build.
    if (LAB) lab.run = g;
    g.persist(g.save());
    show("play");
  }
  function steerAt(e: PointerEvent<HTMLDivElement>, phase: "down" | "move" | "up") {
    const pad = e.currentTarget;
    if (phase === "up") {
      if (touchPad.current.steerUp(e.pointerId)) syncSteerDom();
      return;
    }
    const box = pad.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const nx = ((e.clientX - box.left) / box.width) * 2 - 1;
    const ny = ((e.clientY - box.top) / box.height) * 2 - 1;
    const newly = phase === "down" ? touchPad.current.steerDown(e.pointerId, nx, ny) : touchPad.current.steerMove(e.pointerId, nx, ny);
    for (const way of newly) taps.current.add(way);
    syncSteerDom();
  }
  useEffect(() => {
    if (screen !== "play") clearTouch();
    if (screen === "play" || screen === "boon") return;
    const el = root.current;
    if (!el) return;
    const target =
      screen === "title"
        ? el.querySelector<HTMLElement>("header ~ section [data-actions] button")
        : el.querySelector<HTMLElement>("[role=dialog] button[data-main]:not(:disabled), [role=dialog] button[data-chosen='true']:not(:disabled), [role=dialog] button:not(:disabled)");
    target?.focus();
  }, [screen]);
  useEffect(() => {
    try {
      setSaved(readSave(localStorage.getItem(SAVE)));
      const loaded = loadOptions();
      optionsRef.current = loaded;
      setOptions(loaded);
    } catch {
      setUnavailable(true);
    }
    const surface = canvas.current!,
      c = surface.getContext("2d")!;
    const art = loadArt(),
      tracker = new RemappedGamepad(),
      scale = new AdaptiveScale();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateReduce = () => setSystemReduce(reduce.matches);
    updateReduce();
    reduce.addEventListener("change", updateReduce);
    const small = window.matchMedia("(pointer: coarse), (max-width: 760px)");
    const updateLayout = () => { if (!upright()) setCompact(small.matches); };
    updateLayout();
    small.addEventListener("change", updateLayout);
    const keys = down.current,
      pressed = taps.current;
    function back() {
      if (listeningRef.current) {
        setListen(null);
        return;
      }
      const sc = current.current;
      // A scene is only left on purpose, by holding
      if (sc === "play" && (game.current?.tale || game.current?.dying)) return;
      else if (sc === "play") show("chart");
      else if (sc === "cell" || sc === "chart" || sc === "boon") show("play");
      else if (sc === "notes") show("chart");
      else if (sc === "help" || sc === "options") show(game.current ? "chart" : "title");
      else if (sc === "restart") show("title");
    }
    function menu(delta: number, select = false) {
      const optionsEl = Array.from(
        root.current!.querySelectorAll<HTMLElement>(
          current.current === "title"
            ? "header ~ section [data-actions] button"
            : "[role=dialog] button:not(:disabled)",
        ),
      );
      if (!optionsEl.length) return;
      const index = optionsEl.findIndex((el) => el === document.activeElement);
      const target = optionsEl[index < 0 ? 0 : (index + delta + optionsEl.length) % optionsEl.length];
      target?.focus();
      target?.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (delta !== 0) uiSound("ui:tick");
      if (select) {
        uiSound("ui:confirm");
        target?.click();
      }
    }
    function key(ev: KeyboardEvent) {
      const code = ev.code;
      const lookup = buildKeyLookup(optionsRef.current.keys);
      const actions = lookup.get(code) ?? [];
      if (ev.type === "keyup") {
        for (const a of actions) keys.delete(a);
        if (code === "Escape") keys.delete("jump");
        return;
      }
      if (upright() || ev.metaKey || ev.altKey || ev.ctrlKey) return;
      resumeAudio();
      // Capture key press while remapping before any menu or pause shortcut runs
      if (listeningRef.current?.kind === "key") {
        ev.preventDefault();
        if (ev.repeat) return;
        const target = listeningRef.current.action;
        if (code === "Escape") {
          setListen(null);
          return;
        }
        if (/^[A-Za-z0-9]{1,24}$/.test(code)) {
          updateOptions((prev) => ({
            ...prev,
            keys: { ...prev.keys, [target]: code },
          }));
          setListen(null);
        }
        return;
      }
      if (code === "Escape" && current.current === "play" && game.current?.tale) {
        if (!ev.repeat) { keys.add("jump"); pressed.add("jump"); }
        ev.preventDefault();
        return;
      }
      if (code === "Escape" || actions.includes("pause")) {
        if (!ev.repeat) back();
        ev.preventDefault();
        return;
      }
      if (actions.includes("minimap") && current.current === "play") {
        if (!ev.repeat && !small.matches) {
          setShowMiniMap((v) => !v);
          uiSound("ui:tick");
        }
        ev.preventDefault();
        return;
      }
      if (current.current !== "play") {
        if (ev.repeat && (code === "Enter" || code === "Space")) {
          ev.preventDefault();
          return;
        }
        if (code.startsWith("Arrow")) {
          ev.preventDefault();
          menu(code === "ArrowLeft" || code === "ArrowUp" ? -1 : 1);
        } else if (
          (code === "Enter" || code === "Space") &&
          !ev.repeat &&
          document.activeElement === document.body
        ) {
          ev.preventDefault();
          menu(0, true);
        }
        return;
      }
      if (!actions.length) return;
      ev.preventDefault();
      if (!ev.repeat) {
        for (const a of actions) {
          keys.add(a);
          pressed.add(a);
        }
        setGamepad(false);
      }
    }
    let last = 0,
      acc = 0,
      frame = 0,
      stamp = 0,
      request = 0;
    function livePlay() {
      const g = game.current;
      return current.current === "play" && !g?.tale && !g?.dying && !(upright() && (g?.ending || g?.claiming));
    }
    function blur() {
      if (livePlay()) back();
      keys.clear();
      pressed.clear();
      clearTouch();
      combat.current?.silenceLoops();
      last = 0;
      acc = 0;
      scale.resetWindow();
    }
    function visibility() {
      if (document.hidden || upright()) {
        if (request) (cancelAnimationFrame(request), (request = 0));
        last = 0;
        acc = 0;
        scale.resetWindow();
        keys.clear();
        pressed.clear();
        clearTouch();
        combat.current?.silenceLoops();
        score.current?.({ biome: game.current?.zone.biome ?? "dock", danger: 0, playing: false });
        void audio.current?.suspend();
        if (livePlay()) show("chart");
      } else {
        last = 0;
        acc = 0;
        scale.resetWindow();
        // Menus have sounds too
        if (!silent.current) void audio.current?.resume();
        if (!silent.current && current.current === "play") music();
        if (!request) request = requestAnimationFrame(loop);
      }
    }
    let waitForPad = false;
    function turn(up: boolean) {
      if (up) {
        waitForPad = true;
        tracker.poll([], optionsRef.current.pad);
        if (game.current) game.current.pending = {};
        for (const pad of readGamepads()) {
          void (pad as Gamepad | null)?.vibrationActuator?.reset?.().catch(() => {});
        }
      } else {
        updateLayout();
        redraw.current?.();
      }
      visibility();
    }
    const stop = onTurn(turn);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visibility);
    function loop(ms: number) {
      if (document.hidden || upright()) {
        request = 0;
        last = 0;
        acc = 0;
        return;
      }
      request = requestAnimationFrame(loop);
      const opts = optionsRef.current;
      let poll = tracker.poll(readGamepads(), opts.pad);
      // Reconnect only once the stick and buttons have been released.
      if (waitForPad) {
        waitForPad = poll.hasActivity;
        if (waitForPad) poll = tracker.poll([], opts.pad);
      }
      if (poll.hasActivity) setGamepad(true);
      // Capture gamepad button press while remapping
      if (listeningRef.current?.kind === "pad") {
        if (poll.capturedButton !== null) {
          const target = listeningRef.current.action;
          const btn = poll.capturedButton;
          updateOptions((prev) => ({
            ...prev,
            pad: { ...prev.pad, [target]: btn },
          }));
          setListen(null);
        }
        tracker.clearTaps();
        acc = 0;
        last = ms;
        return;
      }
      if (poll.justPressed.pause) back();
      if (poll.justPressed.minimap && current.current === "play" && !small.matches) {
        setShowMiniMap((v) => !v);
      }
      const g = game.current;
      const elapsed = last ? Math.min(0.1, Math.max(0, (ms - last) / 1000)) : 0;
      last = ms;
      if (current.current !== "play" || !g) {
        if (poll.menuBack) back();
        else if (poll.menuDx || poll.menuDy || poll.menuConfirm)
          menu(poll.menuDx || poll.menuDy, poll.menuConfirm);
        tracker.clearTaps();
        acc = 0;
        return;
      }
      if (
        opts.pad.use === 12 &&
        poll.menuDy === -1 &&
        !poll.justPressed.jump &&
        !poll.justPressed.cast &&
        !poll.justPressed.claw
      ) {
        pressed.add("use");
      }
      const reduceNow = effectiveReduce(opts.reduceMotion, reduce.matches);
      const frameStart = performance.now();
      let stepped = false;
      const hadTale = Boolean(g.tale);
      acc += LAB && lab.hold ? 0 : elapsed * g.assist.speed;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        stepped = true;
        const pad = tracker.consumeGameplayInput();
        g.taleCalm = reduceNow;
        const held = (action: string) =>
          keys.has(action) || touchPad.current.has(action) || (action === "jump" && taleTouch.current);
        const on = (action: string) => held(action) || pressed.has(action);
        g.step({
          dir: Number(on("right")) - Number(on("left")) || pad.dir,
          aim: Number(on("down")) - Number(on("up")) || pad.aim,
          hit: on("hit") || pad.hit,
          heal: on("heal") || pad.heal,
          parry: pressed.has("parry") || pad.parry,
          jump: pressed.has("jump") || pad.jump,
          jumpHeld: held("jump") || pad.jumpHeld,
          cast: pressed.has("cast") || pad.cast,
          dash: pressed.has("dash") || pad.dash,
          dashHeld: held("dash") || Boolean(pad.dashHeld),
          claw: pressed.has("claw") || Boolean(pad.claw),
          clawHeld: held("claw") || Boolean(pad.clawHeld),
          use: pressed.has("use") || Boolean(pad.use),
        });
        if (!silent.current && opts.sfx > 0) combat.current?.watch(g);
        pressed.clear();
        if (g.panel === "dead") {
          // No menu between a defeat and the next try
          const hint = g.caught > 0;
          g.respawn();
          if (hint && !g.notice) g.say("Keepers strike when you heal beside them. Step back first", 4);
        }
        if (g.panel !== "play") {
          show(g.panel);
          break;
        }
        frame++;
      }
      if (!hadTale && (g.tale || g.ending > 0)) clearTouch();
      paint(g, elapsed);
      const costMs = performance.now() - frameStart;
      if (current.current === "play" && !g.tale && elapsed > 0) {
        scale.record(costMs, elapsed, window.devicePixelRatio || 1, isCombatOrChase(g));
      }
      if (showMiniMapRef.current && !small.matches && !g.tale && !g.ending) {
        miniMapTick.current?.(ms);
      }
      if (stepped || !lastHudKey.current) {
        const nextKey = hudSnapshotKey(g, hudTrack.current, small.matches);
        if (nextKey !== lastHudKey.current) {
          lastHudKey.current = nextKey;
          refresh((n) => n + 1);
        }
      }
      if (frame >= stamp + (g.tale ? 2 : 4)) {
        stamp = frame;
        music();
      }
    }
    function paint(g: Run, elapsed: number) {
      const ratio = scale.ratio(window.devicePixelRatio || 1);
      const width = surface.clientWidth,
        height = surface.clientHeight;
      if (!width || !height) return;
      const h = 540,
        w = (540 * width) / height;
      const bw = Math.round(width * ratio),
        bh = Math.round(height * ratio);
      if (surface.width !== bw || surface.height !== bh) {
        surface.width = bw;
        surface.height = bh;
      }
      const opts = optionsRef.current;
      const reduceNow = effectiveReduce(opts.reduceMotion, reduce.matches);
      c.setTransform(surface.width / w, 0, 0, surface.height / h, 0, 0);
      draw(c, g, art, w, h, reduceNow, elapsed, acc * 60, {
        shake: opts.shake,
        flash: opts.flash,
        dangerCues: opts.dangerCues,
        useKey: formatKeyCode(opts.keys.use),
      });
    }
    // A paused room still has to fit the window it is shown in
    redraw.current = () => {
      if (!upright() && current.current !== "play" && game.current) paint(game.current, 0);
    };
    const watcher = new ResizeObserver(() => redraw.current?.());
    watcher.observe(surface);
    if (upright()) turn(true);
    else request = requestAnimationFrame(loop);
    return () => {
      stop();
      cancelAnimationFrame(request);
      watcher.disconnect();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
      small.removeEventListener("change", updateLayout);
      combat.current?.silenceLoops();
      reduce.removeEventListener("change", updateReduce);
      void audio.current?.close();
      audio.current = null;
      musicBus.current = null;
      sfxBus.current = null;
      score.current = null;
      combat.current = null;
      voicePlay.current = null;
      masterVol.current = null;
    };
  }, []);
  const g = game.current;
  const title = screen === "title" || screen === "restart" || ((screen === "help" || screen === "options") && !g);
  const resume = () => show("play");
  const toggle = () => {
    silent.current = !silent.current;
    setMuted(silent.current);
    if (silent.current) combat.current?.silenceLoops();
    else playSound();
    applyAudioGains(optionsRef.current);
    music();
  };
  const audioButton = (
    <button onClick={toggle} aria-label={muted ? "Enable sound" : "Mute sound"} className={s.icon}>
      {muted ? <VolumeX /> : <Volume2 />}
    </button>
  );
  const reduceActive = effectiveReduce(options.reduceMotion, systemReduce);
  const tabKeyLabel = formatKeyCode(options.keys.minimap);
  const confirmKeyLabel = gamepad ? formatPadButton(options.pad.jump) : formatKeyCode(options.keys.jump);

  return (
    <main
      id="main-content"
      ref={root}
      className={s.root}
      onPointerUpCapture={resumeAudio}
      data-title={title}
      data-reduce={reduceActive || undefined}
      data-cinema={Boolean(g?.tale && g.tale.scene.kind !== "mark")}
    >
      <canvas ref={canvas} aria-label="The Great Escape, action platformer" />
      {title && (
        <div className={s.title} inert={screen !== "title"}>
          <header>
            <Link href="/#gl-arcade" prefetch={false}>
              <ArrowLeft size={18} /> Arcade
            </Link>
            {audioButton}
          </header>
          <section>
            <h1>The Great Escape</h1>
            <b className={s.ribbon}>Impel Down</b>
            <p>
              Your brother Ace faces execution at Marineford. Follow his Vivre Card to Level 6 before the Navy takes him away.
            </p>
            <div data-actions className={s.actions}>
              {saved && (
                <button className={s.primary} autoFocus onClick={() => start(saved)}>
                  Continue <ArrowRight />
                </button>
              )}
              <button
                className={!saved ? s.primary : s.secondary}
                autoFocus={!saved}
                onClick={() => (saved ? show("restart") : start())}
              >
                {saved ? "New run" : "Begin descent"}
                {!saved && <ArrowRight />}
              </button>
              <button className={s.secondary} onClick={() => show("help")}>
                Controls
              </button>
              <button className={s.secondary} onClick={() => show("options")}>
                <SlidersHorizontal size={16} aria-hidden="true" /> Options
              </button>
            </div>
            {saved && (
              <small>
                {world.cells.find((c) => c.item.id === saved.cell)?.zone.name ?? "Infiltration Dock"} ·{" "}
                {saved.crest} · {clock(saved.seconds)}
              </small>
            )}
          </section>
          <footer>
            <i /> ACT I　 THE DESCENT <span /> ACT II　 RED ALERT
          </footer>
        </div>
      )}
      {screen === "play" && g?.tale && (
        <Tale
          g={g}
          gamepad={gamepad}
          compact={compact}
          confirmKey={confirmKeyLabel}
          onPress={(on) => {
            taleTouch.current = on;
            if (on) taps.current.add("jump");
          }}
        />
      )}
      {screen === "play" && g && !g.tale && (
        <>
          <Hud g={g} gamepad={gamepad} compact={compact} options={options} track={hudTrack.current} rev={hudRev} />
          {showMiniMap && !compact && !g.ending && (
            <MiniMap g={g} tabKey={tabKeyLabel} onOpenMap={openChart} tickRef={miniMapTick} />
          )}
          <div className={s.tools} hidden={g.ending > 0}>
            <button
              className={s.icon}
              data-active={showMiniMap}
              aria-pressed={showMiniMap}
              aria-label={showMiniMap ? "Hide mini-map radar" : "Show mini-map radar"}
              title={`Toggle mini-map (${tabKeyLabel})`}
              onClick={() => setShowMiniMap((v) => !v)}
            >
              <Compass />
            </button>
            <button className={s.icon} aria-label="Prison map and pause" onClick={openChart}>
              <MapIcon />
            </button>
            {audioButton}
          </div>
          <div className={s.touch} hidden={g.ending > 0} onContextMenu={(e) => e.preventDefault()}>
            <div
              ref={steerEl}
              className={s.steer}
              role="group"
              aria-label="Move and aim"
              onPointerDown={(e) => {
                e.preventDefault();
                if (touchPad.current.steerId !== null && touchPad.current.steerId !== e.pointerId) return;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {}
                steerAt(e, "down");
                setGamepad(false);
              }}
              onPointerMove={(e) => {
                if (touchPad.current.steerId === e.pointerId) steerAt(e, "move");
              }}
              onPointerUp={(e) => steerAt(e, "up")}
              onPointerCancel={(e) => steerAt(e, "up")}
              onLostPointerCapture={(e) => steerAt(e, "up")}
            >
              {ways.map(([id, Icon]) => (
                <span key={id} data-way={id}>
                  <Icon />
                </span>
              ))}
            </div>
            {touch.map(([id, Icon]) => {
              if ((id === "dash" && !g.has("Dash")) || (id === "claw" && !g.hasClawline)) return null;
              return (
                <button
                  key={id}
                  aria-label={id}
                  data-key={id}
                  data-locked={id === "claw" ? g.airClaw && g.clawCD <= 0 && Boolean(g.clawTarget) : undefined}
                  data-soar={id === "claw" && (g.soarCharge > 0 || g.soar > 0) ? "true" : undefined}
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {}
                    if (touchPad.current.buttonDown(e.pointerId, id)) taps.current.add(id);
                    setGamepad(false);
                  }}
                  onPointerUp={(e) => touchPad.current.buttonUp(e.pointerId)}
                  onPointerCancel={(e) => touchPad.current.buttonUp(e.pointerId)}
                  onLostPointerCapture={(e) => touchPad.current.buttonUp(e.pointerId)}
                >
                  <Icon />
                  {id === "jump" && <small>Jump</small>}
                  {id === "claw" && <small>Claw</small>}
                </button>
              );
            })}
          </div>
        </>
      )}
      {screen !== "play" && screen !== "title" && (
        <div className={s.overlay} data-map={screen === "chart"}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={
              screen === "chart"
                ? "Prison chart"
                : screen === "boon"
                  ? "New ability"
                  : screen === "options"
                    ? "Options"
                    : screen
            }
            data-actions
            className={s.panel}
            data-wide={screen === "cell" || screen === "options"}
            data-options={screen === "options" || undefined}
            data-boon={screen === "boon" || undefined}
            data-map={screen === "chart"}
          >
            {screen === "help" && (
              <>
                <b>Field guide</b>
                <h2>Controls</h2>
                <KeyList options={options} />
                <p>
                  Pass a Den Den Mushi on foot to save your return point. Rest there to refill health and
                  Haki or change crests. A heal mends two hearts for five Haki, on foot or in the air, and a
                  blow breaks it. Step away from a keeper before you try. A cast costs three.
                </p>
                <div className={s.actions}>
                  <button
                    className={s.secondary}
                    onClick={() => {
                      setOptionsTab("remap");
                      show("options");
                    }}
                  >
                    Remap controls
                  </button>
                  <button className={s.primary} autoFocus onClick={() => show(g ? "chart" : "title")}>
                    Back
                  </button>
                </div>
              </>
            )}
            {screen === "options" && (
              <OptionsPanel
                options={options}
                tab={optionsTab}
                setTab={setOptionsTab}
                listening={listening}
                setListening={setListen}
                onUpdate={updateOptions}
                onOpenControls={() => show("help")}
                onBack={() => show(g ? "chart" : "title")}
              />
            )}
            {screen === "restart" && (
              <>
                <h2>Start over?</h2>
                <p>This replaces your current campaign save.</p>
                <div className={s.actions}>
                  <button className={s.secondary} autoFocus onClick={() => show("title")}>
                    Cancel
                  </button>
                  <button className={s.primary} onClick={() => start()}>
                    New run
                  </button>
                </div>
              </>
            )}
            {g && screen === "chart" && (
              <Atlas
                g={g}
                reduce={reduceActive}
                actions={
                  <>
                    <button data-main onClick={resume} autoFocus>
                      Resume
                    </button>
                    <button onClick={() => show("notes")}>Notebook</button>
                    <button onClick={() => show("help")}>Controls</button>
                    <button onClick={() => show("options")}>Options</button>
                    {audioButton}
                    <button
                      onClick={() => {
                        g.persist(g.save());
                        game.current = null;
                        show("title");
                      }}
                    >
                      Save & quit
                    </button>
                  </>
                }
              />
            )}
            {g && screen === "boon" && g.claiming && (
              <BoonCard id={g.claiming.id} pad={gamepad ? 1 : compact ? 2 : 0} options={options} close={resume} />
            )}
            {g && screen === "cell" && (
              <>
                <b className={s.restTitle}>Den Den Mushi · {g.room.name}</b>
                <h2>Devil Fruit crests</h2>
                <p>
                  {unavailable
                    ? "Rested. Browser storage unavailable."
                    : "Progress saved. Health and Haki refilled."}{" "}
                  Select a crest to equip it.
                </p>
                <div className={s.choices}>
                  {(Object.keys(crests) as Crest[]).map((name) => {
                    const fruit = crests[name],
                      open = g.has(name);
                    return (
                      <button
                        key={name}
                        data-chosen={g.crest === name}
                        disabled={!open}
                        autoFocus={g.crest === name}
                        onClick={() => {
                          g.equip(name);
                          uiSound("ui:equip", name);
                          resume();
                        }}
                        style={{ "--accent": fruit.color } as CSSProperties}
                      >
                        {open ? <CrestIcon name={name} /> : <LockKeyhole size={19} />}
                        <strong>{name}</strong>
                        <small>{open ? fruit.hint : fruit.art}</small>
                      </button>
                    );
                  })}
                </div>
                <button className={s.secondary} onClick={resume}>
                  <X size={18} /> Keep going
                </button>
              </>
            )}
            {g && screen === "notes" && (
              <>
                <b>Impel Down</b>
                <h2>Notebook</h2>
                <p>{recap(g)}</p>
                <div className={s.notebook}>
                  {[
                    ...chapters.filter(([id]) => g.has("tale:" + id)),
                    ...inkMarks.filter((m) => g.has("ink:" + m.id)).map((m) => ["ink:" + m.id, `${m.title} · ${m.by}`] as const),
                  ].map(([id, name]) => (
                    <button key={id} onClick={() => { g.retell(id); resume(); }}>
                      {name}
                    </button>
                  ))}
                </div>
                <p>{inkMarks.filter((m) => g.has("ink:" + m.id)).length} of {inkMarks.length} wall notes found</p>
                <button className={s.primary} autoFocus onClick={() => show("chart")}>
                  Back
                </button>
              </>
            )}
            {g && screen === "end" && (
              <>
                <b>
                  {g.trueEnding ? "True ending" : "The escape"}　 ·　{" "}
                  {clock(g.seconds)}
                </b>
                <h2>{g.trueEnding ? "Six allies, one farewell" : "Through the gates"}</h2>
                <ul className={s.roll}>
                  {captives.map(([name, floor]) => (
                    <li key={name} data-free={g.has(name)}>
                      {g.has(name) ? <Heart size={15} fill="currentColor" /> : <LockKeyhole size={15} />}
                      <strong>{name}</strong>
                      <small>{allyResult(g, name, floor)}</small>
                    </li>
                  ))}
                </ul>
                <p>
                  {g.crew.length} of 6 allies recruited · {g.noteCount} of {inkMarks.length} wall notes · {g.deaths}{" "}
                  {g.deaths === 1 ? "defeat" : "defeats"}
                </p>
                <button
                  className={s.primary}
                  autoFocus
                  onClick={() => {
                    game.current = null;
                    show("title");
                  }}
                >
                  Return to title
                </button>
              </>
            )}
          </section>
        </div>
      )}
      {unavailable && <small className={s.warning}>Local saves unavailable</small>}
    </main>
  );
}
