import type { PublishedEvent, SeaIsland } from "../../../packages/content/src/types";
import { SEA_CHART_DATED_EVENTS } from "./portfolioData";
import { SEA_ISLANDS } from "./seaChartIslands";

const DAY = 86_400_000;
const MANILA = 8 * 3_600_000;

/** Dev only. Keep the original spacing and local meeting times, with day two today. */
export function voyageSample(now: number): PublishedEvent[] {
  const midnight = Math.floor((now + MANILA) / DAY) * DAY - MANILA;
  const samples = SEA_CHART_DATED_EVENTS.map((event): PublishedEvent => {
    const date = midnight + (event.dayNumber - 2) * DAY;
    const [startsAt, endsAt] = event.timeLabel.split(" – ").map(time => {
      const [hour, minute, period] = time.split(/[: ]/);
      const hours = Number(hour) % 12 + (period === "PM" ? 12 : 0);
      return new Date(date + (hours * 60 + Number(minute)) * 60_000).toISOString();
    });
    return {
      id: event.id, title: event.title, type: event.format, island: event.island,
      startsAt, endsAt, timeZone: "Asia/Manila",
      attendance: event.rsvpStatus === "Attended" ? "attended" : "unanswered",
      city: event.location, venue: "", showVenue: false, lumaUrl: "",
      organizer: event.organizer, blurb: event.summary, overview: event.eventOverview,
      agenda: event.agenda, summary: event.personalInsight, highlight: event.highlightStat,
      takeaways: event.keyTakeaways, pictures: [],
    };
  });
  const islands = Object.keys(SEA_ISLANDS) as SeaIsland[];
  const history = Array.from({ length: 40 }, (_, i): PublishedEvent => {
    const starts = midnight - (40 - i) * 21 * DAY + 18 * 3_600_000;
    return {
      ...samples[i % samples.length],
      id: `archive-${i}`, island: islands[i % islands.length],
      startsAt: new Date(starts).toISOString(), endsAt: new Date(starts + 7_200_000).toISOString(),
      attendance: "attended",
    };
  });
  return [...history, ...samples];
}
