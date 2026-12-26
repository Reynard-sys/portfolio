"use client";
import Link from "next/link";
import { useState, useCallback, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Flag,
  Skull,
  Swords,
  Trophy,
  Sailboat,
  Target,
  CircleDot,
  Drumstick,
  Bomb,
  Gem,
  Anchor,
} from "lucide-react";
import { Cup, pirates, stats, crews, trials, colors, pairs, Trial } from "./tournament";
import dynamic from "next/dynamic";
const Lab = process.env.NODE_ENV === "production" ? null : dynamic(() => import("./Lab"), { ssr: false });
import s from "./davy.module.css";

function Portrait({ id }: { id: number }) {
  return (
    <span
      className={s.face}
      style={{
        backgroundPosition: ((id % 4) * 100) / 3 + "% " + (Math.floor(id / 4) * 100) / 3 + "%",
      }}
    />
  );
}
function Card({
  id,
  chosen,
  disabled,
  stat,
  click,
}: {
  id: number;
  chosen?: boolean;
  disabled?: boolean;
  stat?: 2 | 3 | 4;
  click: () => void;
}) {
  const data = pirates[id];
  return (
    <button aria-pressed={chosen} disabled={disabled} onClick={click} className={s.card}>
      <Portrait id={id} />
      <strong>{data[0]}</strong>
      <small>{disabled ? "Resting" : data[1]}</small>
      <span className={s.stats}>
        {([2, 3, 4] as const).map((k) => (
          <span
            key={k}
            title={stats[k]}
            style={{ background: colors[k], outline: stat === k ? "3px solid #111829" : "" }}
          >
            {stats[k][0]} {data[k]}
          </span>
        ))}
      </span>
    </button>
  );
}
const icons = {
  sprint: Sailboat,
  archery: Target,
  ring: CircleDot,
  feast: Drumstick,
  duel: Swords,
  cannon: Bomb,
  runes: Anchor,
  bluff: Gem,
};
const speeds = ["Rookie", "Rival", "Captain"];
function Intro({ start, quick, best }: { start: () => void; quick: () => void; best: number }) {
  return (
    <section className={s.intro}>
      <div className={s.splash}>
        {[4, 9, 0, 1, 15].map((id) => (
          <div key={id}>
            <Portrait id={id} />
          </div>
        ))}
      </div>
      <div className={s.copy}>
        <div className={s.tag}>
          <Flag size={16} fill="currentColor" />
          1v1 vs bot · 8 minigames
        </div>
        <h1>
          Davy Back <span>Fight!</span>
        </h1>
        <p>
          Race, shoot and duel a rival pirate. Enter the tournament to steal crew members and take
          on Goldjaw.
        </p>
        <div className={s.actions}>
          <button className={s.hot} onClick={quick}>
            Quick duels <ArrowRight />
          </button>
          <button onClick={start}>
            <Trophy size={18} /> Draft your crew
          </button>
        </div>
        {best > 0 && (
          <p className={s.best}>
            <Trophy size={18} /> Best run · {best} event wins
          </p>
        )}
      </div>
    </section>
  );
}
export default function Davy() {
  const [cup, set] = useState<Cup | null>(null);
  const [lab, openLab] = useState<URLSearchParams | null>(null);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    if (Lab && query.has("lab")) openLab(query);
  }, []);
  const [best, record] = useState(0);
  const [, render] = useState(0);
  const [menu, show] = useState(false);
  const [speed, choose] = useState(1);
  function practice(trial: Trial) {
    const match = new Cup(String(Math.random()));
    match.practice(trial, [0.05, 0.46, 0.94][speed]);
    set(match);
    show(false);
  }
  function openMenu() {
    set(null);
    show(true);
  }
  const [confirm, ask] = useState(false);
  const update = () => render((n) => n + 1);
  const start = () => {
    ask(false);
    show(false);
    set(new Cup(String(Math.random())));
  };
  useEffect(() => {
    try {
      record(Number(localStorage.getItem("arcade:davy:wins")) || 0);
    } catch {}
  }, []);
  const done = useCallback(
    (won: boolean, why: string) => {
      if (!cup) return;
      cup.result(won, why);
      if (won && !cup.quick) {
        record((prev) => Math.max(prev, cup.wins));
        try {
          if (cup.wins > Number(localStorage.getItem("arcade:davy:wins")))
            localStorage.setItem("arcade:davy:wins", String(cup.wins));
        } catch {}
      }
      update();
    },
    [cup],
  );
  const screen = cup?.screen;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen, confirm, menu]);
  const pick = screen === "pick";
  const results = screen === "won" || screen === "lost";
  const active = cup && !cup.quick && screen !== "draft" && !results;
  const captain = cup && cup.round < 6 ? crews[cup.round] + " Pirates" : "Grandmaster Goldjaw";
  if (lab && Lab) return <Lab query={lab} />;
  return (
    <main
      id="main-content"
      className={s.root}
      data-lobby={!cup && !menu}
      data-playing={screen === "play"}
    >
      <header>
        <Link prefetch={false} href="/play">
          <ArrowLeft size={17} /> Arcade
        </Link>
        <div>
          <Skull /> Davy Back Fight
        </div>
        {menu ? (
          <button onClick={() => show(false)}>Home</button>
        ) : cup?.quick ? (
          <button onClick={openMenu}>All duels</button>
        ) : cup && !results && screen !== "play" ? (
          <button onClick={() => ask(!confirm)}>{confirm ? "Cancel" : "Restart"}</button>
        ) : (
          <span>
            <Trophy size={16} /> {cup?.wins ?? best}
          </span>
        )}
      </header>
      {confirm ? (
        <section className={s.panel}>
          <h2>Retire this crew?</h2>
          <p>This ends your tournament run.</p>
          <button className={s.hot} onClick={start}>
            New draft
          </button>
        </section>
      ) : menu ? (
        <section className={s.table}>
          <h2>Quick duels</h2>
          <div className={s.speeds} role="group" aria-label="Bot difficulty">
            {speeds.map((label, i) => (
              <button key={i} aria-pressed={speed === i} onClick={() => choose(i)}>
                {label}
              </button>
            ))}
          </div>
          <div className={s.events}>
            {(Object.keys(trials) as Trial[]).map((key) => {
              const Icon = icons[key];
              return (
                <button key={key} onClick={() => practice(key)}>
                  <span style={{ background: colors[trials[key].stat] }}>
                    <Icon size={32} />
                  </span>
                  {trials[key].name}
                </button>
              );
            })}
          </div>
          <button onClick={start}>
            <Trophy size={18} /> Enter crew tournament
          </button>
        </section>
      ) : !cup ? (
        <Intro quick={openMenu} start={start} best={best} />
      ) : (
        <section className={s.table}>
          {active && (
            <div className={s.score}>
              <span>
                <Flag size={16} /> Match {cup.round + 1}/7
              </span>
              <b>
                You　{cup.score} – {cup.enemyScore}　{captain}
              </b>
              <small>First to {cup.target}</small>
            </div>
          )}
          {screen === "draft" && (
            <>
              <h2>Pick your three</h2>
              <p>
                Power wins brawls and feasts. Reflex helps with blades and cannons. Wits solves
                puzzles and bluffs.
              </p>
              <div className={s.cards}>
                {cup.offers.map((id) => (
                  <Card
                    key={id}
                    id={id}
                    chosen={cup.crew.includes(id)}
                    click={() => {
                      cup.draft(id);
                      update();
                    }}
                  />
                ))}
              </div>
              <p>
                {pairs
                  .filter(([a, b]) => cup.offers.includes(a) && cup.offers.includes(b))
                  .map(([a, b, name, k]) => (
                    <span key={name}>
                      {pirates[a][0]} + {pirates[b][0]} · {name} (+1 {stats[k]}){" "}
                    </span>
                  ))}
              </p>
              <button
                className={s.hot}
                disabled={cup.crew.length !== 3}
                onClick={() => {
                  cup.begin();
                  update();
                }}
              >
                Enter tournament · {cup.crew.length}/3 <ArrowRight />
              </button>
            </>
          )}
          {pick && (
            <>
              <div className={s.tag}>
                <Swords size={17} />
                {stats[cup.attr]} event
              </div>
              <h2>{trials[cup.trial].name}</h2>
              <div className={s.vs}>
                <Portrait id={cup.opponent} />
                <span>
                  Up against <b>{pirates[cup.opponent][0]}</b> · {pirates[cup.opponent][cup.attr]}{" "}
                  {stats[cup.attr]}
                </span>
              </div>
              <p>
                Choose a pirate. Higher {stats[cup.attr]} makes this event easier. Your pick rests
                next round.
              </p>
              {cup.synergy && (
                <b>
                  {cup.synergy[2]} · +1 {stats[cup.attr]} for all
                </b>
              )}
              {cup.final && cup.lost.length > 0 && (
                <p>
                  Goldjaw recruited {cup.lost.map((i) => pirates[i][0]).join(", ")} from your old
                  crew.
                </p>
              )}
              <div className={s.cards} data-large={cup.crew.length > 5}>
                {cup.crew.map((id) => (
                  <Card
                    key={id}
                    id={id}
                    disabled={id === cup.rested}
                    stat={cup.attr}
                    click={() => {
                      cup.enter(id);
                      update();
                    }}
                  />
                ))}
              </div>
            </>
          )}
          {(screen === "play" || screen === "round") && (
            <>
              <h2>
                {screen === "play" ? trials[cup.trial].name : cup.won ? "You win!" : "Round lost"}
              </h2>
              <div className={s.match}>
                <div className={s.fighter}>
                  <Portrait id={cup.player} />
                  You · {pirates[cup.player][0]}
                  <small>
                    {cup.quick
                      ? "Challenger"
                      : pirates[cup.player][cup.attr] + cup.bonus + " " + stats[cup.attr]}
                  </small>
                </div>
                {screen === "play" ? (
                  <button onClick={() => done(true, "")}>Win</button>
                ) : (
                  <div className={s.contest}>
                    <p>{cup.summary}</p>
                    {cup.finished && <strong>{cup.won ? "Match won!" : "Match lost."}</strong>}
                    <button
                      className={s.hot}
                      onClick={() => {
                        if (cup.quick) {
                          cup.practice(cup.trial, cup.pace);
                        } else cup.advance();
                        update();
                      }}
                    >
                      {cup.quick
                        ? "Rematch"
                        : cup.finished
                          ? cup.final
                            ? "See results"
                            : cup.won
                              ? "Take a pirate"
                              : "Pay the wager"
                          : "Next event"}{" "}
                      <ArrowRight />
                    </button>
                  </div>
                )}
                <div className={s.fighter}>
                  <Portrait id={cup.opponent} />
                  Bot · {pirates[cup.opponent][0]}
                  <small>
                    {cup.quick
                      ? speeds[speed]
                      : pirates[cup.opponent][cup.attr] + " " + stats[cup.attr]}
                  </small>
                </div>
              </div>
            </>
          )}
          {(screen === "recruit" || screen === "forfeit") && (
            <>
              <h2>{cup.won ? "Claim your prize" : "Choose who leaves"}</h2>
              <p>
                {cup.won
                  ? "Recruit one rival to sail with you."
                  : "The Grandmaster will field your lost pirates in the final. Lose your last pirate and the run ends."}
              </p>
              <div className={s.cards}>
                {(cup.won ? cup.rivals : cup.crew).map((id) => {
                  const pair = pairs.find(
                    ([a, b]) =>
                      (a === id && cup.crew.includes(b)) || (b === id && cup.crew.includes(a)),
                  );
                  return (
                    <div key={id}>
                      <Card
                        id={id}
                        click={() => {
                          cup.wager(id);
                          update();
                        }}
                      />
                      {pair && (
                        <small>
                          {pair[2]} · +1 {stats[pair[3]]}
                        </small>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {results && (
            <>
              <Crown size={54} />
              <h2>
                {cup.won
                  ? "Tournament champions!"
                  : cup.crew.length
                    ? "Goldjaw wins"
                    : "Crew disbanded"}
              </h2>
              <p>
                {cup.wins} event wins · {cup.lost.length} pirates lost · Personal best {best}
              </p>
              <div className={s.lineup}>
                {(cup.won ? cup.crew : [15, ...cup.lost]).map((id) => (
                  <Portrait key={id} id={id} />
                ))}
              </div>
              <button className={s.hot} onClick={start}>
                Draft again <ArrowRight />
              </button>
            </>
          )}
        </section>
      )}
    </main>
  );
}
