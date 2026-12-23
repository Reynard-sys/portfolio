import { BOSS_CONFIGS, type Escape } from "./engine";
import { bells, districts } from "./campaign";
import { guide } from "./guidance";
import type { Point } from "./levels";
import { RELICS } from "./relics";
import { cells, inDock, landings, operating, rests, shafts, shrines, vessel } from "./world";
import s from "./escape.module.css";

// A survey of connected galleries. Flatten small changes in floor height
// so a long walk reads as a single passage, including on a phone.
const rows = [370, 266, 162, 54];
const rooms = [
  [66, 370],
  [66, 266],
  [594, 370],
  [594, 266],
  [66, 162],
  [594, 162],
  [363, 54],
];
const horizontal = [
  "M27 370H166L180 359H221L232 370H330",
  "M27 266H174L190 253H244L257 266H330M174 266L191 281H243L257 266",
  "M330 370H373L388 354H417L431 370H633",
  "M330 266H418L436 279H484L499 266H633M418 266L436 251H484L499 266",
  "M27 162H166L182 174H214L232 162H330",
  "M330 162H410L427 150H450L460 162H633",
  "M280 162V54H405",
];
function project(p: Point) {
  const row = p.y < 940 ? 3 : p.y < 2190 ? 2 : p.y < 3120 ? 1 : 0;
  let y = rows[row];
  const x = p.x / 10;
  if (Math.abs(x - 280) < 12 && p.y < 1950) y = 54 + (108 * Math.max(0, p.y - 460)) / 1490;
  const col = shafts.findIndex((s) => Math.abs(s - p.x) < 109);
  if (col >= 0) {
    const [bottom, mid, top] = landings.map((row) => row[col]);
    y =
      p.y > mid
        ? 266 + 104 * Math.min(1, (p.y - mid) / (bottom - mid))
        : 162 + 104 * Math.max(0, (p.y - top) / (mid - top));
  } else if (row === 0 && x >= 176 && x <= 226) y = 359;
  else if (row === 0 && x >= 385 && x <= 425) y = 354;
  else if (row === 1 && x >= 186 && x <= 248) y = p.y < 2700 ? 253 : 281;
  else if (row === 1 && x >= 433 && x <= 491) y = p.y < 2750 ? 251 : 279;
  else if (row === 2 && x >= 180 && x <= 220) y = 174;
  else if (row === 2 && x >= 423 && x <= 453) y = 150;
  return { x, y };
}
const at = (p: Point) => {
  const { x, y } = project(p);
  return `translate(${x} ${y})`;
};

export function PrisonChart({ game: g, onChange }: { game: Escape; onChange: () => void }) {
  const c = g.campaign!;
  const sealed = g.arenaState === "locked";
  const ship = vessel(c.cleared.size);
  const bell = g.bell;
  const rest = rests[c.rest];
  const quest = guide(g);
  const known = (i: number) => c.visited.has(i) || c.cleared.has(i) || i === quest.id;
  const passages = horizontal.map((d, i) => ({ d, lit: known(i) }));
  for (const [i, x] of shafts.entries()) {
    for (const r of [0, 1]) {
      const lit = operating(g.updrafts, r, i) || (i !== 1 && known(i === 0 ? (r ? 4 : 1) : r ? 5 : 3));
      passages.push({ d: `M${x / 10} ${rows[r]}V${rows[r + 1]}`, lit });
    }
  }
  const trail = [g.player, ...quest.path].map(project);
  // Trace the bends in each gallery, including both sides of a fork.
  const bends = [
    [166, 370],
    [180, 359],
    [221, 359],
    [232, 370],
    [373, 370],
    [388, 354],
    [417, 354],
    [431, 370],
    [174, 266],
    [190, 253],
    [244, 253],
    [257, 266],
    [418, 266],
    [436, 251],
    [484, 251],
    [499, 266],
    [166, 162],
    [182, 174],
    [214, 174],
    [232, 162],
    [410, 162],
    [427, 150],
    [450, 150],
    [460, 162],
  ];
  const route = [trail[0]];
  for (let i = 1; i < trail.length; i++) {
    const from = trail[i - 1],
      to = trail[i];
    const turns = bends.filter(([x, y]) => Math.abs(y - to.y) < 32 && (x - from.x) * (x - to.x) < 0);
    if (from.x > to.x) turns.reverse();
    if (Math.abs(from.y - to.y) < 40) for (const [x, y] of turns) route.push({ x, y });
    route.push(to);
  }
  return (
    <section className={s.chart} aria-label="Prison chart">
      <div className={s.survey}>
        <svg
          viewBox="-26 -14 712 454"
          role="img"
          aria-label={`You are in ${g.place}. ${c.cleared.size} of six chains broken. ${quest.target}. ${quest.step}.`}
        >
          <defs>
            <pattern id="soundings" width="33" height="33" patternUnits="userSpaceOnUse">
              <path d="M33 0H0V33" fill="none" stroke="#9fcbda16" />
            </pattern>
            <radialGradient id="survey">
              <stop stopColor="#173446" />
              <stop offset="1" stopColor="#081525" />
            </radialGradient>
          </defs>
          <rect x="-26" y="-14" width="712" height="454" fill="url(#survey)" />
          <image href="/arcade/escape/dock.webp" x="-26" y="-14" width="712" height="454"
            preserveAspectRatio="xMidYMid slice" opacity=".2" />
          <rect x="-26" y="-14" width="712" height="454" fill="url(#soundings)" />
          <g transform="translate(72 56)" stroke="#688a99" fill="none">
            <circle r="24" />
            <circle r="20" />
            <path d="M0 -34L6 -6L32 0L6 6L0 34L-6 6L-32 0L-6 -6Z" />
            <path d="M0 -33L6 -6L0 0L-6 -6Z" fill="#f7d18c" />
          </g>
          <g strokeLinecap="square" strokeLinejoin="round" fill="none">
            {passages.map(({ d }, i) => (
              <path key={i} d={d} stroke="#385261" strokeWidth="16" opacity=".5" />
            ))}
            {[19, 15].map((width) =>
              passages.map(
                ({ d, lit }, i) =>
                  lit && (
                    <path
                      key={width + "-" + i}
                      d={d}
                      stroke={width === 19 ? "#88adb7" : "#25495a"}
                      strokeWidth={width}
                    />
                  ),
              ),
            )}
            {rooms.map(([x, y], i) => (
              <path
                key={i}
                transform={`translate(${x} ${y})`}
                d="M-44 15V-6L-33 -17H33L44 -6V15Z"
                stroke={known(i) ? "#93b4bd" : "#2d4554"}
                fill={known(i) ? "#26475b" : "#12283a"}
                strokeWidth="2"
              />
            ))}
          </g>
          {shafts.map((x, col) =>
            [0, 1].map(
              (row) =>
                operating(g.updrafts, row, col) && (
                  <path
                    key={col + "-" + row}
                    transform={`translate(${x / 10} ${rows[row] - 52})`}
                    d="M-5 6L0 0L5 6M-5 -3L0 -9L5 -3"
                    fill="none"
                    stroke="#92efdf"
                    strokeWidth="2"
                  />
                ),
            ),
          )}
          {rows.slice(0, 3).map((y, i) => (
            <rect
              key={i}
              x={i === 2 ? 266 : 299}
              y={y - 13}
              width={i === 2 ? 104 : 70}
              height="26"
              rx="4"
              fill="#1f4152"
              stroke="#9ab7bd"
            />
          ))}
          {!sealed && (
            <polyline
              points={route.map((p) => p.x + "," + p.y).join(" ")}
              fill="none"
              stroke="#ffcf6b"
              strokeWidth="4"
              strokeDasharray="3 8"
              strokeLinecap="round"
            />
          )}
          <g fontSize="20" fontWeight="750" textAnchor="middle">
            {rooms.map(([x, y], i) => {
              const free = c.cleared.has(i);
              const goal = quest.id === i;
              const tint = free ? "#75e2c4" : goal ? "#ffdb89" : known(i) ? "#d9e9eb" : "#688598";
              return (
                <g key={i}>
                  {known(i) && <g transform={`translate(${i === 6 ? x + 70 : x < 330 ? x + 70 : x - 70} ${y})`}>
                    <circle r="25" fill="#141b30" stroke={tint} strokeWidth="2" />
                    <svg x="-22" y="-22" width="44" height="44" viewBox={`0 ${i * 288} 288 288`} overflow="hidden">
                      <title>{BOSS_CONFIGS[i].name}</title>
                      <image href="/arcade/escape/keepers.webp" width="1152" height="3744" />
                    </svg>
                  </g>}
                  <text x={x} y={y - 30} fill={tint} stroke="#0b1529" strokeWidth="4" paintOrder="stroke">
                    {known(i) || i === 6 ? districts[i][0] : "?"}
                  </text>
                  {free ? (
                    <path d={`M${x - 9} ${y}l6 6 12 -13`} stroke={tint} strokeWidth="4" fill="none" />
                  ) : (
                    <path
                      d={`M${x} ${y - 11}l8 11 -8 11 -8 -11Z`}
                      stroke={tint}
                      strokeWidth="2"
                      fill={goal && !quest.rescue ? tint : "none"}
                    />
                  )}
                </g>
              );
            })}
            <text x="330" y="416" fill="#d6e5e5">
              Dry Dock
            </text>
            <text x="285" y="310" fill="#9ec3ca">
              Pump House
            </text>
            <text x="286" y="207" fill="#9ec3ca">
              Crown Walk
            </text>
          </g>
          {shrines.map(
            (r, i) =>
              c.visited.has(i) &&
              g.relicLedger[r.floor] === "available" && (
                <path key={i} transform={at(r)} d="M0 -10L6 -1L0 8L-6 -1Z" fill="#daacff" />
              ),
          )}
          {cells.map(
            (p, i) =>
              (c.visited.has(i) || (!i && quest.rescue)) &&
              !g.saved.includes(i) && (
                <circle key={i} transform={at(p)} r="7" fill="#ff9887" stroke="#30192c" strokeWidth="2" />
              ),
          )}
          {bells.map(
            (b, i) =>
              c.visited.has(i) && !c.calls.has(i) && <circle key={i} transform={at(b)} r="5" fill="#ffc45a" />,
          )}
          <g transform={at(ship)}>
            <image href="/images/thousand-sunny.png" x="-18" y="-51" width="36" height="48" />
          </g>
          <circle transform={at(rest)} r="12" fill="none" stroke="#6bf6cd" strokeWidth="3" />
          {c.lost && <circle transform={at(c.lost)} r="10" stroke="#66ceff" strokeWidth="3" fill="none" />}
          <g transform={at(g.player)}>
            <circle r="10" fill="#ffde65" stroke="#0d1225" strokeWidth="3" />
            <path d="M-11 2Q-10 -7 0 -7T11 2" fill="#ffde65" stroke="#16121e" strokeWidth="2" />
            <path d="M-10 0H10" stroke="#d33926" strokeWidth="4" />
            <ellipse cy="4" rx="15" ry="3" fill="#ffde65" stroke="#171226" strokeWidth="2" />
          </g>
        </svg>
        <div className={s.legend}>
          <span style={{ color: "#ffde65" }}>● You</span>
          <span style={{ color: "#ffd477" }}>┄ Route</span>
          <span style={{ color: "#67ffe2" }}>○ Rest</span>
          <span style={{ color: "#d29cff" }}>◆ Relic</span>
          <span style={{ color: "#ff9887" }}>● Crew</span>
          <span style={{ color: "#ffc45a" }}>● Bell</span>
          {c.lost && <span style={{ color: "#66ceff" }}>○ Haki</span>}
        </div>
      </div>
      <aside className={s.log}>
        <div className={s.mission}>
          <strong>{sealed ? districts[g.level][0] : quest.target}</strong>
          <span>{sealed ? districts[g.level][2] : quest.arrow + " " + quest.step}</span>
        </div>
        <div>
          <strong>{c.cleared.size}/6 moorings released</strong>
          <div className={s.moorings}>
            {districts.slice(0, 6).map(([name], i) => {
              const free = c.cleared.has(i);
              const title = (known(i) ? name : "Unknown district") + (free ? " · released" : " · locked");
              return (
                <svg
                  key={i}
                  role="img"
                  aria-label={title}
                  viewBox="0 0 36 32"
                  data-free={free}
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                >
                  <title>{title}</title>
                  <g transform="rotate(-36 18 16)">
                    <path
                      d={
                        free
                          ? "M12 10H8a6 6 0 0 0 0 12h4M24 10h4a6 6 0 0 1 0 12h-4"
                          : "M15 10H9a6 6 0 0 0 0 12h6a6 6 0 0 0 5-3M21 22h6a6 6 0 0 0 0-12h-6a6 6 0 0 0-5 3M12 16h12"
                      }
                    />
                    {free && <path d="M16 7l2 4m0 10 2 4M14 17l7-3" strokeWidth="2" />}
                  </g>
                </svg>
              );
            })}
          </div>
          <p>{g.saved.length}/6 crew aboard</p>
        </div>
        {bell && !inDock(g.player) && (
          <p>
            {bell.name} bell · {bell.action} with {RELICS[bell.needs].name}.
          </p>
        )}
        {c.calls.size > 0 && (
          <div className={s.calls}>
            {bells.map(
              (b, i) =>
                c.calls.has(i) && (
                  <button
                    key={i}
                    disabled={sealed}
                    aria-pressed={i === c.equipped}
                    onClick={() => {
                      g.equip(i);
                      onChange();
                    }}
                  >
                    {b.name}
                  </button>
                ),
            )}
            <small>Wick’s call · {bells[c.equipped].effect}</small>
          </div>
        )}
      </aside>
    </section>
  );
}
