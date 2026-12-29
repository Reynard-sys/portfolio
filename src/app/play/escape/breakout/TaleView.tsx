"use client";
import { useEffect, useRef } from "react";
import type { Run } from "./run";
import { HOLD, inkMarks, lettersShown, speakers } from "./tale";
import s from "./TaleView.module.css";

/** Whatever the story is saying now, over the live canvas. A press anywhere turns the page. */
export function Tale({
  g,
  gamepad,
  compact,
  confirmKey,
  onPress,
}: {
  g: Run;
  gamepad: boolean;
  compact: boolean;
  confirmKey?: string;
  onPress: (down: boolean) => void;
}) {
  const tale = g.tale;
  // Let go of the button if the scene closes under a finger
  const press = useRef(onPress);
  press.current = onPress;
  useEffect(() => () => press.current(false), []);
  if (!tale) return null;
  const { scene, beat: at } = tale;
  const beat = scene.beats[at];
  const shown = scene.kind === "mark" ? beat.text.length : lettersShown(tale, g.taleCalm);
  const who = beat.who && speakers[beat.who];
  const words = (
    <p className={s.words} aria-hidden="true">
      {beat.text.slice(0, shown)}
      <span>{beat.text.slice(shown)}</span>
    </p>
  );
  const talk = scene.kind === "talk";
  const done = shown >= beat.text.length;
  const last = at === scene.beats.length - 1;
  return (
    <div
      className={s.tale}
      data-kind={scene.kind}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onPress(true);
      }}
      onPointerUp={() => onPress(false)}
      onPointerCancel={() => onPress(false)}
      onLostPointerCapture={() => onPress(false)}
    >
      {!talk && <i className={s.bar} />}
      {scene.kind === "paint" && (
        <header className={s.reel} aria-hidden="true">
          <span>{scene.title}</span>
          <div>
            {scene.beats.map((_, i) => (
              <i key={i} data-past={i < at} data-active={i === at} />
            ))}
          </div>
        </header>
      )}
      {!talk && <i className={s.bar} data-low="true" />}
      <span className={s.heard} role="status" aria-live="polite">
        {scene.kind === "mark" ? `${scene.title}. ${scene.by}. ` : who ? who.name + ": " : at === 0 ? scene.title + ". " : ""}
        {beat.text}
      </span>
      {talk ? (
        <div className={s.dialogue} aria-hidden="true">
          <strong key={beat.who}>{who?.name}</strong>
          {words}
          <svg viewBox="0 0 32 24" width="32" height="24" fill="none" stroke="currentColor" strokeWidth="1.8">
            {done && (last
              ? <path d="M16 6 22 12 16 18 10 12Z" />
              : <path d="M5 7 16 15 27 7 M12 16 16 19 20 16" />)}
            {tale.hold > 0 && (
              <circle cx="16" cy="12" r="11" pathLength="1" strokeDasharray="1"
                strokeDashoffset={1 - Math.min(1, tale.hold / HOLD)} transform="rotate(-90 16 12)" />
            )}
          </svg>
        </div>
      ) : scene.kind === "mark" ? (
        <div className={s.note} aria-hidden="true">
          <small>{scene.title}</small>
          {words}
          <em>{scene.by}</em>
          <small>
            Note {inkMarks.filter((m) => g.has("ink:" + m.id) || tale.id === "ink:" + m.id).length} of {inkMarks.length}
          </small>
        </div>
      ) : (
        <div className={s.box}>
          <div>
            {who && (
              <div key={beat.who} data-hero={beat.who === "luffy"} className={s.name} aria-hidden="true">
                <strong>{who.name}</strong> <small>{who.title}</small>
              </div>
            )}
            {words}
          </div>
        </div>
      )}
      {!talk && (
        <div className={s.keys}>
          <span data-done={done}>
            <kbd>{compact ? "Tap" : confirmKey ?? (gamepad ? "A" : "Space")}</kbd>{" "}
            {!done ? "Reveal" : last ? "Close" : "Next"}
          </span>
          {scene.beats.length > 1 && (
            <span>
              Hold to skip
              <i className={s.hold}>
                <b style={{ transform: `scaleX(${Math.min(1, tale.hold / HOLD)})` }} />
              </i>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
