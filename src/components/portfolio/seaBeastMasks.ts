/** Atlas order. The first three are the giants that disturb the surface. */
export const Beast = {
  whiskerDragon: 0,
  crownedBeak: 1,
  kraken: 2,
  seaCow: 3,
  fightingFish: 4,
  seaRabbit: 5,
  reefSerpent: 6,
} as const;

export type AbyssalShadowSpecies = (typeof Beast)[keyof typeof Beast];

interface Mask {
  // Half profile, facing right. The centreline is y=0. Overlap it by one pixel.
  body: string;
  markings: string;
  eye?: string;
  // Full-width appendages drawn behind the profile.
  arms?: string[];
}

const masks: Record<AbyssalShadowSpecies, Mask> = {
  [Beast.whiskerDragon]: {
    // Long taper, rayed cheek fans and a pair of trailing barbels.
    body: `M8 -1 Q19 18 38 19 L29 10 Q55 14 81 10 L71 15 L103 11
      Q134 16 155 14 L137 24 L157 20 L141 35 Q163 31 181 19
      L163 36 L184 29 L172 46 Q200 36 208 22
      Q216 23 224 16 L239 14 Q250 10 247 -1Z
      M226 11 C231 35 215 46 185 45 Q155 42 145 55
      Q162 46 185 49 C217 54 243 37 233 9Z`,
    markings: `M218 14 Q207 6 188 5 Q203 10 207 19Z
      M193 19 L183 34 L199 19Z M177 14 L154 28 L170 14Z
      M157 11 Q151 4 137 3 L148 11Z M129 10 L113 3 L121 10Z`,
    eye: "M211 13 Q214 5 222 9 Q220 15 211 13",
  },
  [Beast.crownedBeak]: {
    // A long, hooked bill and a swept crown echoed by feathered shoulder fins.
    body: `M21 -1 Q22 13 8 37 Q35 33 51 9 Q84 14 109 22
      L72 42 L94 39 L80 50 L107 43 L94 56 Q133 49 146 20
      Q162 19 175 13 L144 33 L169 28 L158 42 Q189 35 198 20
      Q209 20 215 12 Q236 12 248 -1Z`,
    markings: `M211 12 Q201 4 172 2 Q193 9 198 16Z M219 8 L238 2 L215 3Z
      M139 20 Q129 31 107 33 Q125 30 130 18Z
      M125 13 Q113 14 90 7 L111 16Z M66 7 L35 17 L48 7Z`,
    eye: "M199 10 Q203 5 211 7 Q208 14 199 10",
  },
  [Beast.kraken]: {
    // Mantle leads, with a flared collar around the siphon.
    body: `M138 -1 Q137 20 155 26 Q162 37 177 30
      C200 47 242 29 246 -1Z`,
    arms: [
      "M165 -20 C124 -68 103 -24 76 -52 C92 -19 124 -54 147 -12Z",
      "M155 -19 C101 -51 97 -4 44 -37 C17 -53 6 -19 31 -26 C11 -30 28 -45 42 -32 C94 13 105 -40 142 -6Z",
      "M146 -20 C102 -31 102 15 55 -8 C31 -20 14 -8 9 7 Q25 -11 51 -1 C109 28 107 -17 149 -5Z",
      "M154 -12 C127 -30 100 27 71 14 C104 42 125 -6 149 1Z",
      "M151 -5 C116 12 129 44 62 25 C26 14 13 53 47 47 C26 44 37 26 61 32 C129 55 133 15 156 12Z",
      "M162 8 C123 13 154 46 93 45 Q75 46 69 56 Q76 50 93 51 C148 58 143 26 170 19Z",
      "M175 19 Q163 48 135 54 Q152 46 155 19Z",
    ],
    markings: `M186 28 Q166 14 175 1 Q177 17 197 31Z
      M235 4 Q230 19 210 24 Q227 16 235 4`,
    eye: "M155 21 Q155 12 167 14 Q170 25 155 21",
  },
  [Beast.seaCow]: {
    // Blunt muzzle, crescent horns, ears and heavy paddle flippers.
    body: `M12 -1 Q28 7 9 39 Q37 41 57 13 C79 16 87 39 140 37
      Q105 46 105 54 Q142 61 167 34 Q182 47 190 31
      Q223 54 237 38 Q216 42 208 26 Q218 23 222 19 Q246 26 246 -1Z`,
    markings: `M227 20 Q210 12 222 -1 L215 -1 Q205 15 221 21Z
      M172 25 Q148 18 152 5 Q140 17 132 9 Q120 5 114 17 Q129 40 153 27Z
      M101 23 Q118 14 99 9 Q84 9 78 18Z M201 16 Q203 8 211 12 Q210 20 201 16`,
  },
  [Beast.fightingFish]: {
    // Forward-curving ram horns, plated shoulders and a deeply forked tail.
    body: `M34 -1 L8 46 Q44 38 68 10 L100 16 L81 29 L126 25
      L108 43 L153 32 L136 54 L183 35 L198 27
      Q228 53 248 36 Q223 34 219 18 L238 10 L231 4 L238 -1Z`,
    markings: `M210 19 L186 12 L178 18 L194 23Z M183 29 Q168 21 166 3 L155 5 L169 32Z
      M145 29 L134 4 L125 4 L132 24Z M114 19 L106 4 L94 4 L104 16Z`,
  },
  [Beast.seaRabbit]: {
    // Twin streaming ears with a rounded seal body and short rear flippers.
    body: `M32 -1 Q18 4 14 23 Q26 35 66 17 Q90 33 134 30
      Q125 39 119 52 Q151 59 173 30 Q203 38 224 21 Q244 21 246 -1Z
      M178 10 Q125 37 92 39 C62 56 162 73 209 19Z`,
    markings: `M194 20 Q155 50 106 46 Q150 42 179 16Z
      M207 19 Q208 8 218 10 Q221 21 207 19Z M160 23 Q141 20 120 7 Q137 25 151 28Z`,
  },
  [Beast.reefSerpent]: {
    // Coastal eel with a saw-edged mane and a broad reptilian jaw.
    body: `M8 -1 Q48 15 94 14 L75 24 L119 17 L103 33 L146 20 L132 42
      L171 25 L155 48 L198 25 Q211 26 222 17 Q247 22 247 -1Z`,
    markings: `M234 15 L208 7 L190 9 L214 17Z M192 22 L168 5 L174 19Z
      M160 18 L140 3 L145 16Z M128 13 L106 4 L118 13Z M93 10 L76 5 L84 10Z`,
  },
};

/**
 * Bake once per ocean context. One byte per texel holds the shadow density
 * and the glints above it. Mip levels soften the outline as a beast dives.
 */
export function createBeastAtlas(gl: WebGL2RenderingContext) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Cannot draw sea beast masks");

  for (const [tile, mask] of Object.entries(masks)) {
    const x = (Number(tile) % 2) * 256;
    const y = Math.floor(Number(tile) / 2) * 128 + 64;
    const body = new Path2D(mask.body);
    const markings = new Path2D(mask.markings);
    const eye = mask.eye && new Path2D(mask.eye);
    ctx.setTransform(1, 0, 0, 1, x, y);
    ctx.fillStyle = "#aaa";
    // Separate fills preserve the overlaps where tentacles cross.
    for (const arm of mask.arms ?? []) ctx.fill(new Path2D(arm));
    for (const side of [-1, 1]) {
      ctx.setTransform(1, 0, 0, side, x, y);
      ctx.fillStyle = "#aaa";
      ctx.fill(body);
      ctx.fillStyle = "#555";
      ctx.fill(markings);
      if (eye) {
        ctx.fillStyle = "#fff";
        ctx.fill(eye);
      }
    }
  }

  const atlas = gl.createTexture();
  if (!atlas) throw new Error("Cannot create sea beast texture");
  gl.bindTexture(gl.TEXTURE_2D, atlas);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, canvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return atlas;
}
