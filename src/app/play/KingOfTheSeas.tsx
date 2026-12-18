"use client";
import Link from "next/link";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CirclePlay,
  Download,
  Flag,
  Moon,
  ShipWheel,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { games, Voyage } from "./voyage";
import type { Sound } from "./battle";
import { downloadPoster } from "./poster";
import Helm from "./sea/Helm";
import { Sea, courses } from "./sea/world";
import s from "./arcade.module.css";

const game = { ...games.king, ...courses.world };
const scoreboard = "sea-world";
const tones: Record<Sound, number> = {
  fire: 135,
  boom: 75,
  hit: 95,
  select: 535,
  coin: 880,
  skill: 332,
};
function best(mode: string, date = "") {
  try {
    return Number(localStorage.getItem("grand-line:" + mode + date)) || 0;
  } catch {
    return 0;
  }
}
function today() {
  return new Date().toISOString().slice(0, 10);
}

export default function KingOfTheSeas() {
  const { theme, setTheme } = useTheme();
  const dark = theme === "blackbeard";
  const [run, setRun] = useState<Sea | null>(null);
  const [sound, setSound] = useState(false);
  const enabled = useRef(false);
  const audio = useRef<AudioContext | null>(null);
  const [name, setName] = useState("");
  const [issue, setIssue] = useState("");
  const [date, setDate] = useState("");
  const [, refresh] = useState(0);
  const update = useCallback(() => refresh((n) => n + 1), []);
  const v = run?.v;
  useEffect(() => {
    setDate(today());
    const timer = setInterval(() => setDate(today()), 30000);
    return () => {
      clearInterval(timer);
      void audio.current?.close();
    };
  }, []);
  const beep = useCallback((key: Sound) => {
    if (!enabled.current || !window.AudioContext) return;
    const ctx = (audio.current ??= new AudioContext());
    if (ctx.state === "suspended") void ctx.resume();
    const o = ctx.createOscillator(),
      vol = ctx.createGain(),
      t = ctx.currentTime;
    const length = key === "skill" ? 0.43 : key === "boom" ? 0.24 : 0.105;
    o.type = key === "hit" ? "sawtooth" : "triangle";
    o.frequency.setValueAtTime(tones[key], t);
    o.frequency.exponentialRampToValueAtTime(
      tones[key] * (["coin", "select"].includes(key) ? 1.5 : 0.2),
      t + length,
    );
    vol.gain.setValueAtTime(key === "fire" ? 0.04 : 0.11, t);
    vol.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(vol).connect(ctx.destination);
    o.start();
    o.stop(t + length);
  }, []);
  function start(day = "") {
    beep("select");
    setIssue("");
    setDate(today());
    const seed = scoreboard + "-" + (day || Math.random());
    const voyage = new Voyage("king", seed, day, day ? Number(day.slice(-2)) % 2 === 0 : dark);
    setRun(new Sea(voyage, "world", beep));
  }
  function quit() {
    setRun(null);
    setDate(today());
  }
  const finished = v?.phase === "result";
  useEffect(() => {
    if (!finished || !v) return;
    try {
      const key = "grand-line:" + scoreboard + v.daily;
      if (v.bounty > best(scoreboard, v.daily)) localStorage.setItem(key, String(v.bounty));
      update();
    } catch {
      setIssue("Storage unavailable. This score won’t be saved.");
    }
  }, [v, finished, update]);
  if (run && !finished)
    return (
      <main id="main-content" className={s.root}>
        <Helm b={run} update={update} quit={quit} />
      </main>
    );
  return (
    <main id="main-content" className={s.root} data-night={v?.dark ?? dark} data-playing={!!v}>
      <div className={s.scene} />
      <header className={s.bar}>
        <Link prefetch={false} href="/#gl-arcade" className={s.back}>
          <ArrowLeft size={18} /> Arcade
        </Link>
        <div className={s.logo}>
          <ShipWheel size={28} />
          <span>Grand Line Arcade</span>
        </div>
        <div className={s.controls}>
          {!v && (
            <button
              className={s.icon}
              title={dark ? "Switch to Dawn" : "Switch to Eclipse"}
              aria-label={dark ? "Switch to Dawn" : "Switch to Eclipse"}
              onClick={() => setTheme(dark ? "gear5" : "blackbeard", { instant: true })}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          )}
          <button
            className={s.icon}
            aria-label={sound ? "Mute sound" : "Enable sound"}
            onClick={() => {
              enabled.current = !sound;
              setSound(!sound);
              beep("select");
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
        </div>
      </header>
      {!v ? (
        <div className={s.lobby}>
          <section className={s.hero}>
            <div className={s.ribbon}>
              <Flag size={16} fill="currentColor" />
              {game.genre} <i /> {game.title}
            </div>
            <h1>
              {game.lines[0]} <span>{game.lines[1]}</span>
            </h1>
            <p>{game.pitch}</p>
            <div className={s.actions}>
              <button className={s.primary} onClick={() => start()}>
                <CirclePlay />
                Set sail
              </button>
              <button
                className={s.secondary}
                title="Same voyage for everyone. Resets at midnight UTC."
                onClick={() => start(today())}
              >
                <CalendarDays size={20} />
                Daily challenge
              </button>
            </div>
            <div className={s.best}>
              <Trophy size={16} /> Best ฿{date ? best(scoreboard) : 0}M <i /> Daily ฿
              {date ? best(scoreboard, date) : 0}M
            </div>
          </section>
        </div>
      ) : (
        <section className={s.table}>
          <div className={s.results}>
            <div className={s.poster}>
              <strong>Wanted</strong>
              <div />
              <b>Dead or alive</b>
              <em>“{v.epithet}”</em>
              <input
                aria-label="Captain name"
                maxLength={18}
                value={name}
                placeholder="Captain"
                onChange={(e) => setName(e.target.value)}
              />
              <strong>฿ {(v.bounty * 1e6).toLocaleString("en-US")}</strong>
            </div>
            <div className={s.record}>
              <div className={s.ribbon}>{v.daily ? "Daily · " + v.daily : game.name}</div>
              <h2>{v.won ? "Victory!" : "Voyage over"}</h2>
              <p>{v.ending}</p>
              <p>
                {v.islands > 0 && v.islands + " islands · "}
                {v.kills} foes defeated ·{" "}
                {v.crew.length ? v.crew.length + " crew" : v.collected + " coins"}{" "}
              </p>
              <p>
                <Trophy size={17} /> {v.daily ? "Daily" : "Personal"} best ฿
                {best(scoreboard, v.daily)}M
              </p>
              <small>Tap “Captain” on the poster to sign it.</small>
              <div className={s.actions}>
                <button className={s.primary} onClick={() => start(v.daily)}>
                  Sail again
                </button>
                <button
                  className={s.secondary}
                  onClick={() =>
                    downloadPoster(v, name, game.name).catch(() =>
                      setIssue("Couldn’t load poster art. Try again."),
                    )
                  }
                >
                  <Download size={18} />
                  Save PNG
                </button>
              </div>
              <button className={s.link} onClick={quit}>
                Back to title
              </button>
              {issue && <p role="alert">{issue}</p>}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
