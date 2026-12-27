import type { Picture } from "../../../packages/content/src/types";
import type { SeaChartDatedEvent } from "./portfolioData";

/** Geometry of the voyage: where the ship is for a given scroll position. */

type PortDetails = Pick<SeaChartDatedEvent,
  | "id" | "title" | "island" | "islandName" | "dayNumber" | "dateLabel" | "timeLabel"
  | "location" | "rsvpStatus" | "summary" | "highlightStat" | "personalInsight"
  | "keyTakeaways" | "organizer" | "eventOverview" | "agenda"
>;

export interface Port extends PortDetails {
  /** Live ports use an instant. The editor and dated fixtures use relative days. */
  endsAt?: number;
  year?: string;
  multiDay?: boolean;
  lumaUrl?: string;
  pictures?: Picture[];
  index: number;
  /** Scroll progress at which the ship is moored here, 0 to 1. */
  progress: number;
  month: string;
  day: string;
}

export function buildPorts(events: readonly PortDetails[]): Port[] {
  return events.map((event, index) => {
    const [month, day] = event.dateLabel.split(" · ")[0].split(" ");
    return {
      ...event,
      index,
      progress: events.length > 1 ? index / (events.length - 1) : 0,
      month,
      day,
    };
  });
}

export interface Point {
  x: number;
  y: number;
}
/** Measured from the page: the mooring, and the point the camera centres on. */
export interface Dock extends Point {
  focusY: number;
  /** Turn the lane takes after leaving this port. Unused on the last one. */
  bend: Point;
}

interface Leg {
  points: Point[];
  /** Distance sailed at each point. */
  run: number[];
}
export interface Lane {
  d: string;
  legs: Leg[];
  docks: Dock[];
}

const STEPS = 24;

export function buildLane(docks: Dock[]): Lane {
  const legs: Leg[] = [];
  let d = docks.length ? `M ${docks[0].x} ${docks[0].y}` : "";
  for (let i = 0; i < docks.length - 1; i++) {
    const stops = [docks[i], docks[i].bend, docks[i + 1]];
    const points: Point[] = [{ x: stops[0].x, y: stops[0].y }];
    for (let s = 0; s < 2; s++) {
      const [a, b] = [stops[s], stops[s + 1]];
      const mid = (a.y + b.y) / 2;
      d += ` C ${a.x} ${mid}, ${b.x} ${mid}, ${b.x} ${b.y}`;
      for (let k = 1; k <= STEPS; k++) {
        const t = k / STEPS;
        const u = 1 - t;
        points.push({
          x: a.x + (b.x - a.x) * t * t * (3 - 2 * t),
          y: a.y * u ** 3 + 3 * mid * t * u + b.y * t ** 3,
        });
      }
    }
    const run = [0];
    for (let k = 1; k < points.length; k++) {
      run.push(run[k - 1] + Math.hypot(points[k].x - points[k - 1].x, points[k].y - points[k - 1].y));
    }
    legs.push({ points, run });
  }
  return { d, legs, docks };
}

/** Point a given fraction of the way along one leg, by distance. */
export function pointOnLeg(leg: Leg, fraction: number): Point {
  const target = Math.max(0, Math.min(1, fraction)) * leg.run[leg.run.length - 1];
  let k = 1;
  while (k < leg.run.length - 1 && leg.run[k] < target) k++;
  const span = leg.run[k] - leg.run[k - 1] || 1;
  const t = (target - leg.run[k - 1]) / span;
  const [a, b] = [leg.points[k - 1], leg.points[k]];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** The ship rests at each port for the first and last part of a leg. */
const REST = 0.16;
export function sailEase(t: number): number {
  const s = Math.max(0, Math.min(1, (t - REST) / (1 - 2 * REST)));
  return s * s * (3 - 2 * s);
}

export interface Position {
  leg: number;
  /** Fraction of the leg sailed. */
  sailed: number;
  /** Position on the route bar, 0 to 1. */
  route: number;
  day: number;
  /** Index of the port the ship is moored at, or -1 at sea. */
  docked: number;
}

export function locate(progress: number, ports: Port[]): Position {
  if (ports.length === 1) {
    return { leg: 0, sailed: 0, route: 0, day: ports[0].dayNumber, docked: 0 };
  }
  const legs = ports.length - 1;
  const along = Math.max(0, Math.min(1, progress)) * legs;
  const leg = Math.min(legs - 1, Math.floor(along));
  const sailed = sailEase(along - leg);
  const from = ports[leg].dayNumber;
  const to = ports[Math.min(leg + 1, ports.length - 1)].dayNumber;
  return {
    leg,
    sailed,
    route: (leg + sailed) / legs,
    day: Math.round(from + (to - from) * sailed),
    docked: sailed < 0.03 ? leg : sailed > 0.97 ? Math.min(leg + 1, ports.length - 1) : -1,
  };
}

/** Where a calendar day falls on the route. */
export function locateDay(day: number, ports: Port[]): { leg: number; sailed: number; route: number } {
  const legs = Math.max(1, ports.length - 1);
  if (!ports.length || day <= ports[0].dayNumber) return { leg: 0, sailed: 0, route: 0 };
  for (let leg = 0; leg < ports.length - 1; leg++) {
    const [a, b] = [ports[leg].dayNumber, ports[leg + 1].dayNumber];
    if (day <= b) {
      const sailed = (day - a) / Math.max(1, b - a);
      return { leg, sailed, route: (leg + sailed) / legs };
    }
  }
  return { leg: legs - 1, sailed: 1, route: 1 };
}

export const isPast = (port: Port, today: number) =>
  port.endsAt === undefined ? port.dayNumber < today : port.endsAt <= today;

export function statusLabel(port: Port, today: number): string {
  if (isPast(port, today) || port.rsvpStatus === "Attended") return "Attended";
  if (port.rsvpStatus === "Host") return "Hosting";
  if (port.rsvpStatus === "Confirmed") return "Confirmed";
  return "Going";
}
