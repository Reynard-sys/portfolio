"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import {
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
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { leaning } from "./steer";
import { Tale } from "./TaleView";
import { chapters, inkMarks, recap } from "./tale";
import { Atlas } from "./Atlas";
import { BOSS_NAMES, MiniMap } from "./PrisonMap";
import { draw, loadArt } from "./draw";
import { Run, readSave, SAVE, type Save } from "./run";
import { boonOf } from "./boons";
import { captives, crests, fruitFrames, floorNumber, floors, SOAR_CHARGE, world, type Crest } from "./world";
import { GamepadTracker, readGamepads, rumble } from "../gamepad";
import { soundBank } from "../sound";
import { ambience } from "./score";
import { combatAudio, voices } from "./voices";
import s from "./campaign.module.css";

const binding: Record<string, string> = {
  KeyA: "left",
  KeyD: "right",
  KeyS: "down",
  KeyW: "up",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  Space: "jump",
  KeyJ: "hit",
  KeyX: "hit",
  KeyK: "cast",
  KeyC: "cast",
  ShiftLeft: "dash",
  ShiftRight: "dash",
  KeyL: "dash",
  KeyE: "parry",
  KeyZ: "parry",
  KeyU: "parry",
  KeyF: "heal",
  KeyQ: "claw",
  KeyV: "claw",
  KeyR: "use",
  Enter: "use",
};
const keys = [
  ["Move and aim", "WASD / Arrows", "Stick"],
  ["Jump · hold for height", "Space", "A"],
  ["Pass a spring", "Hold ↓", "Hold ↓"],
  ["Interact / Rest", "R", "↑"],
  ["Strike · hold to charge Rubber", "J", "X"],
  ["Pogo (Foes / Saws / Watch snails)", "↓ + J", "↓ + X"],
  ["Parry", "E", "LB"],
  ["Heal · hold", "F", "B"],
  ["Crest skill", "K", "RB"],
  ["Dash · hold to sprint", "Shift", "RT"],
  ["Clawline (Horizontal)", "Q / V", "LT"],
  ["Silk Soar · hold until it launches", "Hold W + Q", "Hold ↑ + LT"],
  ["Dive in air", "↓ + K", "↓ + RB"],
  ["Haki Burst", "↑ + K", "↑ + RB"],
  ["Toggle Mini-Map", "Tab", "—"],
  ["Map / Pause", "M / Esc", "Start"],
];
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
  pogoHit: [70, 0.45, 0.7],
  clawLatch: [60, 0.55, 0.35],
  clawFling: [80, 0.15, 0.5],
  hit: [50, 0.3, 0.4],
  hurt: [180, 0.9, 0.7],
  slam: [220, 1, 0.6],
};
const clock = (v: number) => Math.floor(v / 60) + ":" + String(Math.floor(v % 60)).padStart(2, "0");
type Screen = "title" | "help" | "restart" | "notes" | Run["panel"];
function KeyList() {
  return (
    <div className={s.keys}>
      {keys.map(([name, key, pad]) => (
        <div key={name}>
          <span>{name}</span>
          <kbd>{key}</kbd>
          <small>{pad}</small>
        </div>
      ))}
    </div>
  );
}
/** What he has just gained, and the keys for it. It cannot be dismissed by the press that picked it up. */
function BoonCard({ id, pad, close }: { id: string; pad: 0 | 1 | 2; close: () => void }) {
  const [ready, setReady] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const wait = setTimeout(() => setReady(true), 650);
    return () => clearTimeout(wait);
  }, []);
  useEffect(() => {
    if (ready) button.current?.focus();
  }, [ready]);
  const boon = boonOf(id);
  if (!boon) return null;
  const Icon = boonIcon[id] ?? Sparkles;
  const Button = boonButton[id];
  return (
    <div className={s.boon}>
      <b>{id in crests ? "New crest" : "New ability"}</b>
      <span className={s.boonSeal}>
        {id === "Flame" ? <span className={s.vivre} aria-hidden /> : id in crests ? <CrestIcon name={id as Crest} /> : <Icon size={46} />}
      </span>
      <h2>{boon.name}</h2>
      <p>{boon.line}</p>
      <kbd>
        {pad === 2 && Button && <Button size={17} aria-hidden />} {boon.how[pad]}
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
function Hud({ g, gamepad, compact }: { g: Run; gamepad: boolean; compact: boolean }) {
  const bosses = g.enemies.filter((e) => e.boss);
  const lock = g.clawTarget;
  const prompt = g.prompt;
  const ready = g.clawCD <= 0 && g.airClaw && !g.claw;
  const depth = g.depthMeters;
  const depthPct = Math.max(0, Math.min(100, (-depth / 950) * 100));
  const ascending = g.zone.floor >= 8;
  // Say where to go once, then give the whole view back to the room
  const heading = g.room.id + g.objective;
  const since = useRef({ heading: "", at: 0 });
  if (since.current.heading !== heading || since.current.at > g.time) since.current = { heading, at: g.time };
  const urgent = Boolean(g.activeArena) || g.abyssActive || g.venomActive || g.sphinxActive;
  const quiet = !urgent && g.time - since.current.at > 6.5;
  // Nothing over the last scene but the shout that starts it
  if (g.ending > 0) return g.notice > 0 ? <div className={s.toast} role="status">{g.message}</div> : null;
  return (
    <>
      <div className={s.health}>
        <CrestIcon name={g.crest} />
        <div>
          <div className={s.hearts} data-poisoned={g.poisoned} data-low={g.hp > 0 && g.hp <= 1} aria-label={g.hp + " of " + g.maxHP + " health"}>
            {Array.from({ length: g.maxHP }, (_, i) => (
              <span key={i}>
                <Heart fill="#302238" />
                <Heart
                  color="#ff9377"
                  fill="#ff5645"
                  style={{
                    clipPath: "inset(0 " + Math.max(0, Math.min(100, (i + 1 - g.hp) * 100)) + "% 0 0)",
                  }}
                />
              </span>
            ))}
          </div>
          <div className={s.meter}>
            <i style={{ width: (g.haki / g.maxHaki) * 100 + "%" }} />
          </div>
          <small>
            {g.crest}　 {Math.floor(g.haki)} / {g.maxHaki} Haki {g.fury ? " · Fury " + g.fury : ""}
          </small>
          {g.poisoned && <strong className={s.poison}>Poisoned · Weaker blows</strong>}
          {g.focus > 0 && (
            <div className={s.meter}>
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
                >
                  <Anchor size={12} />
                  <span>
                    {!ready ? "Clawline" : lock ? `Lock · ${lock.kind}` : "Clawline ready"}
                  </span>
                  <kbd>{gamepad ? "LT" : "Q"}</kbd>
                </div>
              )}
              {g.hasSoar && (
                <div
                  className={s.soarChip}
                  data-active={g.soarCharge > 0 || g.soar > 0}
                  data-soaring={g.soar > 0}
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
                  <kbd>{gamepad ? "↑+LT" : "W+Q"}</kbd>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <div className={s.zone} data-quiet={quiet}>
        <b>
          {g.room.floor >= 8 ? "Red Alert" : "Level " + floorNumber[g.room.floor]} · {g.crew.length}/6
          crew
        </b>
        <h3>{g.room.name}</h3>
        <small>{g.objective}</small>
        {(g.room.id === "shaft" ||
          g.room.id === "bridge" ||
          (g.abyssActive && (g.room.id === "threshold" || g.room.id === "throat" || g.room.id === "bulkhead"))) && (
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
        )}
      </div>
      {bosses.length > 0 && (
        <div className={s.boss}>
          {bosses.map((e) => (
            <div key={e.id} data-open={e.act === "stagger"}>
              {BOSS_NAMES[e.kind] ?? e.kind}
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
      <div className={s.depthGauge} hidden={bosses.length > 0} data-ascent={ascending} data-quiet={g.floorBannerTimer <= 0 && !urgent} aria-label={`Depth ${depth} meters`}>
        <span className={s.depthCap}>0m</span>
        <div className={s.depthTrack}>
          <i className={s.depthFill} style={{ height: depthPct + "%" }} />
          <em className={s.depthMarker} style={{ top: depthPct + "%" }} />
        </div>
        <span className={s.depthCap}>−950</span>
        <strong className={s.depthReadout}>
          {depth === 0 ? "0m" : depth + "m"} {ascending ? "▲" : "▼"}
        </strong>
      </div>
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
              <kbd>{gamepad ? "↑" : compact ? <Hand size={14} aria-label="Interact" /> : "R"}</kbd>
            )}{" "}
          {prompt}
        </div>
      )}
      {g.learning && !prompt && !g.notice && boonOf(g.learning) && (
        <div className={s.prompt}>
          New move · {boonOf(g.learning)!.name} <kbd>{boonOf(g.learning)!.how[gamepad ? 1 : compact ? 2 : 0]}</kbd>
        </div>
      )}
      {!g.learning && !prompt && !g.notice && g.time < g.crestTill && <div className={s.prompt}>Equip your new crest at a snail</div>}
      {g.room.id === "dock" && !g.notice && !prompt && !g.learning && (
        <div className={s.tips}>
          {gamepad
            ? "Stick   Move      A   Hold to jump higher      X   Strike      LB   Parry"
            : "A D   Move      Space   Hold to jump higher      J   Strike      E   Parry      R   Use"}
        </div>
      )}
    </>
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
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [compact, setCompact] = useState(false);
  const [, refresh] = useState(0);
  const down = useRef(new Set<string>()),
    taps = useRef(new Set<string>());
  const bank = useRef<ReturnType<typeof soundBank> | null>(null);
  const score = useRef<ReturnType<typeof ambience> | null>(null);
  const combat = useRef<ReturnType<typeof combatAudio> | null>(null);
  const redraw = useRef<(() => void) | null>(null);
  const audio = useRef<AudioContext | null>(null),
    alert = useRef<HTMLAudioElement | null>(null);
  function show(next: Screen) {
    const from = current.current;
    current.current = next;
    setScreen(next);
    // Movement keys still held when a menu opens should still count when it closes
    if (next !== "play" && next !== "chart" && next !== "cell" && next !== "boon") down.current.clear();
    taps.current.clear();
    if (next !== "play") alert.current?.pause();
    if (game.current && next !== "help" && next !== "notes" && next !== "title" && next !== "restart")
      game.current.panel = next;
    // Only reading the card puts it away. A map opened while he is still holding it up does not
    if (next === "play" && from === "boon") game.current?.closeBoon();
    music();
  }
  /** The score follows the room, swells for a fight and rests with the menus. */
  function music() {
    const g = game.current;
    if (!g) return score.current?.({ biome: "dock", danger: 0, playing: false });
    const chase = g.abyssActive || g.venomActive || g.sphinxActive;
    const keeper = g.enemies.find((e) => e.boss && e.arenaId);
    score.current?.({
      biome: g.zone.biome,
      boss: keeper?.kind,
      phase: keeper?.phase,
      stagger: keeper?.act === "stagger",
      hush: keeper?.act === "dying",
      low: g.hp > 0 && g.hp <= 1,
      danger: chase || g.enemies.some((e) => e.boss && e.arenaId) ? 2 : g.activeArena ? 1 : 0,
      playing: current.current === "play" && !silent.current,
    });
  }
  function playSound() {
    try {
      if (!audio.current) {
        audio.current = new AudioContext();
        bank.current = soundBank(audio.current);
        score.current = ambience(audio.current);
        combat.current = combatAudio(voices(audio.current));
      }
      void audio.current.resume();
    } catch {}
  }
  function start(save?: Save | null) {
    playSound();
    const g = new Run(save);
    g.cue = (cue, step) => {
      const thump = THUMP[cue];
      if (thump && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) rumble(...thump);
      if (silent.current) return;
      if (combat.current?.cue(cue, g)) return;
      if (cue === "alert") {
        const siren = (alert.current ??= new Audio("/arcade/escape/alert.mp3"));
        siren.currentTime = 0;
        siren.volume = 0.45;
        void siren.play().catch(() => {});
      } else
        bank.current?.(
          cue,
          g.crest === "Ice" || g.crest === "Flame"
            ? g.crest
            : g.crest === "Light"
              ? "Lightning"
              : "Rubber",
          undefined,
          step,
        );
    };
    g.persist = (data) => {
      if (!data) {
        try {
          const best = Number(localStorage.getItem("arcade:escape:campaign-best"));
          if (!best || g.seconds < best)
            localStorage.setItem("arcade:escape:campaign-best", String(Math.ceil(g.seconds)));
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
    g.taleCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    game.current = g;
    // Lets the playtest rig hold the clock and look at single ticks. Never in a normal build.
    if (LAB) lab.run = g;
    g.persist(g.save());
    show("play");
  }
  function steer(e: PointerEvent<HTMLDivElement>, up = false) {
    const pad = e.currentTarget;
    const box = pad.getBoundingClientRect();
    const lean = up ? [] : leaning((e.clientX - box.left) / box.width * 2 - 1, (e.clientY - box.top) / box.height * 2 - 1);
    for (const [way] of ways) {
      const on = lean.includes(way);
      if (on && !down.current.has(way)) taps.current.add(way);
      if (on) down.current.add(way);
      else down.current.delete(way);
      pad.querySelector(`[data-way="${way}"]`)?.setAttribute("data-on", String(on));
    }
  }
  useEffect(() => {
    try {
      setSaved(readSave(localStorage.getItem(SAVE)));
    } catch {
      setUnavailable(true);
    }
    const surface = canvas.current!,
      c = surface.getContext("2d")!;
    const art = loadArt(),
      tracker = new GamepadTracker();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const small = window.matchMedia("(pointer: coarse), (max-width: 760px)");
    const updateLayout = () => setCompact(small.matches);
    updateLayout();
    small.addEventListener("change", updateLayout);
    const keys = down.current,
      pressed = taps.current;
    function back() {
      const sc = current.current;
      // A scene is only left on purpose, by holding
      if (sc === "play" && (game.current?.tale || game.current?.dying)) return;
      else if (sc === "play") show("chart");
      else if (sc === "cell" || sc === "chart" || sc === "boon") show("play");
      else if (sc === "notes") show("chart");
      else if (sc === "help") show(game.current ? "chart" : "title");
      else if (sc === "restart") show("title");
    }
    function menu(delta: number, select = false) {
      const options = Array.from(
        root.current!.querySelectorAll<HTMLElement>(
          current.current === "title"
            ? "header ~ section [data-actions] button"
            : "[role=dialog] button:not(:disabled)",
        ),
      );
      const index = options.findIndex((el) => el === document.activeElement);
      const target = options[index < 0 ? 0 : (index + delta + options.length) % options.length];
      target?.focus();
      if (select) target?.click();
    }
    function key(ev: KeyboardEvent) {
      const code = ev.code;
      if (ev.type === "keyup") {
        keys.delete(binding[code]);
        if (code === "Escape") keys.delete("jump");
        return;
      }
      if (ev.metaKey || ev.altKey || ev.ctrlKey) return;
      if (code === "Escape" && current.current === "play" && game.current?.tale) {
        if (!ev.repeat) { keys.add("jump"); pressed.add("jump"); }
        ev.preventDefault();
        return;
      }
      if (code === "Escape" || code === "KeyM") {
        if (!ev.repeat) back();
        ev.preventDefault();
        return;
      }
      if (code === "Tab" && current.current === "play") {
        if (!ev.repeat && !small.matches) setShowMiniMap((v) => !v);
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
      if (!binding[code]) return;
      ev.preventDefault();
      if (!ev.repeat) {
        keys.add(binding[code]);
        pressed.add(binding[code]);
        setGamepad(false);
      }
    }
    function blur() {
      if (current.current === "play" && !game.current?.tale) back();
      keys.clear();
      pressed.clear();
    }
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", blur);
    let last = 0,
      acc = 0,
      frame = 0,
      stamp = 0,
      request = 0;
    function loop(ms: number) {
      request = requestAnimationFrame(loop);
      const poll = tracker.poll(readGamepads());
      if (poll.hasActivity) setGamepad(true);
      if (poll.justPressed.pause) back();
      const g = game.current;
      const elapsed = Math.min(0.1, (ms - last) / 1000);
      last = ms;
      if (current.current !== "play" || !g) {
        if (poll.justPressed.heal) back();
        else if (poll.menuDx || poll.menuDy || poll.justPressed.jump)
          menu(poll.menuDx || poll.menuDy, poll.justPressed.jump);
        tracker.clearTaps();
        acc = 0;
        return;
      }
      if (poll.menuDy === -1 && !poll.justPressed.jump && !poll.justPressed.skill && !poll.justPressed.claw) pressed.add("use");
      acc += LAB && lab.hold ? 0 : elapsed;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        const pad = tracker.consumeGameplayInput();
        g.taleCalm = reduce.matches;
        const on = (key: string) => keys.has(key) || pressed.has(key);
        g.step({
          dir: Number(on("right")) - Number(on("left")) || pad.dir,
          aim: Number(on("down")) - Number(on("up")) || pad.aim,
          hit: on("hit") || pad.hit,
          heal: on("heal") || pad.heal,
          parry: pressed.has("parry") || pad.parry,
          jump: pressed.has("jump") || pad.jump,
          jumpHeld: keys.has("jump") || pad.jumpHeld,
          cast: pressed.has("cast") || pad.cast,
          dash: pressed.has("dash") || pad.dash,
          dashHeld: keys.has("dash") || Boolean(pad.dashHeld),
          claw: pressed.has("claw") || Boolean(pad.claw),
          clawHeld: keys.has("claw") || Boolean(pad.clawHeld),
          use: pressed.has("use"),
        });
        if (!silent.current) combat.current?.watch(g);
        pressed.clear();
        if (g.panel === "dead") {
          // No menu between a defeat and the next try
          const hint = g.caught > 0;
          g.respawn();
          if (hint) g.say("Keepers strike when you heal beside them. Step back first", 4);
        }
        if (g.panel !== "play") {
          show(g.panel);
          break;
        }
        frame++;
      }
      paint(g, elapsed);
      if (frame >= stamp + (g.tale ? 2 : 4)) {
        stamp = frame;
        music();
        refresh(frame);
      }
    }
    function paint(g: Run, elapsed: number) {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
      const width = surface.clientWidth,
        height = surface.clientHeight;
      if (!width || !height) return;
      const h = 540,
        w = (540 * width) / height;
      if (surface.width !== Math.round(width * ratio) || surface.height !== Math.round(height * ratio)) {
        surface.width = Math.round(width * ratio);
        surface.height = Math.round(height * ratio);
      }
      c.setTransform(surface.width / w, 0, 0, surface.height / h, 0, 0);
      draw(c, g, art, w, h, reduce.matches, elapsed, acc * 60);
    }
    // A paused room still has to fit the window it is shown in
    redraw.current = () => {
      if (current.current !== "play" && game.current) paint(game.current, 0);
    };
    const watcher = new ResizeObserver(() => redraw.current?.());
    watcher.observe(surface);
    request = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(request);
      watcher.disconnect();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
      small.removeEventListener("change", updateLayout);
      void audio.current?.close();
      audio.current = null;
      score.current = null;
      combat.current = null;
      alert.current?.pause();
    };
  }, []);
  const g = game.current;
  const title = screen === "title" || screen === "restart" || (screen === "help" && !g);
  const resume = () => show("play");
  const toggle = () => {
    silent.current = !silent.current;
    setMuted(silent.current);
    if (silent.current) alert.current?.pause();
    else playSound();
    music();
  };
  const audioButton = (
    <button onClick={toggle} aria-label={muted ? "Enable sound" : "Mute sound"} className={s.icon}>
      {muted ? <VolumeX /> : <Volume2 />}
    </button>
  );
  return (
    <main id="main-content" ref={root} className={s.root} data-title={title} data-cinema={Boolean(g?.tale && g.tale.scene.kind !== "mark")}>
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
                onClick={() => (saved ? show("restart") : start())}
              >
                {saved ? "New run" : "Begin descent"}
                {!saved && <ArrowRight />}
              </button>
              <button className={s.secondary} onClick={() => show("help")}>
                Controls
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
          onPress={(on) => {
            if (on) {
              down.current.add("jump");
              taps.current.add("jump");
            } else down.current.delete("jump");
          }}
        />
      )}
      {screen === "play" && g && !g.tale && (
        <>
          <Hud g={g} gamepad={gamepad} compact={compact} />
          {showMiniMap && !compact && !g.ending && <MiniMap g={g} onOpenMap={() => show("chart")} />}
          <div className={s.tools} hidden={g.ending > 0}>
            <button
              className={s.icon}
              data-active={showMiniMap}
              aria-pressed={showMiniMap}
              aria-label={showMiniMap ? "Hide mini-map radar" : "Show mini-map radar"}
              title="Toggle mini-map (Tab)"
              onClick={() => setShowMiniMap((v) => !v)}
            >
              <Compass />
            </button>
            <button className={s.icon} aria-label="Prison map and pause" onClick={() => show("chart")}>
              <MapIcon />
            </button>
            {audioButton}
          </div>
          <div className={s.touch} hidden={g.ending > 0}>
            <div
              className={s.steer}
              role="group"
              aria-label="Move and aim"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                steer(e);
                setGamepad(false);
              }}
              onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && steer(e)}
              onPointerUp={(e) => steer(e, true)}
              onPointerCancel={(e) => steer(e, true)}
              onLostPointerCapture={(e) => steer(e, true)}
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
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    down.current.add(id);
                    taps.current.add(id);
                    setGamepad(false);
                  }}
                  onPointerUp={() => down.current.delete(id)}
                  onPointerCancel={() => down.current.delete(id)}
                  onLostPointerCapture={() => down.current.delete(id)}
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
            aria-label={screen === "chart" ? "Prison chart" : screen === "boon" ? "New ability" : screen}
            data-actions
            className={s.panel}
            data-wide={screen === "cell"}
            data-map={screen === "chart"}
          >
            {screen === "help" && (
              <>
                <b>Field guide</b>
                <h2>Controls</h2>
                <KeyList />
                <p>
                  Pass a Den Den Mushi on foot to save your return point. Rest there to refill health and
                  Haki or change crests. A heal mends two hearts for five Haki, on foot or in the air, and a
                  blow breaks it. Step away from a keeper before you try. A cast costs three.
                </p>
                <button className={s.primary} autoFocus onClick={() => show(g ? "chart" : "title")}>
                  Back
                </button>
              </>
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
                actions={
                  <>
                    <button data-main onClick={resume} autoFocus>
                      Resume
                    </button>
                    <button onClick={() => show("notes")}>Notebook</button>
                    <button onClick={() => show("help")}>Controls</button>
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
            {g && screen === "boon" && g.claiming && <BoonCard id={g.claiming.id} pad={gamepad ? 1 : compact ? 2 : 0} close={resume} />}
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
                      <small>{name === "Bon Clay" ? "Stayed at the gate" : g.has(name) ? "Aboard" : `Missed · ${floors[floor]}`}</small>
                    </li>
                  ))}
                </ul>
                <p>
                  {g.crew.length} of 6 allies recruited · {g.deaths} {g.deaths === 1 ? "defeat" : "defeats"}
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
