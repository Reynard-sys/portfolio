"use client";
import { useMemo, useState } from "react";
import Arena, { Match } from "./Arena";
import { roster, Trial } from "./bouts/roster";

/** Development only: open one bout from the address bar. ?lab=ring&skill=0.5&pilot=0.8&p=0&r=4&seed=x */
export default function Lab({ query }: { query: URLSearchParams }) {
  const [round, again] = useState(0);
  const n = (key: string, fallback: number) => Number(query.get(key) ?? fallback);
  const match = useMemo<Match>(() => ({
    trial: (query.get("lab")! in roster ? query.get("lab") : "blades") as Trial,
    player: n("p", 0), rival: n("r", 4), skill: n("skill", 0.5),
    temper: { bold: n("bold", 0.5), patient: n("patient", 0.5), sly: n("sly", 0.5) },
    seed: (query.get("seed") ?? "lab") + round, edge: [0, 0],
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [query, round]);
  return <Arena key={round} match={match} pilot={query.has("pilot") ? n("pilot", 0.5) : undefined} quit={() => again(round + 1)} quitLabel="Restart" done={() => again(round + 1)} />;
}
