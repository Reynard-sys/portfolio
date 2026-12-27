# Brief: "Before the stream" (empty comments, prototype)
Create ONLY these: `src/components/portfolio/beforeStreamScene.ts`, `src/components/portfolio/BeforeTheStream.tsx`, `src/components/portfolio/BeforeTheStream.module.css`, `apps/admin/src/app/(preview)/before-the-stream/page.tsx`. Edit nothing else. No installs, commits or new image files. Do not start a dev server: one runs at http://localhost:3100.

Visitors' comments ride a Knock-Up Stream, a giant pillar of water. When no comment exists, this shows instead: the sea just before it erupts. Study `src/components/portfolio/CommentStream.tsx`, `commentsSeaScene.ts`, `src/lib/render3d/knockUpStream.ts`, `SeaChartAdrift.tsx` (the approved quiet empty state, same level of polish and same way of handling text) and `src/lib/stages.ts`. Reuse the same sea, sky, materials and light so the two scenes look like one place, in light (gear5) and dark (blackbeard).

Scene: calm open sea, a wide slow whirlpool turning in the middle with foam spiralling in, and a faint glow deep below it. A wooden barrel of blank rolled paper notes bobs at its edge, circling slowly, with a small wooden sign. A few bubbles rise from time to time, hinting at what is coming.
Real HTML text over the scene, readable in both themes: heading "The sea is holding its breath", line "No messages yet. Leave the first one and set off the Knock-Up Stream.", and a button "Write the first message".
Variant `waiting` (comments exist, none featured): heading "Notes are waiting below", line "No message rides the stream right now. Every one is under See all.", button "See all messages".

Eruption: when `erupting` becomes true, the whirlpool tightens, everything dips for a moment, then a pillar of water bursts up through the barrel and the notes scatter upward, about 1.8 s in total. End on a full pillar that matches the existing stream's position and scale as closely as possible, then call `onErupted` once so the real stream can take over.

API: `<BeforeTheStream isDark variant="empty" | "waiting" erupting={boolean} onAction={() => void} onErupted={() => void} />`.
- Load Three.js by dynamic import and use `useStage`. Render only while on screen and the tab is visible. Dispose everything on unmount. No allocation per frame. Cap the pixel ratio with the project's helpers.
- `prefers-reduced-motion`: one still frame, and `erupting` cross-fades then calls `onErupted`. Without WebGL or after losing it, an inline SVG and CSS painting of the same scene, never a blank box; `onErupted` still fires. A timer guarantees `onErupted` within 3 s in every case.
- Works from 320 px wide to desktop; text never overlaps the barrel or whirlpool centre on a phone. The scene is aria-hidden.

The page: the component full width, a light/dark button, an empty/waiting switch, an "Erupt" button, a "Reset" button, and a readout showing when `onErupted` fired and average and worst frame time.
Run `npm run typecheck -w portfolio-admin` and `npx tsc --noEmit -p .` until your files pass. Report what you could not verify.
