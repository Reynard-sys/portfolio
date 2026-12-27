"use client";

import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { go } from "~/lib/route";
import { useStore } from "~/lib/store";
import { Button, Segments } from "~/ui/bits";
import { Notes } from "~/ui/Notes";
import { Title } from "~/ui/Shell";

const VIEWS = [{ id: "all", name: "All" }, { id: "featured", name: "Featured" }, { id: "removed", name: "Removed" }] as const;

export function Comments({ say }: { say: (text: string) => void }) {
  const s = useStore();
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("all");
  const notes = [...s.comments.map((n) => ({ ...n, list: "comments" as const })), ...s.tips.map((n) => ({ ...n, list: "tips" as const }))]
    .filter((n) => (view === "removed" ? n.removed_at : !n.removed_at && (view === "all" || n.featured)))
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  return (
    <>
      <Button look="quiet" className="mb-2 -ml-4" onClick={() => go("content")}><ArrowLeft aria-hidden="true" className="size-5" />Content</Button>
      <Title note="Everything here is public under See all, except what you removed.">Comments and goal tips</Title>
      <Segments label="Which comments" value={view} onChange={setView} options={[...VIEWS]} />
      <Notes notes={notes} say={say} />
      {!notes.length && (
        <p className="py-10 text-center text-muted">
          {view === "all" ? "No comments yet. Visitors see the quiet sea until someone writes the first one." : view === "featured" ? "Nothing is featured yet." : "Nothing was removed."}
        </p>
      )}
    </>
  );
}
