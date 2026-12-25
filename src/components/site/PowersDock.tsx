"use client";

import { Cloud, Flame } from "lucide-react";
import { usePathname } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import { PORTFOLIO_GEARS } from "@/components/portfolio/portfolioData";
import { GEAR_EFFECT, HAKI, PANEL_ID, type PowersProps } from "./PowersMenu";

/**
 * Powers within reach on every page, next to the full menu in the header. With room in the
 * right margin it is a dock with one button per power; otherwise a button that opens the menu.
 */
export const PowersDock = React.memo(function PowersDock({
  gearMode,
  onSelectGear,
  activeHaki,
  onSelectHaki,
  companionEnabled,
  onToggleCompanion,
}: PowersProps) {
  const pathname = usePathname();
  const pill = useRef<HTMLButtonElement>(null);
  const [aside, setAside] = useState(false);
  const gear = PORTFOLIO_GEARS.find((g) => g.level === gearMode);
  const haki = HAKI.find((h) => h.id === activeHaki);
  const PillIcon = haki?.icon ?? Flame;

  // The corner belongs to the Log Pose's globes, or any controls marked for it, while they are there
  useEffect(() => {
    const claims = document.querySelectorAll("#gl-logpose, [data-clear-corner]");
    setAside(false);
    if (!claims.length) return;
    const there = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) there.add(target);
          else there.delete(target);
        }
        setAside(there.size > 0);
      },
      { rootMargin: "-82% 0px -8% 0px" }
    );
    claims.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  return (
    <>
      <aside aria-label="Powers" className="powers-dock">
        <div role="group" aria-labelledby="dock-gears">
          <h2 id="dock-gears">Gears</h2>
          {PORTFOLIO_GEARS.map((g) => {
            const on = g.level === gearMode;
            const name = g.level ? `Gear ${g.level}` : "Base";
            return (
              <button
                key={g.level}
                type="button"
                aria-pressed={on}
                aria-label={`${name}, ${GEAR_EFFECT[g.level].toLowerCase()}`}
                onClick={(event) => onSelectGear(g.level, event.currentTarget)}
                style={on ? { backgroundColor: g.accentHex, color: "#fff" } : undefined}
              >
                <b>{g.level ? `G${g.level}` : "Base"}</b>
                <span>
                  <strong>{name}</strong>
                  {GEAR_EFFECT[g.level]}
                </span>
              </button>
            );
          })}
        </div>
        <div role="group" aria-labelledby="dock-haki">
          <h2 id="dock-haki">Haki</h2>
          {HAKI.map(({ id, label, effect, icon: Icon, on }) => {
            const checked = activeHaki === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={checked}
                aria-label={`${label} Haki, ${effect.toLowerCase()}`}
                // The keyboard has no pointer for the pulse to start from
                onClick={(event) =>
                  onSelectHaki(checked ? null : id, event.detail || id === "conqueror" ? event.currentTarget : null)
                }
                className={checked ? on : undefined}
              >
                <Icon aria-hidden="true" />
                <span>
                  <strong>{label}</strong>
                  {effect}
                </span>
              </button>
            );
          })}
        </div>
        <div>
          <button
            type="button"
            role="switch"
            aria-checked={companionEnabled}
            aria-label="Play as Luffy"
            onClick={onToggleCompanion}
            className={companionEnabled ? "bg-accent text-on-accent" : undefined}
          >
            <Cloud aria-hidden="true" />
            <span>
              <strong>Play as Luffy</strong>
              {companionEnabled ? "On, tap to stop" : "Run across the page"}
            </span>
          </button>
        </div>
      </aside>

      <button
        ref={pill}
        type="button"
        popoverTarget={PANEL_ID}
        onClick={() => {
          const panel = document.getElementById(PANEL_ID);
          if (panel) panel.dataset.from = "dock";
        }}
        data-aside={aside || companionEnabled || undefined}
        className="powers-pill"
        style={gearMode && gear ? { backgroundColor: gear.accentHex, color: "#fff" } : undefined}
      >
        <PillIcon className={`size-5 ${gearMode || haki ? "" : "text-punch"}`} aria-hidden="true" />
        {gearMode ? `Gear ${gearMode}` : (haki?.label ?? "Powers")}
      </button>
    </>
  );
});
