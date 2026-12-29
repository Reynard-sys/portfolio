"use client";

import { titleOf } from "~/lib/forms";
import { review, useStore, type Note } from "~/lib/store";
import { ago } from "~/lib/when";
import { Button } from "./bits";

/** Comments and goal tips. A visitor's words can be featured or removed, never edited. */
export function Notes({ notes, asking = false, say }: { notes: (Note & { list: "comments" | "tips" })[]; asking?: boolean; say: (text: string) => void }) {
  const s = useStore();
  const act = async (n: (typeof notes)[number], change: Parameters<typeof review>[2], said: string) =>
    say((await review(n.list, n.id, change)) ? said : "That needs a connection. Try again when you're online");
  return (
    <ul>
      {notes.map((n) => {
        const goal = n.goal_id ? s.rows[n.goal_id] : undefined;
        const isComment = n.list === "comments";
        return (
          <li key={n.id} className="border-b-2 border-line py-4 last:border-b-0">
            <p className={`text-pretty break-words ${n.removed_at ? "text-muted line-through" : ""}`}>{n.message}</p>
            <p className="mt-1 text-sm text-muted">
              {[n.author, n.role, goal && `Tip for ${titleOf("goal", goal.id, goal.draft)}`, ago(n.created_at)].filter(Boolean).join(", ")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {n.removed_at ? (
                <Button onClick={() => act(n, { removed_at: null }, isComment ? "Back under See all" : "Back in the goal's tips")}>Put back</Button>
              ) : (
                <>
                  {n.featured ? (
                    <Button onClick={() => act(n, { featured: false }, isComment ? "Off the main stream" : "Off the lantern")}>Stop featuring</Button>
                  ) : (
                    <Button onClick={() => act(n, { featured: true }, isComment ? "On the main stream" : "On the lantern")}>Feature</Button>
                  )}
                  {asking && <Button look="quiet" onClick={() => act(n, {}, isComment ? "Stays under See all" : "Stays in the goal's tips")}>Not now</Button>}
                  <Button look="quiet" className="!text-bad" onClick={() => act(n, { removed_at: new Date().toISOString(), featured: false }, "Removed. The public count went up by one")}>Remove</Button>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
