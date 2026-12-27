"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { studio } from "~/lib/db";
import { Button } from "./bits";

/** Suggests a cleaner version of rough notes. Nothing changes until Rey takes it. */
export function WriteHelp({ field, title, value, name = "Help me write", onUse }: { field: string; title: string; value: string; name?: string; onUse: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [offer, setOffer] = useState("");
  const [problem, setProblem] = useState("");
  const ask = async () => {
    setBusy(true);
    setProblem("");
    try {
      setOffer((await studio<{ text: string }>({ action: "write", field, title, text: value })).text);
    } catch (error) {
      setProblem((error as Error).message);
    }
    setBusy(false);
  };
  return (
    <div>
      <Button look="quiet" className="-ml-4" disabled={busy || !value.trim()} onClick={ask}>
        <Sparkles aria-hidden="true" className="size-5" />{busy ? "Writing…" : name}
      </Button>
      <div aria-live="polite">
        {problem && <p className="text-sm font-semibold text-bad">{problem}</p>}
        {offer && (
          <div className="mt-1 rounded-xl bg-tint p-4">
            <p className="text-sm font-bold text-muted">Suggestion</p>
            <p className="mt-1 whitespace-pre-line text-pretty">{offer}</p>
            <div className="mt-3 flex gap-2.5">
              <Button onClick={() => { onUse(offer); setOffer(""); }}>Use this</Button>
              <Button look="quiet" onClick={() => setOffer("")}>Keep mine</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
