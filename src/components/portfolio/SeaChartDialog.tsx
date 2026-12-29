"use client";

import { memo, useRef } from "react";
import { mediaUrl } from "@/lib/content/config";
import { X } from "lucide-react";
import { islandImage } from "./SeaChartPort";
import { isPast, statusLabel, type Port } from "./seaChartRoute";
import { useModal } from "./useModal";
import styles from "./SeaChart.module.css";

/** Splits "6:30 PM · Check-in" into its time and what happens then. */
const slot = (item: string) => {
  const at = item.indexOf(" · ");
  return at < 0 ? ["", item] : [item.slice(0, at), item.slice(at + 3)];
};

export const SeaChartDialog = memo(function SeaChartDialog({
  port,
  from,
  today,
  isDark,
  docked,
  onClose,
  onSail,
}: {
  port: Port;
  /** Its island on the chart, which comes forward into the banner. */
  from?: Element | null;
  today: number;
  isDark: boolean;
  /** The ship is already here, so there is nowhere to sail. */
  docked: boolean;
  onClose: () => void;
  onSail: (port: Port, el: Element) => void;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const { dialogRef, close, dialogProps } = useModal(onClose, {
    paper: sheetRef,
    from,
    stays: true,
    match: "img",
    first: { clipPath: "circle(110px at 50% 118px)" },
    last: { clipPath: "circle(1100px at 50% 118px)" },
    otherwise: [
      { transform: "translateY(60px)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    duration: 620,
  });

  const past = isPast(port, today) || port.rsvpStatus === "Attended";

  const takeaways = port.keyTakeaways?.filter(line => line.trim()) ?? [];
  const agenda = port.agenda?.filter(line => line.trim()) ?? [];
  const pictures = port.pictures?.filter(picture => picture.path?.trim()) ?? [];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="sea-chart-dialog-title"
      {...dialogProps}
      className={styles.dialog}
    >
      <div ref={sheetRef} className={`op-heat ${styles.sheet}`}>
        <span aria-hidden="true" className={styles.neatline} />
        <button type="button" onClick={close} aria-label="Close" className={styles.close}>
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
        <div className={styles.scroll}>
          <div className={styles.banner}>
            {/* The course sailed to get there */}
            <svg viewBox="0 0 640 236" preserveAspectRatio="none" aria-hidden="true" className={styles.course}>
              <path d="M-6 62C96 20 150 96 236 150" vectorEffect="non-scaling-stroke" />
            </svg>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={islandImage(port, isDark)} alt="" width={1120} height={1040} loading="lazy" decoding="async" draggable={false} />
            <span className={styles.name}>{port.islandName}</span>
          </div>

          <div className={styles.copy}>
            <h3
              id="sea-chart-dialog-title"
              className="font-display text-2xl leading-[1.15] font-bold tracking-[-0.02em] text-balance text-ink sm:text-[32px]"
            >
              {port.title}
            </h3>
            <dl className={styles.facts}>
              <div>
                <dt>When</dt>
                <dd>
                  {port.year ? port.dateLabel : [port.month, port.day].filter(Boolean).join(" ")}
                  {port.year && !port.dateLabel.includes(port.year) && `, ${port.year}`}
                  {port.timeLabel && `, ${port.timeLabel}`}
                </dd>
              </div>
              <div>
                <dt>Where</dt>
                <dd>{port.location.replace(" · ", ", ")}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{statusLabel(port, today)}</dd>
              </div>
              {port.organizer?.trim() && (
                <div>
                  <dt>Organizer</dt>
                  <dd>{port.organizer.replace(" · ", ", ")}</dd>
                </div>
              )}
            </dl>
            {port.lumaUrl?.trim() && (
              <a href={port.lumaUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block font-semibold text-accent underline">
                View on Luma
              </a>
            )}

            {past ? (
              <>
                {(port.personalInsight?.trim() || port.highlightStat?.trim()) && (
                  <blockquote className={styles.insight}>
                    {port.personalInsight?.trim() && <p>{port.personalInsight}</p>}
                    {port.highlightStat?.trim() && <footer>{port.highlightStat.replace(" · ", ", ")}</footer>}
                  </blockquote>
                )}
                {takeaways.length > 0 && (
                  <>
                    <h4>Key takeaways</h4>
                    <ul className={styles.takeaways}>
                      {takeaways.map((takeaway, index) => <li key={index}>{takeaway}</li>)}
                    </ul>
                  </>
                )}
                {pictures.map(({ path, width, height, caption }) => (
                  <figure key={path} className="mt-6">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mediaUrl(path)} width={width} height={height} alt={caption || port.title}
                      loading="lazy" decoding="async" className="h-auto w-full rounded-xl" />
                    {caption?.trim() && <figcaption className="mt-2 text-sm text-muted">{caption}</figcaption>}
                  </figure>
                ))}
              </>
            ) : (
              <>
                {port.eventOverview?.trim() && (
                  <p className="mt-6 max-w-[65ch] text-[15px] leading-relaxed whitespace-pre-line text-ink sm:text-base">
                    {port.eventOverview}
                  </p>
                )}
                {agenda.length > 0 && (
                  <>
                    <h4>Schedule</h4>
                    <ol className={styles.schedule}>
                      {agenda.map((item, index) => {
                        const [time, what] = slot(item);
                        return (
                          <li key={index}>
                            {time && <span>{time}</span>}
                            <span>{what}</span>
                          </li>
                        );
                      })}
                    </ol>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        {!docked && (
          <div className={styles.actions}>
            <button type="button" onClick={(e) => onSail(port, e.currentTarget)} className={`rubber-pill ${styles.sail}`}>
              Sail to {port.islandName}
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
});
