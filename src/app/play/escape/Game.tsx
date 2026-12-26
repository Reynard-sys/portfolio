"use client";
import Link from "next/link";
import { CSSProperties, memo, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Swords,
  Zap,
  ArrowUpFromLine,
  ArrowDownToLine,
  ChevronsRight,
  HeartPulse,
  Shield,
  LockKeyhole,
  Gem,
  Volume2,
  VolumeX,
  KeyRound,
  Gamepad2,
} from "lucide-react";
import {
  BOSS_CONFIGS,
  Escape,
  floors,
  fruits,
  fruitStats,
  Fruit,
  mates,
  State,
} from "./engine";
import {
  formatGamepadLabel,
  GamepadTracker,
  mergeInputs,
  readGamepads,
} from "./gamepad";
import { soundBank } from "./sound";
import { RELICS, RELIC_ORDER, collectedRelicCount, missedRelicCount } from "./relics";
import { camps } from "./world";
import { guide } from "./guidance";
import { PrisonChart } from "./PrisonChart";
import { bells, districts, objective, readCampaign, saveKey, type CampaignSave } from "./campaign";
import { draw } from "./paint";
import { loadPrisonArt } from "./prisonArt";
import s from "./escape.module.css";

const format = (n: number) =>
  Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");

const bindings: Record<string, string> = {
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  KeyF: "heal",
  KeyE: "parry",
  KeyU: "parry",
  KeyZ: "parry",
  ShiftLeft: "dash",
  ShiftRight: "dash",
  KeyL: "dash",
  Space: "jump",
  KeyJ: "hit",
  KeyK: "cast",
  KeyX: "hit",
  KeyC: "cast",
};

const controlGroups = [
  {
    label: "Movement",
    controls: [
      ["left", ArrowLeft, "Left", "A", "LS ←"],
      ["right", ArrowRight, "Right", "D", "LS →"],
      ["jump", ArrowUp, "Jump", "Space", "A"],
      ["dive", ArrowDownToLine, "Dive", "S+J", "↓+X"],
    ],
  },
  {
    label: "Combat and utility",
    controls: [
      ["heal", HeartPulse, "Heal", "F", "B"],
      ["parry", Shield, "Parry", "E", "LB"],
      ["upper", ArrowUpFromLine, "Rise", "W+J", "↑+X"],
      ["dash", ChevronsRight, "Dash", "Shift", "RT"],
      ["cast", Zap, "Fruit", "K", "RB"],
      ["hit", Swords, "Slash", "J", "X"],
    ],
  },
] as const;

type InputMode = "keyboard" | "gamepad";

type CueFn = Escape["cue"];

function FruitGlyph({ fruit, size = 16 }: { fruit: Fruit; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {fruit === "Rubber" && (
        <path
          d="M12 4a8 8 0 1 1-7.4 5m2.4 3a5 5 0 1 1 5 5 2.6 2.6 0 0 1-2.6-2.6A2.6 2.6 0 0 1 12 11.8"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      )}
      {fruit === "Flame" && (
        <path
          d="M12.5 2.5C15.5 6.3 18 9 18 13.2a6 6 0 1 1-12 0c0-2.5 1.3-4.7 3.1-6.5.2 1.8 1.2 2.9 2.4 3.2-.6-2.4-.2-5 1-7.4Z"
          fill="currentColor"
        />
      )}
      {fruit === "Ice" && (
        <path
          d="M12 2.5v19M3.8 7.25l16.4 9.5M20.2 7.25l-16.4 9.5M9.5 4.8L12 7l2.5-2.2M9.5 19.2L12 17l2.5 2.2"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {fruit === "Lightning" && (
        <path
          d="M13.5 2L5 13.5h6.2L9.8 22 19 10.2h-6.1L13.5 2Z"
          fill="currentColor"
        />
      )}
    </svg>
  );
}

function MaskPip({ intact, low }: { intact: boolean; low: boolean }) {
  return (
    <svg
      className={s.maskPip}
      data-intact={intact}
      data-low={intact && low}
      viewBox="0 0 18 22"
      aria-hidden="true"
    >
      <path
        className={s.maskShell}
        d="M5 15a6.9 6.9 0 1 1 8 0v4H5Z"
      />
      {intact ? (
        <>
          <path fill="#ffcf54" stroke="#221424" d="M1 8h16l-2-2-2-3H5L3 6Z" />
          <path stroke="#c32c32" strokeWidth="1.8" d="M3 6h12" />
          <ellipse className={s.maskEye} cx="6.2" cy="10.2" rx="1.65" ry="2.35" />
          <ellipse className={s.maskEye} cx="11.8" cy="10.2" rx="1.65" ry="2.35" />
        </>
      ) : (
        <path
          className={s.maskCrack}
          d="M9.6 2.5L7.6 7.8l2.5 2.1-1.9 4.8 1.5 3.8"
          fill="none"
        />
      )}
    </svg>
  );
}

const MaskRow = memo(function MaskRow({ hp }: { hp: number }) {
  const low = hp <= 2;
  return (
    <div className={s.maskRow} aria-label={`${hp} of 9 health points`}>
      {Array.from({ length: 9 }, (_, i) => (
        <MaskPip key={i} intact={i < hp} low={low} />
      ))}
    </div>
  );
});

const SoulOrb = memo(function SoulOrb({
  grit,
  maxGrit,
  focus,
  healDuration,
  shadeReady,
  shadeCooldown,
  shadeCooldownMax,
  inputMode,
}: {
  grit: number;
  maxGrit: number;
  focus: number;
  healDuration: number;
  shadeReady: boolean;
  shadeCooldown: number;
  shadeCooldownMax: number;
  inputMode: InputMode;
}) {
  const ratio = Math.max(0, Math.min(1, grit / maxGrit));
  const ready = grit >= 3;
  const focusRatio = Math.max(0, Math.min(1, focus / healDuration));
  const fillY = 50 - ratio * 44;
  const ringR = 25;
  const ringC = 2 * Math.PI * ringR;
  const shadeProgress = shadeReady ? 1 : Math.max(0, Math.min(1, 1 - shadeCooldown / shadeCooldownMax));

  return (
    <div className={s.orbCluster}>
      <div
        className={s.soulOrb}
        data-ready={ready}
        data-focus={focus > 0}
        aria-label={`${grit} of ${maxGrit} Haki`}
      >
        <svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
          <defs>
            <clipPath id="soul-orb-clip">
              <circle cx="28" cy="28" r="22" />
            </clipPath>
            <linearGradient id="soul-liquid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={ready ? "#93fff0" : "#cde1f7"} />
              <stop offset="100%" stopColor={ready ? "#22d3be" : "#567496"} />
            </linearGradient>
          </defs>

          <circle cx="28" cy="28" r="22.5" fill="#060c1a" />

          <g clipPath="url(#soul-orb-clip)">
            {ratio > 0 && (
              <g
                className={s.soulWave}
                style={{ transform: `translateY(${fillY}px)` }}
              >
                <path
                  d="M-28 2 Q -14 -3 0 2 T 28 2 T 56 2 T 84 2 V 56 H -28 Z"
                  fill="url(#soul-liquid)"
                />
                <path
                  d="M-28 4 Q -14 0 0 4 T 28 4 T 56 4 T 84 4 V 56 H -28 Z"
                  fill={ready ? "rgba(182, 255, 246, 0.35)" : "rgba(214, 232, 255, 0.2)"}
                />
              </g>
            )}
            <ellipse cx="22" cy="18" rx="6" ry="3.5" fill="rgba(255,255,255,0.12)" transform="rotate(-24 22 18)" />
          </g>

          {/* Gothic iron bezel */}
          <circle cx="28" cy="28" r="22.5" fill="none" stroke="#1b263b" strokeWidth="3.5" />
          <circle
            cx="28"
            cy="28"
            r="23.5"
            fill="none"
            stroke={ready ? "#63ffe4" : "#6f86a8"}
            strokeWidth="1.25"
            opacity={ready ? 0.95 : 0.7}
          />
          {/* Cardinal gothic notches */}
          <path
            d="M28 2.5V6.5M28 49.5V53.5M2.5 28H6.5M49.5 28H53.5"
            stroke="#9fb4d3"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Sweeping Focus Heal ring */}
          {focusRatio > 0 && (
            <circle
              cx="28"
              cy="28"
              r={ringR}
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray={ringC}
              strokeDashoffset={ringC * (1 - focusRatio)}
              transform="rotate(-90 28 28)"
              className={s.focusRing}
            />
          )}
        </svg>
        <span className={s.orbCount}>{grit}</span>
      </div>

      <span className={s.orbTitle}>Haki</span>
      {/* Tiny Shade Cloak pip */}
      <div
        className={s.shadePip}
        data-ready={shadeReady}
        title={
          shadeReady
            ? `Shade Cloak ready (${inputMode === "gamepad" ? "RT" : "Shift"})`
            : "Shade Cloak recharging"
        }
        aria-label={shadeReady ? "Shade Cloak ready" : "Shade Cloak recharging"}
      >
        <svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true">
          <polygon
            points="9,1.5 16.5,9 9,16.5 1.5,9"
            fill={shadeReady ? "#a78bfa" : "#111a2e"}
            stroke={shadeReady ? "#e0d4ff" : "#4b5e7a"}
            strokeWidth="1.4"
            opacity={0.45 + shadeProgress * 0.55}
          />
          {shadeReady && <polygon points="9,4.6 13.4,9 9,13.4 4.6,9" fill="#63ffe4" />}
        </svg>
      </div>
    </div>
  );
});

const FruitCrest = memo(function FruitCrest({
  fruit,
  color,
  accent,
  cooldown,
  cooldownMax,
  hakiReady,
}: {
  fruit: Fruit;
  color: string;
  accent: string;
  cooldown: number;
  cooldownMax: number;
  hakiReady: boolean;
}) {
  const ratio = cooldownMax > 0 ? Math.max(0, Math.min(1, cooldown / cooldownMax)) : 0;
  const r = 14;
  const c = 2 * Math.PI * r;
  return (
    <div
      className={s.fruitCrestRow}
      style={{ "--fruit-color": color, "--fruit-accent": accent } as CSSProperties}
    >
      <div
        className={s.fruitCrest}
        data-cooling={cooldown > 0}
        title={`${fruit} · ${cooldown > 0 ? Math.ceil(cooldown) + "s" : "Ready"}`}
      >
        <svg className={s.crestSvg} viewBox="0 0 36 36" width="34" height="34" aria-hidden="true">
          <polygon
            points="11,2 25,2 34,11 34,25 25,34 11,34 2,25 2,11"
            fill="#091224"
            stroke={cooldown > 0 ? "#4c6180" : color}
            strokeWidth="1.8"
          />
          {ratio > 0 && (
            <circle
              cx="18"
              cy="18"
              r={r}
              fill="none"
              stroke={color}
              strokeWidth="2.4"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - ratio)}
              transform="rotate(-90 18 18)"
              opacity="0.7"
            />
          )}
        </svg>
        <span className={s.crestGlyph}>
          <FruitGlyph fruit={fruit} size={15} />
        </span>
      </div>
      {hakiReady && <span className={s.hakiBadge}>Ready</span>}
    </div>
  );
});

const RelicStrip = memo(function RelicStrip({ statuses }: { statuses: string }) {
  const parts = statuses.split(",");
  return (
    <div className={s.relicStrip} role="list" aria-label="Floor relics">
      <strong aria-hidden="true">Relics</strong>
      {RELIC_ORDER.map((floor, idx) => {
        const status = parts[idx] || "upcoming";
        const label = status === "upcoming" ? "Unseen relic" :
          `${RELICS[floor].name} · ${status === "collected" ? "Equipped" : status === "missed" ? "Sealed" : "Available"}`;
        return (
          <span key={floor} role="listitem" data-status={status} aria-label={label} title={label}>
            {status === "missed" ? <LockKeyhole size={12} aria-hidden /> : <i />}
          </span>
        );
      })}
    </div>
  );
});

function RelicLedger({ game }: { game: Escape }) {
  const ledger = game.relicLedger;
  return (
    <section className={s.ledger} aria-label="Relic ledger">
      <div className={s.ledgerHeading}>
        <strong aria-hidden="true">Relics</strong>
        <span>{collectedRelicCount(ledger)}/7 collected{!game.campaign && ` · ${missedRelicCount(ledger)} sealed`}</span>
      </div>
      <div className={s.relicKey}>
        <span>◇ Unseen</span><span>◈ Available</span><span>◆ Equipped</span>
        {!game.campaign && <span><LockKeyhole size={12} /> Sealed</span>}
      </div>
      <ul>
        {RELIC_ORDER.filter(floor => game.campaign ? game.campaign.visited.has(floor) : floor <= game.level).map(floor => {
          const relic = RELICS[floor];
          const status = ledger[floor];
          const missed = status === "missed";
          const Icon = missed ? LockKeyhole : Gem;
          return (
            <li key={floor} data-status={status}>
              <Icon size={16} aria-hidden />
              <div>
                <strong>{relic.name}</strong>
                <small>{missed ? "Missed · Sealed for this run" : status === "collected" ? relic.shortEffect :
                  game.campaign ? "Unclaimed" : game.boss && game.arenaState === "locked" ? "Behind the shutter · Retry before victory" :
                    "Unclaimed · Find it before leaving"}</small>
              </div>
              <span>{game.campaign ? districts[floor][0] : floor === 6 ? "Gates" : `F${6 - floor}`}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function GreatEscape() {
  const images = useRef<ReturnType<typeof loadPrisonArt> | null>(null);
  const [fruit, pick] = useState<Fruit>("Rubber");
  const [game, start] = useState(() => new Escape("Rubber", "preview"));
  const [, refresh] = useState(0);
  const [save, setSave] = useState<CampaignSave | null>(null);
  const [storageError, setStorageError] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const menu = useRef<HTMLElement>(null);
  const [best, record] = useState(0);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>("keyboard");
  const canvas = useRef<HTMLCanvasElement>(null);
  const keys = useRef(new Set<string>());
  const taps = useRef(new Set<string>());
  const padTracker = useRef(new GamepadTracker());
  const fruitRef = useRef<Fruit>(fruit);
  fruitRef.current = fruit;
  const gameRef = useRef(game);
  gameRef.current = game;
  const gamepadNameRef = useRef<string | null>(null);
  const inputModeRef = useRef<InputMode>("keyboard");
  const audio = useRef<AudioContext | null>(null);
  const sound = useRef<CueFn | null>(null);
  const mutedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const sizeRef = useRef({ w: 1, h: 1, drsScale: 1, lowPower: false });
  const resizeCanvasRef = useRef<(() => void) | null>(null);
  const dpadRef = useRef<{ pointerId: number; active: "left" | "right" | null }>({ pointerId: -1, active: null });
  const leftBtnRef = useRef<HTMLButtonElement | null>(null);
  const rightBtnRef = useRef<HTMLButtonElement | null>(null);

  // Preload core gameplay sprite sheets smoothly once the intro settles,
  // avoiding a 5.7 MB fetch spike on initial paint.
  useEffect(() => {
    if (images.current) return;
    const startLoad = () => {
      if (!images.current) images.current = loadPrisonArt();
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(startLoad, { timeout: 600 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(startLoad, 250);
    return () => window.clearTimeout(timer);
  }, []);

  // Stable canvas ResizeObserver & hardware-aware DPR cap (never reallocates on pause/resume).
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d", { alpha: false });
    if (!ctx) return;

    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const cores = navigator.hardwareConcurrency || 4;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;
    const lowHardware = coarse || cores <= 4 || mem <= 4;
    sizeRef.current.lowPower = lowHardware;
    const baseMaxDpr = coarse ? 1.75 : lowHardware ? 1.5 : 2;
    const pixelBudget = coarse ? 1_100_000 : lowHardware ? 1_450_000 : 2_400_000;

    let appliedW = 0;
    let appliedH = 0;
    const resize = () => {
      const cw = Math.max(1, el.clientWidth);
      const ch = Math.max(1, el.clientHeight);
      sizeRef.current.w = cw;
      sizeRef.current.h = ch;
      const dpr = Math.max(
        1,
        Math.min(
          devicePixelRatio || 1,
          baseMaxDpr,
          Math.max(1, Math.sqrt(pixelBudget / (cw * ch))),
        ) * sizeRef.current.drsScale,
      );
      const nextW = Math.max(1, Math.round(cw * dpr));
      const nextH = Math.max(1, Math.round(ch * dpr));
      if (nextW !== appliedW || nextH !== appliedH) {
        appliedW = nextW;
        appliedH = nextH;
        el.width = nextW;
        el.height = nextH;
      }
      ctx.setTransform(el.width / cw, 0, 0, el.height / ch, 0, 0);
    };
    resizeCanvasRef.current = resize;
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    return () => {
      observer.disconnect();
      resizeCanvasRef.current = null;
    };
  }, []);

  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = sound.current = null;
    },
    [],
  );

  const mode = game.state;

  function setActiveInputMode(next: InputMode) {
    if (inputModeRef.current !== next) {
      inputModeRef.current = next;
      setInputMode(next);
    }
  }

  function syncGamepadLabel(next: string | null) {
    if (gamepadNameRef.current !== next) {
      gamepadNameRef.current = next;
      setGamepadName(next);
    }
  }

  function toggleMute() {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (next) void audio.current?.suspend();
    else void audio.current?.resume();
  }

  function change(state: State) {
    keys.current.clear();
    taps.current.clear();
    padTracker.current.clearTaps();
    gameRef.current.clearBufferedActions();
    gameRef.current.state = state;
    refresh((n) => n + 1);
  }

  function persist(g: Escape) {
    if (!g.campaign) return;
    const data = g.snapshot();
    setSave(data);
    try {
      if (data) localStorage.setItem(saveKey, JSON.stringify(data));
      else localStorage.removeItem(saveKey);
      setStorageError(false);
    } catch { setStorageError(true); }
  }

  function play(run: "new" | "continue" | "timed" = "new") {
    if (save && run === "new" && !replacing) {
      setReplacing(true);
      return;
    }
    setReplacing(false);
    keys.current.clear();
    taps.current.clear();
    padTracker.current.clearTaps();
    const seed = String(Math.random());
    const next = run === "timed" ? new Escape(fruitRef.current, seed) :
      Escape.expedition(fruitRef.current, seed, run === "continue" && save ? save : undefined);
    pick(next.fruit);
    persist(next);
    if (window.AudioContext) {
      const ctx = (audio.current ??= new AudioContext());
      if (!mutedRef.current) void ctx.resume();
      sound.current ??= soundBank(ctx);
      next.cue = (cue, fruit, bossId) => {
        if (!mutedRef.current) sound.current?.(cue, fruit, bossId);
      };
    }
    next.state = "play";
    start(next);
  }

  useEffect(() => {
    try {
      setSave(readCampaign(localStorage.getItem(saveKey)));
      record(Number(localStorage.getItem("arcade:escape:best")) || 0);
    } catch {}
  }, []);

  useEffect(() => {
    const initial = padTracker.current.poll(readGamepads());
    if (initial.connected) {
      syncGamepadLabel(formatGamepadLabel(initial.id));
      setActiveInputMode("gamepad");
    }

    function onConnect(e: GamepadEvent) {
      const pads = readGamepads();
      const polled = padTracker.current.poll(pads.some(Boolean) ? pads : [e.gamepad]);
      const label = formatGamepadLabel(polled.connected ? polled.id : e.gamepad.id);
      syncGamepadLabel(label);
      setActiveInputMode("gamepad");
    }

    function onDisconnect() {
      const polled = padTracker.current.poll(readGamepads());
      if (polled.connected) {
        syncGamepadLabel(formatGamepadLabel(polled.id));
      } else {
        syncGamepadLabel(null);
        setActiveInputMode("keyboard");
        if (gameRef.current.state === "play") change("pause");
      }
    }

    window.addEventListener("gamepadconnected", onConnect);
    window.addEventListener("gamepaddisconnected", onDisconnect);
    return () => {
      window.removeEventListener("gamepadconnected", onConnect);
      window.removeEventListener("gamepaddisconnected", onDisconnect);
    };
  }, []);

  useEffect(() => {
    if (mode === "play" || !gamepadName) return;
    let frame = 0;
    const order = Object.keys(fruits) as Fruit[];

    function pollMenu() {
      const padEvent = padTracker.current.poll(readGamepads());
      if (!padEvent.connected) {
        syncGamepadLabel(null);
        setActiveInputMode("keyboard");
        return;
      }
      if (padEvent.hasActivity) setActiveInputMode("gamepad");

      if ((mode === "pause" || mode === "clear") && game.campaign && menu.current) {
        const buttons = Array.from(menu.current.querySelectorAll<HTMLElement>("button:enabled, a[href], summary"));
        const selected = buttons.indexOf(document.activeElement as HTMLElement);
        const move = padEvent.menuDy || padEvent.menuDx;
        if (move && buttons.length) {
          const start = selected < 0 && move < 0 ? 0 : selected;
          buttons[(start + move + buttons.length) % buttons.length].focus();
        }
        if (selected >= 0 && padEvent.justPressed.jump) {
          buttons[selected].click();
          if (game.state !== mode) return;
          frame = requestAnimationFrame(pollMenu);
          return;
        }
      }
      if (mode === "intro") {
        if (padEvent.menuDx !== 0 || padEvent.menuDy !== 0) {
          pick((current) => {
            const idx = order.indexOf(current);
            if (idx < 0) return order[0];
            if (padEvent.menuDy !== 0) return order[(idx + padEvent.menuDy + order.length) % order.length];
            return order[(idx + padEvent.menuDx + order.length) % order.length];
          });
        }
        if (padEvent.justPressed.jump || padEvent.justPressed.pause) {
          play(save ? "continue" : "new");
          return;
        }
        if (save && padEvent.justPressed.skill) {
          play("new");
          return;
        }
        if (padEvent.justPressed.attack) {
          play("timed");
          return;
        }
      } else if (mode === "pause") {
        if (
          padEvent.justPressed.pause ||
          padEvent.justPressed.jump ||
          padEvent.justPressed.heal
        ) {
          change("play");
          return;
        }
      } else if (mode === "clear") {
        if (padEvent.justPressed.jump || padEvent.justPressed.pause) {
          game.next();
          change(game.state);
          return;
        }
      } else if (mode === "lost") {
        if (padEvent.justPressed.jump || padEvent.justPressed.pause) {
          if (game.retries > 0 && game.remaining > 0) {
            game.retry();
            change(game.state);
          } else {
            change("intro");
          }
          return;
        }
        if (padEvent.justPressed.heal) {
          change("intro");
          return;
        }
      } else if (mode === "won") {
        if (
          padEvent.justPressed.jump ||
          padEvent.justPressed.pause ||
          padEvent.justPressed.heal
        ) {
          change("intro");
          return;
        }
      }

      frame = requestAnimationFrame(pollMenu);
    }

    frame = requestAnimationFrame(pollMenu);
    return () => cancelAnimationFrame(frame);
  }, [game, mode, gamepadName, save, replacing]);

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d", { alpha: false })!;
    const assets = mode === "intro" ? images.current : (images.current ??= loadPrisonArt());
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const STEP = 1 / 60;
    let frame = 0,
      prev = 0,
      acc = 0,
      hud = 0,
      lastHudKey = "",
      savedRevision = game.campaign?.revision,
      slowFrames = 0,
      fastFrames = 0,
      avgDrawMs = 6;
    if (game.campaign && mode !== "intro") persist(game);
    const hudKey = () => {
      const objective = game.campaign ? guide(game) : undefined;
      return [
        game.hp,
        game.grit,
        Math.round(game.focus * 20),
        game.shadeReady ? 1 : 0,
        Math.round(game.shadeCooldown * 10),
        Math.round(game.cooldown * 10),
        game.dashDelay > 0 ? 1 : 0,
        game.parryTimer > 0,
        game.parryCooldown > 0 || game.parryAirUsed,
        game.chargeReady,
        game.riposteTimer > 0,
        game.relicWarning,
        game.relicLedger[game.blueprint.relic.floor],
        game.level,
        game.key ? 1 : 0,
        game.saved.length,
        game.campaign ? Math.floor(game.elapsed) : Math.max(0, Math.ceil(game.remaining)),
        game.callBanner > 0, game.campaign?.revision, game.story, game.storyTime > 0, game.place,
        objective?.step, objective?.arrow, objective?.target,
        game.checkpointBanner > 0 ? 1 : 0,
        game.local < 4 ? 1 : 0,
        game.arenaState,
        game.phase,
        game.bossLastPhase,
        game.bossHits,
        game.bossCombo,
        game.chief?.hp ?? 0,
        (game.chief?.stagger ?? 0) > 0 ? 1 : 0,
      ].join("|");
    };
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const paint = (stepDt = 0) => {
      const activeAssets = images.current;
      const { w, h, lowPower } = sizeRef.current;
      const prompt = inputModeRef.current === "gamepad" ? "gamepad" : coarsePointer ? "touch" : "keyboard";
      if (mode !== "intro" && activeAssets && w && h) {
        draw(ctx, game, w, h, activeAssets, reduce, stepDt, prompt, lowPower);
      }
    };
    const unsubAssets = assets ? assets.onAssetLoad(() => paint(0)) : undefined;
    if (mode !== "intro") paint(0);
    function tick(now: number) {
      const frameDelta = prev ? now - prev : 16.67;
      acc += prev ? Math.min(frameDelta / 1000, 0.08) : STEP;
      prev = now;
      const held = keys.current;
      // Only invoke navigator.getGamepads() when a controller is connected,
      // eliminating synchronous browser IPC overhead on keyboard & mobile devices.
      if (gamepadNameRef.current) {
        const padEvent = padTracker.current.poll(readGamepads());
        if (padEvent.connected) {
          syncGamepadLabel(formatGamepadLabel(padEvent.id));
          if (padEvent.hasActivity) setActiveInputMode("gamepad");
          if (padEvent.justPressed.pause) {
            change("pause");
            return;
          }
        } else {
          syncGamepadLabel(null);
          setActiveInputMode("keyboard");
        }
      }
      let steps = 0;
      if (acc >= STEP - 0.002 && game.state === "play") {
        while (steps < 3 && (steps === 0 ? acc >= STEP - 0.002 : acc >= STEP) && game.state === "play") {
          const pressed = (k: string) => held.has(k) || taps.current.has(k);
          const kbInput = {
            dir: Number(held.has("right")) - Number(held.has("left")),
            hit: pressed("hit") || pressed("upper") || pressed("dive"),
            aim: pressed("upper") || pressed("up") ? -1 : pressed("dive") || pressed("down") ? 1 : 0,
            dash: taps.current.has("dash"),
            parry: taps.current.has("parry"),
            heal: pressed("heal"),
            jumpHeld: held.has("jump"),
            jump: taps.current.has("jump"),
            cast: taps.current.has("cast"),
          };
          const merged = gamepadNameRef.current
            ? mergeInputs(kbInput, padTracker.current.consumeGameplayInput())
            : kbInput;
          game.step(STEP, merged);
          taps.current.clear();
          acc = Math.max(0, acc - STEP);
          if (acc < 0.0022) acc = 0;
          steps++;
        }
      }
      if (game.campaign && savedRevision !== game.campaign.revision) {
        savedRevision = game.campaign.revision;
        persist(game);
      }
      if (steps > 0) {
        const t0 = performance.now();
        paint(game.campaign && game.freeze > 0 ? 0 : steps * STEP);
        const drawMs = performance.now() - t0;
        avgDrawMs = avgDrawMs * 0.9 + drawMs * 0.1;

        // Real-time Dynamic Resolution Scaling (DRS) + Quality Governor:
        // Keeps potato laptops & phones locked near 60fps without manual settings.
        if (frameDelta < 100) {
          if (avgDrawMs > 12.5 || frameDelta > 22) {
            slowFrames++;
            fastFrames = 0;
            if (slowFrames >= 45) {
              slowFrames = 0;
              if (!sizeRef.current.lowPower) {
                sizeRef.current.lowPower = true;
              } else if (sizeRef.current.drsScale > 0.74) {
                sizeRef.current.drsScale = sizeRef.current.drsScale > 0.9 ? 0.84 : 0.72;
                resizeCanvasRef.current?.();
              }
            }
          } else if (avgDrawMs < 6.5 && frameDelta < 18.2) {
            fastFrames++;
            slowFrames = Math.max(0, slowFrames - 1);
            if (fastFrames >= 200 && sizeRef.current.drsScale < 1) {
              fastFrames = 0;
              sizeRef.current.drsScale = sizeRef.current.drsScale < 0.8 ? 0.85 : 1;
              resizeCanvasRef.current?.();
            }
          }
        }
      }
      if (game.state !== "play") {
        if (game.state === "won" && !game.campaign) {
          const n = Math.ceil(game.elapsed);
          record((old) => (!old || n < old ? n : old));
          try {
            const prevBest = Number(localStorage.getItem("arcade:escape:best"));
            if (!prevBest || n < prevBest) localStorage.setItem("arcade:escape:best", String(n));
          } catch {}
        }
        change(game.state);
        return;
      }
      if (steps > 0 && now - hud > 65) {
        const nextHudKey = hudKey();
        if (nextHudKey !== lastHudKey) {
          lastHudKey = nextHudKey;
          refresh((n) => n + 1);
        }
        hud = now;
      }
      frame = requestAnimationFrame(tick);
    }
    if (mode === "play") frame = requestAnimationFrame(tick);
    function down(e: KeyboardEvent) {
      if ((e.code === "Escape" || e.code === "KeyM") && !e.repeat) {
        setActiveInputMode("keyboard");
        if (game.state === "play") change("pause");
        else if (game.state === "pause") change("play");
        return;
      }
      if (e.code === "KeyH" && !e.repeat && (game.state === "play" || game.state === "pause")) {
        e.preventDefault();
        game.showHitboxes = !game.showHitboxes;
        paint(0);
        return;
      }
      const action = bindings[e.code];
      if (!action || game.state !== "play") return;
      e.preventDefault();
      setActiveInputMode("keyboard");
      if (!e.repeat) {
        keys.current.add(action);
        taps.current.add(action);
      }
    }
    function up(e: KeyboardEvent) {
      keys.current.delete(bindings[e.code]);
    }
    function pause() {
      if (game.state === "play") change("pause");
    }
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", pause);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      cancelAnimationFrame(frame);
      unsubAssets?.();
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", pause);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [game, mode]);

  const [floor, hint] = floors[game.level];
  const quest = game.campaign && mode === "play" && game.arenaState !== "locked" ? guide(game) : null;
  const rescued = game.saved.length > game.checkpoint.saved.length;
  const bossMax = game.chief?.max ?? 0;
  const bossHp = game.chief?.hp ?? 0;
  const bossPct = bossMax > 0 ? Math.max(0, Math.min(100, (bossHp / bossMax) * 100)) : 0;
  const bossStagger = game.chief?.stagger ?? 0;
  const cfg = game.activeBossConfig;
  const phase = game.bossLastPhase;
  const posture = bossStagger > 0 ? 1 : Math.min(1, Math.max(
    game.bossHits / cfg.staggerTotal, game.bossCombo / cfg.staggerCombo,
  ));

  const relicStatuses = RELIC_ORDER.map((floorId) => {
    const unknown = game.campaign ? !game.campaign.visited.has(floorId) : floorId > game.level;
    return unknown && game.relicLedger[floorId] === "available" ? "upcoming" : game.relicLedger[floorId];
  }).join(",");

  function setDpadDir(next: "left" | "right" | null) {
    const cur = dpadRef.current.active;
    if (cur === next) return;
    if (cur) {
      keys.current.delete(cur);
      const prevBtn = cur === "left" ? leftBtnRef.current : rightBtnRef.current;
      if (prevBtn) delete prevBtn.dataset.pressed;
    }
    dpadRef.current.active = next;
    if (next) {
      keys.current.add(next);
      taps.current.add(next);
      const nextBtn = next === "left" ? leftBtnRef.current : rightBtnRef.current;
      if (nextBtn) nextBtn.dataset.pressed = "1";
    }
  }

  function updateDpadFromPoint(clientX: number) {
    const lRect = leftBtnRef.current?.getBoundingClientRect();
    const rRect = rightBtnRef.current?.getBoundingClientRect();
    if (!lRect || !rRect) return;
    const mid = (lRect.right + rRect.left) * 0.5;
    setDpadDir(clientX < mid ? "left" : "right");
  }

  return (
    <main className={s.root} id="main-content" data-expedition={!!game.campaign} data-playing={mode !== "intro"}>
      <canvas
        ref={canvas}
        aria-label="Prison platformer. Use A or D to move, Space to jump, Shift to dash, J to attack, E, U or Z to parry, K for Devil Fruit, F to heal. On controller use Left Stick to move and aim, A to jump, X to attack, LB or Y to parry, B to heal, RT to dash, RB for Devil Fruit and Start to pause."
      />
      {mode === "intro" ? (
        <section className={s.intro}>
          <div className={s.introTop}>
            <Link prefetch={false} href="/#gl-arcade">
              <ArrowLeft size={17} /> Arcade
            </Link>
            {gamepadName && (
              <span className={s.padBadge} role="status">
                <Gamepad2 size={15} aria-hidden="true" />
                <span>{gamepadName}</span>
              </span>
            )}
          </div>
          <div className={s.start}>
            <h1 className={s.masthead}>The Great Escape</h1>
            <b className={s.arc}>Impel Down</b>
            <p className={s.pitch}>Rescue your crew, break the six moorings and get past Warden Magellan.</p>
            <fieldset className={s.fruitGrid}>
              <legend>Choose a Devil Fruit{inputMode === "gamepad" ? " · D-Pad" : ""}</legend>
              {(Object.keys(fruits) as Fruit[]).map((f, i) => (
                <button key={f} type="button" aria-pressed={fruit === f}
                  className={s.fruitCard} onClick={() => pick(f)} title={fruits[f]}>
                  <span aria-hidden="true" style={{ backgroundPosition: (i * 100 / 3) + "% center" }} />
                  {f}
                </button>
              ))}
            </fieldset>
            <p className={s.help} aria-live="polite">{fruits[fruit]}</p>
            <div className={s.ctaRow}>
              {save && <button className={s.go} onClick={() => play("continue")}>
                Continue <ArrowRight />
              </button>}
              <button className={save ? s.secondary : s.go} onClick={() => play()}>
                {save && inputMode === "gamepad" && "RB · "}{save ? replacing ? "Replace saved expedition?" : "New expedition" : "Break out"}
                {!save && <ArrowRight />}
              </button>
              <button className={s.secondary} onClick={() => play("timed")}>
                {inputMode === "gamepad" && "X · "}Timed run · 6:30
              </button>
              {!save && <small>Expedition autosaves on this device</small>}
              {save && <small>{save.fruit} · {save.cleared.length}/6 chains broken</small>}
              {best > 0 && <small>Fastest timed run · {format(best)}</small>}
              {storageError && <small>Storage unavailable · Saved in this tab only</small>}
            </div>
          </div>
          <small className={s.keyHelp}>
            {inputMode === "gamepad"
              ? "LS Move · A Jump · RT Dash · X Attack · RB Fruit · B Heal · LB Parry · Start Chart"
              : "A/D Move · Space Jump · Shift Dash · J Attack · K Fruit · F Heal · E Parry · M Chart"}
          </small>
          <small className={s.touchHelp}>Tap Jump twice to leap higher. Use Dive to bounce off guards.</small>
        </section>
      ) : (
        <>
          <header className={s.hud}>
            <div className={s.hkLeft}>
              <div className={s.hkOrbCol}>
                <SoulOrb
                  grit={game.grit}
                  maxGrit={game.maxGrit}
                  focus={game.focus}
                  healDuration={game.healDuration}
                  shadeReady={game.shadeReady}
                  shadeCooldown={game.shadeCooldown}
                  shadeCooldownMax={game.shadeCooldownMax}
                  inputMode={inputMode}
                />
                <FruitCrest
                  fruit={game.fruit}
                  color={game.spec.color}
                  accent={game.spec.accent}
                  cooldown={game.cooldown}
                  cooldownMax={game.cooldownMax}
                  hakiReady={game.grit >= 3}
                />
              </div>

              <div>
                <MaskRow hp={game.hp} />
                <RelicStrip statuses={relicStatuses} />
              </div>
            </div>

            {/* Top-Right Compact Status */}
            <div className={s.hkRight}>
              <div className={s.statusStrip}>
                <span className={s.floorBadge}>
                  {game.campaign ? <>
                    <strong>{game.place}</strong>
                    <em>{game.campaign.cleared.size >= 6 ? "Afloat" : `${game.campaign.cleared.size}/6 chains`}</em>
                  </> : <>
                    <strong>{game.boss ? "Gates of Justice" : `Floor ${6 - game.level}`}</strong>
                    {!game.boss && <em>{floor}</em>}
                  </>}
                </span>

                {!game.campaign && !game.boss && (
                  <span
                    className={s.keyPip}
                    data-lit={game.key}
                    title={game.key ? "Gate key acquired" : `Defeat ${game.activeBossConfig.name}`}
                    aria-label={game.key ? "Gate key acquired" : "No gate key"}
                  >
                    <KeyRound size={14} />
                  </span>
                )}

                <span className={s.crewCount}>{game.saved.length}/6 crew</span>

                <time className={s.timer} data-urgent={game.remaining <= 45}>
                  {format(game.campaign ? Math.floor(game.elapsed) : Math.max(0, Math.ceil(game.remaining)))}
                </time>
              </div>

              <div className={s.iconActions}>
                {gamepadName && (
                  <span
                    className={s.padIcon}
                    title={`${gamepadName} connected · LS Move/Aim · A Jump · X Attack · LB/Y Parry · B Heal · RT Dash · RB Skill · Start Pause`}
                    aria-label={`${gamepadName} connected`}
                  >
                    <Gamepad2 size={16} aria-hidden="true" />
                  </span>
                )}
                <button
                  type="button"
                  className={s.iconBtn}
                  aria-label={muted ? "Enable sound" : "Mute sound"}
                  onClick={toggleMute}
                >
                  {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
                <button
                  type="button"
                  className={s.iconBtn}
                  aria-label="Pause"
                  title={game.campaign ? "Prison chart · M" : "Pause"}
                  disabled={mode !== "play"}
                  onClick={() => change("pause")}
                >
                  <Pause size={16} />
                </button>
              </div>
            </div>
          </header>

          {mode === "play" && (
            <>
              {quest && <aside className={s.bearing} aria-label="Current objective">
                <b aria-hidden>{quest.arrow}</b>
                <div><strong>{quest.target}</strong><span>{quest.step}</span></div>
              </aside>}
              {game.relicWarning && (
                <div className={s.relicWarning} role="status">
                  <Gem size={16} aria-hidden />
                  {game.boss ? "Unclaimed relic · Shutter locks ahead" : "Unclaimed relic · Leaving seals it for this run"}
                </div>
              )}
              {!game.relicWarning && game.checkpointBanner > 0 && game.arenaState !== "locked" && (
                <div className={s.checkpointToast} role="status" aria-live="polite">
                  <span className={s.checkpointSigil} aria-hidden="true" />
                  <span>{game.campaign ? "Safe cell · Health restored" : "Safe cell · Checkpoint"}</span>
                </div>
              )}

              {!game.relicWarning && !game.checkpointBanner && game.arenaState !== "locked" &&
                (game.callBanner > 0 ? <p className={s.hint}>Wick learnt {bells[game.campaign!.equipped].name} · {bells[game.campaign!.equipped].effect}</p> :
                  game.storyTime > 0 ? <p className={s.hint} role="status">{game.story}</p> :
                  game.local < 4 && <p className={s.hint}>{game.campaign ?
                    game.campaign.rest >= camps.length && !game.campaign.cleared.has(game.level) ? districts[game.level][2] :
                      game.campaign.cleared.size ? objective(game.campaign.cleared.size) :
                        game.saved.includes(0) ? "Patch is aboard. Break the six chains to free the Sunny." : "Break six chains to free the Thousand Sunny. Find Patch on the quay." : hint}</p>)}

              {/* Boss Health Bar */}
              {game.arenaState === "locked" && bossMax > 0 && (
                <section
                  className={s.bossBar}
                  data-boss={game.activeBossConfig.id}
                  data-phase={phase}
                  aria-label={`${game.activeBossConfig.name} health`}
                  style={
                    {
                      "--boss-primary": game.activeBossConfig.primary,
                      "--boss-accent": game.activeBossConfig.accent,
                    } as CSSProperties
                  }
                >
                  <span className={s.bossPortrait} aria-hidden="true"
                    style={{ backgroundPositionY: (game.level * 100 / 12) + "%" }} />
                  <div className={s.bossMeta}>
                    <div className={s.bossTitleGroup}>
                      <span className={s.phaseBadge}>P{phase}</span>
                      <span className={s.bossName}>
                        {game.activeBossConfig.name.toUpperCase()}
                      </span>
                      <span className={s.bossPhase}>
                        {cfg.phaseNames[phase - 1] ?? cfg.title}
                      </span>
                    </div>
                    {bossStagger > 0 && (
                      <span className={s.staggerBadge}>STAGGERED — HEAL OR PUNISH</span>
                    )}
                  </div>
                  <div className={s.bossTrack}>
                    <div className={s.bossTrail} style={{ transform: `scaleX(${bossPct / 100})` }} />
                    <div
                      className={s.bossFill}
                      data-phase={phase}
                      style={{ transform: `scaleX(${bossPct / 100})` }}
                    />
                    {game.activeBossConfig.phases.map((threshold) => {
                      const notchPct = (threshold / bossMax) * 100;
                      if (notchPct <= 0 || notchPct >= 100) return null;
                      return (
                        <i
                          key={threshold}
                          className={s.bossNotch}
                          style={{ left: `${notchPct}%` }}
                        />
                      );
                    })}
                  </div>
                  <div
                    className={s.postureTrack}
                    role="meter"
                    aria-label="Boss posture"
                    aria-valuenow={Math.round(posture * 100)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    data-broken={bossStagger > 0}
                  >
                    <i style={{ transform: `scaleX(${posture})` }} />
                  </div>
                </section>
              )}

              <div className={s.controls} data-quiet={!!game.campaign && (game.local >= 4 || game.arenaState === "locked")}>
                {controlGroups.map(({ label, controls }) => (
                  <div key={label} role="group" aria-label={label}>
                    {controls.map(([key, Icon, name, shortcut, padShortcut]) => {
                      const isDir = key === "left" || key === "right";
                      return (
                        <button
                          key={key}
                          ref={key === "left" ? leftBtnRef : key === "right" ? rightBtnRef : undefined}
                          type="button"
                          aria-label={name}
                          data-action={key}
                          data-ready={key === "parry" ? game.parryTimer > 0 :
                            key === "hit" && (game.riposteTimer > 0 || game.chargeReady)}
                          data-cooling={
                            key === "parry" ? game.parryCooldown > 0 || game.parryAirUsed :
                            key === "dash"
                              ? game.dashDelay > 0
                              : key === "heal"
                                ? game.grit < 3 || game.hp === game.maxHp
                                : key === "cast" && game.grit < 3 && game.cooldown > 0
                          }
                          onContextMenu={(e) => e.preventDefault()}
                          onPointerDown={(e) => {
                            e.preventDefault();
                            try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                            if (isDir) {
                              dpadRef.current.pointerId = e.pointerId;
                              setDpadDir(key);
                            } else {
                              e.currentTarget.dataset.pressed = "1";
                              keys.current.add(key);
                              taps.current.add(key);
                            }
                          }}
                          onPointerMove={isDir ? (e) => {
                            if (dpadRef.current.pointerId === e.pointerId) {
                              updateDpadFromPoint(e.clientX);
                            }
                          } : undefined}
                          onPointerUp={(e) => {
                            if (isDir) {
                              if (dpadRef.current.pointerId === e.pointerId) {
                                dpadRef.current.pointerId = -1;
                                setDpadDir(null);
                              }
                            } else {
                              delete e.currentTarget.dataset.pressed;
                              keys.current.delete(key);
                            }
                          }}
                          onPointerCancel={(e) => {
                            if (isDir) {
                              if (dpadRef.current.pointerId === e.pointerId) {
                                dpadRef.current.pointerId = -1;
                                setDpadDir(null);
                              }
                            } else {
                              delete e.currentTarget.dataset.pressed;
                              keys.current.delete(key);
                            }
                          }}
                          onLostPointerCapture={(e) => {
                            if (isDir) {
                              if (dpadRef.current.pointerId === e.pointerId) {
                                dpadRef.current.pointerId = -1;
                                setDpadDir(null);
                              }
                            } else {
                              delete e.currentTarget.dataset.pressed;
                              keys.current.delete(key);
                            }
                          }}
                        >
                          <Icon size={21} />
                          <span>
                            {key === "cast"
                              ? game.grit >= 3 ? "Haki" : game.cooldown > 0
                                ? Math.ceil(game.cooldown) + "s"
                                : fruit
                              : key === "heal" && game.focus > 0
                                ? Math.floor((game.focus / game.healDuration) * 100) + "%"
                                : key === "hit" && game.chargeReady ? "Release"
                                : key === "hit" && game.riposteTimer > 0 ? "Riposte" : name}
                          </span>
                          <kbd data-pad={inputMode === "gamepad"}>
                            {inputMode === "gamepad" ? padShortcut : shortcut}
                          </kbd>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </>
          )}

          {mode !== "play" && (
            <section className={s.overlay} ref={menu} key={mode}>
              <div className={game.campaign ? `${s.sheet} ${s.campaignSheet}` : s.sheet}>
                <b>
                  {game.campaign ? game.place : floor} · {format(Math.floor(game.elapsed))}
                </b>
                <h2>
                  {mode === "clear"
                    ? "Gate breached"
                    : mode === "pause"
                      ? game.campaign ? "Prison chart" : "Paused"
                      : mode === "won"
                        ? "You escaped!"
                        : "Captured"}
                </h2>
                {game.campaign && storageError && <p role="alert">Storage unavailable · Saved in this tab only</p>}
                {game.campaign && mode === "pause" && <>
                  <nav className={s.session} aria-label="Session">
                    <button autoFocus onClick={() => change("play")}>Resume</button>
                    <button onClick={() => change("intro")}>Save &amp; quit</button>
                    <Link prefetch={false} href="/#gl-arcade">Arcade</Link>
                  </nav>
                  <PrisonChart game={game} onChange={() => { persist(game); change(game.state); }} />
                </>}
                {mode === "clear" && !game.campaign && (
                  <>
                    <p>
                      {game.activeBossConfig.name} felled ·{" "}
                      {rescued ? mates[game.mate].join(" · ") : "A prisoner was left behind."}
                    </p>
                    <p>
                      Up next ·{" "}
                      {game.level + 1 === 6
                        ? "Gates of Justice"
                        : `Floor ${6 - (game.level + 1)} · ${floors[game.level + 1][0]}`}
                      <br />
                      {floors[game.level + 1][1]}
                      <br />
                      <small className={s.nextBossLine}>
                        Boss {game.level + 2}/7 · {BOSS_CONFIGS[game.level + 1].name} —{" "}
                        {BOSS_CONFIGS[game.level + 1].title}
                      </small>
                    </p>
                    <button
                      className={s.go}
                      onClick={() => {
                        game.next();
                        change(game.state);
                      }}
                    >
                      Climb up <ArrowUp />
                      {inputMode === "gamepad" && <kbd className={s.btnKbd}>A</kbd>}
                    </button>
                  </>
                )}
                {mode === "pause" && (
                  <>
                    <details open={!game.campaign}>
                    <summary>Controls &amp; abilities</summary>
                    <p>Hits and parries build Haki in the orb. Spend 3 to heal or use an Art. Gold relics stay equipped for the run.</p>
                    <p>{game.campaign ? "Stand in steam to rise. Hold Down and Jump to descend through a brass grate. On touch, hold Dive and Jump." : hint}</p>
                    {inputMode === "gamepad" ? (
                      <>
                        <p>
                          <b>Left Stick</b> Move &amp; Aim · <b>A</b> Jump, Double-Jump &amp;
                          Wall-Jump · <b>RT</b> Shade Dash through hazards.
                        </p>
                        <p>
                          <b>X (+ ↑/↓)</b> 4-Dir Attack &amp; Pogo off buzzsaws, Dash Crystals,
                          lanterns, or guards. <b>RB (+ ↑/↓)</b> Devil Fruit Skill (or Haki Art at
                          3+ Haki). Hold <b>B</b> to Focus Heal.
                        </p>
                      </>
                    ) : (
                      <>
                        <p>
                          <b>A/D</b> Move · <b>Space</b> Jump, Double-Jump &amp; Wall-Jump Chimneys
                          · <b>Shift/L</b> Shade Dash through hazards.
                        </p>
                        <p>
                          <b>J/X + W/S</b> 4-Dir Attack &amp; Pogo off buzzsaws, Dash Crystals,
                          lanterns, or guards. <b>K/C + W/S</b> Devil Fruit (or Haki Art at 3+
                          Haki). Hold <b>F</b> to Focus Heal.
                        </p>
                        <p className={s.padNote}>
                          <b>Controller</b> Left Stick Move/Aim · <b>A</b> Jump · <b>X</b> Attack ·{" "}
                          <b>B</b> Heal · <b>RT</b> Dash · <b>RB</b> Skill · <b>LB/Y</b> Parry · <b>Start</b> Pause
                        </p>
                      </>
                    )}
                    <p>
                      <b>Parry ({inputMode === "gamepad" ? "LB/Y" : "E/U/Z"})</b> just before impact.
                      Face the attack on the ground or parry in any direction in the air. Slash to riposte.
                    </p>
                    <p>
                      {game.campaign ? "Hold Up or Down while still to look. The gold compass points to your next objective." :
                        "Look for one relic per floor. Leaving seals it for this run."}{" "}
                      With Soru, hold Up (Rise on touch) + Dash. With Busoshoku, hold and release Attack.
                    </p>
                    </details>
                    {!game.campaign && <button className={s.go} onClick={() => change("play")}>
                      Resume
                      {inputMode === "gamepad" && <kbd className={s.btnKbd}>A</kbd>}
                    </button>}
                  </>
                )}
                {mode === "lost" && (
                  <>
                    <p>
                      {game.reason} · {game.kills} defeated
                    </p>
                    {game.campaign && <p>{game.arenaState === "locked" ? districts[game.level][2] : objective(game.campaign.cleared.size)}
                      {game.campaign.lost && ` Recover ${game.campaign.lost.grit} Haki at the blue ring before your next defeat.`}</p>}
                    {game.retries > 0 && game.remaining > 0 && (
                      <button
                        className={s.go}
                        onClick={() => {
                          game.retry();
                          change(game.state);
                        }}
                      >
                        {game.campaign ? game.arenaState === "locked" ? "Retry boss" : "Try again" : `Retry floor (${game.retries})`}
                        {inputMode === "gamepad" && <kbd className={s.btnKbd}>A</kbd>}
                      </button>
                    )}
                  </>
                )}
                {mode === "won" && (
                  <p>
                    {game.campaign ? (game.saved.length === 6 ?
                      "All six aboard. Bells raises the patched sail and the Sunny slips past the sea wall." :
                      `The Sunny clears the sea wall. You got ${game.saved.length} of your six crewmates out.`) :
                     game.saved.length === 6
                      ? "No one left behind. Your crew escaped aboard the Sunny!"
                      : "You sailed out on the Sunny with " +
                        game.saved.length +
                        " rescued prisoners."}
                    <br />
                    {game.kills} defeated · {game.campaign ? `${game.campaign.calls.size}/3 bells · ${game.deaths} captures` : `Best ${format(best)}`}
                  </p>
                )}
                {(mode === "pause" || mode === "won" || mode === "clear") && <RelicLedger game={game} />}
                {!(game.campaign && mode === "pause") && <div className={s.links}>
                  <button onClick={() => change("intro")}>
                    {game.campaign && mode !== "won" ? "Save & quit" : "New run"}
                    {inputMode === "gamepad" && (mode === "won" || (mode === "lost" && (game.retries <= 0 || game.remaining <= 0))) && (
                      <kbd className={s.linkKbd}>A</kbd>
                    )}
                    {inputMode === "gamepad" && mode === "lost" && game.retries > 0 && game.remaining > 0 && (
                      <kbd className={s.linkKbd}>B</kbd>
                    )}
                  </button>
                  <Link prefetch={false} href="/#gl-arcade">
                    Arcade
                  </Link>
                </div>}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
