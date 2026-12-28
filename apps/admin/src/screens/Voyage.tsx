"use client";

import { ChevronRight, RefreshCw } from "lucide-react";
import { useState } from "react";
import { studio } from "~/lib/db";
import { pastEvents, upcomingEvents } from "~/lib/events";
import { newId, text } from "~/lib/forms";
import { go } from "~/lib/route";
import { load, useStore } from "~/lib/store";
import { ago, longDate, pastDate } from "~/lib/when";
import { Button, Island, Segments, StatusMark } from "~/ui/bits";
import { Title } from "~/ui/Shell";
import { LumaHistory } from "./LumaHistory";

export function Voyage({ say }: { say: (text: string) => void }) {
  const s = useStore();
  const [view, setView] = useState<"next" | "past">("next");
  const [busy, setBusy] = useState(false);
  const linked = "luma_feed" in s.connections;
  const synced = s.connections.luma_synced_at;
  const events = view === "next" ? upcomingEvents(s) : pastEvents(s);
  const fromLuma = new Set(s.luma.map((l) => l.item_id));

  const sync = async () => {
    setBusy(true);
    try {
      const { added, changed } = await studio<{ added: number; changed: number }>({ action: "luma-sync" });
      say(added ? `${added} new ${added === 1 ? "event" : "events"} waiting in Today` : changed ? "Your events were updated" : "Luma is up to date");
    } catch (error) {
      say((error as Error).message);
    }
    await load();
    setBusy(false);
  };
  return (
    <>
      <Title note={s.connections.luma_error || (linked ? (synced ? `Luma synced ${ago(synced)}` : "Luma is connected") : undefined)}>Voyage</Title>
      <div className="mb-3 flex items-center justify-between gap-3">
        <Segments label="Which events" value={view} onChange={setView} options={[{ id: "next", name: "Upcoming" }, { id: "past", name: "Past" }]} />
        {linked ? (
          <Button look="quiet" disabled={busy} onClick={sync}><RefreshCw aria-hidden="true" className={`size-5 ${busy ? "motion-safe:animate-spin" : ""}`} />Sync</Button>
        ) : (
          <Button look="quiet" onClick={() => go("settings")}>Connect Luma</Button>
        )}
      </div>
      {linked && view === "past" && <LumaHistory say={say} />}
      <ol>
        {events.map((e) => {
          const { data } = e;
          const zone = text(data.timeZone) || undefined;
          return (
            <li key={e.id} className="border-b-2 border-line last:border-b-0">
              <button type="button" onClick={() => go(`voyage/${e.id}`)} className="flex w-full items-center gap-4 py-3 text-left">
                <Island name={text(data.island)} className="size-18" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-balance">{text(data.title) || "Untitled event"}</span>
                  <span className="block text-sm text-muted">{(view === "next" ? longDate : pastDate)(text(data.startsAt), zone)}</span>
                  <span className="block text-sm text-muted">
                    {[text(data.city), fromLuma.has(e.id) && "from Luma", view === "past" && data.attendance === "missed" && "not attended"].filter(Boolean).join(", ")}
                  </span>
                  {e.status !== "live" && <StatusMark status={e.status} />}
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted" />
              </button>
            </li>
          );
        })}
      </ol>
      {!events.length && (
        <div className="rounded-2xl bg-tint px-6 py-10 text-center">
          <p className="font-display text-xl font-extrabold">{view === "next" ? "Nothing on the horizon" : "No past events yet"}</p>
          <p className="mx-auto mt-1 mb-5 max-w-sm text-muted">{view === "next" ? "Visitors see the searching Log Pose until you add an event." : "Add one you attended to start your full voyage."}</p>
          <Button look="main" onClick={() => go(`voyage/${newId()}`)}>Add an event</Button>
        </div>
      )}
      {view === "next" && events.length > 0 && <p className="mt-4 text-sm text-muted">Visitors see only the city until an event ends.</p>}
    </>
  );
}
