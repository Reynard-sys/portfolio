# King of the Seas: design

[Character boards and portraits](king/characters.md)

A 15 to 20 minute naval action adventure. Pick a ship and sail her through three seas, break three
Navy strongholds, then take the crown from Captain Reynard.

**The ten-second moment.** Three cutters and a mortar barge close in. You slip a red circle, parry a
gold broadside straight back into the ship that fired it, and answer with every gun on your side.

## Pillars

1. **Every hit is your fault.** Nothing damages the ship without a telegraph, a colour and a sound.
2. **Two answers, not one.** Red is dodged. Gold can be parried. Reading which is the skill.
3. **Position matters.** A broadside only fires in full when the enemy is abeam.
4. **Every place has one job.** An island is a port, a crewmate, a power or a fortress. No filler.

## Controls

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Steer | WASD or arrows | Left thumb anywhere |
| Fire | Left mouse or J (aims itself without a mouse) | Fire button, aims itself |
| Dash | Space | Dash |
| Haki parry | Right mouse, Shift or K | Haki |
| Devil Fruit | Q or L | Fruit |
| Eat a ration | R | Meat |
| Dock, talk | E | Dock |

## Attack language

- **Red, filled**: dodge it. Mortars, rams, sea kings, eruptions.
- **Gold shot with a white rim**: can be parried. A good parry throws it back.
- **Thin line, then a shot**: somebody has aimed at you. Turn.
- Only a few enemies may attack at once (attack tokens), and nothing starts an attack off screen
  except mortars, which always paint their landing circle.

## World

One continuous sea, 1240 by 640 units. Cruise speed is 17 units a second. Cliff walls split it into
three seas and a gate opens only when that sea's fortress falls.

| Sea | Look | New threat | Places |
|---|---|---|---|
| East Blue | Warm teal, sandstone | Cutters, mortar barges, broadsiders | Dawn Island, Baratie, Syrup Village, Gaimon's isle, Shells Town |
| Paradise | Deep blue, ice and desert | Rammers, powder boats, currents | Twin Cape, Drum, Alabasta, Water 7, Enies Lobby |
| New World | Violet storm | Sea kings, warships, whirlpools | Sabaody, Thriller Bark, Marineford, the Crown |

## Structure

- Simulation in `king/sim` is plain TypeScript at a fixed 60 steps a second. No DOM, no three.js, so
  tests and bots can play it in Node. Same seed and inputs, same voyage.
- `king/view` draws what the simulation says. It gives one thing back: `sea.sees`, whether a spot is inside
  the picture, so enemies only open fire when this player can see them.
- Things that happen (shots, hits, splashes) are pushed to `sim.events`; view and audio read them.
- Island models are baked from `scripts/render-scenes` by `scripts/bake-isles.mjs`.

## Difficulty

All numbers live in `sim/tuning.ts`; wind-ups and pauses sit in the scripts in `sim/foes.ts` and `sim/bosses.ts`.

Measured with simulated players, full voyages:

| Player | Difficulty | Sinkings | Hits taken | Minutes |
|---|---|---|---|---|
| Decent first timer | Supernova | about 4 before checkpoints, between 0 and 13 | about 60 | 12 to 24 |
| Expert | Supernova | 0 | about 12 | 11 to 12 |
| Good | Emperor | about 2 | about 34 | 13 to 16 |
| Expert | Emperor | 0 | about 17 | 12 to 13 |

Reynard keeps his damage at 75%, 50% and 25%: the next try starts from the last mark passed
(`REYNARD_MARKS`), also after closing the page. The ship is chosen on the title screen, changes looks
only and stays for the whole voyage (`SHIPS`).

Reynard must sink more players than any captain before him. Standing still or circling must lose to every
captain. A warning has to match what hurts: same shape, same reach, and never hidden by gold or effects.

## Sea road

Dawn Island, Baratie, Syrup Village (the gunner), Shells Town, then a gate; Twin Cape, Water 7, Enies Lobby,
a gate; Sabaody, Marineford, the Crown. Each threat appears alone before it is mixed with others. A gap in a
reef is either wide enough to sail through or closed with a small rock (`plugs` in `sim/map.ts`).

## Tests

`npx tsx --test tests/king.test.ts`. `tests/king-bot.ts` holds bots of different skill that sail whole voyages.
