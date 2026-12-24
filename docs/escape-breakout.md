# The Great Escape · Impel Down

Open `/play/escape` and choose **Begin descent**. The first goal is to reach Ace before the transfer. The Vivre Card points into the prison. Once you reach the empty cell, take the ember and escape through the Lockdown Switchback and the rising-lava Abyss.

## Controls

| Action | Keyboard | Controller |
| --- | --- | --- |
| Move or aim | WASD or arrows | Stick or D-pad |
| Jump · hold for height | Space | A |
| Walk across a spring without launching | Hold S or ↓ | Hold ↓ |
| Interact with a switch, prisoner, chest or Den Den Mushi | R or Enter | Up |
| Strike · hold to charge Rubber | J or X | X |
| Pogo (Foes / Saws / Wingmoulds) | Down + J | Down + X |
| Parry | E | LB |
| Heal while stationary | Hold F | Hold B |
| Use crest skill | K or C | RB |
| Dash | Shift or L | RT |
| Clawline (Horizontal) | Q or V | LT |
| Silk Soar (Ground / Beacon) | Hold W + Q (or Up + Space at Beacon) | Hold ↑ + LT (or ↑ + A at Beacon) |
| Dive in the air | Down + K | Down + RB |
| Conqueror’s Haki Burst | Up + K | Up + RB |
| Toggle Corner Mini-Map Radar | Tab | — |
| Pause and open Cartographer’s Map | M or Esc | Start |

Hold Jump for height. After finding **Wall Climb**, press toward a wall to cling and jump away. Unlock the **Horizontal Clawline** in **Level 3 · East Cogwork Gauntlet**, then press **Q** / **V** / **LT** to fire a fast horizontal harpoon that zips into golden rings, Wingmoulds, Void Pogo Orbs, enemies (executing an aerial vault), and walls. Unlock **Silk Soar** in **Level 6 · The Deepest Cells**, then **hold W + Q** (**↑ + LT**) anywhere on solid ground to charge and rocket skyward (press Jump, Dash, Clawline, or Down to cancel mid-air; **Up + Space** also launches inside Golden Soar Beacons). Pogo (**Down + J**) resets your air dash, double jump, and Clawline when rebounding off enemies, Void Orbs, patrolling sawblades, or Wingmoulds. On touchscreens the hand button interacts with nearby objects and the dedicated **Claw** button supports both Clawline taps and holding **↑ + Claw** for Silk Soar, lighting up gold when locked onto a horizontal target or charging.

Strike enemies to build Haki. A heal or cast costs three Haki. Walk past a Den Den Mushi on its platform to set your return point. Rest there to refill health and Haki or change crests. Your active Den Den Mushi pulses in mint on both the mini-map and full chart. Before the first one, a defeat sends you back to the dock.

Blue sanctuary ledges give you a brief rest during a chase and a place to retry a missed jump. A defeat still sends you to your last Den Den Mushi. Watch the lit rim on a crumbling or flipping platform. It shrinks toward the center as the floor gives way.

## Movement and routes

The [Edge interview with Team Cherry](https://pocketmags.com/au/edge-magazine/february-2021/articles/kingdom-come) describes designing spaces around the protagonist’s size and reach. The [Xbox hands-on account](https://news.xbox.com/en-us/2025/08/20/hollow-knight-silksong-hands-on-demo-preview/) highlights how readily the player can react in motion. The measurements below come from this campaign’s own 60 Hz controller.

- A held jump rises 180.5 px in 24 ticks and lands back at its starting height in 44 ticks. At a run it covers about 271 px. Releasing after one tick gives a 50 px hop.
- You have seven ticks to jump after walking off an edge. A jump pressed up to eight ticks early can fire on landing. Releasing it before landing gives a short hop.
- A dash and jump together carry speed forward. Brake or reverse to drop the extra speed. Once Double Jump is unlocked you can interrupt an air dash with it.
- The upper dock route teaches three jumps above a safe floor. In Crimson Watch, jump near the edge to clear the thorns, then ride the ferry or strike down on the orb. On the Sphinx bridge, release movement briefly after the second wing to catch the lower crumbling ledge.

## Handcrafted Biome Contraptions

Every floor replaces repetitive vertical shafts with authored horizontal and vertical traversal contraptions:
- **Sawblades (`saw`)**: Patrolling crimson-steel tracks with pogoable spinning blades (White Palace / Cogwork Core inspired).
- **Wingmoulds (`wingmould`)**: Stationary and patrolling ivory-gold pogo/Clawline anchors that refund Haki and reset air mobility.
- **Moving Ferries (`motion` / `motionX`)**: Timber, truss, and lava gondolas gliding smoothly across chasms with inherited jump momentum.
- **Flip-Platforms (`flip`)**: Rhythmic Mount Fay / Crystal Peak ledges that telegraph before cycling between solid and intangible.
- **Retracting Spikes (`retract`)**: Musical floor spike strips with warning ticks in thorn and cogwork runs.
- **Pneumatic Springs (`spring`)**: High-velocity vertical/angled return launchers that reset air dash, double jump, and Clawline.

## Cartographer’s Map & Mini-Map Radar

Press **Tab** on desktop (or click the compass icon in the top-right HUD) to toggle the semi-transparent **Corner Mini-Map Radar** in the bottom-left corner. It tracks a live zoomed view around your position showing carved caverns, solid & dashed cyan-gold flip platforms, Clawline rings, Void Orbs, dotted sawblade tracks with live spinning gears, ivory-gold Wingmould diamonds, bright gold spring chevrons, updrafts, Golden Silk-Soar Beacons, nearby Den Den Mushi, active rising Venom/Abyss waves, and your facing arrow. Clicking it opens the full map.

Press **M** or **Esc** to open the **Impel Down Cartographer’s Atlas**:
- **Blueprint & Bathymetry**: Full 1:1 cross-section over subtle topographic contours, stone-hatch rock texture, Calm Belt sea-level wave crest, Act I Descent vs Act II Red Alert wing banners, and fathom depth rulers (`0m` → `−950m`).
- **Vivre Card Objective Compass & Golden Route Thread**: Dynamically computes your next critical-path target from your milestones (`alpha` → `aviary` → `west` → `lock` → `east` [Clawline & Override] → `pit` [Dive & Smash] → `forge` → `cauldron` → `sanctuary` → `vault` [Silk Soar] → `ace` → `landing`/`lift` → `duo` → `bulkhead` → `gates`), drawing an animated dashed golden thread and pulsing **VIVRE** ember beacon. Click **Objective** (`O`) in the toolbar to fly directly to it.
- **Layer Filter Pills**: Independently toggle **Allies**, **Bosses**, **Snails**, **Gear/Secrets**, **Shortcuts**, **Trail**, and **Clawline/Orbs** (including sawblade tracks, Wingmoulds, springs, updrafts, and Silk-Soar beacons) across the map.
- **Custom Map Pins**: Activate **Pin** (`P`), choose from **Star**, **Danger** (skull), **Shelter** (heart), or **Marker** (flag), and click anywhere on the map to drop or remove persistent pins (stored under `arcade:escape:pins:3`).
- **Completion Telemetry & 1:1 Zone Cutaway**: The inspector tracks Charted %, Allies (`x/6`), Bosses Cleared (`x/5`), Crests Found (`x/7`), unlocked Ability Kit badges (including **Clawline** and **Silk Soar**), and a live 1:1 cutaway rendering all contraptions, custom pins, and active rising hazards.

Map shortcuts: **WASD** pans, scroll/pinch or **+/−** zooms, **C** locates you, **O** flies to your Vivre Card objective, **P** toggles Pin mode, and **F**/**0** fits the entire prison.

| Floor | Critical path | Side routes |
| --- | --- | --- |
| 1 · Crimson Hell | Descend from Anchorworks Hub (spring return) through The Crimson Watch (retracting thorns, moving stone ferry, Void Orb, Express Rail). Rest at Safe Cell #1B in Armory Bridge before Blugori Alpha for the Warden Key & Rubber Dash. Jump and dash east into the Level 2 plunge shaft. | Climb east from Anchorworks to rescue Buggy in Cell Block 1-A and break the cracked wall. Reaching Armory Bridge unlocks the Express Rail shortcut. |
| 2 · Wild Beast Hell | Cross Drop-In Kennels (Wingmould intro), ride the Beastmaster Hub gondola into Shattered Aviary (moving ferry & Wingmoulds) for Wall Climb, and rest at Safe Cell #2B in Sphinx Roost before fleeing west across The Crumbling Bridge (low-ceiling dash tunnel, patrolling saws, Wingmoulds, retracting spikes, spring launch & Express Rail!). | Vault west from Beastmaster Hub to Holding Pens to rescue Mr. 3 and unlock the Level 1 Shortcut Lever (`Short12` spring return). |
| 3 · Starvation Hell | Clear West Cogwork Gallery (sawblades, retracting spikes, moving ferry, Express Rail return) for West Override, battle through Lockdown Cell-Block (3 waves → Zoan), then enter **East Cogwork Gauntlet** (retracting spikes, patrolling saw, moving ferry, spring tower) to claim **Horizontal Clawline (`Stretch`)** and chain rings to East Override. Drop through the Dustbowl blast door to defeat Minotaurus for Aerial Dive & smash the cracked center floor. | Free Bon Clay in Sun-Baked Cells. Grab Hidden Meat off the Wingmould pogo ledge above East Cogwork Gauntlet. |
| 4 · Blazing Hell | Claim Double Jump in Warden’s Armory (horizontal lava Clawline, Wingmould, retracting spikes, furnace spring), then plunge into The Boiling Cauldron to survive Magellan. | Descend west to Searing Block (lava Clawline, moving lava ferry, saw) for Inazuma & `Short45` thermal chimney. Continue east past the armory through Light-Light Labyrinth (prism lasers, flip-platform, saw, Wingmould & Clawline relays) for Light. |
| 5 · Freezing Hell | Push west through Glacier Outpost and Blizzard Pass (Mount Fay rhythmic flip-platforms, icicles, Clawline rings) while poisoned. Drop through the western trapdoor to reach Newkama Land. | Bounce up the springs & Wingmould at Blizzard Pass to reach Frostbyte Cavern for Ice and the Level 4 Thermal Shortcut Lever (`Short45`). |
| 5.5 · Newkama Land | Meet Ivankov to cure the poison, awaken Gear 5, and unlock Conqueror’s Haki Burst & the Secret Tunnel to Level 6. | Equip the new crest at the next Den Den Mushi. |
| 6 · Eternal Hell | Rescue Jinbe and claim **Silk Soar (`Soar`)** across The Deepest Cells (dark-space Clawline ring, Wingmould & saw chasm). Practice grounded Silk Soar in Ace’s Empty Cell, take Ace’s Vivre Card (**Flame**), rest at Safe Cell #6B, and launch up the Red Alert chimney via Silk Soar. | Drop below Eternal Hub into Forgotten Wing for Dark, then climb back via Spring & Wingmoulds (with a second chance at Blackbeard’s Clash mid-switchback). |

### Act II · Red Alert & Escape the Abyss

1. **Lockdown Switchback (`6→4`, `w: 1600`)**: A handcrafted 6-sector diagonally ascending chase outrunning rising purple venom—every horizontal Clawline, Wingmould, Saw-Pogo, Flip-Platform, and Express Rail move climbs upward continuously away from the poison, with Silk Soar & Spring breaches between sectors.
2. **Cargo Lift & Warden’s Stand (`4→3`)**: Rest at Safe Cell #7 before activating the Cargo Lift. With Bon Clay aboard, interact at the left wall after Wave 2 to skip Wave 3 for an Armament Infusion. Rest at Safe Cell #7B, then defeat Vice Warden Hannyabal & Minorhinoceros and launch upward via Spring, Wingmould, or Silk Soar.
3. **The Great Riot (`2→1`)**: Rest at Safe Cell #8 and charge up five distinct horizontal contraption tiers (springs, Wingmould & saw, Clawline ring slingshot, flip-bridge, Express Rail), smashing barricades with Aerial Dive or Fire Fist.
4. **Escape the Abyss (`Abyssal Threshold` → `The Abyssal Ascent`, 4-Chapter Rising-Lava Climax)**: Rest at Safe Cell #8B inside **Abyssal Threshold**. Crossing the seal erupts the rising Void-Magma!
   - *Chapter 1 · Magma Foundry Sprint* (`threshold`): Crumbling sprint, patrolling magma sawblade pogo, Clawline ring, falling boulder, Wingmould, and spring launch to the Chapter 1 Sanctuary Breather.
   - *Chapter 2 · The Void Lake Relay* (`bulkhead` lower): 2,400px continuous east-to-west horizontal dash across Clawline rings, Wingmoulds, patrolling sawblade, crumbling ledge, Skullwing flyers, Chapter 2 Sanctuary, moving lava ferry, Void Orb, and western thermal updraft.
   - *Chapter 3 · Cogwork & Skullwing Ascent* (`bulkhead` upper): Flip-platform, vertical & horizontal patrolling saws, Skullwing flyers, Wingmoulds, Chapter 3 Sanctuary, and eastward spring return sprint to the summit.
   - *Chapter 4 · The Spiked Silk-Soar Chimney*: Land on the Golden Summit Altar flanked by chimney thorns (with a fallback recovery ledge & Void Orb). Charge **Silk Soar** (**W + Q** or **Up + Space** in the golden beacon) straight through the `0m` aperture into Surface Doors! Breaching sea level (`escaped:abyss`) slams the Abyssal Bulkhead shut behind you.
5. **Gates of Justice (`0m`)**: Rest at Safe Cell #9 and defeat Venom Demon Magellan before the gates close. All six rescues unlock the **Breakout Squad** true ending.

## Implementation and verification

The active campaign lives in [breakout](../src/app/play/escape/breakout/).
- [world.ts](../src/app/play/escape/breakout/world.ts) builds the continuous 10,400×18,400 Impel Down geometry, greedy-meshed bedrock, platforms (`flip`, `motion`, `motionX`, `rail`, `lift`, `rest`, `crumble`), traversal hazards (`saw`, `retract`, `wingmould`, `spring`, `ring`, `orb`, `updraft`, `soar`, `boulder`), landmarks, arenas, and items.
- [run.ts](../src/app/play/escape/breakout/run.ts) advances at 60 fixed steps per second with horizontal-only Clawline physics, grounded **Silk Soar** charging (`soarCharge`, `clawHeld`), whole-tick coyote/buffer timers, moving ferry jump momentum, and rising Venom/Abyss chases.
- [draw.ts](../src/app/play/escape/breakout/draw.ts) renders the sculpted cavern scenery, dynamic lighting, particles, contraptions, Clawline harpoon, Silk Soar charge effects, and character animations.
- [PrisonMap.tsx](../src/app/play/escape/breakout/PrisonMap.tsx) implements both the Cartographer’s Atlas and the in-game corner `MiniMap` radar, rendering sawblade tracks, Wingmoulds, springs, flip-platforms, and live chase waves.
- [Campaign.tsx](../src/app/play/escape/breakout/Campaign.tsx) handles keyboard/gamepad/touch wiring (including `Q`/`V`/`LT` Clawline, `clawHeld` for grounded Silk Soar, and `Tab` mini-map toggle), HUD readouts, Clawline lock-on & Silk Soar charge badges, molten escape bar, and dialog overlays.

The browser stores campaign milestones under `arcade:escape:breakout:3` and custom map pins under `arcade:escape:pins:3`. Continue restores progress at the last Den Den Mushi; enemies and partial waves reset. Completing a run clears the campaign save and records the best time under `arcade:escape:campaign-best`.

Run `npx tsx --test tests/escape-breakout.test.ts tests/escape-movement.test.ts` for campaign and movement checks. The route tests start at the entrance to each section and advance through player inputs. They cover the dock, moving ferry, Sphinx chase, East Override, Switchback sectors two and four through six, final launch to Safe Cell #7 and timed Riot crossing. Use `npm run build` to verify the production bundle.
