"use client";

import { Compass, House, Layers, Plus, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { go } from "~/lib/route";

const TABS = [
  { id: "today", name: "Today", Icon: House },
  { id: "voyage", name: "Voyage", Icon: Compass },
  { id: "add", name: "Add", Icon: Plus },
  { id: "content", name: "Content", Icon: Layers },
  { id: "settings", name: "Settings", Icon: Settings },
];

/** While editing, the phone gives the bottom of the screen to the editor's own bar. */
export function Shell({ tab, waiting, editing, onAdd, children }: { tab: string; waiting: number; editing: boolean; onAdd: () => void; children: ReactNode }) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[232px_1fr]">
      <nav
        aria-label="Main"
        className={`${editing ? "max-lg:hidden" : ""} fixed inset-x-0 bottom-0 z-10 border-t-2 border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-0 lg:h-dvh lg:border-t-0 lg:border-r-2 lg:p-4`}
      >
        <p className="hidden px-3 pt-2 pb-6 font-display text-xl font-extrabold lg:block">Portfolio</p>
        <ul className="grid grid-cols-5 lg:grid-cols-1 lg:gap-1">
          {TABS.map(({ id, name, Icon }) => {
            const add = id === "add";
            const here = id === tab;
            return (
              <li key={id} className={add ? "lg:order-first lg:mb-3" : ""}>
                <button
                  type="button"
                  aria-current={here ? "page" : undefined}
                  onClick={add ? onAdd : () => go(id)}
                  className={`press flex h-16 w-full flex-col items-center justify-center gap-1 text-xs font-bold lg:h-12 lg:flex-row lg:justify-start lg:gap-4 lg:rounded-xl lg:px-3 lg:text-base ${
                    add ? "lg:border-2 lg:border-edge lg:bg-accent lg:text-on-accent" : here ? "text-accent lg:bg-tint" : "text-muted"
                  }`}
                >
                  <span className={`relative ${add ? "grid size-10 place-items-center rounded-full border-2 border-edge bg-accent text-on-accent lg:size-auto lg:border-0 lg:bg-transparent" : ""}`}>
                    <Icon aria-hidden="true" className="size-6 lg:size-5" strokeWidth={2.4} />
                    {id === "today" && waiting > 0 && (
                      <span className="absolute -top-2 -right-3 min-w-5 rounded-full lg:-top-1.5 lg:-right-1.5 lg:min-w-4 lg:leading-4 bg-bad px-1 text-center text-xs leading-5 text-canvas">
                        {waiting}
                        <span className="sr-only"> waiting</span>
                      </span>
                    )}
                  </span>
                  <span className={add ? "sr-only lg:not-sr-only" : ""}>{name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <main className={`mx-auto w-full px-4 pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-6 lg:pt-10 lg:pb-12 ${editing ? "max-w-[1400px]" : "max-w-2xl pb-28"}`}>{children}</main>
    </div>
  );
}

export function Title({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-balance">{children}</h1>
      {note && <p className="mt-1 text-muted">{note}</p>}
    </header>
  );
}
