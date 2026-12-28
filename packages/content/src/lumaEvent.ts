import type { LumaEvent, VoyageEvent } from "./types";

export type FromLuma = Pick<
  VoyageEvent,
  "title" | "startsAt" | "endsAt" | "timeZone" | "city" | "venue" | "meetingUrl" | "lumaUrl" | "organizer" | "overview"
>;

const endOf = (event: LumaEvent) =>
  event.endsAt ?? new Date(Date.parse(event.startsAt) + 2 * 3600_000).toISOString();

/** The fields of a voyage event that Luma knows. With no end time an event lasts two hours. */
export function fromLuma(event: LumaEvent): FromLuma {
  const link = /^https?:\/\//i.test(event.location);
  return {
    title: event.title,
    startsAt: event.startsAt,
    endsAt: endOf(event),
    timeZone: event.timeZone,
    city: event.city,
    venue: link || event.city === "Online" ? "" : event.location,
    meetingUrl: event.meetingUrl,
    lumaUrl: event.lumaUrl,
    organizer: event.organizer,
    overview: event.description,
  };
}

export const lumaEnded = (event: LumaEvent, now: number) =>
  Date.parse(endOf(event)) <= now;

/** Keep the change at the end visible to sync even when the feed itself hasn't changed. */
export function registrationAt(event: LumaEvent, now: number): LumaEvent {
  return event.registration === "pending" && lumaEnded(event, now) ? { ...event, registration: "missed" } : event;
}

/** Manual entries have no feed UID. Match the title or Luma link at the same instant. */
export function pastLumaEvents(
  events: LumaEvent[],
  existing: { title: string; startsAt: string; lumaUrl: string }[],
  now: number,
): LumaEvent[] {
  const seen = new Set<string>();
  function remember({ title, startsAt, lumaUrl }: typeof existing[number]) {
    const time = Date.parse(startsAt);
    const keys = [`${time}:title:${title.trim().toLowerCase()}`];
    const path = lumaUrl.replace(/^https?:\/\/(?:www\.)?(?:lu\.ma|luma\.com)\//i, "").split(/[?#]/)[0].replace(/\/$/, "");
    if (path) keys.push(`${time}:url:${path}`);
    const duplicate = keys.some((key) => seen.has(key));
    keys.forEach((key) => seen.add(key));
    return !duplicate;
  }
  existing.forEach(remember);
  return events
    .filter((event) => !event.cancelled && !event.registration && lumaEnded(event, now) && remember(event))
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
}

/**
 * What a sync may change on an item: only fields that changed on Luma and still
 * hold what Luma said last time. Anything Rey typed is left alone.
 */
export function lumaChanges(before: LumaEvent, after: LumaEvent, item: Record<string, unknown>) {
  const [was, now] = [fromLuma(before), fromLuma(after)];
  const changes: Partial<FromLuma & Pick<VoyageEvent, "attendance">> = {};
  if (after.registration === "missed" && item.attendance === "unanswered") changes.attendance = "missed";
  for (const key of Object.keys(now) as (keyof FromLuma)[]) {
    if (now[key] !== was[key] && item[key] === was[key]) changes[key] = now[key];
  }
  return changes;
}
