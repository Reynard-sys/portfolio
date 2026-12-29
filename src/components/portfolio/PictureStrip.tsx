"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";

export interface StripPicture {
  url: string;
  caption: string;
  width: number;
  height: number;
}

const STEP = "rubber-pill grid size-11 shrink-0 place-items-center rounded-xl border-2 border-border-ink bg-surface-alt text-ink disabled:opacity-40";

/** One picture at a time. Swipe, use the arrows, or focus it and use the arrow keys. */
export function PictureStrip({ pictures, title }: { pictures: StripPicture[]; title: string }) {
  const track = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  if (!pictures.length) return null;
  const now = Math.min(at, pictures.length - 1);
  const show = (index: number) => {
    const el = track.current;
    el?.scrollTo({ left: index * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  return (
    <section aria-label="Pictures" className="mt-4">
      <ul
        ref={track}
        tabIndex={pictures.length > 1 ? 0 : undefined}
        aria-label={`Pictures of ${title}`}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-xl border-2 border-border-ink bg-surface-alt [scrollbar-width:none]"
      >
        {pictures.map((p, i) => (
          <li key={p.url} className="w-full shrink-0 snap-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.caption || `${title}, picture ${i + 1}`} width={p.width || undefined} height={p.height || undefined} loading={i ? "lazy" : "eager"} decoding="async" className="aspect-video w-full object-contain" />
          </li>
        ))}
      </ul>
      {(pictures.length > 1 || pictures[now].caption) && (
        <div className="mt-2 flex min-h-11 flex-wrap items-center gap-2.5">
          <p className="min-w-0 flex-[1_1_9rem] text-sm text-muted">{pictures[now].caption}</p>
          {pictures.length > 1 && (
            <>
              <button type="button" aria-label="Previous picture" disabled={now === 0} onClick={() => show(now - 1)} className={STEP}><ChevronLeft className="size-5" /></button>
              <span aria-live="polite" className="text-sm font-bold text-ink tabular-nums">{now + 1} of {pictures.length}</span>
              <button type="button" aria-label="Next picture" disabled={now === pictures.length - 1} onClick={() => show(now + 1)} className={STEP}><ChevronRight className="size-5" /></button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
