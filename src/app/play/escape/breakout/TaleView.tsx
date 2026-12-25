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
  onPress,
}: {
  g: Run;
  gamepad: boolean;
  compact: boolean;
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
  const read = inkMarks.filter((m) => g.has("ink:" + m.id) || tale.id === "ink:" + m.id).length;
  const words = (
    <p className={s.words} aria-hidden="true">
      {beat.text.slice(0, shown)}
      <span>{beat.text.slice(shown)}</span>
    </p>
  );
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
      <i className={s.bar} />
      {scene.kind !== "mark" && (
        <header className={s.reel} aria-hidden="true">
          <span>
            {scene.title ??
              (tale.id.startsWith("fight:") ? "Showdown" : tale.id.startsWith("rescue:") ? "New ally" : "Impel Down")}
          </span>
          <div>
            {scene.beats.map((_, i) => (
              <i key={i} data-past={i < at} data-active={i === at} />
            ))}
          </div>
        </header>
      )}
      <i className={s.bar} data-low="true" />
      <span className={s.heard} role="status" aria-live="polite">
        {scene.kind === "mark" ? `${scene.title}. ${scene.by}. ` : who ? who.name + ": " : at === 0 ? scene.title + ". " : ""}
        {beat.text}
      </span>
      {scene.kind === "mark" ? (
        <div className={s.note} aria-hidden="true">
          <small>{scene.title}</small>
          {words}
          <em>{scene.by}</em>
          <small>
            Note {read} of {inkMarks.length}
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
      <div className={s.keys}>
        <span data-done={shown >= beat.text.length}>
          <kbd>{compact ? "Tap" : gamepad ? "A" : "Space"}</kbd>{" "}
          {shown < beat.text.length ? "Reveal" : at === scene.beats.length - 1 ? "Close" : "Next"}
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
    </div>
  );
}
