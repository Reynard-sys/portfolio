// Saves what is published right now to src/content/published.json, the copy a
// build falls back to when the content database cannot be reached.
import { readFile, writeFile } from "node:fs/promises";

const config = await readFile(new URL("../src/lib/content/config.ts", import.meta.url), "utf8");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? config.match(/https:\/\/\w+\.supabase\.co/)[0];
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? config.match(/sb_publishable_[\w-]+/)[0];

const response = await fetch(`${url}/rest/v1/rpc/public_content`, { headers: { apikey: key } });
const rows = response.ok ? await response.json() : null;
if (!Array.isArray(rows) || !rows.length) throw new Error(`No content received (${response.status}). The saved copy was left alone.`);
await writeFile(new URL("../src/content/published.json", import.meta.url), JSON.stringify(rows, null, 1) + "\n");
console.log(`Saved ${rows.length} published items.`);
