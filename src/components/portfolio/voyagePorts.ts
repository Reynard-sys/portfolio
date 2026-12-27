import type { PublishedEvent } from "../../../packages/content/src/types";
import { currentVoyage, fullVoyage, shipPosition } from "../../../packages/content/src/voyage";
import { SEA_ISLANDS } from "./seaChartIslands";
import { sailEase, type Port } from "./seaChartRoute";

const DAY = 86_400_000;

function formatter(timeZone: string) {
  const options: Intl.DateTimeFormatOptions = {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
  };
  try {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone });
  } catch {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "Asia/Manila" });
  }
}

function localTime(format: Intl.DateTimeFormat, instant: number) {
  const parts = Object.fromEntries(format.formatToParts(instant).map(({ type, value }) => [type, value]));
  const { month, day, year, hour, minute, dayPeriod } = parts;
  return { month, day, year, date: `${month} ${day}`, time: `${hour}:${minute} ${dayPeriod}` };
}

const lines = (values?: string[]) => values?.map(value => value.trim()).filter(Boolean) ?? [];

/** The live marker is linear in time. Scrolling eases in and out and rests at each
 * dock, so find the scroll offset that actually puts the ship on that marker. */
function scrollFraction(sailed: number) {
  if (sailed === 0 || sailed === 1) return sailed;
  let low = 0, high = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (sailEase(mid) < sailed) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

export function voyagePorts(events: readonly PublishedEvent[], now: number, full = false) {
  const current = currentVoyage(events, now);
  const all = fullVoyage(events, now);
  const stops = full ? all : current;
  const formats = new Map<string, Intl.DateTimeFormat>();
  const legs = Math.max(1, stops.length - 1);
  const { leg, sailed } = shipPosition(stops, now);
  const ship = {
    leg, sailed,
    route: (leg + sailed) / legs,
    progress: (leg + scrollFraction(sailed)) / legs,
  };

  const first = stops.length ? Date.parse(stops[0].startsAt) : 0;
  const ports = stops.map((event, index): Port => {
    const zone = event.timeZone || "Asia/Manila";
    const format = formats.get(zone) ?? formatter(zone);
    formats.set(zone, format);
    const startsAt = Date.parse(event.startsAt);
    const endsAt = Date.parse(event.endsAt);
    const start = localTime(format, startsAt);
    const end = localTime(format, endsAt);
    const crossYear = start.year !== end.year;
    const multiDay = crossYear || start.date !== end.date;
    const past = endsAt <= now;
    const showVenue = past || event.showVenue;
    const venue = showVenue ? event.venue.trim() : "";
    return {
      id: event.id,
      title: event.title,
      island: event.island,
      islandName: SEA_ISLANDS[event.island],
      index,
      progress: index / legs,
      endsAt,
      dayNumber: 1 + Math.floor((startsAt - first) / DAY),
      month: start.month, day: start.day, year: start.year, multiDay,
      dateLabel: crossYear ? `${start.date}, ${start.year} – ${end.date}, ${end.year}`
        : multiDay ? `${start.date} – ${end.date}` : start.date,
      timeLabel: `${start.time} – ${end.time}`,
      location: [venue, event.city.trim()].filter(Boolean).join(", "),
      lumaUrl: showVenue ? event.lumaUrl.trim() : "",
      organizer: event.organizer.trim(),
      rsvpStatus: past ? "Attended" : "Going · RSVP'd",
      summary: event.blurb?.trim() ?? "",
      personalInsight: past ? event.summary.trim() : "",
      highlightStat: past ? event.highlight?.trim() ?? "" : "",
      keyTakeaways: past ? lines(event.takeaways) : [],
      pictures: past ? event.pictures.filter(picture => picture.path.trim()) : [],
      eventOverview: past ? "" : event.overview.trim(),
      agenda: past ? [] : lines(event.agenda),
    };
  });

  return { ports, ship, canSwitch: all.length > current.length };
}
