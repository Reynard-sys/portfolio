"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, CalendarDays, CirclePlay, Download, Flag, Moon, ShipWheel, Sun, Trophy } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { onTurn, upright } from "./turn/turn";
import { downloadPoster } from "./poster";
import { isleById } from "./king/sim/map";
import { SHIPS } from "./king/sim/story";
import type { ShipId } from "./king/sim/types";
import { Sea, type Save } from "./king/sim/sea";
import { DIFFICULTY, type Difficulty } from "./king/sim/tuning";
import { best, clearVoyage, loadVoyage, record, verdict } from "./king/store";
import s from "./arcade.module.css";
import k from "./king/title.module.css";

const CharacterLog = dynamic(() => import("./king/CharacterLog"));
const load = () => import("./king/Game");
const Game = dynamic(load, { ssr: false, loading: () => <div className={k.wait} role="status">Raising the sails</div> });
const today = () => new Date().toISOString().slice(0, 10);
const clock = (t: number) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
/** The ship on the bounty poster is the one that was sailed. */
const wanted = (ship: ShipId) => `/arcade/king/wanted-${ship}.webp`;
type Run = { sea: Sea; daily: string; id: number };
type Shelf = { date: string; voyage: Save | null; daily: Save | null; best: number; bestDaily: number };

export default function KingOfTheSeas() {
  const { theme, setTheme } = useTheme();
  const dark = theme === "blackbeard";
  const [run, setRun] = useState<Run | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [won, setWon] = useState(false);
  const [level, setLevel] = useState<Difficulty>("supernova");
  const [ship, setShip] = useState<ShipId>("merry");
  // Which new voyage is being set up while a saved one exists
  const [sure, setSure] = useState<"" | "new" | "daily">("");
  const [name, setName] = useState("");
  const [issue, setIssue] = useState("");
  // Storage and today's date only exist in the browser
  const [shelf, setShelf] = useState<Shelf>({ date: "", voyage: null, daily: null, best: 0, bestDaily: 0 });
  useEffect(() => {
    if (run) return;
    const look = () => {
      const date = today();
      setShelf({ date, voyage: loadVoyage(""), daily: loadVoyage(date), best: best(), bestDaily: best(date) });
    };
    let timer = 0, idle = 0;
    const turn = (up: boolean) => {
      clearInterval(timer);
      clearTimeout(idle);
      if (up) return;
      look();
      timer = window.setInterval(look, 30000);
      idle = window.setTimeout(() => void load(), 900);
    };
    turn(upright());
    const stop = onTurn(turn);
    return () => { stop(); turn(true); };
  }, [run]);

  function begin(daily: string, save?: Save | null, difficulty = level, boat = ship) {
    setIssue("");
    setSure("");
    setWon(false);
    const seed = daily ? "king-" + daily : "king-" + Math.random().toString(36).slice(2);
    setRun({ sea: save ? new Sea(save.seed, save.difficulty, save) : new Sea(seed, daily ? "supernova" : difficulty, null, boat), daily, id: Date.now() });
  }
  function quit() {
    setRun(null);
    setWon(false);
  }
  const end = run && won ? verdict(run.sea) : null;
  const featured = run?.sea.hero.ship ?? (!sure && shelf.voyage ? shelf.voyage.ship ?? "merry" : ship);
  function finish() {
    if (!run) return;
    if (!record(verdict(run.sea).total, run.daily)) setIssue("This browser blocks storage, so the score was not saved.");
    clearVoyage(run.daily);
    setWon(true);
  }

  if (run && !won)
    return (
      <main id="main-content" className={s.root}>
        <Game key={run.id} sea={run.sea} daily={run.daily} night={dark} onQuit={quit} onWon={finish} />
      </main>
    );
  return (
    <main id="main-content" className={`${s.root} ${k.root}`} data-night={dark} data-playing={!!end}>
      <div className={`${s.scene} ${k.scene}`} data-ship={featured} />
      <header className={s.bar}>
        <Link prefetch={false} href="/#gl-arcade" className={s.back}><ArrowLeft size={18} /> Arcade</Link>
        <div className={s.logo}><ShipWheel size={28} /><span>Grand Line Arcade</span></div>
        <div className={s.controls}>
          {!end && <button className={s.back} aria-haspopup="dialog" onClick={() => setLogOpen(true)}><BookOpen size={18} /> Character log</button>}
          {!end && (
            <button className={s.icon} title={dark ? "Switch to Dawn" : "Switch to Eclipse"} aria-label={dark ? "Switch to Dawn" : "Switch to Eclipse"}
              onClick={() => setTheme(dark ? "gear5" : "blackbeard", { instant: true })}>
              {dark ? <Sun /> : <Moon />}
            </button>
          )}
        </div>
      </header>
      {logOpen && <CharacterLog close={() => setLogOpen(false)} />}
      {!end || !run ? (
        <div className={s.lobby}>
          <section className={s.hero}>
            <div className={s.ribbon}><Flag size={16} fill="currentColor" />Naval action adventure</div>
            <h1>King of <span>the Seas</span></h1>
            <p>Dodge the red, throw back the gold, break three Navy strongholds and take the crown.</p>
            {shelf.voyage && !sure ? (
              <>
                <div className={s.actions}>
                  <button className={s.primary} onClick={() => begin("", shelf.voyage)}><CirclePlay />Continue</button>
                  <button className={s.secondary} onClick={() => setSure("new")}>New voyage</button>
                </div>
                <p className={k.slot}>{isleById(shelf.voyage.port).name} · {shelf.voyage.captured.length} of 3 forts · {clock(shelf.voyage.seconds)} · {DIFFICULTY[shelf.voyage.difficulty].name}</p>
              </>
            ) : (
              <>
                <fieldset className={k.ships}>
                  <legend>Your ship, for the whole voyage</legend>
                  {(Object.keys(SHIPS) as ShipId[]).map((id) => (
                    <label key={id} data-on={ship === id}>
                      <input type="radio" name="ship" checked={ship === id} onChange={() => setShip(id)} />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/arcade/king/ship-${id}.webp`} alt="" width={400} height={240} />
                      <b>{SHIPS[id]}</b>
                    </label>
                  ))}
                </fieldset>
                {sure !== "daily" && <fieldset className={k.levels}>
                  <legend>Difficulty</legend>
                  {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
                    <label key={d} data-on={level === d}>
                      <input type="radio" name="difficulty" checked={level === d} onChange={() => setLevel(d)} />
                      <b>{DIFFICULTY[d].name}</b><span>{DIFFICULTY[d].detail}</span>
                    </label>
                  ))}
                </fieldset>}
                <div className={s.actions}>
                  <button className={s.primary} onClick={() => begin(sure === "daily" ? today() : "")}><CirclePlay />Set sail</button>
                  {sure && <button className={s.secondary} onClick={() => setSure("")}>{sure === "daily" ? "Back" : "Keep my voyage"}</button>}
                </div>
                {sure === "new" && <p className={k.slot}>A new voyage replaces the saved one when you reach a port.</p>}
              </>
            )}
            <button className={k.daily} title="The same voyage for everyone. A new one starts at midnight UTC." onClick={() => {
              const daily = loadVoyage(today());
              // The ship is only on show when no saved voyage takes its place
              if (!daily && shelf.voyage && !sure) setSure("daily");
              else begin(today(), daily);
            }}>
              <CalendarDays size={18} />{shelf.daily ? "Continue today’s voyage" : "Today’s voyage"}
            </button>
            <div className={s.best}><Trophy size={16} /> Best ฿{shelf.best}M <i /> Today ฿{shelf.bestDaily}M</div>
          </section>
        </div>
      ) : (
        <section className={s.table}>
          <div className={s.results}>
            <div className={s.poster}>
              <strong>Wanted</strong>
              <div className={k.wanted} style={{ backgroundImage: `url(${wanted(run.sea.hero.ship)})` }} />
              <b>Dead or alive</b>
              <em>“{end.epithet}”</em>
              <input aria-label="Captain name" maxLength={18} value={name} placeholder="Captain" onChange={(e) => setName(e.target.value)} />
              <strong>฿ {(end.total * 1e6).toLocaleString("en-US")}</strong>
            </div>
            <div className={`${s.record} ${k.sheet}`}>
              <div className={s.ribbon}>{run.daily ? "Daily · " + run.daily : DIFFICULTY[run.sea.difficulty].name}</div>
              <h2>The crown is yours</h2>
              <dl className={k.tally}>
                <div><dt>Rank</dt><dd>{end.rank}</dd></div>
                <div><dt>Time</dt><dd>{clock(run.sea.seconds)}<small>+{end.speed}</small></dd></div>
                <div><dt>Hits taken</dt><dd>{run.sea.hitsTaken}<small>+{end.clean}</small></dd></div>
                <div><dt>Perfect dodges</dt><dd>{run.sea.perfects}</dd></div>
                <div><dt>Parries</dt><dd>{run.sea.parries}<small>+{end.skill}</small></dd></div>
                <div><dt>Ships sunk</dt><dd>{run.sea.sunk}</dd></div>
                <div><dt>Times sunk</dt><dd>{run.sea.deaths}</dd></div>
              </dl>
              <p><Trophy size={17} /> {run.daily ? "Daily" : "Personal"} best ฿{Math.max(best(run.daily), end.total)}M</p>
              <small>Select “Captain” on the poster to sign it.</small>
              <div className={s.actions}>
                <button className={s.primary} onClick={() => begin(run.daily && today(), null, run.sea.difficulty, run.sea.hero.ship)}>Sail again</button>
                <button className={s.secondary} onClick={() => downloadPoster({ art: wanted(run.sea.hero.ship), epithet: end.epithet, name, bounty: end.total, game: "King of the Seas", file: "king" }).catch(() => setIssue("The poster art did not load. Try again."))}>
                  <Download size={18} />Save poster
                </button>
              </div>
              <button className={s.link} onClick={quit}>Back to title</button>
              {issue && <p role="alert">{issue}</p>}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
