import { revalidatePath } from "next/cache";
import { CONTENT_KEY, CONTENT_URL } from "@/lib/content/config";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization",
  "access-control-allow-methods": "POST, OPTIONS",
};
export const OPTIONS = () => new Response(null, { headers: CORS });

/** Called by the admin app after Publish, so the change shows right away. The database checks that it is the owner. */
export async function POST(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  if (!/^Bearer [\w.-]+$/.test(authorization)) return new Response(null, { status: 401, headers: CORS });
  const owner = await fetch(`${CONTENT_URL}/rest/v1/rpc/connections`, {
    method: "POST",
    headers: { apikey: CONTENT_KEY, authorization, "content-type": "application/json" },
    body: "{}",
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  }).catch(() => null);
  if (!owner?.ok) return new Response(null, { status: owner ? 403 : 503, headers: CORS });
  revalidatePath("/", "layout");
  return new Response(null, { status: 204, headers: CORS });
}
