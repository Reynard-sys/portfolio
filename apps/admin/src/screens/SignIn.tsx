"use client";

import { useState } from "react";
import { signIn } from "~/lib/auth";
import { signOut } from "~/lib/store";
import { Button } from "~/ui/bits";

export function SignIn({ stranger }: { stranger: string }) {
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    setProblem(await signIn());
    setBusy(false);
  };
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center justify-items-center px-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/fox-ship-chart.webp" alt="" width={132} height={160} className="mb-4" />
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Portfolio</h1>
      <p className="mt-1 mb-6 text-muted">
        {stranger ? `${stranger} can't manage this portfolio. Use the owner's Google account.` : "Sign in to manage your site."}
      </p>
      <Button look="main" className="w-full" disabled={busy} onClick={async () => { if (stranger) await signOut(); await start(); }}>
        {stranger ? "Use another account" : "Continue with Google"}
      </Button>
      {problem && <p role="alert" className="mt-3 text-sm font-semibold text-bad">{problem}</p>}
    </main>
  );
}
