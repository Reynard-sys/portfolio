import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { Device } from "./input";
import { keepsake, PLACES } from "./places";
import { isleById } from "./sim/map";
import type { Sea } from "./sim/sea";
import { BOSSES, CREW, FRUITS, REFITS, RELICS, type RefitId, type RelicId } from "./sim/story";
import type { FruitId, IsleModel } from "./sim/types";
import type { Settings } from "./store";
import { drawChart, isleAt } from "./view/chart";
import s from "./king.module.css";

export const FRUIT_ICON: Record<FruitId, number> = { rubber: 0, flame: 1, frost: 2, thunder: 3, quake: 4 };
const at = (cell: number, n: number) => ({ backgroundPosition: `${((cell % n) / (n - 1)) * 100}% ${(Math.floor(cell / n) / (n - 1)) * 100}%` });
export const Icon = ({ cell }: { cell: number }) => <i className={s.icon} style={at(cell, 4)} aria-hidden />;
export function Portrait({ id }: { id: string }) {
  return <i className={s.portrait} style={{ backgroundImage: `url(/arcade/king/${id}.webp)` }} aria-hidden />;
}

/** A modal over the stopped sea. The browser keeps the focus inside. */
function Sheet({ title, close, action, wide, children }: { title: string; close?: () => void; /** Label for closing, when that is the main thing to do. */ action?: string; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true });
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref} className={s.sheet} data-wide={wide} aria-label={title}
      onCancel={(e) => { e.preventDefault(); close?.(); }}
      onKeyDown={(e) => { if (e.key === "Escape") e.stopPropagation(); }}
    >
      <header>
        <h2>{title}</h2>
        {close && action && <button className={s.gold} onClick={close} data-first>{action}</button>}
        {close && !action && <button className={s.close} onClick={close} aria-label="Close"><X size={20} /></button>}
      </header>
      {children}
    </dialog>
  );
}
function Fruits({ sea, changed }: { sea: Sea; changed: () => void }) {
  return (
    <div className={s.fruits}>
      {sea.fruits.map((f) => (
        <button key={f} aria-pressed={sea.fruit === f} onClick={() => { sea.selectFruit(f); changed(); }}>
          <Icon cell={FRUIT_ICON[f]} />
          <span><b>{FRUITS[f].name}: {FRUITS[f].move}</b>{FRUITS[f].detail}</span>
        </button>
      ))}
    </div>
  );
}

export function Port({ sea, leave, bought }: { sea: Sea; leave: () => void; bought: () => void }) {
  const isle = isleById(sea.port);
  const { keeper, line } = PLACES[isle.id];
  return (
    <Sheet title={isle.name} close={leave} action="Set sail" wide>
      {keeper && (
        <div className={s.keeper}>
          <Portrait id={keeper.portrait} />
          <p><b>{keeper.name}</b>“{keeper.talk}”</p>
        </div>
      )}
      <p className={s.note}>{keeper ? "Hull mended, pantry full, voyage saved." : line}</p>
      <Shipyard sea={sea} bought={bought} />
      {sea.fruits.length > 1 && <><h3>Devil Fruit</h3><Fruits sea={sea} changed={bought} /></>}
      <Keepsake id={isle.id} />
    </Sheet>
  );
}
function Shipyard({ sea, bought }: { sea: Sea; bought: () => void }) {
  return (
    <>
      <h3>Shipyard <span><Icon cell={15} /> {sea.coins}</span></h3>
      <div className={s.shop}>
        {(Object.keys(REFITS) as RefitId[]).map((r) => {
          const cost = sea.refitCost(r);
          const level = sea.refits[r] ?? 0;
          return (
            <button key={r} disabled={cost === null || cost > sea.coins} onClick={() => sea.buy(r) && bought()}>
              <Icon cell={REFITS[r].icon} />
              <span><b>{REFITS[r].name}</b>{REFITS[r].detail}
                <small aria-label={`Level ${level} of ${REFITS[r].cost.length}`}>{REFITS[r].cost.map((_, i) => <i key={i} data-on={i < level} />)}</small>
              </span>
              <em>{cost === null ? "Full" : cost}</em>
            </button>
          );
        })}
      </div>
    </>
  );
}
function Keepsake({ id }: { id: IsleModel }) {
  const k = keepsake(id);
  if (!k) return null;
  return (
    <details className={s.keepsake}>
      <summary>From Captain Reynard’s log</summary>
      <div className={s.keeper}>
        <Portrait id={BOSSES.reynard.portrait} />
        <div>
          <b>{k.title}</b>
          <p>{k.text}</p>
          {k.url && <a href={k.url} target="_blank" rel="noreferrer">{k.link}</a>}
        </div>
      </div>
    </details>
  );
}

export function Relics({ sea, choose }: { sea: Sea; choose: (r: RelicId) => void }) {
  return (
    <Sheet title="Choose a treasure" wide>
      <div className={s.relics}>
        {sea.relicChoices.map((r) => (
          <button key={r} onClick={() => choose(r)}><Icon cell={RELICS[r].icon} /><b>{RELICS[r].name}</b><span>{RELICS[r].detail}</span></button>
        ))}
      </div>
    </Sheet>
  );
}

const HINTS = [
  "Red water is always dodged. Gold shots can be parried.",
  "Dash through the shot, not away from it. A last-moment dash slows time and makes your next volley critical.",
  "Rammers miss when you step aside. Their back is the soft part.",
  "Turn your side to the enemy. A broadside fires every gun.",
  "Stunned and frozen ships take 40% more damage.",
  "Ports mend the hull for free. Refits are worth a detour.",
  "Mortar barges are slow. Sink them first.",
  "Parries fill Haki. Haki feeds the Devil Fruit.",
];
export function Sunk({ sea, retry, quit, bought }: { sea: Sea; retry: () => void; quit: () => void; bought: () => void }) {
  const [shop, open] = useState(false);
  const rich = (Object.keys(REFITS) as RefitId[]).some((r) => (sea.refitCost(r) ?? Infinity) <= sea.coins);
  if (shop) return <Sheet title="Refit the ship" close={() => open(false)} action="Done" wide><Shipyard sea={sea} bought={bought} /></Sheet>;
  const again = sea.boss?.boss === "reynard" && sea.mark < 1 ? `Fight on from ${sea.mark * 100}%` : sea.boss ? "Fight again" : "Sail from " + isleById(sea.port).name;
  return (
    <div className={s.sunk} role="alertdialog" aria-label="Your ship sank">
      <strong>Sunk</strong>
      <p>{HINTS[(sea.deaths - 1) % HINTS.length]}</p>
      <button className={s.gold} onClick={retry} autoFocus>{again}</button>
      {rich && <button className={s.plain} onClick={() => open(true)}>Spend {sea.coins} gold on the ship</button>}
      <button className={s.plain} onClick={quit}>Back to title</button>
    </div>
  );
}

export function Chart({ sea, close }: { sea: Sea; close: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [id, pick] = useState<IsleModel | null>(null);
  useEffect(() => {
    const paint = () => ref.current && drawChart(ref.current, sea, id);
    paint();
    window.addEventListener("resize", paint);
    return () => window.removeEventListener("resize", paint);
  }, [sea, id]);
  const isle = id && isleById(id);
  const known = id && (sea.visited.has(id) || sea.captured.has(id));
  return (
    <Sheet title="Sea chart" close={close} wide>
      <canvas ref={ref} className={s.chart} role="img" aria-label={"Sea chart. Goal: " + sea.goal.text}
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); pick(isleAt(e.currentTarget, e.clientX - r.left, e.clientY - r.top)); }} />
      {isle ? (
        <div className={s.isle}>
          <b>{known ? isle.name : "Unknown isle"}</b>
          <p>{known ? PLACES[isle.id].line : { port: "Smoke from chimneys. Probably a port.", crew: "Somebody is calling for help over there.", fruit: "A strange glow on the horizon.", treasure: "The old charts mark treasure here.", fort: "Navy flags and heavy towers.", crown: "Hidden in cloud." }[isle.kind]}</p>
          {known && <Keepsake key={isle.id} id={isle.id} />}
        </div>
      ) : <p className={s.note}>{sea.goal.text}. Pick an isle to read about it.</p>}
    </Sheet>
  );
}

export function Pack({ sea, close, changed }: { sea: Sea; close: () => void; changed: () => void }) {
  return (
    <Sheet title="Ship and crew" close={close}>
      <h3>Devil Fruit</h3>
      <Fruits sea={sea} changed={changed} />
      <h3>Crew</h3>
      {sea.rumour && <p className={s.note}>Heard at the dock: {sea.rumour.text}</p>}
      {sea.crew.length ? sea.crew.map((c) => (
        <div className={s.keeper} key={c}><Portrait id={CREW[c].portrait} /><p><b>{CREW[c].name}, {CREW[c].role.toLowerCase()}</b>{CREW[c].perk}</p></div>
      )) : <p className={s.note}>Nobody yet. Ask around at the ports.</p>}
      <h3>Treasures</h3>
      {sea.relics.length ? sea.relics.map((r) => (
        <div className={s.keeper} key={r}><Icon cell={RELICS[r].icon} /><p><b>{RELICS[r].name}</b>{RELICS[r].detail}</p></div>
      )) : <p className={s.note}>Each fortress holds one.</p>}
    </Sheet>
  );
}

const KEYS: Record<"keys" | "pad" | "touch", [string, string][]> = {
  keys: [["Steer", "W A S D or arrows"], ["Fire", "Click or J"], ["Dash", "Space"], ["Parry gold shots", "Right-click or Shift"], ["Devil Fruit", "Q"], ["Swap fruit", "F"], ["Eat a ration", "R"], ["Dock", "E"], ["Chart", "M"]],
  pad: [["Steer", "Left stick"], ["Aim", "Right stick"], ["Fire", "RT"], ["Dash", "A"], ["Parry gold shots", "LB"], ["Devil Fruit", "X"], ["Swap fruit", "D-pad up"], ["Eat a ration", "B"], ["Dock", "Y"]],
  touch: [["Steer", "Drag anywhere"], ["Fire", "Hold the cannon"], ["Dash", "Winged boot"], ["Parry gold shots", "Black fist"], ["Devil Fruit", "Fruit"], ["Eat a ration", "Meat"]],
};
export function PauseMenu({ settings, change, device, resume, chart, pack, quit }: {
  settings: Settings; change: (s: Settings) => void; device: Device; resume: () => void; chart: () => void; pack: () => void; quit: () => void;
}) {
  const slide = (key: "sound" | "music" | "shake", label: string) => (
    <label>{label}<input type="range" min={0} max={1} step={0.05} value={settings[key]} onChange={(e) => change({ ...settings, [key]: Number(e.target.value) })} /></label>
  );
  return (
    <Sheet title="Paused" close={resume} action="Keep sailing">
      <div className={s.pair}><button className={s.plain} onClick={chart}>Sea chart</button><button className={s.plain} onClick={pack}>Ship and crew</button><button className={s.plain} onClick={quit}>Save and leave</button></div>
      <div className={s.settings}>
        {slide("sound", "Sound")}
        {slide("music", "Music")}
        {slide("shake", "Screen shake")}
        <label>Graphics
          <select value={settings.quality} onChange={(e) => change({ ...settings, quality: e.target.value as Settings["quality"] })}>
            <option value="auto">Automatic</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
          </select>
        </label>
        <small>Graphics change the next time you set sail.</small>
        <label><input type="checkbox" checked={settings.calm} onChange={(e) => change({ ...settings, calm: e.target.checked })} />Reduce camera motion</label>
      </div>
      <details className={s.keepsake} open={device !== "touch"}>
        <summary>Controls</summary>
        <dl>{KEYS[device === "pad" ? "pad" : device === "touch" ? "touch" : "keys"].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </details>
    </Sheet>
  );
}
