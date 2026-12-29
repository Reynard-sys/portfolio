"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Anchor, Map as ChartIcon, Pause } from "lucide-react";
import { afterLandscapeTime, onTurn, upright } from "../turn/turn";
import { Sound } from "./audio";
import { Input, type Command, type Device } from "./input";
import { BOSSES, FRUITS, OPENING_LETTER, REYNARD_MARKS } from "./sim/story";
import { IDLE, STEP, type Sea } from "./sim/sea";
import type { SeaEvent } from "./sim/types";
import { Chart, Pack, PauseMenu, Port, Relics, Sunk, Portrait, Icon, FRUIT_ICON } from "./Panels";
import { loadSettings, saveSettings, saveVoyage, taught, teach, type Settings } from "./store";
import { drawPose } from "./view/chart";
import { Overlay } from "./view/overlay";
import { Stage } from "./view/stage";
import type { Quality } from "./view/toon";
import s from "./king.module.css";

type Menu = "pause" | "chart" | "pack" | null;
type Lesson = { id: string; mouse: string; keys: string; touch: string; pad: string };
/** Taught once each, at the moment they matter. */
const LESSONS: Record<string, Lesson> = {
  steer: { id: "steer", mouse: "W A S D to steer. Follow the gold arrow.", keys: "Arrows or W A S D to steer. Follow the gold arrow.", touch: "Drag anywhere on the left to steer. Follow the gold arrow.", pad: "Left stick to steer. Follow the gold arrow." },
  fire: { id: "fire", mouse: "Aim with the mouse, hold click to fire. Turn your side to them to fire every gun.", keys: "Hold J to fire. Turn your side to them to fire every gun.", touch: "Hold the cannon to fire. Turn your side to them to fire every gun.", pad: "Hold the right trigger to fire. Turn your side to them to fire every gun." },
  red: { id: "red", mouse: "Red water is about to be hit. Space to dash out!", keys: "Red water is about to be hit. Space to dash out!", touch: "Red water is about to be hit. Tap the boot to dash out!", pad: "Red water is about to be hit. A to dash out!" },
  gold: { id: "gold", mouse: "Gold shots can be thrown back. Right-click as they reach you!", keys: "Gold shots can be thrown back. Shift as they reach you!", touch: "Gold shots can be thrown back. Tap the fist as they reach you!", pad: "Gold shots can be thrown back. LB as they reach you!" },
  fruit: { id: "fruit", mouse: "Your Devil Fruit is ready. Q to use it.", keys: "Your Devil Fruit is ready. Q to use it.", touch: "Your Devil Fruit is ready. Tap it.", pad: "Your Devil Fruit is ready. X to use it." },
  eat: { id: "eat", mouse: "Hull is low. R to eat a ration.", keys: "Hull is low. R to eat a ration.", touch: "Hull is low. Tap the meat to patch up.", pad: "Hull is low. B to eat a ration." },
};
export type GameProps = { sea: Sea; daily: string; night: boolean; onQuit: () => void; onWon: () => void };

function pickQuality(): Quality {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const cores = navigator.hardwareConcurrency || 4;
  return coarse ? (cores >= 8 ? "medium" : "low") : cores >= 8 ? "high" : "medium";
}

export default function Game({ sea, daily, night, onQuit, onWon }: GameProps) {
  const scene = useRef<HTMLCanvasElement>(null);
  const marks = useRef<HTMLCanvasElement>(null);
  const pose = useRef<HTMLCanvasElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<Menu>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [device, setDevice] = useState<Device>(() => (window.matchMedia("(pointer: coarse)").matches ? "touch" : "keys"));
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [banner, setBanner] = useState<{ text: string; sub: string; key: number } | null>(null);
  const [saved, setSaved] = useState(true);
  const [, draw] = useState(0);
  const refresh = useCallback(() => draw((n) => n + 1), []);
  const live = useRef({ menu, settings, ready: false, input: null as Input | null, sound: null as Sound | null, stage: null as Stage | null });
  live.current.menu = menu;
  live.current.settings = settings;
  const wonRef = useRef(onWon);
  wonRef.current = onWon;

  const keep = useCallback(() => setSaved(saveVoyage(sea, daily)), [sea, daily]);
  const change = (next: Settings) => {
    setSettings(next);
    saveSettings(next);
    live.current.sound?.setVolume(next.sound, next.music);
    if (live.current.stage) {
      live.current.stage.options.shake = next.shake;
      live.current.stage.options.reduced = next.calm || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
  };
  const resume = useCallback(() => {
    if (upright()) return;
    // Resume inside the button or key gesture, before React runs the menu effect.
    if (!document.hidden && live.current.ready) live.current.sound?.pause(false);
    setMenu(null);
  }, []);
  const command = useCallback((c: Command) => {
    if (upright()) return;
    const { menu: open, sound } = live.current;
    if (c === "pause") {
      if (open) { resume(); return; }
      if (sea.phase === "port") { sea.leavePort(); refresh(); return; }
      if (sea.phase === "relic" || sea.phase === "sunk" || sea.phase === "won") return;
      setMenu("pause");
    } else if (c === "chart") {
      if (open === "chart") resume();
      else if (sea.phase === "sail") setMenu("chart");
    } else if (c === "swap") {
      if (sea.phase !== "sail" || open) return;
      sea.nextFruit();
    }
    else if (c === "dock" && sea.nearPort) {
      sea.dock();
      keep();
    }
    sound?.click();
    refresh();
  }, [sea, refresh, keep, resume]);

  // Paint the loading screen before the heavy work starts
  const [begun, setBegun] = useState(false);
  useEffect(() => {
    if (!begun) return afterLandscapeTime(40, () => setBegun(true));
  }, [begun]);

  useEffect(() => {
    if (!begun) return;
    setState("loading");
    let stage: Stage;
    const canvas = scene.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const chosen = live.current.settings;
    try {
      stage = new Stage(canvas, sea, {
        quality: chosen.quality === "auto" ? pickQuality() : chosen.quality,
        night, reduced: reduced || chosen.calm, shake: chosen.shake,
      });
    } catch {
      setState("failed");
      return;
    }
    const overlay = new Overlay(marks.current!);
    const sound = new Sound(chosen.sound, chosen.music);
    const input = new Input(field.current!, command, () => { if (!upright()) sound.wake(); });
    if (upright()) sound.pause(true);
    sound.wake();
    Object.assign(live.current, { stage, input, sound });
    let gone = false;
    let loaded = false;
    let gl = true;
    const markReady = () => {
      if (!gl || upright()) return;
      before = performance.now();
      live.current.ready = true;
      setState("ready");
    };
    stage.ready.then(() => {
      if (gone) return;
      loaded = true;
      markReady();
    }, () => !gone && setState("failed"));

    const known = new Set(taught());
    let tutor = 0;
    let shownFor = 0;
    let current: Lesson | null = null;
    const learn = (id: keyof typeof LESSONS, slow = 0) => {
      if (known.has(id) || (current && !slow)) return;
      known.add(id);
      teach([...known]);
      current = LESSONS[id];
      shownFor = 0;
      tutor = slow;
      setLesson(current);
    };
    let place = -1;
    let bannerId = 0;
    const announce = (text: string, sub: string) => setBanner({ text, sub, key: ++bannerId });
    const hear = (e: SeaEvent) => {
      stage.event(e);
      sound.event(e, sea);
      overlay.event(e);
      if (e.type === "capture" && e.isle === "wano") announce("King of the Seas", "The crown is yours");
      else if (e.type === "capture") {
        const last = sea.captured.size;
        announce(["", "East Blue is free", "The gates are open", "Marineford has fallen"][last] ?? "Fortress taken", ["", "The way to Paradise is open", "The New World waits", "Only the crown is left"][last] ?? "");
        keep();
      }
      // A mark reached on Reynard has to outlive the page
      if (e.type === "sink" && sea.phase === "sunk") keep();
      if (e.type === "phase") announce(e.phase === 2 ? "Second wind" : "Last stand", "");
    };

    let frame = 0;
    let before = performance.now();
    let owed = 0;
    let hud = 0;
    let had: string = sea.phase;
    let was = false;
    let waitForPad = false;
    const tick = (now: number) => {
      if (upright()) return;
      frame = requestAnimationFrame(tick);
      // The first frame can carry a timestamp from before a slow mount
      const raw = before ? Math.max(0, (now - before) / 1000) : 0;
      const real = Math.min(0.1, raw);
      before = now;
      const { menu: open, ready } = live.current;
      const paused = !!open || !ready;
      input.enabled = !paused && (sea.phase === "sail" || sea.phase === "intro");
      if (paused !== was) {
        was = paused;
        input.release();
      }
      // A button held through the turn must not immediately close the pause menu.
      if (waitForPad) {
        const pad = navigator.getGamepads?.().find((g) => g?.connected);
        waitForPad = !!pad && (pad.buttons.some((b) => b.pressed) || pad.axes.some((v, i) => i < 4 && Math.abs(v) > 0.25));
      }
      if (ready && !input.enabled && !waitForPad) {
        const panel = field.current?.parentElement?.querySelector("dialog[open], [role=alertdialog]");
        if (panel) input.menu(panel, () => { if (sea.phase !== "relic" && sea.phase !== "sunk") command("pause"); });
      }
      let pace = 1;
      if (tutor > 0) {
        tutor -= real;
        pace = 0.22;
      }
      if (!paused) {
        owed = Math.min(owed + real * pace, STEP * 6);
        // Read input once a frame so a press is never lost between steps
        let controls = owed >= STEP && !waitForPad ? input.read((px, py) => stage.aim(px, py, sea.hero)) : null;
        while (owed >= STEP) {
          owed -= STEP;
          sea.step(input.enabled && controls ? controls : IDLE);
          if (controls) controls = { ...controls, dash: false, guard: false, fruit: false, ration: false };
          for (const e of sea.events) hear(e);
          sea.events.length = 0;
        }
      }
      const world = paused ? 0 : real * pace * (sea.stop > 0 ? 0.12 : sea.slow > 0 ? 0.38 : 1);
      // Behind the loading screen the stage draws for itself
      if (!ready) return;
      stage.render(sea, paused ? 1 : owed / STEP, world, paused ? 0 : real, paused ? 0 : raw);
      overlay.draw(sea, stage, input, paused ? 0 : real);
      sound.update(sea, real);

      if (!paused && sea.phase === "sail") {
        if (current) {
          shownFor += real;
          if (shownFor > (current.id === "steer" ? 5 : 4.2) && tutor <= 0) {
            current = null;
            setLesson(null);
          }
        }
        learn("steer");
        // On a phone the letter waits behind the lessons: too late once guns are out
        if (input.device === "touch" && current && sea.inCombat && sea.captions[0]?.who === OPENING_LETTER) sea.captions.shift();
        const { width, height } = canvas.getBoundingClientRect();
        const seen = sea.foes.some((f) => {
          const q = stage.project(f.x, f.y);
          return f.mind.awake && q.x > 30 && q.x < width - 30 && q.y > 30 && q.y < height - 30;
        });
        if (seen) learn("fire");
        // A caption hidden behind a lesson waits its turn
        if (current && input.device === "touch" && sea.captions[0]) sea.captions[0].time += real;
        if (!known.has("red") && sea.hazards.some((z) => z.mark.tone === "red" && z.mark.shape !== "line" && sea.inside(z.mark))) learn("red", 1.1);
        if (!known.has("gold") && sea.shots.some((q) => q.owner && q.kind === "gold" && Math.hypot(q.x - sea.hero.x, q.y - sea.hero.y) < 11)) learn("gold", 1.4);
        if (sea.will >= sea.castCost && sea.inCombat) learn("fruit");
        if (sea.hero.hp <= 2 && sea.rations > 0) learn("eat");
        if (sea.seaId !== place) {
          if (place >= 0 || sea.captured.size) announce(["East Blue", "Paradise", "New World"][sea.seaId], ["The gentle sea", "Where the Grand Line begins", "Only the strong sail here"][sea.seaId]);
          place = sea.seaId;
        }
      }
      if (sea.phase !== had) {
        had = sea.phase;
        input.release();
        if (sea.phase === "won") wonRef.current();
        refresh();
      }
      if ((hud += real) > 0.07) {
        hud = 0;
        setDevice(input.device);
        if (pose.current) drawPose(pose.current, sea);
        refresh();
      }
    };
    if (!upright()) frame = requestAnimationFrame(tick);
    const resize = () => {
      if (upright()) return;
      stage.resize();
      overlay.resize();
    };
    const watch = new ResizeObserver(resize);
    watch.observe(field.current!);
    const quiet = () => sound.pause(upright() || document.hidden || !gl || !!live.current.menu);
    const stop = onTurn((up) => {
      if (up) {
        cancelAnimationFrame(frame);
        input.enabled = false;
        input.release();
        waitForPad = true;
        if (live.current.ready && sea.phase === "sail" && !live.current.menu) {
          live.current.menu = "pause";
          setMenu("pause");
        }
      } else {
        if (gl) resize();
        if (loaded && !live.current.ready) markReady();
        frame = requestAnimationFrame(tick);
        before = 0;
      }
      quiet();
    });
    const hide = () => {
      quiet();
      if (upright()) return;
      if (document.hidden && live.current.ready && (sea.phase === "sail" || sea.phase === "intro")) setMenu((m) => m ?? "pause");
    };
    document.addEventListener("visibilitychange", hide);
    const lost = (e: Event) => {
      e.preventDefault();
      gl = false;
      live.current.ready = false;
      sound.pause(true);
      setState("failed");
    };
    // Phones drop the picture when the app is in the background, then hand it back
    const back = () => {
      gl = true;
      if (!loaded) { setState("loading"); return; }
      // Paused before the next frame, not after it
      live.current.menu ??= sea.phase === "sail" || (!upright() && sea.phase === "intro") ? "pause" : null;
      setMenu(live.current.menu);
      quiet();
      if (!upright()) stage.resize();
      markReady();
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", back);
    if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_KING_DEBUG) Object.assign(window, { king: { sea, stage, input } });
    return () => {
      gone = true;
      live.current.ready = false;
      cancelAnimationFrame(frame);
      stop();
      watch.disconnect();
      document.removeEventListener("visibilitychange", hide);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", back);
      input.dispose();
      sound.dispose();
      stage.dispose();
    };
  }, [begun, sea, night, command, keep, refresh]);
  useEffect(() => {
    live.current.sound?.pause(upright() || !!menu || document.hidden);
  }, [menu]);
  useEffect(() => {
    if (banner) return afterLandscapeTime(3000, () => setBanner(null));
  }, [banner]);

  const h = sea.hero;
  const caption = sea.captions[0];
  const near = sea.nearPort;
  const boss = sea.boss;
  const touch = device === "touch";
  const intro = sea.phase === "intro" && boss?.boss ? BOSSES[boss.boss] : null;
  const ready = sea.will >= sea.castCost;
  const covered = !!intro || !!menu || ["port", "relic", "sunk", "won"].includes(sea.phase);
  const press = (p: "dash" | "guard" | "fruit" | "ration") => (e: React.PointerEvent) => {
    if (upright()) return;
    e.preventDefault();
    e.stopPropagation();
    live.current.sound?.wake();
    live.current.input?.press(p);
  };
  const hold = (on: boolean) => (e: React.PointerEvent) => {
    if (upright()) return;
    e.preventDefault();
    e.stopPropagation();
    live.current.sound?.wake();
    if (on) e.currentTarget.setPointerCapture(e.pointerId);
    if (live.current.input) live.current.input.touchFire = on;
  };
  const playing = sea.phase === "sail" && !menu;

  return (
    <div className={s.game} data-touch={touch} data-phase={sea.phase}>
      <div ref={field} className={s.field} data-cursor={device === "mouse" && playing ? "off" : "on"}>
        <canvas ref={scene} className={s.scene} aria-label="The sea. Steer with W A S D or by dragging, fire with the mouse or J, dash with Space, parry with Shift." role="img" />
        <canvas ref={marks} className={s.marks} aria-hidden />
      </div>

      {state === "ready" && (
        <>
          <div className={s.status} data-hidden={covered}>
            <div className={s.hull} role="img" aria-label={`Hull ${h.hp} of ${h.maxHp}`} data-low={h.hp <= 2}>
              {Array.from({ length: h.maxHp }, (_, i) => <i key={i} data-on={i < h.hp} data-hurt={h.flash > 0 && i === h.hp} />)}
            </div>
            <div className={s.haki} role="img" aria-label={`Haki ${Math.round(sea.will)} of 100`} data-ready={ready}>
              <b style={{ transform: `scaleX(${sea.will / 100})` }} />
              <u style={{ left: sea.castCost + "%" }} />
            </div>
            <button className={s.purse} onClick={() => setMenu("pack")} aria-label={`${sea.coins} gold. Open ship and crew`}>
              <Icon cell={15} /> {sea.coins}
              <span>฿{sea.bounty}M</span>
            </button>
          </div>

          {!covered && (boss ? (
            <div className={s.boss}>
              <strong>{BOSSES[boss.boss!].name}</strong>
              <div><b style={{ transform: `scaleX(${Math.max(0, boss.hp / boss.maxHp)})` }} /><u style={{ transform: `scaleX(${Math.max(0, boss.hp / boss.maxHp)})` }} />
                {boss.boss === "reynard" && REYNARD_MARKS.map((m) => <i key={m} style={{ left: m * 100 + "%" }} data-on={sea.mark <= m} />)}</div>
            </div>
          ) : !(banner && !sea.pressed) && (
            <div className={s.goal}>{sea.goal.text}{sea.rumour && !sea.siege && <small>{sea.rumour.short}</small>}</div>
          ))}

          <div className={s.corner} data-hidden={covered}>
            <button className={s.pose} onClick={() => command("chart")} aria-label="Open sea chart"><canvas ref={pose} /><ChartIcon size={16} /></button>
            <button className={s.round} onClick={() => command("pause")} aria-label="Pause"><Pause size={20} /></button>
          </div>

          <div className={s.moves} data-hidden={sea.phase !== "sail" || !!menu}>
            {touch && (
              <button className={s.fire} onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerCancel={hold(false)} onLostPointerCapture={hold(false)} aria-label="Fire"><Icon cell={5} /></button>
            )}
            <button className={s.move} data-at="dash" data-spent={sea.dashes < 1} onPointerDown={press("dash")} aria-label="Dash">
              <Icon cell={13} /><kbd>{device === "pad" ? "A" : "Space"}</kbd>
            </button>
            <button className={s.move} data-at="guard" data-spent={h.guard <= 0 && sea.guardLocked} data-on={h.guard > 0} onPointerDown={press("guard")} aria-label="Haki parry">
              <Icon cell={8} /><kbd>{device === "pad" ? "LB" : device === "mouse" ? "R-click" : "Shift"}</kbd>
            </button>
            <button className={s.move} data-at="fruit" style={{ "--fill": Math.min(100, (sea.will / sea.castCost) * 100) + "%" } as CSSProperties} data-spent={!ready} data-on={ready} onPointerDown={press("fruit")} aria-label={FRUITS[sea.fruit].move}>
              <Icon cell={FRUIT_ICON[sea.fruit]} /><kbd>{device === "pad" ? "X" : "Q"}</kbd>
            </button>
            <button className={s.move} data-at="ration" data-spent={!sea.rations} data-on={sea.eating > 0} onPointerDown={press("ration")} aria-label={`Eat a ration, ${sea.rations} left`}>
              <Icon cell={11} /><em>{sea.rations}</em><kbd>{device === "pad" ? "B" : "R"}</kbd>
            </button>
            {sea.fruits.length > 1 && (
              <button className={s.swap} onPointerDown={(e) => { e.preventDefault(); command("swap"); }} aria-label="Next Devil Fruit">Swap <kbd>F</kbd></button>
            )}
          </div>

          <div className={s.foot}>
            {lesson && playing && <p className={s.lesson} role="status">{lesson[device]}</p>}
            {near && playing && (
              <button className={s.dock} onClick={() => command("dock")}><Anchor size={18} /> Dock at {near.name} {!touch && <kbd>E</kbd>}</button>
            )}
            {caption && playing && !(touch && lesson) && (
              <div className={s.caption} key={caption.text} role="status">
                {caption.portrait && <Portrait id={caption.portrait} />}
                <p><b>{caption.who}</b>{caption.text}</p>
              </div>
            )}
          </div>

          {banner && !intro && !sea.pressed && sea.phase === "sail" && (
            <div className={s.banner} key={banner.key} role="status"><strong>{banner.text}</strong>{banner.sub && <span>{banner.sub}</span>}</div>
          )}
          {intro && (
            <div className={s.intro} role="status">
              <Portrait id={intro.portrait === "reynard" ? "reynard-duel" : intro.portrait} />
              <div><small>{intro.title}</small><strong>{intro.name}</strong><p>{intro.line}</p></div>
            </div>
          )}
          {!saved && <p className={s.unsaved} role="alert">This browser blocks storage, so the voyage will not be saved.</p>}
        </>
      )}

      {state === "loading" && <div className={s.loading} role="status"><Icon cell={9} /><span>Raising the sails</span></div>}
      {state === "failed" && (
        <div className={s.loading} role="alert">
          <span>The sea could not be drawn</span>
          <p>This game needs WebGL. Turn on hardware acceleration in your browser, then reload.</p>
          <button className={s.gold} onClick={() => location.reload()}>Reload</button>
          <button className={s.plain} onClick={onQuit}>Back to title</button>
        </div>
      )}

      {state === "ready" && (
        <>
          {sea.phase === "port" && <Port sea={sea} leave={() => { sea.leavePort(); keep(); refresh(); }} bought={() => { live.current.sound?.click(); keep(); refresh(); }} />}
          {sea.phase === "relic" && <Relics sea={sea} choose={(r) => { sea.chooseRelic(r); live.current.sound?.click(); keep(); refresh(); }} />}
          {sea.phase === "sunk" && <Sunk sea={sea} retry={() => { sea.retry(); live.current.sound?.click(); refresh(); }} quit={() => { keep(); onQuit(); }} bought={() => { live.current.sound?.click(); keep(); refresh(); }} />}
          {menu === "chart" && <Chart sea={sea} close={resume} />}
          {menu === "pack" && <Pack sea={sea} close={resume} changed={refresh} />}
          {menu === "pause" && (
            <PauseMenu settings={settings} change={change} device={device} resume={resume} chart={() => setMenu("chart")} pack={() => setMenu("pack")} quit={() => { keep(); onQuit(); }} />
          )}
        </>
      )}
    </div>
  );
}
