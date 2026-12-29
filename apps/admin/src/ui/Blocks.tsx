"use client";

import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { useState } from "react";
import type { Field } from "~/lib/forms";
import type { Attributes } from "~/lib/shapes";
import { Button, Sheet } from "./bits";
import { FieldInput } from "./Fields";

type Part = Pick<Field, "key" | "label" | "kind" | "note" | "max">;
interface BlockForm {
  name: string;
  blank: Attributes;
  fields?: Part[];
  /** A repeated group inside the block. */
  rows?: { key: string; one: string; blank: Attributes; fields: Part[] };
}
const t = (key: string, label: string, note?: string): Part => ({ key, label, kind: "text", note });
const long = (key: string, label: string): Part => ({ key, label, kind: "long" });

const BLOCKS: Record<string, BlockForm> = {
  text: { name: "Heading and text", blank: { heading: "", body: "" }, fields: [t("heading", "Heading"), long("body", "Text")] },
  timeline: { name: "Timeline", blank: { entries: [] }, rows: { key: "entries", one: "entry", blank: { label: "", title: "", body: "" }, fields: [t("label", "When"), t("title", "Title"), long("body", "What happened")] } },
  tags: { name: "Tag groups", blank: { groups: [] }, rows: { key: "groups", one: "group", blank: { name: "", tags: [] }, fields: [t("name", "Group name"), { key: "tags", label: "Tags", kind: "tags" }] } },
  roles: { name: "Role cards", blank: { roles: [] }, rows: { key: "roles", one: "role", blank: { title: "", character: "", body: "", accent: "#0284c7" }, fields: [t("title", "Role"), t("character", "Focus", "Like Backend & Data"), long("body", "What you do"), { key: "accent", label: "Color", kind: "color" }] } },
  photos: { name: "Photos", blank: { pictures: [] }, fields: [{ key: "pictures", label: "Photos", kind: "pictures" }] },
  progress: { name: "Progress list", blank: { entries: [] }, rows: { key: "entries", one: "entry", blank: { title: "", percent: 0, target: "" }, fields: [t("title", "Title"), { key: "percent", label: "Percent done", kind: "number", max: 100 }, t("target", "Target date")] } },
  facts: { name: "Facts", blank: { facts: [] }, rows: { key: "facts", one: "fact", blank: { label: "", value: "" }, fields: [t("label", "Label"), t("value", "Value")] } },
  now: {
    name: "Now",
    blank: { goalId: null, location: "", availability: "", showMusic: false },
    fields: [{ key: "goalId", label: "Currently building", kind: "goal", note: "Pick from your unclaimed goals" }, t("location", "Location"), t("availability", "Availability"), { key: "showMusic", label: "Show my last song", kind: "switch", note: "Connect Spotify in Settings" }],
  },
  quote: { name: "Quote", blank: { text: "", author: "" }, fields: [long("text", "Quote"), t("author", "Who said it")] },
  button: { name: "Button", blank: { label: "", href: "" }, fields: [t("label", "Button text"), t("href", "Link", "A web address, or /#gl-contact for the contact section")] },
};

const icon = "grid size-11 place-items-center rounded-lg text-muted disabled:opacity-30";
function Tools({ name, first, last, onMove, onRemove }: { name: string; first: boolean; last: boolean; onMove: (by: number) => void; onRemove: () => void }) {
  return (
    <span className="flex shrink-0">
      <button type="button" aria-label={`Move ${name} up`} disabled={first} onClick={() => onMove(-1)} className={icon}><ChevronUp className="size-5" /></button>
      <button type="button" aria-label={`Move ${name} down`} disabled={last} onClick={() => onMove(1)} className={icon}><ChevronDown className="size-5" /></button>
      <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className={icon}><X className="size-5" /></button>
    </span>
  );
}
const moved = <T,>(all: T[], from: number, by: number) => {
  const next = [...all];
  next.splice(from + by, 0, ...next.splice(from, 1));
  return next;
};

/** A page is a stack of blocks, each with its own small form. */
export function BlocksField({ value, folder, title, onChange }: { value: Attributes[]; folder: string; title: string; onChange: (next: Attributes[]) => void }) {
  const [adding, setAdding] = useState(false);
  const put = (i: number, part: Attributes) => onChange(value.map((b, n) => (n === i ? { ...b, ...part } : b)));
  const inputs = (fields: Part[], item: Attributes, set: (part: Attributes) => void) =>
    fields.map((f) => <FieldInput key={f.key} field={{ ...f, at: "site" }} place="site" item={item} set={set} folder={folder} title={title} />);
  return (
    <div>
      <h2 className="font-display text-xl font-extrabold">On this page</h2>
      <ol className="grid gap-4 pt-3">
        {value.map((block, i) => {
          const form = BLOCKS[String(block.type)];
          if (!form) return null;
          const { rows } = form;
          const items = rows ? ((block[rows.key] as Attributes[] | undefined) ?? []) : [];
          return (
            <li key={i} className="rounded-2xl border-2 border-line p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-bold">{form.name}</h3>
                <Tools name={form.name} first={i === 0} last={i === value.length - 1} onMove={(by) => onChange(moved(value, i, by))} onRemove={() => onChange(value.filter((_, n) => n !== i))} />
              </div>
              <div className="grid gap-4">
                {form.fields && inputs(form.fields, block, (part) => put(i, part))}
                {rows && (
                  <>
                    {items.map((item, r) => {
                      const put2 = (next: Attributes[]) => put(i, { [rows.key]: next });
                      return (
                        <fieldset key={r} className="grid gap-3 border-t-2 border-line pt-2">
                          <div className="flex items-center justify-between">
                            <legend className="contents text-sm font-bold text-muted">{rows.one[0].toUpperCase() + rows.one.slice(1)} {r + 1}</legend>
                            <Tools name={`${rows.one} ${r + 1}`} first={r === 0} last={r === items.length - 1} onMove={(by) => put2(moved(items, r, by))} onRemove={() => put2(items.filter((_, n) => n !== r))} />
                          </div>
                          {inputs(rows.fields, item, (part) => put2(items.map((x, n) => (n === r ? { ...x, ...part } : x))))}
                        </fieldset>
                      );
                    })}
                    <Button look="quiet" className="-ml-4 justify-self-start" onClick={() => put(i, { [rows.key]: [...items, rows.blank] })}><Plus aria-hidden="true" className="size-5" />Add {rows.one === "entry" ? "an entry" : `a ${rows.one}`}</Button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <Button className="mt-4 w-full" onClick={() => setAdding(true)}><Plus aria-hidden="true" className="size-5" />Add a block</Button>
      <Sheet open={adding} title="Add a block" onClose={() => setAdding(false)}>
        <ul className="grid grid-cols-2 gap-2.5">
          {Object.entries(BLOCKS).map(([type, form]) => (
            <li key={type}>
              <button type="button" className="press min-h-14 w-full rounded-xl bg-tint px-4 text-left font-bold" onClick={() => { onChange([...value, { type, ...form.blank }]); setAdding(false); }}>{form.name}</button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}
