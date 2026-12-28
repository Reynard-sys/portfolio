import { assignIsland } from "@content/voyage";
import { fromLuma, pastLumaEvents } from "@content/lumaEvent";
import type { SeaIsland } from "@content/types";
import { askAgain } from "./reminder";
import { nextMorning } from "./when";
import { ISLANDS, blank, ended, newId, text } from "./forms";
import type { Attributes } from "./shapes";
import { answerLuma, edit, entries, getState, publish, type Entry, type LumaRow, type State } from "./store";

const at = (e: Entry) => Date.parse(text(e.data.startsAt)) || Infinity;
export const byStart = (a: Entry, b: Entry) => at(a) - at(b);
/** Upcoming events, soonest first. One without a date yet comes last. */
export const upcomingEvents = (s: State) => entries(s, "event").filter((e) => !ended(e.data)).sort(byStart);
/** A pending registration can expire between syncs, including while the phone is offline. */
export function pendingRegistrations(s: State) {
  return new Set(s.luma.filter((row) => row.payload.registration && row.item_id).map((row) => row.item_id));
}
export function pastEvents(s: State) {
  const pending = pendingRegistrations(s);
  return entries(s, "event").filter((e) => ended(e.data)).map((e) =>
    pending.has(e.id) && e.data.attendance === "unanswered" ? { ...e, data: { ...e.data, attendance: "missed" } } : e
  ).sort((a, b) => byStart(b, a));
}
export const unanswered = (s: State) => pastEvents(s).filter((e) => e.data.attendance !== "attended" && e.data.attendance !== "missed");

export function historyToReview(s: State) {
  const pending = s.luma.filter((row) => row.status === "new" && !row.item_id);
  const known = entries(s, "event").flatMap(({ data, row }) => [data, ...(row?.published ? [row.published] : [])]);
  return pastLumaEvents(
    pending.map((row) => row.payload),
    known.map((item) => ({ title: text(item.title), startsAt: text(item.startsAt), lumaUrl: text(item.lumaUrl) })),
    Date.now(),
  );
}

/** A random island that isn't already on the voyage, or beside a twin on the full one. */
export function pickIsland(id: string, startsAt: string): SeaIsland {
  const others = entries(getState(), "event").filter((e) => e.id !== id).sort(byStart);
  const isle = (e: Entry) => text(e.data.island) as SeaIsland;
  const start = Date.parse(startsAt) || Infinity;
  const after = others.findIndex((e) => at(e) > start);
  const slot = after < 0 ? others.length : after;
  const lastPast = others.filter((e) => ended(e.data)).at(-1);
  return assignIsland({
    all: ISLANDS,
    history: others.map(isle),
    neighbours: [others[slot - 1], others[slot]].filter(Boolean).map(isle),
    onCurrent: [...(lastPast ? [lastPast] : []), ...others.filter((e) => !ended(e.data))].map(isle),
    random: Math.random,
  });
}
export const newEvent = (id: string, part: Attributes = {}): Attributes => ({ ...blank("event", id), ...part, island: pickIsland(id, text(part.startsAt)) });

/** Puts a Luma event on the voyage. Returns the item's id, and whether it still needs something before going live. */
export async function approveLuma(row: LumaRow, attended?: { city: string }): Promise<{ id: string; result: string }> {
  const id = row.item_id ?? newId();
  const data = newEvent(id, {
    ...fromLuma(row.payload),
    // The public past-event dialog uses personal notes. Leave private invitation text out.
    ...(attended && { attendance: "attended", city: attended.city.trim(), overview: "" }),
  });
  edit(id, "event", data);
  const result = text(data.city) ? await publish(id) : "Add the city, then publish.";
  if (getState().rows[id]) await answerLuma(row.uid, { status: "approved", item_id: id });
  return { id, result };
}

const SNOOZE = "asked-later";
export const snoozed = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(SNOOZE) ?? "{}");
  } catch {
    return {};
  }
};
export const snooze = (id: string, until: number) => localStorage.setItem(SNOOZE, JSON.stringify({ ...snoozed(), [id]: until }));

/** Keeps an event Rey skipped, off the public chart. Returns what to say. */
export async function skipped(e: Entry): Promise<string> {
  edit(e.id, "event", { ...e.data, attendance: "missed" });
  const result = e.row?.published ? await publish(e.id) : "live";
  return result === "live" ? "Kept here, off the public chart" : result === "later" ? "Saved. It leaves the chart once you're online" : result;
}

/** Puts the question off to 9 AM, with a new reminder on the phone. Returns what to say. */
export function putOff(e: Entry): string {
  const until = nextMorning();
  snooze(e.id, until);
  void askAgain(e.id, text(e.data.title), new Date(until)).catch(() => {});
  return "I'll ask again at 9 AM";
}
