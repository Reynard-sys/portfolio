# The Great Escape · Impel Down

Open `/play/escape` and choose **Begin descent**. The first goal is to reach Ace before the transfer. The Vivre Card points into the prison. At Ace’s cell, check which way the card pulls. Chase the convoy back to the surface through the Lockdown Switchback and the rising-lava Abyss.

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
| Heal, on foot or in the air | Hold F | Hold B |
| Use crest skill | K or C | RB |
| Dash · keep holding to sprint | Shift or L | RT |
| Clawline (Horizontal) | Q or V | LT |
| Silk Soar · hold until it launches | Hold W + Q (at a beacon: W + Space, keep holding W) | Hold ↑ + LT (at a beacon: ↑ + A, keep holding ↑) |
| Dive in the air | Down + K | Down + RB |
| Conqueror’s Haki Burst | Up + K | Up + RB |
| Toggle Corner Mini-Map Radar | Tab | — |
| Pause and open Cartographer’s Map | M or Esc | Start |

Hold Jump for height. After finding **Wall Climb**, press toward a wall to cling and jump away. Unlock the **Horizontal Clawline** in **Level 3 · East Cogwork Gauntlet**, then press **Q** / **V** / **LT** to fire a fast horizontal harpoon that zips into golden rings, Wingmoulds, Void Pogo Orbs, enemies (executing an aerial vault), and walls. Unlock **Silk Soar** in **Level 6 · The Deepest Cells**, then **hold W + Q** (**↑ + LT**) anywhere on solid ground. It winds up for 0.7 seconds and then launches. Letting go early or taking a hit drops the charge, and Jump, Dash, Clawline or Down cancels the climb. In a Golden Soar Beacon, press **Up + Space** and keep holding Up. Pogo (**Down + J**) resets your air dash, double jump, and Clawline when rebounding off enemies, Void Orbs, patrolling sawblades, or Wingmoulds. On touchscreens the hand button interacts with nearby objects and the dedicated **Claw** button supports both Clawline taps and holding **↑ + Claw** for Silk Soar, lighting up gold when locked onto a horizontal target or charging.

### Claiming abilities

A beaten keeper drops what it was guarding. Walk up and press **R** (**↑** on a gamepad) to claim it. He holds it up, a card says what it does and which keys use it, and the HUD keeps those keys in view until he has used it once. **Rubber Dash** drops from Blugori Alpha and **Aerial Dive** from Minotaurus. Ability chests, crests, Ivankov and the Vivre Card show the same card. The text is in [boons.ts](../src/app/play/escape/breakout/boons.ts).

### Map, story and defeat

- **M** opens the hand-inked map ([Atlas.tsx](../src/app/play/escape/breakout/Atlas.tsx)). Choose **Notebook** for a recap, to replay unlocked scenes and conversations before the finale, or to reread any of the ten wall notes you’ve found.
- Cutscenes play automatically. Press **Space** or **A**, or tap the screen, to reveal the rest of a line. Press again to advance, or hold to skip the scene. With reduced motion enabled, advance each shot at your own pace.
- After a defeat he wakes at the last Den Den Mushi, with no menu in between.

Strike enemies to build Haki. A cast costs three Haki. A heal costs five and returns two hearts, and you can start one in the air, where you sink slowly while it lasts. Walk past a Den Den Mushi on its platform to set your return point. Rest there to refill health and Haki or change crests. Your active Den Den Mushi pulses in mint on both the mini-map and full chart. Before the first one, a defeat sends you back to the dock.

Blue sanctuary ledges give you a rest during a chase and a place to retry a missed jump. A defeat still sends you to your last Den Den Mushi. Watch the lit rim on a crumbling or flipping platform. It shrinks toward the center as the floor gives way.

## Movement and routes

The [Edge interview with Team Cherry](https://pocketmags.com/au/edge-magazine/february-2021/articles/kingdom-come) describes designing spaces around the protagonist’s size and reach. The [Xbox hands-on account](https://news.xbox.com/en-us/2025/08/20/hollow-knight-silksong-hands-on-demo-preview/) highlights how readily the player can react in motion. The measurements below come from this campaign’s own 60 Hz controller.

- A held jump rises 180.5 px in 24 ticks and lands back at its starting height in 44 ticks. At a run it covers about 271 px. Releasing after one tick gives a 50 px hop.
- You have seven ticks to jump after walking off an edge. A jump pressed up to eight ticks early can fire on landing. Releasing it before landing gives a short hop.
- A dash and jump together carry speed forward. Brake or reverse to drop the extra speed. Once Double Jump is unlocked you can interrupt an air dash with it.
- Hold Dash past the end of a dash to sprint at 580 px/s, up from 360. A jump keeps that speed until you land, even if you let go of Dash in the air. Reversing, stopping or taking a hit ends the sprint.
- Falling within 26 px below a ledge while pressing toward it pulls you up onto it. An air dash that clips a beam by 12 px or less slides under it.
- Strikes that land push you back a little and push small foes back further. Damage always throws you away from the blow, then leaves you untouchable for 1.3 seconds.
- The camera holds still through an ordinary jump. It rests against walls, floors and ceilings, and opens downward when a pit or a long fall is ahead.
- The upper dock route teaches three jumps above a safe floor. In Crimson Watch, jump near the edge to clear the thorns, bounce off the orb, then ride the ferry. On the Sphinx bridge, every gap is a line of wings about 240 px apart: strike down on each and keep running.

## Combat

- Every attack has a wind-up, a live part and a recovery. The wind-up shows the attack before it can hurt you, and the recovery is your turn.
- Striking a keeper fills its posture. When that breaks, the keeper staggers and is open. Each stagger makes the next one cost 35% more, and a keeper you keep striking answers sooner.
- At most two common foes attack at once. Two keepers share one turn.
- A parry turns aside any blow you can meet with a fist and opens the attacker up. A missed parry locks your strikes for 0.4 seconds.
- Only the first part of a dash passes through a blow. As light, all of it does.
- A blow out of a dash or sprint drives forward and hits harder.
- A keeper on its guard shrugs off a quarter of each blow and gives back little Haki. Strike while it recovers.
- For 2.4 seconds after he is hit, blows on a keeper give very little Haki, and he cannot heal for the first second. Every blow a keeper lands also steadies it, so trading hits does not pay.
- The fruit dive is a stomp from a hop and a crater from a long fall. It has a short recovery, so it can't be repeated on the spot.
- Two common foes may attack at once, three in the last brawls when four or more are left. The late crews gain 15% health for every arm upgrade you carry.
- Heal within 210 px of a resting keeper, even in the air above it, and it cuts the rest short: its quickest close blow lands 0.34 s later (`punish` in foes.ts). Healing at a distance or while it staggers is safe.
- A keeper gets used to techniques: the same trick again within five seconds does less each time (`worn` in run.ts). Crowds in an arena give 0.7 Haki a blow.
- In an arena, guards, shields and axes throw something at a hero standing on a ledge out of their reach.
- Wolves leap at a hero on a low ledge, and bats on the Cargo Lift ride up with it.
- Keepers brace against techniques: 60% damage, about a third of the posture, and your fists are busy while you cast. Spend Haki on openings, or keep it to heal.
- Conqueror’s Haki Burst needs three seconds between uses, and never clears poison off the floor.
- Each Armament Infusion adds 21% of your starting strength. Keepers gain 17% health for each one past what the normal route gives, so exploring helps without ending a fight early.
- Minotaurus gets up once after you beat him. Hannyabal gets up twice.
- Magellan’s Hydra is beaten by backing away or dashing out. Hell’s Judgment commits to a spot, so leave the ring once it stops following you. The ring is broken while it hunts and whole once it has chosen; the hand lands when the second ring closes on it.

`tests/escape-combat.test.ts tests/escape-touch.test.ts` holds these rules in place, including that mashing loses to every keeper it covers and that no crest does more than 1.7 times the damage of another.

## The Undertow

Original creatures, built by the tide under the prison from the things it drowned. Their attacks are in [tide.ts](../src/app/play/escape/breakout/tide.ts). [tideArt.ts](../src/app/play/escape/breakout/tideArt.ts) draws them joint by joint every frame, with no sprite sheet: feet stay planted, knees bend, and cloth and tails trail behind.

| Creature | What it asks | Answer |
| --- | --- | --- |
| Wickbearer | Spacing. Its hooked pole outreaches you. | Step inside the hook, or parry it |
| Tollback | When to jump. It tucks into its bell and rings a wave both ways. | Jump the wave, then strike while it recovers |
| Siltmaw | Standing still. It swims under you, stops, then erupts. | Keep walking, then hit it while it lies slumped |
| Veilray | Looking up. It glides through you or fans three spines. | Stand between the spines, or parry |
| The Tallyman | All four, at the end of the Forgotten Wing. | At 55% health it adds a leap and a second cut |

No wind-up is shorter than 0.3 real seconds, however fast a foe has become. From their second phase, keepers sometimes choose a blow first and then walk into range for it. `tests/escape-tide.test.ts` holds these rules.

## Handcrafted Biome Contraptions

Every floor replaces repetitive vertical shafts with authored horizontal and vertical traversal contraptions:
- **Sawblades (`saw`)**: Patrolling crimson-steel tracks with pogoable spinning blades (White Palace / Cogwork Core inspired).
- **Wingmoulds (`wingmould`)**: Stationary and patrolling ivory-gold pogo/Clawline anchors that refund Haki and reset air mobility.
- **Moving Ferries (`motion` / `motionX`)**: Timber, truss, and lava gondolas gliding smoothly across chasms with inherited jump momentum.
- **Flip-Platforms (`flip`)**: Rhythmic Mount Fay / Crystal Peak ledges that telegraph before cycling between solid and intangible.
- **Retracting Spikes (`retract`)**: Musical floor spike strips with warning ticks in thorn and cogwork runs.
- **Springs (`spring`)**: Rare on purpose. There are four: one alone in its shaft in Crimson Watch to teach it, the Holding Pens lift that arms with its lever, and one launch each in the Switchback and the Threshold. A spring carries an idle player along its arc.
- **Doors and secrets**: Rooms are divided by thick rock with a real doorway cut through it. A door shows the sign of what opens it, and slides into its lintel or drops its leaves when it does. A breakable wall is painted as ordinary rock with a hairline crack, a draft and falling grit. The room behind it stays hidden, on screen and on the map, until you break in or free Buggy. The first blow chips it and the second goes through.
- **Hanging walls**: Every other climb uses real stone. Once you own Wall Climb, kick up the torn wall that hangs into the room. Nothing in the Riot blocks the way with planks.

## Cartographer’s Map & Mini-Map Radar

Press **Tab** on desktop (or click the compass icon in the top-right HUD) to toggle the semi-transparent **Corner Mini-Map Radar** in the bottom-left corner. It tracks a live zoomed view around your position showing carved caverns, solid & dashed cyan-gold flip platforms, Clawline rings, Void Orbs, dotted sawblade tracks with live spinning gears, ivory-gold Wingmould diamonds, bright gold spring chevrons, updrafts, Golden Silk-Soar Beacons, nearby Den Den Mushi, active rising Venom/Abyss waves, and your facing arrow. Clicking it opens the full map.

Press **M** or **Esc** to open the **Impel Down Cartographer’s Atlas**:
- **Blueprint & Bathymetry**: Full 1:1 cross-section over subtle topographic contours, stone-hatch rock texture, Calm Belt sea-level wave crest, Act I Descent vs Act II Red Alert wing banners, and fathom depth rulers (`0m` → `−950m`).
- **Impact**: `Run.impact` is the one place a pogo or Clawline catch is felt: a short freeze, a camera kick, the struck thing flashing and giving way (`jolts`, `sparks`), controller rumble, and a note that climbs with each link in the chain (`streak`). Landing or touching a wall resets the chain. Reduced motion drops the shake, kick and rumble.
- **Rhythm**: A bounce covers 240–250 px in 45 ticks at a run, so wings sit about 240 px apart. `tests/escape-runs.test.ts` plays every long run with late, badly aimed inputs; keep it passing when you move anything.
- **Props**: `world.ts` seats every arch, pillar, brazier, spire and lamp on rock as wide as its base, sliding it or leaving it out. Hanging props reach a real ceiling.
- **Vivre Card Objective Compass & Golden Route Thread**: Dynamically computes your next critical-path target from your milestones (`alpha` → `aviary` → `west` → `lock` → `east` [Clawline & Override] → `pit` [Dive & Smash] → `forge` → `cauldron` → `sanctuary` → `vault` [Silk Soar] → `ace` → `landing`/`lift` → `duo` → `bulkhead` → `gates`), drawing an animated dashed golden thread and pulsing **VIVRE** ember beacon. Click **Objective** (`O`) in the toolbar to fly directly to it.
- **Layer Filter Pills**: Independently toggle **Allies**, **Bosses**, **Snails**, **Gear/Secrets**, **Shortcuts**, **Trail**, and **Clawline/Orbs** (including sawblade tracks, Wingmoulds, springs, updrafts, and Silk-Soar beacons) across the map.
- **Custom Map Pins**: Activate **Pin** (`P`), choose from **Star**, **Danger** (skull), **Shelter** (heart), or **Marker** (flag), and click anywhere on the map to drop or remove persistent pins (stored under `arcade:escape:pins:3`).
- **Completion Telemetry & 1:1 Zone Cutaway**: The inspector tracks Charted %, Allies (`x/6`), Bosses Cleared (`x/5`), Crests Found (`x/7`), unlocked Ability Kit badges (including **Clawline** and **Silk Soar**), and a live 1:1 cutaway rendering all contraptions, custom pins, and active rising hazards.

Map shortcuts: **WASD** pans, scroll/pinch or **+/−** zooms, **C** locates you, **O** flies to your Vivre Card objective, **P** toggles Pin mode, and **F**/**0** fits the entire prison.

| Floor | Critical path | Side routes |
| --- | --- | --- |
| 1 · Crimson Hell | Descend from Anchorworks Hub through The Crimson Watch (retracting thorns, one orb where the fall is short, then a ferry into two orbs in a row, and a spring up the last shaft). Rest at Safe Cell #1B in Armory Bridge before Blugori Alpha for the Warden Key & Rubber Dash. Jump and dash east into the Level 2 plunge shaft. | Climb east from Anchorworks to rescue Buggy in Cell Block 1-A and break the cracked wall. Reaching Armory Bridge unlocks the shortcut home. |
| 2 · Wild Beast Hell | Cross Drop-In Kennels (Wingmould intro), ride the Beastmaster Hub gondola into Shattered Aviary (two wings that rise and fall in turn, then three wings home over thorns) for Wall Climb, and rest at Safe Cell #2B in Sphinx Roost before fleeing west across The Crumbling Bridge (low-ceiling dash tunnel, retracting spikes, then one, two and three bounces between breathers). | Vault west from Beastmaster Hub to Holding Pens to rescue Mr. 3 and unlock the Level 1 Shortcut Lever (`Short12` spring lift). |
| 3 · Starvation Hell | Clear West Cogwork Gallery (sawblades, retracting spikes, moving ferry, then a duct home) for West Override, battle through Lockdown Cell-Block (5 waves → Zoan), then enter **East Cogwork Gauntlet** (retracting spikes, patrolling saw, moving ferry, wall climb) to claim **Horizontal Clawline (`Stretch`)** and chain rings to East Override. Drop through the Dustbowl blast door to defeat Minotaurus for Aerial Dive & smash the cracked center floor. | Free Bon Clay in Sun-Baked Cells. Grab Hidden Meat off the Wingmould pogo ledge above East Cogwork Gauntlet. |
| 4 · Blazing Hell | Claim Double Jump in Warden’s Armory, a foundry run in three movements over lava (Clawline, wings, then both with a saw). The ore walk above carries you home to Magma Hub. Then plunge into The Boiling Cauldron to survive Magellan. | Descend west to Searing Block (lava Clawline, moving lava ferry, saw) for Inazuma & `Short45` thermal chimney. From the end of the armory, drop through the Prism Shaft into Light-Light Labyrinth, which runs back west under the foundry for Light and lets out above the Cauldron. |
| 5 · Freezing Hell | Push west through Glacier Outpost and Blizzard Pass (hinged ice floors to a rhythm: two beats, a crossing, three beats) while poisoned. Drop through the western trapdoor to reach Newkama Land. | Climb the crystal shelf & Wingmould at Blizzard Pass to reach Frostbyte Cavern for Ice and the Level 4 Thermal Shortcut Lever (`Short45`). |
| 5.5 · Newkama Land | Meet Ivankov to cure the poison, awaken Gear 5, and unlock Conqueror’s Haki Burst & the Secret Tunnel to Level 6. | Equip the new crest at the next Den Den Mushi. |
| 6 · Eternal Hell | Rescue Jinbe and claim **Silk Soar (`Soar`)** across The Deepest Cells (dark-space Clawline ring, Wingmould & saw chasm). Practice grounded Silk Soar in Ace’s Cell, check Ace’s Vivre Card (**Flame**), rest at Safe Cell #6B, and launch up the Red Alert chimney via Silk Soar. | Drop below Eternal Hub into Forgotten Wing for Dark, then climb back by the hanging wall & Wingmoulds (with a second chance at Blackbeard’s Clash mid-switchback). |

### Act II · Red Alert & Escape the Abyss

1. **Lockdown Switchback (`6→4`, `w: 1600`)**: Six sectors climb away from rising venom, and each has one idea. Sector 2 is a ladder of four wings that doubles back on itself, sector 3 a relay across a moving deck, sector 4 a laser shelf, sector 5 a running jump into a pair of Clawline rings, and sector 6 strings all of it together. Wall kicks and Silk Soar link the sectors.
2. **Cargo Lift & Warden’s Stand (`4→3`)**: Rest at Safe Cell #7 before activating the Cargo Lift. With Bon Clay aboard, interact at the left wall before the fifth and last wave to skip it for an Armament Infusion. Rest at Safe Cell #7B, then defeat Vice Warden Hannyabal & Minorhinoceros and launch upward with Silk Soar.
3. **The Great Riot (`2→1`)**: Rest at Safe Cell #8 and climb five tiers: ramparts to kick up, a soar out over the edge, the riot’s own stand behind torn doors, three hinges that turn over in a wave, and a last run to the threshold.
4. **Escape the Abyss (`Abyssal Threshold` → `The Throat` → `The Abyssal Ascent`)**: Rest at Safe Cell #8B, then drop 2,900 px down a quiet shaft. The Abyss wakes when you walk into the pit at the bottom.
   - *Chapter 1 · The Throat* (`throat`): climb 2,900 px back out ahead of the lava. Three stages: ribs (rings and wing ladders), teeth (a kicked chimney with two sawblades) and the gullet (a ring, two wings and a turn up through the hall floor). Blue ledges hold the lava back between them, and Safe Cell #8C waits at the top.
   - *Chapter 2 · The Void Lake Relay* (`bulkhead` lower): 2,400px continuous east-to-west horizontal dash across Clawline rings, Wingmoulds, patrolling sawblade, crumbling ledge, Skullwing flyers, Chapter 2 Sanctuary, moving lava ferry, Void Orb, and western thermal updraft.
   - *Chapter 3 · Cogwork Ascent* (`bulkhead` upper): out along a ring and three wings to the Chapter 3 Sanctuary, then home above the same line through ring, wing, wing, ring.
   - *Chapter 4 · The Spiked Silk-Soar Chimney*: Land on the Golden Summit Altar flanked by chimney thorns (with a fallback recovery ledge & Void Orb). Charge **Silk Soar** (**W + Q** or **Up + Space** in the golden beacon) straight through the `0m` aperture into Surface Doors! Breaching sea level (`escaped:abyss`) slams the Abyssal Bulkhead shut behind you.
5. At the **Gates of Justice (`0m`)**, rest at Safe Cell #9 and defeat Venom Demon Magellan. Board a stolen Navy ship bound for Marineford. Recruiting all six allies unlocks **Six allies, one farewell**.

## Implementation and verification

The active campaign lives in [breakout](../src/app/play/escape/breakout/).
- [world.ts](../src/app/play/escape/breakout/world.ts) builds the continuous 10,400×18,400 Impel Down geometry, greedy-meshed bedrock, platforms (`flip`, `motion`, `motionX`, `lift`, `rest`, `crumble`), traversal hazards (`saw`, `retract`, `wingmould`, `spring`, `ring`, `orb`, `updraft`, `soar`, `boulder`), landmarks, arenas, and items.
- [run.ts](../src/app/play/escape/breakout/run.ts) advances at 60 fixed steps per second with horizontal-only Clawline physics, grounded **Silk Soar** charging (`soarCharge`, `clawHeld`), whole-tick coyote/buffer timers, moving ferry jump momentum, and rising Venom/Abyss chases.
- [tale.ts](../src/app/play/escape/breakout/tale.ts) defines dialogue, scene timing and notebook entries. [cinema.ts](../src/app/play/escape/breakout/cinema.ts) animates the cutscenes and [taleArt.ts](../src/app/play/escape/breakout/taleArt.ts) stages conversations.
- [draw.ts](../src/app/play/escape/breakout/draw.ts) renders the sculpted cavern scenery, dynamic lighting, particles, contraptions, Clawline harpoon, Silk Soar charge effects, and character animations.
- [foes.ts](../src/app/play/escape/breakout/foes.ts) runs every foe’s attacks, posture, turns and movement. [keepers.ts](../src/app/play/escape/breakout/keepers.ts) holds the bosses’ attacks and rules, and [shots.ts](../src/app/play/escape/breakout/shots.ts) moves projectiles and pools.
- [crest.ts](../src/app/play/escape/breakout/crest.ts) holds what each Devil Fruit crest changes about strikes and casts.
- [foeArt.ts](../src/app/play/escape/breakout/foeArt.ts) poses foes from their current attack. [puppet.ts](../src/app/play/escape/breakout/puppet.ts) bends their drawings as WebGL meshes on the joints in [rigs.ts](../src/app/play/escape/breakout/rigs.ts), and falls back to flat drawings without WebGL.
- [heroArt.ts](../src/app/play/escape/breakout/heroArt.ts) and [shotArt.ts](../src/app/play/escape/breakout/shotArt.ts) draw the hero’s techniques and every projectile. [allyArt.ts](../src/app/play/escape/breakout/allyArt.ts) draws and animates the six prisoners you free, and [sphinxArt.ts](../src/app/play/escape/breakout/sphinxArt.ts) the Sphinx. [shipArt.ts](../src/app/play/escape/breakout/shipArt.ts) draws the ship and times the whole ending. [voices.ts](../src/app/play/escape/breakout/voices.ts) makes the combat sounds.
- [rock.ts](../src/app/play/escape/breakout/rock.ts) paints the carved walls, floors and ceilings in 480 px chunks and reuses them, plus the pillars, brackets and chains that hold every ledge up. Collision stays on the 40 px grid.
- [barriers.ts](../src/app/play/escape/breakout/barriers.ts) draws doors, portcullises, ability seals, trapdoors, cracked walls and their rubble.
- [life.ts](../src/app/play/escape/breakout/life.ts) adds what lives there: growth that bends and can be cut, beetles, moths, drips, prisoners in their cells and dark shapes in the foreground. It only reads the run and respects reduced motion.
- [atmosphere.ts](../src/app/play/escape/breakout/atmosphere.ts) draws the painting behind each hell, two parallax layers, fog, the hero’s light and the vignette.
- [score.ts](../src/app/play/escape/breakout/score.ts) composes the music as it plays. Each hell has its own root, scale and room tone. Arenas add a pulse, and chases and bosses quicken it. It follows the mute button and stops with the menus.
- [PrisonMap.tsx](../src/app/play/escape/breakout/PrisonMap.tsx) implements both the Cartographer’s Atlas and the in-game corner `MiniMap` radar, rendering sawblade tracks, Wingmoulds, springs, flip-platforms, and live chase waves.
- [Campaign.tsx](../src/app/play/escape/breakout/Campaign.tsx) handles keyboard/gamepad/touch wiring (including `Q`/`V`/`LT` Clawline, `clawHeld` for grounded Silk Soar, and `Tab` mini-map toggle), HUD readouts, Clawline lock-on & Silk Soar charge badges, molten escape bar, and dialog overlays.

The browser stores campaign milestones under `arcade:escape:breakout:3` and custom map pins under `arcade:escape:pins:3`. Continue restores progress at the last Den Den Mushi; enemies and partial waves reset. Completing a run clears the campaign save and records the best time under `arcade:escape:campaign-best`.

Run `npx tsx --test tests/escape-breakout.test.ts tests/escape-movement.test.ts tests/escape-runs.test.ts tests/escape-combat.test.ts tests/escape-touch.test.ts` for campaign and movement checks. The route tests start at the entrance to each section and advance through player inputs. They cover the dock, moving ferry, Sphinx chase, East Override, every Switchback sector, the whole Throat in one climb with the lava live, final launch to Safe Cell #7 and timed Riot crossing. They also cover the sprint, the ledge pull-up, knockback and the camera’s room framing. `tests/escape-runs.test.ts` holds every route. Use `npm run build` to verify the production bundle.
- [joints.ts](../src/app/play/escape/breakout/joints.ts) records where a boss's mouth, hands and shoulders are each frame. Shots with a `part` are drawn leaving that spot. Where they can hurt is unchanged.
- [giantArt.ts](../src/app/play/escape/breakout/giantArt.ts) draws the masked giant behind Magellan in his last phase. It is built from joints every frame: planted hands that step, springs for weight, and simulated chains. It only draws. The blow itself is `judgment` in keepers.ts.
