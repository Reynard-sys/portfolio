import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { ended, text } from "./forms";
import type { Entry } from "./store";

const ANSWERS = "attendance";

export const onPhone = () => Capacitor.isNativePlatform();

/** Asks for what an exact reminder needs. Returns what is still missing, in the user's words. */
export async function allowReminders(): Promise<string | null> {
  if ((await LocalNotifications.requestPermissions()).display !== "granted") return "Notifications are off for this app.";
  // Only Android asks separately for exact times
  if (Capacitor.getPlatform() !== "android") return null;
  if ((await LocalNotifications.checkExactNotificationSetting()).exact_alarm === "granted") return null;
  const { exact_alarm } = await LocalNotifications.changeExactNotificationSetting();
  return exact_alarm === "granted" ? null : "Exact alarms are off, so reminders can arrive late.";
}

/** Android wants a small whole number for each reminder. */
const numberOf = (id: string) => [...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) | 0, 7) & 0x3fffffff;
const question = (id: string, title: string, at: Date) => ({
  id: numberOf(id),
  title: `Did you attend ${title}?`,
  body: "Save your summary and takeaways while they're fresh.",
  actionTypeId: ANSWERS,
  extra: { event: id },
  schedule: { at, allowWhileIdle: true },
});

/** Asks "Did you attend?" at an exact time. The phone keeps the alarm, so it needs no internet. */
export const askAttendance = (id: string, title: string, at: Date) => LocalNotifications.schedule({ notifications: [question(id, title, at)] });

/** Keeps one reminder per upcoming event, and none for events that moved, were deleted or were switched off. */
export async function planReminders(events: Entry[], on: boolean) {
  if (!onPhone()) return;
  // Asked once, on the first visit after signing in
  if ((await LocalNotifications.checkPermissions()).display.startsWith("prompt")) await LocalNotifications.requestPermissions();
  const wanted = on ? events.filter((e) => !ended(e.data) && e.data.attendance !== "missed" && Date.parse(text(e.data.endsAt)) > Date.now()) : [];
  const { notifications: old } = await LocalNotifications.getPending();
  const mine = old.filter((n) => n.extra?.event && n.extra.event !== "test" && !n.extra.later);
  if (mine.length) await LocalNotifications.cancel({ notifications: mine.map(({ id }) => ({ id })) });
  if (wanted.length) await LocalNotifications.schedule({ notifications: wanted.map((e) => question(e.id, text(e.data.title) || "your event", new Date(text(e.data.endsAt)))) });
}

export type Answer = "yes" | "no" | "later" | "tap";
/** Tells the app which answer was tapped on the notification. */
export function listenForAnswers(answer: (event: string, said: Answer) => void) {
  if (!onPhone()) return;
  void LocalNotifications.registerActionTypes({
    types: [{ id: ANSWERS, actions: [{ id: "yes", title: "Yes", foreground: true }, { id: "no", title: "No", foreground: true }, { id: "later", title: "Later", foreground: true }] }],
  });
  void LocalNotifications.addListener("localNotificationActionPerformed", ({ actionId, notification }) => {
    const event = notification.extra?.event;
    if (event) answer(event, actionId === "yes" || actionId === "no" || actionId === "later" ? actionId : "tap");
  });
}
/** "Later": one more question at 9 AM, kept apart from the ones planned above. */
export async function askAgain(id: string, title: string, at: Date) {
  if (!onPhone()) return;
  const again = question(`${id}-later`, title, at);
  await LocalNotifications.schedule({ notifications: [{ ...again, extra: { event: id, later: true } }] });
}
