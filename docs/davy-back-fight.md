# Davy Back Fight: design

One-on-one pirate duels. Beat a rival crew's best, take one of their pirates, and sail on to Reynard.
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
| race | Dinghy Dash | Power | sea | Side-scrolling lane race. Stroke on the beat, change lanes round rocks, and sit in their wake to fill a surge. |
| barrel | Barrel Roll | Power | harbour | Both stand on one floating barrel. Run against the spin, kick to turn it over, or spend breath to grip. |
| planks | Rotten Deck | Power | storm | Top-down. Every plank you leave cracks and falls. Cut off their floor; shove when they are on their last plank. |
| feast | Meat Marathon | Power | tavern | Shared dishes under lids. Grab first, or wait and slap the hand that does. Some dishes are bombs. |
| tug | Anchor Tug | Power | beach | Tug of war. Heave on the beat, hold for a big heave, or dig in so theirs makes them stumble. |
| grip | Iron Grip | Power | tavern | Arm wrestling. Surge beats roll, roll beats lock, lock beats surge, and breath limits all three. |
| joust | Skiff Joust | Power | sea | Two skiffs close head on. Show one height, settle on another before the last half second, and shield the one you expect. |
| loot | Loot the Hold | Power | hold | Top-down scramble. Each treasure carried slows you; bank early or risk being tackled and dropping it all. |
| rally | Powder Rally | Reflex | harbour | Bat a lit keg back and forth, faster each time. Late hits fly fastest; catching it lets you aim while the fuse burns. |
| draw | Quick Draw | Reflex | beach | First to three draws, with false signals. Two early draws lose the round. Twitch to bait them. |
| knives | Knife Dance | Reflex | hold | Three heights. Throw at one, leave another. Knives are limited and can be snatched from the air. |
| hotbomb | Hot Bomb | Reflex | deck | A lit bomb changes hands. Hold it to score, pass it before it blows, or throw it back mid-pass. |
| slice | Cannon Slice | Reflex | storm | Cut what flies at you, high or low; clean cuts send it at the rival. Never cut the powder. |
| climb | Rigging Race | Reflex | mast | Climb hand over hand in rhythm, dodge falling blocks, kick at the rival below you. |
| harpoon | Harpoon | Reflex | sea | One shared sea. Lead the fish, choose the big slow one or the quick gold one, steal theirs with a better throw. |
| gulls | Gull Whack | Reflex | harbour | Nine barrels between you. Whack gulls, not parrots, and shoo a gull across when they are closer. |
| drums | War Drums | Reflex | arena | Call and response. Build a beat they cannot answer, then answer theirs. Three breaks win. |
| dodge | Swinging Boom | Power | mast | Two spars swing across the deck. Jump one, duck the other, and shove the rival into the timing. |
| broadside | Broadside | Wits | sea | Ship to ship. Angle, power, wind. Range the shot, or shoot theirs out of the air. |
| bluff | Treasure Bluff | Wits | tavern | Liar's dice. Raise the bid or call the lie, and watch their face. |
| shells | Three Cups | Wits | harbour | Take turns hiding a pearl and following it. The shuffler chooses speed against fakes; the watcher may call stop once. |
| cards | Captain's Cards | Wits | tavern | Both hold cards 1 to 7 and bid blind for each prize. Spend big now or make them waste a seven. One raise each. |
| glyphs | Lost Glyphs | Wits | cave | Memory duel. Repeat the row and add a glyph. A slip only counts if the other side calls it. |
| traps | Booby Deck | Wits | deck | Hide three traps, then cross a grid where they hid theirs. Safe squares give hints. |
| dig | Dig for Gold | Wits | beach | One buried chest, one shared grid. Every hole says how close, to both of you. Shove them off the find. |
| fuse | Short Fuse | Wits | hold | Alternate cutting one to three fuses. The red one blows. Peek at the next five once a round. |
| flags | Four Flags | Wits | arena | Drop flags in a grid; two lines of four win. Kick out a bottom flag when your kick is ready. |
| stars | Star Chart | Wits | mast | Race to find the chart that matches. Wrong calls lock you out, and one cloud each hides the sky from the other side. |

## Bout contract

- `core/bout.ts`: `Bout` is the simulation. Pure, seeded, 120 Hz, no drawing, no sound. It emits `Cue`s.
- `core/mind.ts`: `Mind` is the rival. It returns a `Pad`.
- `bouts/<key>.ts`: the simulation and its mind. `bouts/<key>Scene.ts`: how it looks and which cue makes which sound.
- Balance is measured by simulation: `tests/davy-balance.ts <keys> <games>`, and each bout has its own test in `tests/davy/`.

- `bouts/lessons.ts`: three steps per bout. `Lesson.tsx` plays the real bout beside them, the first time each is met and from the pause menu.

## Character art and movement

The title screen pairs Luffy and Reynard in two AI-assisted illustrations based on their game portraits and the arena. The portrait and landscape compositions each have a fixed point where the fists meet. The sparks follow that point, and the lettering in `wordmark.svg` scales independently. Reduced motion disables the stamp, glints and sparks.

The pirate picker, lessons and bouts share one renderer for the 18 starting fighters and unlockable Reynard. Each fighter has four AI-assisted head drawings based on the supplied references. The bodies use hand-authored Canvas paths. `core/costumes.ts` pairs each face with its skin and shadow colors. `core/wardrobe.ts` draws clothing and hems, and `core/limbArt.ts` draws tapered curves between joint positions. Each bent limb gets one outline, one fill and a continuous shadow clipped to its contour.

To rebuild the face sheets and portraits, run this command from the project root with the numbered head plates in order. Keep `toque.svg` beside the script. It supplies Zeff’s pleated crown across all four expressions and his portrait. The extra 80 pixels above the chin-aligned cells leave the face scale unchanged.

```sh
node scripts/davy-art/faces.cjs /path/to/heads/*.png
```

`core/anatomy.ts` defines the pivots for each drawing. The rig places both ends of a limb on its targets, including when it is shortened by perspective. Iron Grip, Anchor Tug, Meat Marathon and Skiff Joust project the shoulder positions into the scene so the hands can hold a moving object.

`core/motion.ts` defines each fighter’s stance, rhythm, stride, heel lift, reach and gesture. Use `Cast.stride` to convert travel on the stage to phase. Four units are one step and eight are a full cycle. The planted foot moves with the floor while the free foot swings through a cubic arc. Transitions carry the previous pose and a bounded amount of its velocity into the new action. Hips lead the wrist and blade. `core/costumes.ts` redraws the hair and cloth curves with delayed motion at the tips. Check the pivots and motion with `npx tsx --test tests/davy/cast.test.ts`.

## Smoothness

- `core/runner.ts` snaps frame time to whole ticks, so a 60 Hz screen always moves two steps a frame.
- `core/cast.ts` uploads every sheet before the fight and tints one drawing at a time. Tinting whole sheets froze the first hit.
- After 24 slow frames the stage lowers its resolution, never below 1.25 pixels per point.

## Targets

- Bot tells: at least 350 ms when there is one answer, 450 ms when there are two or three.
- Reaction: 350 ms median for a rookie to 205 ms at the very top, never under 150 ms.
- A steady player should beat Rookie about 80% of the time, Rival about 55%, Captain about 30%.
- No single input repeated blindly may beat a Rival.
- Point to control again in 1.2 s or less. Loss to rematch in under 2 s, one button.
