/** Links that open a ready-written message in the visitor's own app. Nothing is sent from the site. */

export type ContactApp = "gmail" | "outlook" | "outlook-work" | "yahoo" | "teams" | "mail";
export type ContactDevice = "desktop" | "ios" | "android";

export const CONTACT_APPS: { id: ContactApp; label: string; hint?: string }[] = [
  { id: "gmail", label: "Gmail" },
  { id: "outlook", label: "Outlook", hint: "Personal" },
  { id: "outlook-work", label: "Outlook", hint: "Work" },
  { id: "yahoo", label: "Yahoo" },
  { id: "teams", label: "Teams" },
  { id: "mail", label: "Mail app", hint: "This device" },
];

/** The last purpose in the list, which the visitor writes in their own words. */
export const OWN_PURPOSE = "Something else";
export const PURPOSES = [
  "Full-time role",
  "Internship",
  "Freelance project",
  "Collaboration",
  "Hackathon or event",
  "Feedback on my work",
  "Just saying hi",
  OWN_PURPOSE,
];

export interface ContactMessage {
  purpose: string;
  name: string;
  email: string;
  message: string;
}

export const contactSubject = ({ purpose, name }: ContactMessage) => `${purpose.trim()}, from ${name.trim()}`;
export const contactBody = ({ name, email, message }: ContactMessage) =>
  `${message.trim()}\n\n${name.trim()}\n${email.trim()}`;

export function deviceOf(userAgent: string, touchPoints: number): ContactDevice {
  if (/Android/i.test(userAgent)) return "android";
  // An iPad says it is a Mac, but no Mac has a touch screen
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && touchPoints > 1)) return "ios";
  return "desktop";
}

const query = (fields: Record<string, string>) =>
  Object.entries(fields)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");

export function contactLink(app: ContactApp, to: string, letter: ContactMessage, device: ContactDevice): string {
  const subject = contactSubject(letter);
  const body = contactBody(letter);

  if (app === "teams") {
    return `https://teams.microsoft.com/l/chat/0/0?${query({ users: to, message: `${subject}\n\n${body}` })}`;
  }
  // Webmail loses the draft on a phone, so phones go to the app itself. Android hands every
  // mail link to the app the visitor uses for mail.
  if (app === "mail" || device === "android") {
    return `mailto:${to}?${query({ subject, body: body.replace(/\r?\n/g, "\r\n") })}`;
  }
  if (device === "ios") {
    if (app === "gmail") return `googlegmail:///co?${query({ to, subject, body })}`;
    if (app === "yahoo") return `ymail://mail/compose?${query({ to, subject, body })}`;
    return `ms-outlook://compose?${query({ to, subject, body })}`;
  }
  switch (app) {
    case "gmail":
      return `https://mail.google.com/mail/?${query({ view: "cm", fs: "1", to, su: subject, body })}`;
    case "yahoo":
      return `https://compose.mail.yahoo.com/?${query({ to, subject, body })}`;
    case "outlook":
      return `https://outlook.live.com/mail/0/deeplink/compose?${query({ to, subject, body })}`;
    case "outlook-work":
      return `https://outlook.office.com/mail/deeplink/compose?${query({ to, subject, body })}`;
  }
}
