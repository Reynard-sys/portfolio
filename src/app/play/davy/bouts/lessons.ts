import type { Trial } from "./roster";

/**
 * Three steps to know before the first fight: how to score, what your rival does about it, and what catches people out.
 * {M} is the stick or arrows, {A} the red button, {B} the blue one.
 */
export const lessons: Record<Trial, readonly [string, string, string]> = {
  ring: ["Hold {A} to wind up, then let go to ram them toward the edge.", "They wind up? Tap {B} to brace as they hit. They bounce off, wide open.", "Teetering on the rim? Push {M} back to the middle. The floor crumbles, so do not stay outside."],
  race: ["Click or press {A} when the marker is in the gold zone. Aim for the diamond to build speed.", "Change lanes with {M} to dodge rocks and barrels and ride the arrows.", "Row right behind them to fill your surge, then press {B} to burst past."],
  barrel: ["Run against the spin with {M} to stay on top.", "Press {A} to kick. It flips the spin and throws them off balance.", "They lift a foot? Hold {B} to grip until the turn is over. Gripping costs breath."],
  planks: ["Keep stepping with {M}. Every plank you stand on cracks and falls.", "Face them and press {A} to shove them into a gap.", "Stuck? {B} leaps over one missing plank. Leave the planks that waves are about to hit."],
  feast: ["Wait for the lid to lift, then press {A} to grab the food.", "They reach first? Press {B} to slap their hand, then grab the food with {A}.", "Never grab a bomb. Slap it across the table instead."],
  tug: ["Click or press {A} to heave when the marker is in the gold zone. Aim for the diamond.", "For a big heave, hold early and release in the gold zone.", "Big heave coming? Hold {B} before the marker reaches gold to dig in and make them stumble."],
  grip: ["Press {A} to surge and push their hand down.", "{B} locks and stops a surge. Rolling with {M} opens a lock. A surge beats a roll.", "Watch your breath. Run out and your arm goes limp."],
  joust: ["Hold {M} up or down to aim high or low, or let go for middle. Settle early: a late move only glances off.", "Click or press {A} when the marker is in the gold zone. Aim for the diamond for the strongest thrust.", "Press {B} to shield the height you are aiming at. Guess theirs and you block it."],
  loot: ["Run over treasure with {M} to pick it up, then carry it to your red chest.", "Press {A} to tackle them. Their loot spills on the floor.", "Heavy pockets make you slow. {B} drops a piece. Near the bell, banking pays double."],
  dodge: ["The orange arm is low. Press {A} to jump it.", "The purple arm is high. Hold {B} to duck it.", "Run into them with {M} to shove them just before the arm arrives."],
  blades: ["Step in with {M} and press {A} to cut.", "Tap {B} just before their blade lands to parry, then cut while they reel.", "Hold {A} for a heavy blow that breaks a guard. {M} and {B} together dash."],
  rally: ["Move to the keg and press {A} as late as you dare. Late hits fly fastest.", "Hold {M} as you hit to aim it high or low.", "{B} lobs it over them. Hold {A} to catch it, but the fuse keeps burning."],
  draw: ["Wait. When the gold burst appears, press {A} first.", "Gulls, parrots and pearls are tricks. Draw early twice and you lose the round.", "Press {B} to twitch and scare them into drawing too soon."],
  knives: ["Press {A} to throw along your shelf. Hold it to throw on all three.", "Change shelf with {M} to dodge.", "Press {B} as a knife arrives to snatch it. Knives stuck in your wall are yours to take."],
  hotbomb: ["Catch the bomb with {M} and hold it to fill your purse. The hotter it is, the faster it pays.", "Press {A} to throw it before it blows. Hold to throw farther.", "It is coming back? Press {B} to swat it. Up close, {B} steals it."],
  slice: ["Press {A} to cut high and {B} to cut low as things reach you.", "Let lit kegs go past. Cutting one costs you a heart.", "A perfectly timed cut sends the halves at your rival."],
  climb: ["Click or press {A} to start. Pull again when the marker is in the gold zone. Aim for the diamond.", "Swing to another rope with {M} to get through the holes above you.", "Rival in reach? Press {B} to kick them down."],
  harpoon: ["Aim with {M}, hold {A} for distance, and let go to throw.", "Aim ahead of the fish. Bigger fish are worth more but reel in slowly.", "Hit the fish they are reeling in to steal it. Press {B} to yank yours away."],
  gulls: ["Pick a barrel with {M} and press {A} to whack the gull.", "Gold gulls are worth three. Never hit a parrot: it costs you two.", "Rival is closer? Press {B} to shoo the gull to your side."],
  drums: ["You take turns. When you lead, play any beat with {A} and {B}.", "When they lead, listen and watch the board. Then play it back in time.", "Two mistakes break your echo. Break theirs three times to win."],
  broadside: ["Hold {A} to charge, aim with {M}, and let go to fire.", "Your last shot leaves a trail. Use it to correct your aim, and watch the wind.", "Press {B} to shoot their cannonball down, or sail out of the way."],
  bluff: ["Bid how many of one number are under both cups. Skulls count as any number.", "Set your bid with {M} and press {A}. Each bid must beat the last.", "Do not believe them? Press {B} to call the lie. Whoever is wrong loses a die."],
  shells: ["Watch the cup with the pearl. When they stop, choose with {M} and press {A}.", "Then it is your turn to hide it. Swap cups with {A}, and press again as they land to go faster.", "{B} fakes a swap while you shuffle. When you are watching, it calls stop, once."],
  cards: ["Pick a card with {M} and play it with {A}. You both choose in secret, and the higher card wins the prize.", "Every card plays once, so save your big cards for the big prizes.", "Press {B} once per game to add 3 gold to the prize and make them think again."],
  glyphs: ["Watch which stones light up. Then pick them in the same order with {M} and {A}.", "Finish the row and add one more. The row grows until somebody slips.", "They pressed a wrong stone? Hit {B} fast to call it. On your turn, {B} replays the row once."],
  traps: ["First, hide your traps on the deck. Then cross to the far side with {M} and {A}.", "The number on a plank says how many of their traps touch it. Your own traps cannot hurt you.", "Not sure? Press {B} to tap a plank first. It is slow, but a trap blows you back."],
  dig: ["Run with {M} and dig with {A}. Flames mean the chest is close: two is right next to it.", "Found it? Keep digging to haul it out before they do.", "Press {B} to shove them off. Digging when they charge? {B} digs your heels in."],
  fuse: ["Take turns cutting one, two or three fuses with {A}. {B} ends your turn.", "Whoever cuts the red one is blown up.", "Knots drag the next fuse down too. Before you cut, press {B} to peek under the next five, once a round."],
  flags: ["Pick a column with {M} and press {A} to drop your flag.", "Four in a line scores, up, across or slanted.", "When your kick is ready, press {B} to knock out a column's bottom flag. Everything above it falls."],
  stars: ["Look at the chart at the top. Find the one below that matches exactly.", "Move with {M} and press {A} to call it before they do.", "A wrong call locks you out for a moment. {B} clouds their view, once."],
};
