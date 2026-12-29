"use client";

import { ArrowLeft, Ellipsis, Moon, Sparkles, Sun } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ContentRow } from "@/lib/content/types";
import { SECTION_IDS, type WordingKey } from "@/lib/content/wording";
import { db, siteUrl, studio } from "~/lib/db";
import { newEvent } from "~/lib/events";
import { addPicture, heldFiles } from "~/lib/files";
import { PARTS, blank, flat, formOf, newId, shows, text, titleOf, unflat, type Place } from "~/lib/forms";
import { onPhone } from "~/lib/reminder";
import { PREVIEW_READY, isPreviewFit, isPreviewMove, type PreviewState } from "~/lib/preview";
import { go } from "~/lib/route";
import type { Attributes, ItemKind } from "~/lib/shapes";
import { edit, entries, entry, hide, publish, restore, settle, trash, useStore, type Row, type State } from "~/lib/store";
import { Button, Segments, Sheet, StatusMark, fieldClass } from "~/ui/bits";
import { FieldInput } from "~/ui/Fields";

// A phone app answers any address without a file ending with the app itself
const PREVIEW = onPhone() ? "/preview/index.html" : "/preview/";
const SIZES = { phone: 390, desktop: 1280 };
type Say = (text: string) => void;

/** The draft, then what it draws beside it: a linked project, the goals behind the Now page, the rest of the crew. */
function previewRows(s: State, kind: ItemKind, id: string, data: Attributes): ContentRow[] {
  const beside: Partial<Record<ItemKind, ItemKind>> = { hackathon: "project", logbook_page: "goal", nakama: "nakama", section: "certificate" };
  const other = beside[kind];
  const rows = other ? entries(s, other).filter((e) => e.id !== id && e.row?.published && !e.row.hidden) : [];
  const parts = kind === "logbook_page" ? entries(s, "section") : [];
  return [{ id, kind, position: 0, data }, ...[...rows, ...parts].map((e, i) => ({ id: e.id, kind: e.kind, position: i + 1, data: e.data }))];
}

function Preview({ kind, id, place, rows, onMove }: { kind: ItemKind; id: string; place: Place; rows: ContentRow[]; onMove: (place: Place) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(0);
  const [size, setSize] = useState<keyof typeof SIZES>("phone");
  const [dark, setDark] = useState(false);
  const [over, setOver] = useState(false);
  const [room, setRoom] = useState({ w: 390, h: 700 });

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data === PREVIEW_READY) setReady((n) => n + 1);
      else if (isPreviewMove(e.data)) onMove(e.data.place);
      else if (isPreviewFit(e.data)) setOver(e.data.over);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onMove]);
  useEffect(() => {
    const watch = new ResizeObserver(([at]) => {
      const { width, height } = at.contentRect;
      if (width) setRoom({ w: width, h: height });
    });
    if (box.current) watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    void heldFiles(rows[0].data).then((held) => {
      const state: PreviewState = { type: "portfolio-preview", theme: dark ? "blackbeard" : "gear5", kind, id, place, rows, held };
      if (live) frame.current?.contentWindow?.postMessage(state, location.origin);
    });
    return () => { live = false; };
  }, [ready, dark, kind, id, place, rows]);

  const width = SIZES[size];
  const scale = Math.min(1, room.w / width);
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <Segments label="Preview size" value={size} onChange={setSize} options={[{ id: "phone", name: "Phone" }, { id: "desktop", name: "Desktop" }]} />
        <Button look="quiet" aria-label={dark ? "Preview in light" : "Preview in dark"} onClick={() => setDark(!dark)}>
          {dark ? <Sun aria-hidden="true" className="size-5" /> : <Moon aria-hidden="true" className="size-5" />}
        </Button>
      </div>
      {over && <p role="status" className="rounded-xl border-2 border-warn px-3 py-2 text-sm font-semibold">Longer than a {size === "phone" ? "phone" : "computer"} screen, and every page grows to match it. Shorten it or move part of it to a new page.</p>}
      <div ref={box} className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border-2 border-edge bg-tint">
        <iframe ref={frame} src={PREVIEW} title="How visitors will see it" className="absolute top-0 left-1/2 origin-top border-0" style={{ width, height: room.h / scale, transform: `translateX(-50%) scale(${scale})` }} />
      </div>
    </div>
  );
}

/** Suggests a friend's details from their website. Everything stays editable. */
function FillFromLink({ item, folder, set, say }: { item: Attributes; folder: string; set: (part: Attributes) => void; say: Say }) {
  const [url, setUrl] = useState(text(item.siteUrl));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const fill = async () => {
    setBusy(true);
    setProblem("");
    try {
      const { found, screenshot } = await studio<{ found: Attributes; screenshot: string }>({ action: "friend", url });
      const part = { ...found };
      if (screenshot) part.screenshot = await addPicture(await (await fetch(screenshot)).blob(), folder);
      set(part);
      say("Filled in. Check each field before you publish");
    } catch (error) {
      setProblem((error as Error).message);
    }
    setBusy(false);
  };
  return (
    <form className="rounded-2xl bg-tint p-4" onSubmit={(e) => { e.preventDefault(); void fill(); }}>
      <label className="block font-bold">
        Fill from their website
        <input type="text" inputMode="url" autoCapitalize="none" className={fieldClass} placeholder="theirsite.com" value={url} onChange={(e) => setUrl(e.target.value)} />
      </label>
      <p className="mt-1 text-sm text-muted">Optional. Replaces the fields it can read and takes a picture of the site.</p>
      <Button type="submit" className="mt-3" disabled={busy || !url.trim()}><Sparkles aria-hidden="true" className="size-5" />{busy ? "Reading the site…" : "Fill in"}</Button>
      {problem && <p role="alert" className="mt-2 text-sm font-semibold text-bad">{problem}</p>}
    </form>
  );
}

const plain = (value: unknown): string =>
  Array.isArray(value) ? (value.length ? value.map(plain).join(", ") : "Empty")
    : value && typeof value === "object" ? Object.values(value).map(plain).filter(Boolean).join(", ")
      : value === true ? "Yes" : value === false ? "No" : text(value) || "Empty";

function Conflict({ kind, id, mine, theirs }: { kind: ItemKind; id: string; mine: Attributes; theirs: Row }) {
  const [a, b] = [flat(kind, id, mine), flat(kind, id, theirs.draft)];
  const fields = formOf(kind, id).fields.filter((f) => JSON.stringify(a[f.key] ?? "") !== JSON.stringify(b[f.key] ?? ""));
  return (
    <section role="alert" className="mb-5 rounded-2xl border-2 border-warn p-4">
      <h2 className="font-display text-lg font-extrabold">This was also changed on another device</h2>
      <div className="mt-2 grid max-h-72 gap-3 overflow-y-auto">
        {fields.map((f) => (
          <div key={f.key}>
            <p className="font-bold">{f.label}</p>
            <p className="line-clamp-4 text-sm"><span className="text-muted">This device: </span>{plain(a[f.key])}</p>
            <p className="line-clamp-4 text-sm"><span className="text-muted">The other: </span>{plain(b[f.key])}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Button look="main" onClick={() => settle(id, "mine")}>Keep this device&apos;s</Button>
        <Button onClick={() => settle(id, "theirs")}>Use the other one</Button>
      </div>
    </section>
  );
}

const SECTION_PAGES: Record<WordingKey, string> = {
  hero: "", projects: "", logbook: "", contact: "", details: "",
  hackathons: "honors", certificates: "honors",
  voyage: "voyage", goals: "voyage",
  nakama: "crew", comments: "crew",
};
const SECTION_ANCHORS: Partial<Record<WordingKey, string>> = {
  contact: "gl-contact",
  ...Object.fromEntries(Object.entries(SECTION_IDS).map(([anchor, key]) => [key, anchor])),
};

interface Version { id: string; published_at: string; data: Attributes }
function More({ kind, id, open, onClose, back, say }: { kind: ItemKind; id: string; open: boolean; onClose: () => void; back: string; say: Say }) {
  const s = useStore();
  const at = entry(s, id);
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [sure, setSure] = useState(false);
  const offline = "That needs a connection. Try again when you're online";
  useEffect(() => {
    setVersions(null);
    setSure(false);
    if (open) void db.from("content_versions").select("id, published_at, data").eq("item_id", id).order("published_at", { ascending: false }).limit(20).then(({ data }) => setVersions((data as Version[] | null) ?? []));
  }, [open, id]);
  const live = Boolean(at?.row?.published);
  const sectionKey = kind === "section" ? PARTS[id]?.key : undefined;
  const page = sectionKey
    ? `${SECTION_PAGES[sectionKey]}${SECTION_ANCHORS[sectionKey] ? `#${SECTION_ANCHORS[sectionKey]}` : ""}`
    : { project: "", logbook_page: "", hackathon: "honors", certificate: "honors", event: "voyage", goal: "voyage", nakama: "crew", section: "" }[kind];
  return (
    <Sheet open={open} title="More" onClose={onClose}>
      <div className="grid gap-2.5">
        {live && siteUrl && <a className="press inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-edge bg-surface px-4 font-bold" href={`${siteUrl}/${page}`} target="_blank" rel="noreferrer">See it on the site</a>}
        {live && (kind !== "section" || at!.row!.hidden) && (
          <Button onClick={async () => { const next = !at!.row!.hidden; say((await hide(id, next)) ? (next ? "Hidden from the site" : "Back on the site") : offline); onClose(); }}>
            {at!.row!.hidden ? "Show on the site again" : "Hide from the site"}
          </Button>
        )}
        {kind !== "section" && at && (
          <Button className="!text-bad" onClick={async () => {
            if (live && !sure) return setSure(true);
            const ok = await trash(id);
            onClose();
            if (ok) go(back);
            say(ok ? "Moved to Trash for 30 days" : offline);
          }}>
            {sure ? "Yes, take it off the site" : "Move to Trash"}
          </Button>
        )}
      </div>
      <h3 className="mt-6 font-bold">Earlier versions</h3>
      <ul>
        {versions?.map((v, i) => (
          <li key={v.id} className="flex min-h-14 items-center justify-between gap-3 border-b-2 border-line last:border-b-0">
            <span>{new Date(v.published_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}{i === 0 ? ", the live one" : ""}</span>
            <Button look="quiet" onClick={async () => { say((await restore(id, v.id)) ? "Brought back as a draft. Publish to make it live" : offline); onClose(); }}>Bring back</Button>
          </li>
        ))}
      </ul>
      {versions?.length === 0 && <p className="text-muted">Each time you publish, a copy is kept here.</p>}
      {!versions && <p className="text-muted">Loading…</p>}
    </Sheet>
  );
}

/** A finished goal keeps its lantern, stamped Claimed, and can start a project or a certificate. */
function Claim({ id, data, say }: { id: string; data: Attributes; say: Say }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState<string[]>([]);
  if (data.claimed) return <Button className="justify-self-start" onClick={() => edit(id, "goal", { ...data, claimed: false })}>Mark as open again</Button>;
  const claim = async () => {
    const title = text(data.title);
    edit(id, "goal", { ...data, claimed: true });
    if (to.includes("project")) edit(newId(), "project", { ...blank("project", ""), title, summary: text(data.why) });
    if (to.includes("certificate")) edit(newId(), "certificate", { ...blank("certificate", ""), title, note: text(data.why) });
    setOpen(false);
    const result = await publish(id);
    say(result === "live" ? `Claimed${to.length ? ". Drafts are ready in Content" : ""}` : result === "later" ? "Saved. It goes live once you're online" : result);
  };
  return (
    <>
      <Button className="justify-self-start" disabled={!text(data.title).trim()} onClick={() => setOpen(true)}>Mark as claimed</Button>
      <Sheet open={open} title="Goal claimed" onClose={() => setOpen(false)}>
        <p className="text-muted">Its lantern gets a Claimed stamp and moves under the Claimed filter. Start a draft from it too?</p>
        {[["project", "Project"], ["certificate", "Certificate"]].map(([key, name]) => (
          <label key={key} className="flex min-h-14 items-center gap-3 border-b-2 border-line font-semibold">
            <input type="checkbox" className="size-6 accent-accent" checked={to.includes(key)} onChange={(e) => setTo(e.target.checked ? [...to, key] : to.filter((x) => x !== key))} />
            {name}
          </label>
        ))}
        <Button look="main" className="mt-4 w-full" onClick={claim}>Claim and publish</Button>
      </Sheet>
    </>
  );
}

function missing(kind: ItemKind, item: Attributes): string {
  if (kind === "event") {
    if (!item.startsAt || !item.endsAt) return "Add when it starts and ends";
    if (Date.parse(text(item.endsAt)) <= Date.parse(text(item.startsAt))) return "The end must be after the start";
    if (!text(item.city).trim()) return "Add the city";
  }
  if (kind === "nakama" && !text(item.siteUrl).trim()) return "Add their portfolio link";
  return "";
}

/**
 * One item, in the places visitors meet it: its card on the site, and the modal the card opens.
 * On a phone the form and the preview take turns; on a computer they sit side by side.
 */
export function Editor({ kind, id, back, say }: { kind: ItemKind; id: string; back: { to: string; name: string }; say: Say }) {
  const s = useStore();
  const form = formOf(kind, id);
  const at = entry(s, id);
  // A new item exists only once something is typed
  const [fresh] = useState(() => (kind === "event" ? newEvent(id) : blank(kind, id)));
  const data = at?.data ?? fresh;
  const item = useMemo(() => flat(kind, id, data), [kind, id, data]);
  const [place, setPlace] = useState<Place>("site");
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const latest = useRef(item);
  latest.current = item;
  const set = (part: Attributes) => {
    latest.current = { ...latest.current, ...part };
    edit(id, kind, unflat(kind, id, latest.current));
  };
  const rows = useMemo(() => previewRows(s, kind, id, data), [s, kind, id, data]);
  const title = titleOf(kind, id, data);
  const folder = `${kind}/${id}`;
  const status = at?.status ?? (kind === "section" ? "live" : "draft");
  const lack = missing(kind, item);
  const { conflict, problem } = at?.waiting ?? {};
  if (s.rows[id]?.deleted_at) return <p className="py-10 text-center text-muted">This is in Trash. <button type="button" className="font-bold text-accent" onClick={() => go("settings")}>Open Trash</button></p>;

  const send = async () => {
    if (lack) return say(lack);
    setBusy(true);
    const result = await publish(id);
    setBusy(false);
    say(result === "live" ? `${title} is live` : result === "later" ? "Saved. It goes live once you're online" : result);
  };
  return (
    <div className="lg:grid lg:h-[calc(100dvh-5.5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-8">
      <div className="lg:flex lg:min-h-0 lg:flex-col">
        <div className="mb-1 flex items-center justify-between">
          <Button look="quiet" className="-ml-4" onClick={() => go(back.to)}><ArrowLeft aria-hidden="true" className="size-5" />{back.name}</Button>
          {at && <Button look="quiet" aria-label="More actions" onClick={() => setMore(true)}><Ellipsis aria-hidden="true" className="size-6" /></Button>}
        </div>
        <h1 className="mb-4 font-display text-2xl font-extrabold tracking-tight text-balance lg:text-3xl">{title || (kind === "section" ? PARTS[id]?.name : "Untitled")}</h1>
        {conflict && <Conflict kind={kind} id={id} mine={data} theirs={conflict} />}
        {problem && <p role="alert" className="mb-4 rounded-xl border-2 border-bad p-3 font-semibold text-bad">{problem}</p>}
        {form.modal && (
          <div role="group" aria-label="Where visitors see it" className="mb-5 grid grid-cols-2 border-b-2 border-line">
            {(["site", "modal"] as const).map((p) => (
              <button key={p} type="button" aria-pressed={place === p} onClick={() => setPlace(p)} className={`-mb-0.5 min-h-14 border-b-4 px-2 pb-1.5 text-left ${place === p ? "border-accent text-ink" : "border-transparent text-muted"}`}>
                <span className="block font-bold">{p === "site" ? "On the site" : "In the modal"}</span>
                <span className="block text-sm text-muted">{form[p]}</span>
              </button>
            ))}
          </div>
        )}
        <div key={place} className={`${view === "preview" ? "max-lg:hidden" : ""} grid content-start gap-5 pb-28 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-1`}>
          {place === "modal" && form.modalNote && <p className="text-muted">{form.modalNote}</p>}
          {kind === "nakama" && <FillFromLink item={item} folder={folder} set={set} say={say} />}
          {form.fields.filter((f) => shows(f, place, item)).map((f) => (
            <FieldInput key={f.key} field={f} place={place} item={item} set={set} folder={folder} title={title} />
          ))}
          {kind === "goal" && place === "site" && <Claim id={id} data={data} say={say} />}
        </div>
      </div>
      <div className={`${view === "edit" ? "max-lg:hidden" : ""} max-lg:h-[calc(100dvh-18.5rem)] max-lg:min-h-80 lg:min-h-0 lg:pb-20`}>
        <Preview kind={kind} id={id} place={form.modal ? place : "site"} rows={rows} onMove={setPlace} />
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 flex min-h-18 items-center gap-3 border-t-2 border-line bg-surface px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:left-[232px] lg:px-6">
        <div className="lg:hidden">
          <Segments label="Editor view" value={view} onChange={setView} options={[{ id: "edit", name: "Edit" }, { id: "preview", name: "Preview" }]} />
        </div>
        <div className={`flex min-w-0 flex-1 items-center gap-3 ${status === "live" ? "justify-end lg:justify-start" : "max-lg:hidden"}`}>
          <StatusMark status={status} />
          {at && status !== "live" && <span className="text-sm text-muted">{at.waiting ? (s.online ? "Saving…" : "Saved on this device") : "Saved"}</span>}
        </div>
        {(status === "draft" || status === "changed") && (
          <Button look="main" className="max-lg:ml-auto" disabled={!title || !at || busy || Boolean(conflict)} onClick={send}>{busy ? "Publishing…" : "Publish"}</Button>
        )}
      </div>
      <More kind={kind} id={id} open={more} onClose={() => setMore(false)} back={back.to} say={say} />
    </div>
  );
}
