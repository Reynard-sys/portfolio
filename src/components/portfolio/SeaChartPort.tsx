"use client";

import { memo } from "react";
import { Check } from "lucide-react";
import { ArmamentShineOverlay } from "./HakiEffects";
import { statusLabel, type Port } from "./seaChartRoute";
import styles from "./SeaChart.module.css";

export const islandImage = (port: Port, isDark: boolean) =>
  `/textures/scene-isle-${port.island}${isDark ? "-night" : ""}.webp`;

const DRUMS = ["drum-sync", "drum-sync-delay-1", "drum-sync-delay-2"];

/** Degrees round the day, with north in red. */
const CompassCard = () => (
  <svg viewBox="-50 -50 100 100" fill="none" stroke="currentColor" aria-hidden="true">
    <circle r="47" strokeWidth="1.5" />
    <circle r="44" strokeWidth="6" strokeDasharray="1.2 6.48" />
    <circle r="40" strokeWidth="1" />
    <path d="M47 0l7-3.5v7ZM-47 0l-7-3.5v7ZM0 47l-3.5 7h7Z" fill="currentColor" stroke="none" />
    <path d="M0-41l-6.5-17h13Z" fill="#b83522" stroke="none" />
  </svg>
);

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
          className={`manga-panel rubber-card gear-reactive-frame ${DRUMS[port.index % 3]} ${styles.card} ${haki}`}
        >
          <ArmamentShineOverlay active={armamentOn} />
          <span aria-hidden="true" className={styles.neatline} />
          <div className={styles.cardBody}>
            <p className={styles.date}>
              <CompassCard />
              <span>{port.month}</span>
              <strong>{port.day}</strong>
            </p>
            <div className="min-w-0">
              <h3 className="font-display text-[19px] leading-[1.22] font-bold tracking-[-0.015em] text-balance text-ink lg:text-[22px]">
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
        </article>
      </div>
    </li>
  );
});
