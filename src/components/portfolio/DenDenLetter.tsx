"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Mail } from "lucide-react";
import {
  CONTACT_APPS,
  contactBody,
  contactLink,
  contactSubject,
  deviceOf,
  OWN_PURPOSE,
  PURPOSES,
  type ContactApp,
} from "@/lib/contactLinks";
import styles from "./DenDenLetter.module.css";

/** Simple marks, enough to spot the app by its colour and shape. */
const MARKS: Record<ContactApp, React.ReactNode> = {
  gmail: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#fff" d="M2 5h20v14H2z" />
      <path fill="#4285f4" d="M2 7v11.500h4V10z" />
      <path fill="#34a853" d="M22 7v11.500h-4V10z" />
      <path fill="#ea4335" d="M2 7.500V6.700C2 4.800 4.100 4 5.500 5l6.500 4.900L18.500 5C19.900 4 22 4.800 22 6.700v.8l-10 7.300Z" />
    </svg>
  ),
  outlook: <Letter color="#0f6cbd" letter="O" />,
  "outlook-work": <Letter color="#0f6cbd" letter="O" />,
  yahoo: <Letter color="#6001d2" letter="Y!" />,
  teams: <Letter color="#4b53bc" letter="T" />,
  mail: <Mail aria-hidden="true" />,
};

function Letter({ color, letter }: { color: string; letter: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" rx="5" fill={color} />
      <text x="12" y="17" textAnchor="middle" fontSize="14" fontWeight="800" fontFamily="Arial, sans-serif" fill="#fff">
        {letter}
      </text>
    </svg>
  );
}

const typed = (target: EventTarget) => target instanceof HTMLElement && target.matches("textarea, input:not([type=radio])");

export const EMPTY_DRAFT = {
  purpose: "",
  own: "",
  name: "",
  email: "",
  message: "",
  app: "gmail" as ContactApp,
  /** Set once the message has been opened in the app. */
  link: null as string | null,
};
export type Draft = typeof EMPTY_DRAFT;

/**
 * The message a visitor writes to Rey. The site has no mail server, so it opens the finished
 * message in whichever app they pick, and they press send there. The draft lives with the
 * section, because a power rebuilds the scroll around this form.
 */
export function DenDenLetter({
  to,
  draft,
  onDraft,
  hardened,
  onTyping,
  onRing,
}: {
  to: string;
  draft: Draft;
  onDraft: React.Dispatch<React.SetStateAction<Draft>>;
  hardened: boolean;
  onTyping: (on: boolean) => void;
  onRing: (ms: number) => void;
}) {
  const { purpose, own, name, email, message, app, link } = draft;
  const change = (part: Partial<Draft>) => onDraft((now) => ({ ...now, ...part }));
  const [copied, setCopied] = useState(false);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const ownRef = useRef<HTMLInputElement>(null);
  const wasDone = useRef(Boolean(link));

  // The form and what follows it replace each other, so the keyboard is moved along
  useEffect(() => {
    if (Boolean(link) === wasDone.current) return;
    if (link) doneRef.current?.focus();
    else messageRef.current?.focus();
    wasDone.current = Boolean(link);
  }, [link]);

  const letter = { purpose: purpose === OWN_PURPOSE ? own : purpose, name, email, message };
  const appName = app === "mail" ? "your mail app" : CONTACT_APPS.find(({ id }) => id === app)?.label;
  const newTab = link?.startsWith("https:");

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // The browser accepts a field holding only spaces
    const blank = [...event.currentTarget.querySelectorAll<HTMLInputElement>("[required]")].find((el) => !el.value.trim());
    if (blank) return blank.focus();
    const url = contactLink(app, to, letter, deviceOf(navigator.userAgent, navigator.maxTouchPoints));
    if (url.startsWith("https:")) window.open(url, "_blank", "noopener,noreferrer");
    else window.location.href = url;
    onTyping(false);
    onRing(1800);
    change({ link: url });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${contactSubject(letter)}\n\n${contactBody(letter)}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      change({ link: null }); // Back to the form, where the text can be selected
    }
  };

  if (link) {
    return (
      <div className={`${styles.letter} ${styles.done} ${hardened ? styles.hard : ""}`}>
        <h3 ref={doneRef} tabIndex={-1}>
          Press send in {appName}
        </h3>
        <p>
          Your message is written and waiting{newTab ? " in a new tab" : ""}. It reaches me once you send it there.
        </p>
        <p>Nothing opened? Go back and pick another app, or copy the message and send it to {to}.</p>
        <div className={styles.actions}>
          <a href={link} target={newTab ? "_blank" : undefined} rel="noreferrer" className={styles.go}>
            Open again
          </a>
          <button type="button" onClick={copy} className={styles.plain}>
            {copied ? "Message copied" : "Copy message"}
          </button>
          <button type="button" onClick={() => change({ link: null })} className={styles.plain}>
            Go back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.letter} ${hardened ? styles.hard : ""}`}>
      <form
        onSubmit={submit}
        onFocus={(event) => typed(event.target) && onTyping(true)}
        onBlur={() => onTyping(false)}
        onClick={(event) => typed(event.target) && onRing(1200)}
        className={styles.form}
      >
        <div>
          <label htmlFor="contact-purpose" className={styles.label}>
            What is it about?
          </label>
          <div className={styles.select}>
            <select
              id="contact-purpose"
              required
              value={purpose}
              onChange={(event) => {
                change({ purpose: event.target.value });
                if (event.target.value === OWN_PURPOSE) requestAnimationFrame(() => ownRef.current?.focus());
              }}
              className={styles.field}
            >
              <option value="" disabled>
                Choose one
              </option>
              {PURPOSES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </div>
          {purpose === OWN_PURPOSE && (
            <input
              ref={ownRef}
              type="text"
              required
              maxLength={80}
              aria-label="What it is about, in your words"
              placeholder="Say it in a few words"
              value={own}
              onChange={(event) => change({ own: event.target.value })}
              className={`${styles.field} ${styles.own}`}
            />
          )}
        </div>

        <div className={styles.pair}>
          <div>
            <label htmlFor="contact-name" className={styles.label}>
              Your name
            </label>
            <input
              id="contact-name"
              type="text"
              autoComplete="name"
              required
              maxLength={80}
              value={name}
              onChange={(event) => change({ name: event.target.value })}
              className={styles.field}
            />
          </div>
          <div>
            <label htmlFor="contact-email" className={styles.label}>
              Your email
            </label>
            <input
              id="contact-email"
              type="email"
              autoComplete="email"
              required
              maxLength={160}
              placeholder="you@example.com"
              value={email}
              onChange={(event) => change({ email: event.target.value })}
              className={styles.field}
            />
          </div>
        </div>

        <div>
          <label htmlFor="contact-message" className={styles.label}>
            Message
          </label>
          <textarea
            ref={messageRef}
            id="contact-message"
            required
            rows={4}
            maxLength={1500}
            value={message}
            onChange={(event) => change({ message: event.target.value })}
            className={styles.field}
          />
        </div>

        <fieldset className={styles.apps}>
          <legend className={styles.label}>Send it with</legend>
          <div className={styles.tiles}>
            {CONTACT_APPS.map(({ id, label, hint }) => (
              <label key={id} className={styles.tile}>
                <input type="radio" name="contact-app" value={id} checked={app === id} onChange={() => change({ app: id })} />
                {MARKS[id]}
                <span>
                  <strong>{label}</strong>
                  {hint && <small>{hint}</small>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className={styles.actions}>
          <button type="submit" className={styles.go}>
            Open in {appName}
          </button>
          <p className={styles.note}>Your message opens there, already written. You press send.</p>
        </div>
      </form>
    </div>
  );
}
