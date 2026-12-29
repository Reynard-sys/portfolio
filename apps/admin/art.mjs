// Puts the portfolio's own pictures beside the app, since previews draw the real components.
// They are links on this computer and real copies wherever the app is built.
import { existsSync, rmSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = join(dirname(fileURLToPath(import.meta.url)), "public");
for (const name of ["fonts", "images", "textures"]) {
  const link = join(here, name);
  if (existsSync(link)) continue;
  rmSync(link, { force: true });
  symlinkSync(join("../../../public", name), link);
}
