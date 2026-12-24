/**
 * Every island the Straw Hats have visited, in story order. Give any key to an event's `island`
 * in `SEA_CHART_DATED_EVENTS` and the chart draws it. Each one has three pictures in
 * `public/textures`: `scene-isle-<key>.webp`, `-night.webp` and `-surf.webp`.
 */
export const SEA_ISLANDS = {
  // East Blue
  dawn: "Dawn Island",
  shells: "Shells Town",
  orange: "Orange Town",
  gaimon: "Island of Rare Animals",
  syrup: "Syrup Village",
  baratie: "Baratie",
  cocoyasi: "Cocoyasi Village and Arlong Park",
  logue: "Loguetown",
  // Paradise
  twincape: "Reverse Mountain and Twin Cape",
  whisky: "Whisky Peak",
  garden: "Little Garden",
  drum: "Drum Island",
  alabasta: "Alabasta",
  jaya: "Jaya",
  skypiea: "Skypiea",
  longring: "Long Ring Long Land",
  water7: "Water 7",
  enies: "Enies Lobby",
  thriller: "Thriller Bark",
  sabaody: "Sabaody Archipelago",
  lily: "Amazon Lily",
  impel: "Impel Down",
  marineford: "Marineford",
  // Two years apart
  rusukaina: "Rusukaina",
  kuraigana: "Kuraigana Island",
  weatheria: "Weatheria",
  boin: "Boin Archipelago",
  momoiro: "Momoiro Island",
  torino: "Torino Kingdom",
  tequila: "Tequila Wolf",
  karakuri: "Karakuri Island",
  namakura: "Namakura Island",
  // New World
  fishman: "Fish-Man Island",
  punk: "Punk Hazard",
  dressrosa: "Dressrosa",
  zou: "Zou",
  wholecake: "Whole Cake Island",
  wano: "Wano",
  egghead: "Egghead",
  elbaf: "Elbaf",
} as const;

export type SeaIsland = keyof typeof SEA_ISLANDS;
