import { X } from "lucide-react";
import { ArmamentShineOverlay } from "./HakiEffects";
import { PoneglyphGrassLayer } from "./OnePieceContainers";
import { PictureStrip } from "./PictureStrip";
import type { PortfolioEvent } from "./portfolioData";
import s from "./EventStone.module.css";

/** Older write-ups open with the name of the interview format they were drafted in. */
const lesson = (text: string) => text.replace(/^(STAR|CAR) Result:\s*/, "");

/** A run of poneglyph script, carved into the face and lit once as the stone is read. */
function Script({ className, shift }: { className: string; shift: number }) {
  return (
    <div aria-hidden="true" className={`${s.script} ${className}`} style={{ "--glyph-shift": shift } as React.CSSProperties}>
      <i className={s.carving} />
      <i className={s.light} />
    </div>
  );
}

/** One event's whole story, on the same stone it is carved on in the glade. */
export function EventStone({
  event,
  armamentOn = false,
  observationOn = false,
  onClose,
}: {
  event: PortfolioEvent;
  armamentOn?: boolean;
  observationOn?: boolean;
  onClose: () => void;
}) {
  const lessons = (event.takeaways ?? (event.takeaway ? [event.takeaway] : [])).filter((text) => text.trim()).map(lesson);
  const about = event.detail || event.summary;
  const facts = [
    ["Type", event.eventType],
    ["When", event.date],
    ["Where", event.location],
    ["Role", event.placement],
  ].filter(([, value]) => value?.trim());
  const haki = armamentOn ? "haki-armament-surface" : observationOn ? "haki-observation-surface" : "";

  return (
    <div className={`op-poneglyph-wrap ${s.stone}`} data-side="right">
      <PoneglyphGrassLayer seed={3} sideFace="right" layer="back" />
      <article data-side="right" className={`op-poneglyph-frame relative z-[2] ${haki}`}>
        <div className="op-poneglyph-bezel relative">
          <div className="op-poneglyph-core relative flex flex-col">
            <div aria-hidden="true" className="op-poneglyph-side" />
            <div aria-hidden="true" className="op-poneglyph-top" />
            <div className={`op-poneglyph-slab ${s.face}`}>
              <ArmamentShineOverlay active={armamentOn} variant="card" />
              <Script className={s.above} shift={2} />
              <Script className={s.left} shift={5} />
              <div className={s.tablet}>
                <div className={s.closeRail}>
                  <button type="button" onClick={onClose} aria-label="Close event details" className={`rubber-pill ${s.close}`}>
                    <X aria-hidden="true" />
                  </button>
                </div>
                <i aria-hidden="true" className={s.cipher} />
                <div className={s.words}>
                  <h2 id="event-stone-title">{event.title}</h2>
                  <dl className={s.facts}>
                    {facts.map(([name, value]) => (
                      <div key={name}>
                        <dt>{name}</dt>
                        <dd>{value.replaceAll(" · ", ", ")}</dd>
                      </div>
                    ))}
                  </dl>
                  {about && <p className={s.about}>{about}</p>}
                  <PictureStrip key={event.id} pictures={event.pictures ?? []} title={event.title} />
                  {lessons.length > 0 && (
                    <section className={s.lessons}>
                      <h3>{lessons.length > 1 ? "Key takeaways" : "Key takeaway"}</h3>
                      {lessons.length > 1 ? (
                        <ul>
                          {lessons.map((text, i) => (
                            <li key={i}>{text}</li>
                          ))}
                        </ul>
                      ) : (
                        <p>{lessons[0]}</p>
                      )}
                    </section>
                  )}
                </div>
              </div>
              <Script className={s.right} shift={9} />
              <Script className={s.below} shift={7} />
            </div>
          </div>
        </div>
      </article>
      <PoneglyphGrassLayer seed={3} sideFace="right" layer="front" />
    </div>
  );
}
