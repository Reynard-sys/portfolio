import { BackgroundRunner } from "@capacitor/background-runner";
import { CONTENT_KEY, CONTENT_URL } from "@/lib/content/config";
import { db } from "./db";
import { onPhone } from "./reminder";

const LABEL = "dev.portfolio.admin.alerts";
const DEVICE = "alert-device";

/** Gives the background check a random key of its own, so it never needs Rey's sign-in. */
export async function keepAlerts(luma: boolean, notes: boolean) {
  if (!onPhone()) return;
  let device = localStorage.getItem(DEVICE) ?? "";
  if (!device) {
    device = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { error } = await db.from("push_tokens").insert({ token: device });
    if (error) return;
    localStorage.setItem(DEVICE, device);
  }
  await BackgroundRunner.dispatchEvent({ label: LABEL, event: "setup", details: { url: CONTENT_URL, key: CONTENT_KEY, device, luma, notes } });
}
export async function dropAlerts() {
  const device = localStorage.getItem(DEVICE);
  if (!onPhone() || !device) return;
  await db.from("push_tokens").delete().eq("token", device);
  localStorage.removeItem(DEVICE);
  await BackgroundRunner.dispatchEvent({ label: LABEL, event: "forget", details: {} }).catch(() => {});
}
