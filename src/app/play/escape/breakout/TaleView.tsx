"use client";
import { useEffect, useRef } from "react";
import type { Run } from "./run";
import { HOLD, inkMarks, lettersShown, speakers } from "./tale";
import { drawPortrait } from "./taleArt";
import s from "./TaleView.module.css";

function Portrait({ g }: { g: Run }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, c = el.getContext("2d")!;
    const size = (el.width = el.height = Math.round(132 * Math.min(2, window.devicePixelRatio || 1)));
    let request = 0;
    const loop = () => {
      request = requestAnimationFrame(loop);
      const tale = g.tale, beat = tale?.scene.beats[tale.beat];
      if (!tale || !beat?.who) return;
      drawPortrait(c, beat.who, size, g.taleCalm ? 1 : tale.total, !g.taleCalm && lettersShown(tale, false) < beat.text.length);
    };
    loop();
    return () => cancelAnimationFrame(request);
  }, [g]);
  return <canvas ref={ref} className={s.portrait} aria-hidden="true" />;
}

/** Whatever the story is saying now, over the live canvas. A press anywhere turns the page. */
export function Tale({ g, gamepad, compact, onPress }: { g: Run; gamepad: boolean; compact: boolean; onPress: (down: boolean) => void }) {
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
      <i className={s.bar} data-low="true" />
      <span className={s.heard} role="status" aria-live="polite">
        {scene.kind === "mark" ? `${scene.title}. ${scene.by}. ` : who ? who.name + ": " : at === 0 ? scene.title + ". " : ""}
        {beat.text}
      </span>
      {scene.kind === "paint" && at === 0 && <strong className={s.title} aria-hidden="true">{scene.title}</strong>}
      {scene.kind === "mark" ? (
        <div className={s.note} aria-hidden="true">
          <small>{scene.title}</small>
          {words}
          <em>{scene.by}</em>
          <small>Note {read} of {inkMarks.length}</small>
        </div>
      ) : (
        <div className={s.box}>
          {who && <Portrait g={g} />}
          <div>
            {who && (
              <div className={s.name} aria-hidden="true">
                <strong>{who.name}</strong> <small>{who.title}</small>
              </div>
            )}
            {words}
          </div>
        </div>
      )}
      <div className={s.keys}>
        <span data-done={shown >= beat.text.length}>
          <kbd>{compact ? "Tap" : gamepad ? "A" : "Space"}</kbd> {at === scene.beats.length - 1 ? "Close" : "Next"}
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
