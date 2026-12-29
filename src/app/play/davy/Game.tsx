"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Activity, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Flame, Shuffle, Skull, Swords, Trophy } from "lucide-react";
import { onTurn, upright } from "../turn/turn";
import { entry, trialKeys, type Trial } from "./bouts/roster";
import type { Match } from "./Arena";
import { sound } from "./core/sound";
import {
  Cup, CHAMPION, daily, dayOf, LEGS, Log, Streak, blankLog, colors, levels, manner, medalCount, pairs, pirates, pool, readLog, stats,
  type Stat,
} from "./tournament";
import { Card, Figure, Medals, Prop, Stats, emblem } from "./ui";
import { Portrait } from "./Portrait";
import s from "./davy.module.css";

const Arena = dynamic(() => import("./Arena"), { ssr: false });
const Lesson = dynamic(() => import("./Lesson"), { ssr: false });
const Lab = process.env.NODE_ENV === "production" ? null : dynamic(() => import("./Lab"), { ssr: false });
const saveKey = "arcade:davy:log";
/** Read by the arcade page. */
const winsKey = "arcade:davy:wins";
const fresh = () => Math.random().toString(36).slice(2, 10);

type From = "duel" | "streak" | "daily" | "cup";
type View =
  | { at: "home" }
  | { at: "duels" }
  | { at: "cup" }
  | { at: "versus"; match: Match; from: From }
  | { at: "fight"; match: Match; from: From }
  | { at: "after"; match: Match; from: Exclude<From, "cup">; won: boolean; reason: string; medal: boolean; best: boolean };

/** Loads and saves records. Private windows can refuse storage, and the game must not care. */
function useLog() {
  const [log, set] = useState<Log>(blankLog);
  const now = useRef(log);
  useEffect(() => {
    try {
      now.current = readLog(localStorage.getItem(saveKey));
      set(now.current);
    } catch {}
  }, []);
  const write = useCallback((change: (l: Log) => Log) => {
    now.current = change(now.current);
    set(now.current);
    try {
      localStorage.setItem(saveKey, JSON.stringify(now.current));
    } catch {}
  }, []);
  return [log, write] as const;
}

export default function Davy() {
  const [view, go] = useState<View>({ at: "home" });
  const [up, setUp] = useState(false);
  useEffect(() => {
    // The cup, the Versus card and the arena share one synth, including effect tails.
    const turn = (up: boolean) => {
      if (up) sound.sleep();
      setUp(up);
    };
    turn(upright());
    return onTurn(turn);
  }, []);
  const [log, write] = useLog();
  const cup = useRef<Cup | null>(null),
    streak = useRef<Streak | null>(null);
  const [, redraw] = useState(0);
  const [leaving, ask] = useState(false);
  const [lab, openLab] = useState<URLSearchParams | null>(null);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    if (Lab && query.has("lab")) openLab(query);
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [view.at, cup.current?.screen]);

  const enter = (match: Match, from: From) => go({ at: "versus", match, from });
  const duel = (trial: Trial) => {
    const rivals = pool.filter((i) => i !== log.pirate);
    const rival = log.level === 2 && log.pirate !== CHAMPION && Math.random() < 0.25 ? CHAMPION : rivals[Math.floor(Math.random() * rivals.length)];
    enter({ trial, player: log.pirate, rival, skill: levels[log.level].skill, temper: manner[rival], seed: fresh(), edge: [0, 0], note: levels[log.level].name }, "duel");
  };
  const streakMatch = (run: Streak): Match => ({
    trial: run.trial, player: run.player, rival: run.rival, skill: run.skill, temper: manner[run.rival], seed: run.seed, edge: [0, 0], note: `Win ${run.count + 1}`,
  });
  const startStreak = () => {
    streak.current = new Streak(fresh(), log.pirate);
    enter(streakMatch(streak.current), "streak");
  };
  const today = dayOf(new Date());
  const marks = log.today.day === today ? log.today.marks : [];
  const startDaily = (practice = marks.length > 2 ? 0 : marks.length) => {
    const next = daily(today)[practice];
    enter({ ...next, temper: manner[next.rival], edge: [0, 0], note: `Today's three, ${practice + 1} of 3` }, "daily");
  };
  const startCup = () => {
    cup.current = new Cup(fresh());
    ask(false);
    go({ at: "cup" });
  };
  const act = (change: (c: Cup) => void) => {
    const c = cup.current;
    if (!c || upright()) return;
    change(c);
    sound.wake();
    sound.play("pick");
    if (c.screen === "play")
      enter({
        trial: c.trial, player: c.player, rival: c.opponent, skill: c.skill, temper: manner[c.opponent], seed: c.seed, edge: c.edge,
        note: c.score === c.target - 1 || c.enemyScore === c.target - 1 ? "Match point" : `Bout ${c.turn + 1}`,
      }, "cup");
    else redraw((n) => n + 1);
  };

  const done = (won: boolean, reason: string) => {
    if (view.at !== "fight") return;
    const { match, from } = view;
    if (from === "cup") {
      const c = cup.current!;
      c.result(won, reason);
      go({ at: "cup" });
      return;
    }
    let medal = false,
      best = false;
    if (from === "duel" && won) {
      medal = (log.medals[match.trial] ?? 0) < log.level + 1;
      if (medal) write((l) => ({ ...l, medals: { ...l.medals, [match.trial]: l.level + 1 } }));
    }
    if (from === "streak") {
      const run = streak.current!;
      if (won) run.win();
      best = run.count > log.streak;
      if (best) write((l) => ({ ...l, streak: run.count }));
    }
    if (from === "daily") {
      const at = Number(match.seed.split(":")[1]);
      // Only the first try at each duel is kept.
      write((l) => {
        const kept = l.today.day === today ? l.today.marks : [];
        return kept.length === at ? { ...l, today: { day: today, marks: [...kept, won] } } : l;
      });
    }
    go({ at: "after", match, from, won, reason, medal, best });
  };
  // The arcade page shows one number, so it gets the best run of bout wins from any mode.
  const cupWins = cup.current?.wins ?? 0;
  const cupScreen = cup.current?.screen;
  useEffect(() => {
    try {
      const top = Math.max(cupWins, log.streak);
      if (top > (Number(localStorage.getItem(winsKey)) || 0)) localStorage.setItem(winsKey, String(top));
    } catch {}
  }, [cupWins, log.streak]);
  const crowned = useRef<Cup | null>(null);
  useEffect(() => {
    if (cupScreen !== "won" || crowned.current === cup.current) return;
    crowned.current = cup.current;
    write((l) => ({ ...l, cups: l.cups + 1 }));
  }, [cupScreen, write]);

  if (lab && Lab) return <Lab query={lab} />;
  if (view.at === "fight")
    return (
      <Arena
        match={view.match}
        done={done}
        quitLabel={view.from === "cup" ? "Forfeit this bout" : view.from === "streak" ? "End the streak" : view.from === "daily" ? "Give up this duel" : "All duels"}
        quit={() => (view.from === "duel" ? go({ at: "duels" }) : done(false, view.from === "cup" ? "You forfeited." : "You walked away."))}
      />
    );

  const inCup = view.at === "cup" && cup.current;
  const back = () => {
    if (inCup && !["won", "lost", "draft"].includes(cup.current!.screen)) ask(true);
    else go(view.at === "versus" && view.from === "duel" ? { at: "duels" } : view.at === "after" && view.from === "duel" ? { at: "duels" } : { at: "home" });
  };
  const menu = (
    <main id="main-content" className={s.root} data-at={view.at}>
      <header className={s.top}>
        {view.at === "home" ? (
          <Link prefetch={false} href="/#gl-arcade"><ArrowLeft size={18} /> Arcade</Link>
        ) : view.at === "versus" && view.from !== "duel" ? <span /> : (
          <button onClick={back}><ArrowLeft size={18} /> {view.at === "after" && view.from === "duel" ? "All duels" : inCup ? "Leave run" : "Home"}</button>
        )}
        {view.at !== "home" && <span className={s.brand}><Skull size={22} /> Davy Back Fight</span>}
        <span className={s.tally} aria-label={`${medalCount(log)} of ${trialKeys.length * 3} medals`}><Trophy size={17} /> {medalCount(log)}/{trialKeys.length * 3}</span>
      </header>
      {leaving ? (
        <section className={s.sheet}>
          <h1>Leave this run?</h1>
          <p>Your crew and progress in this tournament will be gone.</p>
          <div className={s.row}>
            <button className={s.hot} autoFocus onClick={() => ask(false)}>Stay with the crew</button>
            <button onClick={() => { ask(false); cup.current = null; go({ at: "home" }); }}>Leave run</button>
          </div>
        </section>
      ) : view.at === "home" ? (
        <Home log={log} sail={startCup} duels={() => go({ at: "duels" })} streak={startStreak} marks={marks} today={() => startDaily()} />
      ) : view.at === "duels" ? (
        <Duels log={log} write={write} play={duel} />
      ) : view.at === "versus" ? (
        <Versus match={view.match} known={log.taught.includes(view.match.trial)} fight={() => {
          if (upright()) return;
          sound.wake();
          if (!log.taught.includes(view.match.trial)) write((l) => ({ ...l, taught: [...l.taught, view.match.trial] }));
          go({ at: "fight", match: view.match, from: view.from });
        }} />
      ) : view.at === "after" ? (
        <After view={view} streak={streak.current} best={log.streak}
          again={() => view.from === "duel" ? go({ at: "fight", from: "duel", match: { ...view.match, seed: fresh(), quick: true } }) : view.from === "daily" ? go({ at: "home" }) : startStreak()} marks={marks}
          onward={() => view.from === "duel" ? duel(trialKeys[Math.floor(Math.random() * trialKeys.length)]) : view.from === "daily" ? startDaily(Number(view.match.seed.split(":")[1]) + 1) : enter(streakMatch(streak.current!), "streak")} />
      ) : cup.current ? (
        <Voyage cup={cup.current} act={act} restart={startCup} home={() => go({ at: "home" })} />
      ) : null}
    </main>
  );
  return <Activity mode={up ? "hidden" : "visible"}>{menu}</Activity>;
}

function Marks({ marks }: { marks: boolean[] }) {
  return <span className={s.marks} role="img" aria-label={`${marks.filter(Boolean).length} won, ${marks.length} of 3 fought`}>{[0, 1, 2].map((i) => <i key={i} data-mark={i < marks.length ? (marks[i] ? "won" : "lost") : "open"} />)}</span>;
}

function Home({ log, sail, duels, streak, marks, today }: { log: Log; sail: () => void; duels: () => void; streak: () => void; marks: boolean[]; today: () => void }) {
  return (
    <section className={s.splash}>
      <div className={s.clash} role="img" aria-label="Luffy and Reynard clash fists in the seaside arena">
        <div className={s.sparks} aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ rotate: `${i * 30 + 13}deg`, animationDelay: `-${(i * 7 % 12) * 0.17}s` }} />
          ))}
        </div>
      </div>
      <h1 className={s.wordmark}>Davy Back Fight!</h1>
      <div className={s.modes} role="group" aria-label="Game mode">
        <button onClick={sail}>
          <Prop name="iTrophy" size={64} />
          <span><b>Tournament</b><small>Take on Reynard</small></span>
        </button>
        <button onClick={today}>
          <Prop name="iStars" size={64} />
          <span><b>Today&rsquo;s three</b><small><Marks marks={marks} />{marks.length > 2 ? "Play again" : "First try counts"}</small></span>
        </button>
        <button onClick={duels}>
          <Prop name="iSwords" size={64} />
          <span><b>Quick duel</b><small>Pick any of {trialKeys.length} duels</small></span>
        </button>
        <button onClick={streak}>
          <Prop name="iFuse" size={64} />
          <span><b>Win streak</b><small>{log.streak ? `Best · ${log.streak}` : "One loss ends it"}</small></span>
        </button>
      </div>
    </section>
  );
}

function Duels({ log, write, play }: { log: Log; write: (c: (l: Log) => Log) => void; play: (t: Trial) => void }) {
  const hands = log.cups ? [...pool, CHAMPION] : pool;
  return (
    <section className={s.duels}>
      <aside className={s.you}>
        <div className={s.youNow}>
          <Figure id={log.pirate} height={190} />
          <div><h2>{pirates[log.pirate][0]}</h2><p>{pirates[log.pirate][1]}</p></div>
        </div>
        <div className={s.faces} role="group" aria-label="Your pirate">
          {hands.map((id) => (
            <button key={id} aria-pressed={log.pirate === id} aria-label={pirates[id][0]} onClick={() => write((l) => ({ ...l, pirate: id }))}><Portrait id={id} /></button>
          ))}
        </div>
        <div className={s.levels} role="group" aria-label="Rival strength">
          {levels.map((l, i) => <button key={l.name} aria-pressed={log.level === i} onClick={() => write((v) => ({ ...v, level: i }))}>{l.name}</button>)}
        </div>
        <button className={s.hot} onClick={() => play(trialKeys[Math.floor(Math.random() * trialKeys.length)])}><Shuffle size={18} /> Surprise me</button>
      </aside>
      <div className={s.shelves}>
        {([2, 3, 4] as Stat[]).map((stat) => (
          <section key={stat} style={{ "--tone": colors[stat] } as React.CSSProperties}>
            <h2>{stats[stat]}</h2>
            <div className={s.tiles}>
              {trialKeys.filter((k) => entry(k).stat === stat).map((k) => (
                <button key={k} onClick={() => play(k)} title={entry(k).goal}>
                  <Prop name={emblem[k]} size={58} />
                  <b>{entry(k).name}</b>
                  <Medals count={log.medals[k] ?? 0} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

function Versus({ match, known, fight }: { match: Match; known: boolean; fight: () => void }) {
  const info = entry(match.trial);
  // The next duel's code and art are on their way before the button is pressed.
  useEffect(() => {
    void import("./Arena");
    void info.load().catch(() => {});
  }, [info]);
  const [lesson, teach] = useState(!known);
  // Seen it before: the card is a splash and the duel starts by itself.
  const start = useRef(fight);
  start.current = fight;
  const left = useRef(1300);
  useEffect(() => {
    if (!known || lesson) return;
    // Hiding the Activity stops this effect and the lesson demo, keeping the card's state.
    const since = performance.now();
    const timer = setTimeout(() => start.current(), left.current);
    return () => {
      clearTimeout(timer);
      left.current -= performance.now() - since;
    };
  }, [known, lesson]);
  return (
    <section className={s.versus} data-known={known}>
      <div className={s.half} data-side="0">
        <Figure id={match.player} height={300} />
        <div className={s.plate}><strong>{pirates[match.player][0]}</strong><span>{stats[info.stat]} {pirates[match.player][info.stat]}</span></div>
      </div>
      <div className={s.half} data-side="1">
        <Figure id={match.rival} height={match.rival === CHAMPION ? 340 : 300} flip />
        <div className={s.plate}><strong>{pirates[match.rival][0]}</strong><span>{stats[info.stat]} {pirates[match.rival][info.stat]}</span></div>
        <q>{manner[match.rival].says}</q>
      </div>
      {!lesson && <div className={s.brief}>
        {match.note && <span className={s.note}>{match.note}</span>}
        <Prop name={emblem[match.trial]} size={92} />
        <h1>{info.name}</h1>
        <p>{info.goal}</p>
        <button className={s.hot} autoFocus onClick={fight}>Fight <ArrowRight size={20} /></button>
        <button className={s.quietly} onClick={() => teach(true)}>How to play</button>
      </div>}
      {lesson && <Lesson trial={match.trial} player={match.player} rival={match.rival} go={fight} label="Fight" />}
    </section>
  );
}

function After({ view, streak, best, again, onward, marks }: { marks: boolean[]; view: Extract<View, { at: "after" }>; streak: Streak | null; best: number; again: () => void; onward: () => void }) {
  const { won, match, reason, from } = view;
  const over = from === "streak" && !won;
  const last = from === "daily" && Number(match.seed.split(":")[1]) === 2;
  return (
    <section className={s.after}>
      <Podium won={won} player={match.player} rival={match.rival} />
      <div className={s.verdict}>
        <h1>{won ? "You win!" : "You lose"}</h1>
        <p>{reason}</p>
        {!won && <p className={s.advice}><b>Try this:</b> {entry(match.trial).tip}</p>}
        {from === "daily" && <p className={s.fanfare}><Marks marks={marks} /> {last ? `${marks.filter(Boolean).length} of 3 today. New duels tomorrow.` : "Today's three"}</p>}
        {view.medal && <p className={s.fanfare}><Medals count={levels.findIndex((l) => l.name === match.note) + 1} /> New medal: beat a {match.note}</p>}
        {from === "streak" && <p className={s.fanfare}><Flame size={20} /> {streak?.count ?? 0} in a row{view.best ? ". New best!" : best ? `. Best ${best}` : ""}</p>}
        <div className={s.row}>
          {from === "duel" ? (
            <>
              <button className={s.hot} autoFocus onClick={again}><Swords size={18} /> Rematch</button>
              <button onClick={onward}><Shuffle size={18} /> Another duel</button>
            </>
          ) : last ? (
            <button className={s.hot} autoFocus onClick={again}>Home <ArrowRight size={18} /></button>
          ) : over ? (
            <button className={s.hot} autoFocus onClick={again}><Flame size={18} /> Start a new streak</button>
          ) : (
            <button className={s.hot} autoFocus onClick={onward}>Next rival <ArrowRight size={18} /></button>
          )}
        </div>
      </div>
    </section>
  );
}

function Podium({ won, player, rival }: { won: boolean; player: number; rival: number }) {
  return (
    <div className={s.podium} aria-hidden="true">
      <Figure id={player} height={250} pose={won ? "win" : "down"} />
      <Figure id={rival} height={250} pose={won ? "down" : "win"} flip />
    </div>
  );
}

function Route({ cup }: { cup: Cup }) {
  return (
    <ol className={s.route} aria-label={`Match ${Math.min(cup.leg, LEGS) + 1} of ${LEGS + 1}`}>
      {Array.from({ length: LEGS + 1 }, (_, i) => (
        <li key={i} data-state={i < cup.leg ? "past" : i === cup.leg ? "now" : "ahead"}>{i === LEGS ? <Portrait id={CHAMPION} /> : i + 1}</li>
      ))}
    </ol>
  );
}

function Voyage({ cup, act, restart, home }: { cup: Cup; act: (change: (c: Cup) => void) => void; restart: () => void; home: () => void }) {
  const { screen, ship } = cup;
  const partners = useMemo(() => pairs.filter(([a, b]) => cup.offers.includes(a) && cup.offers.includes(b)), [cup]);
  const score = ship && ["pick", "round", "stake"].includes(screen) && (
    <div className={s.score}>
      <span>Your crew</span>
      <b>{cup.score}</b><i>–</i><b>{cup.enemyScore}</b>
      <span>{ship.name}{cup.final ? "" : " Pirates"}</span>
      <small>First to {cup.target}</small>
    </div>
  );
  return (
    <section className={s.voyage} data-screen={screen}>
      {!["draft", "won", "lost"].includes(screen) && <Route cup={cup} />}
      {score}
      {screen === "draft" && (
        <>
          <h1>Pick three pirates</h1>
          <p>Each fights best in their own kind of duel. You will need all three.</p>
          <div className={s.cards}>{cup.offers.map((id) => <Card key={id} id={id} chosen={cup.crew.includes(id)} disabled={cup.crew.length === 3 && !cup.crew.includes(id)} onClick={() => act((c) => c.draft(id))} />)}</div>
          {partners.map(([a, b, name, stat]) => <p key={name} className={s.pair} data-on={cup.crew.includes(a) && cup.crew.includes(b)}>{pirates[a][0]} and {pirates[b][0]}: {name}, +1 {stats[stat]} for the whole crew</p>)}
          <button className={s.hot} disabled={cup.crew.length !== 3} onClick={() => act((c) => c.sail())}>Set sail <ArrowRight size={18} /></button>
        </>
      )}
      {screen === "chart" && (
        <>
          <h1>Two ships on the horizon</h1>
          <p>Choose who to challenge.</p>
          <div className={s.ships}>
            {cup.ships.map((v, i) => (
              <button key={v.name} data-feared={v.feared} onClick={() => act((c) => c.choose(i))}>
                <span className={s.hull} aria-hidden="true" />
                <strong>{v.name} Pirates</strong>
                <span className={s.prize}>{v.feared ? "Harder. Win and take two pirates." : "Win and take one pirate."}</span>
                <span className={s.roll}>{v.crew.map((id) => <Portrait key={id} id={id} />)}</span>
                <span className={s.program}>{v.bouts.map((b) => <span key={b}><Prop name={emblem[b]} size={38} />{entry(b).name}</span>)}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {screen === "stake" && (
        <>
          <h1>Name your stake</h1>
          <p>{cup.final ? "They fight for their freedom: +1 to every stat. Reynard fields every pirate you have lost. Beat one and they come home." : "They fight for their freedom: +1 to every stat. Lose the match and they join Reynard."}</p>
          <div className={s.cards}>{cup.crew.map((id) => <Card key={id} id={id} onClick={() => act((c) => c.wager(id))} />)}</div>
        </>
      )}
      {screen === "pick" && (
        <>
          <div className={s.next}>
            <Prop name={emblem[cup.trial]} size={84} />
            <div><h1>{entry(cup.trial).name}</h1><p>{entry(cup.trial).goal}</p></div>
            <div className={s.foe}><Portrait id={cup.opponent} /><span>Against <b>{pirates[cup.opponent][0]}</b>, {stats[cup.attr]} {pirates[cup.opponent][cup.attr]}</span></div>
          </div>
          <p>Who fights? High {stats[cup.attr]} helps. They rest for the next bout.{cup.synergy ? ` ${cup.synergy[2]}: +1 ${stats[cup.attr]}.` : ""}</p>
          <div className={s.cards}>
            {cup.crew.map((id) => <Card key={id} id={id} focus={cup.attr} bonus={cup.power(id) - pirates[id][cup.attr]} disabled={id === cup.rested} tag={id === cup.rested ? "Resting" : id === cup.stake ? "Staked, +1" : undefined} onClick={() => act((c) => c.enter(id))} />)}
          </div>
        </>
      )}
      {screen === "round" && (
        <>
          <Podium won={cup.won} player={cup.player} rival={cup.opponent} />
          <h1>{cup.finished ? (cup.won ? "Match won!" : "Match lost") : cup.won ? "Bout won!" : "Bout lost"}</h1>
          <p>{cup.summary}{cup.won && cup.final && cup.opponent !== CHAMPION && cup.crew.includes(cup.opponent) ? ` ${pirates[cup.opponent][0]} is back in your crew.` : ""}</p>
          <button className={s.hot} autoFocus onClick={() => act((c) => c.next())}>{!cup.finished ? "Next bout" : cup.final ? "See how it ends" : cup.won ? "Claim your prize" : "Pay the stake"} <ArrowRight size={18} /></button>
        </>
      )}
      {screen === "prize" && (
        <>
          <h1>{cup.claims > 1 ? "Take two pirates" : cup.ship!.feared ? "Take one more" : "Take a pirate"}</h1>
          <p>They sail with you now.</p>
          <div className={s.cards}>{cup.ship!.crew.filter((id) => !cup.crew.includes(id)).map((id) => {
            const pair = pairs.find(([a, b]) => (a === id && cup.crew.includes(b)) || (b === id && cup.crew.includes(a)));
            return <Card key={id} id={id} tag={pair ? `${pair[2]}, +1 ${stats[pair[3]]}` : undefined} onClick={() => act((c) => c.claim(id))} />;
          })}</div>
        </>
      )}
      {screen === "paid" && (
        <>
          <Figure id={cup.stake} height={240} pose="hurt" />
          <h1>{pirates[cup.stake][0]} leaves your crew</h1>
          <p>{cup.crew.length ? "Reynard has them now. You will meet again in the final." : "That was your last pirate."}</p>
          <button className={s.hot} autoFocus onClick={() => act((c) => c.pay())}>{cup.crew.length ? "Sail on" : "End the run"} <ArrowRight size={18} /></button>
        </>
      )}
      {(screen === "won" || screen === "lost") && (
        <>
          <div className={s.curtain}>{(cup.won ? cup.crew : [CHAMPION, ...cup.lost]).slice(0, 6).map((id) => <Figure key={id} id={id} height={210} pose="win" />)}</div>
          <h1>{cup.won ? "The sea is yours!" : cup.crew.length ? "Reynard keeps his crown" : "Your crew is gone"}</h1>
          <p>{cup.wins} {cup.wins === 1 ? "bout" : "bouts"} won. {cup.lost.length ? `${cup.lost.length} ${cup.lost.length === 1 ? "pirate" : "pirates"} lost.` : "Nobody left behind."}{cup.won ? " Reynard will now fight for you in quick duels." : ""}</p>
          <div className={s.row}>
            <button className={s.hot} autoFocus onClick={restart}>Draft a new crew <ArrowRight size={18} /></button>
            <button onClick={home}>Home</button>
          </div>
        </>
      )}
    </section>
  );
}
