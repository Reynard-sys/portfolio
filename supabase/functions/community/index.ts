// Everything a visitor can post. Runs with the service role, so each value is checked here
// and again by the database. Addresses are turned into a keyed digest and never stored.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "apikey, authorization, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};
const answer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json" } });

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const LINK = /https?:|www\.|\b[\w-]+\.(com|net|org|io|dev|app|ph|co|me|info|biz|xyz|ru|cn|shop|site|online|top|link|ly|gg)\b/i;
const TIP_KINDS = ["Feature Idea", "Study Tip", "Resource", "Tool Rec"];
// deno-lint-ignore no-control-regex
const clean = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, "").trim() : "").slice(0, max + 1);

let salt = "";
async function visitor(request: Request): Promise<string> {
  if (!salt) {
    const { data, error } = await db.rpc("studio_secret", { name: "visitor_salt" });
    if (error || !data) throw error ?? new Error("no salt");
    salt = data;
  }
  // Set by the network in front of the function, so a visitor cannot choose it
  const address = (request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  // One home usually shares the first half of an IPv6 address
  const from = address.includes(":") ? address.split(":").slice(0, 4).join(":") : address;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(salt), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(from));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (request.method !== "POST") return answer(405, { error: "invalid" });
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 4000) return answer(413, { error: "invalid" });
    body = JSON.parse(raw);
    if (!body || typeof body !== "object") throw new Error();
  } catch {
    return answer(400, { error: "invalid" });
  }

  const failed = (error: { code?: string; message?: string }) => {
    if (error.code === "PT429") return answer(429, { error: "limit" });
    if (error.code === "P0002") return answer(404, { error: "gone" });
    if (error.code === "23505") return answer(200, { ok: true });
    if (error.code?.startsWith("23")) return answer(400, { error: "invalid" });
    console.error("community", error.code, error.message);
    return answer(500, { error: "server" });
  };

  try {
    const visitor_hash = await visitor(request);
    if (body.action === "cheer" || body.action === "uncheer") {
      if (!UUID.test(String(body.commentId))) return answer(400, { error: "invalid" });
      const { error } = await db.rpc(body.action === "cheer" ? "add_cheer" : "remove_cheer", { visitor_hash, comment_id: body.commentId });
      return error ? failed(error) : answer(200, { ok: true });
    }
    if (body.action !== "comment" && body.action !== "tip") return answer(400, { error: "invalid" });

    // A filled trap field or an instant post is a bot. It gets a normal answer and nothing is saved.
    if (clean(body.website, 200) || Number(body.waited ?? 0) < 1500) return answer(200, { id: crypto.randomUUID() });
    const author = clean(body.author, 60);
    const message = clean(body.message, 240);
    const role = clean(body.role, 80);
    if (author.length < 2 || author.length > 60 || message.length < 6 || message.length > 240 || role.length > 80) return answer(400, { error: "invalid" });
    if (LINK.test(message) || LINK.test(author) || LINK.test(role)) return answer(400, { error: "links" });

    if (body.action === "comment") {
      const accent = /^#[0-9a-f]{6}$/i.test(String(body.accent)) ? body.accent : "#7C3AED";
      const { data, error } = await db.rpc("add_comment", { visitor_hash, author, role, message, project_mention: clean(body.project, 79) || null, accent });
      return error ? failed(error) : answer(200, { id: data });
    }
    if (!UUID.test(String(body.goalId)) || !TIP_KINDS.includes(String(body.kind))) return answer(400, { error: "invalid" });
    // Every tip raises the bounty by the same 50 million, whatever the request says
    const { data, error } = await db.rpc("add_goal_tip", { visitor_hash, goal_id: body.goalId, author, kind: body.kind, message });
    return error ? failed(error) : answer(200, { id: data });
  } catch (error) {
    console.error("community", error);
    return answer(500, { error: "server" });
  }
});
