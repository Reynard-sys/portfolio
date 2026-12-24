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
  today,
  isDark,
  armamentOn,
  observationOn,
  onSail,
  onOpen,
}: {
  port: Port;
  past: boolean;
  today: number;
  isDark: boolean;
  armamentOn: boolean;
  observationOn: boolean;
  onSail: (port: Port, el: Element) => void;
  onOpen: (port: Port, card: Element) => void;
}) {
  const status = statusLabel(port, today);
  const haki = armamentOn
    ? `haki-armament-surface ${styles.forged}`
    : observationOn
      ? "haki-observation-surface"
      : "";

  return (
    <li className={styles.port} data-island={port.island}>
      <button
        type="button"
        onClick={(e) => onSail(port, e.currentTarget)}
        aria-label={`Sail to ${port.islandName}`}
        className={`g3-stack-item ${styles.island}`}
      >
        <span className={`sea-island-gear ${port.index % 2 ? "sea-island-gear-alt" : ""} ${styles.model}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/textures/scene-isle-${port.island}-surf.webp`}
            alt=""
            width={1120}
            height={1040}
            loading="lazy"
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
            loading="lazy"
            decoding="async"
            draggable={false}
          />
          <span className={styles.name}>{port.islandName}</span>
        </span>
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
          <div className={styles.cardBody}>
            <p className={styles.date}>
              <span>{port.month}</span>
              <strong>{port.day}</strong>
            </p>
            <div className="min-w-0">
              <h3 className="font-display text-[19px] leading-[1.22] font-bold tracking-[-0.015em] text-balance text-ink lg:text-[22px]">
                {port.title}
              </h3>
              <p className="mt-1.5 text-[13px] leading-normal font-medium text-muted lg:text-sm">
                {port.timeLabel}
                <br />
                {port.location.replace(" · ", ", ")}
              </p>
            </div>
          </div>
          <p className={`gear-scalable-copy ${styles.summary}`}>{port.summary}</p>
          {observationOn && (
            <p className={styles.xray}>
              {port.coords.replace(" · ", ", ")}. Synced from{" "}
              {port.source === "luma" ? "Luma" : "Google Calendar"}.
            </p>
          )}
          <div className={styles.cardFoot}>
            <button
              type="button"
              aria-label={`${past ? "Read takeaways" : "View details"}: ${port.title}`}
              className={styles.open}
            >
              {past ? "Read takeaways" : "View details"}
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
