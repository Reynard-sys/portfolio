export interface ArcadeGame {
  id: string;
  title: string;
  genre: string;
  detail: string;
  art: string;
  /** Focal point of the artwork, 0 to 1 on each axis. */
  focus?: [number, number];
  /** Cells to cut from a 4 x 4 portrait sheet instead of using the whole image. */
  portraits?: readonly [number, number, number];
  scoreKey: string;
  record: (score: number) => string;
  accent: string;
}

export const ARCADE_GAMES: readonly ArcadeGame[] = [
  {
    id: "king",
    title: "King of the Seas",
    genre: "Naval action adventure",
    detail:
      "Pick your ship, sail through three seas, dodge and parry broadsides, break three Navy strongholds and take the crown.",
    art: "/images/arcade-posters/king.webp",
    focus: [0.97, 0.5],
    scoreKey: "grand-line:king-voyage",
    record: (score) => `฿${score}M bounty`,
    accent: "#D97706",
  },
  {
    id: "escape",
    title: "The Great Escape",
    genre: "Action platformer",
    detail:
      "Descend six prison levels to find Ace, then race the rising venom back to the surface.",
    art: "/images/arcade-posters/breakout.webp",
    focus: [0.94, 0.3],
    scoreKey: "arcade:escape:campaign-best",
    record: (seconds) =>
      `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} campaign`,
    accent: "#7C3AED",
  },
  {
    id: "davy",
    title: "Davy Back Fight",
    genre: "Thirty one-on-one duels",
    detail:
      "Fight rival pirates in thirty different duels, or stake your crew in a tournament against Goldjaw.",
    art: "/images/arcade-posters/crew.webp",
    portraits: [4, 0, 15],
    scoreKey: "arcade:davy:wins",
    record: (score) => `${score} ${score === 1 ? "win" : "wins"} in one run`,
    accent: "#D91B7A",
  },
];
