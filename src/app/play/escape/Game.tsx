"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
  Volume2,
  VolumeX,
} from "lucide-react";
import { Escape, floors, fruits, Fruit, mates, State } from "./engine";
import { soundBank } from "./sound";
import { draw } from "./paint";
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
  ShiftLeft: "dash",
  ShiftRight: "dash",
  KeyL: "dash",
  Space: "jump",
  KeyJ: "hit",
  KeyK: "cast",
  KeyX: "hit",
  KeyC: "cast",
};
const controls = [
  ["left", ArrowLeft, "Left", "A"],
  ["right", ArrowRight, "Right", "D"],
  ["heal", HeartPulse, "Heal", "F"],
  ["upper", ArrowUpFromLine, "Rise", "W+J"],
  ["dive", ArrowDownToLine, "Dive", "S+J"],
  ["dash", ChevronsRight, "Dash", "Shift"],
  ["cast", Zap, "Fruit", "K"],
  ["jump", ArrowUp, "Jump", "Space"],
  ["hit", Swords, "Slash", "J"],
] as const;

export default function GreatEscape() {
  const [fruit, pick] = useState<Fruit>("Rubber");
  const [game, start] = useState(() => new Escape("Rubber", "preview"));
  const [, refresh] = useState(0);
  const [best, record] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const keys = useRef(new Set<string>());
  const taps = useRef(new Set<string>());
  const audio = useRef<AudioContext | null>(null);
  const [muted, mute] = useState(false);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  const mode = game.state;
  function change(state: State) {
    keys.current.clear();
    taps.current.clear();
    game.state = state;
    refresh((n) => n + 1);
  }
  function play() {
    const next = new Escape(fruit, String(Math.random()));
    if (window.AudioContext) {
      const ctx = (audio.current ??= new AudioContext());
      if (!muted) void ctx.resume();
      next.cue = soundBank(ctx);
    }
    next.state = "play";
    start(next);
  }
  useEffect(() => {
    try {
      record(Number(localStorage.getItem("arcade:escape:best")) || 0);
    } catch {}
  }, []);
  useEffect(() => {
    const el = canvas.current!,
      ctx = el.getContext("2d")!,
      art = new Image();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 1,
      h = 1,
      frame = 0,
      prev = 0,
      acc = 0,
      hud = 0;
    const paint = () => {
      if (w && h) draw(ctx, game, w, h, art, reduce);
    };
    function resize() {
      const dpr = Math.min(2, devicePixelRatio);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = w * dpr;
      el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint();
    }
    art.onload = paint;
    art.src = "/arcade/prison.webp";
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    function tick(now: number) {
      acc += prev ? Math.min((now - prev) / 1000, 0.1) : 0;
      prev = now;
      const held = keys.current;
      while (acc >= 1 / 60 && game.state === "play") {
        const pressed = (k: string) => held.has(k) || taps.current.has(k);
        game.step(1 / 60, {
          dir: Number(held.has("right")) - Number(held.has("left")),
          hit: pressed("hit") || pressed("upper") || pressed("dive"),
          aim: pressed("upper") || pressed("up") ? -1 : pressed("dive") || pressed("down") ? 1 : 0,
          dash: taps.current.has("dash"),
          heal: pressed("heal"),
          jumpHeld: held.has("jump"),
          jump: taps.current.has("jump"),
          cast: taps.current.has("cast"),
        });
        taps.current.clear();
        acc -= 1 / 60;
      }
      paint();
      if (game.state !== "play") {
        if (game.state === "won") {
          const n = Math.ceil(game.elapsed);
          record((old) => (!old || n < old ? n : old));
          try {
            const prev = Number(localStorage.getItem("arcade:escape:best"));
            if (!prev || n < prev) localStorage.setItem("arcade:escape:best", String(n));
          } catch {}
        }
        change(game.state);
        return;
      }
      if (now - hud > 75) {
        refresh((n) => n + 1);
        hud = now;
      }
      frame = requestAnimationFrame(tick);
    }
    if (mode === "play") frame = requestAnimationFrame(tick);
    function down(e: KeyboardEvent) {
      if (e.code === "Escape" && !e.repeat) {
        if (game.state === "play") change("pause");
        else if (game.state === "pause") change("play");
        return;
      }
      const action = bindings[e.code];
      if (!action || game.state !== "play") return;
      e.preventDefault();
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
      art.onload = null;
      observer.disconnect();
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", pause);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [game, mode]);
  const [floor, hint] = floors[game.level];
  const rescued = game.saved.length > game.checkpoint.saved.length;
  return (
    <main className={s.root} id="main-content">
      <canvas
        ref={canvas}
        aria-label="Prison platformer. Move with A or D. Space to double jump, J to strike, K for your fruit."
      />
      {mode === "intro" ? (
        <section className={s.intro}>
          <Link prefetch={false} href="/#gl-arcade">
            <ArrowLeft size={17} /> Arcade
          </Link>
          <div className={s.start}>
            <b>Impel Down · Prison break</b>
            <h1>
              The Great <span>Escape</span>
            </h1>
            <p>
              Break through six prison floors and beat the Warden before the execution bell rings.
            </p>
            <fieldset>
              <legend>Choose a Devil Fruit</legend>
              {(Object.keys(fruits) as Fruit[]).map((f) => (
                <button key={f} aria-pressed={fruit === f} onClick={() => pick(f)}>
                  {f}
                </button>
              ))}
            </fieldset>
            <p className={s.help}>{fruits[fruit]}</p>
            <button className={s.go} onClick={play}>
              Break out <ArrowRight />
            </button>
            {best > 0 && <small>Fastest escape · {format(best)}</small>}
          </div>
          <small className={s.touchHelp}>
            Hold Slash to attack. Tap Jump twice to double jump, then Dive to bounce off guards.
          </small>
          <small className={s.keyHelp}>
            A / D to move · Space to double jump · J to slash · W / S to aim · Shift to dash · K for
            fruit · Hold F to heal
          </small>
        </section>
      ) : (
        <>
          <header>
            <div className={s.health}>
              <strong>
                {"♥".repeat(Math.max(0, game.hp))}
                <span>{"♡".repeat(Math.max(0, 9 - game.hp))}</span>
              </strong>
              <small>
                <span className={s.grit} aria-label={game.grit + " of 9 grit"}>
                  {Array.from({ length: 9 }, (_, i) => (
                    <i key={i} data-lit={game.grit > i} />
                  ))}
                </span>
                {game.saved.length} rescued · {game.kills} defeated
              </small>
            </div>
            <div className={s.floor}>
              <b>
                {game.boss ? "Surface" : "Floor " + (6 - game.level)} · {floor}
              </b>
              <small>
                {game.boss
                  ? ["", "Executioner", "Poison tide", "Absolute Justice"][game.phase]
                  : game.key
                    ? "Gate open →"
                    : "Defeat the key holder →"}
              </small>
              {game.chief && game.boss && <progress max={36} value={game.chief.hp} />}
            </div>
            <div className={s.clock}>
              {format(Math.max(0, Math.ceil(game.remaining)))}
              <button
                aria-label={muted ? "Enable sound" : "Mute sound"}
                onClick={() => {
                  if (muted) void audio.current?.resume();
                  else void audio.current?.suspend();
                  mute(!muted);
                }}
              >
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <button aria-label="Pause" disabled={mode !== "play"} onClick={() => change("pause")}>
                <Pause size={18} />
              </button>
            </div>
          </header>
          {mode === "play" && (
            <>
              {game.local < 4 && <p className={s.hint}>{hint}</p>}
              <div className={s.controls}>
                {controls.map(([key, Icon, name, shortcut]) => (
                  <button
                    key={key}
                    aria-label={name}
                    data-cooling={
                      key === "dash"
                        ? game.dashDelay > 0
                        : key === "heal"
                          ? game.grit < 3 || game.hp === 9
                          : key === "cast" && game.cooldown > 0
                    }
                    onContextMenu={(e) => e.preventDefault()}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      keys.current.add(key);
                      taps.current.add(key);
                    }}
                    onLostPointerCapture={() => keys.current.delete(key)}
                  >
                    <Icon size={21} />
                    <span>
                      {key === "cast"
                        ? game.cooldown > 0
                          ? Math.ceil(game.cooldown) + "s"
                          : fruit
                        : key === "heal" && game.focus > 0
                          ? Math.floor((game.focus / 0.85) * 100) + "%"
                          : name}
                    </span>
                    <kbd>{shortcut}</kbd>
                  </button>
                ))}
              </div>
            </>
          )}
          {mode !== "play" && (
            <section className={s.overlay}>
              <div className={s.sheet}>
                <b>
                  {floor} · {format(Math.floor(game.elapsed))}
                </b>
                <h2>
                  {mode === "clear"
                    ? "Gate breached"
                    : mode === "pause"
                      ? "Paused"
                      : mode === "won"
                        ? "You escaped!"
                        : "Captured"}
                </h2>
                {mode === "clear" && (
                  <>
                    <p>{rescued ? mates[game.mate].join(" · ") : "A prisoner was left behind."}</p>
                    <p>
                      Up next · {floors[game.level + 1][0]}
                      <br />
                      {floors[game.level + 1][1]}
                    </p>
                    <button
                      className={s.go}
                      onClick={() => {
                        game.next();
                        change(game.state);
                      }}
                    >
                      Climb up <ArrowUp />
                    </button>
                  </>
                )}
                {mode === "pause" && (
                  <>
                    <p>{hint} </p>
                    <p>
                      Hold J to slash. Aim with W or S. Dive onto guards or spikes to bounce and
                      refresh your air moves. Slash small shots to parry.
                    </p>
                    <p>
                      Shift dashes through danger. Land three blade hits, then stand still and hold
                      F to heal one heart.
                    </p>
                    <button className={s.go} onClick={() => change("play")}>
                      Resume
                    </button>
                  </>
                )}
                {mode === "lost" && (
                  <>
                    <p>
                      {game.reason} · {game.kills} defeated
                    </p>
                    {game.retries > 0 && game.remaining > 0 && (
                      <button
                        className={s.go}
                        onClick={() => {
                          game.retry();
                          change(game.state);
                        }}
                      >
                        Retry floor ({game.retries})
                      </button>
                    )}
                  </>
                )}
                {mode === "won" && (
                  <p>
                    {game.saved.length === 6
                      ? "No one left behind. Your crew stole the Warden’s flagship!"
                      : "You commandeered a patrol boat with " +
                        game.saved.length +
                        " rescued prisoners."}
                    <br />
                    {game.kills} defeated · Best {format(best)}
                  </p>
                )}
                <div className={s.links}>
                  <button onClick={() => change("intro")}>New run</button>
                  <Link prefetch={false} href="/#gl-arcade">
                    Arcade
                  </Link>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
