"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  ChevronsRight,
  Flame,
  Hand,
  Heart,
  LockKeyhole,
  Map as MapIcon,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { Atlas } from "./Atlas";
import { draw, loadArt } from "./draw";
import { Run, readSave, SAVE, type Save } from "./run";
import { allies, cells, crests, floors, floorNumber, kit, rooms, roster, type Crest } from "./prison";
import { GamepadTracker, readGamepads } from "../gamepad";
import { soundBank } from "../sound";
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
  KeyR: "use",
  Enter: "use",
};
const keys = [
  ["Move and aim", "WASD / Arrows", "Stick"],
  ["Jump · hold for height", "Space", "A"],
  ["Drop through a ledge", "↓ + Space", "↓ + A"],
  ["Interact / Rest", "R", "↑"],
  ["Strike · hold to charge Rubber", "J", "X"],
  ["Pogo in air", "↓ + J", "↓ + X"],
  ["Parry", "E", "LB"],
  ["Heal · hold still", "F", "B"],
  ["Crest skill", "K", "RB"],
  ["Dash", "Shift", "RT"],
  ["Dive in air", "↓ + K", "↓ + RB"],
  ["Haki Burst", "↑ + K", "↑ + RB"],
  ["Grapple", "↑ + Space", "↑ + A"],
  ["Map / Pause", "M / Esc", "Start"],
];
const touch = [
  ["left", ArrowLeft],
  ["right", ArrowRight],
  ["up", ArrowUp],
  ["down", ArrowDown],
  ["use", Hand],
  ["heal", Heart],
  ["parry", Shield],
  ["dash", ChevronsRight],
  ["cast", Zap],
  ["hit", Swords],
  ["jump", ArrowUp],
] as const;
const clock = (v: number) => Math.floor(v / 60) + ":" + String(Math.floor(v % 60)).padStart(2, "0");
type Screen = "title" | "help" | "restart" | Run["panel"];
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
function CrestIcon({ name }: { name: Crest }) {
  const Icon = name === "Flame" ? Flame : name === "Light" ? Zap : name === "Dark" ? Skull : Sparkles;
  return (
    <span className={s.fruit} style={{ color: crests[name].color }}>
      {name === "Rubber" ? (
        <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M19 9C19 4 24 1 29 5M18 10C5 4 0 25 12 30C20 34 30 29 31 20C32 11 20 6 15 14C11 22 21 28 24 20Q25 16 20 17" />
        </svg>
      ) : (
        <Icon size={26} />
      )}
    </span>
  );
}
function Chart({ g }: { g: Run }) {
  const [floor, setFloor] = useState(g.room.floor);
  const region = (n: number) => (n === 6 ? 5 : n);
  const local = Object.values(rooms).filter((r) => region(r.floor) === region(floor));
  const rest = cells.find((c) => c.item.id === g.cell)?.room.id ?? "dock";
  return (
    <div className={s.chart}>
      <nav>
        <button data-chosen={!floor} onClick={() => setFloor(0)}>
          <MapIcon size={19} /> Entire prison
        </button>
        {floors.map(
          (f, n) =>
            n !== 0 &&
            n !== 6 && (
              <button key={f} data-chosen={region(floor) === n} onClick={() => setFloor(n)}>
                <strong>{n > 7 ? "↑" : n === 5 ? "05" : "0" + floorNumber[n]}</strong>
                {f}
                {region(g.room.floor) === n ? " ◆" : ""}
              </button>
            ),
        )}
      </nav>
      <section>
        {!floor ? (
          <>
            <b>Impel Down　 /　 Sea level to −950 m</b>
            <h2>Prison depths</h2>
            <Atlas g={g} select={setFloor} />
          </>
        ) : (
          <>
            <b>{floor >= 8 ? "Act II  /  Red Alert" : "Act I  /  The Descent"}</b>
            <h2>
              {floors[region(floor)]}
              {region(floor) === 5 ? " & Newkama Land" : ""}
            </h2>
            <svg viewBox="-70 -8 1140 288" className={s.map} role="img" aria-label="Room connections">
              {local.flatMap((r) =>
                r.links
                  .filter(
                    (l) =>
                      local.includes(rooms[l.to]) &&
                      !rooms[l.to].links.some(
                        (v) =>
                          v.to === r.id &&
                          (v.need.length > l.need.length ||
                            (v.need.length === l.need.length && r.id > l.to)),
                      ),
                  )
                  .map((l) => {
                    const end = rooms[l.to].map;
                    const open =
                      l.need.every(g.has) && (g.ready || (r !== g.room && rooms[l.to] !== g.room));
                    return (
                      <path
                        key={r.id + l.to + l.x}
                        d={`M${r.map.x} ${r.map.y} L${end.x} ${end.y}`}
                        fill="none"
                        stroke={open ? "#8bc6cc" : "#fa825e"}
                        strokeWidth={3}
                        strokeDasharray={open ? "" : "8 7"}
                      />
                    );
                  }),
              )}
              {local.map((r) => (
                <g key={r.id} transform={`translate(${r.map.x},${r.map.y})`}>
                  {r.items.some((i) => i.type === "cell") && (
                    <path d="M-10 -24 H10 L0 -34Z" fill="#8cebd2" />
                  )}
                  {r.items.some((i) => i.type === "ally" && !g.has(i.id)) && (
                    <text y={-19} fontSize={24} textAnchor="middle" fill="#ffca77">
                      ✦
                    </text>
                  )}
                  <circle
                    r={15}
                    fill="#0e2336"
                    stroke={r.id === rest ? "#67fad0" : g.seen.has(r.id) ? "#ffdc92" : "#7188a6"}
                    strokeWidth={4}
                  />
                  <circle
                    r={r.id === g.room.id ? 9 : 4}
                    fill={r.id === g.room.id ? "#ffbe4c" : "#8eadbe"}
                  />
                  <text
                    y={43}
                    fill={g.seen.has(r.id) ? "#fff5d9" : "#a6bbca"}
                    fontSize={20}
                    fontWeight={800}
                    textAnchor="middle"
                    stroke="#0b1a2c"
                    strokeWidth="6"
                    paintOrder="stroke"
                  >
                    {r.name}
                  </text>
                </g>
              ))}
            </svg>
            <div className={s.legend}>
              ◆ You　 <span>◎ Retry point　▲ Den Den Mushi</span> ✦ Ally　 <em>┄ Locked passage</em>
            </div>
          </>
        )}
        <p>
          {g.room.name} · {g.objective}
        </p>
        <div className={s.allies}>
          {Object.entries(allies).map(([name, perk]) => (
            <span key={name} title={perk} data-found={g.has(name)}>
              {g.has(name) ? "✓" : "◇"} {name}
            </span>
          ))}
        </div>
        <small>
          {[
            "Heal",
            "Parry",
            ...Object.keys(kit)
              .filter(g.has)
              .map((k) => (k === "Double" ? "Double Jump" : k)),
          ].join("   /   ")}
        </small>
      </section>
    </div>
  );
}
function Hud({ g, gamepad }: { g: Run; gamepad: boolean }) {
  const bosses = g.enemies.filter((e) => e.boss);
  return (
    <>
      <div className={s.health}>
        <CrestIcon name={g.crest} />
        <div>
          <div className={s.hearts} aria-label={g.hp + " of " + g.maxHP + " health"}>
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
          {g.focus > 0 && (
            <div className={s.meter}>
              <i style={{ width: (g.focus / g.healTime) * 100 + "%" }} />
            </div>
          )}
        </div>
      </div>
      <div className={s.zone}>
        <b>
          {g.room.floor >= 8 ? "Red Alert" : "Level " + floorNumber[g.room.floor]} · {g.crew.length}/6
          crew
        </b>
        <h3>{g.room.name}</h3>
        <small>{g.objective}</small>
        {(g.room.id === "shaft" || g.room.id === "bridge") && (
          <div
            className={s.chase}
            role="progressbar"
            aria-label="Escape progress"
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
            <div key={e.kind}>
              {roster[e.kind][3]} {e.phase > 1 ? " / " + e.phase : ""}
              <div className={s.meter}>
                <i style={{ width: (100 * e.hp) / e.max + "%" }} />
              </div>
            </div>
          ))}
        </div>
      )}
      {g.notice > 0 && (
        <div className={s.toast} role="status">
          {g.message}
        </div>
      )}
      {g.prompt && (
        <div className={s.prompt}>
          {!g.prompt.startsWith("Requires") && !g.prompt.startsWith("Jump") && (
            <kbd>{gamepad ? "↑" : "R"}</kbd>
          )}{" "}
          {g.prompt}
        </div>
      )}
      {g.room.id === "dock" && !g.notice && (
        <div className={s.tips}>
          {gamepad
            ? "Stick   Move      A   Jump      X   Strike      LB   Parry"
            : "A D   Move       Space   Jump       J   Strike       E   Parry       R   Use"}
        </div>
      )}
    </>
  );
}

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
  const [, refresh] = useState(0);
  const down = useRef(new Set<string>()),
    taps = useRef(new Set<string>());
  const bank = useRef<ReturnType<typeof soundBank> | null>(null);
  const audio = useRef<AudioContext | null>(null),
    alert = useRef<HTMLAudioElement | null>(null);
  function show(next: Screen) {
    current.current = next;
    setScreen(next);
    down.current.clear();
    taps.current.clear();
    if (next !== "play") alert.current?.pause();
    if (game.current && next !== "help" && next !== "title" && next !== "restart")
      game.current.panel = next;
  }
  function playSound() {
    try {
      if (!audio.current) {
        audio.current = new AudioContext();
        bank.current = soundBank(audio.current);
      }
      void audio.current.resume();
    } catch {}
  }
  function start(save?: Save | null) {
    playSound();
    const g = new Run(save);
    g.cue = (cue) => {
      if (silent.current) return;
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
    game.current = g;
    g.persist(g.save());
    show("play");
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
    const keys = down.current,
      pressed = taps.current;
    function back() {
      const sc = current.current;
      if (sc === "play") show("chart");
      else if (sc === "cell" || sc === "chart") show("play");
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
      if (ev.metaKey || ev.altKey || ev.ctrlKey) return;
      const code = ev.code;
      if (ev.type === "keyup") {
        keys.delete(binding[code]);
        return;
      }
      if (code === "Escape" || code === "KeyM") {
        if (!ev.repeat) back();
        ev.preventDefault();
        return;
      }
      if (current.current !== "play") {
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
      if (current.current === "play") back();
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
      if (poll.menuDy === -1 && !poll.justPressed.jump && !poll.justPressed.skill) pressed.add("use");
      acc += elapsed;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        const pad = tracker.consumeGameplayInput();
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
          use: pressed.has("use"),
        });
        pressed.clear();
        if (g.panel !== "play") {
          show(g.panel);
          break;
        }
        frame++;
      }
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
      draw(c, g, art, w, h, reduce.matches, elapsed);
      if (frame >= stamp + 4) {
        stamp = frame;
        refresh(frame);
      }
    }
    request = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(request);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
      void audio.current?.close();
      audio.current = null;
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
  };
  const audioButton = (
    <button onClick={toggle} aria-label={muted ? "Enable sound" : "Mute sound"} className={s.icon}>
      {muted ? <VolumeX /> : <Volume2 />}
    </button>
  );
  return (
    <main id="main-content" ref={root} className={s.root} data-title={title}>
      <canvas ref={canvas} aria-label="The Great Escape, action platformer" />
      {title && (
        <div className={s.title}>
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
              Follow Ace’s Vivre Card into the depths of the prison. Bring your allies back to the
              surface.
            </p>
            <div data-actions className={s.actions}>
              {saved && (
                <button className={s.primary} onClick={() => start(saved)}>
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
                {cells.find((c) => c.item.id === saved.cell)?.room.name ?? "Infiltration Dock"} ·{" "}
                {saved.crest} · {clock(saved.seconds)}
              </small>
            )}
          </section>
          <footer>
            <i /> ACT I　 THE DESCENT <span /> ACT II　 RED ALERT
          </footer>
        </div>
      )}
      {screen === "play" && g && (
        <>
          <Hud g={g} gamepad={gamepad} />
          <div className={s.tools}>
            <button className={s.icon} aria-label="Prison map and pause" onClick={() => show("chart")}>
              <MapIcon />
            </button>
            {audioButton}
          </div>
          <div className={s.touch}>
            {touch.map(([id, Icon]) => (
              <button
                key={id}
                aria-label={id}
                data-key={id}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  down.current.add(id);
                  taps.current.add(id);
                  setGamepad(false);
                }}
                onLostPointerCapture={() => down.current.delete(id)}
              >
                <Icon />
                {id === "jump" && <small>Jump</small>}
              </button>
            ))}
          </div>
        </>
      )}
      {screen !== "play" && screen !== "title" && (
        <div className={s.overlay}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={screen}
            data-actions
            className={s.panel}
            data-wide={screen === "cell" || screen === "chart"}
          >
            {screen === "help" && (
              <>
                <b>Field guide</b>
                <h2>Controls</h2>
                <KeyList />
                <p>
                  Pass a Den Den Mushi on foot to save your return point. Rest there to refill health and
                  Haki or change crests. Walk, jump or drop to take a route. Each heal or cast costs
                  three Haki.
                </p>
                <button className={s.primary} onClick={() => show(g ? "chart" : "title")}>
                  Back
                </button>
              </>
            )}
            {screen === "restart" && (
              <>
                <h2>Start over?</h2>
                <p>This replaces your current campaign save.</p>
                <div className={s.actions}>
                  <button className={s.secondary} onClick={() => show("title")}>
                    Cancel
                  </button>
                  <button className={s.primary} onClick={() => start()}>
                    New run
                  </button>
                </div>
              </>
            )}
            {g && screen === "chart" && (
              <>
                <div className={s.actions}>
                  <button className={s.primary} onClick={resume}>
                    Resume
                  </button>
                  <button className={s.secondary} onClick={() => show("help")}>
                    Controls
                  </button>
                  {audioButton}
                  <button
                    className={s.secondary}
                    onClick={() => {
                      g.persist(g.save());
                      game.current = null;
                      show("title");
                    }}
                  >
                    Save & quit
                  </button>
                </div>
                <Chart g={g} />
                <small>
                  Continue from{" "}
                  {cells.find((c) => c.item.id === g.cell)?.room.name ?? "Infiltration Dock"}　 ·　{" "}
                  {clock(g.seconds)}
                </small>
              </>
            )}
            {g && screen === "cell" && (
              <>
                <b>Den Den Mushi · {g.room.name}</b>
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
            {g && screen === "dead" && (
              <>
                <b>{g.room.name}</b>
                <h2>Down for the count</h2>
                <p>Your allies and upgrades are safe.</p>
                <button
                  className={s.primary}
                  onClick={() => {
                    g.respawn();
                    resume();
                  }}
                >
                  Return to {cells.find((c) => c.item.id === g.cell)?.room.name ?? "the dock"}
                </button>
              </>
            )}
            {g && screen === "end" && (
              <>
                <b>
                  {g.trueEnding ? "True ending  /  Breakout Squad" : "The escape"}　 ·　{" "}
                  {clock(g.seconds)}
                </b>
                <h2>{g.trueEnding ? "All hands aboard" : "Through the gates"}</h2>
                <p>
                  {g.trueEnding
                    ? "Jinbe calls the whale sharks. Mr. 3 and Ivankov hold the dock as the last prisoners climb aboard. From the control room, Bon Clay salutes. The Gates of Justice swing wide. Next stop, Marineford!"
                    : "Magellan falls back through the prison doors. You launch yourself onto a drifting warship. As the gates close behind you, Bon Clay’s farewell crackles over the snail."}
                </p>
                <p>
                  {g.crew.length}/6 allies rescued · {g.deaths} defeats
                </p>
                <button
                  className={s.primary}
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
