// The first nine plates have two four-expression rows. Reynard uses the top of the last plate.
const sharp = require("sharp");
const files = process.argv.slice(2);
if (files.length !== 10) throw Error("Pass ten PNG expression plates in roster order");
const names = [
  "luffy",
  "zoro",
  "nami",
  "sanji",
  "robin",
  "jinbe",
  "usopp",
  "chopper",
  "franky",
  "brook",
  "makino",
  "zeff",
  "crocus",
  "iceburg",
  "rayleigh",
  "morgan",
  "lucci",
  "akainu",
  "reynard",
];
const dir = "public/arcade/davy/cast/";
const toque = require("node:fs").readFileSync(require.resolve("./toque.svg"));
const blank = (w, h) => sharp({ create: { width: w, height: h, channels: 4, background: "#00000000" } });
(async () => {
  require("node:fs").mkdirSync(dir, { recursive: true });
  let thumbs = [];
  for (let i = 0; i < names.length; i++) {
    // Extend above the chin-anchored face without shrinking it or shifting the jaw.
    const chef = names[i] === "zeff";
    const height = chef ? 464 : 384;
    let pictures = [];
    for (let j = 0; j < 4; j++) {
      const left = Math.round(443.5 * j),
        top = 443 * (i % 2);
      const { data, info } = await sharp(files[i >> 1])
        .extract({ left, top, width: 443, height: 443 })
        .raw()
        .toBuffer({ resolveWithObject: true });
      let x0 = 442,
        x1 = 0,
        y0 = 442,
        y1 = 0;
      for (let k = 3; k < data.length; k += 4) {
        let x = (k >> 2) % 443,
          y = Math.floor((k >> 2) / 443);
        if (i === 2 || i === 3) data[k] = Math.max(0, Math.min(255, (data[k] - 185) * 4));
        if (data[k] > 104) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
      }
      if (x0 < 2 || x1 > 440 || y0 < 2 || y1 > 440) console.log(names[i], j, x0, y0, x1, y1);
      const { data: input, info: m } = await sharp(data, { raw: info })
        .extract({ left: x0 - 1, top: y0 - 1, width: x1 - x0 + 3, height: y1 - y0 + 3 })
        .resize(376, 376, { fit: "inside" })
        .png()
        .toBuffer({ resolveWithObject: true });
      const face = { input, left: Math.round((384 - m.width) / 2), top: height - 4 - m.height };
      const layers = [face];
      if (chef) layers.push({ input: toque, left: 0, top: 0 });
      for (const layer of layers) pictures.push({ ...layer, left: j * 384 + layer.left });
      if (!j) {
        const thumb = await blank(384, height)
          .composite(chef ? layers : [{ ...face, top: Math.round((384 - m.height) / 2) }])
          .png()
          .toBuffer();
        const bg = ["#fa5842", "#4bbd85", "#ffaf28", "#4694d4", "#ae7ed7", "#00b5bf"][i % 6];
        const tile = await sharp(thumb).resize(176, 176, { fit: "contain", background: bg }).flatten({ background: bg }).png().toBuffer();
        thumbs.push({ input: tile, left: (i % 5) * 176, top: Math.floor(i / 5) * 176 });
      }
    }
    await blank(1536, height)
      .composite(pictures)
      .webp({ quality: 92 })
      .toFile(dir + names[i] + ".webp");
  }
  await blank(880, 704).composite(thumbs).webp({ quality: 91 }).toFile("public/arcade/davy/portraits.webp");
  await sharp("public/arcade/davy/portraits.webp")
    .extract({ left: 0, top: 0, width: 704, height: 704 })
    .webp({ quality: 90 })
    .toFile("public/images/arcade-posters/crew.webp");
})();
