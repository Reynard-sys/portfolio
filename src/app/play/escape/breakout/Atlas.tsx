import { type CSSProperties } from "react";
import { floorNumber, floors, rooms } from "./prison";
import type { Run } from "./run";
import s from "./campaign.module.css";

const depth = [0, 120, 260, 400, 550, 720, 720, 950];
const layers = [1, 2, 3, 4, 5, 7];
const palette = ["", "#ff8a81", "#9dd8ce", "#ffd777", "#ff9856", "#a6e3ff", "#ff9dcc", "#cdacff"];
export function Atlas({ g, select }: { g: Run; select: (n: number) => void }) {
  return (
    <div className={s.atlas}>
      <div className={s.depths}>
        {layers.map((floor) => {
          const nodes = Object.values(rooms).filter(
            (r) => r.floor === floor || (floor === 5 && r.floor === 6),
          );
          const scene = nodes.at(-1)!.floor === 6 ? 5 : floor;
          return (
            <button
              key={floor}
              onClick={() => select(floor)}
              data-chosen={nodes.includes(g.room)}
              style={
                {
                  "--layer": palette[floor],
                  "--px": (scene % 2) * 100 + "%",
                  "--py": (Math.floor(scene / 2) * 100) / 3 + "%",
                } as CSSProperties
              }
            >
              <span>
                {floorNumber[floor]}　{floors[floor]}
                {floor === 5 ? " / 5.5" : ""}
              </span>
              <svg viewBox="0 0 1070 275" aria-hidden="true">
                {nodes.flatMap((r) =>
                  r.links
                    .filter((l) => nodes.includes(rooms[l.to]))
                    .map((l) => (
                      <line
                        key={r.id + l.to + l.x}
                        x1={r.map.x}
                        y1={r.map.y}
                        x2={rooms[l.to].map.x}
                        y2={rooms[l.to].map.y}
                        stroke="currentColor"
                        strokeWidth={11}
                      />
                    )),
                )}
                {nodes.map((r) => (
                  <circle
                    key={r.id}
                    cx={r.map.x}
                    cy={r.map.y}
                    r={r === g.room ? 48 : 26}
                    fill={r === g.room ? "#ffba37" : g.seen.has(r.id) ? "white" : "#0e1c2d"}
                    stroke="currentColor"
                    strokeWidth={10}
                  />
                ))}
              </svg>
              <small>−{depth[floor]}m</small>
            </button>
          );
        })}
      </div>
      <div className={s.ascent}>
        {[11, 10, 9, 8].map((n) => (
          <button key={n} onClick={() => select(n)} data-chosen={g.room.floor === n}>
            ↑　{floors[n]}
          </button>
        ))}
      </div>
    </div>
  );
}
