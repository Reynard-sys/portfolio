import Image from "next/image";
import Link from "next/link";
import { Gamepad2, Play, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./GrandLineArcade.module.css";

const games = [
  {
    id: "king",
    title: "King of the Seas",
    genre: "Open sea",
    detail: "Capture three forts and face Captain Reynard.",
    art: "/arcade/dawn.webp",
    scoreKey: "grand-line:sea-world",
    record: (score: number) => `฿${score}M bounty`,
  },
  {
    id: "escape",
    title: "The Great Escape",
    genre: "Action platformer",
    detail: "Explore the flooded prison, free your crew and sail out.",
    art: "/arcade/escape/breakout.webp",
    scoreKey: "arcade:escape:best",
    record: (seconds: number) =>
      `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} timed escape`,
  },
  {
    id: "davy",
    title: "Davy Back Fight",
    genre: "1v1 minigames",
    detail: "Duel a bot in eight games or wager your crew.",
    art: "/arcade/crew.webp",
    scoreKey: "arcade:davy:wins",
    record: (score: number) => `${score} event ${score === 1 ? "win" : "wins"}`,
  },
] as const;

export function GrandLineArcade() {
  const [scores, setScores] = useState<number[]>([]);
  useEffect(() => {
    function readScores() {
      try {
        setScores(games.map(({ scoreKey }) => Number(localStorage.getItem(scoreKey))));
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

  return (
    <section id="gl-arcade" aria-labelledby="arcade-title" className={styles.chapter}>
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className={styles.heading}>
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border-ink bg-surface px-3.5 py-1 font-mono text-xs font-extrabold text-accent">
            <Gamepad2 className="size-4 text-punch" /> BONUS CHAPTER
          </span>
          <h2
            id="arcade-title"
            tabIndex={-1}
            className="mt-3 font-display text-[36px] leading-[1.04] font-extrabold tracking-[-0.03em] text-ink sm:text-[52px]"
          >
            Grand Line Arcade
          </h2>
        </div>
        <div className={styles.spread}>
          {games.map((game, i) => (
            <Link
              prefetch={false}
              key={game.id}
              href={`/play/${game.id}`}
              onClick={(event) => {
                // Keep the launch point in history for the browser Back button.
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
                  window.history.replaceState(window.history.state, "", "#gl-arcade");
              }}
              aria-labelledby={`play-${game.id} name-${game.id}`}
              aria-describedby={`detail-${game.id}`}
              className={styles.panel}
              data-game={game.id}
            >
              <div className={styles.cover}>
                {game.id === "davy" ? (
                  [4, 0, 15].map((id) => (
                    <div key={id} className={styles.pirate}>
                      <Image
                        src={game.art}
                        alt=""
                        width={1100}
                        height={1100}
                        sizes="(max-width: 760px) 660px, 840px"
                        style={{
                          left: `-${(id % 4) * 100}%`,
                          top: `-${Math.floor(id / 4) * 100}%`,
                        }}
                      />
                    </div>
                  ))
                ) : (
                  <Image
                    src={game.art}
                    fill
                    alt=""
                    sizes="(max-width: 760px) 340px, (max-width: 1300px) 36vw, 460px"
                  />
                )}
                {scores[i] > 0 && (
                  <span className={styles.record}>
                    <Trophy size={14} />
                    <span>Best · </span>
                    {game.record(scores[i])}
                  </span>
                )}
              </div>
              <div className={styles.caption}>
                <div className={styles.genre}>{game.genre}</div>
                <h3 id={`name-${game.id}`}>{game.title}</h3>
                <p id={`detail-${game.id}`}>{game.detail}</p>
                <span id={`play-${game.id}`} className={styles.play}>
                  <Play size={15} fill="currentColor" />
                  Play
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
