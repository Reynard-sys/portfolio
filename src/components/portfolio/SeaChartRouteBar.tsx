"use client";

import { useWording } from "@/lib/content/wording";
import { forwardRef, memo, useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { prepareCoupDeBurst } from "./CoupDeBurst";
import { isPast, type Port } from "./seaChartRoute";
import styles from "./SeaChart.module.css";

interface Props {
  ports: Port[];
  docked: number;
  next: number;
  day: number;
  todayRoute: number;
  today: number;
  headingId: string;
  full: boolean;
  onSwitch?: () => void;
  onSail: (port: Port, el: Element) => void;
}

/** Title, position and the stops. `--route` is written every frame by the chart. */
export const SeaChartRouteBar = memo(forwardRef<HTMLDivElement, Props>(function SeaChartRouteBar({
  ports, docked, next, day, todayRoute, today, headingId, full, onSwitch, onSail,
}, ref) {
  const words = useWording("voyage");
  const routeRef = useRef<HTMLElement>(null);
  const yearsRef = useRef<HTMLElement>(null);
  const near = docked >= 0 ? docked : next;
  // At sea it is still the year of the port just left
  const year = ports[docked >= 0 ? docked : Math.max(0, next - 1)].year;
  const years = useMemo(() => {
    const first = new Map<string, Port>();
    for (const port of ports) if (port.year && !first.has(port.year)) first.set(port.year, port);
    return [...first.values()];
  }, [ports]);

  const previous = useRef(-Infinity);
  useLayoutEffect(() => {
    const route = routeRef.current;
    if (!route) return;
    const stop = route.scrollWidth / ports.length;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const jump = Math.abs(previous.current - near) > 2;
    previous.current = near;
    route.scrollTo({
      left: stop * (near + 0.5) - route.clientWidth / 2,
      behavior: calm || jump ? "instant" : "smooth",
    });
  }, [near, ports.length]);

  useLayoutEffect(() => {
    const nav = yearsRef.current;
    const button = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && button) nav.scrollLeft = button.offsetLeft + (button.offsetWidth - nav.clientWidth) / 2;
  }, [year, full]);

  const stops = useMemo(() => ports.map(port => (
    <li key={port.id}>
      <button
        type="button"
        onClick={(e) => onSail(port, e.currentTarget)}
        aria-current={docked === port.index ? "step" : undefined}
        aria-label={`Sail to ${port.islandName}, ${port.dateLabel}, ${port.timeLabel}, ${port.title}`}
        data-past={isPast(port, today) || undefined}
        className={styles.stop}
      >
        {port.month} {port.day}
      </button>
    </li>
  )), [ports, onSail, docked, today]);

  const todayStop = todayRoute * (ports.length - 1);
  const between = Math.abs(todayStop - Math.round(todayStop)) > 0.32;
  return (
    <div ref={ref} data-dominion="" className={`gear-reactive-frame power-frame ${styles.bar}`} style={{ "--stops": ports.length } as CSSProperties}>
      {onSwitch && (
        <div className={styles.controls}>
          <div className={styles.switcher} role="group" aria-label="Voyage"
            onPointerEnter={prepareCoupDeBurst} onFocus={prepareCoupDeBurst}>
            <button type="button" data-voyage-switch={full || undefined} aria-pressed={!full} onClick={full ? onSwitch : undefined}>Current</button>
            <button type="button" data-voyage-switch={!full || undefined} aria-pressed={full} onClick={!full ? onSwitch : undefined}>Full voyage</button>
          </div>
          {full && years.length > 1 && (
            <nav ref={yearsRef} aria-label="Sail to year" className={styles.years}>
              {years.map(port => (
                <button key={port.year} type="button" aria-current={year === port.year ? "date" : undefined}
                  onClick={e => onSail(port, e.currentTarget)}>{port.year}</button>
              ))}
            </nav>
          )}
        </div>
      )}
      <div className={styles.heading}>
        <h2 id={headingId} className="font-display text-[17px] leading-tight font-extrabold tracking-[-0.015em] text-ink lg:text-[21px]">
          {words.heading}
        </h2>
        <p className="h-[18px] min-w-0 truncate text-[13px] leading-[18px] font-medium text-muted lg:h-[20px] lg:text-sm lg:leading-[20px]">
          {docked >= 0
            ? `Docked at ${ports[docked].islandName}`
            : `Day ${day}, bound for ${ports[next].islandName}`}
        </p>
      </div>
      <nav ref={routeRef} aria-label="Ports on this voyage" className={styles.route}>
        <div className={styles.stops}>
          <span aria-hidden="true" className={styles.track}>
            <span className={styles.wake} />
            <span className={styles.today} style={{ left: `${todayRoute * 100}%` }}>
              {between && ports.length <= 6 && <span>Today</span>}
            </span>
            <span className={styles.vessel} />
          </span>
          <ol style={{ gridTemplateColumns: `repeat(${ports.length}, minmax(0, 1fr))` }}>
            {stops}
          </ol>
        </div>
      </nav>
    </div>
  );
}));
