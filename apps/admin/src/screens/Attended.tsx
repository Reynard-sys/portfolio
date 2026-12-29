"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { putOff, skipped } from "~/lib/events";
import { blank, list, newId, text } from "~/lib/forms";
import { go } from "~/lib/route";
import type { Attributes, Picture } from "~/lib/shapes";
import { edit, entry, publish, useStore, type Entry } from "~/lib/store";
import { pastDate } from "~/lib/when";
import { Button, Island, Segments, fieldClass } from "~/ui/bits";
import { PicturesField } from "~/ui/Media";
import { WriteHelp } from "~/ui/Write";

const PLACES = [
  { id: "hackathon", name: "Hackathons and events, with a result, tech stack or project" },
  { id: "certificate", name: "Certificates" },
] as const;

/** What happens after "Yes": the memory first, then where it belongs. */
export function Attended({ id, say }: { id: string; say: (text: string) => void }) {
  const s = useStore();
  const [places, setPlaces] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [went, setWent] = useState<"yes" | "no" | "later">("yes");
  // The test reminder opens the same form, kept apart from real events
  const practice = id === "test";
  const [trial, setTrial] = useState<Attributes>(() => ({ ...blank("event", ""), title: "Your test event" }));
  const e: Entry | undefined = practice ? { id, kind: "event", data: trial, status: "draft" } : entry(s, id);
  if (!e) return <p className="py-10 text-center text-muted">This event is gone. <button type="button" className="font-bold text-accent" onClick={() => go("today")}>Back to Today</button></p>;
  const { data } = e;
  const set = (part: Attributes) => practice ? setTrial({ ...data, ...part }) : edit(id, "event", { ...data, ...part });
  const lessons = list(data.takeaways).length ? list(data.takeaways) : [""];
  const summary = text(data.summary);
  const title = text(data.title);

  const finish = async () => {
    if (practice) {
      say("Your reminder works. Nothing was saved");
      return go("today");
    }
    setBusy(true);
    const takeaways = lessons.map((l) => l.trim()).filter(Boolean);
    const pictures = (data.pictures as Picture[] | undefined) ?? [];
    const when = pastDate(text(data.startsAt), text(data.timeZone) || undefined);
    edit(id, "event", { ...data, attendance: "attended", takeaways });
    if (places.includes("hackathon")) {
      edit(newId(), "hackathon", { ...blank("hackathon", ""), title, type: text(data.type) || "Hackathon", dateLabel: when, location: text(data.city), summary, takeaways, pictures, eventIds: [id] });
    }
    if (places.includes("certificate")) {
      edit(newId(), "certificate", { ...blank("certificate", ""), title, issuer: text(data.organizer), dateLabel: when, note: summary });
    }
    const result = await publish(id);
    setBusy(false);
    if (result !== "live" && result !== "later") return say(result);
    const drafts = places.length ? ". Drafts are ready in Content" : "";
    say((result === "live" ? "Published on your voyage and in Hackathons and events" : "Saved. It goes live once you're online") + drafts);
    go("today");
  };
  const leave = async () => {
    setBusy(true);
    say(practice ? "Your reminder works. Nothing was saved" : went === "later" ? putOff(e) : await skipped(e));
    setBusy(false);
    go("today");
  };
  return (
    <>
      <div className="mb-6 flex items-center gap-4">
        <Island name={text(data.island)} className="size-20" />
        <div>
          <h1 className="font-display text-xl font-extrabold text-balance">{title}</h1>
          <p className="text-sm text-muted">{practice ? "Practice run. Nothing here is saved" : "Saved on this device as you type"}</p>
        </div>
      </div>
      <div className="mb-6">
        <p aria-hidden="true" className="mb-2 font-bold">Did you attend?</p>
        <Segments label="Did you attend?" value={went} onChange={setWent} options={[{ id: "yes", name: "Yes" }, { id: "no", name: "No" }, { id: "later", name: "Later" }]} />
      </div>
      {went !== "yes" && (
        <>
          <p className="text-muted">{went === "no" ? "This event stays here, off your public voyage." : "You'll be asked again at 9 AM. Anything you already typed is kept."}</p>
          <Button look="main" className="mt-5 w-full" disabled={busy} onClick={leave}>{busy ? "Saving…" : went === "no" ? "I didn't attend" : "Ask me later"}</Button>
        </>
      )}
      {went === "yes" && <>
      <label className="block font-bold">
        What happened?
        <textarea rows={5} className={fieldClass} value={summary} onChange={(x) => set({ summary: x.target.value })} placeholder="Rough notes are fine" />
      </label>
      <WriteHelp name="Tidy up my notes" field="Summary of an event I attended" title={title} value={summary} onUse={(next) => set({ summary: next })} />

      <fieldset className="mt-5">
        <legend className="font-bold">Key takeaways</legend>
        {lessons.map((lesson, i) => (
          <div key={i} className="flex items-end gap-1">
            <input aria-label={`Takeaway ${i + 1}`} className={fieldClass} value={lesson} onChange={(x) => set({ takeaways: lessons.map((l, n) => (n === i ? x.target.value : l)) })} />
            {lessons.length > 1 && (
              <Button look="quiet" aria-label={`Remove takeaway ${i + 1}`} className="!px-3" onClick={() => set({ takeaways: lessons.filter((_, n) => n !== i) })}>
                <X aria-hidden="true" className="size-5" />
              </Button>
            )}
          </div>
        ))}
        <Button look="quiet" className="-ml-4" onClick={() => set({ takeaways: [...lessons, ""] })}><Plus aria-hidden="true" className="size-5" />Add another</Button>
      </fieldset>

      {!practice && <div className="mt-5">
        <PicturesField label="Photos" folder={`event/${id}`} value={(data.pictures as Picture[] | undefined) ?? []} onChange={(pictures) => set({ pictures })} />
      </div>}

      <fieldset className="mt-7">
        <legend className="font-bold">Want to add more?</legend>
        <p className="text-sm text-muted">It always joins your voyage and Hackathons and events. Each option you pick gets a filled-in draft.</p>
        {PLACES.map((p) => (
          <label key={p.id} className="flex min-h-14 items-center gap-3 border-b-2 border-line font-semibold">
            <input type="checkbox" className="size-6 accent-accent" checked={places.includes(p.id)} onChange={(x) => setPlaces(x.target.checked ? [...places, p.id] : places.filter((q) => q !== p.id))} />
            {p.name}
          </label>
        ))}
      </fieldset>
      <div className="mt-7 flex flex-wrap gap-2.5">
        <Button look="main" className="flex-1" disabled={!summary.trim() || busy} onClick={finish}>{busy ? "Publishing…" : practice ? "Finish practice" : "Publish"}</Button>
        {!practice && <Button onClick={() => go(`voyage/${id}`)}>Preview</Button>}
      </div>
      </>}
    </>
  );
}
