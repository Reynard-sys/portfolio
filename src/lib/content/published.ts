import http from "node:http";
import https from "node:https";
import { cache } from "react";
import snapshot from "@/content/published.json";
import { toSiteContent } from "./adapt";
import { CONTENT_KEY, CONTENT_URL } from "./config";
import type { ContentRow, SiteContent } from "./types";

const isRow = (row: unknown): row is ContentRow => {
  const r = row as ContentRow | null;
  return Boolean(r) && typeof r!.id === "string" && typeof r!.kind === "string" && Boolean(r!.data) && typeof r!.data === "object";
};

/**
 * Asks the database directly instead of through Next's cached `fetch`. That one drops
 * the timeout when it refreshes in the background, so a single stuck request would
 * block every later update. The pages themselves are cached (see the (site) layout).
 */
function request(): Promise<string> {
  const url = `${CONTENT_URL}/rest/v1/rpc/public_content`;
  return new Promise((resolve, reject) => {
    const call = (url.startsWith("http:") ? http : https).get(
      url,
      { headers: { apikey: CONTENT_KEY }, signal: AbortSignal.timeout(6000) },
      (response) => {
        const parts: Buffer[] = [];
        response.on("data", (part: Buffer) => parts.push(part));
        response.on("error", reject);
        response.on("end", () =>
          response.statusCode === 200
            ? resolve(Buffer.concat(parts).toString("utf8"))
            : reject(new Error(`Content database answered ${response.statusCode}`))
        );
      }
    );
    call.on("error", reject);
  });
}

/** One read per render, shared by everything that asks. */
const readRows = cache(async (): Promise<ContentRow[]> => {
  const rows: unknown = JSON.parse(await request());
  // An empty answer means something is wrong with the database, not that everything was deleted
  if (!Array.isArray(rows) || !rows.length || !rows.every(isRow)) throw new Error("Content database sent no usable content");
  return rows;
});

/**
 * Everything published. When the database cannot be reached:
 * - on the live site this throws, so Next keeps serving the last good page;
 * - while building or developing there is no last page yet, so the saved copy
 *   in src/content/published.json is used (refresh it with `npm run content:save`).
 */
export async function getSiteContent(): Promise<SiteContent> {
  try {
    return toSiteContent(await readRows());
  } catch (error) {
    const live = process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";
    if (live) throw error;
    console.warn("Content database unreachable, using the saved copy.", error);
    return toSiteContent(snapshot as ContentRow[]);
  }
}
