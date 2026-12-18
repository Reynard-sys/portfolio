import { useCallback, useEffect, useRef, useState } from "react";
import {
  Anchor,
  BookOpen,
  Coins,
  Flame,
  Map,
  Pause,
  Shield,
  Ship,
  Trophy,
  Wind,
  X,
  Zap,
} from "lucide-react";
import {
  PORTFOLIO_CERTIFICATES,
  PORTFOLIO_EVENTS,
  PORTFOLIO_NOW_STATUS,
  PORTFOLIO_PROJECTS,
} from "@/components/portfolio/portfolioData";
import { useHelm } from "../useHelm";
import { upgrades } from "../voyage";
import { courses, fruits, hulls, levels, Sea, type Port } from "./world";
import { drawSea, type Stick } from "./draw";
import s from "./sea.module.css";

type Menu = "start" | "pause" | "ship" | "port" | "log" | "fruit" | "rank" | "refit" | null;
type Props = { b: Sea; update: () => void; quit: () => void };
function Archive({ p }: { p: Port }) {
  const item =
    p.kind === "town"
      ? PORTFOLIO_PROJECTS[p.index - 1]
      : p.kind === "fort"
        ? PORTFOLIO_CERTIFICATES[p.index - 9]
        : PORTFOLIO_EVENTS[p.index - 5];
  if (!p.index)
    return (
      <details>
        <summary>Reynard Rabanal · Home island</summary>
        <p>
          {PORTFOLIO_NOW_STATUS.location} · {PORTFOLIO_NOW_STATUS.availability}
        </p>
        <a href={"mailto:" + PORTFOLIO_NOW_STATUS.email}>Contact Reynard</a>
      </details>
    );
  if (!item) return null;
  const url = "category" in item && (item.liveUrl || item.repoUrl);
  return (
    <details>
      <summary>{item.title}</summary>
      <p>
        {"category" in item
          ? item.summary
          : "takeaway" in item
            ? item.takeaway
            : item.issuer + " · " + item.year + " · " + item.note}
      </p>
      {url && (
        <a href={url} target="_blank" rel="noreferrer">
          Explore project ↗
        </a>
      )}
    </details>
  );
}
function readLog(): string[] {
  try {
    const data = JSON.parse(localStorage.getItem("king:log") || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
export default function Helm({ b, update, quit }: Props) {
  const v = b.v;
  const [menu, open] = useState<Menu>("start");
  const [log, save] = useState(readLog);
  const [art] = useState(() => {
    const img = new Image();
    img.src = "/arcade/fleet.webp";
    return img;
  });
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [, refresh] = useState(0);
  const nearby = b.nearby;
  const course = courses[b.course];
  const ranks = b.ranks;
  const rank = ranks.findIndex((r) => r.name === "You") + 1;
  useEffect(() => {
    art
      .decode()
      .then(() => setLoaded(true))
      .catch(() => setFailed(true));
  }, [art]);
  useEffect(() => {
    if (menu) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [menu]);
  useEffect(() => {
    if (!v.islands) return;
    const next = [
      ...new Set([...readLog(), ...b.ports.filter((p) => p.visited).map((p) => p.name)]),
    ];
    save(next);
    try {
      localStorage.setItem("king:log", JSON.stringify(next));
    } catch {
      setBlocked(true);
    }
  }, [b, v.islands]);
  const command = useCallback(
    (key: string) => {
      if (key === "Escape") {
        if (menu !== "start") open(menu ? null : "pause");
        return;
      }
      if (key === "Pause") open("pause");
      if (key === "KeyE" && b.nearby) open("port");
      if (key === "KeyQ") b.boost();
      if (key === "KeyR") b.haki();
      if (key === "KeyM") open("log");
      if (key === "KeyF") open("fruit");
      if (key === "KeyI") open("ship");
    },
    [b, menu],
  );
  const paint = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      b: Sea,
      w: number,
      h: number,
      stick: Stick | null,
      reduced: boolean,
    ) => drawSea(ctx, b, w, h, stick, reduced, art),
    [art, loaded],
  );
  const canvas = useHelm(b, !menu, update, paint, command);
  const resume = () => {
    b.play("select");
    open(null);
  };
  const refit = () => {
    if (!v.choices.length) {
      v.draft();
      v.phase = "combat";
    }
    open("refit");
  };
  const info =
    menu === "port" && nearby
      ? nearby.name
      : menu === "start"
        ? course.title
        : menu === "pause"
          ? "Paused"
          : menu === "ship"
            ? "Shipyard"
            : menu === "refit"
              ? "Choose a refit"
              : menu === "log"
                ? "Sea chart"
                : menu === "rank"
                  ? "Bounty board"
                  : "Devil Fruits";
  return (
    <div className={s.view}>
      <canvas
        ref={canvas}
        aria-label="Steer with WASD, arrows or drag. Use Space for your Devil Fruit, Q to dash and R for Haki."
      />
      <div className={s.top}>
        <button className={s.status} onClick={() => open("ship")}>
          <strong>
            <Ship size={18} />
            {hulls[b.tier]}{" "}
            <span>
              Hull {v.hull}/{v.maxHull}
            </span>
          </strong>
          <progress value={v.hull} max={v.maxHull} />
          <strong>
            <Coins size={15} />
            {b.gold} gold <span>฿{v.bounty}M</span>
          </strong>
        </button>
        <div className={s.goal}>
          <strong>{b.objective}</strong>
          {b.boss ? (
            <progress value={b.boss.hp} max={b.boss.max} />
          ) : (
            <span>
              {b.waypoint
                ? "To " + b.waypoint.name
                : "Threat " +
                  (b.danger + 1) +
                  " · " +
                  Math.floor(v.seconds / 60) +
                  ":" +
                  String(Math.floor(v.seconds % 60)).padStart(2, "0")}
            </span>
          )}
        </div>
        <div className={s.utilities}>
          <button onClick={() => open("rank")} aria-label="Bounty rankings">
            <Trophy />#{rank}
          </button>
          <button onClick={() => open("log")} aria-label="Sea chart">
            <Map />
          </button>
          <button onClick={() => open("pause")} aria-label="Pause">
            <Pause />
          </button>
        </div>
      </div>
      <button className={s.board} onClick={() => open("rank")}>
        {ranks.slice(0, 3).map((r, i) => (
          <span key={r.name} data-self={r.name === "You"}>
            {i + 1}. {r.name} <b>฿{r.bounty}M</b>
          </span>
        ))}
      </button>
      {b.noticeTime > 0 && (
        <div className={s.notice} role="status">
          {b.announcement}
        </div>
      )}
      <div className={s.bottom}>
        {nearby && (
          <button className={s.dock} onClick={() => open("port")}>
            <Anchor size={18} />
            {nearby.name} <kbd>E</kbd>
          </button>
        )}
        <div className={s.skills}>
          <button onClick={() => open("ship")} className={b.refits ? s.ready : ""}>
            <Ship />
            {b.refits ? "Refit ×" + b.refits : "Ship"}
            <kbd>I</kbd>
          </button>
          <button disabled={b.dash > 0} onClick={() => b.boost()}>
            <Wind />
            {b.dash > 0 ? Math.ceil(b.dash) + "s" : "Dash"}
            <kbd>Q</kbd>
          </button>
          <button className={s.main} disabled={b.cast > 0} onClick={() => b.activate()}>
            <Zap fill="currentColor" />
            {b.cast > 0 ? Math.ceil(b.cast) + "s" : b.fruit}
            <kbd>Space</kbd>
          </button>
          <button disabled={b.shield > 0} onClick={() => b.haki()}>
            <Shield />
            {b.shield > 0 ? Math.ceil(b.shield) + "s" : "Haki"}
            <kbd>R</kbd>
          </button>
          <button onClick={() => open("fruit")}>
            <Flame />
            Fruits<kbd>F</kbd>
          </button>
        </div>
      </div>
      <dialog
        ref={dialog}
        className={s.dialog}
        onCancel={(e) => e.preventDefault()}
        aria-label={info}
      >
        <div className={s.head}>
          <h2>{info}</h2>
          {menu !== "start" && (
            <button aria-label="Close" onClick={resume}>
              <X />
            </button>
          )}
        </div>
        {(menu === "start" || menu === "pause") && (
          <>
            <p>{course.goal}</p>
            <p>
              Drag or use WASD to steer. Cannons fire automatically. Dodge red shots and collect
              gold to evolve your ship.
            </p>
            <p>
              <b>Space · {b.fruit}</b> — {fruits[b.fruit][0]} <b>Q</b> dashes. <b>R</b> blocks hits
              for two seconds.
            </p>
            {b.course === "fruit" ? (
              <button onClick={() => open("fruit")}>Choose a fruit</button>
            ) : (
              <p>
                Plot a course on the chart and follow the gold arrow. Use <b>E</b> near a port,
                trader or ruin.
              </p>
            )}
            <button className={s.play} disabled={!loaded && !failed} onClick={resume}>
              {menu === "start" ? (loaded || failed ? "Set course" : "Loading fleet…") : "Resume"}
            </button>
            {failed && <p>Ship artwork unavailable. Using map markers.</p>}
            <div className={s.links}>
              <button onClick={() => open("log")}>
                <BookOpen size={16} /> Chart & log
              </button>
              <button onClick={quit}>Leave run</button>
            </div>
          </>
        )}
        {menu === "port" && nearby && (
          <>
            <p>
              {b.gold} gold · {b.standing > 0 ? "Trusted" : b.standing < 0 ? "Outlaw" : "Neutral"} ·{" "}
              {v.crew.length} crew
            </p>
            {b.actions(nearby).map((a) => (
              <button
                key={a.title}
                disabled={a.disabled}
                onClick={() => {
                  a.run();
                  resume();
                }}
              >
                {a.title}
                <small>{a.detail}</small>
              </button>
            ))}
            {"index" in nearby && <Archive p={nearby} />}
          </>
        )}
        {menu === "ship" && (
          <>
            <p>
              {hulls[b.tier]} ·{" "}
              {levels[b.tier + 1] ? b.xp + " / " + levels[b.tier + 1] + " XP" : "Fully evolved"} ·{" "}
              {b.gold} gold
            </p>
            <p>{v.crew.length ? v.crew.join(" / ") : "Recruit specialists at town docks."}</p>
            <p>
              Reputation {b.standing} · {b.allies} escorts · {v.kills} sunk
            </p>
            {v.perks.length > 0 && <p>{v.perks.map((k) => upgrades[k][0]).join(" · ")}</p>}
            <button disabled={!b.refits} onClick={refit}>
              Refit ship · {b.refits} available{" "}
              <small>
                {Number.isFinite(b.nextRefit)
                  ? "Collect " + (b.nextRefit - v.collected) + " more coins for the next refit."
                  : "All refits earned."}
              </small>
            </button>
            <button
              disabled={log.length < 4}
              onClick={() => {
                b.flag = b.flag === "gold" ? "rose" : "gold";
                refresh((n) => n + 1);
              }}
            >
              Hull ring · {b.flag}
              <small>Discover four islands to unlock the rose ring.</small>
            </button>
          </>
        )}
        {menu === "refit" &&
          v.choices.map((a) => (
            <button
              key={a.title}
              onClick={() => {
                a.take();
                b.refits--;
                v.choices = [];
                resume();
              }}
            >
              {a.title}
              <small>{a.detail}</small>
            </button>
          ))}
        {menu === "fruit" && (
          <>
            <p>
              {b.awakened
                ? "Awakened · wider range and shorter cooldown"
                : b.mastery + "/6 hits to awaken"}{" "}
              ·{" "}
              {b.course === "fruit"
                ? "Change power at any time."
                : "Visit purple ruins for more powers."}
            </p>
            {b.stash.map((p) => (
              <button
                key={p}
                aria-pressed={p === b.fruit}
                onClick={() => {
                  b.fruit = p;
                  resume();
                }}
              >
                {p}
                <small>{fruits[p][0]}</small>
              </button>
            ))}
          </>
        )}
        {menu === "rank" && (
          <>
            <p>
              Local AI rivals · Red sails mark pirate crews. A captain with a grudge will hunt you
              down.
            </p>
            {ranks.map((r, i) => (
              <div key={r.name} className={s.row}>
                <span>
                  {i + 1}. {r.name}
                </span>
                <b>฿{r.bounty}M</b>
              </div>
            ))}
          </>
        )}
        {menu === "log" && (
          <>
            <p>{course.goal}</p>
            <p>
              {log.length}/12 discoveries saved on this device. Select a destination to guide the
              gold arrow.
            </p>
            {blocked && <small>Storage unavailable. Discoveries only last this run.</small>}
            <button
              onClick={() => {
                b.waypoint = undefined;
                resume();
              }}
            >
              Track objective
            </button>
            {b.ports.map((p) => (
              <div key={p.name}>
                <button
                  onClick={() => {
                    b.waypoint = p;
                    resume();
                  }}
                >
                  {p.owned ? "⚑ " : ""}
                  {p.name}{" "}
                  <small>
                    {p.kind === "town"
                      ? "Green · Town"
                      : p.kind === "fort"
                        ? "Red · Fort"
                        : "Purple · Ruins"}{" "}
                    · {Math.round(Math.hypot(p.x - b.ship.x, p.y - b.ship.y))} m
                  </small>
                </button>
                {log.includes(p.name) && <Archive p={p} />}
              </div>
            ))}
          </>
        )}
      </dialog>
    </div>
  );
}
