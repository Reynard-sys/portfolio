"use client";

import { memo, useLayoutEffect, useRef } from "react";
import { X } from "lucide-react";
import { islandImage } from "./SeaChartPort";
import { isPast, statusLabel, type Port } from "./seaChartRoute";
import styles from "./SeaChart.module.css";

/** Splits "6:30 PM · Check-in" into its time and what happens then. */
const slot = (item: string) => {
  const at = item.indexOf(" · ");
  return at < 0 ? ["", item] : [item.slice(0, at), item.slice(at + 3)];
};

export const SeaChartDialog = memo(function SeaChartDialog({
  port,
  today,
  isDark,
  docked,
  onClose,
  onSail,
}: {
  port: Port | null;
  today: number;
  isDark: boolean;
  /** The ship is already here, so there is nowhere to sail. */
  docked: boolean;
  onClose: () => void;
  onSail: (port: Port, el: Element) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  // Native modality keeps focus inside and gives it back to the card on close.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !port) return;
    const root = document.documentElement;
    const { overflow } = root.style;
    dialog.showModal();
    root.style.overflow = "hidden";
    return () => {
      dialog.close();
      root.style.overflow = overflow;
    };
  }, [port]);

  const past = port ? isPast(port, today) || port.rsvpStatus === "Attended" : false;

  return (
    <dialog
      ref={ref}
      aria-labelledby="sea-chart-dialog-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={styles.dialog}
    >
      {port && (
        <div key={port.id} className={styles.sheet}>
          <button type="button" onClick={onClose} aria-label="Close" className={styles.close}>
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
          <div className={styles.scroll}>
            <div className={styles.banner}>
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
                    {port.month} {port.day}, {port.timeLabel}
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
                <div>
                  <dt>Organizer</dt>
                  <dd>{port.organizer.replace(" · ", ", ")}</dd>
                </div>
              </dl>

              {past ? (
                <>
                  <blockquote className={styles.insight}>
                    <p>{port.personalInsight}</p>
                    <footer>{port.highlightStat.replace(" · ", ", ")}</footer>
                  </blockquote>
                  <h4>Key takeaways</h4>
                  <ul className={styles.takeaways}>
                    {port.keyTakeaways.map((takeaway) => (
                      <li key={takeaway}>{takeaway}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <p className="mt-6 max-w-[65ch] text-[15px] leading-relaxed text-ink sm:text-base">
                    {port.eventOverview}
                  </p>
                  <h4>Schedule</h4>
                  <ol className={styles.schedule}>
                    {port.agenda.map((item) => {
                      const [time, what] = slot(item);
                      return (
                        <li key={item}>
                          <span>{time}</span>
                          <span>{what}</span>
                        </li>
                      );
                    })}
                  </ol>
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
      )}
    </dialog>
  );
});
