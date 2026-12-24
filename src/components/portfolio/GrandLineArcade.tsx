"use client";

import Image from "next/image";
import Link from "next/link";
import { Gamepad2, Play, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import {
  ArmamentShineOverlay,
  ObservationFutureSightOverlay,
} from "./HakiEffects";
import { RubberScrollReveal } from "./RubberScroll";
import { ViewportStageGuard } from "./ViewportStageGuard";
import {
  SunnyGameDockStage,
  type ArcadeGameItem,
} from "./SunnyGameDockStage";
import styles from "./GrandLineArcade.module.css";

const ARCADE_GAMES: readonly ArcadeGameItem[] = [
  {
    id: "king",
    channelNumber: "01",
    title: "King of the Seas",
    genre: "Open sea",
    bountyStamp: "OPEN SEA · NAVAL RPG",
    detail: "Capture three forts, recruit crew, and duel Captain Reynard on the open Grand Line.",
    art: "/arcade/dawn.webp",
    artMode: "king",
    scoreKey: "grand-line:sea-world",
    record: (score: number) => `฿${score}M bounty`,
    tags: ["3 Forts", "Boss Duel", "Daily Seed", "Wanted PNG"],
    accentHex: "#D97706",
    accentSoft: "#FDE68A",
    mangaKanji: "海賊王",
    shoutText: "SET SAIL!!",
  },
  {
    id: "escape",
    channelNumber: "02",
    title: "The Great Escape",
    genre: "Action platformer",
    bountyStamp: "ACTION PLATFORMER",
    detail: "Descend six prison levels to find Ace, then race the rising venom back to the surface.",
    art: "/arcade/escape/breakout.webp",
    artMode: "escape",
    scoreKey: "arcade:escape:campaign-best",
    record: (seconds: number) =>
      `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} campaign`,
    tags: ["7 Devil Fruits", "2 Acts", "Gamepad Ready", "6 Allies"],
    accentHex: "#7C3AED",
    accentSoft: "#DDD6FE",
    mangaKanji: "大脱獄",
    shoutText: "BREAK OUT!!",
  },
  {
    id: "davy",
    channelNumber: "03",
    title: "Davy Back Fight",
    genre: "1v1 minigames",
    bountyStamp: "1V1 TOURNAMENT",
    detail: "Duel a rival bot across eight rapid-fire minigames or wager your crew against Goldjaw.",
    art: "/arcade/crew.webp",
    artMode: "davy",
    scoreKey: "arcade:davy:wins",
    record: (score: number) => `${score} event ${score === 1 ? "win" : "wins"}`,
    tags: ["8 Minigames", "Crew Wager", "3 Difficulties", "1v1 Bot"],
    accentHex: "#D91B7A",
    accentSoft: "#FBCFE8",
    mangaKanji: "決闘!!",
    shoutText: "DAVY BACK!!",
  },
] as const;

export function GrandLineArcade({
  isDark = false,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
  onHoverReadout,
}: {
  isDark?: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
  onHoverReadout?: (text: string) => void;
}) {
  const [scores, setScores] = useState<number[]>(() =>
    ARCADE_GAMES.map(() => 0)
  );
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    function readScores() {
      try {
        setScores(
          ARCADE_GAMES.map(({ scoreKey }) => Number(localStorage.getItem(scoreKey)) || 0)
        );
      } catch {
        // Private browsing can disable local records.
      }
    }
    readScores();
    window.addEventListener("pageshow", readScores);
    window.addEventListener("storage", readScores);
    return () => {
      window.removeEventListener("pageshow", readScores);
      window.removeEventListener("storage", readScores);
    };
  }, []);

  const preserveArcadeHash = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      window.history.replaceState(window.history.state, "", "#gl-arcade");
    }
  };

  return (
    <section
      id="gl-arcade"
      aria-labelledby="arcade-title"
      className={`${styles.chapter} border-b-[3px] border-border-ink`}
      onMouseEnter={() =>
        onHoverReadout?.("OBSERVATION · SUNNY SOLDIER DOCK ARCADE")
      }
    >
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div className="mb-7 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1 font-mono text-xs font-extrabold ${
                  armamentOn
                    ? "border-[#FBBF24] bg-black/85 text-[#FDE047]"
                    : observationOn
                      ? "border-sky-400 bg-surface text-sky-600 dark:text-sky-300"
                      : "border-border-ink bg-surface text-accent"
                }`}
              >
                <Gamepad2 className="size-4 text-punch" />
                {armamentOn
                  ? "KOKA · SOLDIER DOCK ARCADE"
                  : "BONUS CHAPTER · SOLDIER DOCK 3D"}
              </span>
              <h2
                id="arcade-title"
                tabIndex={-1}
                className="mt-3 font-display text-[36px] leading-[1.04] font-extrabold tracking-[-0.03em] text-ink sm:text-[48px]"
              >
                Grand Line Arcade
              </h2>
            </div>

            <p className="gear-scalable-copy max-w-xl text-sm leading-relaxed text-muted sm:text-base">
              Three playable browser games built from scratch in TypeScript &amp;
              HTML5 Canvas—spin the Thousand Sunny Soldier Dock, fire{" "}
              <strong className="text-ink">Coup de Burst</strong> for a random
              pick, or jump straight into any title below.
            </p>
          </div>
        </RubberScrollReveal>

        {/* PRIMARY 3D THOUSAND SUNNY SOLDIER DOCK × ETERNAL LOG POSE SHOWCASE */}
        <div data-dominion="">
          <ViewportStageGuard
            isDark={isDark}
            label="Thousand Sunny Soldier Dock · Grand Line Arcade"
            sublabel="Spinning up playable Wanted-Poster game cartridges..."
            heightClassName="h-[640px] sm:h-[700px] lg:h-[740px]"
            accentHex="#D97706"
          >
            <SunnyGameDockStage
              games={ARCADE_GAMES}
              scores={scores}
              isDark={isDark}
              selectedIndex={activeIndex}
              onActiveIndexChange={setActiveIndex}
              onHoverReadout={onHoverReadout}
            />
          </ViewportStageGuard>
        </div>

        {/* COMPACT QUICK-LAUNCH CARTRIDGE STRIP (1-CLICK ACCESS + LIVE RECORDS) */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {ARCADE_GAMES.map((game, i) => {
            const isSelected = i === activeIndex;
            const bestScore = scores[i] ?? 0;

            return (
              <div
                key={game.id}
                data-dominion=""
                onMouseEnter={() => setActiveIndex(i)}
                className={`gear-reactive-frame relative flex items-center gap-3.5 overflow-hidden rounded-2xl border-[2.5px] p-3 transition ${
                  armamentOn
                    ? "haki-armament-surface border-[#FBBF24]"
                    : observationOn
                      ? "haki-observation-surface border-sky-400"
                      : isSelected
                        ? "border-border-ink bg-surface shadow-[5px_5px_0_var(--color-shadow-cel)]"
                        : "border-border-ink/70 bg-surface/85 shadow-[3px_3px_0_var(--color-shadow-cel)] hover:border-border-ink hover:bg-surface"
                }`}
              >
                <ArmamentShineOverlay active={armamentOn} variant="card" />
                <ObservationFutureSightOverlay
                  active={observationOn && !armamentOn}
                  burstKey={obsBurstKey}
                />

                {/* Compact Cover Thumbnail */}
                <button
                  type="button"
                  onClick={() => setActiveIndex(i)}
                  aria-label={`Focus ${game.title} on 3D Soldier Dock`}
                  className="relative h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 border-border-ink bg-[#0C1936]"
                >
                  {game.artMode === "davy" ? (
                    <div className="flex h-full w-full items-center justify-center bg-[#180F30]">
                      {[4, 0, 15].map((pid) => (
                        <div
                          key={pid}
                          className="relative h-full w-1/2 shrink-0 -skew-x-6 overflow-hidden border-x border-[#180F30]"
                        >
                          <Image
                            src={game.art}
                            alt=""
                            width={400}
                            height={400}
                            className="absolute max-w-none"
                            style={{
                              width: "400%",
                              height: "400%",
                              left: `-${(pid % 4) * 100}%`,
                              top: `-${Math.floor(pid / 4) * 100}%`,
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Image
                      src={game.art}
                      fill
                      alt=""
                      sizes="96px"
                      className="object-cover"
                      style={{
                        objectPosition:
                          game.artMode === "escape" ? "left top" : "80% 40%",
                      }}
                    />
                  )}
                </button>

                <div className="relative z-10 min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: game.accentHex }}
                    />
                    <span
                      className={`truncate font-mono text-[10px] font-extrabold uppercase tracking-wider ${
                        armamentOn ? "text-[#FDE047]" : "text-accent"
                      }`}
                    >
                      #{game.channelNumber} · {game.genre}
                    </span>
                  </div>

                  <h3
                    id={`name-${game.id}`}
                    className={`mt-0.5 truncate font-display text-sm font-extrabold ${
                      armamentOn ? "text-white" : "text-ink"
                    }`}
                  >
                    {game.title}
                  </h3>

                  {bestScore > 0 ? (
                    <p
                      className={`mt-0.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold ${
                        armamentOn ? "text-amber-300" : "text-muted"
                      }`}
                    >
                      <Trophy className="h-3 w-3 text-amber-500" />
                      <span>Best · {game.record(bestScore)}</span>
                    </p>
                  ) : (
                    <p
                      id={`detail-${game.id}`}
                      className={`mt-0.5 truncate text-xs ${
                        armamentOn ? "text-white/75" : "text-muted"
                      }`}
                    >
                      {game.tags.slice(0, 2).join(" · ")}
                    </p>
                  )}
                </div>

                <Link
                  prefetch={false}
                  href={`/play/${game.id}`}
                  onClick={preserveArcadeHash}
                  aria-labelledby={`play-${game.id} name-${game.id}`}
                  data-game={game.id}
                  className="rubber-pill relative z-10 inline-flex shrink-0 items-center gap-1 rounded-xl border-2 border-border-ink bg-accent px-3 py-2 font-display text-xs font-extrabold text-on-accent shadow-[2px_3px_0_var(--color-shadow-cel)] hover:-translate-y-0.5"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span id={`play-${game.id}`}>Play</span>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
