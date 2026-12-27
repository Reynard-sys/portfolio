"use client";

import { useState } from "react";
import { Browser } from "@capacitor/browser";
import { CONTENT_URL } from "@/lib/content/config";
import { studio } from "~/lib/db";
import { SECTIONS, titleOf } from "~/lib/forms";
import { allowReminders, askAttendance, onPhone } from "~/lib/reminder";
import { connect, load, signOut, trashed, untrash, useStore } from "~/lib/store";
import { ago, pastDate } from "~/lib/when";
import { Button, Segments, Sheet, Switch, fieldClass } from "~/ui/bits";
import { Title } from "~/ui/Shell";

export type Theme = "auto" | "light" | "dark";
export interface Alerts { attend: boolean; luma: boolean; notes: boolean }

const LINKS = {
  luma_feed: {
    name: "Luma",
    off: "Brings in the events you register for",
    label: "Your calendar link",
    help: "On luma.com, open Settings, then Calendar Syncing, and copy the iCal link. Anyone with this link can see your events, so it is stored on the server and never shown again.",
  },
  gemini_key: {
    name: "Writing help",
    off: "Uses Gemini's free plan",
    label: "Gemini API key",
    help: "Create a free key at aistudio.google.com/apikey, without turning on billing. It is stored on the server and never shown again.",
  },
} as const;
type LinkId = keyof typeof LINKS;

const DAY = 86_400_000;
/** Spotify's permission lasts 180 days, whatever is done with it. */
function spotifyNote(connections: Record<string, string>): { text: string; bad?: boolean } {
  const since = Date.parse(connections.spotify_since ?? "");
  if (connections.spotify_error) return { text: connections.spotify_error, bad: true };
  if (!since) return { text: "Shows your last song on the Now page" };
  const left = Math.ceil((since + 180 * DAY - Date.now()) / DAY);
  if (left <= 14) return { text: left > 0 ? `Connect again within ${left} ${left === 1 ? "day" : "days"}` : "Spotify's access ran out. Connect it again.", bad: true };
  return { text: "Connected. Spotify asks you to reconnect every 6 months" };
}

function Spotify({ connections, say }: { connections: Record<string, string>; say: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [keys, setKeys] = useState({ id: "", secret: "" });
  const [busy, setBusy] = useState(false);
  const has = "spotify_id" in connections && "spotify_secret" in connections;
  const note = spotifyNote(connections);
  const back = `${CONTENT_URL}/functions/v1/studio`;
  const start = async () => {
    // A browser only lets a new tab open straight from the tap
    const tab = onPhone() ? null : window.open("", "_blank");
    setBusy(true);
    try {
      if (keys.id && keys.secret && !((await connect("spotify_id", keys.id.trim())) && (await connect("spotify_secret", keys.secret.trim())))) throw new Error("That wasn't saved. Check your connection");
      const { url } = await studio<{ url: string }>({ action: "spotify-login" });
      if (onPhone()) await Browser.open({ url });
      else if (tab) tab.location.href = url;
      else location.href = url;
      setKeys({ id: "", secret: "" });
      setOpen(false);
    } catch (error) {
      tab?.close();
      say((error as Error).message);
    }
    setBusy(false);
  };
  const leave = async () => {
    if (!(await connect("spotify_id", ""))) return say("That wasn't saved. Check your connection");
    say("Spotify is disconnected");
    setOpen(false);
  };
  return (
    <div className="flex min-h-16 items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Spotify</p>
        <p className={`text-sm ${note.bad ? "font-semibold text-bad" : "text-muted"}`}>{note.text}</p>
      </div>
      <Button onClick={() => setOpen(true)}>{connections.spotify_since ? "Manage" : "Connect"}</Button>
      <Sheet open={open} title="Spotify" onClose={() => setOpen(false)}>
        <form onSubmit={(e) => { e.preventDefault(); void start(); }}>
          <p className="mb-3 text-muted">At developer.spotify.com, create an app with your Premium account and choose Web API. Add this exact address as its redirect URI:</p>
          <p className="mb-4 rounded-xl bg-tint p-3 text-sm font-semibold break-all select-all">{back}</p>
          {(["id", "secret"] as const).map((key) => (
            <label key={key} className="mb-3 block font-bold">
              {key === "id" ? "Client ID" : "Client secret"}
              <input type="password" autoComplete="off" placeholder={has ? "Saved. Leave blank to keep it" : ""} className={fieldClass} value={keys[key]} onChange={(e) => setKeys({ ...keys, [key]: e.target.value })} />
            </label>
          ))}
          <p className="text-sm text-muted">Both are stored on the server and never shown again. Next, Spotify asks you to allow access.</p>
          <div className="mt-4 flex gap-2.5">
            <Button type="submit" look="main" className="flex-1" disabled={busy || (keys.id || keys.secret || !has ? !(keys.id.trim() && keys.secret.trim()) : false)}>{busy ? "Opening Spotify…" : "Continue to Spotify"}</Button>
            {"spotify_id" in connections && <Button type="button" className="!text-bad" disabled={busy} onClick={leave}>Disconnect</Button>}
          </div>
        </form>
      </Sheet>
    </div>
  );
}

export function Settings({ theme, setTheme, alerts, setAlerts, say }: { theme: Theme; setTheme: (t: Theme) => void; alerts: Alerts; setAlerts: (a: Alerts) => void; say: (text: string) => void }) {
  const s = useStore();
  const [open, setOpen] = useState<LinkId | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const bin = trashed(s);
  const unsent = Object.keys(s.waiting).length;
  const [leaving, setLeaving] = useState(false);

  const remind = async () => {
    if (!onPhone()) return say("Test reminders need the phone app");
    const missing = await allowReminders();
    const at = new Date(Date.now() + 120_000);
    await askAttendance("test", "your test event", at);
    say(missing ?? `Set for ${at.toLocaleTimeString()}. You can close the app.`);
  };
  const close = () => { setOpen(null); setValue(""); };
  const save = async (id: LinkId, next: string) => {
    setBusy(true);
    const ok = await connect(id, next);
    if (!ok) say("That wasn't saved. Check your connection");
    else if (!next) say(`${LINKS[id].name} is disconnected`);
    else if (id === "luma_feed") {
      try {
        const { added } = await studio<{ added: number }>({ action: "luma-sync" });
        say(added ? `Connected. ${added} waiting in Today` : "Connected. No new events");
      } catch (error) {
        say((error as Error).message);
      }
      await load();
    } else say("Writing help is on");
    setBusy(false);
    if (ok) close();
  };
  const leave = async () => {
    if (unsent && !leaving) return setLeaving(true);
    await signOut();
  };
  const heading = "mb-1 font-bold";
  return (
    <>
      <Title note={s.email}>Settings</Title>
      <section className="border-t-2 border-line py-5">
        <h2 className={heading}>Notifications</h2>
        <p className="text-sm text-muted">These arrive on the phone app.</p>
        <Switch label="Did you attend?" note="When an event ends, even offline" on={alerts.attend} onChange={(attend) => setAlerts({ ...alerts, attend })} />
        <Switch label="Luma changes" note="After 11 PM, waits until 3 PM the next day" on={alerts.luma} onChange={(luma) => setAlerts({ ...alerts, luma })} />
        <Switch label="Comments and goal tips" note="Grouped, with the same quiet hours" on={alerts.notes} onChange={(notes) => setAlerts({ ...alerts, notes })} />
        <Button look="quiet" className="-ml-4" onClick={remind}>Send a test reminder</Button>
      </section>
      <section className="border-t-2 border-line py-5">
        <h2 className={heading}>Connections</h2>
        {(Object.keys(LINKS) as LinkId[]).map((id) => {
          const on = id in s.connections;
          const synced = id === "luma_feed" && s.connections.luma_synced_at;
          return (
            <div key={id} className="flex min-h-16 items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{LINKS[id].name}</p>
                <p className="text-sm text-muted">{on ? (synced ? `Connected, synced ${ago(synced)}` : "Connected") : LINKS[id].off}</p>
                {id === "luma_feed" && s.connections.luma_error && <p className="text-sm font-semibold text-bad">{s.connections.luma_error}</p>}
              </div>
              <Button onClick={() => setOpen(id)}>{on ? "Manage" : "Connect"}</Button>
            </div>
          );
        })}
        <Spotify connections={s.connections} say={say} />
      </section>
      <section className="border-t-2 border-line py-5">
        <h2 className={`${heading} mb-3`}>Appearance</h2>
        <Segments label="Appearance" value={theme} onChange={setTheme} options={[{ id: "auto", name: "Match device" }, { id: "light", name: "Light" }, { id: "dark", name: "Dark" }]} />
      </section>
      <section className="border-t-2 border-line py-5">
        <h2 className={heading}>Trash</h2>
        <p className="text-sm text-muted">{bin.length ? "Deleted for good 30 days after you removed them." : "Empty. Deleted items stay here for 30 days."}</p>
        <ul>
          {bin.map((r) => (
            <li key={r.id} className="flex min-h-16 items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{titleOf(r.kind, r.id, r.draft) || "Untitled"}</span>
                <span className="block text-sm text-muted">{SECTIONS.find((x) => x.kind === r.kind)?.name ?? "Voyage"}, removed {pastDate(r.deleted_at!)}</span>
              </span>
              <Button onClick={async () => say((await untrash(r.id)) ? "Restored" : "That needs a connection")}>Restore</Button>
            </li>
          ))}
        </ul>
      </section>
      <section className="border-t-2 border-line py-5">
        {leaving && <p role="alert" className="mb-3 font-semibold text-warn">{unsent} {unsent === 1 ? "change hasn't" : "changes haven't"} been saved online yet. Signing out deletes {unsent === 1 ? "it" : "them"} from this device.</p>}
        <Button onClick={leave} className={leaving ? "!text-bad" : ""}>{leaving ? "Sign out and delete them" : "Sign out"}</Button>
        {leaving && <Button look="quiet" onClick={() => setLeaving(false)}>Stay signed in</Button>}
      </section>

      <Sheet open={open !== null} title={open ? LINKS[open].name : ""} onClose={close}>
        {open && (
          <form onSubmit={(e) => { e.preventDefault(); void save(open, value.trim()); }}>
            <p className="mb-4 text-muted">{LINKS[open].help}</p>
            <label className="block font-bold">
              {LINKS[open].label}
              <input type="password" autoComplete="off" className={fieldClass} value={value} onChange={(e) => setValue(e.target.value)} />
            </label>
            <div className="mt-4 flex gap-2.5">
              <Button type="submit" look="main" className="flex-1" disabled={!value.trim() || busy}>{busy ? "Saving…" : open in s.connections ? "Replace" : "Connect"}</Button>
              {open in s.connections && <Button className="!text-bad" disabled={busy} onClick={() => save(open, "")}>Disconnect</Button>}
            </div>
          </form>
        )}
      </Sheet>
    </>
  );
}
