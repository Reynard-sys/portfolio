"use client";

import { ArrowLeft, ChevronRight, GripVertical, Plus, Search } from "lucide-react";
import { useRef, useState } from "react";
import { PARTS, SECTIONS, blank, newId, noteOf, titleOf } from "~/lib/forms";
import { go } from "~/lib/route";
import { entries, entry, reorder, useStore, type Entry, type State } from "~/lib/store";
import { Button, StatusMark, fieldClass } from "~/ui/bits";
import { Title } from "~/ui/Shell";

const EMPTY: Record<string, { title: string; note: string; add: string }> = {
  goals: { title: "No goals written yet", note: "Visitors see one unlit lantern waiting at the pier until you publish your first goal.", add: "Add a goal" },
};
/** Fixed parts are always listed, whether or not Rey has changed them. */
const rowsOf = (s: State, section: (typeof SECTIONS)[number]): Entry[] =>
  section.kind === "section"
    ? Object.keys(PARTS).map((id) => entry(s, id) ?? { id, kind: "section" as const, data: blank("section", id), status: "live" as const })
    : entries(s, section.kind);

export function Sections() {
  const s = useStore();
  const fresh = s.comments.filter((c) => !c.reviewed_at && !c.removed_at).length + s.tips.filter((c) => !c.reviewed_at && !c.removed_at).length;
  const line = (id: string, name: string, count: number, said: string) => (
    <li key={id} className="border-b-2 border-line">
      <button type="button" onClick={() => go(id === "comments" ? "comments" : `content/${id}`)} className="flex min-h-16 w-full items-center gap-3 text-left">
        <span className="min-w-0 flex-1 font-semibold">{name}</span>
        {said && <span className="text-sm font-semibold text-warn">{said}</span>}
        <span className="text-muted tabular-nums">{count}</span>
        <ChevronRight aria-hidden="true" className="size-5 text-muted" />
      </button>
    </li>
  );
  return (
    <>
      <Title>Content</Title>
      <ul className="border-t-2 border-line">
        {SECTIONS.map((section) => {
          const rows = rowsOf(s, section);
          const open = rows.filter((r) => r.status === "draft" || r.status === "changed").length;
          return line(section.id, section.name, rows.length, open ? `${open} unpublished` : "");
        })}
        {line("comments", "Comments and goal tips", s.comments.length + s.tips.length, fresh ? `${fresh} new` : "")}
      </ul>
    </>
  );
}

export function Section({ id, say }: { id: string; say: (text: string) => void }) {
  const s = useStore();
  const [find, setFind] = useState("");
  const [drag, setDrag] = useState<{ id: string; order: string[] } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const section = SECTIONS.find((x) => x.id === id) ?? SECTIONS[0];
  const all = rowsOf(s, section);
  const order = drag?.order ?? all.map((r) => r.id);
  const sorted = order.map((x) => all.find((r) => r.id === x)).filter((r): r is Entry => Boolean(r));
  const rows = sorted.filter((r) => titleOf(r.kind, r.id, r.data).toLowerCase().includes(find.trim().toLowerCase()));
  const fixed = section.kind === "section";
  const empty = EMPTY[section.id] ?? { title: `No ${section.name.toLowerCase()} yet`, note: "Add the first one.", add: `Add a ${section.one}` };
  const add = () => go(`content/${section.id}/${newId()}`);
  const canMove = !fixed && !find && all.length > 1 && s.online && all.every((r) => r.row);

  const save = async (ids: string[]) => {
    if (!(await reorder(ids))) say("The new order wasn't saved. Check your connection");
  };
  const place = (moving: string, to: number, from = order) => {
    const next = from.filter((x) => x !== moving);
    next.splice(Math.max(0, Math.min(next.length, to)), 0, moving);
    return next;
  };
  const over = (y: number) => {
    const items = [...(listRef.current?.children ?? [])];
    const at = items.findIndex((el) => y < el.getBoundingClientRect().bottom);
    return at < 0 ? items.length - 1 : at;
  };

  return (
    <>
      <Button look="quiet" className="mb-2 -ml-4" onClick={() => go("content")}><ArrowLeft aria-hidden="true" className="size-5" />Content</Button>
      <div className="flex items-start justify-between gap-3">
        <Title>{section.name}</Title>
        {!fixed && all.length > 0 && <Button look="main" onClick={add}><Plus aria-hidden="true" className="size-5" />Add</Button>}
      </div>
      {all.length === 0 && (
        <div className="rounded-2xl bg-tint px-6 py-10 text-center">
          <p className="font-display text-xl font-extrabold">{empty.title}</p>
          <p className="mx-auto mt-1 mb-5 max-w-sm text-muted">{empty.note}</p>
          <Button look="main" onClick={add}>{empty.add}</Button>
        </div>
      )}
      {all.length > 6 && (
        <label className="relative mb-2 block">
          <span className="sr-only">Search {section.name}</span>
          <Search aria-hidden="true" className="absolute top-5 left-3.5 size-5 text-muted" />
          <input type="search" className={`${fieldClass} pl-11`} placeholder="Search" value={find} onChange={(e) => setFind(e.target.value)} />
        </label>
      )}
      <ul ref={listRef}>
        {rows.map((r, i) => {
          const title = titleOf(r.kind, r.id, r.data) || "Untitled";
          return (
            <li key={r.id} className={`flex items-center border-b-2 border-line last:border-b-0 ${drag?.id === r.id ? "bg-tint" : ""}`}>
              {canMove && (
                <button
                  type="button"
                  aria-label={`Move ${title}. Use the up and down arrow keys`}
                  className="-ml-2 grid h-14 w-10 shrink-0 cursor-grab touch-none place-items-center text-muted"
                  onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ id: r.id, order }); }}
                  onPointerMove={(e) => { if (drag) { const next = place(drag.id, over(e.clientY)); if (next.join() !== order.join()) setDrag({ ...drag, order: next }); } }}
                  onPointerUp={() => { if (drag && drag.order.join() !== all.map((x) => x.id).join()) void save(drag.order); setDrag(null); }}
                  onPointerCancel={() => setDrag(null)}
                  onKeyDown={(e) => {
                    const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
                    if (!by) return;
                    e.preventDefault();
                    void save(place(r.id, i + by));
                  }}
                >
                  <GripVertical aria-hidden="true" className="size-5" />
                </button>
              )}
              <button type="button" onClick={() => go(`content/${section.id}/${r.id}`)} className="flex min-h-18 min-w-0 flex-1 items-center gap-3 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-muted">{noteOf(r.kind, r.id, r.data)}</span>
                </span>
                <StatusMark status={r.status} />
              </button>
            </li>
          );
        })}
      </ul>
      {find && rows.length === 0 && <p className="py-8 text-center text-muted">Nothing matches “{find}”.</p>}
    </>
  );
}
