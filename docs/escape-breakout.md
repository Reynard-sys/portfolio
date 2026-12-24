# The Great Escape · Impel Down

Open `/play/escape` and choose **Begin descent**. The first goal is to reach Ace before the transfer. The Vivre Card points into the prison. Once you reach the empty cell, take the ember and escape through the security shafts.

## Controls

| Action | Keyboard | Controller |
| --- | --- | --- |
| Move or aim | WASD or arrows | Stick or D-pad |
| Jump | Space | A |
| Drop through a thin ledge | Down + Space | Down + A |
| Interact with a switch, prisoner, chest or Den Den Mushi | R or Enter | Up |
| Strike | J or X | X |
| Pogo in the air | Down + J | Down + X |
| Parry | E | LB |
| Heal while stationary | Hold F | Hold B |
| Use crest | K or C | RB |
| Dash | Shift | RT |
| Dive in the air | Down + K | Down + RB |
| Conqueror’s Haki | Up + K | Up + RB |
| Grapple | Up + Space | Up + A |
| Pause and open the map | M or Esc | Start |

Hold Jump for height. After finding Wall Climb, press toward a wall to cling and jump away. On touchscreens the hand button interacts with nearby objects. Hold the direction and press the action for combined moves.

Strike enemies to build Haki. A heal or cast costs three Haki. Walk past a Den Den Mushi on its platform to set your return point. Rest there to refill health and Haki or change crests. Your last Den Den Mushi is marked in mint on the chart. Before the first one, a defeat sends you back to the dock.

A blue crystal marks a breather ledge. Falling costs health and returns you to a nearby safe landing. In the two chases, the four segments beneath the objective show how far you’ve come. New breather ledges briefly slow the pursuit. Keep moving once the threat catches up.

## Prison chart

Press M to see the current floor. Select **Entire prison** for a cross-section and choose any floor for its passages. A dashed line marks a lock. Follow the signs, walk to the edge of a path, or jump to a higher one. Once a pit opens, walk off the lip to descend or jump across the raised span to stay on the floor.

| Floor | Critical path | Side routes |
| --- | --- | --- |
| 1 · Crimson Hell | Run east from Anchorworks through Crimson Watch. Rest on the raised platform in Armory Bridge before Blugori Alpha. Jump and dash over the gap. | Climb above the snail to reach Buggy and a cracked wall. Reaching Armory Bridge opens the high express rail back to Cell Block 1-A. |
| 2 · Wild Beast Hell | Cross the kennels, collect Wall Climb in the Aviary and rest in Sphinx Roost before fleeing west. | Take the high path west from Beastmaster Hub to reach Mr. 3. Climb for extra health in the Aviary. |
| 3 · Starvation Hell | Climb both heat shafts, activate the overrides and drop through the open pit east of the snail to fight Minotaurus. Dive on the cracked floor. | Free Bon Clay in the west. Claim Zoan after clearing the eastern lockdown. |
| 4 · Blazing Hell | Collect Double Jump in the eastern armory. Drop into the cauldron and face Magellan. | Find Inazuma in the Searing Block or keep going east to earn Light. |
| 5 · Freezing Hell | Travel west while poisoned. Stay low at the western fork to reach Newkama Land. | Climb at the fork to find Ice in Frostbyte Cavern. |
| 5.5 · Newkama Land | Meet Ivankov to cure the poison, awaken Gear 5 and unlock Haki Burst. | Equip the new crest at the next snail. |
| 6 · Eternal Hell | Find Rubber Stretch in the Deepest Cells. Take Flame in Ace’s cell and climb to the snail above the exit. | Free Jinbe. The Forgotten Wing holds Dark, with a second chance halfway up the poison shaft. |

During Red Alert, grapple up the Lockdown Shaft. Rest at Cell 7 before starting the cargo lift. If Bon Clay is with you, interact at the left wall when the second wave ends to bypass the third and earn an Armament Infusion. Rest on the Lift Overlook, then jump across the broken span. Hannyabal calls in Minorhinoceros at half health. Rest at Cell 8, then use Dive or Fire Fist on the riot barricades. Go through the original dock bulkhead and rest at Cell 9 before Magellan. The dock edges collapse in the final phase.

All six rescues unlock the Breakout Squad ending. Check the chart before leaving each floor. Story drops are one-way.

## Implementation and verification

The active campaign lives in [breakout](../src/app/play/escape/breakout/). The room graph in [prison.ts](../src/app/play/escape/breakout/prison.ts) drives the map, encounters, rewards and routes. [run.ts](../src/app/play/escape/breakout/run.ts) advances at 60 fixed steps per second. [draw.ts](../src/app/play/escape/breakout/draw.ts) draws the new scenery atlas and existing character cels. All crests currently share a hero sheet set. The Sphinx uses the existing lion creature and allies reuse prisoner portraits.

The browser stores campaign milestones separately under `arcade:escape:breakout:1`. Continue restores them at the last Den Den Mushi. Enemies and partial waves reset. Completing a run removes the campaign save and records the best time under `arcade:escape:campaign-best`. The older expedition and timed-mode records stay untouched.

Run `npx tsx --test tests/escape-breakout.test.ts` for the campaign checks. The route tests supply controller inputs for each gauntlet. Encounter tests use normal attacks and parries with floor-appropriate loadouts. Separate story tests move between areas and supply knockouts to isolate gate and ending logic. These timings measure scripted runs. First-time player pacing will vary.
