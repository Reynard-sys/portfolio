# The Great Escape · Expedition

> Archived mode. See [the current two-act campaign](./escape-breakout.md) for the playable route.

Choose **Break out** for a new expedition or **Continue** to return to the last safe cell or keeper approach. The separate **Timed run** keeps the six-and-a-half-minute route, two retries, shuffled crew and sealed relics. The fastest time belongs to that mode.

## How the reference informed the game

The useful question for movement is how often a player can still correct a mistake. Straight terrain makes the last safe takeoff point visible. A reversal should change horizontal travel immediately. A short jump must clear a low attack without leaving the character floating. A successful downward strike is both a hit and a new chance to move. Team Cherry discusses precise movement and terrain in [Source Gaming’s interview](https://sourcegaming.info/2025/04/09/straight-from-the-source-team-cherry/). William Pellen describes bouncing in [Tosche Station’s interview](https://toschestation.net/on-bugs-and-bouncing-hollow-knights-william-pellen-interview/).

The following are public observations and Expedition design choices. No private game code, artwork, animation frames or audio were extracted. A community recording is a rough target. It cannot establish input latency or identical physics.

| Response | Reference | Expedition at 60 simulation steps per second |
| --- | --- | --- |
| Jump | A [community comparison of screen recordings](https://www.reddit.com/r/metroidvania/comments/1g802xs/metroidvanias_abilitiespowers_chart/) estimates 0.40 s and 30% of screen height to apex. | 24 steps, 162.25 units in a 540-unit reference view. One step of held input gives about 31 units. A second jump resets the ascent. Portrait and arena framing change the visible fraction. |
| Turn | The [movement analysis](https://gamedev.net/tutorials/game-design/game-design-and-theory/hollow-knight-design-critique-r4996) describes immediate horizontal control. | 330 units/s, including in air and on the frozen floor. Wall kicks, recoil and hurt reactions briefly override steering. |
| Dash | The [ordinary dash](https://hollowknight.wiki/w/Mothwing_Cloak) and [phasing cooldown](https://hollowknight.wiki/w/Shade_Cloak) run separately. | 160 units over 10 steps. Cooldown 0.60 s, reduced to 0.40 s with Soru. Phasing starts at 1.50 s. A bounce restores the dash. Ember also restores phasing. |
| Strike | The [Quick Slash timing notes](https://hollowknight.wiki/w/Quick_Slash) distinguish active time from the interval between attacks. | Rubber and Flame use 0.35 s active and a 0.41 s interval, rounded to 25 steps between starts. Ice uses 0.32/0.38 s. Lightning uses 0.28/0.28 s. Turning retracts a horizontal strike. Targets can take one hit per swing. |
| Impact | Tuned for the existing characters and weapon reach. | Two frozen steps for ordinary hits and bounces. Stronger feedback for a tip hit, parry, knockout or stagger. Inputs remain buffered. Normal side and upward hits preserve the jump trajectory. |
| Healing | [Focus](https://hollowknight.wiki/w/Focus) distinguishes the first heal from sustained healing. | Hold still on the ground for 1.141 s, then 0.891 s per additional heart. The first two heals take 69 and 54 steps. Each costs three Haki, also the cost of a Haki Art. Glass and Awakened Resonance shorten the commitment. |
| Camera | Tuned against the prison geometry. | A 172-unit upward allowance keeps one jump steady. Hold vertical aim while standing still for 0.36 s to survey a shaft. The camera widens for duels and dampens short reversals. |

## One prison and one escape

Team Cherry described starting with a central crossroads, loosening the prescribed route and keeping shortcuts that rewarded skilled traversal. [PC Gamer’s map interview](https://www.pcgamer.com/how-to-design-a-great-metroidvania-map/) The team also discussed how a familiar place can change over a journey and how much information to reveal on a map. [Game Informer’s making-of interview](https://gameinformer.com/2018/10/15/the-making-of-hollow-knight)

The Thousand Sunny hangs from six moorings. Its crew is scattered through the prison. Each broken chain changes the route home. The ending reflects who made it aboard.

```text
                          Sea Wall
                             ↑
  Bone Yard    ←──────── Crown Walk ───────→ Red Watch
      ↕                      ↕                    ↕
  Salt Vault   ←──────── Pump House ───────→ Empty Mess
      ↕                      ↕                    ↕
  Anchorworks  ←──────── Dry Dock ─────────→ Furnace Hall
```

The gold compass gives the next objective and a direction. **M**, **Esc**, **Start** or the pause button opens a schematic chart. Its dotted line follows passages and active shafts. A straw hat marks the player and a mint ring marks the last rest. Twin chevrons mark working steam currents. The chart reveals district names, crew and caches as you explore.

The six links on the Prison Chart follow the keeper order below. Each broken link corresponds to a chain removed from the Sunny. The crew count is independent of mooring progress.

The seven diamonds under health track relics. Gray outlines mark unseen districts, amber centers mark available relics and solid gold marks equipped relics. The timed route also shows a lock for a sealed relic. The numbered orb holds Haki. Healing and Arts cost three Haki each.

- **Follow the quay west.** Walk up the stone steps to Patch, then jump the ledges past the turning gears to reach Blugori Alpha. The first victory restores steam in the western shaft and beside the ship.
- **Choose a route.** Stand in the western current to reach the Salt Vault, or return to the dock and use the steam to crest the east wall into Furnace Hall. The compass switches to a local keeper when you take a detour.
- **Look above and below.** Cross the aqueduct or enter the cistern beneath it to find Saber. In the mess, the high service bridge avoids the saw pit. Hold vertical aim while standing still to look along a shaft.
- **Ride the steam.** Let the current lift you, then steer sideways at the landing. Hold **Down + Jump** to descend a brass grate, or **Dive + Jump** on touch. Release at the desired gallery. At two victories the Sunny rises to the Pump House. At four it reaches Crown Walk.
- **Sail out.** The sixth release powers the final jet west of Crown Walk. Ride it to daylight at the Sea Wall. You can still drop back into the prison before the duel. Rescued crew appear aboard. Unclaimed relics stay where you left them.

Three bell perches use combat abilities as exploration tools. They teach Wick, a small prison canary, one call each. A new call equips immediately. Switch calls on the chart between fights.

| Visit | Return with | Action | Call |
| --- | --- | --- | --- |
| Anchorworks | Great Slash from Salt Vault | Release a charged strike at the bell | Brass adds one Haki to a perfect parry |
| Salt Vault | Moonwalk from Furnace Hall | Air jump within the bell’s reach | Glass shortens healing time by 20% |
| Furnace Hall | Flash-Step from Anchorworks | Dash diagonally up through the bell | Ember restores phasing after a bounce |

## Persistence

Crossing districts preserves the world, including defeated guards and spent pickups. A safe cell restores health and sets the return point. Entering a duel records its approach. On defeat, unspent Haki stays on the last safe footing until recovered or replaced by the next defeat. The blue ring on the chart marks it.

The browser saves exploration, the last rest, keepers defeated, crew, relics, calls, dropped Haki and counters. Reloading restores those milestones and resets live enemies. Earlier saves retain their milestones. Any Haki left in the old layout moves to the last safe landing. Victory removes the expedition save. Storage is local to this browser and origin.

## Teaching a fight

A consistent first attack lets a player practice one answer on every retry. After that the existing move selector considers range, cooldowns, repeated moves, airborne pressure and phase. A light attack follows a heavy commitment when one is available in the eligible pool. Stagger creates a decision between healing and damage. Dying opens a short route to the duel with a shorter introduction.

| Keeper | Opening exercise | Fighting space |
| --- | --- | --- |
| Blugori Alpha | Jump the low charge | An open runway beneath suspended anchors |
| Garmr | Move after the pounce commits | A single low platform in the salt vault |
| Minorhinoceros | Evade the horn and watch the boiler | Two uneven flanks around the furnace |
| Manticore Matriarch | Get above a low pass | Twin perches over the mess hall |
| Minotaurus | Read the batting rhythm from range | Two narrow shelves between the ribs |
| Hannyabal | Vault over the spinning blade | A high center platform between two lower steps |
| Magellan | Cross the poison lane and reserve an escape | A low crossing between two high platforms beneath the keyhole window |

Both routes use the same balcony layouts. Jump through a balcony from below or press Down and Jump to drop through. The ground lane stays open for charges. The camera frames both walls and leaves more space above the tallest keepers.

[ACMI’s production design notes](https://www.acmi.net.au/works/100861--production-design-in-hollow-knight/) describe developing a location alongside its enemies and props. Each district has its own pennant, brief prisoner account, musical root and arena silhouette. Quiet scenery stays above the fighting line. Footfalls track distance. The score adds a second voice and then faster pulses as the keeper changes phase. The existing reduced-motion and mute controls apply.

## Regression checks

The timed route retains its own traversal tests. The Expedition suite drives the controller from the dock to each den with patrols and hazards active. A continuous circuit takes the western currents, crosses Crown Walk, descends through the east wing and follows the final current to the warden. The test supplies the finishing blows to isolate navigation. Separate checks cover movement timing, all seven openers, retries, backtracking, migration, Haki recovery and bell inputs. Combat difficulty and subjective feel still need human playtesting.
