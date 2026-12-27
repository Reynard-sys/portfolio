# Brief: Luma iCal parser
Create ONLY `packages/content/src/luma.ts` and `packages/content/tests/luma.test.ts`. Touch nothing else. Do not commit or install packages.

Export `parseLumaFeed(ics: string): LumaEvent[]`, using `LumaEvent` from `./types`. Pure TypeScript, no dependencies, no `Date` parsing of non-ISO strings, no network.
- RFC 5545: CRLF or LF, folded lines (space or tab), escapes `\n \N \, \; \\`, quoted parameters containing `:` or `;`, property names in any case, nested VALARM/VTIMEZONE blocks ignored.
- DTSTART/DTEND in three forms: UTC (`Z`), `TZID=` local time, and all-day `VALUE=DATE` (DTEND exclusive: end at 23:59 of the last day in Asia/Manila). Use `Intl.DateTimeFormat` to find the offset for a TZID, right across DST changes. Support `DURATION` when DTEND is missing. Output ISO 8601 with a numeric offset, e.g. `2026-07-04T18:30:00+08:00`. UTC times convert to X-WR-TIMEZONE when valid, else Asia/Manila. Unknown TZID falls back to Asia/Manila.
- `lumaUrl`: the URL property if its host is exactly luma.com or lu.ma (or a subdomain), else the first such link in the description, else "". Reject lookalikes such as `luma.com.evil.test` and non-https links.
- `meetingUrl`: LOCATION if it is a link that is not a Luma link, else the first zoom.us, meet.google.com or teams.microsoft.com link in LOCATION or the description. `city`: "Online" when LOCATION is only a link; otherwise "" if you cannot tell. Never put a street address in `city`: use the comma-separated part that matches a small list of Metro Manila cities plus Cebu, Davao, Baguio, Iloilo; otherwise "".
- `organizer` from the ORGANIZER CN. `cancelled` from STATUS:CANCELLED.
- Skip an event with no UID, title or valid start. Same UID twice: keep the highest SEQUENCE, later one on a tie. Sort by start instant. Malformed input never throws.
Tests: `node:test` and `node:assert`, covering every rule above. Import with the `.ts` extension (`../src/luma.ts`), use `import type` for types. Run `node --test packages/content/tests/luma.test.ts` until it passes, and report the output.
