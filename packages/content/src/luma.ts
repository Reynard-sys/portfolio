import type { LumaEvent } from "./types";

const DEFAULT_TIME_ZONE = "Asia/Manila";

interface ParsedProperty {
  name: string;
  params: Record<string, string>;
  value: string;
}

interface RawEvent {
  uid?: string;
  summary?: string;
  dtstart?: ParsedProperty;
  dtend?: ParsedProperty;
  duration?: string;
  location?: string;
  description?: string;
  url?: string;
  organizerCn?: string;
  status?: string;
  registration?: string;
  attendees?: string[];
  sequence?: string;
}

interface DateParts {
  year: number;
  month: number;
  day: number;
}

interface DateTimeParts extends DateParts {
  hour: number;
  minute: number;
  second: number;
}

interface ParsedDuration {
  weeks: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

interface ResolvedDateTime {
  iso: string;
  utcMs: number;
  timeZone: string;
  isAllDay: boolean;
  dateParts?: DateParts;
  localParts?: DateTimeParts;
}

const CITY_MAP: Readonly<Record<string, string>> = {
  // Metro Manila (all 17 LGUs)
  manila: "Manila",
  "quezon city": "Quezon City",
  makati: "Makati",
  taguig: "Taguig",
  pasig: "Pasig",
  mandaluyong: "Mandaluyong",
  pasay: "Pasay",
  paranaque: "Parañaque",
  "las pinas": "Las Piñas",
  muntinlupa: "Muntinlupa",
  marikina: "Marikina",
  "san juan": "San Juan",
  caloocan: "Caloocan",
  malabon: "Malabon",
  navotas: "Navotas",
  valenzuela: "Valenzuela",
  pateros: "Pateros",
  // Additional Philippine cities
  cebu: "Cebu",
  davao: "Davao",
  baguio: "Baguio",
  iloilo: "Iloilo",
};

const LUMA_HOSTS = ["luma.com", "lu.ma"] as const;
const MEETING_HOSTS = ["zoom.us", "meet.google.com", "teams.microsoft.com"] as const;

const tzValidityCache = new Map<string, boolean>();
const dtfCache = new Map<string, Intl.DateTimeFormat>();

function isValidTimeZone(tz: string | undefined): tz is string {
  if (!tz) return false;
  const trimmed = tz.trim();
  if (!trimmed) return false;
  const cached = tzValidityCache.get(trimmed);
  if (cached !== undefined) return cached;
  try {
    const fmt = createFormatter(trimmed);
    dtfCache.set(trimmed, fmt);
    tzValidityCache.set(trimmed, true);
    return true;
  } catch {
    tzValidityCache.set(trimmed, false);
    return false;
  }
}

function createFormatter(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
}

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = dtfCache.get(timeZone);
  if (!fmt) {
    fmt = createFormatter(timeZone);
    dtfCache.set(timeZone, fmt);
  }
  return fmt;
}

function getZonedParts(utcMs: number, timeZone: string): DateTimeParts {
  const parts = getFormatter(timeZone).formatToParts(new Date(utcMs));
  let year = 0;
  let month = 0;
  let day = 0;
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const part of parts) {
    switch (part.type) {
      case "year":
        year = Number(part.value);
        break;
      case "month":
        month = Number(part.value);
        break;
      case "day":
        day = Number(part.value);
        break;
      case "hour":
        hour = Number(part.value);
        break;
      case "minute":
        minute = Number(part.value);
        break;
      case "second":
        second = Number(part.value);
        break;
    }
  }

  if (hour === 24) hour = 0;
  return { year, month, day, hour, minute, second };
}

function getOffsetMinutes(utcMs: number, timeZone: string): number {
  const truncated = Math.floor(utcMs / 1000) * 1000;
  const p = getZonedParts(truncated, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - truncated) / 60000);
}

function sameDateTimeParts(a: DateTimeParts, b: DateTimeParts): boolean {
  return (
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day &&
    a.hour === b.hour &&
    a.minute === b.minute &&
    a.second === b.second
  );
}

function localTimeToUtcMs(parts: DateTimeParts, timeZone: string): number {
  const wallAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );

  const offsetA = getOffsetMinutes(wallAsUtc, timeZone);
  const guessA = wallAsUtc - offsetA * 60000;
  const offsetB = getOffsetMinutes(guessA, timeZone);
  const guessB = wallAsUtc - offsetB * 60000;

  const aMatches = sameDateTimeParts(getZonedParts(guessA, timeZone), parts);
  const bMatches = sameDateTimeParts(getZonedParts(guessB, timeZone), parts);

  let resolved: number;
  if (aMatches && bMatches) {
    resolved = Math.min(guessA, guessB);
  } else if (bMatches) {
    resolved = guessB;
  } else if (aMatches) {
    resolved = guessA;
  } else {
    // Non-existent local time during a DST spring-forward gap: advance forward past the gap.
    return Math.max(guessA, guessB);
  }

  // For ambiguous fall-back times, prefer the first occurrence (RFC 5545 Section 3.3.5).
  const earlierProbeOffset = getOffsetMinutes(resolved - 3 * 3600_000, timeZone);
  const earlierCandidate = wallAsUtc - earlierProbeOffset * 60000;
  if (
    earlierCandidate < resolved &&
    sameDateTimeParts(getZonedParts(earlierCandidate, timeZone), parts)
  ) {
    return earlierCandidate;
  }

  return resolved;
}

function formatIsoWithOffset(utcMs: number, timeZone: string): string {
  const truncated = Math.floor(utcMs / 1000) * 1000;
  const p = getZonedParts(truncated, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const offsetMin = Math.round((asUtc - truncated) / 60000);
  const sign = offsetMin >= 0 ? "+" : "-";
  const absMin = Math.abs(offsetMin);
  const offH = String(Math.floor(absMin / 60)).padStart(2, "0");
  const offM = String(absMin % 60).padStart(2, "0");

  const yyyy = String(p.year).padStart(4, "0");
  const mm = String(p.month).padStart(2, "0");
  const dd = String(p.day).padStart(2, "0");
  const hh = String(p.hour).padStart(2, "0");
  const mi = String(p.minute).padStart(2, "0");
  const ss = String(p.second).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}${sign}${offH}:${offM}`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function addCalendarDays(parts: DateParts, deltaDays: number): DateParts {
  const d = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

function parseIcalDate(raw: string): DateParts | null {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(raw.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) return null;
  return { year, month, day };
}

function parseIcalDateTime(raw: string): { parts: DateTimeParts; isUtc: boolean } | null {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/i.exec(raw.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  if (!isValidCalendarDate(year, month, day)) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  return {
    parts: { year, month, day, hour, minute, second },
    isUtc: Boolean(match[7]),
  };
}

function resolveDateTimeProperty(
  prop: ParsedProperty,
  calendarTz: string,
  fallbackTz?: string,
): ResolvedDateTime | null {
  const value = prop.value.trim();
  if (!value) return null;

  const valueType = prop.params.VALUE?.trim().toUpperCase();
  const isDateOnly = valueType === "DATE" || /^\d{8}$/.test(value);

  if (isDateOnly) {
    const dateParts = parseIcalDate(value);
    if (!dateParts) return null;
    const localParts: DateTimeParts = { ...dateParts, hour: 0, minute: 0, second: 0 };
    const utcMs = localTimeToUtcMs(localParts, DEFAULT_TIME_ZONE);
    return {
      iso: formatIsoWithOffset(utcMs, DEFAULT_TIME_ZONE),
      utcMs,
      timeZone: DEFAULT_TIME_ZONE,
      isAllDay: true,
      dateParts,
      localParts,
    };
  }

  const parsed = parseIcalDateTime(value);
  if (!parsed) return null;

  if (parsed.isUtc) {
    const tz = fallbackTz ?? calendarTz;
    const utcMs = Date.UTC(
      parsed.parts.year,
      parsed.parts.month - 1,
      parsed.parts.day,
      parsed.parts.hour,
      parsed.parts.minute,
      parsed.parts.second,
    );
    return {
      iso: formatIsoWithOffset(utcMs, tz),
      utcMs,
      timeZone: tz,
      isAllDay: false,
    };
  }

  const rawTzid = prop.params.TZID;
  let tz: string;
  if (rawTzid !== undefined) {
    tz = isValidTimeZone(rawTzid) ? rawTzid.trim() : DEFAULT_TIME_ZONE;
  } else {
    tz = fallbackTz ?? calendarTz;
  }

  const utcMs = localTimeToUtcMs(parsed.parts, tz);
  return {
    iso: formatIsoWithOffset(utcMs, tz),
    utcMs,
    timeZone: tz,
    isAllDay: false,
    localParts: parsed.parts,
  };
}

function parseDuration(raw: string): ParsedDuration | null {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed || trimmed.startsWith("-")) return null;

  const body = trimmed.startsWith("+") ? trimmed.slice(1) : trimmed;
  if (!body.startsWith("P") || body.length < 3) return null;

  const weekMatch = /^P(\d+)W$/.exec(body);
  if (weekMatch) {
    return { weeks: Number(weekMatch[1]), days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(body);
  if (!match) return null;
  if (!match[1] && !match[2] && !match[3] && !match[4]) return null;
  if (body.endsWith("T")) return null;

  return {
    weeks: 0,
    days: match[1] ? Number(match[1]) : 0,
    hours: match[2] ? Number(match[2]) : 0,
    minutes: match[3] ? Number(match[3]) : 0,
    seconds: match[4] ? Number(match[4]) : 0,
  };
}

function formatAllDayEnd(exclusiveEndDate: DateParts, startDate: DateParts): string {
  const endUtcDay = Date.UTC(exclusiveEndDate.year, exclusiveEndDate.month - 1, exclusiveEndDate.day);
  const startUtcDay = Date.UTC(startDate.year, startDate.month - 1, startDate.day);
  const lastDay = endUtcDay > startUtcDay ? addCalendarDays(exclusiveEndDate, -1) : startDate;
  const endParts: DateTimeParts = { ...lastDay, hour: 23, minute: 59, second: 0 };
  const utcMs = localTimeToUtcMs(endParts, DEFAULT_TIME_ZONE);
  return formatIsoWithOffset(utcMs, DEFAULT_TIME_ZONE);
}

function resolveEndsAt(
  start: ResolvedDateTime,
  dtend: ParsedProperty | undefined,
  durationRaw: string | undefined,
  calendarTz: string,
): string | null {
  if (dtend) {
    const end = resolveDateTimeProperty(dtend, calendarTz, start.timeZone);
    if (end) {
      if (start.isAllDay && end.isAllDay && start.dateParts && end.dateParts) {
        const endDayMs = Date.UTC(end.dateParts.year, end.dateParts.month - 1, end.dateParts.day);
        const startDayMs = Date.UTC(start.dateParts.year, start.dateParts.month - 1, start.dateParts.day);
        if (endDayMs < startDayMs) return null;
        return formatAllDayEnd(end.dateParts, start.dateParts);
      }
      return end.iso;
    }
  }

  if (durationRaw) {
    const dur = parseDuration(durationRaw);
    if (!dur) return null;

    const totalDays = dur.weeks * 7 + dur.days;
    const timeMs = ((dur.hours * 60 + dur.minutes) * 60 + dur.seconds) * 1000;

    if (start.isAllDay && start.dateParts && totalDays > 0 && timeMs === 0) {
      const exclusiveEnd = addCalendarDays(start.dateParts, totalDays);
      return formatAllDayEnd(exclusiveEnd, start.dateParts);
    }

    let baseUtcMs = start.utcMs;
    if (totalDays > 0) {
      const startLocal = start.localParts ?? getZonedParts(start.utcMs, start.timeZone);
      const shiftedDate = addCalendarDays(startLocal, totalDays);
      baseUtcMs = localTimeToUtcMs(
        {
          ...shiftedDate,
          hour: startLocal.hour,
          minute: startLocal.minute,
          second: startLocal.second,
        },
        start.timeZone,
      );
    }

    return formatIsoWithOffset(baseUtcMs + timeMs, start.timeZone);
  }

  return null;
}

function unfoldLines(ics: string): string[] {
  const cleaned = ics.charCodeAt(0) === 0xfeff ? ics.slice(1) : ics;
  const normalized = cleaned.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const unfolded = normalized.replace(/\n[ \t]/g, "");
  return unfolded.split("\n");
}

function parseContentLine(line: string): ParsedProperty | null {
  if (!line) return null;

  let inQuotes = false;
  let colonIndex = -1;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ":" && !inQuotes) {
      colonIndex = i;
      break;
    }
  }

  if (colonIndex <= 0) return null;

  const left = line.slice(0, colonIndex);
  const value = line.slice(colonIndex + 1);

  const segments: string[] = [];
  let start = 0;
  inQuotes = false;
  for (let i = 0; i < left.length; i++) {
    const ch = left[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ";" && !inQuotes) {
      segments.push(left.slice(start, i));
      start = i + 1;
    }
  }
  segments.push(left.slice(start));

  const name = segments[0]?.trim().toUpperCase();
  if (!name) return null;

  const params: Record<string, string> = {};
  for (let i = 1; i < segments.length; i++) {
    const seg = segments[i];
    const eqIdx = seg.indexOf("=");
    if (eqIdx <= 0) continue;
    const paramName = seg.slice(0, eqIdx).trim().toUpperCase();
    let paramVal = seg.slice(eqIdx + 1).trim();
    if (paramVal.length >= 2 && paramVal.startsWith('"') && paramVal.endsWith('"')) {
      paramVal = paramVal.slice(1, -1);
    }
    if (paramName) {
      params[paramName] = paramVal;
    }
  }

  return { name, params, value };
}

function unescapeText(value: string): string {
  return value.replace(/\\([nN,;\\])/g, (_match, ch: string) => {
    if (ch === "n" || ch === "N") return "\n";
    return ch;
  });
}

function countChar(str: string, target: string): number {
  let count = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === target) count++;
  }
  return count;
}

function stripTrailingPunctuation(raw: string): string {
  let s = raw;
  while (s.length > 0) {
    const last = s[s.length - 1];
    if (/[.,;:!?]/.test(last)) {
      s = s.slice(0, -1);
      continue;
    }
    if (last === ")" && countChar(s, "(") < countChar(s, ")")) {
      s = s.slice(0, -1);
      continue;
    }
    if (last === "]" && countChar(s, "[") < countChar(s, "]")) {
      s = s.slice(0, -1);
      continue;
    }
    if (last === "}" && countChar(s, "{") < countChar(s, "}")) {
      s = s.slice(0, -1);
      continue;
    }
    break;
  }
  return s;
}

function parseHttpsUrl(raw: string): { cleaned: string; url: URL } | null {
  const cleaned = raw.trim();
  if (!cleaned || /\s/.test(cleaned)) return null;
  try {
    const url = new URL(cleaned);
    if (url.protocol !== "https:") return null;
    if (!url.hostname || url.hostname.startsWith(".")) return null;
    return { cleaned, url };
  } catch {
    return null;
  }
}

function matchesDomain(hostname: string, domain: string): boolean {
  const h = hostname.toLowerCase();
  const d = domain.toLowerCase();
  return h === d || (h.endsWith(`.${d}`) && h.length > d.length + 1);
}

function isLumaHost(hostname: string): boolean {
  return LUMA_HOSTS.some((domain) => matchesDomain(hostname, domain));
}

function isMeetingHost(hostname: string): boolean {
  return MEETING_HOSTS.some((domain) => matchesDomain(hostname, domain));
}

function extractUrls(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"'\u0000-\u001f]+/gi);
  if (!matches) return [];
  return matches.map(stripTrailingPunctuation).filter(Boolean);
}

function resolveLumaUrl(urlProp: string | undefined, description: string): string {
  if (urlProp) {
    const parsed = parseHttpsUrl(urlProp);
    if (parsed && isLumaHost(parsed.url.hostname)) {
      return parsed.cleaned;
    }
  }

  for (const candidate of extractUrls(description)) {
    const parsed = parseHttpsUrl(candidate);
    if (parsed && isLumaHost(parsed.url.hostname)) {
      return parsed.cleaned;
    }
  }

  return "";
}

function resolveMeetingUrl(location: string, description: string): string {
  const locLink = parseHttpsUrl(location);
  if (locLink && !isLumaHost(locLink.url.hostname)) {
    return locLink.cleaned;
  }

  for (const source of [location, description]) {
    for (const candidate of extractUrls(source)) {
      const parsed = parseHttpsUrl(candidate);
      if (parsed && isMeetingHost(parsed.url.hostname)) {
        return parsed.cleaned;
      }
    }
  }

  return "";
}

function isOnlyLink(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const url = new URL(trimmed);
    return (url.protocol === "https:" || url.protocol === "http:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function normalizeCityToken(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function matchCityPart(part: string): string | null {
  let token = normalizeCityToken(part);
  if (!token) return null;

  // Strip an optional 4-digit Philippine postal code before or after the city name.
  token = token.replace(/^\d{4}\s+/, "").replace(/\s+\d{4}$/, "").trim();
  if (!token) return null;

  if (CITY_MAP[token]) return CITY_MAP[token];

  if (token.startsWith("city of ")) {
    const rest = token.slice("city of ".length).trim();
    if (rest === "quezon") return "Quezon City";
    if (CITY_MAP[rest]) return CITY_MAP[rest];
  }

  if (token.endsWith(" city")) {
    const rest = token.slice(0, -" city".length).trim();
    if (CITY_MAP[rest]) return CITY_MAP[rest];
  }

  return null;
}

function resolveCity(location: string): string {
  const trimmed = location.trim();
  if (!trimmed) return "";
  if (isOnlyLink(trimmed)) return "Online";

  const parts = trimmed.split(/[,\n]/);
  for (const part of parts) {
    const matched = matchCityPart(part);
    if (matched) return matched;
  }

  return "";
}

function parseSequence(raw: string | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return 0;
  const n = Number(trimmed);
  return Number.isSafeInteger(n) ? n : 0;
}

/** Personal feeds can label a pending registration separately from the event's own status. */
function pendingRegistration(raw: RawEvent, title: string, description: string): boolean {
  // Luma also sends STATUS:TENTATIVE on attended events. It describes the
  // calendar entry and tells us nothing about the owner's registration.
  const pending = /^(?:PENDING(?:[ _-]APPROVAL)?|NEEDS-ACTION|WAITLIST(?:ED)?)$/i;
  if (raw.registration) return pending.test(raw.registration.trim());
  // Never infer the owner's RSVP from another guest in a group invitation.
  if (raw.attendees?.length === 1 && pending.test(raw.attendees[0])) return true;
  if (pending.test(raw.status?.trim() ?? "")) return true;
  // Match status labels at the edges, not an ordinary mention in the event copy.
  const prefix = title.match(/^(?:\[|\()?(.+?)(?:\]|\)|: | - )/)?.[1];
  const suffix = title.match(/(?:\[|\()([^()[\]]+)(?:\)|\])$/)?.[1];
  if (pending.test(prefix ?? "") || pending.test(suffix ?? "")) return true;
  return /^(?:your )?(?:registration|rsvp)(?: status)?(?: is|:) (?:pending(?: approval)?|waitlisted)\b/im.test(description) ||
    /^pending approval\.?$/im.test(description);
}

function buildEvent(
  raw: RawEvent,
  calendarTz: string,
): { event: LumaEvent; startUtcMs: number; sequence: number } | null {
  const uid = raw.uid?.trim() ?? "";
  if (!uid) return null;

  const title = raw.summary !== undefined ? unescapeText(raw.summary).trim() : "";
  if (!title) return null;

  if (!raw.dtstart) return null;
  const start = resolveDateTimeProperty(raw.dtstart, calendarTz);
  if (!start) return null;

  const endsAt = resolveEndsAt(start, raw.dtend, raw.duration, calendarTz);
  const location = raw.location !== undefined ? unescapeText(raw.location).trim() : "";
  const description = raw.description !== undefined ? unescapeText(raw.description).trim() : "";
  const organizer = raw.organizerCn !== undefined ? unescapeText(raw.organizerCn).trim() : "";
  const cancelled = raw.status?.trim().toUpperCase() === "CANCELLED";

  const lumaUrl = resolveLumaUrl(raw.url, description);
  const meetingUrl = resolveMeetingUrl(location, description);
  const city = resolveCity(location);

  return {
    event: {
      uid,
      title,
      startsAt: start.iso,
      endsAt,
      timeZone: start.timeZone,
      location,
      city,
      meetingUrl,
      lumaUrl,
      organizer,
      description,
      cancelled,
      ...(pendingRegistration(raw, title, description) && { registration: "pending" as const }),
    },
    startUtcMs: start.utcMs,
    sequence: parseSequence(raw.sequence),
  };
}

export function parseLumaFeed(ics: string): LumaEvent[] {
  if (typeof ics !== "string" || !ics.trim()) return [];

  try {
    const lines = unfoldLines(ics);
    const stack: string[] = [];
    let calendarTz = DEFAULT_TIME_ZONE;
    let current: RawEvent | null = null;
    const rawEvents: RawEvent[] = [];

    for (const line of lines) {
      const prop = parseContentLine(line);
      if (!prop) continue;

      if (prop.name === "BEGIN") {
        const comp = prop.value.trim().toUpperCase();
        if (!comp) continue;
        stack.push(comp);
        if (
          comp === "VEVENT" &&
          current === null &&
          !stack.slice(0, -1).some((c) => c === "VTIMEZONE" || c === "VALARM")
        ) {
          current = {};
        }
        continue;
      }

      if (prop.name === "END") {
        const comp = prop.value.trim().toUpperCase();
        if (!comp) continue;
        const idx = stack.lastIndexOf(comp);
        if (idx === -1) continue;
        const closingVevent = stack.slice(idx).includes("VEVENT");
        stack.length = idx;
        if (closingVevent && current !== null) {
          rawEvents.push(current);
          current = null;
        }
        continue;
      }

      const top = stack[stack.length - 1];
      if (!top || top === "VCALENDAR") {
        if (prop.name === "X-WR-TIMEZONE" && isValidTimeZone(prop.value)) {
          calendarTz = prop.value.trim();
        }
        continue;
      }

      if (top !== "VEVENT" || !current) continue;

      switch (prop.name) {
        case "UID":
          current.uid = prop.value;
          break;
        case "SUMMARY":
          current.summary = prop.value;
          break;
        case "DTSTART":
          current.dtstart = prop;
          break;
        case "DTEND":
          current.dtend = prop;
          break;
        case "DURATION":
          current.duration = prop.value;
          break;
        case "LOCATION":
          current.location = prop.value;
          break;
        case "DESCRIPTION":
          current.description = prop.value;
          break;
        case "URL":
          current.url = prop.value;
          break;
        case "ORGANIZER":
          if (prop.params.CN !== undefined) {
            current.organizerCn = prop.params.CN;
          }
          break;
        case "STATUS":
          current.status = prop.value;
          break;
        case "X-LUMA-REGISTRATION-STATUS":
        case "X-LUMA-APPROVAL-STATUS":
        case "X-LUMA-GUEST-STATUS":
          current.registration = prop.value;
          break;
        case "ATTENDEE":
          (current.attendees ??= []).push(prop.params.PARTSTAT?.trim() ?? "");
          break;
        case "SEQUENCE":
          current.sequence = prop.value;
          break;
      }
    }

    const byUid = new Map<string, { event: LumaEvent; startUtcMs: number; sequence: number }>();

    for (const raw of rawEvents) {
      const built = buildEvent(raw, calendarTz);
      if (!built) continue;
      const existing = byUid.get(built.event.uid);
      if (!existing || built.sequence >= existing.sequence) {
        byUid.set(built.event.uid, built);
      }
    }

    return Array.from(byUid.values())
      .sort((a, b) => a.startUtcMs - b.startUtcMs)
      .map((entry) => entry.event);
  } catch {
    return [];
  }
}
