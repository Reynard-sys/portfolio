import { useEffect, useRef, useState, useCallback } from "react";
import { randomStream } from "../voyage";
import { Finish } from "./duels";
import s from "./davy.module.css";
type DuelProps = { difficulty: number; seed: number; done: Finish };
export default function Ring({ difficulty: d, seed, done }: DuelProps) {
  const [turnNo, next] = useState(0);
  const bot = turnNo % 2 === 1;
  const [pull, set] = useState({ x: 0, y: 0 });
  const [angle, turn] = useState(0);
  const [r, render] = useState({ x: 0, y: 70, redX: (seed % 137) - 68, redY: -32, shot: false });
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const fire = useCallback(
    (x: number, y: number) => {
      if (r.shot || Math.hypot(x, y) < 8) return;
      render({ ...r, shot: true });
      let a = 0,
        b = 70,
        c = r.redX,
        f = r.redY,
        vx = -x * 0.18,
        vy = -y * 0.18,
        rx = 0,
        ry = 0;
      let hit = false,
        t = 0;
      let before = 0;
      function move(now: number) {
        if (now - before < 1000 / 65) {
          frame.current = requestAnimationFrame(move);
          return;
        }
        before = now;
        a += vx;
        b += vy;
        c += rx;
        f += ry;
        vx *= 0.967;
        vy *= 0.967;
        rx *= 0.968;
        ry *= 0.968;
        const gap = Math.hypot(c - a, f - b);
        if (gap < 43 && !hit) {
          const nx = (c - a) / (gap || 1),
            ny = (f - b) / (gap || 1);
          const force = Math.max(0, nx * vx + ny * vy);
          rx = nx * force * 1.05;
          ry = ny * force * 1.05;
          vx -= nx * force;
          vy -= ny * force;
          hit = true;
        }
        render({ x: a, y: b, redX: c, redY: f, shot: true });
        if (Math.hypot(c, f) > 126) {
          done(!bot, bot ? "The bot scored a ring out." : "Ring out! The crowd went wild.");
          return;
        }
        if (++t >= 85 || (!hit && Math.hypot(a, b) > 147)) {
          render({
            x: 0,
            y: 70,
            redX: bot ? ((seed + turnNo * 29) % 137) - 68 : r.redX,
            redY: -32,
            shot: false,
          });
          next(turnNo + 1);
          turn(0);
          return;
        }
        frame.current = requestAnimationFrame(move);
      }
      frame.current = requestAnimationFrame(move);
    },
    [r, done, turnNo, seed, bot],
  );
  useEffect(() => {
    if (!bot || r.shot) return;
    const rng = randomStream(seed + ":" + turnNo);
    const theta = Math.atan2(-r.redX, 102) + (rng() - 0.5) * (1.55 - 0.96 * d);
    const id = setTimeout(() => fire(Math.sin(theta) * 56, Math.cos(theta) * 56), 900);
    return () => clearTimeout(id);
  }, [turnNo, r, fire, bot, d, seed]);
  function drag(e: React.PointerEvent<SVGSVGElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      e.currentTarget.getScreenCTM()!.inverse(),
    );
    const n = Math.max(1, Math.hypot(p.x, p.y - 70) / 57);
    set({ x: p.x / n, y: (p.y - 70) / n });
  }
  const x = pull.x || (!pull.y ? Math.sin(angle) * 56 : 0),
    y = pull.y || (!pull.x ? Math.cos(angle) * 56 : 0);
  return (
    <div className={s.ring}>
      <b>{bot ? "Bot’s turn" : "Your turn"}</b>
      <svg
        viewBox="-145 -145 290 290"
        role="img"
        aria-label="Pull the yellow puck away from the red puck"
        onPointerDown={(e) => {
          if (!bot && !r.shot) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={drag}
        onPointerUp={() => {
          if (!bot) fire(pull.x, pull.y);
          set({ x: 0, y: 0 });
        }}
        onPointerCancel={() => set({ x: 0, y: 0 })}
      >
        <circle r="126" fill="#136f87" stroke="#ffe89e" strokeWidth="7" />
        <circle r="94" fill="none" stroke="white" opacity=".3" strokeDasharray="4 5" />
        {!bot && !r.shot && (
          <path
            d={`M0 70 l${-x * 2} ${-y * 2}`}
            stroke="white"
            strokeDasharray="5 4"
            strokeWidth="4"
          />
        )}
        <circle cx={r.redX} cy={r.redY} r="22" fill="#f7533a" stroke="#15152c" strokeWidth="4" />
        <circle
          cx={r.x + pull.x}
          cy={r.y + pull.y}
          r="21"
          fill={bot ? "#c2a1ff" : "#ffd848"}
          stroke="#15152c"
          strokeWidth="4"
        />
      </svg>
      <div className={s.inline}>
        <button disabled={bot || r.shot} onClick={() => turn(angle + 0.09)}>
          Aim left
        </button>
        <button disabled={bot || r.shot} onClick={() => fire(x, y)}>
          Launch
        </button>
        <button disabled={bot || r.shot} onClick={() => turn(angle - 0.09)}>
          Aim right
        </button>
      </div>
    </div>
  );
}
