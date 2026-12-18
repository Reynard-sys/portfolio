import { arc, Duel, flight } from "./duels";
import s from "./davy.module.css";

const ink = "#12162f";
function Sea() {
  return (
    <>
      <rect width="580" height="254" fill="#8ce6ff" />
      <circle cx="458" cy="34" r="26" fill="#fff697" />
      <path
        d="M0 58q27 -22 47 -11q23 -52 61 -13q28 -11 46 20h34v18H0 M347 63q27 -29 56 -15q41 -37 68 1h57q36 -18 52 -4v42H345"
        fill="#fffce5"
      />
      <path
        d="M0 94l32 -12 52 6 38 -32 28 8 42 25 40 -4 45 22 73 -17 36 -30 27 7 23 26 92 -32 52 18v51H0"
        fill="#43aba7"
      />
      <path d="M0 98h580v156H0" fill="#20bad4" />
      <path d="M0 111h580v30H0 M0 193h580v61H0" fill="#0091c5" />
      {Array.from({ length: 51 }, (_, i) => (
        <path
          key={i}
          d={`M${(i * 127) % 580} ${104 + ((i * 29) % 146)}q6 6 13 0q6 6 12 0`}
          fill="none"
          stroke="#b7ffef"
          strokeWidth="3"
          opacity=".69"
        />
      ))}
    </>
  );
}
export function Regatta({ game: g }: { game: Duel }) {
  return (
    <svg
      viewBox="0 0 580 254"
      className={s.arena}
      role="img"
      aria-label="Your red ship and the bot’s blue ship racing to the checkered flag"
    >
      <Sea />
      <path d="M0 0q290 65 580 0" fill="none" stroke={ink} strokeWidth="3" />
      {Array.from({ length: 21 }, (_, i) => {
        const x = i * 28 + 6;
        return (
          <path
            key={i}
            d={`M${x} ${((130 * x) / 580) * (1 - x / 580)} l10 17 10 -17z`}
            fill={["#ff5041", "#ffda48", ink][i % 3]}
          />
        );
      })}
      <path d="M0 155h580" stroke="#fff" strokeWidth="3" strokeDasharray="14 8" />
      <path d="M537 42v212" stroke={ink} strokeWidth="6" />
      {Array.from({ length: 42 }, (_, i) => (
        <rect
          key={i}
          x={537 + (i % 2) * 10}
          y={44 + Math.floor(i / 2) * 10}
          width="10"
          height="10"
          fill={(i + Math.floor(i / 2)) % 2 ? ink : "#fff"}
        />
      ))}
      {g.points.map((n, i) => (
        <g
          key={i}
          className={s.ship}
          style={{ transform: `translate(${8 + (444 * n) / g.goal}px,${40 + 94 * i}px)` }}
        >
          <path d="M-26 85l53 1 -43 -9 62 4 34 10z" fill="white" />
          <svg
            width="94"
            height="94"
            viewBox={i ? "0 100 100 100" : "100 0 100 100"}
            overflow="hidden"
          >
            <image href="/arcade/fleet.webp" width="300" height="300" />
          </svg>
        </g>
      ))}
    </svg>
  );
}
export function Archery({ game: g }: { game: Duel }) {
  return (
    <svg
      viewBox="0 0 580 254"
      className={s.arena}
      role="img"
      aria-label="Your bow above the bot’s bow. Aim the dotted arc at the center of the floating target."
    >
      <Sea />
      {[0, 1].map((i) => {
        const shot = g.shots[i],
          power = g.power(i);
        const progress = shot ? Math.min(1, (g.time - shot.at) / flight) : 0;
        const tip = arc(power, g.wind, progress);
        const angle =
          (Math.atan2(
            (2 * progress - 1) * 4 * (27 + 54 * power),
            100 + 385 * power + 2 * progress * g.wind,
          ) *
            180) /
          Math.PI;
        const color = i ? "#a785ff" : "#ff5140";
        return (
          <g key={i} transform={`translate(0,${i * 126})`}>
            <rect y="114" width="580" height="12" fill="#176e9d" />
            <path d="M0 113h105l-13 13H0" fill="#6c3420" stroke={ink} strokeWidth="4" />
            <g transform={`translate(${g.target},110)`}>
              <ellipse rx="60" ry="13" fill="#fa4437" stroke={ink} strokeWidth="3" />
              <ellipse rx="40" ry="10" fill="#fffef0" />
              <ellipse rx="18" ry="7" fill="#ffc826" />
              <path d="M0 -23v-32l-21 7 21 7" fill={color} stroke={ink} strokeWidth="3" />
            </g>
            <g transform={`translate(56 100) rotate(-36)`} stroke={ink} strokeWidth="4" fill="none">
              <path d="M-12 -30Q32 0 -12 30" strokeWidth="9" />
              <path d="M-12 -30Q32 0 -12 30" stroke={color} strokeWidth="5" />
              <path d={`M-12 -30L${-12 - power * 23} 0 -12 30`} strokeWidth="2" />
            </g>
            {!shot &&
              Array.from({ length: 21 }, (_, j) => {
                const a = arc(power, g.wind, j / 20);
                return (
                  <circle
                    key={j}
                    cx={a.x}
                    cy={a.y}
                    r={j === 20 ? 6 : 2.7}
                    fill={j === 20 ? color : ink}
                    stroke="white"
                  />
                );
              })}
            {shot && (
              <g
                transform={`translate(${tip.x} ${tip.y}) rotate(${angle})`}
                stroke={ink}
                strokeWidth="3"
              >
                <path d="M0 0h-48" />
                <path d="M0 0l-10 -4v8z M-34 0l-10 -6h-10l4 6 -4 6h10z" fill={color} />
              </g>
            )}
            {shot?.landed && (
              <text
                x={g.target + 34}
                y="66"
                fontSize="27"
                fontWeight="900"
                stroke="white"
                strokeWidth="5"
                paintOrder="stroke"
                fill={ink}
              >
                +{shot.score}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
