# Davy Back Fight: design

One-on-one pirate duels. Beat a rival crew's best, take one of their pirates, and sail on to Goldjaw.
Lose, and one of yours goes the other way.

## Pillars

1. **There is always a rival.** Every bout is an argument with someone who is reading you. Nothing is a solo task with a second progress bar.
2. **Three controls.** Move, A, B. Every bout uses the same pad on keyboard, touch and gamepad.
3. **Fair by construction.** The bot plays through the same pad with a human reaction delay. Skill changes how late it sees things, how often it has the right idea, and how much of the game it understands. It never changes speed, damage or luck.
4. **Drawn, not decorated.** Flat cel colour, one ink line. Effects are two flat tones that leave by shrinking. No glow, blur or fade.

## Bouts

Thirty, ten to a stat. Each has its own argument; none is a reskin. 25 to 75 seconds each.

| Key | Name | Stat | Stage | The argument |
|---|---|---|---|---|
| blades | Crossed Blades | Reflex | deck | Cut beats heavy, guard beats cut, heavy beats guard. Spacing decides who has to choose. |
| ring | Groggy Ring | Power | arena | Top-down sumo. Charge hard near the rim, or step aside and let them slide out. Damage makes you fly further; the ring shrinks. |
| race | Dinghy Dash | Power | sea | Side-scrolling lane race. Stroke on the beat, change lanes round rocks, sit in their wake for a surge, or block. |
| barrel | Barrel Roll | Power | harbour | Both stand on one floating barrel. Spin it, then reverse at the moment they lean. Balance is the health bar. |
| planks | Rotten Deck | Power | storm | Top-down. Every plank you leave cracks and falls. Cut off their floor; shove when they are on their last plank. |
| feast | Meat Marathon | Power | tavern | Shared dishes under lids. Grab first, or wait and slap the hand that does. Some dishes are bombs. |
| tug | Anchor Tug | Power | beach | Tug of war. Heave on the rhythm, dig in against theirs, or let the rope go slack so they stumble. |
| grip | Iron Grip | Power | tavern | Arm wrestling. Surge, hold or roll the wrist: each beats one, and breath limits how often. |
| joust | Skiff Joust | Power | sea | Two skiffs close head on. Aim high, middle or low late enough to hide it, and brace for theirs. |
| loot | Loot the Hold | Power | hold | Top-down scramble. Each treasure carried slows you; bank early or risk being tackled and dropping it all. |
| rally | Powder Rally | Reflex | harbour | Bat a lit keg back and forth, faster each time. Return at once for speed, or hold it to aim and burn the fuse. |
| draw | Quick Draw | Reflex | beach | Best of five draws with feints. Early is a foul. You may fake a twitch to bait them. |
| knives | Knife Dance | Reflex | hold | Three heights. Throw at one, leave another. Knives are limited and can be snatched from the air. |
| hotbomb | Hot Bomb | Reflex | deck | A lit bomb changes hands. Hold it to score, pass it before it blows, or throw it back mid-pass. |
| slice | Cannon Slice | Reflex | storm | Cut what flies at you, high or low; clean cuts send it at the rival. Never cut the powder. |
| climb | Rigging Race | Reflex | mast | Climb hand over hand in rhythm, dodge falling blocks, kick at the rival below you. |
| harpoon | Harpoon | Reflex | sea | One shared sea. Lead the fish, choose the big slow one or the quick gold one, steal theirs with a better throw. |
| gulls | Gull Whack | Reflex | harbour | Nine perches between you. Whack gulls, not parrots; reach for the same perch and the faster hand stuns the other. |
| drums | War Drums | Reflex | arena | Call and response. Build a beat they cannot answer, then answer theirs. |
| dodge | Swinging Boom | Power | mast | Two spars swing across the deck. Jump one, duck the other, and shove the rival into the timing. |
| broadside | Broadside | Wits | sea | Ship to ship. Angle, power, wind. Range the shot, or shoot theirs out of the air. |
| bluff | Treasure Bluff | Wits | tavern | Liar's dice. Raise the bid or call the lie, and watch their face. |
| shells | Three Cups | Wits | harbour | Take turns hiding a pearl and following it. The shuffler chooses speed against fakes. |
| cards | Captain's Cards | Wits | tavern | Both hold cards 1 to 9 and bid blind for each prize. Spend big now or make them waste a nine. |
| glyphs | Lost Glyphs | Wits | cave | Memory duel. Repeat the row, then add the glyph most likely to break them. |
| traps | Booby Deck | Wits | deck | Hide three traps, then cross a grid where they hid theirs. Safe squares give hints. |
| dig | Dig for Gold | Wits | beach | One buried chest, one shared grid. Every hole says how far, to both of you. |
| fuse | Short Fuse | Wits | hold | Alternate cutting one to three fuses. The last one blows. Peek once, or bluff that you did. |
| flags | Four Flags | Wits | arena | Plant flags in a dropping grid, four in a row wins, with a clock on every move. |
| stars | Star Chart | Wits | mast | Race to find the constellation that matches. Wrong calls lock you out; a right one hides one of theirs. |

## Bout contract

- `core/bout.ts`: `Bout` is the simulation. Pure, seeded, 120 Hz, no drawing, no sound. It emits `Cue`s.
- `core/mind.ts`: `Mind` is the rival. It returns a `Pad`.
- `bouts/<key>.ts`: the simulation and its mind. `bouts/<key>Scene.ts`: how it looks and which cue makes which sound.
- Balance is measured by simulation: `tests/davy-balance.test.ts`.

## Targets

- Bot tells: at least 350 ms when there is one answer, 450 ms when there are two or three.
- Reaction: 350 ms median for a rookie to 205 ms at the very top, never under 150 ms.
- A steady player should beat Rookie about 80% of the time, Rival about 55%, Captain about 30%.
- No single input repeated blindly may beat a Rival.
- Point to control again in 1.2 s or less. Loss to rematch in under 2 s, one button.
