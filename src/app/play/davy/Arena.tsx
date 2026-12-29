"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleHelp, Pause, Play, RotateCcw, Volume2, VolumeX, LogOut } from "lucide-react";
import { onTurn, upright } from "../turn/turn";
import { entry, type Trial } from "./bouts/roster";
import { idlePad, type BoutOptions } from "./core/bout";
import type { Temper } from "./core/mind";
import { cast } from "./core/cast";
import { Hands } from "./core/input";
import { Runner } from "./core/runner";
import type { Hud, Meter } from "./core/scene";
import { defaults, loadSettings, saveSettings, settings, speeds, type Settings } from "./core/settings";
import { sound } from "./core/sound";
import { Stage, useFonts as adoptFonts } from "./core/stage";
import Lesson from "./Lesson";
import { Portrait } from "./Portrait";
import { pirates } from "./tournament";
import s from "./arena.module.css";

export type Match = {
  trial: Trial;
  player: number;
  rival: number;
  skill: number;
  temper: Temper;
  seed: string;
  edge: BoutOptions["edge"];
  /** Shown under the names, for example "Match point". */
  note?: string;
  /** Straight back in: no three-count. */
  quick?: boolean;
};
const muteKey = "arcade:davy:muted";

// Hands.clear releases local controls. A physical pad can still be held through the turn.
class ArenaHands extends Hands {
  private waiting = false;
  checkPad() {
    const pad = navigator.getGamepads?.().find((g) => g?.connected);
    this.waiting = !!pad && (pad.buttons.some((b) => b.pressed) || Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > 0.25);
  }
  read() {
    if (this.waiting) this.checkPad();
    return this.waiting ? idlePad() : super.read();
  }
}

type Props = {
  match: Match;
  done: (won: boolean, reason: string) => void;
  quit: () => void;
  quitLabel: string;
  /** Lets a second mind play the left side. Development only. */
  pilot?: number;
};

export default function Arena({ match, done, quit, quitLabel, pilot }: Props) {
  const info = entry(match.trial);
  const root = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    bar = useRef<HTMLDivElement>(null),
    deck = useRef<HTMLDivElement>(null),
    tools = useRef<HTMLDivElement>(null),
    middle = useRef<HTMLElement>(null),
    hint = useRef<HTMLParagraphElement>(null);
  const runner = useRef<Runner | null>(null),
    hands = useRef<Hands | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [paused, setPaused] = useState(false);
  const [up, setUp] = useState(false);
  const refit = useRef<(() => void) | null>(null);
  const stickId = useRef<number | null>(null);
  const home = useRef({ x: 0, y: 0, dx: 0, dy: 0 });
  const [lesson, setLesson] = useState(false);
  const [muted, setMuted] = useState(false);
  const [touch, setTouch] = useState(false);
  const [attempt, retry] = useState(0);
  const [options, setOptions] = useState<Settings>(defaults);
  const change = (next: Partial<Settings>) => {
    setOptions(saveSettings(next));
    sound.level();
  };
  const finish = useRef(done);
  finish.current = done;

  const hold = useCallback((on: boolean) => {
    if (!on && upright()) return;
    setPaused(on);
    if (!on) setLesson(false);
    runner.current?.pause(on);
    if (on) sound.stopBand();
    else {
      refit.current?.();
      refit.current = null;
      sound.wake();
      if (!entry(match.trial).quiet) sound.startBand(entry(match.trial).stat - 2);
    }
  }, [match.trial]);

  useEffect(() => {
    setOptions(loadSettings());
    sound.level();
    try {
      const off = localStorage.getItem(muteKey) === "1";
      setMuted(off);
      sound.mute(off);
    } catch {}
    setTouch(matchMedia("(pointer: coarse)").matches);
  }, []);

  useEffect(() => {
    let live = true;
    const holder = root.current!,
      surface = canvas.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    adoptFonts(document.body);
    loadSettings();
    const stage = new Stage(surface, calm || !settings.shake);
    delete surface.dataset.timing;
    const mine = (hands.current = new ArenaHands(window));
    const label = (d: "keys" | "touch" | "pad") => (stage.names = d === "keys" ? { a: "J", b: "K" } : d === "pad" ? { a: "A", b: "B" } : { a: "Red", b: "Blue" });
    label(matchMedia("(pointer: coarse)").matches ? "touch" : "keys");
    mine.onDevice = (d) => {
      label(d);
      setTouch(d === "touch");
    };
    const fit = () => {
      if (upright()) return;
      const box = holder.getBoundingClientRect(),
        tall = box.height > box.width,
        // Sideways phones: thumbs cover the lower corners, so the action stays between them.
        thumbs = !tall && holder.dataset.touch === "true" && box.height < 560;
      // Duels without steering have no stick to keep clear of.
      const still = info.move === "none";
      stage.inset = {
        top: (bar.current?.offsetHeight ?? 60) + 6,
        right: thumbs ? (holder.dataset.swap === "true" && still ? 0 : 176) : 0,
        bottom: tall ? (deck.current?.offsetHeight ?? 0) : 0,
        left: thumbs ? (holder.dataset.swap === "true" ? 176 : still ? 0 : 96) : 0,
      };
      // The timing bar sits between the actual controls, including a swapped stick.
      const margins = { left: 0, right: 0 };
      const controls = holder.dataset.touch === "true"
        ? (tall ? [] : Array.from(deck.current?.children ?? []))
        : [tools.current];
      for (const control of controls) {
        if (!control) continue;
        const rect = control.getBoundingClientRect();
        if (rect.left + rect.width / 2 < box.left + box.width / 2) margins.left = rect.right - box.left;
        else margins.right = box.right - rect.left;
      }
      stage.bottomControls = margins;
      // A paused runner won't repaint a cleared canvas. Defer a size change to resume.
      if (runner.current?.paused) {
        refit.current = stage.w === box.width && stage.h === box.height ? null : fit;
        return;
      }
      stage.resize(box.width, box.height, Math.min(devicePixelRatio || 1, 2));
    };
    const watch = new ResizeObserver(fit);
    watch.observe(holder);
    if (deck.current) {
      watch.observe(deck.current);
      for (const child of deck.current.children) watch.observe(child);
    }
    const swap = new MutationObserver(fit);
    swap.observe(holder, { attributes: true, attributeFilter: ["data-swap"] });
    const hide = () => {
      if (document.hidden && !upright() && runner.current && !runner.current.paused) hold(true);
    };
    const start = (run: Runner) => {
      if (upright()) return;
      setState("ready");
      if (!run.paused) {
        sound.wake();
        if (!info.quiet && !run.bout.verdict) sound.startBand(info.stat - 2);
      }
      // Loading can finish between the viewport changing and its notification.
      run.stop();
      run.start();
    };
    const stop = onTurn((up) => {
      setUp(up);
      const run = runner.current;
      if (!up) {
        mine.checkPad();
        fit();
        if (run) start(run);
        return;
      }
      // Stop the count and the closing beat in place. Only a live duel needs the menu.
      run?.stop();
      if (run?.bout.live && !run.bout.verdict && !run.paused) hold(true);
      mine.clear();
      const zone = deck.current?.querySelector<HTMLElement>("." + s.zone);
      if (stickId.current !== null && zone?.hasPointerCapture(stickId.current)) zone.releasePointerCapture(stickId.current);
      stickId.current = null;
      home.current = { x: 0, y: 0, dx: 0, dy: 0 };
      for (const key of ["--x", "--y", "--dx", "--dy"]) zone?.style.removeProperty(key);
      for (const button of holder.querySelectorAll<HTMLElement>("[data-down=true]")) button.dataset.down = "false";
    });
    document.addEventListener("visibilitychange", hide);
    setState("loading");
    Promise.all([
      info.load(),
      cast.load([match.player, match.rival]),
      cast.loadArt(["stages/" + info.place, "props_food", "props_sea", "props_table", "props_loot"]),
    ]).then(([{ default: kit }]) => {
      if (!live) return;
      fit();
      const bout = kit.make({ seed: match.seed, edge: match.edge });
      const mind = kit.mind(bout, 1, match.skill, match.temper, match.seed);
      const scene = new kit.Scene(bout, stage, cast, sound, [match.player, match.rival]);
      const second = pilot === undefined ? undefined : kit.mind(bout, 0, pilot, { bold: 0.5, patient: 0.5, sly: 0.5 }, match.seed + "pilot");
      const run = (runner.current = new Runner(bout, mind, scene, stage, mine, sound, {
        hud: (h, score) => draw(h, score),
        done: (won, reason) => finish.current(won, reason),
      }, second, match.quick));
      mine.onPause = () => { if (!upright()) hold(!run.paused); };
      sound.heat = 0.2;
      cast.warm(stage.pen, [match.player, match.rival]);
      start(run);
      if (process.env.NODE_ENV !== "production") Object.assign(window, { davy: { bout, scene, stage, run } });
    }, () => live && setState("failed"));

    // The HUD changes sixty times a second, so it writes to the page directly instead of re-rendering React.
    const was = new Map<string, string>();
    const put = (key: string, value: string, write: () => void) => {
      if (was.get(key) === value) return;
      was.set(key, value);
      write();
    };
    const meter = (el: HTMLElement | null, m: Meter | undefined, key: string) => {
      if (!el) return;
      put(key + "on", String(!!m), () => (el.hidden = !m));
      if (!m) return;
      const v = Math.max(0, Math.min(1, m.value)).toFixed(3);
      put(key, v, () => {
        el.style.setProperty("--v", v);
        el.setAttribute("aria-valuenow", String(Math.round(Number(v) * 100)));
      });
      put(key + "t", m.tone ?? "", () => el.style.setProperty("--tone", m.tone ?? "#35c46b"));
      put(key + "h", String(!!m.hot), () => (el.dataset.hot = String(!!m.hot)));
      put(key + "l", m.label, () => {
        el.setAttribute("aria-label", m.label);
        el.firstElementChild!.textContent = m.label;
      });
    };
    function draw(h: Hud, score: [number, number]) {
      const at = bar.current;
      if (!at) return;
      put("timing", String(!!h.timing), () => {
        if (h.timing || surface.dataset.timing) surface.dataset.timing = String(!!h.timing);
      });
      put("mid", h.middle, () => {
        if (!middle.current) return;
        middle.current.textContent = h.middle;
        middle.current.dataset.long = String(h.middle.length > 4);
      });
      put("hint", h.hint ?? "", () => hint.current && (hint.current.textContent = h.hint ?? ""));
      for (const side of [0, 1] as const) {
        meter(at.querySelector(`[data-meter="${side}0"]`), h.meters[side][0], "m" + side + "0");
        meter(at.querySelector(`[data-meter="${side}1"]`), h.meters[side][1], "m" + side + "1");
        const pips = h.goal > 0 && h.goal <= 7;
        put("score" + side, score[side] + "/" + h.goal, () => {
          const el = at.querySelector<HTMLElement>(`[data-score="${side}"]`)!;
          el.setAttribute("aria-label", `${side ? "Rival" : "You"}: ${score[side]}`);
          el.replaceChildren(...(pips
            ? Array.from({ length: h.goal }, (_, i) => Object.assign(document.createElement("i"), { className: i < score[side] ? s.won : "" }))
            : h.goal ? [Object.assign(document.createElement("b"), { textContent: String(score[side]) })] : []));
        });
      }
    }
    return () => {
      live = false;
      stop();
      runner.current?.stop();
      runner.current = null;
      mine.dispose();
      refit.current = null;
      watch.disconnect();
      swap.disconnect();
      document.removeEventListener("visibilitychange", hide);
      sound.stopBand();
    };
  }, [match, info, attempt, hold, pilot]);

  const button = (which: "a" | "b") => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (upright()) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset.down = "true";
      sound.wake();
      hands.current?.press(which, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.currentTarget.dataset.down !== "true") return;
      e.currentTarget.dataset.down = "false";
      hands.current?.press(which, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.currentTarget.dataset.down !== "true") return;
      e.currentTarget.dataset.down = "false";
      hands.current?.press(which, false);
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    tabIndex: -1,
  });
  const stick = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (upright()) return;
      e.preventDefault();
      stickId.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      sound.wake();
      // The stick comes to the thumb, not the thumb to the stick.
      const ring = e.currentTarget.firstElementChild!.getBoundingClientRect(),
        zone = e.currentTarget.getBoundingClientRect();
      const hold = (at: number, low: number, high: number, half: number) => Math.max(low + half, Math.min(high - half, at));
      const x = hold(e.clientX, zone.left, zone.right, ring.width / 2),
        y = hold(e.clientY, zone.top, zone.bottom, ring.height / 2);
      const was = home.current.dx || home.current.dy ? home.current : { dx: 0, dy: 0 };
      const dx = was.dx + x - ring.left - ring.width / 2,
        dy = was.dy + y - ring.top - ring.height / 2;
      home.current = { x, y, dx, dy };
      e.currentTarget.style.setProperty("--dx", dx + "px");
      e.currentTarget.style.setProperty("--dy", dy + "px");
      steer(e);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (stickId.current === e.pointerId && !upright() && e.currentTarget.hasPointerCapture(e.pointerId)) steer(e);
    },
    onPointerUp: rest,
    onPointerCancel: rest,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
  function steer(e: React.PointerEvent<HTMLDivElement>) {
    // Drop the unused axis first, or a diagonal thumb would lose speed.
    let x = info.move === "y" ? 0 : (e.clientX - home.current.x) / 42,
      y = info.move === "x" ? 0 : (e.clientY - home.current.y) / 42;
    const far = Math.hypot(x, y);
    if (far > 1) {
      x /= far;
      y /= far;
    }
    const dead = (n: number) => (Math.abs(n) < 0.22 ? 0 : n);
    if (hands.current) Object.assign(hands.current.touch, { x: dead(x), y: dead(y) });
    e.currentTarget.style.setProperty("--x", String(x));
    e.currentTarget.style.setProperty("--y", String(y));
  }
  function rest(e: React.PointerEvent<HTMLDivElement>) {
    if (stickId.current !== e.pointerId) return;
    stickId.current = null;
    if (hands.current) Object.assign(hands.current.touch, { x: 0, y: 0 });
    e.currentTarget.style.setProperty("--x", "0");
    e.currentTarget.style.setProperty("--y", "0");
  }
  function toggleSound() {
    const next = !muted;
    setMuted(next);
    sound.mute(next);
    try {
      localStorage.setItem(muteKey, next ? "1" : "0");
    } catch {}
  }

  return (
    <div className={s.arena} ref={root} data-touch={touch} data-swap={options.swap} data-state={state}>
      <canvas ref={canvas} role="img"
        onPointerDown={(e) => {
          if (upright() || e.button !== 0 || e.currentTarget.dataset.timing !== "true" || paused) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          sound.wake();
          hands.current?.clickDown(e.pointerId);
        }}
        onPointerUp={(e) => hands.current?.clickUp(e.pointerId)}
        onPointerCancel={(e) => hands.current?.clickUp(e.pointerId)}
        onLostPointerCapture={(e) => hands.current?.clickUp(e.pointerId)}
        aria-label={`${info.name}: ${pirates[match.player][0]} against ${pirates[match.rival][0]}. ${info.goal}`} />
      <div className={s.bar} ref={bar}>
        {([0, 1] as const).map((side) => (
          <div key={side} className={s.side} data-side={side}>
            <Portrait id={side ? match.rival : match.player} className={s.face} />
            <div className={s.stack}>
              <div className={s.name}>
                <strong>{pirates[side ? match.rival : match.player][0]}</strong>
                <span className={s.pips} data-score={side} role="img" />
              </div>
              <div className={s.meter} data-meter={side + "0"} role="meter" aria-valuemin={0} aria-valuemax={100} hidden><span /></div>
              <div className={s.meter} data-meter={side + "1"} data-thin role="meter" aria-valuemin={0} aria-valuemax={100} hidden><span /></div>
            </div>
          </div>
        ))}
        <b className={s.middle} ref={middle} />
      </div>
      <p className={s.hint} ref={hint} aria-live="polite" />
      <div className={s.tools} ref={tools}>
        <button onClick={toggleSound} aria-label={muted ? "Turn sound on" : "Turn sound off"} aria-pressed={muted}>
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button onClick={() => hold(true)} aria-label="Pause">
          <Pause size={18} />
        </button>
      </div>
      <div className={s.deck} ref={deck}>
        {info.move !== "none" && (
          <div className={s.zone} {...stick} aria-hidden="true">
            <div className={s.stick} data-axis={info.move}><i /></div>
          </div>
        )}
        <div className={s.pads}>
          {info.b && (
            <button className={s.b} {...button("b")}>
              {info.b.replace(/ \(.*\)/, "")}
            </button>
          )}
          <button className={s.a} {...button("a")}>
            {info.a.replace(/ \(.*\)/, "")}
          </button>
        </div>
      </div>
      {state === "loading" && <div className={s.veil} role="status">Raising the flags…</div>}
      {state === "failed" && (
        <div className={s.veil} role="alert">
          <h2>This duel did not load</h2>
          <p>Check your connection, then try again.</p>
          <div className={s.row}>
            <button onClick={() => retry((n) => n + 1)} autoFocus><RotateCcw size={18} /> Try again</button>
            <button onClick={quit}>{quitLabel}</button>
          </div>
        </div>
      )}
      {paused && (
        <div className={s.veil} role="dialog" aria-label="Paused" aria-modal="true" inert={lesson}>
         <div className={s.panel}>
          <h2>Paused</h2>
          <dl className={s.keys}>
            {info.move !== "none" && <><dt>{info.move === "x" ? "← →" : info.move === "y" ? "↑ ↓" : "Arrows"}</dt><dd>{info.steer}</dd></>}
            <dt>J</dt><dd>{info.a}</dd>
            {info.b && <><dt>K</dt><dd>{info.b}</dd></>}
          </dl>
          <div className={s.options}>
            <label>Music <input type="range" min={0} max={1} step={0.1} value={options.music} onChange={(e) => change({ music: Number(e.target.value) })} /></label>
            <label>Effects <input type="range" min={0} max={1} step={0.1} value={options.effects} onChange={(e) => change({ effects: Number(e.target.value) })} onPointerUp={() => { if (!upright()) { sound.wake(); sound.play("hit", 0.6); } }} /></label>
            <label>Speed <select value={options.speed} onChange={(e) => change({ speed: Number(e.target.value) })}>{speeds.map((v) => <option key={v} value={v}>{Math.round(v * 100)}%</option>)}</select></label>
            <label>Shake and flashes <input type="checkbox" checked={options.shake} onChange={(e) => { change({ shake: e.target.checked }); runner.current?.calm(!e.target.checked); }} /></label>
            {touch && <label>Left-handed <input type="checkbox" checked={options.swap} onChange={(e) => change({ swap: e.target.checked })} /></label>}
          </div>
          <div className={s.row}>
            <button className={s.hot} onClick={() => hold(false)} autoFocus><Play size={18} /> Keep fighting</button>
            <button onClick={() => setLesson(true)}><CircleHelp size={18} /> How to play</button>
            <button onClick={quit}><LogOut size={18} /> {quitLabel}</button>
          </div>
         </div>
        </div>
      )}
      {paused && lesson && !up && <Lesson trial={match.trial} player={match.player} rival={match.rival} go={() => setLesson(false)} label="Back" />}
    </div>
  );
}
