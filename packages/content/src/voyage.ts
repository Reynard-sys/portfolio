import type { PublishedEvent, SeaIsland } from "./types";

export interface ShipPosition {
  leg: number;
  sailed: number;
}

export interface AssignIslandInput {
  all: readonly SeaIsland[];
  history: readonly SeaIsland[];
  neighbours: readonly SeaIsland[];
  onCurrent: readonly SeaIsland[];
  random: () => number;
}

function parseInstant(iso: string): number {
  return Date.parse(iso);
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareByStartsAt(a: PublishedEvent, b: PublishedEvent): number {
  const diff = parseInstant(a.startsAt) - parseInstant(b.startsAt);
  if (diff !== 0) return diff;
  return compareStrings(a.id, b.id);
}

function isUpcoming(event: PublishedEvent, now: number): boolean {
  return parseInstant(event.endsAt) > now && event.attendance !== "missed";
}

function isAttendedEnded(event: PublishedEvent, now: number): boolean {
  return parseInstant(event.endsAt) <= now && event.attendance === "attended";
}

export function currentVoyage(
  events: readonly PublishedEvent[],
  now: number,
): PublishedEvent[] {
  const upcoming: PublishedEvent[] = [];
  let latestAttendedEnded: PublishedEvent | null = null;
  let latestEndedAt = -Infinity;

  for (const event of events) {
    if (isUpcoming(event, now)) {
      upcoming.push(event);
    } else if (isAttendedEnded(event, now)) {
      const endsAt = parseInstant(event.endsAt);
      if (
        latestAttendedEnded === null ||
        endsAt > latestEndedAt ||
        (endsAt === latestEndedAt &&
          compareByStartsAt(event, latestAttendedEnded) > 0)
      ) {
        latestAttendedEnded = event;
        latestEndedAt = endsAt;
      }
    }
  }

  if (upcoming.length === 0) {
    return [];
  }

  upcoming.sort(compareByStartsAt);
  return latestAttendedEnded === null
    ? upcoming
    : [latestAttendedEnded, ...upcoming];
}

export function fullVoyage(
  events: readonly PublishedEvent[],
  now: number,
): PublishedEvent[] {
  const included: PublishedEvent[] = [];
  for (const event of events) {
    if (isAttendedEnded(event, now) || isUpcoming(event, now)) {
      included.push(event);
    }
  }
  included.sort(compareByStartsAt);
  return included;
}

export function shipPosition(
  events: readonly PublishedEvent[],
  now: number,
): ShipPosition {
  if (events.length <= 1) {
    return { leg: 0, sailed: 0 };
  }

  const starts = events.map((event) => parseInstant(event.startsAt));
  const first = starts[0];
  const last = starts[starts.length - 1];

  if (now <= first) {
    return { leg: 0, sailed: 0 };
  }
  if (now >= last) {
    return { leg: events.length - 2, sailed: 1 };
  }

  for (let i = 0; i < starts.length - 1; i++) {
    const start = starts[i];
    const end = starts[i + 1];
    if (now >= start && now < end) {
      const span = end - start;
      const sailed =
        span > 0 ? Math.min(1, Math.max(0, (now - start) / span)) : 0;
      return { leg: i, sailed };
    }
  }

  return { leg: 0, sailed: 0 };
}

export function assignIsland(input: AssignIslandInput): SeaIsland {
  const { all, history, neighbours, onCurrent, random } = input;
  if (all.length === 0) {
    throw new Error("assignIsland requires a non-empty `all` list.");
  }

  const uniqueAll = Array.from(new Set(all));
  const counts = new Map<SeaIsland, number>();
  for (const island of uniqueAll) {
    counts.set(island, 0);
  }
  for (const island of history) {
    const current = counts.get(island);
    if (current !== undefined) {
      counts.set(island, current + 1);
    }
  }

  const neighbourSet = new Set<SeaIsland>(neighbours);
  const onCurrentSet = new Set<SeaIsland>(onCurrent);

  const pools: SeaIsland[][] = [
    uniqueAll.filter(
      (island) => !neighbourSet.has(island) && !onCurrentSet.has(island),
    ),
    uniqueAll.filter((island) => !neighbourSet.has(island)),
    uniqueAll,
  ];

  const eligible = pools.find((pool) => pool.length > 0) ?? uniqueAll;

  let minCount = Infinity;
  for (const island of eligible) {
    const count = counts.get(island) ?? 0;
    if (count < minCount) {
      minCount = count;
    }
  }

  const leastUsed = eligible.filter(
    (island) => (counts.get(island) ?? 0) === minCount,
  );
  const index = Math.min(
    leastUsed.length - 1,
    Math.max(0, Math.floor(random() * leastUsed.length)),
  );
  return leastUsed[index];
}
