import test from "node:test";
import assert from "node:assert/strict";
import { parseLumaFeed } from "../src/luma.ts";
import type { LumaEvent } from "../src/types.ts";

function wrapCalendar(body: string, header = "", eol = "\r\n"): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Luma//Test//EN",
    ...(header ? [header] : []),
    body,
    "END:VCALENDAR",
  ];
  return lines.join(eol);
}

test("RFC 5545: CRLF and LF, folded lines (space and tab), escapes, case-insensitivity, quoted params", () => {
  const icsCrlf = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "begin:vevent",
    "uid:evt-rfc-1",
    "DtStart:20260704T103000Z",
    "dtend:20260704T120000Z",
    "SuMmArY:Manila\\, JS \\; Meet",
    " up",
    "\t 2026",
    "DESCRIPTION:Line 1\\nLine 2\\NComma\\, Semi\\; Slash\\\\ Literal\\\\nEnd",
    'ORGANIZER;x-note="a:b;c";cn="Doe, Jane: Lead; Ops":mailto:jane@example.com',
    "LOCATION:High Street South\\, 26th St\\, Taguig\\, Metro Manila",
    "url:https://lu.ma/manila-",
    " js-2026",
    "status:confirmed",
    "end:vevent",
    "END:VCALENDAR",
  ].join("\r\n");

  const eventsCrlf: LumaEvent[] = parseLumaFeed(icsCrlf);
  assert.equal(eventsCrlf.length, 1);
  const e = eventsCrlf[0];
  assert.equal(e.uid, "evt-rfc-1");
  assert.equal(e.title, "Manila, JS ; Meetup 2026");
  assert.equal(e.description, "Line 1\nLine 2\nComma, Semi; Slash\\ Literal\\nEnd");
  assert.equal(e.organizer, "Doe, Jane: Lead; Ops");
  assert.equal(e.location, "High Street South, 26th St, Taguig, Metro Manila");
  assert.equal(e.city, "Taguig");
  assert.equal(e.lumaUrl, "https://lu.ma/manila-js-2026");
  assert.equal(e.startsAt, "2026-07-04T18:30:00+08:00");
  assert.equal(e.endsAt, "2026-07-04T20:00:00+08:00");
  assert.equal(e.timeZone, "Asia/Manila");
  assert.equal(e.cancelled, false);

  // Same feed with LF-only line endings and leading UTF-8 BOM
  const icsLf = "\uFEFF" + icsCrlf.replace(/\r\n/g, "\n");
  assert.deepEqual(parseLumaFeed(icsLf), eventsCrlf);
});

test("RFC 5545: ignores nested VALARM and VTIMEZONE blocks", () => {
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VTIMEZONE",
    "TZID:America/New_York",
    "BEGIN:DAYLIGHT",
    "DTSTART:19700308T020000",
    "TZOFFSETFROM:-0500",
    "TZOFFSETTO:-0400",
    "SUMMARY:Should be ignored",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "DTSTART:19701101T020000",
    "TZOFFSETFROM:-0400",
    "TZOFFSETTO:-0500",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    "UID:evt-alarm-1",
    "SUMMARY:Real Event Title",
    "DTSTART:20260704T103000Z",
    "DESCRIPTION:Real description with https://lu.ma/real",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT15M",
    "DURATION:PT15M",
    "REPEAT:1",
    "SUMMARY:Alarm Title Must Not Overwrite",
    "DESCRIPTION:Alarm description https://lu.ma/wrong",
    "END:VALARM",
    "DTEND:20260704T113000Z",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const events = parseLumaFeed(ics);
  assert.equal(events.length, 1);
  assert.equal(events[0].title, "Real Event Title");
  assert.equal(events[0].description, "Real description with https://lu.ma/real");
  assert.equal(events[0].lumaUrl, "https://lu.ma/real");
  assert.equal(events[0].startsAt, "2026-07-04T18:30:00+08:00");
  assert.equal(events[0].endsAt, "2026-07-04T19:30:00+08:00");
});

test("UTC times convert to valid X-WR-TIMEZONE, else fall back to Asia/Manila", () => {
  const withValidTz = wrapCalendar(
    [
      "BEGIN:VEVENT",
      "UID:utc-winter",
      "SUMMARY:Winter UTC Event",
      "DTSTART:20260115T150000Z",
      "DTEND:20260115T163000Z",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:utc-summer",
      "SUMMARY:Summer UTC Event",
      "DTSTART:20260715T150000Z",
      "DTEND:20260715T163000Z",
      "END:VEVENT",
    ].join("\r\n"),
    "X-WR-TIMEZONE:America/New_York",
  );

  const nyEvents = parseLumaFeed(withValidTz);
  assert.equal(nyEvents.length, 2);
  assert.equal(nyEvents[0].startsAt, "2026-01-15T10:00:00-05:00");
  assert.equal(nyEvents[0].endsAt, "2026-01-15T11:30:00-05:00");
  assert.equal(nyEvents[0].timeZone, "America/New_York");
  assert.equal(nyEvents[1].startsAt, "2026-07-15T11:00:00-04:00");
  assert.equal(nyEvents[1].endsAt, "2026-07-15T12:30:00-04:00");
  assert.equal(nyEvents[1].timeZone, "America/New_York");

  const withInvalidTz = wrapCalendar(
    [
      "BEGIN:VEVENT",
      "UID:utc-invalid-tz",
      "SUMMARY:Fallback Manila Event",
      "DTSTART:20260704T103000Z",
      "END:VEVENT",
    ].join("\r\n"),
    "X-WR-TIMEZONE:Mars/Olympus_Mons",
  );

  const fallbackEvents = parseLumaFeed(withInvalidTz);
  assert.equal(fallbackEvents.length, 1);
  assert.equal(fallbackEvents[0].startsAt, "2026-07-04T18:30:00+08:00");
  assert.equal(fallbackEvents[0].endsAt, null);
  assert.equal(fallbackEvents[0].timeZone, "Asia/Manila");

  const withUtcTz = wrapCalendar(
    [
      "BEGIN:VEVENT",
      "UID:utc-zero",
      "SUMMARY:UTC Offset Numeric",
      "DTSTART:20260704T103000Z",
      "END:VEVENT",
    ].join("\r\n"),
    "X-WR-TIMEZONE:UTC",
  );

  const utcEvents = parseLumaFeed(withUtcTz);
  assert.equal(utcEvents[0].startsAt, "2026-07-04T10:30:00+00:00");
  assert.equal(utcEvents[0].timeZone, "UTC");
});

test("TZID local time handles DST transitions, half-hour offsets, quoted TZID, and unknown TZID fallback", () => {
  const ics = wrapCalendar(
    [
      // Across US spring-forward (2026-03-08 02:00 EST -> 03:00 EDT)
      "BEGIN:VEVENT",
      "UID:dst-spring",
      "SUMMARY:Spring Forward",
      'DTSTART;TZID="America/New_York":20260308T013000',
      "DTEND;TZID=America/New_York:20260308T033000",
      "END:VEVENT",
      // Across US fall-back (2026-11-01 02:00 EDT -> 01:00 EST)
      "BEGIN:VEVENT",
      "UID:dst-fall",
      "SUMMARY:Fall Back",
      "DTSTART;TZID=America/New_York:20261101T003000",
      "DTEND;TZID=America/New_York:20261101T023000",
      "END:VEVENT",
      // Half-hour timezone
      "BEGIN:VEVENT",
      "UID:kolkata",
      "SUMMARY:Kolkata Sync",
      "DTSTART;TZID=Asia/Kolkata:20260704T140000",
      "DTEND;TZID=Asia/Kolkata:20260704T153000",
      "END:VEVENT",
      // Unknown TZID falls back to Asia/Manila (not X-WR-TIMEZONE)
      "BEGIN:VEVENT",
      "UID:unknown-tz",
      "SUMMARY:Unknown TZID",
      "DTSTART;TZID=Atlantis/Sunken:20260704T183000",
      "DTEND;TZID=Atlantis/Sunken:20260704T200000",
      "END:VEVENT",
    ].join("\r\n"),
    "X-WR-TIMEZONE:Europe/London",
  );

  const events = parseLumaFeed(ics);
  assert.equal(events.length, 4);

  const byUid = new Map(events.map((e) => [e.uid, e]));

  const spring = byUid.get("dst-spring")!;
  assert.equal(spring.startsAt, "2026-03-08T01:30:00-05:00");
  assert.equal(spring.endsAt, "2026-03-08T03:30:00-04:00");
  assert.equal(spring.timeZone, "America/New_York");

  const fall = byUid.get("dst-fall")!;
  assert.equal(fall.startsAt, "2026-11-01T00:30:00-04:00");
  assert.equal(fall.endsAt, "2026-11-01T02:30:00-05:00");
  assert.equal(fall.timeZone, "America/New_York");

  const kolkata = byUid.get("kolkata")!;
  assert.equal(kolkata.startsAt, "2026-07-04T14:00:00+05:30");
  assert.equal(kolkata.endsAt, "2026-07-04T15:30:00+05:30");
  assert.equal(kolkata.timeZone, "Asia/Kolkata");

  const unknown = byUid.get("unknown-tz")!;
  assert.equal(unknown.startsAt, "2026-07-04T18:30:00+08:00");
  assert.equal(unknown.endsAt, "2026-07-04T20:00:00+08:00");
  assert.equal(unknown.timeZone, "Asia/Manila");
});

test("All-day VALUE=DATE events use exclusive DTEND ending at 23:59 in Asia/Manila", () => {
  const ics = wrapCalendar(
    [
      "BEGIN:VEVENT",
      "UID:allday-single",
      "SUMMARY:Single Day Conf",
      "DTSTART;VALUE=DATE:20260704",
      "DTEND;VALUE=DATE:20260705",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:allday-multi",
      "SUMMARY:New Year Hackathon",
      "DTSTART;VALUE=DATE:20261230",
      "DTEND;VALUE=DATE:20270102",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:allday-duration",
      "SUMMARY:Two Day Retreat",
      "DTSTART;VALUE=DATE:20260801",
      "DURATION:P2D",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:allday-no-end",
      "SUMMARY:Open-Ended Date",
      "DTSTART;VALUE=DATE:20260910",
      "END:VEVENT",
    ].join("\r\n"),
    "X-WR-TIMEZONE:America/New_York",
  );

  const events = parseLumaFeed(ics);
  const byUid = new Map(events.map((e) => [e.uid, e]));

  assert.equal(byUid.get("allday-single")!.startsAt, "2026-07-04T00:00:00+08:00");
  assert.equal(byUid.get("allday-single")!.endsAt, "2026-07-04T23:59:00+08:00");
  assert.equal(byUid.get("allday-single")!.timeZone, "Asia/Manila");

  assert.equal(byUid.get("allday-multi")!.startsAt, "2026-12-30T00:00:00+08:00");
  assert.equal(byUid.get("allday-multi")!.endsAt, "2027-01-01T23:59:00+08:00");
  assert.equal(byUid.get("allday-multi")!.timeZone, "Asia/Manila");

  assert.equal(byUid.get("allday-duration")!.startsAt, "2026-08-01T00:00:00+08:00");
  assert.equal(byUid.get("allday-duration")!.endsAt, "2026-08-02T23:59:00+08:00");

  assert.equal(byUid.get("allday-no-end")!.startsAt, "2026-09-10T00:00:00+08:00");
  assert.equal(byUid.get("allday-no-end")!.endsAt, null);
});

test("DURATION is used when DTEND is missing, including across DST, and DTEND takes precedence", () => {
  const ics = wrapCalendar(
    [
      "BEGIN:VEVENT",
      "UID:dur-hm",
      "SUMMARY:Workshop",
      "DTSTART:20260704T100000Z",
      "DURATION:PT1H30M",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:dur-dst",
      "SUMMARY:2h Across Spring Forward",
      "DTSTART;TZID=America/New_York:20260308T010000",
      "DURATION:PT2H",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:dur-week",
      "SUMMARY:Week Sprint",
      "DTSTART:20260701T010000Z",
      "DURATION:P1W",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:dtend-wins",
      "SUMMARY:DTEND Overrides Duration",
      "DTSTART:20260704T100000Z",
      "DTEND:20260704T110000Z",
      "DURATION:PT5H",
      "END:VEVENT",
    ].join("\r\n"),
  );

  const byUid = new Map(parseLumaFeed(ics).map((e) => [e.uid, e]));

  assert.equal(byUid.get("dur-hm")!.startsAt, "2026-07-04T18:00:00+08:00");
  assert.equal(byUid.get("dur-hm")!.endsAt, "2026-07-04T19:30:00+08:00");

  // 01:00 EST (06:00Z) + 2h = 08:00Z = 04:00 EDT (-04:00)
  assert.equal(byUid.get("dur-dst")!.startsAt, "2026-03-08T01:00:00-05:00");
  assert.equal(byUid.get("dur-dst")!.endsAt, "2026-03-08T04:00:00-04:00");

  assert.equal(byUid.get("dur-week")!.startsAt, "2026-07-01T09:00:00+08:00");
  assert.equal(byUid.get("dur-week")!.endsAt, "2026-07-08T09:00:00+08:00");

  assert.equal(byUid.get("dtend-wins")!.endsAt, "2026-07-04T19:00:00+08:00");
});

test("lumaUrl: accepts luma.com/lu.ma and subdomains, falls back to description, rejects lookalikes and non-https", () => {
  const ics = wrapCalendar(
    [
      "BEGIN:VEVENT",
      "UID:luma-direct",
      "SUMMARY:Direct Luma URL",
      "DTSTART:20260704T100000Z",
      "URL:https://events.luma.com/my-event",
      "DESCRIPTION:Also https://lu.ma/other",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:luma-desc-fallback",
      "SUMMARY:Fallback to Description",
      "DTSTART:20260704T110000Z",
      "URL:https://example.com/page",
      "DESCRIPTION:Ignore http://lu.ma/insecure and https://luma.com.evil.test/x and https://notlu.ma/y. Real: (https://app.lu.ma/good-slug).",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:luma-lookalike",
      "SUMMARY:Lookalike Rejected",
      "DTSTART:20260704T120000Z",
      "URL:https://luma.com.evil.test/phish",
      "DESCRIPTION:Try https://luma.com@evil.test/steal or http://luma.com/plain",
      "END:VEVENT",
    ].join("\r\n"),
  );

  const byUid = new Map(parseLumaFeed(ics).map((e) => [e.uid, e]));

  assert.equal(byUid.get("luma-direct")!.lumaUrl, "https://events.luma.com/my-event");
  assert.equal(byUid.get("luma-desc-fallback")!.lumaUrl, "https://app.lu.ma/good-slug");
  assert.equal(byUid.get("luma-lookalike")!.lumaUrl, "");
});

test("meetingUrl and city: online links, Luma link in LOCATION, meeting hosts in LOCATION/DESCRIPTION, and PH city extraction", () => {
  const ics = wrapCalendar(
    [
      // Non-Luma link as entire LOCATION
      "BEGIN:VEVENT",
      "UID:meet-loc-direct",
      "SUMMARY:Custom Video Link",
      "DTSTART:20260704T010000Z",
      "LOCATION:https://whereby.com/dev-standup",
      "END:VEVENT",
      // Luma link as entire LOCATION -> city Online, meetingUrl from description
      "BEGIN:VEVENT",
      "UID:meet-luma-loc",
      "SUMMARY:Luma Join Link",
      "DTSTART:20260704T020000Z",
      "LOCATION:https://lu.ma/join/evt-123",
      "DESCRIPTION:Fake https://zoom.us.evil.test/j/1 and http://zoom.us/j/2. Real: https://us02web.zoom.us/j/987654321.",
      "END:VEVENT",
      // Meeting link embedded in text LOCATION wins over DESCRIPTION
      "BEGIN:VEVENT",
      "UID:meet-loc-embedded",
      "SUMMARY:Hybrid Room",
      "DTSTART:20260704T030000Z",
      "LOCATION:BGC Room 4\\, Taguig\\, https://meet.google.com/abc-defg-hij",
      "DESCRIPTION:Backup: https://teams.microsoft.com/l/meetup-join/xyz",
      "END:VEVENT",
      // Teams link in description, physical city in Cebu
      "BEGIN:VEVENT",
      "UID:meet-teams-cebu",
      "SUMMARY:Cebu Tech Talk",
      "DTSTART:20260704T040000Z",
      "LOCATION:IT Park\\, Apas\\, Cebu City\\, 6000 Cebu\\, Philippines",
      "DESCRIPTION:Stream on https://teams.microsoft.com/l/meetup-join/team-123!",
      "END:VEVENT",
      // Street address with city name inside must NOT match as city
      "BEGIN:VEVENT",
      "UID:city-street-reject",
      "SUMMARY:Street Only",
      "DTSTART:20260704T050000Z",
      "LOCATION:123 Taguig Street\\, Metro Manila\\, Philippines",
      "END:VEVENT",
      // Other supported cities: Davao, Baguio, Iloilo, Quezon City, Paranaque
      "BEGIN:VEVENT",
      "UID:city-davao",
      "SUMMARY:Davao Event",
      "DTSTART:20260704T060000Z",
      "LOCATION:Lanang Business Park\\, Davao City",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:city-baguio",
      "SUMMARY:Baguio Event",
      "DTSTART:20260704T070000Z",
      "LOCATION:Session Road\\, 2600 Baguio\\, Benguet",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:city-iloilo",
      "SUMMARY:Iloilo Event",
      "DTSTART:20260704T080000Z",
      "LOCATION:Mandurriao\\, Iloilo",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:city-qc",
      "SUMMARY:QC Event",
      "DTSTART:20260704T090000Z",
      "LOCATION:Katipunan Ave\\, Quezon City\\, 1108 Metro Manila",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:city-paranaque",
      "SUMMARY:Paranaque Event",
      "DTSTART:20260704T100000Z",
      "LOCATION:BF Homes\\, Paranaque City",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:city-foreign",
      "SUMMARY:Foreign Event",
      "DTSTART:20260704T110000Z",
      "LOCATION:123 Main St\\, San Francisco\\, CA",
      "END:VEVENT",
    ].join("\r\n"),
  );

  const byUid = new Map(parseLumaFeed(ics).map((e) => [e.uid, e]));

  assert.equal(byUid.get("meet-loc-direct")!.meetingUrl, "https://whereby.com/dev-standup");
  assert.equal(byUid.get("meet-loc-direct")!.city, "Online");

  assert.equal(byUid.get("meet-luma-loc")!.meetingUrl, "https://us02web.zoom.us/j/987654321");
  assert.equal(byUid.get("meet-luma-loc")!.city, "Online");

  assert.equal(byUid.get("meet-loc-embedded")!.meetingUrl, "https://meet.google.com/abc-defg-hij");
  assert.equal(byUid.get("meet-loc-embedded")!.city, "Taguig");

  assert.equal(
    byUid.get("meet-teams-cebu")!.meetingUrl,
    "https://teams.microsoft.com/l/meetup-join/team-123",
  );
  assert.equal(byUid.get("meet-teams-cebu")!.city, "Cebu");

  assert.equal(byUid.get("city-street-reject")!.city, "");
  assert.equal(byUid.get("city-davao")!.city, "Davao");
  assert.equal(byUid.get("city-baguio")!.city, "Baguio");
  assert.equal(byUid.get("city-iloilo")!.city, "Iloilo");
  assert.equal(byUid.get("city-qc")!.city, "Quezon City");
  assert.equal(byUid.get("city-paranaque")!.city, "Parañaque");
  assert.equal(byUid.get("city-foreign")!.city, "");
});

test("cancelled status, deduplication by SEQUENCE (tie keeps later), skipping invalid events, and sorting by start instant", () => {
  const ics = wrapCalendar(
    [
      // Skipped: missing UID
      "BEGIN:VEVENT",
      "SUMMARY:No UID",
      "DTSTART:20260704T100000Z",
      "END:VEVENT",
      // Skipped: missing title
      "BEGIN:VEVENT",
      "UID:no-title",
      "DTSTART:20260704T100000Z",
      "END:VEVENT",
      // Skipped: invalid start date (Feb 30)
      "BEGIN:VEVENT",
      "UID:bad-start",
      "SUMMARY:Impossible Date",
      "DTSTART:20260230T100000Z",
      "END:VEVENT",
      // Duplicate UID: seq 2 then seq 1 -> seq 2 wins
      "BEGIN:VEVENT",
      "UID:dup-high",
      "SEQUENCE:2",
      "SUMMARY:Latest Revision",
      "DTSTART:20260705T100000Z",
      "STATUS:CANCELLED",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:dup-high",
      "SEQUENCE:1",
      "SUMMARY:Stale Revision",
      "DTSTART:20260705T090000Z",
      "END:VEVENT",
      // Duplicate UID: tie at seq 1 -> later one wins
      "BEGIN:VEVENT",
      "UID:dup-tie",
      "SEQUENCE:1",
      "SUMMARY:Earlier Tie",
      "DTSTART;TZID=America/New_York:20260704T080000", // 12:00Z
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:dup-tie",
      "SEQUENCE:1",
      "SUMMARY:Later Tie Wins",
      "DTSTART;TZID=America/New_York:20260704T080000", // 12:00Z
      "END:VEVENT",
      // Earlier instant in +08:00 (02:00Z) must sort before 08:00-04:00 (12:00Z)
      "BEGIN:VEVENT",
      "UID:sort-first",
      "SUMMARY:Earliest Instant",
      "DTSTART;TZID=Asia/Manila:20260704T100000", // 02:00Z
      "END:VEVENT",
    ].join("\r\n"),
  );

  const events = parseLumaFeed(ics);
  assert.deepEqual(
    events.map((e) => e.uid),
    ["sort-first", "dup-tie", "dup-high"],
  );
  assert.equal(events[1].title, "Later Tie Wins");
  assert.equal(events[2].title, "Latest Revision");
  assert.equal(events[2].cancelled, true);
});

test("malformed inputs never throw", () => {
  const inputs: unknown[] = [
    "",
    "   \r\n\t  ",
    "not an ics file at all",
    "BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:unclosed\nSUMMARY:Hi\nDTSTART:20260704T100000Z",
    "END:VEVENT\nEND:VCALENDAR\n::::",
    'BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:q\nSUMMARY;BAD="unterminated:Title\nDTSTART:notadate\nDURATION:P\nURL:http://[::1\nEND:VEVENT\nEND:VCALENDAR',
    "BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:ok\nSUMMARY:Valid Despite Bad Extras\nDTSTART:20260704T100000Z\nDTEND:bad\nDURATION:-PT10M\nSEQUENCE:abc\nURL:not a url\nORGANIZER:mailto:a@b.com\nEND:VEVENT\nEND:VCALENDAR",
    null,
    undefined,
    12345,
  ];

  for (const input of inputs) {
    assert.doesNotThrow(() => {
      const res = parseLumaFeed(input as string);
      assert.ok(Array.isArray(res));
    });
  }

  const validDespiteExtras = parseLumaFeed(inputs[6] as string);
  assert.equal(validDespiteExtras.length, 1);
  assert.equal(validDespiteExtras[0].uid, "ok");
  assert.equal(validDespiteExtras[0].endsAt, null);
  assert.equal(validDespiteExtras[0].lumaUrl, "");
  assert.equal(validDespiteExtras[0].organizer, "");
});

test("reads pending registrations without treating another guest's RSVP as the owner's", () => {
  const read = (fields: string, title = "Tech Meetup") => parseLumaFeed(wrapCalendar([
    "BEGIN:VEVENT", "UID:test", "DTSTART:20260101T000000Z", "SUMMARY:" + title, fields, "END:VEVENT",
  ].join("\r\n")))[0].registration;
  for (const fields of [
    "STATUS:PENDING", "X-LUMA-REGISTRATION-STATUS:pending_approval",
    "ATTENDEE;PARTSTAT=NEEDS-ACTION:mailto:guest@example.test", "DESCRIPTION:Your registration is pending approval.",
  ]) assert.equal(read(fields), "pending", fields);
  assert.equal(read("STATUS:TENTATIVE"), undefined);
  assert.equal(read("STATUS:TENTATIVE\r\nX-LUMA-REGISTRATION-STATUS:pending"), "pending");
  assert.equal(read("STATUS:TENTATIVE", "[Pending Approval] Tech Meetup"), "pending");
  assert.equal(read("STATUS:CONFIRMED", "[Pending Approval] Tech Meetup"), "pending");
  assert.equal(read("STATUS:CONFIRMED", "Tech Meetup (Pending)"), "pending");
  assert.equal(read("STATUS:CONFIRMED", "Pending Changes in Tech"), undefined);
  assert.equal(read("DESCRIPTION:Talk about pending approvals"), undefined);
  assert.equal(read("X-LUMA-REGISTRATION-STATUS:approved"), undefined);
  assert.equal(read("ATTENDEE;PARTSTAT=ACCEPTED:mailto:one@example.test\r\nATTENDEE;PARTSTAT=NEEDS-ACTION:mailto:two@example.test"), undefined);
});
