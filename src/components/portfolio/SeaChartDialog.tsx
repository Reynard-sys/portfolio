"use client";

import { memo, useLayoutEffect, useRef } from "react";
import { mediaUrl } from "@/lib/content/config";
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
  const portId = port?.id;

  // Native modality keeps focus inside and gives it back to the card on close.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !portId) return;
    const root = document.documentElement;
    const { overflow } = root.style;
    dialog.showModal();
    root.style.overflow = "hidden";
    return () => {
      dialog.close();
      root.style.overflow = overflow;
    };
    // By id, so a live preview can change the words without reopening it
  }, [portId]);

  const past = port ? isPast(port, today) || port.rsvpStatus === "Attended" : false;

  const takeaways = port?.keyTakeaways?.filter(line => line.trim()) ?? [];
  const agenda = port?.agenda?.filter(line => line.trim()) ?? [];
  const pictures = port?.pictures?.filter(picture => picture.path?.trim()) ?? [];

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
        <div key={port.id} className={styles.modalScrollSheet}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/voyage-scroll-top.png"
            alt=""
            aria-hidden="true"
            width={960}
            height={48}
            decoding="async"
            draggable={false}
            className={styles.scrollRod}
          />
          <div className={styles.modalScrollBody}>
            <button type="button" onClick={onClose} aria-label="Close" className={styles.close}>
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
            <div className={styles.scroll}>
              <div className={styles.banner}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={islandImage(port, isDark)} alt="" width={1120} height={1040} loading="lazy" decoding="async" draggable={false} />
              </div>

              <div className={styles.copy}>
                <h3
                  id="sea-chart-dialog-title"
                  className={styles.dialogTitle}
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
                  <a href={port.lumaUrl} target="_blank" rel="noopener noreferrer" className={styles.modalLink}>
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
                          loading="lazy" decoding="async" className="h-auto w-full rounded-xl border border-[#5a3a1e]/35" />
                        {caption?.trim() && <figcaption className={styles.modalCaption}>{caption}</figcaption>}
                      </figure>
                    ))}
                  </>
                ) : (
                  <>
                    {port.eventOverview?.trim() && (
                      <p className={styles.modalOverview}>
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
                  Sail to this event
                </button>
              </div>
            )}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/voyage-scroll-bottom.png"
            alt=""
            aria-hidden="true"
            width={960}
            height={48}
            decoding="async"
            draggable={false}
            className={styles.scrollRod}
          />
        </div>
      )}
    </dialog>
  );
});
