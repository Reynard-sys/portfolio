/**
 * Brings a sheet of drawings into play without stopping the game. A boss's atlas is forty megabytes once
 * unpacked, and letting the browser do that on first use froze the picture for up to a seventh of a second.
 * Here it is unpacked off the main thread and cut into bands thin enough to hand over one per frame.
 */

/** `y` and `h` are in the sheet's own pixels, whatever size the picture was kept at. */
export type Band = { y: number; h: number; bits: ImageBitmap };

/**
 * How much of a sheet's size to keep. A phone shows a character at a third of the pixels a desktop does and has
 * far less memory to hold him in, so it takes every sheet at half size.
 */
export const keep = () => (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? 0.5 : 1);

const able = () => typeof createImageBitmap === "function" && typeof fetch === "function";

/** `cuts` are the rows a drawing may not cross; without them the bands are even. Resolves to nothing if it cannot be done. */
export async function bandsOf(src: string, cuts?: readonly number[], size = 1): Promise<Band[] | undefined> {
  if (!able()) return undefined;
  try {
    const reply = await fetch(src);
    if (!reply.ok) return undefined;
    const whole = await createImageBitmap(await reply.blob(), { premultiplyAlpha: "premultiply" });
    const edges = cuts ? [...cuts] : Array.from({ length: Math.ceil(whole.height / THIN) }, (_, i) => i * THIN);
    const bands = await Promise.all(edges.map(async (y, i) => {
      const h = (edges[i + 1] ?? whole.height) - y;
      const less = size < 1 ? { resizeWidth: Math.ceil(whole.width * size), resizeHeight: Math.ceil(h * size), resizeQuality: "high" as const } : {};
      return { y, h, bits: await createImageBitmap(whole, 0, y, whole.width, h, { premultiplyAlpha: "premultiply", ...less }) };
    }));
    whole.close();
    return bands;
  } catch {
    return undefined;
  }
}
/** Two megabytes a band: about a millisecond to hand to the graphics card. */
const THIN = 128;
