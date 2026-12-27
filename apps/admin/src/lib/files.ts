import { useEffect, useState } from "react";
import { mediaUrl } from "@/lib/content/config";
import { read, write } from "./disk";
import type { Picture } from "./shapes";

const MB = 1024 * 1024;

/** Shrinks a picture, drops its hidden data (like where it was taken) and keeps it on this device until it is sent. */
export async function addPicture(file: Blob, folder: string, longest = 1600): Promise<Picture> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!image) throw new Error("That file isn't a picture this device can open. Try a JPG or PNG.");
  const scale = Math.min(1, longest / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const make = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82));
  // Safari cannot write WebP and quietly gives a PNG back
  let blob = await make("image/webp");
  if (blob?.type !== "image/webp" && file.type === "image/jpeg") blob = await make("image/jpeg");
  if (!blob) throw new Error("That picture couldn't be prepared. Try another one.");
  const kind = blob.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${folder}/${crypto.randomUUID()}.${kind}`;
  await write("files", path, blob);
  return { path, caption: "", width: canvas.width, height: canvas.height };
}

/** A certificate: a PDF as it is, or a picture made smaller. Returns its path. */
export async function addDocument(file: File, folder: string): Promise<string> {
  if (file.type !== "application/pdf") return (await addPicture(file, folder, 2200)).path;
  if (file.size > 20 * MB) throw new Error("That PDF is over 20 MB. Save a smaller copy and try again.");
  const path = `${folder}/${crypto.randomUUID()}.pdf`;
  await write("files", path, new Blob([file], { type: "application/pdf" }));
  return path;
}

const shown = new Map<string, string>();
/** Address of a stored file: from this device while it waits to be sent, otherwise from storage. */
export async function localUrl(path: string): Promise<string> {
  const known = shown.get(path);
  if (known) return known;
  const blob = await read<Blob>("files", path).catch(() => undefined);
  if (!blob) return mediaUrl(path);
  const url = URL.createObjectURL(blob);
  shown.set(path, url);
  return url;
}
export function useFileUrl(path: string): string {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true;
    setUrl("");
    if (path) void localUrl(path).then((next) => live && setUrl(next));
    return () => { live = false; };
  }, [path]);
  return url;
}
/** Files an item uses that are still on this device, by the public address they will get. */
export async function heldFiles(value: unknown): Promise<Record<string, string>> {
  const paths = new Set(JSON.stringify(value).match(/[\w-]+\/[\w-]+\/[\w-]+\.(?:webp|png|jpg|pdf)/g) ?? []);
  const held: Record<string, string> = {};
  for (const path of paths) {
    const url = await localUrl(path);
    if (url.startsWith("blob:")) held[mediaUrl(path)] = url;
  }
  return held;
}
