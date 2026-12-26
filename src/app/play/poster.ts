/** `art` is a picture of 746 by 475 or any size of that shape. */
export type Poster = { art: string; epithet: string; name: string; bounty: number; game: string; file: string };

/** Paints a wanted poster and saves it as a PNG. `bounty` is in millions. */
export async function downloadPoster({ art: src, epithet, name, bounty, game, file }: Poster) {
  const art = new Image();
  art.src = src;
  await art.decode();
  const sheet = document.createElement("canvas");
  sheet.width = 900;
  sheet.height = 1170;
  const c = sheet.getContext("2d")!;
  const paper = c.createRadialGradient(450, 510, 95, 450, 585, 740);
  paper.addColorStop(0, "#fff0c0");
  paper.addColorStop(1, "#d29956");
  c.fillStyle = paper;
  c.fillRect(0, 0, 900, 1170);
  c.strokeStyle = c.fillStyle = "#482717";
  c.lineWidth = 6;
  c.strokeRect(28, 28, 844, 1114);
  c.lineWidth = 2;
  c.strokeRect(39, 39, 822, 1092);
  c.textAlign = "center";
  function label(text: string, size: number, y: number) {
    c.font = "bold " + size + "px Georgia,serif";
    c.fillText(text, 450, y, 760);
  }
  label("WANTED", 161, 183);
  c.filter = "sepia(45%) contrast(105%)";
  c.drawImage(art, 77, 224, 746, 475);
  c.filter = "none";
  c.lineWidth = 8;
  c.strokeRect(77, 224, 746, 475);
  label("D E A D   O R   A L I V E", 40, 766);
  label("“" + epithet + "”", 47, 830);
  label(name.trim().toUpperCase() || "CAPTAIN", 78, 919);
  label("฿ " + (bounty * 1e6).toLocaleString("en-US"), 83, 1017);
  label(game + "    •    Grand Line Arcade", 31, 1091);
  const link = document.createElement("a");
  link.download = "wanted-" + file + ".png";
  link.href = sheet.toDataURL();
  link.click();
}
