/** Dates as Rey types them (a clock in the event's own place) and as they are stored (with an offset). */
const HOME = "Asia/Manila";

const parts = (at: number, zone: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: zone, dateStyle: "short", timeStyle: "medium" }).format(at).replace(" ", "T");
const offsetAt = (at: number, zone: string) => Math.round((Date.parse(`${parts(at, zone)}Z`) - Math.floor(at / 1000) * 1000) / 60000);

/** For a date and time input: "2027-01-09T18:00". */
export const toInput = (iso: string, zone = HOME) => {
  const at = Date.parse(iso);
  return Number.isNaN(at) ? "" : parts(at, zone).slice(0, 16);
};
export function fromInput(value: string, zone = HOME): string {
  const wall = Date.parse(`${value}:00Z`);
  if (Number.isNaN(wall)) return "";
  let offset = offsetAt(wall, zone);
  offset = offsetAt(wall - offset * 60000, zone);
  const [h, m] = [Math.floor(Math.abs(offset) / 60), Math.abs(offset) % 60];
  return `${value}:00${offset < 0 ? "-" : "+"}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const say = (options: Intl.DateTimeFormatOptions) => (iso: string, zone = HOME) => {
  const at = Date.parse(iso);
  return Number.isNaN(at) ? "No date yet" : new Intl.DateTimeFormat("en-US", { timeZone: zone, ...options }).format(at);
};
export const longDate = say({ weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
export const pastDate = say({ month: "short", day: "numeric", year: "numeric" });

export function ago(iso: string): string {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (Number.isNaN(minutes)) return "";
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} minutes ago`;
  if (minutes < 120) return "an hour ago";
  if (minutes < 1440) return `${Math.round(minutes / 60)} hours ago`;
  return pastDate(iso);
}
/** The next 9 AM where Rey is. */
export function nextMorning(now = Date.now()): number {
  const today = Date.parse(fromInput(`${toInput(new Date(now).toISOString()).slice(0, 10)}T09:00`));
  return today > now ? today : today + 86400_000;
}
