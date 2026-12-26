import type { Pen } from "../cel";
import type { Speaker } from "./tale";
import type { Ally } from "./allyArt";

type Face = Speaker | "laugh" | "tears";
type Motion = "rise" | "vault" | "rescue" | "pack" | "duel" | "deck";
const faces = {
  luffy: ["captain", 0],
  laugh: ["captain", 1],
  guard: ["watch", 0],
  tears: ["watch", 1],
  magellan: ["rivals", 0],
  hanny: ["rivals", 1],
  buggy: ["prisoners", 0],
  three: ["prisoners", 1],
  bon: ["friends", 0],
  iva: ["friends", 1],
  inazuma: ["crew", 0],
  jinbe: ["crew", 1],
} as const satisfies Record<Face, [string, number]>;
type Insert = "focus" | "cry" | "rage";
type Sheet = Insert | (typeof faces)[Face][0] | Motion;
const cast = new Map<Sheet, HTMLImageElement>();

// Start behind the title, after the gameplay sheets. No per-frame decoding
// or dependency on the pose currently being played in the live game.
export function loadCast() {
  if (!cast.size) {
    for (const name of [
      "focus",
      "captain",
      "vault",
      "watch",
      "prisoners",
      "friends",
      "rivals",
      "crew",
      "rise",
      "rescue",
      "pack",
      "duel",
      "deck",
      "cry",
      "rage",
    ] as const) {
      const image = new Image();
      image.decoding = "async";
      image.fetchPriority = name === "focus" || name === "watch" ? "auto" : "low";
      image.src = "/arcade/escape/story/cast/" + name + ".webp";
      cast.set(name, image);
    }
  }
  return cast;
}

function cel(c: Pen, sheet: Sheet, index: number, x: number, feet: number, size: number, dir: number) {
  const image = cast.get(sheet);
  if (!image?.naturalWidth) return;
  const side = image.naturalWidth / 4;
  c.save();
  c.translate(x, feet);
  c.scale(dir, 1);
  c.drawImage(image, (index % 4) * side, Math.floor(index / 4) * side, side, side, -size / 2, -size, size, size);
  c.restore();
}

// A row is rest, blink, open and wide. Close between syllables and land on a
// closed mouth on punctuation, on reveal and while waiting for input.
export function expression(t: number, text: string, shown: number, phase: number) {
  if ((t + phase) % 3.47 < 0.105) return 1;
  if (!shown || shown >= text.length) return 0;
  const chunk = text.slice(shown - (shown % 5), shown - (shown % 5) + 5);
  if (/[,.…?]/.test(chunk)) return 0;
  const cycle = Math.floor(shown / 5);
  if (cycle % 3 === 2) return 0;
  return /[!aAoO]/.test(chunk) || cycle % 4 === 1 ? 3 : 2;
}

export function portrait(c: Pen, who: Face, frame: number, x: number, bottom: number, size: number, dir = 1) {
  const [sheet, row] = faces[who];
  cel(c, sheet, row * 4 + frame, x, bottom, size, dir);
}

/** Eight-drawing close-ups with independent timing for holds and reactions. */
export function closeup(c: Pen, sheet: Insert, frame: number, x: number, bottom: number, size: number, dir = 1) {
  cel(c, sheet, frame, x, bottom, size, dir);
}

// Action sheets use a common ground line two pixels above each cell's edge.
export function action(c: Pen, sheet: Motion, frame: number, x: number, feet: number, size: number, dir = 1) {
  cel(c, sheet, frame, x, feet + size / 160, size, dir);
}

const crewRows = { Buggy: 0, "Mr. 3": 4, Inazuma: 8, Jinbe: 12 } as const;
export function onDeck(c: Pen, who: Ally, x: number, y: number, size: number, time: number, air = false) {
  if (who === "Bon Clay") return;
  const p = time % 2.6;
  if (who === "Ivankov") {
    action(c, "duel", air ? 10 : 8 + Math.round(1 - Math.cos(time * 3)), x, y, size * 1.14);
  } else {
    const cheer = air ? 3 : p < 0.45 ? Math.floor(p * 8) : p < 1.35 ? 3 : Math.max(0, 3 - Math.floor((p - 1.35) * 8));
    action(c, "deck", crewRows[who] + cheer, x, y, size * (who === "Jinbe" ? 1.14 : 1));
  }
}
