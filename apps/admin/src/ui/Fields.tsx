"use client";

import { Plus, Shuffle, X } from "lucide-react";
import { useId } from "react";
import { CrewFlag } from "@/components/portfolio/CrewFlag";
import { SEA_ISLANDS } from "@/components/portfolio/seaChartIslands";
import { PIRATE_FLAGS } from "@content/types";
import { pickIsland } from "~/lib/events";
import { ended, list, text, titleOf, type Field, type Place } from "~/lib/forms";
import type { Attributes, ItemKind, Picture } from "~/lib/shapes";
import { entries, useStore } from "~/lib/store";
import { fromInput, toInput } from "~/lib/when";
import { Button, Island, Switch, fieldClass } from "./bits";
import { BlocksField } from "./Blocks";
import { FileField, PictureField, PicturesField } from "./Media";
import { WriteHelp } from "./Write";

const ICON_NAMES: Record<string, string> = { sunny: "Sunny", logpose: "Log Pose", poneglyph: "Poneglyph", grandline: "Grand Line" };
const COLORS = ["#6d28d9", "#d97706", "#0d9488", "#b4232a", "#2563eb", "#be185d"];

const pictures = (value: unknown) => (Array.isArray(value) ? (value as Picture[]) : []);

/** A list of Rey's own items to point at. */
function Pick({ kind, value, skip, input, onChange }: { kind: ItemKind; value: string; skip?: (data: Attributes) => boolean; input: object; onChange: (id: string | null) => void }) {
  const all = entries(useStore(), kind).filter((e) => e.id === value || !skip?.(e.data));
  return (
    <select {...input} value={value} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">None</option>
      {all.map((e) => <option key={e.id} value={e.id}>{titleOf(kind, e.id, e.data) || "Untitled"}{e.row?.published ? "" : " (not live yet)"}</option>)}
    </select>
  );
}

interface Props {
  field: Field;
  place: Place;
  item: Attributes;
  set: (part: Attributes) => void;
  /** Where this item's files go. */
  folder: string;
  title: string;
}
export function FieldInput({ field, place, item, set, folder, title }: Props) {
  const id = useId();
  const value = item[field.key];
  const change = (next: unknown) => set({ [field.key]: next });
  const also = field.at === "both" ? (place === "site" ? "Also changes the modal" : "Also changes the site") : "";
  const note = [field.note, also].filter(Boolean).join(". ");
  const hint = note ? <p id={`${id}-note`} className="mt-1 text-sm text-muted">{note}</p> : null;
  const input = { id, "aria-describedby": note ? `${id}-note` : undefined, className: fieldClass };
  const label = <label htmlFor={id} className="font-bold">{field.label}</label>;

  switch (field.kind) {
    case "switch":
      return <Switch label={field.label} note={note} on={value === true} onChange={change} />;
    case "long":
      return (
        <div>
          {label}
          <textarea {...input} rows={5} value={text(value)} onChange={(e) => change(e.target.value)} />
          {hint}
          <WriteHelp field={field.label} title={title} value={text(value)} onUse={change} />
        </div>
      );
    case "own": {
      const own = text(value) !== "";
      return (
        <div>
          <p className="font-bold">{field.label}</p>
          <Switch label="Same as on the site" on={!own} onChange={(same) => change(same ? "" : text(item.summary) || " ")} />
          {own && <textarea {...input} aria-label={`${field.label} in the modal`} rows={6} value={text(value)} onChange={(e) => change(e.target.value || " ")} />}
        </div>
      );
    }
    case "choice": {
      const cur = text(value);
      const opts = field.options ?? [];
      const known = !field.labels || opts.includes(cur);
      const items = field.labels ? opts : [...new Set([...opts, cur])].filter(Boolean);
      return (
        <div>
          {label}
          <select {...input} value={known ? cur : ""} onChange={(e) => e.target.value && change(e.target.value)}>
            {!known && <option value="" disabled>Choose…</option>}
            {items.map((o) => <option key={o} value={o}>{field.labels?.[o] ?? o}</option>)}
          </select>
          {hint}
        </div>
      );
    }
    case "suggest":
      return (
        <div>
          {label}
          <input {...input} list={`${id}-list`} value={text(value)} onChange={(e) => change(e.target.value)} />
          <datalist id={`${id}-list`}>{field.options?.map((o) => <option key={o} value={o} />)}</datalist>
          {hint}
        </div>
      );
    case "project":
    case "goal":
      return (
        <div>
          {label}
          <Pick kind={field.kind} value={text(value)} skip={field.kind === "goal" ? (goal) => goal.claimed === true : undefined} input={input} onChange={change} />
          {hint}
        </div>
      );
    case "event":
      return (
        <div>
          {label}
          <Pick kind="event" value={list(value)[0] ?? ""} skip={(e) => !ended(e)} input={input} onChange={(picked) => change(picked ? [picked] : [])} />
          {hint}
        </div>
      );
    case "when": {
      const zone = text(item.timeZone) || undefined;
      return (
        <div>
          {label}
          <input {...input} type="datetime-local" value={toInput(text(value), zone)} onChange={(e) => change(e.target.value ? fromInput(e.target.value, zone) : "")} />
          {hint}
        </div>
      );
    }
    case "flag":
      return (
        <fieldset>
          <legend className="font-bold">{field.label}</legend>
          <div className="mt-1.5 grid grid-cols-4 gap-2 sm:grid-cols-5">
            {PIRATE_FLAGS.map((flag) => (
              <button key={flag} type="button" aria-label={flag} aria-pressed={value === flag} onClick={() => change(flag)} className={`press grid place-items-center rounded-xl border-2 p-1.5 ${value === flag ? "border-accent bg-tint" : "border-line"}`}>
                <CrewFlag friend={{ accentHex: text(item.accent), flag }} className="w-full" />
              </button>
            ))}
          </div>
        </fieldset>
      );
    case "blocks":
      return <BlocksField value={Array.isArray(value) ? (value as Attributes[]) : []} folder={folder} title={title} onChange={change} />;
    case "picture":
      return <PictureField label={field.label} note={note} value={(value as Picture | null) ?? null} folder={folder} onChange={change} />;
    case "tags":
    case "lines": {
      const rows = list(value);
      const tags = field.kind === "tags";
      return (
        <fieldset aria-describedby={input["aria-describedby"]}>
          <legend className="font-bold">{field.label}</legend>
          {hint}
          <div className={tags ? "mt-1.5 grid grid-cols-2 gap-x-2.5" : ""}>
            {rows.map((row, i) => (
              <div key={i} className="relative">
                <input aria-label={`${field.label} ${i + 1}`} className={`${fieldClass} pr-12`} value={row} onChange={(e) => change(rows.map((r, n) => (n === i ? e.target.value : r)))} />
                <button type="button" aria-label={`Remove ${row || `item ${i + 1}`}`} onClick={() => change(rows.filter((_, n) => n !== i))} className="absolute right-0 bottom-0 grid size-12 place-items-center text-muted">
                  <X aria-hidden="true" className="size-5" />
                </button>
              </div>
            ))}
          </div>
          <Button look="quiet" className="-ml-4" onClick={() => change([...rows, ""])}><Plus aria-hidden="true" className="size-5" />Add another</Button>
        </fieldset>
      );
    }
    case "logo": {
      const logo = (value as Picture | null) ?? null;
      return (
        <fieldset>
          <legend className="font-bold">{field.label}</legend>
          {!logo && (
            <div className="mt-1.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {field.options?.map((o) => (
                <button key={o} type="button" aria-pressed={item.icon === o} onClick={() => set({ icon: o })} className={`press min-h-12 rounded-xl border-2 px-2 text-sm font-bold ${item.icon === o ? "border-accent bg-tint text-ink" : "border-line text-muted"}`}>
                  {ICON_NAMES[o]}
                </button>
              ))}
            </div>
          )}
          <PictureField small label="" value={logo} folder={folder} onChange={change} />
        </fieldset>
      );
    }
    case "pictures":
      return <PicturesField label={field.label} value={pictures(value)} folder={folder} onChange={change} />;
    case "file":
      return <FileField label={field.label} note={note} value={text(value)} folder={folder} onChange={change} />;
    case "island":
      return (
        <div className="flex items-center gap-4">
          <Island name={text(value)} className="size-20" />
          <div className="min-w-0 flex-1">
            <p className="font-bold">{SEA_ISLANDS[text(value) as keyof typeof SEA_ISLANDS]}</p>
            <Button look="quiet" className="-ml-4" onClick={() => change(pickIsland(folder.split("/")[1], text(item.startsAt)))}>
              <Shuffle aria-hidden="true" className="size-5" />Another island
            </Button>
          </div>
        </div>
      );
    case "color": {
      const palette = field.options ?? COLORS;
      return (
        <fieldset>
          <legend className="font-bold">{field.label}</legend>
          <div className="mt-1.5 flex flex-wrap gap-2.5">
            {[...new Set([...palette, text(value).toLowerCase()])].filter(Boolean).map((c) => (
              <button key={c} type="button" aria-label={c} aria-pressed={text(value).toLowerCase() === c} onClick={() => change(c)} className={`press size-12 rounded-xl border-2 ${text(value).toLowerCase() === c ? "border-ink ring-2 ring-accent" : "border-line"}`} style={{ backgroundColor: c }} />
            ))}
            <input type="color" aria-label="Another color" value={/^#[0-9a-f]{6}$/i.test(text(value)) ? text(value) : palette[0]} onChange={(e) => change(e.target.value)} className="size-12 rounded-xl border-2 border-line bg-surface p-1.5" />
          </div>
        </fieldset>
      );
    }
    default:
      return (
        <div>
          {label}
          <input
            {...input}
            type={field.kind}
            min={field.kind === "number" ? 0 : undefined}
            max={field.kind === "number" ? field.max : undefined}
            value={text(value)}
            onChange={(e) => {
              if (field.kind !== "number") return change(e.target.value);
              const n = Number(e.target.value);
              change(field.max !== undefined ? Math.min(field.max, Math.max(0, n)) : n);
            }}
          />
          {hint}
        </div>
      );
  }
}
