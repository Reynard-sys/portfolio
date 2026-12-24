"use client";

import { X } from "lucide-react";
import { memo, useRef, useState, type CSSProperties } from "react";
import {
  COMMENT_ACCENT_PALETTE,
  MAX_MESSAGE_LEN,
  initials,
  type PortfolioComment,
} from "./commentsData";
import { PORTFOLIO_PROJECTS } from "./portfolioData";
import { useModal } from "./useModal";
import s from "./Comments.module.css";

export interface CommentDraft {
  author: string;
  role: string;
  project: string;
  message: string;
  accent: number;
}

export const EMPTY_DRAFT: CommentDraft = { author: "", role: "", project: "", message: "", accent: 0 };

type Errors = Partial<Record<"author" | "message", string>>;

/**
 * A blank note to write on. Typing updates local state inside the dialog and
 * mirrors to the caller's draft ref via `onDraft`, so keystrokes never trigger
 * re-renders of the comment stream behind the modal.
 */
export const CommentComposer = memo(function CommentComposer({
  initialDraft,
  onDraft,
  onPost,
  onClosed,
}: {
  initialDraft: CommentDraft;
  onDraft: (draft: CommentDraft) => void;
  onPost: (comment: PortfolioComment) => void;
  onClosed: () => void;
}) {
  const [draft, setDraft] = useState<CommentDraft>(initialDraft);
  const posted = useRef<PortfolioComment | null>(null);
  const { dialogRef, close, dialogProps } = useModal(() => {
    onClosed();
    if (posted.current) onPost(posted.current);
    posted.current = null;
  });
  const [errors, setErrors] = useState<Errors>({});
  const accent = COMMENT_ACCENT_PALETTE[draft.accent] ?? COMMENT_ACCENT_PALETTE[0];
  const left = MAX_MESSAGE_LEN - draft.message.length;

  const set = (patch: Partial<CommentDraft>) => {
    setDraft((was) => {
      const next = { ...was, ...patch };
      onDraft(next);
      return next;
    });
    setErrors((was) => {
      let changed = false;
      for (const key of Object.keys(patch)) {
        if (key in was) {
          changed = true;
          break;
        }
      }
      if (!changed) return was;
      const next = { ...was };
      for (const key of Object.keys(patch)) delete next[key as keyof Errors];
      return next;
    });
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (posted.current) return;
    const author = draft.author.trim().replace(/\s+/g, " ");
    const message = draft.message.trim().replace(/\s+/g, " ");
    const found: Errors = {};
    if (author.length < 2) found.author = "Enter your name.";
    if (message.length < 6) found.message = "Write at least a few words.";
    setErrors(found);
    const wrong = found.message ? "message" : found.author ? "author" : null;
    if (wrong) {
      (e.currentTarget.elements.namedItem(wrong) as HTMLElement | null)?.focus();
      return;
    }
    const now = new Date();
    const project = draft.project.trim();
    posted.current = {
      id: `cmt-user-${now.getTime()}`,
      author,
      role: draft.role.trim(),
      message,
      dateLabel: now.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
      postedAt: now.getTime(),
      ...(project ? { projectMention: project } : {}),
      accentHex: accent.hex,
      cheers: 0,
      isUserPost: true,
    };
    if (dialogRef.current) dialogRef.current.dataset.sent = "";
    close();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="composer-title"
      className={s.composer}
      style={{ "--accent": accent.hex } as CSSProperties}
      {...dialogProps}
    >
      <form noValidate onSubmit={submit} className={s.form}>
        <header className={s.formHead}>
          <span aria-hidden="true" className={s.seal}>
            {draft.author.trim() ? initials(draft.author) : ""}
          </span>
          <h2 id="composer-title">Write a comment</h2>
          <button type="button" onClick={close} aria-label="Close" className={s.formClose}>
            <X aria-hidden="true" />
          </button>
        </header>

        <div className={s.fields}>
          <div className={s.field}>
            <label htmlFor="comment-message">Your comment</label>
            <textarea
              id="comment-message"
              name="message"
              rows={4}
              autoFocus
              maxLength={MAX_MESSAGE_LEN}
              value={draft.message}
              onChange={(e) => set({ message: e.target.value })}
              aria-invalid={Boolean(errors.message)}
              aria-describedby="comment-message-note"
            />
            <p id="comment-message-note" data-error={errors.message ? "" : undefined} className={s.hint}>
              {errors.message ?? `${left} ${left === 1 ? "character" : "characters"} left`}
            </p>
          </div>

          <div className={s.pair}>
            <div className={s.field}>
              <label htmlFor="comment-author">Name</label>
              <input
                id="comment-author"
                name="author"
                autoComplete="name"
                maxLength={40}
                value={draft.author}
                onChange={(e) => set({ author: e.target.value })}
                aria-invalid={Boolean(errors.author)}
                aria-describedby={errors.author ? "comment-author-error" : undefined}
              />
              {errors.author && (
                <p id="comment-author-error" data-error="" className={s.hint}>
                  {errors.author}
                </p>
              )}
            </div>
            <div className={s.field}>
              <label htmlFor="comment-role">
                Role or company <span>(optional)</span>
              </label>
              <input
                id="comment-role"
                name="role"
                autoComplete="organization-title"
                maxLength={44}
                value={draft.role}
                onChange={(e) => set({ role: e.target.value })}
              />
            </div>
          </div>

          <div className={s.pair}>
            <div className={s.field}>
              <label htmlFor="comment-project">
                About a project <span>(optional)</span>
              </label>
              <select
                id="comment-project"
                value={draft.project}
                onChange={(e) => set({ project: e.target.value })}
              >
                <option value="">None</option>
                {PORTFOLIO_PROJECTS.map((p) => (
                  <option key={p.title}>{p.title}</option>
                ))}
              </select>
            </div>
            <fieldset className={s.colours}>
              <legend>Colour</legend>
              <div>
                {COMMENT_ACCENT_PALETTE.map((swatch, i) => (
                  <label key={swatch.name} style={{ "--swatch": swatch.hex } as CSSProperties}>
                    <input
                      type="radio"
                      name="accent"
                      checked={draft.accent === i}
                      onChange={() => set({ accent: i })}
                      aria-label={swatch.name}
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </div>

        <footer className={s.formFoot}>
          <p>Saved in this browser only, so other visitors won’t see it.</p>
          <button type="submit" className={s.post}>
            Post comment
          </button>
        </footer>
      </form>
    </dialog>
  );
});
