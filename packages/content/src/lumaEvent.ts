import type { LumaEvent, VoyageEvent } from "./types";

export type FromLuma = Pick<
  VoyageEvent,
  "title" | "startsAt" | "endsAt" | "timeZone" | "city" | "venue" | "meetingUrl" | "lumaUrl" | "organizer" | "overview"
>;

/** The fields of a voyage event that Luma knows. With no end time an event lasts two hours. */
export function fromLuma(event: LumaEvent): FromLuma {
  const link = /^https?:\/\//i.test(event.location);
  return {
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt ?? new Date(Date.parse(event.startsAt) + 2 * 3600_000).toISOString(),
    timeZone: event.timeZone,
    city: event.city,
    venue: link || event.city === "Online" ? "" : event.location,
    meetingUrl: event.meetingUrl,
    lumaUrl: event.lumaUrl,
    organizer: event.organizer,
    overview: event.description,
  };
}

/**
 * What a sync may change on an item: only fields that changed on Luma and still
 * hold what Luma said last time. Anything Rey typed is left alone.
 */
export function lumaChanges(before: LumaEvent, after: LumaEvent, item: Record<string, unknown>): Partial<FromLuma> {
  const [was, now] = [fromLuma(before), fromLuma(after)];
  const changes: Partial<FromLuma> = {};
  for (const key of Object.keys(now) as (keyof FromLuma)[]) {
    if (now[key] !== was[key] && item[key] === was[key]) changes[key] = now[key];
  }
  return changes;
}
