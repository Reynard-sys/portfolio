"use client";

import { X } from "lucide-react";
import { memo, useRef, useState, type CSSProperties } from "react";
import {
  COMMENT_ACCENT_PALETTE,
  MAX_MESSAGE_LEN,
  formatCommentDate,
  initials,
  type PortfolioComment,
} from "./commentsData";
import {
  CommunityRequestError,
  communityErrorMessage,
  submitComment,
} from "@/lib/content/community";
import { useContent } from "@/lib/content/ContentProvider";
import { useModal } from "./useModal";
import s from "./Comments.module.css";

export interface CommentDraft {
  author: string;
  role: string;
  project: string;
  message: string;
  accent: number;
}

export const EMPTY_DRAFT: CommentDraft = {
  author: "",
  role: "",
  project: "",
  message: "",
  accent: 0,
};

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
  const { projects } = useContent();
  const [draft, setDraft] = useState<CommentDraft>(initialDraft);
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const openedAtRef = useRef<number>(Date.now());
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
    if (submitError) setSubmitError(null);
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

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (posted.current || submitting) return;
    const form = e.currentTarget;
    const author = draft.author.trim().replace(/\s+/g, " ");
    const message = draft.message.trim().replace(/\s+/g, " ");
    const role = draft.role.trim().replace(/\s+/g, " ");
    const project = draft.project.trim();
    const found: Errors = {};
    if (author.length < 2) found.author = "Enter your name.";
    if (message.length < 6) found.message = "Write at least a few words.";
    setErrors(found);
    const wrong = found.message ? "message" : found.author ? "author" : null;
    if (wrong) {
      (form.elements.namedItem(wrong) as HTMLElement | null)?.focus();
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const waited = Math.max(0, Date.now() - openedAtRef.current);
      const { id } = await submitComment({
        author,
        role,
        message,
        project,
        accent: accent.hex,
        website,
        waited,
      });
      const now = Date.now();
      posted.current = {
        id,
        author,
        role,
        message,
        dateLabel: formatCommentDate(now),
        postedAt: now,
        ...(project ? { projectMention: project } : {}),
        accentHex: accent.hex,
        cheers: 0,
        featured: false,
        localPreview: true,
      };
      if (dialogRef.current) dialogRef.current.dataset.sent = "";
      close();
    } catch (error) {
      const code = error instanceof CommunityRequestError ? error.code : "unknown";
      setSubmitError(communityErrorMessage(code, "comment"));
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="composer-title"
      className={`op-heat ${s.composer}`}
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
          {/* Hidden trap field for automated spam; visitors never see or tab to it */}
          <div aria-hidden="true" className={s.trap}>
            <label htmlFor="comment-website">Website</label>
            <input
              id="comment-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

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
                maxLength={60}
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
                maxLength={80}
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
                {projects.map((p) => (
                  <option key={p.id}>{p.title}</option>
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

          {submitError && (
            <p role="alert" data-error="" className={s.submitError}>
              {submitError}
            </p>
          )}
        </div>

        <footer className={s.formFoot}>
          <p>Posted publicly under See all. Rey chooses which notes ride the stream.</p>
          <button type="submit" disabled={submitting} className={s.post}>
            {submitting ? "Posting…" : "Post comment"}
          </button>
        </footer>
      </form>
    </dialog>
  );
});
