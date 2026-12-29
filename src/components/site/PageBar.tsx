"use client";

import React, { useEffect, useState } from "react";
import { chapterProbe } from "@/components/portfolio/RubberScroll";
import { scrollToSection } from "@/components/portfolio/sakugaHelpers";
import { useSite } from "./SiteShell";

/**
 * Names the page and lists its sections. `sticky` keeps it under the masthead on
 * pages long enough to get lost in.
 */
export const PageBar = React.memo(function PageBar({
  title,
  sections,
  sticky = false,
}: {
  title: string;
  sections: { id: string; label: string }[];
  sticky?: boolean;
}) {
  const { gearMode } = useSite();
  const [current, setCurrent] = useState(sections[0]?.id);

  useEffect(() => {
    if (!sticky || !sections.length) return;
    let frame = 0;
    let measureRaf = 0;
    let cachedTops: Array<{ id: string; top: number }> = [];

    const measure = () => {
      const sy = window.scrollY;
      cachedTops = sections.map(({ id }) => {
        const el = document.getElementById(id);
        return {
          id,
          top: el ? el.getBoundingClientRect().top + sy : Number.POSITIVE_INFINITY,
        };
      });
    };

    const read = () => {
      frame = 0;
      const probe = window.scrollY + chapterProbe();
      let next = sections[0].id;
      for (const item of cachedTops) {
        if (item.top <= probe) next = item.id;
      }
      setCurrent(next);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };

    const scheduleMeasure = () => {
      if (document.documentElement.dataset.themeSwitching === "true") return;
      if (measureRaf) return;
      measureRaf = requestAnimationFrame(() => {
        measureRaf = 0;
        if (document.documentElement.dataset.themeSwitching === "true") return;
        measure();
        read();
      });
    };

    measure();
    read();

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleMeasure)
        : null;
    if (ro && document.body) ro.observe(document.body);

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(measureRaf);
      ro?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, [sections, sticky]);

  return (
    <div
      data-page-bar={sticky ? "sticky" : "static"}
      className={`z-30 border-b-[3px] border-border-ink bg-surface ${sticky ? "sticky top-[75px]" : "relative"}`}
    >
      <div className="mx-auto flex h-[53px] max-w-[1360px] items-center gap-2 px-4 sm:gap-6 sm:px-6 lg:px-8">
        <h1 className="shrink-0 font-wanted text-2xl font-normal tracking-[0.02em] text-ink sm:text-[28px]">{title}</h1>
        <nav aria-label="On this page" className="-mr-4 min-w-0 flex-1 overflow-x-auto pr-4 [scrollbar-width:none]">
          <ul className="ml-auto flex w-max gap-1">
            {sections.map(({ id, label }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-current={sticky && current === id ? "location" : undefined}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    window.history.replaceState(window.history.state, "", `#${id}`);
                    scrollToSection(id, gearMode);
                  }}
                  className="flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold max-[359px]:px-1 max-[359px]:text-[13px] whitespace-nowrap text-muted hover:text-ink aria-[current]:text-accent aria-[current]:underline aria-[current]:decoration-2 aria-[current]:underline-offset-[6px] sm:px-3 sm:text-[15px]"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
});
