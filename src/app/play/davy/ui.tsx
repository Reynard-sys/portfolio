"use client";
import { useEffect, useState } from "react";
import { cels, props, type CelName, type PropName } from "./core/cels";
import { castNames } from "./core/cast";
import { entry, type Trial } from "./bouts/roster";
import { colors, pirates, stats, type Stat } from "./tournament";
import { Portrait } from "./Portrait";
import s from "./davy.module.css";

const sheetWidth = 1536;
const poses = {
  idle: ["idle0", "idle1", "idle2", "idle3"],
  win: ["win"],
  down: ["down"],
  brace: ["brace"],
  guard: ["guard"],
  hurt: ["hurt"],
} as const satisfies Record<string, readonly CelName[]>;

/** A drawn pirate in the page. The box is the resting body, so poses never move the layout. */
export function Figure({ id, height, pose = "idle", flip, still }: { id: number; height: number; pose?: keyof typeof poses; flip?: boolean; still?: boolean }) {
  const [n, turn] = useState(0);
  const names = poses[pose];
  useEffect(() => {
    if (still || names.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => turn((v) => v + 1), 180);
    return () => clearInterval(timer);
  }, [names, still]);
  const set = cels[castNames[id]],
    cel = set?.frames[names[n % names.length]];
  if (!set || !cel) return <span className={s.figure} style={{ height, width: height * 0.7 }} />;
  const [x, y, w, h, ax, ay] = cel;
  return (
    <span className={s.figure} style={{ height, width: height * 0.7, scale: flip ? "-1 1" : undefined }} aria-hidden="true">
      <span
        style={{
          position: "absolute",
          bottom: 0,
          left: "50%",
          width: w,
          height: h,
          background: `url("/arcade/davy/cast/${castNames[id]}.webp") -${x}px -${y}px / ${sheetWidth}px auto`,
          transformOrigin: `${ax}px ${ay}px`,
          transform: `translate(${-ax}px, ${h - ay}px) scale(${height / set.stand})`,
        }}
      />
    </span>
  );
}

export function Prop({ name, size }: { name: PropName; size: number }) {
  const at = props[name];
  if (!at) return <span style={{ width: size, height: size, display: "block" }} />;
  const [sheet, x, y, w, h] = at,
    k = size / Math.max(w, h);
  return (
    <span className={s.prop} style={{ width: size, height: size }} aria-hidden="true">
      <span
        style={{
          width: w * k,
          height: h * k,
          background: `url("/arcade/davy/${sheet}.webp") ${-x * k}px ${-y * k}px / ${sheetWidth * k}px auto`,
        }}
      />
    </span>
  );
}

export const emblem: Record<Trial, PropName> = {
  ring: "iRing", race: "dinghyRed", barrel: "barrel", planks: "iPlank", feast: "meat", tug: "anchor", grip: "iArms", joust: "iLance", loot: "goblet", dodge: "iSpar",
  blades: "iSwords", rally: "keg", draw: "iPistols", knives: "knife", hotbomb: "bomb", slice: "ball", climb: "rope", harpoon: "harpoon", gulls: "gull", drums: "drum",
  broadside: "cannon", bluff: "cup", shells: "pearl", cards: "card", glyphs: "iTablet", traps: "iTrap", dig: "shovel", fuse: "iFuse", flags: "flagBlue", stars: "iStars",
};

export function Medals({ count }: { count: number }) {
  return (
    <span className={s.medals} role="img" aria-label={["No medals yet", "Beat a Rookie", "Beat a Rival", "Beat a Captain"][count]}>
      {[1, 2, 3].map((n) => <i key={n} data-on={count >= n} />)}
    </span>
  );
}

export function Stats({ id, focus, bonus = 0 }: { id: number; focus?: Stat; bonus?: number }) {
  return (
    <span className={s.stats}>
      {([2, 3, 4] as const).map((k) => (
        <span key={k} data-focus={focus === k} style={{ "--tone": colors[k] } as React.CSSProperties}>
          <small>{stats[k]}</small>
          <b>{pirates[id][k] + (focus === k ? bonus : 0)}</b>
        </span>
      ))}
    </span>
  );
}

export function Card({ id, chosen, disabled, focus, bonus, tag, onClick }: {
  id: number;
  chosen?: boolean;
  disabled?: boolean;
  focus?: Stat;
  bonus?: number;
  tag?: string;
  onClick: () => void;
}) {
  return (
    <button className={s.card} aria-pressed={chosen} disabled={disabled} onClick={onClick}>
      <Portrait id={id} className={s.cardFace} />
      <strong>{pirates[id][0]}</strong>
      <small className={s.trade}>{tag ?? pirates[id][1]}</small>
      <Stats id={id} focus={focus} bonus={bonus} />
    </button>
  );
}

export function Controls({ trial }: { trial: Trial }) {
  const info = entry(trial);
  const [touch, set] = useState(false);
  useEffect(() => set(matchMedia("(pointer: coarse)").matches), []);
  const move = { x: "← →", y: "↑ ↓", xy: "Arrows", none: "" }[info.move];
  return (
    <dl className={s.controls}>
      {info.move !== "none" && <div><dt>{touch ? "Stick" : move}</dt><dd>{info.steer}</dd></div>}
      <div><dt data-key="a">{touch ? "Red" : "J"}</dt><dd>{info.a}</dd></div>
      {info.b && <div><dt data-key="b">{touch ? "Blue" : "K"}</dt><dd>{info.b}</dd></div>}
    </dl>
  );
}
