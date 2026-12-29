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
| Pogo on foes, saws, spikes, orbs or Watch snails | Down + J | Down + X |
| Parry | E | LB |
| Heal, on foot or in the air | Hold F | Hold B |
| Use crest skill | K or C | RB |
| Dash · keep holding to sprint | Shift or L | RT |
| Clawline (Horizontal) | Q or V | LT |
| Silk Soar · hold until it launches | Hold W + Q (at a beacon: W + Space, keep holding W) | Hold ↑ + LT (at a beacon: ↑ + A, keep holding ↑) |
| Dive in the air | Down + K | Down + RB |
| Conqueror’s Haki Burst | Up + K | Up + RB |
| Toggle the mini-map (starts hidden) | Tab | — |
| Pause and open Cartographer’s Map | M or Esc | Start |

Hold Jump for height. After finding **Wall Climb**, press toward a wall to cling and jump away. Unlock the **Horizontal Clawline** in **Level 3 · East Cogwork Gauntlet**, then press **Q** / **V** / **LT** to fire a fast horizontal harpoon that zips into golden rings, Watch snails, Void Pogo Orbs, enemies (executing an aerial vault), and walls. Unlock **Silk Soar** in **Level 6 · The Deepest Cells**, then **hold W + Q** (**↑ + LT**) anywhere on solid ground. It winds up for 0.7 seconds and then launches. Letting go early or taking a hit drops the charge, and Jump, Dash, Clawline or Down cancels the climb. In a Golden Soar Beacon, press **Up + Space** and keep holding Up. Pogo (**Down + J**) resets your air dash, double jump, and Clawline when rebounding off enemies, Void Orbs, patrolling sawblades, or Watch snails. On touchscreens the hand button interacts with nearby objects and the dedicated **Claw** button supports both Clawline taps and holding **↑ + Claw** for Silk Soar, lighting up gold when locked onto a horizontal target or charging.

### Claiming abilities

A beaten keeper drops what it was guarding. Walk up and press **R** (**↑** on a gamepad) to claim it. He holds it up, a card says what it does and which keys use it, and the HUD keeps those keys in view until he has used it once. **Rubber Dash** drops from Blugori Alpha and **Aerial Dive** from Minotaurus. Ability chests, crests, Ivankov and the Vivre Card show the same card. The text is in [boons.ts](../src/app/play/escape/breakout/boons.ts).

### Map, story and defeat

- **M** opens the hand-inked map ([Atlas.tsx](../src/app/play/escape/breakout/Atlas.tsx)). Choose **Notebook** for a recap, to replay unlocked scenes and conversations before the finale, or to reread any of the ten wall notes you’ve found.
- Conversations stay in the room, with the speaker’s name and dialogue at the bottom. Each line waits for you. Illustrated cutscenes play automatically. Press **Space** or **A**, or tap the screen, to reveal the rest of a line. Press again to advance, or hold to skip the scene. With reduced motion enabled, advance each shot at your own pace.
- After a defeat he wakes at the last Den Den Mushi, with no menu in between.

Strike enemies to build Haki. A cast costs three Haki. A heal costs five and returns two hearts, and you can start one in the air, where everything stops and you hang still until it is done. Let go early and you must touch something before you can hang again. Walk past a Den Den Mushi on its platform to set your return point. Rest there to refill health and Haki or change crests. Your active Den Den Mushi pulses in mint on both the mini-map and full chart. Before the first one, a defeat sends you back to the dock.

Small brass anchors mark recovery ledges. The active one lights up. During a chase, jumping just over an anchor also sets it. A fall costs a heart and pushes the danger back a little. Standing still on an anchor won’t stop a chase. Lose the last heart and you wake at your last Den Den Mushi.

On the dock, try a running jump to the raised planks. The lower route lets you climb out on either side. In Crimson Watch, strike down on the violet orb to cross the thorns. If you miss, the broken stone shelf below gives you a second chance. The lit rim shrinks as a crumbling or flipping platform gives way. Gold flecks gather just before a broken shelf returns. It takes 2.4 seconds to rebuild and waits for you to move clear. All crests have the same reach and rebound on traversal targets. Each keeps its own attack behavior against enemies.

## Movement and routes

The [Edge interview with Team Cherry](https://pocketmags.com/au/edge-magazine/february-2021/articles/kingdom-come) describes designing spaces around the protagonist’s size and reach. The [Xbox hands-on account](https://news.xbox.com/en-us/2025/08/20/hollow-knight-silksong-hands-on-demo-preview/) highlights how readily the player can react in motion. The measurements below come from this campaign’s own 60 Hz controller.

- A held jump rises 180.5 px in 24 ticks and lands back at its starting height in 44 ticks. At a run it covers about 271 px. Releasing after one tick gives a 50 px hop.
- You have seven ticks to jump after walking off an edge. A jump pressed up to eight ticks early can fire on landing. Releasing it before landing gives a short hop.
- A dash and jump together carry speed forward. Brake or reverse to drop the extra speed. Once Double Jump is unlocked you can interrupt an air dash with it.
- Hold Dash past the end of a dash to sprint at 580 px/s, up from 360. A jump keeps that speed until you land, even if you let go of Dash in the air. Reversing, stopping or taking a hit ends the sprint.
- Falling within 26 px below a ledge while pressing toward it pulls you up onto it. An air dash that clips a beam by 12 px or less slides under it.
- Strikes that land push you back a little and push small foes back further. Damage always throws you away from the blow, then leaves you untouchable for 1.3 seconds.
- The camera holds still through an ordinary jump. It rests against walls, floors and ceilings, and opens downward when a pit or a long fall is ahead.
- The upper dock route teaches three jumps above a safe floor. In Crimson Watch, jump near the edge to clear the thorns, bounce off the orb, then ride the ferry. On the Sphinx bridge, every gap is a line of watch snails about 240 px apart: strike down on each and keep running.

## Combat

- Every attack has a wind-up, a live part and a recovery. The wind-up shows the attack before it can hurt you, and the recovery is your turn.
- Striking a keeper fills its posture. When that breaks, the keeper staggers and is open. Each stagger makes the next one cost 35% more, and a keeper you keep striking answers sooner.
- At most two common foes attack at once. Two keepers share one turn.
- A parry turns aside any blow you can meet with a fist and opens the attacker up. A missed parry locks your strikes for 0.4 seconds.
- Only the first part of a dash passes through a blow (7 ticks), and less of it through spikes, saws and lava (5 ticks). As light, all of it does.
- A blow out of a dash or sprint drives forward and hits harder.
- A keeper on its guard shrugs off a quarter of each blow and gives back little Haki. Strike while it recovers.
- For 2.4 seconds after he is hit, blows on a keeper give very little Haki, and he cannot heal for the first second. Every blow a keeper lands also steadies it, so trading hits does not pay.
- The fruit dive is a stomp from a hop and a crater from a long fall. It has a short recovery, so it can't be repeated on the spot.
- Two common foes may attack at once, three in the last brawls when four or more are left. The late crews gain 15% health for every arm upgrade you carry.
- Heal within 210 px of a resting keeper, even in the air above it, and it cuts the rest short: its quickest close blow lands 0.34 s later (`punish` in foes.ts). Healing at a distance or while it staggers is safe.
- A keeper gets used to techniques: the same trick again within five seconds does less each time (`worn` in run.ts). Crowds in an arena give 0.7 Haki a blow.
- In an arena, guards, shields and axes throw something at a hero standing on a ledge out of their reach.
- Wolves leap at a hero on a low ledge, and everyone on the Cargo Lift rides up with it.
- Bouncing on a keeper's head is good for two bounces. From the third each is worth less, and the keeper strikes straight up (`swat`), cutting its own rest short to do it. Healing right above one draws the same answer. Dash off to the side.
- Blugori Alpha, Hannyabal and Magellan take about five close blows, then make room: a full turn of the blade (`whirl`), or venom both ways (`shed`). Blugori's can be left on foot, since the dash comes after him. Blows slide off while it gathers. Strike three or four times and step back.
- Keeper rooms have no ledges. The floor is the fight.
- Keepers brace against techniques: 60% damage, about a third of the posture, and your fists are busy while you cast. Spend Haki on openings, or keep it to heal.
- Conqueror’s Haki Burst needs three seconds between uses, and never clears poison off the floor.
- Each Armament Infusion adds 21% of your starting strength. Keepers gain 17% health for each one past what the normal route gives, so exploring helps without ending a fight early.
- Minotaurus gets up once after you beat him. Hannyabal gets up twice.
- Magellan’s Hydra is beaten by backing away or dashing out. Hell’s Judgment commits to a spot, so leave the ring once it stops following you. The ring is broken while it hunts and whole once it has chosen; the hand lands when the second ring closes on it.

`tests/escape-combat.test.ts tests/escape-touch.test.ts` holds these rules in place, including that mashing loses to every keeper it covers and that no crest does more than 1.7 times the damage of another.

## Who you fight

Everyone in the prison comes from One Piece: jailers, shield jailers, Blugori, wolves, the Jailer Beasts, Hannyabal, Magellan and the Sphinx. `tests/escape-foes.test.ts` holds the list, so nobody else can be added by accident.

No boss wind-up is shorter than 0.38 real seconds, however fast it has become. A gold glint means the blow can be parried, and a red cross means it cannot. From their second phase, keepers sometimes choose a blow first and then walk into range for it.

## Handcrafted Biome Contraptions

Every floor replaces repetitive vertical shafts with authored horizontal and vertical traversal contraptions:
- **Sawblades (`saw`)**: Patrolling crimson-steel tracks with pogoable spinning blades (White Palace / Cogwork Core inspired).
- **Watch snails (`watchSnail`)**: Surveillance Den Den Mushi hung on chains, some still and some patrolling. They are pogo/Clawline anchors that refund Haki and reset air mobility.
- **Moving Ferries (`motion` / `motionX`)**: Timber, truss, and lava gondolas gliding smoothly across chasms with inherited jump momentum.
- **Flip-Platforms (`flip`)**: Rhythmic Mount Fay / Crystal Peak ledges that telegraph before cycling between solid and intangible.
- **Retracting Spikes (`retract`)**: Musical floor spike strips with warning ticks in thorn and cogwork runs.
- **Springs (`spring`)**: Rare on purpose. There are four: one alone in its shaft in Crimson Watch to teach it, the Holding Pens lift that arms with its lever, and one launch each in the Switchback and the Threshold. A spring carries an idle player along its arc.
- **Doors and secrets**: Rooms are divided by thick rock with a real doorway cut through it. A door shows the sign of what opens it, and slides into its lintel or drops its leaves when it does. A breakable wall is painted as ordinary rock with a hairline crack, a draft and falling grit. The room behind it stays hidden, on screen and on the map, until you break in or free Buggy. The first blow chips it and the second goes through.
- **Hanging walls**: Every other climb uses real stone. Once you own Wall Climb, kick up the torn wall that hangs into the room. Nothing in the Riot blocks the way with planks.

## Cartographer’s Map & Mini-Map Radar

Press **Tab** on desktop (or click the compass icon in the top-right HUD) to toggle the semi-transparent **Corner Mini-Map Radar** in the bottom-left corner. It tracks a live zoomed view around your position showing carved caverns, solid & dashed cyan-gold flip platforms, Clawline rings, Void Orbs, dotted sawblade tracks with live spinning gears, ivory-gold Watch snail diamonds, bright gold spring chevrons, updrafts, Golden Silk-Soar Beacons, nearby Den Den Mushi, active rising Venom/Abyss waves, and your facing arrow. Clicking it opens the full map.

Press **M** or **Esc** to open the **Impel Down Cartographer’s Atlas**:
- **Blueprint & Bathymetry**: Full 1:1 cross-section over subtle topographic contours, stone-hatch rock texture, Calm Belt sea-level wave crest, Act I Descent vs Act II Red Alert wing banners, and fathom depth rulers (`0m` → `−950m`).
- **Impact**: `Run.impact` is the one place a pogo or Clawline catch is felt: a short freeze, a camera kick, the struck thing flashing and giving way (`jolts`, `sparks`), controller rumble, and a note that climbs with each link in the chain (`streak`). Landing or touching a wall resets the chain. Reduced motion drops the shake, kick and rumble.
- **Rhythm**: A bounce covers 240–250 px in 45 ticks at a run, so snails sit about 240 px apart. `tests/escape-runs.test.ts` plays every long run with late, badly aimed inputs; keep it passing when you move anything.
- **Props**: `world.ts` seats every arch, pillar, brazier, spire and lamp on rock as wide as its base, sliding it or leaving it out. Hanging props reach a real ceiling.
- **Vivre Card Objective Compass & Golden Route Thread**: Dynamically computes your next critical-path target from your milestones (`alpha` → `aviary` → `west` → `lock` → `east` [Clawline & Override] → `pit` [Dive & Smash] → `forge` → `cauldron` → `sanctuary` → `vault` [Silk Soar] → `ace` → `landing`/`lift` → `duo` → `bulkhead` → `gates`), drawing an animated dashed golden thread and pulsing **VIVRE** ember beacon. Click **Objective** (`O`) in the toolbar to fly directly to it.
- **Layer Filter Pills**: Independently toggle **Allies**, **Bosses**, **Snails**, **Gear/Secrets**, **Shortcuts**, **Trail**, and **Clawline/Orbs** (including sawblade tracks, Watch snails, springs, updrafts, and Silk-Soar beacons) across the map.
- **Custom Map Pins**: Activate **Pin** (`P`), choose from **Star**, **Danger** (skull), **Shelter** (heart), or **Marker** (flag), and click anywhere on the map to drop or remove persistent pins (stored under `arcade:escape:pins:3`).
- **Completion Telemetry & 1:1 Zone Cutaway**: The inspector tracks Charted %, Allies (`x/6`), Bosses Cleared (`x/5`), Crests Found (`x/7`), unlocked Ability Kit badges (including **Clawline** and **Silk Soar**), and a live 1:1 cutaway rendering all contraptions, custom pins, and active rising hazards.

Map shortcuts: **WASD** pans, scroll/pinch or **+/−** zooms, **C** locates you, **O** flies to your Vivre Card objective, **P** toggles Pin mode, and **F**/**0** fits the entire prison.

| Floor | Critical path | Side routes |
| --- | --- | --- |
| 1 · Crimson Hell | Descend from Anchorworks Hub through The Crimson Watch (retracting thorns, one orb where the fall is short, then a ferry into two orbs in a row, and a spring up the last shaft). Rest at Safe Cell #1B in Armory Bridge before Blugori Alpha for the Warden Key & Rubber Dash. Jump and dash east into the Level 2 plunge shaft. | Climb east from Anchorworks to rescue Buggy in Cell Block 1-A and break the cracked wall. Reaching Armory Bridge unlocks the shortcut home. |
| 2 · Wild Beast Hell | Cross Drop-In Kennels (Watch snail intro), ride the Beastmaster Hub gondola into Shattered Aviary (two snails that rise and fall in turn, then three snails home over thorns) for Wall Climb, and rest at Safe Cell #2B in Sphinx Roost before fleeing the Sphinx through The Crumbling Bridge (west along the top lane, up a crumbling tower, down and back east, up a kicked chimney, then down and west once more to the hole into Level 3). | Vault west from Beastmaster Hub to Holding Pens to rescue Mr. 3 and unlock the Level 1 Shortcut Lever (`Short12` spring lift). |
| 3 · Starvation Hell | Clear West Cogwork Gallery (sawblades, retracting spikes, moving ferry, then a duct home) for West Override, battle through Lockdown Cell-Block (5 waves → Zoan), then enter **East Cogwork Gauntlet** (retracting spikes, patrolling saw, moving ferry, wall climb) to claim **Horizontal Clawline (`Stretch`)** and chain rings to East Override. Drop through the Dustbowl blast door to defeat Minotaurus for Aerial Dive & smash the cracked center floor. | Free Bon Clay in Sun-Baked Cells. Grab Hidden Meat off the Watch snail pogo ledge above East Cogwork Gauntlet. |
| 4 · Blazing Hell | Claim Double Jump in Warden’s Armory, a foundry run in three movements over lava (Clawline, snails, then both with a saw). The ore walk above carries you home to Magma Hub. Then plunge into The Boiling Cauldron to survive Magellan. | Descend west to Searing Block (lava Clawline, moving lava ferry, saw) for Inazuma & `Short45` thermal chimney. From the end of the armory, drop through the Prism Shaft into Light-Light Labyrinth, which runs back west under the foundry for Light and lets out above the Cauldron. |
| 5 · Freezing Hell | Push west through Glacier Outpost and Blizzard Pass (hinged ice floors to a rhythm: two beats, a crossing, three beats) while poisoned. Drop through the western trapdoor to reach Newkama Land. | Climb the crystal shelf & Watch snail at Blizzard Pass to reach Frostbyte Cavern for Ice and the Level 4 Thermal Shortcut Lever (`Short45`). |
| 5.5 · Newkama Land | Meet Ivankov to cure the poison, awaken Gear 5, and unlock Conqueror’s Haki Burst & the Secret Tunnel to Level 6. | Equip the new crest at the next Den Den Mushi. |
| 6 · Eternal Hell | Rescue Jinbe and claim **Silk Soar (`Soar`)** across The Deepest Cells (dark-space Clawline ring, Watch snail & saw chasm). Practice grounded Silk Soar in Ace’s Cell, check Ace’s Vivre Card (**Flame**), rest at Safe Cell #6B, and launch up the Red Alert chimney via Silk Soar. | The Forgotten Wing below Eternal Hub holds an Armament Infusion. After checking the Vivre Card, walk east past the chimney into **Blackbeard’s Clash**. Beat four waves of his crew, defeat Blackbeard, and claim the Dark Fruit on the right. Return west to the chimney when ready. |

### Act II · Red Alert & Escape the Abyss

1. **Lockdown Switchback (`6→4`, `w: 2400`)**: Eight storeys climb away from rising venom, and each has one idea: open venom, the first shelf, a crawl, a snail ladder, a chimney with two blades, a long crawl onto a spring, a bed of thorns crossed lock to lock, and one breath that strings all of it together. Two storeys hand you to the next on a Silk Soar beam.
2. **Cargo Lift & Warden’s Stand (`4→3`)**: Rest at Safe Cell #7 before activating the Cargo Lift. With Bon Clay aboard, interact at the left wall before the fifth and last wave to skip it for an Armament Infusion. Rest at Safe Cell #7B, then defeat Vice Warden Hannyabal & Minorhinoceros and launch upward with Silk Soar.
3. **The Great Riot (`2→1`)**: Rest at Safe Cell #8 and climb five tiers: ramparts to kick up, a soar out over the edge, the riot’s own stand behind torn doors, three hinges that turn over in a wave, and a last run to the threshold.
4. **Escape the Abyss (`Abyssal Threshold` → `The Throat` → `The Abyssal Ascent`)**: Rest at Safe Cell #8B, then drop 13,600 px down a shaft with thorns on one wall and then the other, round one dogleg. Safe Cell #8D waits at the bottom. The Abyss wakes when you step east into the well. From there to daylight takes at least a minute and a half, and `tests/escape-escapes.test.ts` holds it to that.
   - *Chapter 1 · The well* (`throat`, bottom): 5,300 px on foot from the very floor, in eight stages: two jumps to a thorned shelf, wall kicks between two blades, a ladder of snails, the Clawline from lock to lock across the well, a bare wall then the line then the other wall, snails too far apart for a bounce alone, two shelves, and one breath that strings all of it together. Walls that are not meant to be climbed carry thorns. Reaching the ledge halfway up the Throat gives two hearts back, once.
   - *Chapter 2 · The Throat* (`throat`): nine more stages on foot ahead of the lava: the pinch, three wide floors that fold back on each other, a kicked chimney, roots, a crossing onto a beam, ribs, teeth and the gullet. Every floor is sealed except for one gap, and the gaps alternate sides. Safe Cell #8C waits at the top.
   - *Chapter 3 · The Abyssal Ascent* (`bulkhead`): three sealed storeys over the void lake: west across rings, skulls and blades, east above that, then west again to the golden altar.
   - *Chapter 4 · The last beam*: Charge **Silk Soar** (**W + Q** or **Up + Space** in the golden beacon) straight through the `0m` aperture into Surface Doors! Breaching sea level (`escaped:abyss`) slams the Abyssal Bulkhead shut behind you.
5. At the **Gates of Justice (`0m`)**, rest at Safe Cell #9 and defeat Venom Demon Magellan. Board a stolen Navy ship bound for Marineford. Recruiting all six allies unlocks **Six allies, one farewell**.

## Implementation and verification

The escapes are laid out in [escapes.ts](../src/app/play/escape/breakout/escapes.ts). The Sphinx follows `chaseTrail` there, so it takes every turn, climb and plunge behind you. Venom and lava also strike upward from their surface after a 0.72 s warning. Each escape has a recorded button-by-button run in `tests/fixtures/escape-escapes.json`, and `tests/escape-escapes.test.ts` plays it to the end on six hearts. Moving a trap can break a recording, so record that escape again afterwards. The same file floods each layout with every passage walled up in turn, which proves there is no way round any of them. Inside an escape, Silk Soar only launches from golden beams.

The active campaign lives in [breakout](../src/app/play/escape/breakout/).
- [world.ts](../src/app/play/escape/breakout/world.ts) builds the continuous 10,400×18,400 Impel Down geometry, greedy-meshed bedrock, platforms (`flip`, `motion`, `motionX`, `lift`, `rest`, `crumble`), traversal hazards (`saw`, `retract`, `watchSnail`, `spring`, `ring`, `orb`, `updraft`, `soar`, `boulder`), landmarks, arenas, and items.
- [run.ts](../src/app/play/escape/breakout/run.ts) advances at 60 fixed steps per second with horizontal-only Clawline physics, grounded **Silk Soar** charging (`soarCharge`, `clawHeld`), whole-tick coyote/buffer timers, moving ferry jump momentum, and rising Venom/Abyss chases.
- [tale.ts](../src/app/play/escape/breakout/tale.ts) defines dialogue, scene timing and notebook entries. [cinema.ts](../src/app/play/escape/breakout/cinema.ts) stages each cutscene as a few camera cuts, with the camera in [lens.ts](../src/app/play/escape/breakout/lens.ts) and the drawings from `public/arcade/escape/film` in [reelArt.ts](../src/app/play/escape/breakout/reelArt.ts), and [conversation.ts](../src/app/play/escape/breakout/conversation.ts) positions the in-game sprites for dialogue.
- [draw.ts](../src/app/play/escape/breakout/draw.ts) renders the sculpted cavern scenery, dynamic lighting, particles, contraptions, Clawline harpoon, Silk Soar charge effects, and character animations.
- [scenery.ts](../src/app/play/escape/breakout/scenery.ts) places the eight original AI-generated WebP sheets in [terrain](../public/arcade/escape/terrain/). Align shelf rims with the collision surface and spike tips with the damage bounds when changing crops. The canvas renderer can draw the world while the images load.
- [footing.ts](../src/app/play/escape/breakout/footing.ts) tracks the last surface touched, clips the landing shadow to the usable ledge and draws contact effects. The same material selects wood, iron, stone or ice sounds in the score.
- [foes.ts](../src/app/play/escape/breakout/foes.ts) runs every foe’s attacks, posture, turns and movement. [keepers.ts](../src/app/play/escape/breakout/keepers.ts) holds the bosses’ attacks and rules, and [shots.ts](../src/app/play/escape/breakout/shots.ts) moves projectiles and pools.
- [crest.ts](../src/app/play/escape/breakout/crest.ts) holds what each Devil Fruit crest changes about strikes and casts.
- [foeArt.ts](../src/app/play/escape/breakout/foeArt.ts) draws foes and the marks their attacks leave. Nothing bends: [frameArt.ts](../src/app/play/escape/breakout/frameArt.ts) picks the drawing for the moment, the way Luffy has always moved, and [puppet.ts](../src/app/play/escape/breakout/puppet.ts) puts it on screen with the hit flash, frost and rim light. Each character has one atlas in `public/arcade/escape/frames`, and [frames.ts](../src/app/play/escape/breakout/frames.ts) lists its drawings, which ones play for each beat of each move, and where the feet, hands and mouth are. A character without an atlas falls back to the older bent or jointed art. [sheets.ts](../src/app/play/escape/breakout/sheets.ts) unpacks an atlas off the main thread and hands it to the graphics card a band per frame, starting while its owner is still well off screen. Decoding one on first sight froze the game for up to 150 ms, so ask for a sheet with `bringSheet` or `keepSheet` before you draw anyone new.
- [heroArt.ts](../src/app/play/escape/breakout/heroArt.ts) and [shotArt.ts](../src/app/play/escape/breakout/shotArt.ts) draw the hero’s techniques and every projectile. [allyArt.ts](../src/app/play/escape/breakout/allyArt.ts) draws the six prisoners you free, and [sphinxArt.ts](../src/app/play/escape/breakout/sphinxArt.ts) decides the Sphinx’s mood and what it shouts. [snailArt.ts](../src/app/play/escape/breakout/snailArt.ts) hangs the watch snails. The atlases in `frames` and the current Luffy sheets in `gear-five` were made with an AI image generator from the game’s earlier drawings. [shipArt.ts](../src/app/play/escape/breakout/shipArt.ts) draws the ship and times the whole ending. [voices.ts](../src/app/play/escape/breakout/voices.ts) makes the combat sounds.
- [rock.ts](../src/app/play/escape/breakout/rock.ts) paints the carved walls, floors and ceilings in 480 px chunks and reuses them, plus the pillars, brackets and chains that hold every ledge up. Collision stays on the 40 px grid.
- [barriers.ts](../src/app/play/escape/breakout/barriers.ts) draws doors, portcullises, ability seals, trapdoors, cracked walls and their rubble.
- [inkFlow.ts](../src/app/play/escape/breakout/inkFlow.ts) draws lava, venom, the lava fall, the heat above lava and the creeping edge of the poisoned floors: flat colours, an uneven ink line and an eight-drawing loop held for a tenth of a second each. [liquid.ts](../src/app/play/escape/breakout/liquid.ts) still draws the painted sea.
- [light.ts](../src/app/play/escape/breakout/light.ts) lays one gentle tint per hell over the finished world, with no halos around lamps.
- [impacts.ts](../src/app/play/escape/breakout/impacts.ts) draws hit sparks, dust and the camera's shake and kick. [sway.ts](../src/app/play/escape/breakout/sway.ts) swings chains, lanterns and cages.
- [limbs.ts](../src/app/play/escape/breakout/limbs.ts) draws stretched arms, clouds and fire that grow out of his sleeve. `asOne` in ink.ts puts one line round the whole figure, and its `box` must cover everything the blow reaches, behind him too.
- [life.ts](../src/app/play/escape/breakout/life.ts) adds what lives there: growth that bends and can be cut, beetles, moths, drips, prisoners in their cells and dark shapes in the foreground. It only reads the run and respects reduced motion.
- [atmosphere.ts](../src/app/play/escape/breakout/atmosphere.ts) draws the painting behind each hell, two parallax layers, fog, the hero’s light and the vignette.
- [score.ts](../src/app/play/escape/breakout/score.ts) composes the music as it plays. Each hell has its own root, scale and room tone. Arenas add a pulse, and chases and bosses quicken it. Music and effects have separate buses and volumes, and it stops with the menus.
- [PrisonMap.tsx](../src/app/play/escape/breakout/PrisonMap.tsx) implements both the Cartographer’s Atlas and the in-game corner `MiniMap` radar, rendering sawblade tracks, Watch snails, springs, flip-platforms, and live chase waves.
- [Campaign.tsx](../src/app/play/escape/breakout/Campaign.tsx) handles keyboard/gamepad/touch wiring (including `Q`/`V`/`LT` Clawline, `clawHeld` for grounded Silk Soar, and `Tab` mini-map toggle), HUD readouts, Clawline lock-on & Silk Soar charge badges, molten escape bar, and dialog overlays.

- [options.ts](../src/app/play/escape/breakout/options.ts) reads and saves the player’s settings: remapped keys and gamepad buttons, volumes, shake, flash, reduced motion, danger shapes and the assists (game speed, extra hearts, longer grace, slower chases). Every assist starts off. They are stored under `arcade:escape:options:1`.

`readSave` in run.ts keeps only flags it knows. **A new kind of flag must be added to `KNOWN_FLAGS`, or progress is lost on Continue.** `tests/escape-shell.test.ts` checks every flag the world can set.

Character drawings load for the current floor and its neighbours, and leave memory further away (`FLOOR_REELS` in frameArt.ts). Add a foe there when you place it on a new floor, or it will appear a moment late. Rock, backdrops and tints are prepared ahead of the camera by `warmAhead` in atmosphere.ts. On a sharp screen the game drops its resolution a step when frames stay slow for two seconds, and raises it again after a calm stretch.

`tests/escape-clearance.test.ts` measures the room above, below and beside every ledge, ring, spring and climb. `tests/escape-fights.test.ts` holds the boss timing and parry rules.

The browser stores campaign milestones under `arcade:escape:breakout:3` and custom map pins under `arcade:escape:pins:3`. Continue restores progress at the last Den Den Mushi; enemies and partial waves reset, except the packs already beaten before Blackbeard (`clash:N`). Completing a run clears the campaign save and records the best time under `arcade:escape:campaign-best`.

Run `npx tsx --test tests/escape-*.test.ts` for campaign and movement checks. The route tests start at the entrance to each section and advance through player inputs. They cover the dock, moving ferry, Sphinx chase, East Override, every Switchback sector, the whole Throat in one climb with the lava live, final launch to Safe Cell #7 and timed Riot crossing. They also cover the sprint, the ledge pull-up, knockback and the camera’s room framing. `tests/escape-runs.test.ts` covers the longer runs. `tests/escape-routes.test.ts` checks individual jumps, recovery routes and clearance. `tests/escape-footing.test.ts` checks surface contact and traversal behavior. Use `npm run build` to verify the production bundle.
- [joints.ts](../src/app/play/escape/breakout/joints.ts) records where a boss's mouth, hands and shoulders are each frame. Shots with a `part` are drawn leaving that spot. Where they can hurt is unchanged.
- [giantArt.ts](../src/app/play/escape/breakout/giantArt.ts) draws the masked giant behind Magellan in his last phase. It is built from joints every frame: planted hands that step, springs for weight, and simulated chains. It only draws. The blow itself is `judgment` in keepers.ts.
