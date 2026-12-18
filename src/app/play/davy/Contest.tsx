import { useEffect, useState } from "react";
import { Anchor, Bomb, Crown, Drumstick, Gem, Shield, Skull, Swords, Wind } from "lucide-react";
import { Cup, trials } from "./tournament";
import { Duel, Finish, chests } from "./duels";
import { Archery, Regatta } from "./Arena";
import Ring from "./Ring";
import s from "./davy.module.css";

const marks = [Anchor, Skull, Crown, Gem, Wind];
function Events({ game: g, done }: { game: Duel; done: Finish }) {
  const [, paint] = useState(0);
  const t = g.trial;
  useEffect(() => {
    let frame = 0,
      last = 0;
    function tick(now: number) {
      if (!document.hidden) {
        g.step(last ? Math.min(0.1, (now - last) / 1000) : 0);
        if (g.result && g.time >= g.finishAt) {
          done(...g.result);
          return;
        }
        paint((n) => n + 1);
      }
      last = now;
      frame = requestAnimationFrame(tick);
    }
    const usesSpace = ["sprint", "duel", "archery", "cannon"].includes(t);
    function down(e: KeyboardEvent) {
      if (usesSpace && e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) g.press();
      }
      if (t === "feast" && !e.repeat && ["KeyA", "KeyD"].includes(e.code))
        g.press(Number(e.code === "KeyD"));
    }
    function up(e: KeyboardEvent) {
      if (usesSpace && e.code === "Space") {
        e.preventDefault();
        g.release();
      }
    }
    function reset() {
      g.holdAt = null;
      last = 0;
    }
    document.addEventListener("visibilitychange", reset);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    frame = requestAnimationFrame(tick);
    return () => {
      document.removeEventListener("visibilitychange", reset);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      cancelAnimationFrame(frame);
    };
  }, [done, g, t]);
  const ready = g.time >= 0;
  const count = g.time < -0.75 ? "Ready…" : "Set…";
  const next = g.sequence[g.points[0]];
  const aiming = g.holdAt !== null;
  const score = (i: number) => g.points[i] + (g.range ? " pts" : " / " + g.goal);
  return (
    <>
      {t !== "duel" && t !== "bluff" && (
        <div className={s.board}>
          <span>You · {score(0)}</span>
          <b>
            {!ready
              ? count
              : g.range
                ? (g.round > 3 ? "Tiebreak" : g.round + " / 3") +
                  " · " +
                  Math.max(0, g.limit - g.age).toFixed(1) +
                  "s"
                : g.time.toFixed(1) + "s"}
          </b>
          <span>Bot · {score(1)}</span>
        </div>
      )}
      {t === "sprint" && (
        <>
          <Regatta game={g} />
          <button className={s.hot} onClick={() => g.press()}>
            {!ready ? count : g.result ? "Finish!" : "Row!"}
          </button>
        </>
      )}
      {t === "archery" && (
        <>
          <Archery game={g} />
          <div className={s.aim}>
            <small>
              Wind {g.wind < 0 ? "←" : "→"} {Math.abs(g.wind)}
            </small>
            <button
              className={s.hot}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0 || !g.canShoot) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                g.press();
              }}
              onContextMenu={(e) => e.preventDefault()}
              onPointerUp={(e) => {
                if (e.isPrimary) g.release();
              }}
              onPointerCancel={() => {
                g.holdAt = null;
              }}
            >
              {!ready ? count : g.shots[0] ? "Shot away" : aiming ? "Release!" : "Hold Draw"}
            </button>
            <small>{Math.round(g.power(0) * 100)}% power</small>
          </div>
        </>
      )}
      {t === "cannon" && (
        <>
          {["You", "Bot"].map((name, i) => (
            <div className={s.sight} key={name}>
              <b>
                {name} {g.shots[i]?.landed && "+" + g.shots[i]!.score}
              </b>
              <div className={s.track}>
                <div style={{ left: (g.target - 60) / 5.8 + "%", width: 120 / 5.8 + "%" }} />
                <i style={{ left: g.power(i) / 5.8 + "%" }} />
              </div>
            </div>
          ))}
          <button className={s.hot} onClick={() => g.press()}>
            <Bomb />
            {!ready ? count : g.shots[0] ? "Reloading…" : "Fire! · Space"}
          </button>
        </>
      )}
      {t === "duel" && (
        <button className={s.draw} data-ready={g.time >= g.drawAt} onClick={() => g.press()}>
          <Swords size={48} />
          {!ready
            ? count
            : g.result
              ? g.result[0]
                ? "Your strike!"
                : "Bot strikes!"
              : g.time >= g.drawAt
                ? "DRAW!"
                : g.time > g.drawAt * 0.66 && g.time < g.drawAt * 0.81
                  ? "DODGE…"
                  : "Wait…"}
        </button>
      )}
      {t === "feast" && (
        <div className={s.inline}>
          {[0, 1].map((i) => (
            <button
              key={i}
              className={s.plate}
              data-ready={ready && next === i}
              onClick={() => g.press(i)}
            >
              <Drumstick size={44} />
              {i ? "D" : "A"} · {next === i && ready ? "Bite!" : "Wait"}
            </button>
          ))}
        </div>
      )}
      {t === "runes" && (
        <>
          <div className={s.inline}>
            {g.runes.map((n, i) => {
              const Icon = marks[n];
              return (
                <span className={s.rune} key={i}>
                  {ready && (g.time < g.study || i < g.points[0]) ? <Icon /> : "?"}
                </span>
              );
            })}
          </div>
          <p>{!ready ? count : g.time < g.study ? "Study the carving…" : "Repeat the pattern"}</p>
          <div className={s.inline}>
            {marks.map((Icon, i) => (
              <button
                key={i}
                aria-label={["Anchor", "Skull", "Crown", "Gem", "Wind"][i]}
                disabled={g.time < g.study}
                onClick={() => g.press(i)}
              >
                <Icon />
              </button>
            ))}
          </div>
        </>
      )}
      {t === "bluff" && (
        <div>
          {g.treasure.clues.map((c, i) => (
            <p key={i} className={s.clue}>
              Pirate {i + 1} · “The loot is {c.positive ? "in" : "not in"}{" "}
              {c.chests.map((n) => chests[n]).join(" or ")}.”
            </p>
          ))}
          <div className={s.inline}>
            {chests.map((n, i) => (
              <button
                key={n}
                disabled={!ready || g.ruledOut.includes(i)}
                onClick={() => g.press(i)}
              >
                <Gem />
                {n}
              </button>
            ))}
          </div>
          <small>
            {!ready
              ? count
              : g.result
                ? "Chest opened!"
                : "Bot " +
                  (g.guesses.length ? "checks a chest" : "opens the last chest") +
                  " in " +
                  Math.ceil(g.nextBot - g.time) +
                  "s"}
          </small>
        </div>
      )}
    </>
  );
}

export default function Contest({ cup, done }: { cup: Cup; done: Finish }) {
  const [started, begin] = useState(false);
  const [game] = useState(() =>
    cup.trial === "ring" ? null : new Duel(cup.trial, cup.difficulty, cup.eventSeed),
  );
  return (
    <div className={s.contest}>
      <p>{trials[cup.trial].rule}</p>
      {!started ? (
        <>
          {game?.trial === "sprint" && <Regatta game={game} />}
          {game?.trial === "archery" && <Archery game={game} />}
          <button className={s.hot} onClick={() => begin(true)}>
            <Shield /> Ready
          </button>
        </>
      ) : game ? (
        <Events game={game} done={done} />
      ) : (
        <Ring difficulty={cup.difficulty} seed={cup.eventSeed} done={done} />
      )}
    </div>
  );
}
