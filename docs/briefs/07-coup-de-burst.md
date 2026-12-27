# Brief: Coup de Burst transition (prototype)
Create ONLY these: `src/components/portfolio/coupDeBurstScene.ts`, `src/components/portfolio/CoupDeBurst.tsx`, `src/components/portfolio/CoupDeBurst.module.css`, `apps/admin/src/app/(preview)/coup-de-burst/page.tsx`. Edit nothing else. No installs, commits or new image files. Do not start a dev server: one runs at http://localhost:3100.

It covers the change between Current voyage and Full voyage on the sea chart. The Thousand Sunny fires her Coup de Burst from the stern, leaps off the sea, flies through the clouds and splashes down on the other chart. It must be as good as the existing Going Merry crossing: study `src/components/site/SeaCrossing.tsx`, `SeaCrossing.module.css`, `voyageScene.ts`, `src/lib/stages.ts`, `src/lib/render3d/thousandSunny.ts`, `pipeline.ts`, `shapes.ts` (cloud puffs), `atmosphere.ts`, and how the sea chart paints its water. Reuse them. Match the portfolio's art, in light (gear5: bright day, white puffy clouds) and dark (blackbeard: violet night, gold blast).

Beats of the outward trip, about 2 s when the destination is ready:
1. 0-0.35 s, charge: camera low behind the stern, the ship dips, energy gathers at the stern cannon.
2. 0.35-0.8 s, launch: a blast of compressed air, a ring of spray, the ship leaps up and away, a small camera kick.
3. 0.8-1.5 s, clouds: she climbs through cloud layers until cloud fills the WHOLE screen. The chart swaps only while fully covered. Cloud flight loops seamlessly for as long as the destination needs.
4. 1.5-2.0 s, descent and splashdown: clouds part, she drops, and a splash clears the screen to show the new chart.
The return trip is the same story in about 1.3 s.

API: `<CoupDeBurst trip={{ direction: "out" | "back" } | null} isDark onCovered={() => void | Promise<void>} onDone={() => void} />`. `onCovered` fires exactly once per trip, only when nothing behind is visible, and the scene waits for its promise plus `whenStagesReady`. Hard limit 7 s from the start, then it lands anyway, even if the promise rejects or never settles.
- Click, tap or Escape skips ahead: it still covers before swapping, then lands quickly. A visible "Skip" hint appears if it lasts over 2.5 s. A `role="status"` line says "Setting course for the full voyage" or "Returning to the current voyage".
- Page scrolling is blocked while it plays and always restored. Focus is not lost.
- `prefers-reduced-motion`, `getDetailTier() === "low"`, or WebGL failing or being lost: a simple cross-fade through a flat cloud color using CSS, with the same callbacks. If the scene is not built when the trip begins, do not make the user wait: use the painted/CSS version for that trip.
- Three.js loads only by dynamic import, ideally prepared when the switch is hovered, focused or comes near; export `prepareCoupDeBurst()`. Dispose everything on unmount. No allocation per frame. Cap the pixel ratio with the project's helpers. Survive a second trip, a trip reversed midway, React strict mode and unmounting midway.

The page: two obviously different fake charts (blue sea with 3 plain islands, and 12), a Current / Full voyage switch, a light/dark button, a "Slow destination (3 s)" checkbox, a "Force simple version" checkbox, and a small readout of the last trip's total and covered milliseconds plus average and worst frame time.
Run `npm run typecheck -w portfolio-admin` and `npx tsc --noEmit -p .` until your files pass. Report what you could not verify.
