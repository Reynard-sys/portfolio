import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";
import { db } from "./db";

/** The phone app's own address, which Google's page returns to. */
const PHONE = "dev.portfolio.admin://signed-in";

/** Opens Google. Returns what went wrong, if anything did before leaving. */
export async function signIn(): Promise<string> {
  const phone = Capacitor.isNativePlatform();
  const { data, error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: phone ? PHONE : location.origin + location.pathname, skipBrowserRedirect: phone, queryParams: { prompt: "select_account" } },
  });
  if (error) return "Google sign-in didn't open. Check your connection and try again.";
  // Google refuses to sign people in inside an app's own window
  if (phone && data.url) await Browser.open({ url: data.url });
  return "";
}

/** Finishes a sign-in that comes back to the phone app. */
export function listenForReturn() {
  if (!Capacitor.isNativePlatform()) return;
  void App.addListener("appUrlOpen", async ({ url }) => {
    if (!url.startsWith(PHONE)) return;
    const code = new URL(url).searchParams.get("code");
    await Browser.close().catch(() => {});
    if (code) await db.auth.exchangeCodeForSession(code);
  });
}
