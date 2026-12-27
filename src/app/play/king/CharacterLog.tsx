import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { PLACES } from "./places";
import { ISLES } from "./sim/map";
import { BOSSES, CREW } from "./sim/story";
import s from "./character-log.module.css";

const cast = [
  ...Object.values(CREW).map(({ name, role, portrait }) => ({ name, portrait, subtitle: "Crew · " + role })),
  ...ISLES.flatMap(({ id, name }) => {
    const keeper = PLACES[id].keeper;
    return keeper ? [{ name: keeper.name, portrait: keeper.portrait, subtitle: "Port · " + name }] : [];
  }),
  ...Object.values(BOSSES).map(({ name, title, portrait }) => ({ name, portrait, subtitle: title })),
];

export default function CharacterLog({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, select] = useState(0);
  const { name, portrait, subtitle } = cast[index];
  const step = (by: number) => select((i) => (i + by + cast.length) % cast.length);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={dialog} className={s.log} aria-label="Character log"
      onCancel={close}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") step(1);
        if (event.key === "ArrowLeft") step(-1);
      }}
    >
      <header>
        <div aria-live="polite" aria-atomic="true">
          <small>{subtitle}</small>
          <h2>{name}</h2>
        </div>
        <span>{index + 1} / {cast.length}</span>
        <button aria-label="Close character log" onClick={close}><X /></button>
      </header>
      {/* The board includes the full outfit. The smaller portraits are the actual game crops. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={portrait} className={s.board} src={`/arcade/king/boards/${portrait}.webp`} width={1536} height={1024} alt={`${name} portrait and full outfit`} />
      <footer>
        <button onClick={() => step(-1)} aria-label="Previous character"><ChevronLeft /></button>
        <div className={s.roster}>
          {cast.map((entry, i) => (
            <button
              key={entry.portrait} title={entry.name} aria-label={entry.name} aria-pressed={i === index}
              onClick={() => select(i)}
              style={{ backgroundImage: `url(/arcade/king/${entry.portrait}.webp)` }}
            />
          ))}
        </div>
        <button onClick={() => step(1)} aria-label="Next character"><ChevronRight /></button>
      </footer>
    </dialog>
  );
}
