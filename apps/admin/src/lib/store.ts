import { useSyncExternalStore } from "react";
import type { Attributes, ItemKind, LumaEvent } from "./shapes";
import { dropAlerts } from "./alerts";
import { db, refreshSite } from "./db";
import { keys, read, remove, wipe, write } from "./disk";

export interface Row {
  id: string;
  kind: ItemKind;
  position: number;
  draft: Attributes;
  published: Attributes | null;
  published_at: string | null;
  hidden: boolean;
  deleted_at: string | null;
  rev: number;
  updated_at: string;
}
/** An edit that has not reached the database yet. */
interface Waiting {
  kind: ItemKind;
  draft: Attributes;
  /** The revision it was based on; 0 for a new item. */
  rev: number;
  publish?: boolean;
  /** Someone (or another device) saved first. Holds their copy until Rey picks. */
  conflict?: Row;
  /** Why the database refused it, in plain words. */
  problem?: string;
}
export interface Note {
  id: string;
  author: string;
  role: string;
  message: string;
  created_at: string;
  featured: boolean;
  removed_at: string | null;
  reviewed_at: string | null;
  goal_id?: string;
}
export interface LumaRow {
  uid: string;
  payload: LumaEvent;
  status: "new" | "approved" | "ignored";
  item_id: string | null;
}
export interface State {
  /** "checking" until the saved session is read. */
  who: "checking" | "nobody" | "stranger" | "owner";
  email: string;
  loaded: boolean;
  online: boolean;
  saving: boolean;
  rows: Record<string, Row>;
  waiting: Record<string, Waiting>;
  comments: Note[];
  tips: Note[];
  luma: LumaRow[];
  connections: Record<string, string>;
}

const EMPTY: State = {
  who: "checking", email: "", loaded: false, online: true, saving: false,
  rows: {}, waiting: {}, comments: [], tips: [], luma: [], connections: {},
};
let state = EMPTY;
const listeners = new Set<() => void>();
const set = (part: Partial<State>) => {
  state = { ...state, ...part };
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};
export const useStore = (): State => useSyncExternalStore(subscribe, () => state, () => EMPTY);
export const getState = () => state;
export const watch = (fn: (state: State) => void) => subscribe(() => fn(state));

/* ---- Reading an item ---- */

const ordered = (value: unknown): unknown =>
  Array.isArray(value) ? value.map(ordered)
    : value && typeof value === "object"
      ? Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, ordered(v)]))
      : value;
const same = (a: unknown, b: unknown) => JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));

export type Status = "live" | "changed" | "draft" | "hidden";
export interface Entry {
  id: string;
  kind: ItemKind;
  data: Attributes;
  status: Status;
  row?: Row;
  waiting?: Waiting;
}
export function entry(s: State, id: string): Entry | undefined {
  const row = s.rows[id];
  const waiting = s.waiting[id];
  if ((!row && !waiting) || row?.deleted_at) return undefined;
  const data = waiting?.draft ?? row!.draft;
  const status: Status = !row?.published ? "draft" : row.hidden ? "hidden" : same(data, row.published) ? "live" : "changed";
  return { id, kind: row?.kind ?? waiting!.kind, data, status, row, waiting };
}
export function entries(s: State, kind: ItemKind): Entry[] {
  const ids = new Set([...Object.keys(s.rows), ...Object.keys(s.waiting)]);
  return [...ids]
    .map((id) => entry(s, id))
    .filter((e): e is Entry => e?.kind === kind)
    .sort((a, b) => (a.row?.position ?? 1e9) - (b.row?.position ?? 1e9) || a.id.localeCompare(b.id));
}
export const trashed = (s: State) =>
  Object.values(s.rows).filter((r) => r.deleted_at).sort((a, b) => (a.deleted_at! < b.deleted_at! ? 1 : -1));

/* ---- Saving ---- */

const keep = () => write("state", "waiting", state.waiting).catch(() => {});
const cache = () => write("state", "cache", { rows: state.rows, comments: state.comments, tips: state.tips, luma: state.luma, connections: state.connections }).catch(() => {});
const setWaiting = (id: string, next: Waiting | null) => {
  const waiting = { ...state.waiting };
  if (next) waiting[id] = next;
  else delete waiting[id];
  set({ waiting });
  void keep();
};
const setRow = (row: Row) => {
  set({ rows: { ...state.rows, [row.id]: row } });
  void cache();
};

let timer: ReturnType<typeof setTimeout> | undefined;
const soon = (ms = 800) => {
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), ms);
};

/** Keeps an edit on this device at once and sends it a moment later. */
export function edit(id: string, kind: ItemKind, draft: Attributes) {
  const was = state.waiting[id];
  setWaiting(id, { ...was, kind, draft, rev: was?.rev ?? state.rows[id]?.rev ?? 0, publish: undefined, problem: undefined });
  soon();
}

type Failure = { code?: string; message?: string };
const REFUSED: Record<string, string> = {
  "23514": "Some details are missing or not valid. An event needs a city, a start and an end after it.",
  "42501": "This account isn't allowed to save. Sign in again with the owner's account.",
};
const unreachable = (error: Failure) => !error.code || /fetch|network|load failed/i.test(error.message ?? "");

/** Sends files first, so a saved item never points at a picture that isn't there. */
async function sendFiles(draft: Attributes): Promise<Failure | null> {
  const text = JSON.stringify(draft);
  for (const path of await keys("files")) {
    if (!text.includes(path)) continue;
    const blob = await read<Blob>("files", path);
    if (!blob) continue;
    const { error } = await db.storage.from("media").upload(path, blob, { contentType: blob.type, cacheControl: "31536000", upsert: true });
    if (error) return { message: "fetch" };
    await remove("files", path);
  }
  return null;
}

async function send(id: string): Promise<boolean> {
  const job = state.waiting[id];
  if (!job || job.conflict || job.problem) return true;
  const failed = async (error: Failure): Promise<boolean> => {
    if (unreachable(error)) return false;
    if (error.code === "PT409") {
      const { data } = await db.from("content_items").select("*").eq("id", id).maybeSingle();
      const theirs = data as Row | null;
      const now = state.waiting[id];
      if (!now) return true;
      if (theirs && same(theirs.draft, job.draft)) {
        // It did arrive last time; only the answer was lost
        setRow(theirs);
        setWaiting(id, same(now.draft, job.draft) && !now.publish ? null : { ...now, rev: theirs.rev });
        return send(id);
      }
      if (!theirs) setWaiting(id, { ...now, rev: 0 });
      else if (theirs.deleted_at) setWaiting(id, { ...now, problem: "This was moved to Trash on another device. Restore it there to keep editing." });
      else setWaiting(id, { ...now, conflict: theirs });
      return true;
    }
    setWaiting(id, { ...state.waiting[id]!, publish: undefined, problem: REFUSED[error.code ?? ""] ?? "The database refused this change. Check the fields and try again." });
    return true;
  };

  const current = state.rows[id];
  let row = current;
  if (!current || !same(current.draft, job.draft)) {
    const files = await sendFiles(job.draft);
    if (files) return false;
    const { data, error } = await db.rpc("save_draft", { id, kind: job.kind, draft: job.draft, expected_rev: job.rev });
    if (error) return failed(error);
    row = data as Row;
    if (!job.rev) {
      const last = Math.max(-1, ...Object.values(state.rows).filter((r) => r.kind === job.kind).map((r) => r.position));
      const { error } = await db.from("content_items").update({ position: last + 1 }).eq("id", id);
      if (!error) row = { ...row, position: last + 1 };
    }
    setRow(row);
  }
  if (job.publish) {
    const { data, error } = await db.rpc("publish_item", { id });
    if (error) return failed(error);
    row = data as Row;
    setRow(row);
    void refreshSite();
  }
  // Rey may have typed more while this was on its way
  const now = state.waiting[id];
  if (now && now !== job) {
    setWaiting(id, { ...now, rev: row!.rev });
    return send(id);
  }
  setWaiting(id, null);
  return true;
}

let flushing: Promise<void> | null = null;
export function flush(): Promise<void> {
  clearTimeout(timer);
  return (flushing ??= (async () => {
    if (state.who !== "owner" || !Object.keys(state.waiting).length) return;
    set({ saving: true });
    try {
      for (const id of Object.keys(state.waiting)) {
        if (!(await send(id))) {
          set({ online: false });
          timer = setTimeout(() => void flush(), 20_000);
          return;
        }
      }
      set({ online: true });
    } finally {
      set({ saving: false });
    }
  })().finally(() => { flushing = null; }));
}

/** "live", "later" when there is no connection, or a sentence about what to fix. */
export async function publish(id: string): Promise<"live" | "later" | string> {
  const at = entry(state, id);
  if (!at) return "This item is gone.";
  setWaiting(id, { kind: at.kind, draft: at.data, rev: at.waiting?.rev ?? at.row?.rev ?? 0, conflict: at.waiting?.conflict, publish: true });
  await flush();
  // An edit may have been mid-flight when Publish was pressed
  if (state.waiting[id]?.publish && state.online) await flush();
  const left = state.waiting[id];
  if (left?.conflict) return "Pick which version to keep first.";
  if (left?.problem) return left.problem;
  return left ? "later" : "live";
}

/** After a conflict: keep Rey's text on top of the newer copy, or take the other one. */
export function settle(id: string, choice: "mine" | "theirs") {
  const job = state.waiting[id];
  if (!job?.conflict) return;
  setRow(job.conflict);
  setWaiting(id, choice === "mine" ? { ...job, rev: job.conflict.rev, conflict: undefined } : null);
  void flush();
}

/* ---- Actions that need a connection. Each returns whether it worked. ---- */

const only = async (work: PromiseLike<{ data: unknown; error: Failure | null }>): Promise<boolean> => {
  const { data, error } = await work;
  if (error) return false;
  if (data) setRow(data as Row);
  void refreshSite();
  return true;
};
export const hide = (id: string, hidden: boolean) => only(db.from("content_items").update({ hidden }).eq("id", id).select().single());
export async function trash(id: string): Promise<boolean> {
  if (!state.rows[id]) {
    setWaiting(id, null);
    return true;
  }
  if (!(await only(db.rpc("trash_item", { id })))) return false;
  setWaiting(id, null);
  return true;
}
export const untrash = (id: string) => only(db.rpc("untrash_item", { id }));
export async function restore(id: string, version: string): Promise<boolean> {
  await flush();
  return only(db.rpc("restore_version", { id, version_id: version }));
}
export async function reorder(ids: string[]): Promise<boolean> {
  const before = state.rows;
  const rows = { ...before };
  ids.forEach((id, position) => { if (rows[id]) rows[id] = { ...rows[id], position }; });
  set({ rows });
  const moved = ids.filter((id, position) => before[id] && before[id].position !== position);
  const results = await Promise.all(moved.map((id) => db.from("content_items").update({ position: ids.indexOf(id) }).eq("id", id)));
  const ok = results.every((r) => !r.error);
  if (!ok) await load();
  else void cache();
  void refreshSite();
  return ok;
}
export async function review(list: "comments" | "tips", id: string, change: Partial<Pick<Note, "featured" | "removed_at">>): Promise<boolean> {
  const part = { ...change, reviewed_at: new Date().toISOString() };
  const { error } = await db.from(list === "comments" ? "comments" : "goal_tips").update(part).eq("id", id);
  if (error) return false;
  set({ [list]: state[list].map((n) => (n.id === id ? { ...n, ...part } : n)) });
  void cache();
  return true;
}
export async function answerLuma(uid: string, change: Partial<Pick<LumaRow, "status" | "item_id">>): Promise<boolean> {
  const { error } = await db.from("luma_events").update(change).eq("uid", uid);
  if (error) return false;
  set({ luma: state.luma.map((l) => (l.uid === uid ? { ...l, ...change } : l)) });
  void cache();
  return true;
}
export async function connect(name: string, value: string): Promise<boolean> {
  const { error } = await db.rpc("save_connection", { name, value });
  if (!error) await loadConnections();
  return !error;
}
async function loadConnections() {
  const { data } = await db.rpc("connections");
  if (data) set({ connections: Object.fromEntries((data as { name: string; detail: string }[]).map((c) => [c.name, c.detail])) });
}

/* ---- Starting up ---- */

const NOTE = "id, author, message, created_at, featured, removed_at, reviewed_at";
/** A history import needs both lists refreshed before it can safely offer events. */
export async function load(): Promise<{ voyageReady: boolean }> {
  const [items, comments, tips, luma] = await Promise.all([
    db.from("content_items").select("*").order("position"),
    db.from("comments").select(`${NOTE}, role`).order("created_at", { ascending: false }).limit(500),
    db.from("goal_tips").select(`${NOTE}, goal_id`).order("created_at", { ascending: false }).limit(500),
    db.from("luma_events").select("uid, payload, status, item_id"),
    loadConnections(),
  ]);
  if (items.error) {
    set({ online: !unreachable(items.error), loaded: state.loaded });
    return { voyageReady: false };
  }
  set({
    loaded: true,
    online: true,
    rows: Object.fromEntries((items.data as Row[]).map((r) => [r.id, r])),
    comments: (comments.data as Note[] | null) ?? state.comments,
    tips: (tips.data as unknown as Note[] | null) ?? state.tips,
    luma: (luma.data as LumaRow[] | null) ?? state.luma,
  });
  void cache();
  await flush();
  return { voyageReady: !luma.error };
}

/** The sign-in this device still holds, when it belongs to the owner. */
function keptSession(): { user: { id: string; email?: string } } | null {
  try {
    const key = Object.keys(localStorage).find((k) => /^sb-.+-auth-token$/.test(k));
    const user = key ? JSON.parse(localStorage.getItem(key) ?? "null")?.user : null;
    return user?.id && user.id === localStorage.getItem("owner") ? { user } : null;
  } catch {
    return null;
  }
}

let started = false;
/** Shows what this device saved last, then catches up with the database. */
export function start() {
  if (started) return;
  started = true;
  const saved = Promise.all([read<Partial<State>>("state", "cache"), read<State["waiting"]>("state", "waiting")]).catch(() => [undefined, undefined] as const);
  const enter = async (session: { user: { id: string; email?: string } } | null) => {
    if (!session) return set({ ...EMPTY, who: "nobody" });
    if (state.who === "owner" && state.email === (session.user.email ?? "")) return;
    const email = session.user.email ?? "";
    const [old, waiting] = await saved;
    const known = localStorage.getItem("owner") === session.user.id;
    if (known) set({ who: "owner", email, ...old, loaded: Boolean(old), waiting: waiting ?? {} });
    // Only the owner's account may read this list
    const { error } = await db.rpc("connections");
    if (error && !unreachable(error)) {
      localStorage.removeItem("owner");
      return set({ ...EMPTY, who: "stranger", email });
    }
    if (error) return set({ who: known ? "owner" : "stranger", email, online: false });
    localStorage.setItem("owner", session.user.id);
    set({ who: "owner", email, waiting: state.who === "owner" ? state.waiting : (waiting ?? {}) });
    await load();
  };
  db.auth.onAuthStateChange((event, session) => {
    // Supabase must finish its own work before the next request
    // Offline with an old sign-in, Supabase reports no session but keeps it for later
    if (event !== "TOKEN_REFRESHED") setTimeout(() => void enter(session ?? (event === "INITIAL_SESSION" ? keptSession() : null)), 0);
  });
  window.addEventListener("online", () => void load());
  window.addEventListener("offline", () => set({ online: false }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flush();
    else if (state.who === "owner") void load();
  });
}

export async function signOut() {
  await flush();
  await dropAlerts();
  await db.auth.signOut({ scope: "local" });
  localStorage.removeItem("owner");
  await wipe().catch(() => {});
}
