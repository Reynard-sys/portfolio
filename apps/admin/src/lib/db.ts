import { createClient } from "@supabase/supabase-js";
import { CONTENT_KEY, CONTENT_URL } from "@/lib/content/config";

export const db = createClient(CONTENT_URL, CONTENT_KEY, {
  auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Address of the live portfolio. If the refresh call fails, changes still appear within about a minute. */
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://reynard-dev.vercel.app").replace(/\/$/, "");
export const siteUrl = SITE;

const token = async () => (await db.auth.getSession()).data.session?.access_token ?? "";

/** Asks the portfolio to show new content right away. */
export async function refreshSite() {
  if (!SITE) return;
  await fetch(`${SITE}/api/refresh`, { method: "POST", headers: { authorization: `Bearer ${await token()}` } }).catch(() => {});
}

/** Calls the app's server helper. Throws a sentence that can be shown as it is. */
export async function studio<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${CONTENT_URL}/functions/v1/studio`, {
    method: "POST",
    headers: { apikey: CONTENT_KEY, authorization: `Bearer ${await token()}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!response) throw new Error("You're offline. Try again when you're connected.");
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data as T;
}
