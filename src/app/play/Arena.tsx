import { useCallback, useState } from "react";
import { Pause, Zap } from "lucide-react";
import { useHelm } from "./useHelm";
import { Battle } from "./battle";
import { paint } from "./paint";
import { upgrades } from "./voyage";
import s from "./arcade.module.css";

type Props = { battle: Battle; update: () => void; quit: () => void };
export default function Arena({ battle: b, update, quit }: Props) {
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(b.v.mode === "king" && b.v.perks.length > 0);
  const v = b.v,
    roam = v.mode === "king";
  const boss = b.boss;
  const goal = boss
    ? v.secret
      ? "Sunken Emperor"
      : "The Admiral"
    : roam
      ? "Forts " + v.forts + "/3"
      : "Wave " + v.wave + "/" + b.finale;
  const intro = roam
    ? "Follow gold arrows to three forts, then hunt the Admiral. Collect five coins per refit."
    : boss
      ? "Sink the flagship" + (v.mode === "buster" ? " before the clock runs out." : ".")
      : "Survive the bombardment. Five coins repair one hull.";
  const running = ready && !paused;
  const command = useCallback(
    (key: string) => {
      if (key === "Pause") setPaused(true);
      if (key === "Escape" && ready) setPaused((p) => !p);
    },
    [ready],
  );
  const canvas = useHelm(b, running, update, paint, command);
  return (
    <div className={s.arena}>
      <div className={s.hud}>
        <div>
          <strong>
            Hull {v.hull}/{v.maxHull}
          </strong>
          <progress value={v.hull} max={v.maxHull} />
        </div>
        <div className={s.target}>
          <strong>{goal}</strong>
          {boss && <progress value={boss.hp} max={boss.max} />}
          {roam ? "Salvage " + v.loot + "/5" : (!boss || v.mode === "buster") && b.remaining + "s"}
        </div>
        <strong>฿{v.bounty}M</strong>
        <button
          className={s.icon}
          onClick={() => setPaused(true)}
          disabled={!running}
          aria-label="Pause"
        >
          <Pause size={18} />
        </button>
      </div>
      <div className={s.water}>
        <canvas
          ref={canvas}
          aria-label="Naval battle. Move with WASD, arrow keys or by dragging. Space activates your special."
        />
        {!running && (
          <div className={s.scrim}>
            <div className={s.paper}>
              <h2>{paused ? "Paused" : goal}</h2>
              {v.note && !paused && <b>{v.note}</b>}
              <p>{intro}</p>
              <p>
                Drag or use WASD to steer. Aim and fire are automatic. Dodge red shots and circles.
              </p>
              <p>
                <b>Space or ⚡</b>{" "}
                {v.dark
                  ? "pulls ships in and absorbs shots."
                  : "blasts ships back and reflects shots."}
              </p>
              {!!v.perks.length && <small>{v.perks.map((k) => upgrades[k][0]).join(" · ")}</small>}
              <div className={s.actions}>
                <button
                  className={s.primary}
                  onClick={() => {
                    setReady(true);
                    setPaused(false);
                  }}
                >
                  {paused ? "Resume" : "Engage"}
                </button>
                <button className={s.link} onClick={quit}>
                  Leave run
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className={s.deck}>
        <span>{roam ? "Follow the gold arrows" : "Drag or WASD to steer"}</span>
        <button
          disabled={!running || b.cooldown > 0}
          className={s.primary}
          onClick={() => b.activate()}
        >
          <Zap size={17} fill="currentColor" />
          {b.ability} {b.cooldown > 0 ? Math.ceil(b.cooldown) + "s" : " "}
        </button>
      </div>
    </div>
  );
}
