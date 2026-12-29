"use client";

import { memo } from "react";
import { Check } from "lucide-react";
import { ArmamentShineOverlay } from "./HakiEffects";
import { statusLabel, type Port } from "./seaChartRoute";
import styles from "./SeaChart.module.css";

export const islandImage = (port: Port, isDark: boolean) =>
  `/textures/scene-isle-${port.island}${isDark ? "-night" : ""}.webp`;

const DRUMS = ["drum-sync", "drum-sync-delay-1", "drum-sync-delay-2"];

export const SeaChartPort = memo(function SeaChartPort({
  port,
  past,
  nearby = true,
  today,
  isDark,
  armamentOn,
  observationOn,
  onSail,
  onOpen,
}: {
  port: Port;
  past: boolean;
  nearby?: boolean;
  today: number;
  isDark: boolean;
  armamentOn: boolean;
  observationOn: boolean;
  onSail: (port: Port, el: Element) => void;
  onOpen: (port: Port, card: Element) => void;
}) {
  const action = past && port.keyTakeaways?.length ? "Read takeaways" : "View details";
  const status = statusLabel(port, today);
  const haki = armamentOn
    ? `haki-armament-surface ${styles.forged}`
    : observationOn
      ? "haki-observation-surface"
      : "";

  return (
    <li className={styles.port} data-island={port.island} inert={!nearby}>
      <button
        type="button"
        onClick={(e) => onSail(port, e.currentTarget)}
        aria-label={`Sail to ${port.islandName}`}
        className={`g3-stack-item ${styles.island}`}
      >
        {nearby && (
          <span className={`sea-island-gear ${port.index % 2 ? "sea-island-gear-alt" : ""} ${styles.model}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/textures/scene-isle-${port.island}-surf.webp`}
              alt=""
              width={1120}
              height={1040}
              loading="eager"
              decoding="async"
              draggable={false}
              className={styles.surf}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={islandImage(port, isDark)}
              alt=""
              width={1120}
              height={1040}
              loading="eager"
              decoding="async"
              draggable={false}
            />
            <span className={styles.name}>{port.islandName}</span>
          </span>
        )}
      </button>

      <span data-dock="" aria-hidden="true" className={styles.dock} />

      <div className={`g3-stack-item ${styles.cardSlot}`}>
        {/* The whole card opens the details. The button is the keyboard and screen reader route. */}
        <article
          data-dominion=""
          onClick={(e) => onOpen(port, e.currentTarget)}
          className={`${armamentOn ? `manga-panel ${styles.card}` : styles.scrollCard} rubber-card gear-reactive-frame ${DRUMS[port.index % 3]} ${haki}`}
        >
          <ArmamentShineOverlay active={armamentOn} />
          {armamentOn ? (
            <>
              <div className={styles.cardBody}>
                <p className={styles.date}>
                  <span>{port.month}</span>
                  <strong>{port.day}</strong>
                </p>
                <div className="min-w-0">
                  <h3 className={`${styles.eventTitle} text-ink`}>
                    {port.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-normal font-medium text-muted lg:text-sm">
                    {port.multiDay && <>{port.dateLabel}<br /></>}
                    {port.timeLabel}
                    {port.location && <><br />{port.location.replace(" · ", ", ")}</>}
                  </p>
                </div>
              </div>
              {port.summary?.trim() && <p className={`gear-scalable-copy ${styles.summary}`}>{port.summary}</p>}
              <div className={styles.cardFoot}>
                <button
                  type="button"
                  aria-label={`${action}: ${port.title}`}
                  className={styles.open}
                >
                  {action}
                </button>
                <span className={past ? styles.attended : styles.status}>
                  {past && <Check aria-hidden="true" className="h-4 w-4" strokeWidth={3} />}
                  {status}
                </span>
              </div>
            </>
          ) : (
            <div className={styles.scrollShell}>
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
              <div className={styles.scrollBody}>
                <div className={styles.cardBody}>
                  <p className={`${styles.date} ${styles.scrollDate}`}>
                    <span>{port.month}</span>
                    <strong>{port.day}</strong>
                  </p>
                  <div className="min-w-0">
                    <h3 className={`${styles.eventTitle} ${styles.scrollTitle}`}>
                      {port.title}
                    </h3>
                    <p className={styles.scrollMeta}>
                      {port.multiDay && <>{port.dateLabel}<br /></>}
                      {port.timeLabel}
                      {port.location && <><br />{port.location.replace(" · ", ", ")}</>}
                    </p>
                  </div>
                </div>
                {port.summary?.trim() && (
                  <p className={`gear-scalable-copy ${styles.summary} ${styles.scrollSummary}`}>
                    {port.summary}
                  </p>
                )}
                <div className={styles.cardFoot}>
                  <button
                    type="button"
                    aria-label={`${action}: ${port.title}`}
                    className={`${styles.open} ${styles.scrollOpen}`}
                  >
                    {action}
                  </button>
                  <span className={past ? `${styles.attended} ${styles.scrollAttended}` : `${styles.status} ${styles.scrollStatus}`}>
                    {past && <Check aria-hidden="true" className="h-4 w-4" strokeWidth={3} />}
                    {status}
                  </span>
                </div>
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
        </article>
      </div>
    </li>
  );
});
