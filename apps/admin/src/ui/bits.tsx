"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Status } from "~/lib/store";

type Look = "main" | "plain" | "quiet";
const LOOKS: Record<Look, string> = {
  main: "border-2 border-edge bg-accent text-on-accent",
  plain: "border-2 border-edge bg-surface text-ink",
  quiet: "text-accent",
};

export function Button({ look = "plain", className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look }) {
  return (
    <button
      type="button"
      className={`press inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 font-bold whitespace-nowrap disabled:opacity-50 ${LOOKS[look]} ${className}`}
      {...rest}
    />
  );
}

const STATUS: Record<Status, { name: string; tone: string }> = {
  live: { name: "Live", tone: "text-good" },
  changed: { name: "Unpublished changes", tone: "text-warn" },
  draft: { name: "Draft", tone: "text-muted" },
  hidden: { name: "Hidden", tone: "text-muted" },
};
export function StatusMark({ status }: { status: Status }) {
  const { name, tone } = STATUS[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold ${tone}`}>
      <span aria-hidden="true" className={`size-2 rounded-full border-2 border-current ${status === "live" ? "bg-current" : ""}`} />
      {name}
    </span>
  );
}

export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; name: string }[]; onChange: (id: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl bg-tint p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={`min-h-10 rounded-lg px-3.5 text-sm font-bold ${o.id === value ? "bg-surface text-ink ring-2 ring-edge" : "text-muted"}`}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}

export function Switch({ label, note, on, onChange }: { label: string; note?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-14 w-full items-center gap-4 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {note && <span className="block text-sm text-muted">{note}</span>}
      </span>
      <span aria-hidden="true" className={`flex h-8 w-13 shrink-0 items-center rounded-full border-2 border-edge px-0.5 ${on ? "justify-end bg-accent" : "bg-tint"}`}>
        <span className="size-6 rounded-full border-2 border-edge bg-surface" />
      </span>
    </button>
  );
}

export const fieldClass = "mt-1.5 w-full rounded-xl border-2 border-line bg-surface px-3.5 py-3 text-base font-normal focus:border-accent focus:outline-none";

/** A bottom sheet on the phone, a centred panel on a computer. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (open && !el?.open) el?.showModal();
    if (!open && el?.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-0 mt-auto w-full max-w-none rounded-t-3xl border-2 border-b-0 border-edge bg-canvas text-ink sm:m-auto sm:max-w-lg sm:rounded-3xl sm:border-b-2"
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold">{title}</h2>
          <Button look="quiet" onClick={onClose}>Close</Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Island({ name, className = "size-16" }: { name: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/textures/scene-isle-${name}.webp`} alt="" loading="lazy" decoding="async" className={`shrink-0 object-contain ${className}`} />;
}
