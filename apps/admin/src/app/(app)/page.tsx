"use client";

import { Award, BookOpen, CalendarPlus, Flag, FolderKanban, Target, Trophy } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { keepAlerts } from "~/lib/alerts";
import { listenForReturn } from "~/lib/auth";
import { pendingRegistrations, putOff, skipped } from "~/lib/events";
import { EVENTS, SECTIONS, newId } from "~/lib/forms";
import { listenForAnswers, planReminders, type Answer } from "~/lib/reminder";
import { go, useRoute } from "~/lib/route";
import { entries, entry, getState, start, useStore } from "~/lib/store";
import { Attended } from "~/screens/Attended";
import { Comments } from "~/screens/Comments";
import { Section, Sections } from "~/screens/Content";
import { Editor } from "~/screens/Editor";
import { Settings, type Alerts, type Theme } from "~/screens/Settings";
import { SignIn } from "~/screens/SignIn";
import { Today, waitingOn } from "~/screens/Today";
import { Voyage } from "~/screens/Voyage";
import { Sheet } from "~/ui/bits";
import { Shell } from "~/ui/Shell";

const KINDS = [
  { name: "Event", to: "voyage", Icon: CalendarPlus },
  { name: "Project", to: "content/projects", Icon: FolderKanban },
  { name: "Hackathon", to: "content/hackathons", Icon: Trophy },
  { name: "Certificate", to: "content/certificates", Icon: Award },
  { name: "Friend", to: "content/nakama", Icon: Flag },
  { name: "Goal", to: "content/goals", Icon: Target },
  { name: "Logbook page", to: "content/logbook", Icon: BookOpen },
];

/** A choice this device remembers. */
function useKept<T>(key: string, first: T): [T, (value: T) => void] {
  const [value, setValue] = useState(first);
  useEffect(() => {
    try {
      const old = localStorage.getItem(key);
      if (old) setValue(JSON.parse(old) as T);
    } catch { /* The first value stands. */ }
  }, [key]);
  const keep = useCallback((next: T) => {
    setValue(next);
    localStorage.setItem(key, JSON.stringify(next));
  }, [key]);
  return [value, keep];
}

export default function App() {
  const s = useStore();
  const [tab, section, item] = useRoute();
  const [adding, setAdding] = useState(false);
  const [theme, setTheme] = useKept<Theme>("theme", "auto");
  const [alerts, setAlerts] = useKept<Alerts>("alerts", { attend: true, luma: true, notes: true });
  const [toast, say] = useState("");
  const [answered, setAnswered] = useState<{ id: string; said: Answer } | null>(null);

  useEffect(() => {
    listenForReturn();
    start();
    listenForAnswers((id, said) => setAnswered({ id, said }));
  }, []);
  // A tap can open the app from nothing, so it waits here until the events are loaded
  useEffect(() => {
    if (!answered || !s.loaded) return;
    setAnswered(null);
    const { id, said } = answered;
    const event = entry(getState(), id);
    // Straight to what Rey fills in
    if (id === "test" || (event && (said === "yes" || said === "tap"))) return go(`attended/${id}`);
    go("today");
    if (!event) return;
    if (said === "later") return say(putOff(event));
    void skipped(event).then(say);
  }, [answered, s.loaded]);
  // Reminders follow the events: moved, added, deleted or switched off
  const reminders = useMemo(() => {
    const pending = pendingRegistrations(s);
    return entries(s, "event").filter((e) => !pending.has(e.id));
  }, [s]);
  const times = reminders.map((e) => [e.id, e.data.title, e.data.endsAt, e.data.attendance].join("|")).join("\n");
  useEffect(() => {
    if (s.loaded) void planReminders(reminders, alerts.attend).catch(() => {});
  }, [times, s.loaded, alerts.attend]);
  useEffect(() => {
    if (s.loaded) void keepAlerts(alerts.luma, alerts.notes).catch(() => {});
  }, [s.loaded, alerts.luma, alerts.notes]);
  useEffect(() => {
    document.documentElement.style.colorScheme = theme === "auto" ? "" : theme;
  }, [theme]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, section, item]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => say(""), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  if (s.who === "checking") return null;
  if (s.who !== "owner") return <SignIn stranger={s.who === "stranger" ? s.email || "This account" : ""} />;
  if (!s.loaded) {
    return (
      <main className="grid min-h-dvh place-content-center px-6 text-center">
        <p className="font-semibold text-muted">{s.online ? "Opening your portfolio…" : "You're offline, and this device has nothing saved yet. Connect once to begin."}</p>
      </main>
    );
  }
  const info = SECTIONS.find((x) => x.id === section);
  const event = tab === "voyage" && Boolean(section);
  const editing = event || (tab === "content" && Boolean(item) && Boolean(info));
  return (
    <Shell tab={tab === "attended" ? "today" : tab === "comments" ? "content" : tab} waiting={waitingOn(s).count} editing={editing} onAdd={() => setAdding(true)}>
      {!s.online && !editing && <p role="status" className="mb-4 rounded-xl bg-tint px-4 py-3 text-sm font-semibold">You&apos;re offline. Changes are saved here and sent when you reconnect.</p>}
      {tab === "today" && <Today say={say} />}
      {tab === "attended" && <Attended key={section} id={section} say={say} />}
      {tab === "voyage" && !event && <Voyage say={say} />}
      {tab === "content" && !info && <Sections />}
      {tab === "content" && info && !editing && <Section key={section} id={section} say={say} />}
      {tab === "comments" && <Comments say={say} />}
      {event && <Editor key={section} kind="event" id={section} back={{ to: "voyage", name: EVENTS.name }} say={say} />}
      {editing && !event && info && <Editor key={item} kind={info.kind} id={item} back={{ to: `content/${section}`, name: info.name }} say={say} />}
      {tab === "settings" && <Settings theme={theme} setTheme={setTheme} alerts={alerts} setAlerts={setAlerts} say={say} />}

      <Sheet open={adding} title="What are you adding?" onClose={() => setAdding(false)}>
        <ul className="grid grid-cols-2 gap-2.5">
          {KINDS.map(({ name, to, Icon }) => (
            <li key={name}>
              <button type="button" className="press flex min-h-14 w-full items-center gap-3 rounded-xl bg-tint px-4 text-left font-bold" onClick={() => { setAdding(false); go(`${to}/${newId()}`); }}>
                <Icon aria-hidden="true" className="size-5 shrink-0 text-accent" />
                {name}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-20 flex justify-center">
        {toast && <p className="stamp rounded-xl border-2 border-edge bg-ink px-4 py-3 font-semibold text-canvas">{toast}</p>}
      </div>
    </Shell>
  );
}
