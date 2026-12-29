"use client";

import { ChevronRight } from "lucide-react";
import { lumaEnded } from "@content/lumaEvent";
import { useState } from "react";
import { approveLuma, putOff, skipped, snoozed, unanswered, upcomingEvents } from "~/lib/events";
import { SECTIONS, text, titleOf } from "~/lib/forms";
import { go } from "~/lib/route";
import { answerLuma, entry, useStore, type Entry, type LumaRow, type State } from "~/lib/store";
import { longDate } from "~/lib/when";
import { Button, Island } from "~/ui/bits";
import { Notes } from "~/ui/Notes";
import { Title } from "~/ui/Shell";

const zone = (e: Entry) => text(e.data.timeZone) || undefined;
export const editorPath = (e: Pick<Entry, "id" | "kind">) =>
  e.kind === "event" ? `voyage/${e.id}` : `content/${SECTIONS.find((s) => s.kind === e.kind)?.id}/${e.id}`;

export function waitingOn(s: State) {
  const later = snoozed();
  const ask = unanswered(s).filter((e) => !(later[e.id] > Date.now()));
  const found = s.luma.filter((l) => l.status === "new" && !l.payload.cancelled && !lumaEnded(l.payload, Date.now()));
  const cancelled = s.luma.filter((l) => l.status === "approved" && l.payload.cancelled && l.item_id && entry(s, l.item_id));
  const notes = [...s.comments.map((n) => ({ ...n, list: "comments" as const })), ...s.tips.map((n) => ({ ...n, list: "tips" as const }))].filter((n) => !n.reviewed_at && !n.removed_at);
  const stuck = Object.entries(s.waiting).filter(([, w]) => w.conflict || w.problem).map(([id]) => entry(s, id)).filter((e): e is Entry => Boolean(e));
  return { ask, found, cancelled, notes, stuck, count: ask.length + found.length + cancelled.length + notes.length + stuck.length };
}

/** Everything waiting on Rey, most urgent first. Empty is the goal. */
export function Today({ say }: { say: (text: string) => void }) {
  const s = useStore();
  const [, again] = useState(0);
  const [busy, setBusy] = useState("");
  const { ask, found, cancelled, notes, stuck, count } = waitingOn(s);
  const next = upcomingEvents(s)[0];

  const missed = async (e: Entry) => {
    say(await skipped(e));
  };
  const add = async (l: LumaRow) => {
    setBusy(l.uid);
    const { id, result } = await approveLuma(l);
    setBusy("");
    if (result === "live") return say("Added to your voyage");
    say(result === "later" ? "Saved. It goes live once you're online" : result);
    if (result !== "later") go(`voyage/${id}`);
  };
  const luma = async (l: LumaRow, change: Parameters<typeof answerLuma>[1], said: string) => say((await answerLuma(l.uid, change)) ? said : "That needs a connection");

  return (
    <>
      <Title note={count ? undefined : "Nothing is waiting for you."}>{count ? "Today" : "All caught up"}</Title>

      {ask.map((e) => (
        <section key={e.id} aria-labelledby={`ask-${e.id}`} className="mb-8 overflow-hidden rounded-2xl border-2 border-edge bg-surface shadow-cel">
          <div className="flex items-center gap-4 bg-tint px-5 py-3">
            <Island name={text(e.data.island)} className="size-20" />
            <p className="text-sm text-muted">{longDate(text(e.data.startsAt), zone(e))}<br />{text(e.data.city)}</p>
          </div>
          <div className="p-5">
            <h2 id={`ask-${e.id}`} className="font-display text-xl font-extrabold text-balance">Did you attend {text(e.data.title)}?</h2>
            <div className="mt-4 grid grid-cols-[2fr_1fr_1fr] gap-2.5">
              <Button look="main" onClick={() => go(`attended/${e.id}`)}>Yes</Button>
              <Button onClick={() => missed(e)}>No</Button>
              <Button look="quiet" onClick={() => { say(putOff(e)); again((n) => n + 1); }}>Later</Button>
            </div>
          </div>
        </section>
      ))}

      {stuck.length > 0 && (
        <section aria-labelledby="stuck" className="border-t-2 border-line py-5">
          <h2 id="stuck" className="mb-1 font-bold">Needs you to finish saving</h2>
          {stuck.map((e) => (
            <button key={e.id} type="button" onClick={() => go(editorPath(e))} className="flex min-h-14 w-full items-center gap-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{titleOf(e.kind, e.id, e.data) || "Untitled"}</span>
                <span className="block text-sm text-warn">{e.waiting?.conflict ? "Changed on another device too" : e.waiting?.problem}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 text-muted" />
            </button>
          ))}
        </section>
      )}

      {found.length > 0 && (
        <section aria-labelledby="found" className="border-t-2 border-line py-5">
          <h2 id="found" className="mb-3 font-bold">New on your Luma</h2>
          <ul className="grid gap-6">
            {found.map((l) => (
              <li key={l.uid}>
                <p className="font-semibold">{l.payload.title}</p>
                {l.payload.registration === "pending" && <p className="text-sm text-warn">Pending on Luma</p>}
                <p className="text-sm text-muted">{[longDate(l.payload.startsAt, l.payload.timeZone), l.payload.city].filter(Boolean).join(", ")}</p>
                <div className="mt-3 flex gap-2.5">
                  <Button className="flex-1 sm:flex-none" disabled={busy === l.uid} onClick={() => add(l)}>{busy === l.uid ? "Adding…" : "Add to voyage"}</Button>
                  <Button look="quiet" onClick={() => luma(l, { status: "ignored" }, "Ignored")}>Ignore</Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cancelled.map((l) => (
        <section key={l.uid} className="border-t-2 border-line py-5">
          <h2 className="font-bold">{l.payload.title} was cancelled on Luma</h2>
          <p className="text-sm text-muted">It is still on your chart.</p>
          <div className="mt-3 flex gap-2.5">
            <Button onClick={() => go(`voyage/${l.item_id}`)}>Open it</Button>
            <Button look="quiet" onClick={() => luma(l, { status: "ignored" }, "Kept on your voyage")}>Keep it</Button>
          </div>
        </section>
      ))}

      {notes.length > 0 && (
        <section aria-labelledby="notes" className="border-t-2 border-line pt-5">
          <h2 id="notes" className="font-bold">New comments and tips</h2>
          <p className="text-sm text-muted">Already public. Feature the ones you want on the stream or lantern.</p>
          <Notes notes={notes} asking say={say} />
        </section>
      )}

      <section aria-labelledby="next" className="border-t-2 border-line pt-5">
        <h2 id="next" className="mb-2 font-bold">Coming up</h2>
        {next ? (
          <button type="button" onClick={() => go(`voyage/${next.id}`)} className="flex min-h-14 w-full items-center gap-4 text-left">
            <Island name={text(next.data.island)} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{text(next.data.title) || "Untitled event"}</span>
              <span className="block text-sm text-muted">{longDate(text(next.data.startsAt), zone(next))}</span>
            </span>
            <ChevronRight aria-hidden="true" className="size-5 text-muted" />
          </button>
        ) : (
          <p className="text-muted">No upcoming events. Visitors see the searching Log Pose.</p>
        )}
      </section>
    </>
  );
}
