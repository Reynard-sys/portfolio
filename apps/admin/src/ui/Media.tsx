"use client";

import { ChevronLeft, ChevronRight, FileUp, ImagePlus, X } from "lucide-react";
import { useId, useState } from "react";
import { addDocument, addPicture, useFileUrl } from "~/lib/files";
import type { Picture } from "~/lib/shapes";
import { fieldClass } from "./bits";

const MOST = 10;
// "relative" keeps the hidden file input inside its box. Without it the input stretches the page
const drop = "press relative mt-1.5 flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed border-line px-4 font-semibold text-muted focus-within:border-accent";
const icon = "grid size-11 place-items-center rounded-lg text-muted disabled:opacity-30";

export function Thumb({ path, className = "" }: { path: string; className?: string }) {
  const url = useFileUrl(path);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" decoding="async" className={`object-contain ${className}`} /> : <span className={`block bg-tint ${className}`} />;
}

function usePicker(take: (files: File[]) => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const pick = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    setProblem("");
    try {
      await take(files);
    } catch (error) {
      setProblem((error as Error).message);
    }
    setBusy(false);
  };
  return { busy, problem, pick };
}
function Drop({ label, accept, many, busy, tall, doc, onPick }: { label: string; accept: string; many?: boolean; busy: boolean; tall?: boolean; doc?: boolean; onPick: (files: File[]) => void }) {
  const Icon = doc ? FileUp : ImagePlus;
  return (
    <label className={`${drop} ${tall ? "min-h-24" : "min-h-14"}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onPick([...e.dataTransfer.files]); }}>
      <Icon aria-hidden="true" className="size-6 shrink-0" />
      {busy ? "Preparing…" : label}
      <input type="file" className="sr-only" accept={accept} multiple={many} disabled={busy} onChange={(e) => { onPick([...(e.target.files ?? [])]); e.target.value = ""; }} />
    </label>
  );
}
const Problem = ({ text }: { text: string }) => (text ? <p role="alert" className="mt-1 text-sm font-semibold text-bad">{text}</p> : null);

export function PicturesField({ label, value, folder, onChange }: { label: string; value: Picture[]; folder: string; onChange: (next: Picture[]) => void }) {
  const { busy, problem, pick } = usePicker(async (files) => {
    const room = MOST - value.length;
    const added: Picture[] = [];
    for (const file of files.slice(0, room)) added.push(await addPicture(file, folder));
    onChange([...value, ...added]);
    if (files.length > room) throw new Error(`Only ${MOST} pictures fit, so the rest were left out.`);
  });
  const move = (from: number, to: number) => {
    const next = [...value];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  return (
    <fieldset>
      <legend className="font-bold">{label}</legend>
      <ul className="grid gap-3">
        {value.map((p, i) => (
          <li key={p.path} className="mt-1.5 flex gap-3 rounded-xl border-2 border-line p-2.5">
            <Thumb path={p.path} className="aspect-[4/3] w-28 shrink-0 rounded-lg bg-tint" />
            <div className="min-w-0 flex-1">
              <input aria-label={`Caption of picture ${i + 1}`} placeholder="Caption" className={`${fieldClass} !mt-0`} value={p.caption} onChange={(e) => onChange(value.map((x, n) => (n === i ? { ...x, caption: e.target.value } : x)))} />
              <div className="flex justify-end">
                <button type="button" aria-label={`Move picture ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)} className={icon}><ChevronLeft className="size-5" /></button>
                <button type="button" aria-label={`Move picture ${i + 1} later`} disabled={i === value.length - 1} onClick={() => move(i, i + 1)} className={icon}><ChevronRight className="size-5" /></button>
                <button type="button" aria-label={`Remove picture ${i + 1}`} onClick={() => onChange(value.filter((_, n) => n !== i))} className={icon}><X className="size-5" /></button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {value.length < MOST && <Drop tall={!value.length} many busy={busy} accept="image/*" label={value.length ? "Add more pictures" : `Add up to ${MOST} pictures`} onPick={pick} />}
      <Problem text={problem} />
    </fieldset>
  );
}

export function PictureField({ label, note, value, folder, small, onChange }: { label: string; note?: string; value: Picture | null; folder: string; small?: boolean; onChange: (next: Picture | null) => void }) {
  const { busy, problem, pick } = usePicker(async ([file]) => onChange(await addPicture(file, folder, small ? 512 : 1600)));
  return (
    <div>
      {label && <p className="font-bold">{label}</p>}
      {value && (
        <div className="mt-1.5 flex items-center gap-3">
          <Thumb path={value.path} className={`${small ? "size-20" : "aspect-[3/2] w-40"} rounded-xl border-2 border-line bg-tint`} />
          <button type="button" className="press min-h-11 px-3 font-bold text-bad" onClick={() => onChange(null)}>Remove</button>
        </div>
      )}
      <Drop busy={busy} accept="image/*" label={value ? "Choose another" : small ? "Upload a logo instead" : "Add a picture"} onPick={pick} />
      <Problem text={problem} />
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}

export function FileField({ label, note, value, folder, onChange }: { label: string; note?: string; value: string; folder: string; onChange: (next: string | null) => void }) {
  const id = useId();
  const url = useFileUrl(value);
  const { busy, problem, pick } = usePicker(async ([file]) => onChange(await addDocument(file, folder)));
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="font-bold">{label}</p>
      {value && (
        <p className="flex min-h-12 items-center gap-2">
          <a href={url || undefined} target="_blank" rel="noreferrer" className="font-semibold text-accent underline">Open the file</a>
          <button type="button" className="press min-h-11 px-3 font-bold text-bad" onClick={() => onChange(null)}>Remove</button>
        </p>
      )}
      <Drop doc busy={busy} accept="application/pdf,image/*" label={value ? "Replace the file" : "Upload the certificate"} onPick={pick} />
      <Problem text={problem} />
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}
