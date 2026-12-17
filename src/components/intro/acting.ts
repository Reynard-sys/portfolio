import { bounds } from "./celBounds";
import { at, path, rad, white, type Pen } from "./cel";
import type { LoadedLuffySheets, LuffySheetId } from "./luffySpriteAtlas";

// Exposure sheet. Each entry selects ONE complete drawing from the sheet.
// Register at the spine, changing to the planted palms for the kick and the
// contact patch for the spin. X is in sheet pixels, height in scene units.
type Exposure = [ms: number, sheet: LuffySheetId, frame: number, pivotX: number, height: number];
// prettier-ignore
const exposures:Exposure[] = [
  [0,"drop",0,215,182], [93,"drop",1,586,172], [128,"drop",2,963,166],
  [150,"spring",0,194,165], [169,"spring",1,579,167], [188,"spring",2,961,177],
  [209,"spring",3,1332,211], [229,"drop",3,1324,222], [252,"drop",4,207,211],
  [270,"drop",5,579,175], [291,"drop",6,954,156], [314,"drop",7,1328,139],
  [344,"drop",8,208,132], [390,"drop",9,581,140], [412,"spring",4,187,146],
  [434,"spring",5,578,159], [453,"spring",6,955,184], [473,"spring",7,1334,210],
  [495,"drop",10,951,215], [532,"flip",0,211,194], [570,"flip",1,584,160],
  [607,"flip",2,955,142], [642,"drop",11,1337,133], [685,"flip",3,1331,132],
  [740,"flip",4,178,141], [781,"flip",5,568,153], [820,"flip",6,932,166],
  [862,"flip",7,1320,174], [911,"spring",8,199,175], [944,"flip",8,194,179],
  [969,"flip",9,604,180], [991,"spring",9,608,181], [1020,"spring",10,997,181],
  [1105,"flip",10,977,186], [1123,"spring",11,1338,190], [1156,"flip",11,1337,193],
  [1191,"catch",0,207,193], [1285,"catch",1,587,191], [1353,"catch",2,965,188],
  [1392,"catch",3,1339,183], [1430,"catch",4,207,160], [1512,"catch",5,579,173],
  [1555,"catch",6,942,178], [1605,"catch",7,1333,178], [1636,"catch",8,198,174],
  [1665,"catch",9,564,166], [1691,"catch",10,942,156], [1715,"catch",11,1327,147],
  [1740,"kick",0,211,190], [1789,"kick",1,595,187], [1825,"kick",2,974,183],
  [1858,"kick",3,1357,180], [1890,"kick",4,205,178], [1917,"kick",5,586,178],
  [1942,"kick",6,969,180], [1967,"kick",7,1353,179], [1991,"kick",4,205,178],
  [2011,"kick",5,586,178], [2031,"kick",6,969,179], [2051,"kick",7,1353,179],
  [2071,"kick",8,204,180], [2094,"kick",9,587,179], [2122,"kick",10,964,181],
  [2151,"kick",11,1348,181], [2178,"turn",0,169,182], [2207,"turn",1,544,188],
  [2239,"turn",2,932,193], [2270,"turn",3,1301,201], [2302,"turn",4,174,204],
  [2335,"turn",5,565,204], [2367,"turn",6,955,205], [2403,"turn",7,1333,206],
  [2444,"turn",8,201,206], [2485,"turn",9,583,208], [2527,"turn",10,957,210],
  [2566,"turn",11,1331,212], [2607,"charge",0,207,210], [2641,"charge",1,579,205],
  [2675,"charge",2,956,196], [2714,"charge",3,1331,187], [2756,"charge",4,188,178],
  [2853,"charge",5,566,180], [2895,"charge",6,949,181], [2932,"charge",7,1336,182],
  [2962,"charge",8,187,185], [2994,"charge",9,571,180], [3026,"charge",10,932,171],
  [3062,"charge",11,1291,160], [3103,"turn",0,168,151], [3142,"charge",11,1291,149],
];

export function exposure(t: number) {
  let i = exposures.length - 1;
  while (i > 0 && exposures[i][0] > t) i--;
  const [, sheet, index, pivot, height] = exposures[i];
  const [left, top, w, h] = bounds[sheet][index];
  const scale = height / h;
  return { sheet, index, left, top, w, h, height, scale, offset: (left - pivot) * scale };
}

type Drawing = ReturnType<typeof exposure>;

// Broken ink arcs travel around the painted smears. The drawing underneath
// stays intact even as the two ellipses turn into one in perspective.
function streaks(c: Pen, t: number, cel: Drawing) {
  const { sheet, index, height } = cel;
  const pair = sheet === "turn" ? index >= 6 : index <= 5;
  const side = sheet === "turn" ? index : 7 - index;
  const lean = pair ? 0 : Math.min(1, (5 - side) / 5);
  const ry = height * (pair ? 0.23 : 0.225);
  const rx = pair ? ry * 0.7 : ry * (1.22 + lean * 0.43);
  for (const sign of pair ? [-1, 1] : [0]) {
    at(c, sign * rx * 0.96, -ry, sign * 4 - lean * 18, rx / 50, ry / 50);
    for (let i = 0; i < 10; i++) {
      const a = t * 0.042 + sign * 1.3 + i * 2.4;
      at(c, 0, 0, a / rad, 1 + (i % 4) * 0.04);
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
}

export function drawActor(c: Pen, t: number, cel: Drawing, sheets: LoadedLuffySheets) {
  const { sheet, left, top, w, h, offset, height, scale } = cel;
  c.drawImage(sheets[sheet], left, top, w, h, offset, -height, w * scale, height);
  if (sheet === "turn" || sheet === "charge") streaks(c, t, cel);
}
