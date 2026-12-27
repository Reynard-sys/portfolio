# Brief: move the current content
Create ONLY `packages/content/src/seed.ts` and `packages/content/tests/seed.test.ts`. No database access, network, installs, commits, or edits to other files. Read `docs/admin-app-plan.md` (Current content) and `packages/content/src/types.ts`.

Export `buildSeed(): SeedItem[]`: a pure, deterministic mapping of the content hard-coded today into the new types.
- Real content, `publish: true`: all PORTFOLIO_PROJECTS, PORTFOLIO_EVENTS (as `hackathon`), PORTFOLIO_CERTIFICATES, NAKAMA_CREW, and logbook pages for bio, journey, stack and crew. The bio wording and SKILL_GROUPS live inside `src/components/portfolio/RedesignedSections.tsx`: copy them word for word, using the pocket (phone) page order. Résumé and contact buttons become `button` blocks.
- A "Now" logbook page with one `now` block, `publish: false`, goalId null, location and availability from PORTFOLIO_NOW_STATUS, showMusic true.
- Mock content must NOT appear: SEA_CHART_DATED_EVENTS, UNDATED_VOYAGE_PLANS, PORTFOLIO_PLANNED_TODOS, SEED_PORTFOLIO_COMMENTS.
- `id` is a UUIDv5-style value derived from kind plus the old id, stable across runs, written without a dependency. Hackathon `projectId` maps to the new project id. Positions follow today's DISPLAY order (projects: featured first, stable).
- Split `architecture` into problem, action and result with the same rule as `analysis()` in `V4DetailModals.tsx`. If one does not match, put it all in `problem` and list its id in the exported `UNSPLIT` array. Drop fields the live site never shows. Change no wording.
- Friend screenshots stay as null, with their current public paths in an exported `ASSETS_TO_UPLOAD` map from item id to file path. The flag is the mark that `CrewFlag.tsx` draws for that friend today.
Tests (`node --test`, `.ts` import extensions, `import type` for types): counts, unique ids, stability, links resolve, text preserved exactly, no mock content, every emergency case in the rules above. The sources are extensionless TypeScript with aliases, so if plain `node --test` cannot load them, say so and use a loader already in this repo's node_modules, never a new package. Give the exact command.
