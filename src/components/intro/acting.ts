import { bounds } from "./celBounds";
import { at, path, rad, white, type Pen } from "./cel";
import type { LoadedLuffySheets, LuffySheetId } from "./luffySpriteAtlas";
import { track } from "./spacing";

// Exposure sheet. Each entry selects ONE complete drawing from the sheet.
// Register at the spine, changing to the planted palms for the kick and the
// contact patch for the spin. X is in sheet pixels, height in scene units.
type Exposure = [ms: number, sheet: LuffySheetId, frame: number, pivotX: number, height: number];
// prettier-ignore
const exposures: Exposure[] = [
  [0,"fall",0,839,187], [81,"fall",1,831,178], [107,"fall",2,673,170],
  [131,"fall",3,678,167], [149,"fall",4,149,167], [167,"fall",5,419,166],
  [184,"fall",6,581,178], [200,"fall",7,468,196], [219,"fall",8,90,214],
  [236,"fall",9,131,222], [254,"fall",10,977,211], [269,"fall",11,323,185],
  [285,"fall",12,220,170], [301,"springboard",0,138,158], [316,"springboard",1,979,146],
  [335,"springboard",2,232,140], [358,"springboard",3,446,136], [382,"springboard",4,627,141],
  [404,"springboard",5,707,145], [424,"springboard",6,1001,156], [441,"springboard",7,957,171],
  [457,"springboard",8,397,183], [474,"springboard",9,904,206], [492,"springboard",10,187,215],
  [511,"springboard",11,700,209], [532,"springboard",12,116,192], [554,"springboard",13,558,183],
  [575,"reach",0,1353,170], [596,"reach",1,959,162], [618,"reach",2,884,151],
  [641,"reach",3,1113,142], [665,"reach",4,142,136], [691,"reach",5,1537,133],
  [720,"reach",6,1478,136], [746,"reach",7,939,144], [773,"reach",8,653,152],
  [802,"reach",9,196,159], [839,"reach",10,610,168], [875,"reach",11,1309,171],
  [910,"reach",12,237,174], [943,"reach",13,279,177], [976,"reach",14,708,180],
  [1020,"reach",15,1196,181], [1092,"reach",16,632,182], [1124,"reach",17,1283,190],
  [1166,"catch-air",0,970,191], [1231,"catch-air",1,604,192], [1275,"catch-air",2,221,193],
  [1312,"catch-air",3,582,191], [1350,"catch-air",4,230,187], [1390,"catch-air",5,979,181],
  [1430,"goggles",0,664,165], [1458,"goggles",1,1130,163], [1484,"goggles",2,1079,164],
  [1514,"goggles",3,693,171], [1540,"goggles",4,232,176], [1571,"goggles",5,251,178],
  [1606,"goggles",6,220,176], [1627,"goggles",7,646,173], [1651,"goggles",8,1089,169],
  [1672,"goggles",9,246,165], [1717,"goggles",10,744,163], [1740,"windup",0,897,165],
  [1784,"windup",1,1237,166], [1822,"windup",2,1255,168], [1856,"windup",3,1231,171],
  [1886,"windup",4,187,172], [1913,"windup",5,545,172], [1939,"windup",6,563,172],
  [1964,"windup",7,917,172], [1988,"windup",4,187,172], [2010,"windup",5,545,172],
  [2032,"windup",6,563,172], [2053,"windup",7,917,172], [2073,"windup",4,187,172],
  [2092,"windup",5,545,172], [2110,"windup",6,563,172], [2128,"windup",7,917,172],
  [2146,"windup",8,557,172], [2165,"windup",9,917,172], [2184,"windup",10,202,172],
  [2203,"windup",11,191,172], [2221,"sprint",0,694,172], [2239,"sprint",1,207,173],
  [2257,"sprint",2,655,175], [2275,"sprint",3,662,176], [2293,"sprint",4,1108,177],
  [2312,"sprint",5,1110,179], [2333,"sprint",6,1137,182], [2355,"sprint",7,185,187],
  [2377,"sprint",8,667,189], [2399,"sprint",9,208,190], [2421,"sprint",10,1556,191],
  [2443,"sprint",11,1114,192], [2465,"sprint",12,208,193], [2487,"dash",0,1087,196],
  [2514,"dash",1,209,200], [2576,"dash",2,202,197], [2615,"dash",3,1664,189],
  [2644,"dash",4,1119,184], [2671,"dash",5,1603,180], [2701,"dash",6,723,175],
  [2730,"dash",7,1205,168], [2759,"dash",8,728,166], [2820,"dash",9,1200,161],
  [2856,"dash",7,1205,165], [2881,"dash",10,261,167], [2905,"dash",11,1522,171],
  [2927,"dash",12,640,174], [2949,"sprint",12,203,176], [2971,"sprint",9,213,175],
  [2993,"sprint",10,1561,174], [3015,"sprint",11,1121,173], [3037,"dash",13,642,171],
  [3059,"sprint",6,1137,168], [3081,"dash",14,195,165], [3103,"dash",8,729,160],
  [3125,"dash",9,1200,154],
];

// Keep each sheet from its first through its LAST appearance. The dash cuts
// back to sprint several times, so a change of sheet doesn't imply retirement.
export const sheetWindows = new Map<LuffySheetId, { start: number; end: number }>();
exposures.forEach(([ms, sheet], i) => {
  const start = sheetWindows.get(sheet)?.start ?? ms;
  sheetWindows.set(sheet, { start, end: exposures[i + 1]?.[0] ?? Infinity });
});

// Interpolate scale continuously without cross-fading the ink lines.
const heights: [number, number][] = exposures.map(([ms, , , , height]) => [ms, height]);

export function exposure(t: number) {
  let i = exposures.length - 1;
  while (i > 0 && exposures[i][0] > t) i--;
  const [, sheet, index, pivot] = exposures[i];
  const height = track(t, heights);
  const [left, top, w, h] = bounds[sheet][index];
  const scale = height / h;
  return { sheet, index, left, top, w, h, height, scale, offset: (left - pivot) * scale };
}

type Drawing = ReturnType<typeof exposure>;

// One ring of moving dashes keeps the spin alive through the held laugh
// and the launch anticipation. The ellipse flattens when he dives forward.
function streaks(c: Pen, t: number, cel: Drawing) {
  const lean = Math.min(1, Math.max(0, (190 - cel.height) / 28));
  const ry = cel.height * (0.216 - lean * 0.035);
  const rx = cel.height * (0.36 + lean * 0.085);
  at(c, 0, -cel.height * 0.222, -23, rx / 50, ry / 50);
  for (let i = 0; i < 9; i++) {
    at(c, 0, 0, (t * 0.04 + i * 2.4) / rad, 1 + (i % 4) * 0.035);
    path(
      c,
      i % 2 ? "M0 -50 Q24 -53 42 -29 Q23 -49 0 -50" : "M0 -51 Q15 -52 28 -41 Q13 -48 0 -51",
      i % 3 === 0 ? white : i % 3 === 1 ? "#653621" : "#ffcd6b",
      0,
    );
    c.restore();
  }
  c.restore();
}

export function drawActor(c: Pen, t: number, cel: Drawing, sheets: LoadedLuffySheets) {
  const { sheet, left, top, w, h, offset, height, scale } = cel;
  const k = sheets.scale;
  const x = Math.round(left * k);
  const y = Math.round(top * k);
  const srcW = Math.round((left + w) * k) - x;
  const srcH = Math.round((top + h) * k) - y;
  c.drawImage(sheets.images.get(sheet)!, x, y, srcW, srcH, offset, -height, w * scale, height);
  if (sheet === "sprint" || sheet === "dash") streaks(c, t, cel);
}
