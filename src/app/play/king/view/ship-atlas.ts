import * as THREE from "three";

/** Sail and flag paint for the whole fleet, one sheet of 4 x 4 cells so all ships share a texture. */
export const CELL = {
  navyBand: 0, navyAnchor: 1, navyStripe: 2,
  fox: 3, trader: 4, lateen: 5, pennant: 6,
  admiral: 7, gate: 8, axe: 9, foxFlag: 10, navyFlag: 11, white: 12, main: 13,
} as const;
export type Cell = (typeof CELL)[keyof typeof CELL];

const ink = "#1b1430";
type Ctx = CanvasRenderingContext2D;

const fill = (c: Ctx, color: string) => {
  c.fillStyle = color;
  c.fillRect(-256, -256, 512, 512);
};
const shape = (c: Ctx, d: string, color: string, line = 0) => {
  const p = new Path2D(d);
  c.fillStyle = color;
  c.fill(p);
  if (!line) return;
  c.lineWidth = line;
  c.strokeStyle = ink;
  c.stroke(p);
};
const seams = (c: Ctx, color: string, n = 5) => {
  c.fillStyle = color;
  for (let i = 1; i < n; i++) c.fillRect(-256 + (512 / n) * i - 2, -256, 4, 512);
};

function anchor(c: Ctx, color: string, s = 1) {
  c.save();
  c.scale(s, s);
  c.strokeStyle = color;
  c.lineWidth = 34;
  c.lineCap = c.lineJoin = "round";
  c.stroke(new Path2D("M0 -74V138M-62 -36H62M-120 44C-112 112 -58 146 0 146C58 146 112 112 120 44"));
  c.lineWidth = 24;
  c.stroke(new Path2D("M0 -142A33 33 0 1 1 -0.1 -142Z"));
  shape(c, "M-152 74L-124 6L-84 68ZM152 74L124 6L84 68Z", color);
  c.restore();
}

function foxSkull(c: Ctx, bone: string, dark: string) {
  c.lineJoin = "round";
  c.strokeStyle = bone;
  c.lineWidth = 26;
  c.lineCap = "round";
  c.stroke(new Path2D("M-170 150L170 -20M170 150L-170 -20"));
  shape(c, "M-150 -170L-52 -96C-20 -108 20 -108 52 -96L150 -170C158 -84 142 -30 112 6C104 56 52 96 26 162C14 180 -14 180 -26 162C-52 96 -104 56 -112 6C-142 -30 -158 -84 -150 -170Z", bone);
  shape(c, "M-128 -128L-72 -82L-112 -42ZM128 -128L72 -82L112 -42Z", dark);
  shape(c, "M-92 -20L-26 24C-40 56 -84 40 -92 -20ZM92 -20L26 24C40 56 84 40 92 -20Z", dark);
  shape(c, "M-18 124H18L0 150Z", dark);
}

export function createAtlas(quality: "high" | "medium" | "low", painted: Partial<Record<Cell, CanvasImageSource>>) {
  const size = quality === "high" ? 2048 : 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext("2d")!;
  const cell = size / 4;
  const draw = (id: Cell, paint: (c: Ctx) => void) => {
    c.save();
    c.beginPath();
    c.rect((id % 4) * cell, Math.floor(id / 4) * cell, cell, cell);
    c.clip();
    c.translate((id % 4) * cell + cell / 2, Math.floor(id / 4) * cell + cell / 2);
    c.scale(cell / 512, cell / 512);
    paint(c);
    c.restore();
  };
  const navy = "#1f4fb8", cloth = "#fbfaf3";
  draw(CELL.navyBand, (c) => { fill(c, cloth); c.fillStyle = navy; c.fillRect(-256, 20, 512, 150); });
  draw(CELL.navyAnchor, (c) => { fill(c, cloth); seams(c, "#d5dbe8"); c.fillStyle = navy; c.fillRect(-256, 206, 512, 50); anchor(c, navy, 1.12); });
  draw(CELL.navyStripe, (c) => { fill(c, cloth); c.fillStyle = navy; for (const x of [-256, -51, 154]) c.fillRect(x, -256, 102, 512); });
  draw(CELL.navyFlag, (c) => { fill(c, navy); anchor(c, cloth, 1.1); });
  draw(CELL.fox, (c) => { fill(c, "#c4172c"); seams(c, "#8e0f27", 6); foxSkull(c, "#fff1dc", "#2a0d1c"); });
  draw(CELL.foxFlag, (c) => { fill(c, "#1d1424"); foxSkull(c, "#fff1dc", "#c4172c"); });
  draw(CELL.trader, (c) => { fill(c, "#f08a24"); c.fillStyle = "#a94a14"; for (let y = -256; y < 256; y += 86) c.fillRect(-256, y, 512, 20); });
  draw(CELL.admiral, (c) => { fill(c, "#fffaf0"); c.fillStyle = "#e9a820"; c.fillRect(-256, -256, 512, 44); c.fillRect(-256, 200, 512, 56); anchor(c, "#d8371c", 1.12); });
  draw(CELL.gate, (c) => {
    fill(c, "#26222f"); c.fillStyle = "#f0b323"; c.fillRect(-256, 196, 512, 60);
    for (const x of [-130, -48, 34, 112]) c.fillRect(x, -170, 26, 300);
    for (const y of [-130, -30, 70]) c.fillRect(-156, y, 320, 22);
  });
  draw(CELL.axe, (c) => {
    fill(c, "#dfe6ee"); c.fillStyle = "#33527f"; c.fillRect(-256, -256, 512, 60); c.fillRect(-256, 196, 512, 60);
    shape(c, "M-16 -170H16V180H-16Z", "#33527f");
    shape(c, "M-16 -140C-60 -132 -110 -160 -136 -180C-168 -100 -168 -30 -136 40C-110 12 -60 -10 -16 -10ZM16 -140C60 -132 110 -160 136 -180C168 -100 168 -30 136 40C110 12 60 -10 16 -10Z", "#33527f");
  });
  draw(CELL.white, (c) => fill(c, "#ffffff"));
  // Sails that the site already paints for the hero's first ship
  for (const id in painted) draw(+id as Cell, (c) => c.drawImage(painted[+id as Cell]!, -256, -256, 512, 512));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Atlas position of a point in a cell. `v` runs down, like the canvas. */
export function cellUv(id: Cell, u: number, v: number): [number, number] {
  const m = 0.02;
  return [((id % 4) + m + u * (1 - 2 * m)) / 4, 1 - (Math.floor(id / 4) + m + v * (1 - 2 * m)) / 4];
}
