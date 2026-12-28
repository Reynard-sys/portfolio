"use client";

import { useState } from "react";
import { studio } from "~/lib/db";
import { approveLuma, historyToReview } from "~/lib/events";
import type { LumaEvent } from "~/lib/shapes";
import { getState, load } from "~/lib/store";
import { pastDate } from "~/lib/when";
import { Button, Sheet, fieldClass } from "~/ui/bits";

export function LumaHistory({ say }: { say: (text: string) => void }) {
  const [events, setEvents] = useState<LumaEvent[] | null>(null);
  const [selected, setSelected] = useState(new Set<string>());
  const [cities, setCities] = useState(new Map<string, string>());
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");
  const [problem, setProblem] = useState("");

  async function review() {
    setLoading(true);
    try {
      await studio({ action: "luma-history" });
      const { voyageReady } = await load();
      if (!voyageReady || !getState().online) throw new Error("Couldn't refresh the event list. Try the import again.");
      setEvents(historyToReview(getState()));
      setSelected(new Set());
      setCities(new Map());
      setProblem("");
    } catch (error) {
      say((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const chosen = events?.filter((event) => selected.has(event.uid)) ?? [];
  const city = (event: LumaEvent) => cities.get(event.uid) ?? event.city;
  const missingCity = chosen.some((event) => !city(event).trim());

  async function publishSelected() {
    let published = 0;
    setProblem("");
    try {
      for (const event of chosen) {
        setProgress(`Publishing ${published + 1} of ${chosen.length}…`);
        const state = getState();
        const row = state.luma.find((row) => row.uid === event.uid);
        if (!state.online || !row || row.status !== "new" || row.item_id ||
            JSON.stringify(row.payload) !== JSON.stringify(event)) {
          throw new Error("The list changed or you went offline. Close and import again to review the remaining events.");
        }
        const { result } = await approveLuma(row, { city: city(event) });
        if (result === "later") throw new Error("One event is queued to publish when you reconnect. Import again for the rest.");
        if (result !== "live") throw new Error(result);
        published++;
      }
      setEvents(null);
      say(`Published ${published} ${published === 1 ? "event" : "events"} on your full voyage`);
    } catch (error) {
      setProblem(`${published} published. ${(error as Error).message}`);
      setEvents(historyToReview(getState()));
      setSelected(new Set());
    } finally {
      setProgress("");
    }
  }

  return (
    <>
      <Button className="mb-3 w-full" disabled={loading || !!progress} onClick={review}>
        {loading ? "Checking Luma…" : progress || "Import past events from Luma"}
      </Button>
      <Sheet open={events !== null} title="Past Luma events" onClose={() => setEvents(null)}>
        {problem && <p role="alert" className="mb-3 text-warn">{problem}</p>}
        {!events?.length ? (
          <p className="text-muted">No new past events found in your Luma calendar.</p>
        ) : (
          <>
            <p className="text-sm text-muted">Select the events you attended. Cancelled and pending registrations are excluded. Full voyage shows the venue and Luma link.</p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{chosen.length} of {events.length} selected</span>
              <Button look="quiet" disabled={!!progress} onClick={() => setSelected(new Set(
                chosen.length === events.length ? [] : events.map((event) => event.uid)
              ))}>{chosen.length === events.length ? "Clear all" : "Select all"}</Button>
            </div>
            <ul className="max-h-[45dvh] divide-y-2 divide-line overflow-y-auto overscroll-contain border-y-2 border-line">
              {events.map((event) => (
                <li key={event.uid}>
                  <label className="flex cursor-pointer items-center gap-3 py-3">
                    <input
                      type="checkbox"
                      className="size-5 shrink-0 accent-accent"
                      disabled={!!progress}
                      checked={selected.has(event.uid)}
                      onChange={(e) => {
                        const next = new Set(selected);
                        if (e.target.checked) next.add(event.uid);
                        else next.delete(event.uid);
                        setSelected(next);
                      }}
                    />
                    <span className="min-w-0 wrap-anywhere">
                      <span className="block font-semibold">{event.title}</span>
                      <span className="block text-sm text-muted">{[pastDate(event.startsAt, event.timeZone), event.city || event.location].filter(Boolean).join(" · ")}</span>
                    </span>
                  </label>
                  {selected.has(event.uid) && !event.city.trim() && (
                    <label className="block pb-3 pl-8 text-sm font-semibold">
                      City or Online
                      <input className={fieldClass} disabled={!!progress} value={city(event)} required
                        onChange={(e) => setCities(new Map(cities).set(event.uid, e.target.value))} />
                    </label>
                  )}
                </li>
              ))}
            </ul>
            {missingCity && <p className="mt-2 text-sm text-warn">Fill in the missing cities to publish.</p>}
            <Button className="mt-4 w-full" look="main" disabled={!chosen.length || missingCity || !!progress} onClick={publishSelected}>
              {progress || `Publish ${chosen.length || "selected"} ${chosen.length === 1 ? "event" : "events"}`}
            </Button>
          </>
        )}
      </Sheet>
    </>
  );
}
