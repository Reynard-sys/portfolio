"""Turns raw Davy Back Fight sheets into trimmed atlases plus src/app/play/davy/core/cels.ts.

  python slice.py <raw sheet folder>      needs pillow, numpy, scipy

Each drawing is found by its own connected ink, not by the grid, because generated sheets
drift off their cells. Feet are the anchor and the first idle drawing sets the scale.
"""
import json, os, sys
from multiprocessing.dummy import Pool
import numpy as np
from PIL import Image
from scipy import ndimage as nd

RAW = sys.argv[1]
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../.."))
OUT = ROOT + "/public/arcade/davy/"
CAST = "ruby miso flick tali chomp encore boulder pepper rivet hex claw fuse polly diva volt goldjaw".split()
FIGHT = "idle0 idle1 idle2 idle3 windup coil strike follow guard hurt down win".split()
MOVE = [f"run{i}" for i in range(8)] + "crouch ram brace reach".split()
PROPS = {
    "props_food": "meat ham lobster cake pancakes fishplate bombplate chili cloche plate goldmeat tankard",
    "props_sea": "dinghyRed dinghyBlue rock barrel buoy crate keg ball cannon chestOpen anchor harpoon",
    "props_table": "cup coins pearl knife drum gull parrot flagRed flagBlue bomb block chest",
    "props_icons": "iSwords iRing iPlank iArms iLance iSpar iPistols iTablet iTrap iFuse iStars iTrophy",
    "props_loot": "goblet ruby crown map shovel rope compass fishSilver fishBig fishGold octopus card",
}

def cells(path):
    """Yield (row, col, rgba crop, x0, y0) for the 12 drawings on a 4 x 3 sheet."""
    im = Image.open(path).convert("RGBA")
    a = np.array(im)
    a[a[..., 3] < 10] = 0
    solid = a[..., 3] > 40
    # Join a dropped weapon or a floating bead to the body it belongs to.
    lab, n = nd.label(nd.binary_dilation(solid, iterations=3))
    h, w = solid.shape
    sizes = nd.sum(solid, lab, range(1, n + 1))
    homes = {}
    for i in np.argsort(-sizes):
        ys, xs = np.where((lab == i + 1) & solid)
        if len(xs) < 30:
            continue
        c = (min(2, int(ys.mean() * 3 / h)), min(3, int(xs.mean() * 4 / w)))
        homes.setdefault(c, []).append(i + 1)
    for r in range(3):
        for c in range(4):
            if (r, c) not in homes:
                raise SystemExit(f"{path}: nothing in cell {r},{c}")
            mask = np.isin(lab, homes[(r, c)])
            ys, xs = np.where(mask & solid)
            x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
            crop = a[y0:y1, x0:x1].copy()
            crop[~mask[y0:y1, x0:x1]] = 0
            yield r, c, crop, x0, y0

def pack(items, width=1536):
    """Shelf packing, tallest first. items: name -> array. Returns sheet and boxes."""
    x = y = shelf = 0
    at = {}
    for name, im in sorted(items.items(), key=lambda kv: -kv[1].shape[0]):
        h, w = im.shape[:2]
        if x + w + 4 > width:
            x, y, shelf = 0, y + shelf + 4, 0
        at[name] = (x + 2, y + 2, w, h)
        x, shelf = x + w + 4, max(shelf, h + 2)
    sheet = np.zeros((y + shelf + 4, width, 4), np.uint8)
    for name, (px, py, w, h) in at.items():
        sheet[py:py + h, px:px + w] = items[name]
    return sheet, at

def feet(crop):
    """Middle of whatever touches the ground."""
    h = crop.shape[0]
    xs = np.where(crop[int(h * 0.93):, :, 3].max(0) > 60)[0]
    return (xs.min() + xs.max()) / 2 if len(xs) else crop.shape[1] / 2

def head(crop):
    """Weighted middle of the top third: steadier than feet while running."""
    top = crop[: max(1, crop.shape[0] // 3), :, 3] > 60
    return np.where(top)[1].mean()

def save(sheet, path, q=78):
    Image.fromarray(sheet).save(path, "WEBP", quality=q, method=6, alpha_quality=80)

cast = {}
def pirate(name):
    fight = f"{RAW}/{name}_fight.png"
    if not os.path.exists(fight):
        print("missing", fight); return
    items, anchors = {}, {}
    stand = None
    for path, names in ((fight, FIGHT), (f"{RAW}/{name}_move.png", MOVE)):
        if not os.path.exists(path):
            print("missing", path); continue
        got = list(cells(path))
        line = {r: max(y + c.shape[0] for rr, _, c, _, y in got if rr == r) for r in range(3)}
        if stand is None:
            # Every sheet was drawn to one figure height, so one scale keeps the crew in proportion.
            stand = 314
        for r, c, crop, x, y in got:
            n = names[r * 4 + c]
            grounded = not n.startswith("run")
            ax = crop.shape[1] / 2 if n in ("down", "ram") else head(crop) if not grounded else feet(crop)
            ay = crop.shape[0] if grounded else line[r] - y
            items[n] = crop
            anchors[n] = (round(float(ax)), int(ay))
    sheet, at = pack(items)
    save(sheet, OUT + f"cast/{name}.webp")
    return {"stand": int(stand), "frames": {n: [*map(int, at[n]), *anchors[n]] for n in items}}

def attempt(name):
    try:
        return name, pirate(name)
    except SystemExit as bad:
        print("skipped", bad)
        return name, None
# Threads are enough: the slow parts are numpy and libwebp, which release the lock.
cast = {name: made for name, made in Pool(4).map(attempt, CAST) if made}
props = {}
for sheet_name, names in PROPS.items():
    path = f"{RAW}/{sheet_name}.png"
    if not os.path.exists(path):
        print("missing", path); continue
    items = {names.split()[r * 4 + c]: crop for r, c, crop, _, _ in cells(path)}
    sheet, at = pack(items)
    save(sheet, OUT + sheet_name + ".webp")
    props.update({n: [sheet_name, *map(int, at[n])] for n in items})
for f in os.listdir(RAW):
    if f.startswith("stage_") and f.endswith(".png"):
        Image.open(f"{RAW}/{f}").convert("RGB").resize((1536, 1024)).save(OUT + "stages/" + f[6:-4] + ".webp", "WEBP", quality=82, method=6)

names = " | ".join(f'"{n}"' for n in FIGHT + MOVE)
pnames = " | ".join(f'"{n}"' for v in PROPS.values() for n in v.split())
out = ["// Generated by scripts/davy-art/slice.py. Do not edit by hand.",
       f"export type CelName = {names};", f"export type PropName = {pnames};",
       "/** x, y, width, height in the sheet, then the anchor measured from its top left. */",
       "export type Cel = readonly [number, number, number, number, number, number];",
       "export const cels: Partial<Record<string, { stand: number; frames: Partial<Record<CelName, Cel>> }>> = {"]
for n, d in cast.items():
    out.append(f"  {n}: {{\n    stand: {d['stand']},\n    frames: {{")
    out += [f"      {k}: {json.dumps(v)}," for k, v in d["frames"].items()]
    out.append("    },\n  },")
out.append("};\n/** Sheet, then x, y, width, height. */\nexport const props: Partial<Record<PropName, readonly [string, number, number, number, number]>> = {")
out += [f"  {k}: {json.dumps(v)}," for k, v in props.items()]
out.append("};\n")
open(ROOT + "/src/app/play/davy/core/cels.ts", "w").write("\n".join(out))
print({n: (d["stand"], len(d["frames"])) for n, d in cast.items()}, len(props), "props")
