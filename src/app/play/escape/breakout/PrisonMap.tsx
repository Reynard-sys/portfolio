"use client";
import { crests, floorNumber, hazardPos, world, type Biome, type Crest, type Item } from "./world";
import type { Run } from "./run";
import s from "./campaign.module.css";

export const BOSS_NAMES: Record<string, string> = {
  alpha: "Blugori Alpha",
  bull: "Minotaurus",
  rhino: "Minorhinoceros",
  sphinx: "Sphinx",
  hanny: "Hannyabal",
  venom: "Magellan",
  demon: "Venom Demon Magellan",
  tally: "The Tallyman",
};

export const BIOME_COLOR: Record<Biome, { fill: string; stroke: string; contour: string }> = {
  dock: { fill: "#173147", stroke: "#88bdd9", contour: "#2b5678" },
  crimson: { fill: "#3e1927", stroke: "#ff8378", contour: "#6e2c40" },
  beast: { fill: "#13353a", stroke: "#74dbca", contour: "#245d63" },
  starvation: { fill: "#3a2915", stroke: "#f7c966", contour: "#6e4e27" },
  blazing: { fill: "#3d1d13", stroke: "#ff914d", contour: "#753721" },
  mirror: { fill: "#1f244c", stroke: "#9beeff", contour: "#3d4a8a" },
  freezing: { fill: "#122f45", stroke: "#7cd7ff", contour: "#25577a" },
  newkama: { fill: "#40183a", stroke: "#ff9ccc", contour: "#732d67" },
  eternal: { fill: "#23173d", stroke: "#c59bff", contour: "#472f75" },
  alert: { fill: "#3a1322", stroke: "#ff727d", contour: "#6e263f" },
  gates: { fill: "#1b3650", stroke: "#ffe07d", contour: "#3e698a" },
};

export function itemColor(it: Item): string {
  if (it.type === "cell") return "#67fad0";
  if (it.type === "ally" || it.id === "Ivankov") return "#ffcf68";
  if (it.type === "story") return "#ff8252";
  if (it.type === "switch") return "#ffd166";
  if (it.id in crests) return crests[it.id as Crest].color;
  return "#8ce8ff";
}

/** The corner radar. The full chart is in Atlas.tsx. */
export function MiniMap({ g, onOpenMap }: { g: Run; onOpenMap?: () => void }) {
  const winW = 1900;
  const winH = 1290;
  const vx = g.x - winW / 2;
  const vy = g.y - winH / 2;
  const bc = BIOME_COLOR[g.zone.biome];
  const risingAbyss = g.abyssActive && (g.zone.id === "threshold" || g.zone.id === "throat" || g.zone.id === "bulkhead");
  const risingVenom = g.venomActive && g.zone.id === "shaft";
  const hazardY = risingAbyss ? g.abyssY : risingVenom ? g.venomY : null;

  const cavities = world.cavities.filter(
    (cv) => cv.x + cv.w >= vx && cv.x <= vx + winW && cv.y + cv.h >= vy && cv.y <= vy + winH,
  );
  const plats = g.platforms.filter(
    (p) =>
      (!p.unlock || g.has(p.unlock)) &&
      p.x + p.w >= vx &&
      p.x <= vx + winW &&
      p.y >= vy - 40 &&
      p.y <= vy + winH + 40,
  );
  const gates = world.solids.filter(
    (sl) =>
      !sl.bedrock &&
      (!sl.hides || g.has("Buggy")) &&
      g.solidActive(sl) &&
      sl.x + sl.w >= vx &&
      sl.x <= vx + winW &&
      sl.y + sl.h >= vy &&
      sl.y <= vy + winH,
  );
  const hz = world.hazards.filter((h) => {
    if (
      h.type !== "ring" &&
      h.type !== "orb" &&
      h.type !== "soar" &&
      h.type !== "updraft" &&
      h.type !== "saw" &&
      h.type !== "wingmould" &&
      h.type !== "spring"
    ) {
      return false;
    }
    const minX = Math.min(h.x, h.x2 ?? h.x) - (h.w ?? h.r ?? 60);
    const maxX = Math.max(h.x, h.x2 ?? h.x) + (h.w ?? h.r ?? 60);
    const minY = Math.min(h.y, h.y2 ?? h.y) - h.h;
    const maxY = Math.max(h.y, h.y2 ?? h.y) + h.h;
    return maxX >= vx && minX <= vx + winW && maxY >= vy && minY <= vy + winH;
  });
  const nearbyItems = world.items.filter(
    (it) =>
      it.type !== "crate" &&
      (it.type === "cell" || g.activeItem(it)) &&
      it.x >= vx &&
      it.x <= vx + winW &&
      it.y >= vy &&
      it.y <= vy + winH,
  );

  return (
    <button
      type="button"
      className={s.miniMap}
      data-alert={risingAbyss || risingVenom || undefined}
      onClick={onOpenMap}
      aria-label={`Mini-map radar: ${g.zone.name}. Click or press M to open full chart, Tab to toggle.`}
      title="Open full chart (M) · Toggle radar (Tab)"
    >
      <svg viewBox={`${vx} ${vy} ${winW} ${winH}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect x={vx} y={vy} width={winW} height={winH} fill="#040b16" />
        {cavities.map((cv, i) => (
          <rect
            key={i}
            x={cv.x}
            y={cv.y}
            width={cv.w}
            height={cv.h}
            fill={BIOME_COLOR[cv.biome].fill}
            fillOpacity={0.9}
            stroke={BIOME_COLOR[cv.biome].stroke}
            strokeOpacity={0.45}
            strokeWidth={14}
          />
        ))}
        {gates.map((sl, i) => (
          <rect
            key={"g" + i}
            x={sl.x}
            y={sl.y}
            width={sl.w}
            height={sl.h}
            fill={sl.openWhen ? "#ff7c59" : "#ffd26b"}
          />
        ))}
        {plats.map((p, i) => {
          if (p.kind === "flip") {
            return (
              <g key={"p" + i} opacity={0.9}>
                <line
                  x1={p.x}
                  y1={p.y + 12}
                  x2={p.x + p.w}
                  y2={p.y + 12}
                  stroke="#6de5f5"
                  strokeWidth={22}
                  strokeOpacity={0.5}
                />
                <line
                  x1={p.x}
                  y1={p.y + 12}
                  x2={p.x + p.w}
                  y2={p.y + 12}
                  stroke="#ffd86b"
                  strokeWidth={22}
                  strokeDasharray="44 30"
                />
              </g>
            );
          }
          return (
            <rect
              key={"p" + i}
              x={p.x}
              y={p.y}
              width={p.w}
              height={28}
              fill={
                p.kind === "rest"
                  ? "#67fad0"
                  : p.kind === "lift"
                    ? "#ffd666"
                    : p.kind === "crumble"
                      ? "#e39f64"
                      : "#cfe0ed"
              }
              opacity={0.85}
            />
          );
        })}
        {hz.map((h, i) => {
          if (h.type === "ring") {
            return <circle key={"h" + i} cx={h.x} cy={h.y} r={34} fill="none" stroke="#ffda6b" strokeWidth={16} />;
          }
          if (h.type === "orb") {
            return <circle key={"h" + i} cx={h.x} cy={h.y} r={28} fill="#d79eff" />;
          }
          if (h.type === "saw") {
            const pos = hazardPos(h, g.time);
            const sr = Math.max(28, h.r ?? 28);
            return (
              <g key={"h" + i}>
                {(h.x2 !== undefined || h.y2 !== undefined) && (
                  <line
                    x1={h.x}
                    y1={h.y}
                    x2={h.x2 ?? h.x}
                    y2={h.y2 ?? h.y}
                    stroke="#c85b6a"
                    strokeWidth={14}
                    strokeDasharray="28 22"
                    strokeLinecap="round"
                  />
                )}
                <g transform={`translate(${pos.x}, ${pos.y})`}>
                  <circle r={sr} fill="#2d1520" stroke="#e0586d" strokeWidth={14} />
                  <circle r={sr * 0.56} fill="none" stroke="#cfdce8" strokeWidth={10} strokeDasharray="16 12" />
                </g>
              </g>
            );
          }
          if (h.type === "wingmould") {
            const pos = hazardPos(h, g.time);
            return (
              <polygon
                key={"h" + i}
                points="0,-36 30,0 0,36 -30,0"
                transform={`translate(${pos.x}, ${pos.y})`}
                fill="#fff4d4"
                stroke="#d9ad4e"
                strokeWidth={12}
                strokeLinejoin="round"
              />
            );
          }
          if (h.type === "spring") {
            return (
              <polyline
                key={"h" + i}
                points="-36,16 0,-22 36,16"
                transform={`translate(${h.x}, ${h.y - 12})`}
                fill="none"
                stroke="#ffdf6b"
                strokeWidth={18}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          }
          if (h.type === "updraft") {
            const uw = h.w ?? 140;
            return <rect key={"h" + i} x={h.x - uw / 2} y={h.y - h.h} width={uw} height={h.h} fill="#7ceaff38" />;
          }
          if (h.type === "soar") {
            const sw = h.w ?? 140;
            return <rect key={"h" + i} x={h.x - sw / 2} y={h.y - h.h} width={sw} height={h.h} fill="#ffe68866" />;
          }
          return null;
        })}
        {nearbyItems.map((it) => {
          const isSnail = it.type === "cell";
          const isActiveSnail = isSnail && g.cell === it.id;
          return (
            <circle
              key={it.id}
              cx={it.x}
              cy={it.y - 26}
              r={isActiveSnail ? 44 : 34}
              fill={itemColor(it)}
              stroke="#050d18"
              strokeWidth={12}
            />
          );
        })}
        {hazardY !== null && hazardY <= vy + winH && (
          <g>
            <rect
              x={vx}
              y={Math.max(vy, hazardY)}
              width={winW}
              height={Math.max(0, vy + winH - Math.max(vy, hazardY))}
              fill={risingAbyss ? "#b8293acc" : "#7e25a8cc"}
            />
            <line
              x1={vx}
              y1={Math.max(vy, hazardY)}
              x2={vx + winW}
              y2={Math.max(vy, hazardY)}
              stroke={risingAbyss ? "#ffcf68" : "#f0a6ff"}
              strokeWidth={24}
            />
          </g>
        )}
        {/* Live Player Facing Arrow */}
        <g transform={`translate(${g.x}, ${g.y - 30})`}>
          <circle r={76} fill="#ffcf532e" stroke={bc.stroke} strokeWidth={12} strokeOpacity={0.7} />
          <polygon
            points={g.face >= 0 ? "58,0 -34,-40 -14,0 -34,40" : "-58,0 34,-40 14,0 34,40"}
            fill="#ffe47a"
            stroke="#130b16"
            strokeWidth={12}
          />
        </g>
      </svg>
      <div className={s.miniMapBar}>
        <span>{g.zone.floor >= 8 ? "ALERT" : `L${floorNumber[g.zone.floor]}`}</span>
        <small>{g.depthMeters === 0 ? "0m" : `${g.depthMeters}m`} · TAB</small>
      </div>
    </button>
  );
}
