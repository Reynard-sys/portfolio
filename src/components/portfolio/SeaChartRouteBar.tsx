"use client";

import { forwardRef, memo, useEffect, useRef, type CSSProperties } from "react";
import type { Port } from "./seaChartRoute";
import styles from "./SeaChart.module.css";

/** Title, position and the stops. `--route` is written every frame by the chart. */
export const SeaChartRouteBar = memo(
  forwardRef<
  HTMLDivElement,
  {
    ports: Port[];
    docked: number;
    next: number;
    day: number;
    todayRoute: number;
    today: number;
    headingId: string;
    onSail: (port: Port, el: Element) => void;
  }
>(function SeaChartRouteBar({ ports, docked, next, day, todayRoute, today, headingId, onSail }, ref) {
  const routeRef = useRef<HTMLElement | null>(null);
  const near = docked >= 0 ? docked : next;
  useEffect(() => {
    const route = routeRef.current;
    if (!route || route.scrollWidth <= route.clientWidth) return;
    const stop = route.scrollWidth / ports.length;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    route.scrollTo({ left: stop * (near + 0.5) - route.clientWidth / 2, behavior: calm ? "auto" : "smooth" });
  }, [near, ports.length]);

  return (
    <div ref={ref} data-dominion="" className={`gear-reactive-frame power-frame ${styles.bar}`} style={{ "--stops": ports.length } as CSSProperties}>
      <div className={styles.heading}>
        <h2 id={headingId} className="font-display text-[17px] leading-tight font-extrabold tracking-[-0.015em] text-ink lg:text-[21px]">
          Voyage Sea Chart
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
            {/* No room for the word once the dates sit close together */}
            {ports.length <= 6 && <span>Today</span>}
            </span>
            <span className={styles.vessel} />
          </span>
          <ol style={{ gridTemplateColumns: `repeat(${ports.length}, minmax(0, 1fr))` }}>
            {ports.map((port) => (
              <li key={port.id}>
                <button
                  type="button"
                  onClick={(e) => onSail(port, e.currentTarget)}
                  aria-current={docked === port.index ? "step" : undefined}
                  aria-label={`Sail to ${port.islandName}, ${port.month} ${port.day}`}
                  data-past={port.dayNumber < today || undefined}
                  className={styles.stop}
                >
                  {port.month} {port.day}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </nav>
    </div>
  );
})
);
