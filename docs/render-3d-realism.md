# 3D and realism guide

How the portfolio's 3D works, why it looks the way it does, and what to follow when adding to it. `DESIGN.md` still owns colour, type and motion; this covers materials, light and WebGL.

## What the audit found

| Area | Before | Now |
|---|---|---|
| Hero | No 3D | Going Merry under sail on a live sea |
| Lighting | Four-band toon shading, no cast shadows | Physically based materials, shadows, reflections |
| Edges | Black ink shell around every mesh | Edges defined by light and rounded bevels |
| Sea and sky | Flat harbour disk, a different sky in each stage | One sky and ocean system shared by every sea stage |
| Cards | Unlit flat slabs | Printed paper in lacquer or brass frames |
| Page props | CSS dots and stripes | Cork, oak and parchment relief, poneglyph cubes in a jungle glade, a 3D treasure chest, a navigator's desk |

## Art direction

**A film-quality model of the One Piece world.** Shapes stay iconic and slightly exaggerated. Surfaces and light behave like the real thing.

- **Dawn (light theme):** warm low sun, cream haze, teal water, long soft shadows.
- **Eclipse (dark theme):** ring of fire behind black cloud, violet fill, amber lanterns.
- **Interface chrome stays manga.** Panels, buttons and pills keep ink strokes and hard cel shadows. Realism belongs to the world behind and to physical props, which keeps controls easy to spot.
- **Plain at rest still applies.** Water, cloth and lanterns move slowly. Big motion waits for an action.

## Where things live

| File | Job |
|---|---|
| `src/lib/render3d/pipeline.ts` | Shadows, reflections, bloom, colour grade, quality tiers |
| `src/lib/render3d/surfaces.ts` | Material presets: wood, brass, cloth, rock, printed paper and more |
| `src/lib/render3d/atmosphere.ts` | Sky dome, ocean and their colour moods |
| `src/lib/render3d/shapes.ts` | Cliffs and clouds |
| `src/lib/render3d/goingMerry.ts` | The Going Merry |
| `src/lib/render3d/reynardShip.ts` | Reynard's fox ship, for the hero, the footer and the page crossing (`deckView`): puts the parts below together. `king/view/ship-reynard.ts` builds the boss ship of King of the Seas from the same parts |
| `src/lib/render3d/foxLines.ts` | The fox ship's paint, hull lines and deck heights, which every part measures from |
| `src/lib/render3d/foxHull.ts`, `foxCabin.ts`, `foxRig.ts`, `foxFigure.ts` | Her hull and decks, cabin, mast and sail, and the fox with its tails |
| `src/lib/render3d/sculpt.ts` | Carves the fox: blends soft shapes into one skin and cuts the markings into it |
| `src/lib/render3d/wano.ts` | Wano scenery: torii, pagodas, cherry trees, Fuji, Onigashima, lanterns, petals |
| `src/components/portfolio/WanoArcadeStage.tsx`, `wanoArcadeScene.ts` | Loads the arcade scene, and the scene itself: poster ring, camera, touch |
| `src/components/portfolio/HeroSeaStage.tsx` | Loads and unloads the hero scene |
| `src/components/portfolio/useReliefTilt.ts` | Pointer lean on posters and slabs |
| `src/lib/render3d/treasureChest.ts`, `chestShape.ts` | The treasure chest model, and the maths that builds it to fit the board of warrants |
| `src/components/portfolio/TreasureVault.tsx`, `treasureChestScene.ts` | Certificates in the chest: opening, closing, spinning and the full-screen dive |
| `src/lib/render3d/knockUpStream.ts` | The Knock-Up Stream: column, spray and mist, all animated on the GPU |
| `src/components/portfolio/CommentsSection.tsx`, `CommentStream.tsx`, `commentHelix.ts`, `commentsSeaScene.ts` | Comments for Me: the section, its motion and touch, the maths that places each note, and the sea behind them |
| `src/lib/render3d/foxDeck.ts` | Reynard's ship at walking scale, looking aft: planks, rails, rig and tails, for scenes that stand on board |
| `src/components/portfolio/GoingMerryNakamaSection.tsx`, `nakamaRing.ts`, `nakamaSeaScene.ts` | Sail With My Nakama: the section, its motion and touch, the maths that hangs each sail around the mast, and the deck and sea behind them |
| `src/components/portfolio/PoneglyphHall.tsx`, `poneglyphHallLayout.ts`, `poneglyphHallScene.ts`, `poneglyphAudio.ts` | The buried hall behind "See all events": the view, its motion and touch, the maths that seats every stone, the temple itself, and its sounds |
| `src/components/portfolio/CrewFlag.tsx` | Each friend's own Jolly Roger, dressed for their craft |
| `src/app/globals.css`, "RELIEF" section | Physical materials for page props |
| `src/components/portfolio/NavigatorDesk.tsx` | Charts and drafting tools behind the logbook |
| `src/components/portfolio/SceneBackdrops.tsx` | Section scenery: rendered town behind the board and ship deck behind the chest (day and night), painted jungle behind the poneglyphs |
| `src/components/portfolio/seaChartIslands.ts` | Every island the sea chart can draw. Set an event's `island` to one of these keys |
| `scripts/generate-relief-textures.mjs` | Rebuilds the relief tiles, script and charts in `public/textures` (needs ffmpeg) |
| `scripts/generate-strata.mjs` | Rebuilds the ground you sink through on the way to the buried hall, `strata.webp` |
| `scripts/generate-glade.mjs` | Rebuilds the painted jungle, `glade*.webp` (uses the `sharp` that ships with Next.js) |
| `scripts/render-scenes/` | Models the town, the deck and the 40 sea chart islands (`isles-*.js`, built with `isle-kit.js` and listed in `islands.js`) in three.js and renders them to `public/textures/scene-*.webp` in headless Chrome. Run `node scripts/render-scenes/render.mjs [job,job] [--draft]`; the page only loads the finished images |

## Rules

### Materials
1. Use `createSurface(tracker, kind, options)` for anything solid. Do not add `MeshToonMaterial` or `MeshBasicMaterial` props.
2. Use `createPrintedSurface` for anything with text. It is partly self-lit so words stay readable in a storm.
3. Round your edges with `RoundedBoxGeometry`. Sharp boxes catch no highlight and look fake.
4. Reuse a colour map as its own `bumpMap` when it contains grooves, such as planks.

### Light
1. One shadow-casting key light per scene, with a rim light aligned to `atmosphere.sunDir`.
2. Take fog colour from `atmosphere.haze` every frame so the horizon never shows a seam.
3. Only lamps, sun and lightning should exceed 1.0 brightness. That is what triggers bloom, so white paper must stay below it.
4. Custom shaders output linear colour and end with `#include <tonemapping_fragment>` and `#include <colorspace_fragment>`.

### Page props
1. Relief tiles are neutral grey. Tint them with a colour underneath and `background-blend-mode: hard-light`.
2. Poneglyph script and charts are original artwork drawn by the script. `poneglyph.webp` is bare stone; `poneglyph-glyphs.webp` is a 16 x 16 mask that both the carving and its glow use. Size script areas in whole `--cell` steps so no character is cut.
3. Text always wins. If a texture competes with body copy, weaken the texture.
4. Add `data-relief-tilt` to a plain wrapper, never to an element that already uses the CSS `rotate` property.
5. Do not tilt while a Gear or Haki is active. They animate the same elements, and the X-ray lens needs flat 2D coordinates.

### Treasure chest
1. Certificates are page elements, not textures. `boardMatrix()` lays them on the lid while it moves, and the transform is removed at rest so text stays sharp.
2. CSS decides the size of the board and the chest body. `shapeChest` builds the model to fit, so change sizes in `TreasureVault.module.css`.
3. The scene draws only while something moves. Call `wake()` after changing the rig, and never add an idle loop.
4. The page and the full-screen view share one canvas. Without WebGL a flat CSS chest takes its place and every control still works.

### Comments sea
1. Notes are page elements. `commentHelix.ts` holds the camera for both the page and the scene, so change positions there and never in one place only.
2. Only the front note and three on each side are in the page. The rest are instanced blank paper, so the number of comments does not affect cost.
3. The layout's empty `.frame` element decides the size and place of the front note.

### Nakama sails
1. Friends' sails are page elements. `nakamaRing.ts` places them; the scene only fits the ship's mainsail into `view.sail`.
2. The ropes are SVG paths drawn each frame from `yardarms()`, which gives the ends of the 3D yard in page pixels. Without WebGL there is no yard, so no ropes.
3. A new `previewStyle` needs an entry in `MARKS` in `CrewFlag.tsx`, or the friend gets the default goggles.

### Buried hall
1. Event text is page elements laid on the stones. The camera never turns and stone faces stay parallel to the screen, so the text only needs moving and scaling. Turning either one pulls the text off its stone.
2. `poneglyphHallLayout.ts` holds every position, for the page and the scene. Change seats, steps and timing there and never in one place only.
3. On the way down, each stone on the page is swapped for a 3D one with the same rectangle. The page shows the first `IN_THE_GLADE` events, and the hall shows all of them.
4. The scene draws only while something moves. Never add an idle loop.
5. Without WebGL the hall is a plain list of every event. With reduced motion it opens without the descent.

## Coup de Burst (Voyage)

The ship has no turbo, so the fox breaks wind. `coupDeBurstScene.ts` is the 3D shot, `CoupDeBurst.tsx` runs the clock and the painted version for phones, `foxGas.ts` makes the haunches and the gas, and `tootAudio.ts` the sound (only with the site's sound on).

1. Every beat lives in `coupDeBurstTiming.ts`. The scene and the sound read the same numbers, so change them there.
2. The landing ends on the ship already on the page. The element marked `data-landfall` gives the place, size and heading, and `CHART_VIEW` in `seaChartShip.ts` is the framing both cameras share. Change one framing and the two ships no longer line up.
3. The splash is what reveals the page: the canvas is cut open inside the foam ring, with no fade. The renderer therefore needs `alpha: true`, and the overlay loses its background from `data-open` on.
4. At the hit, `touchdown` is sent to the `data-landfall` element, and the chart answers with its own splash.
5. The gas is worked out from the time alone, with no state between frames, so any moment can be drawn on its own.

## Performance

| Tier | Pixel ratio | Shadow map | Shadow redraw | Bloom |
|---|---|---|---|---|
| High | up to 1.5 | 2048 | Every frame | On |
| Medium | 1 | 1024 | Every 2 frames | On |
| Low | 0.85 | 1024 | Every 30 frames | Off |

- A stage steps down after two slow readings in a row (median frame above 21 ms), or straight to Low above 45 ms. It climbs back after five smooth readings, but a tier that fails twice is not retried that session. The current tier is on the canvas as `data-render-tier`.
- Tiers must never change which shaders a material needs. Switching shadows or post effects off recompiles the whole scene and freezes the page.
- Shaders compile in parallel before the first frame is drawn.
- Stages mount near the viewport and unmount when far away. Do not keep more than two WebGL contexts alive.
- Merge static repeated geometry, as the ship's rigging does.

## Adding a scene

```ts
const atmosphere = createAtmosphereState(tracker);
const sky = createSkyDome(tracker, atmosphere);
scene.add(sky.mesh);
const pipeline = createCinematicPipeline({ renderer, scene, camera, sky: sky.mesh, keyLight });
pipeline.setSize(width, height);

// every frame
atmosphere.apply(dawn, dark);
fog.color.copy(atmosphere.haze);
pipeline.setMood(dawn, dark);
pipeline.render(dt);

// after adding meshes later
pipeline.refreshShadows(newGroup);

// on unmount
pipeline.dispose();
```

## Review checklist

- [ ] Both themes, at 1440 px and 390 px wide
- [ ] Text on cards and props is easy to read
- [ ] Reduced motion shows a still, complete scene
- [ ] The page is complete without WebGL
- [ ] No console errors, and scrolling into the stage does not freeze the page
- [ ] Gears 2 to 5 and all three Haki still work on props you touched
