"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Play, Shuffle } from "lucide-react";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { ARCADE_GAMES, type ArcadeGame } from "./arcadeGames";
import { WanoArcadeStage } from "./WanoArcadeStage";
import type { WanoArcadeHandle } from "./wanoArcadeScene";

const COUNT = ARCADE_GAMES.length;
const NO_SCORES = ARCADE_GAMES.map(() => 0);

const ROUND_BUTTON =
  "rubber-pill grid size-12 shrink-0 cursor-pointer place-items-center rounded-xl border-[2.5px] border-[#3a0f0a] bg-[#fff2d6] text-[#3a0f0a] shadow-[0_10px_14px_-7px_rgba(40,10,6,0.75)] hover:bg-[#ffdf9c]";

/** Leaving a game with the browser's back button should land here again. */
function markReturnPoint() {
  window.history.replaceState(window.history.state, "", "#gl-arcade");
}

const ArcadeGameDossier = memo(function ArcadeGameDossier({
  game,
  active,
  score,
}: {
  game: ArcadeGame;
  active: boolean;
  score: number;
}) {
  return (
    <div
      aria-hidden={!active}
      data-active={active || undefined}
      className="wano-dossier col-start-1 row-start-1 max-w-[44ch] lg:max-w-[37ch]"
    >
      <h3 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px] landscape-phone:text-xl">
        {game.title}
      </h3>
      <p className="mt-1 text-[15px] leading-relaxed font-medium text-ink lg:mt-2 lg:text-base landscape-phone:mt-0.5 landscape-phone:text-sm landscape-phone:leading-snug">
        {game.detail}
      </p>
      {score > 0 && (
        <p className="mt-1 text-sm font-bold text-accent tabular-nums lg:mt-2">
          Your best: {game.record(score)}
        </p>
      )}
    </div>
  );
});

export function GrandLineArcade({
  isDark = false,
  titleAs: Title = "h2",
  onHoverReadout,
}: {
  titleAs?: "h1" | "h2";
  isDark?: boolean;
  onHoverReadout?: (text: string) => void;
}) {
  const router = useRouter();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<WanoArcadeHandle | null>(null);
  const [scores, setScores] = useState<readonly number[]>(NO_SCORES);
  const [index, setIndex] = useState(0);
  const [has3D, setHas3D] = useState(true);
  const game = ARCADE_GAMES[index];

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

  const step = useCallback(
    (dir: 1 | -1) => {
      if (stageRef.current && has3D) stageRef.current.step(dir);
      else setIndex((i) => (i + dir + COUNT) % COUNT);
    },
    [has3D]
  );
  const shuffle = useCallback(() => {
    if (stageRef.current && has3D) stageRef.current.shuffle();
    else setIndex((i) => (i + 1 + Math.floor(Math.random() * (COUNT - 1))) % COUNT);
  }, [has3D]);
  const launch = useCallback(
    (picked: ArcadeGame) => {
      markReturnPoint();
      router.push(`/play/${picked.id}`);
    },
    [router]
  );

  return (
    <section
      id="gl-arcade"
      aria-labelledby="arcade-title"
      className="wano-arcade relative isolate flex min-h-[max(640px,calc(100svh-75px-var(--tabbar)))] scroll-mt-[75px] overflow-hidden border-b-[3px] border-border-ink lg:min-h-[max(660px,calc(100svh-75px-var(--tabbar)))] landscape-phone:min-h-[max(290px,calc(100svh-75px-var(--tabbar)))]"
      onMouseEnter={() => onHoverReadout?.("OBSERVATION · GRAND LINE ARCADE")}
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
      }}
    >
      <WanoArcadeStage
        games={ARCADE_GAMES}
        scores={scores}
        index={index}
        isDark={isDark}
        frameRef={frameRef}
        handleRef={stageRef}
        onIndex={setIndex}
        onLaunch={launch}
        onSupport={setHas3D}
      />

      <div className="voyage-content pointer-events-none relative z-10 mx-auto flex w-full max-w-[1360px] flex-col px-4 pt-7 pb-7 sm:px-6 lg:flex-row lg:gap-6 lg:px-8 lg:py-6 landscape-phone:flex-row landscape-phone:gap-4 landscape-phone:py-3">
        <div className="contents lg:flex lg:w-[33%] lg:shrink-0 lg:flex-col lg:justify-center landscape-phone:flex landscape-phone:w-[43%] landscape-phone:shrink-0 landscape-phone:flex-col landscape-phone:justify-center">
          <div data-side="top" className="wano-mist order-1">
            <Title
              id="arcade-title"
              tabIndex={-1}
              className="font-wanted text-[30px] leading-[1.08] font-extrabold tracking-[0.02em] text-balance text-ink outline-none sm:text-[42px] lg:text-[clamp(38px,3.8vw,56px)] landscape-phone:text-[clamp(22px,3.1vw,28px)]"
            >
              Grand Line Arcade
            </Title>
            <p className="gear-scalable-copy mt-2 max-w-[38ch] text-[15px] leading-relaxed font-medium text-ink sm:text-base lg:mt-4 lg:text-lg landscape-phone:mt-1 landscape-phone:text-sm landscape-phone:leading-snug">
              Three browser games I built from scratch in TypeScript and Canvas.
            </p>
          </div>

          <div className="wano-mist order-3 lg:mt-10 landscape-phone:mt-3">
            {/* Every game shares one grid cell, so switching never moves the page */}
            <div className="grid">
              {ARCADE_GAMES.map((g, i) => (
                <ArcadeGameDossier key={g.id} game={g} active={i === index} score={scores[i] ?? 0} />
              ))}
            </div>
            <p aria-live="polite" className="sr-only">
              {`${game.title}, game ${index + 1} of ${COUNT}`}
            </p>

            <div data-clear-corner="" className="pointer-events-auto mt-4 flex w-full items-center gap-2.5 sm:w-fit lg:mt-6 landscape-phone:mt-3">
              <Link
                prefetch={false}
                href={`/play/${game.id}`}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) markReturnPoint();
                }}
                aria-label={`Play ${game.title}`}
                data-game={game.id}
                className="rubber-pill inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border-[2.5px] border-[#3a0f0a] bg-[#b0281c] px-8 font-display text-base font-extrabold text-[#fff2d6] shadow-[inset_0_2px_0_rgba(255,205,170,0.45),0_12px_16px_-8px_rgba(40,10,6,0.8)] hover:bg-[#c4402a] sm:flex-none"
              >
                <Play className="size-4 fill-current" />
                Play
              </Link>
              <button type="button" onClick={() => step(-1)} aria-label="Previous game" className={ROUND_BUTTON}>
                <ChevronLeft className="size-5" />
              </button>
              <button type="button" onClick={() => step(1)} aria-label="Next game" className={ROUND_BUTTON}>
                <ChevronRight className="size-5" />
              </button>
              <button
                type="button"
                onClick={shuffle}
                aria-label="Pick a random game"
                title="Pick a random game"
                className={ROUND_BUTTON}
              >
                <Shuffle className="size-[18px]" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={frameRef}
          className="relative order-2 my-3 min-h-[250px] flex-1 lg:order-none lg:my-0 landscape-phone:my-0 landscape-phone:min-h-0"
        >
          {!has3D && (
            <div className="absolute inset-0 grid place-items-center">
              <div className="relative h-full max-h-[460px] w-full max-w-[420px] overflow-hidden rounded-xl border-[3px] border-border-ink shadow-[0_22px_30px_-14px_rgba(40,10,6,0.8)]">
                <Image
                  src={game.art}
                  fill
                  alt=""
                  sizes="420px"
                  loading="lazy"
                  decoding="async"
                  className="object-cover object-[80%_30%]"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
