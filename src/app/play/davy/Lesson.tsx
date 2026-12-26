"use client";
import { useEffect, useRef, useState } from "react";
import { lessons } from "./bouts/lessons";
import { entry, type Trial } from "./bouts/roster";
import { idlePad } from "./core/bout";
import { cast } from "./core/cast";
import type { Hands } from "./core/input";
import { Runner } from "./core/runner";
import { Sound } from "./core/sound";
import { Stage, useFonts as adoptFonts } from "./core/stage";
import { pirates } from "./tournament";
import s from "./lesson.module.css";

type Props = { trial: Trial; player: number; rival: number; go: () => void; label: string };
const arrows = { x: "← →", y: "↑ ↓", xy: "Arrows", none: "" };
const even = { bold: 0.6, patient: 0.4, sly: 0.4 };

/** How to play one duel: the duel itself, played by two rivals, beside three short steps. */
export default function Lesson({ trial, player, rival, go, label }: Props) {
  const info = entry(trial),
    canvas = useRef<HTMLCanvasElement>(null),
    dialog = useRef<HTMLDivElement>(null);
  const [touch, setTouch] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => setTouch(matchMedia("(pointer: coarse)").matches), []);
  useEffect(() => {
    const surface = canvas.current!,
      calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
      hush = new Sound();
    let live = true,
      run: Runner | null = null,
      timer = 0;
    adoptFonts(document.body);
    const stage = new Stage(surface, true);
    stage.names = matchMedia("(pointer: coarse)").matches ? { a: "Red", b: "Blue" } : { a: "J", b: "K" };
    const fit = () => stage.resize(surface.clientWidth, surface.clientHeight, Math.min(devicePixelRatio || 1, 2));
    const watch = new ResizeObserver(fit);
    watch.observe(surface);
    const hands = { read: idlePad, clear() {} } as unknown as Hands;
    Promise.all([
      info.load(),
      cast.load([player, rival]),
      cast.loadArt(["stages/" + info.place, "props_food", "props_sea", "props_table", "props_loot"]),
    ]).then(([{ default: kit }]) => {
      const play = (n: number) => {
        if (!live) return;
        const seed = `lesson${n}`,
          bout = kit.make({ seed, edge: [0, 0] });
        run = new Runner(bout, kit.mind(bout, 1, 0.45, even, seed), new kit.Scene(bout, stage, cast, hush, [player, rival]), stage, hands, hush, {
          hud: () => {},
          done: () => { run?.stop(); timer = window.setTimeout(() => play(n + 1), 0); },
        }, kit.mind(bout, 0, 0.8, even, seed + "a"), true);
        run.start();
        setShown(true);
        // Less motion asked for: play a short stretch, then hold still.
        if (calm) timer = window.setTimeout(() => run?.pause(true), 5000);
      };
      if (live) fit();
      play(0);
    }, () => {});
    return () => {
      live = false;
      run?.stop();
      clearTimeout(timer);
      watch.disconnect();
    };
  }, [info, player, rival]);

  const say = (text: string) => text.split(/(\{[ABM]\})/).map((part, i) =>
    part === "{A}" ? <kbd key={i} data-key="a">{touch ? "Red" : "J"}</kbd>
      : part === "{B}" ? <kbd key={i} data-key="b">{touch ? "Blue" : "K"}</kbd>
        : part === "{M}" ? <kbd key={i}>{touch ? "Stick" : arrows[info.move]}</kbd> : part);

  return (
    <div className={s.veil} role="dialog" aria-modal="true" aria-labelledby="lesson-title" ref={dialog}
      onKeyDown={(e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); go(); }
        // One button in here, so Tab has nowhere else to go.
        if (e.key === "Tab") { e.preventDefault(); dialog.current?.querySelector("button")?.focus(); }
      }}>
      <div className={s.sheet}>
        <header>
          <h2 id="lesson-title">{info.name}</h2>
          <p>{info.goal}</p>
        </header>
        <div className={s.demo}>
          <canvas ref={canvas} role="img" aria-label={`Two pirates playing ${info.name}`} />
          {!shown && <span>Setting the stage…</span>}
          <b>You are {pirates[player][0]}</b>
        </div>
        <ol>{lessons[trial].map((step) => <li key={step}><p>{say(step)}</p></li>)}</ol>
        <button onClick={go} autoFocus>{label}</button>
      </div>
    </div>
  );
}
