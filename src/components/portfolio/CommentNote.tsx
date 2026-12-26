"use client";

import { Heart, Trash2 } from "lucide-react";
import { memo, type CSSProperties } from "react";
import { initials, type PortfolioComment } from "./commentsData";
import s from "./Comments.module.css";

/** One comment on paper. Used on the stream and in the full list. */
export const CommentNote = memo(function CommentNote({
  comment,
  cheers,
  cheered,
  onCheer,
  onDelete,
  messageSize,
  idle = false,
}: {
  comment: PortfolioComment;
  cheers: number;
  cheered: boolean;
  onCheer: (id: string) => void;
  onDelete: (id: string) => void;
  /** Pixel size that fills a fixed-size note. Omit to let the note grow. */
  messageSize?: number;
  /** Turned away from the reader, so its buttons leave the tab order. */
  idle?: boolean;
}) {
  const tabIndex = idle ? -1 : undefined;
  return (
    <article
      data-dominion=""
      className={`rubber-card gear-reactive-frame power-frame ${s.note}`}
      style={
        {
          "--accent": comment.accentHex,
          ...(messageSize ? { "--message": `${messageSize}px` } : {}),
        } as CSSProperties
      }
    >
      <header className={s.noteHead}>
        <span aria-hidden="true" className={s.seal}>
          {initials(comment.author)}
        </span>
        <div className={s.who}>
          <h3>{comment.author}</h3>
          {comment.role && <p>{comment.role}</p>}
        </div>
      </header>
      <p className={s.message}>{comment.message}</p>
      <footer className={s.noteFoot}>
        <p className={s.about}>
          {comment.projectMention && <strong>{comment.projectMention}</strong>}
          <span>{comment.dateLabel}</span>
        </p>
        {comment.isUserPost && (
          <button
            type="button"
            tabIndex={tabIndex}
            onClick={() => onDelete(comment.id)}
            aria-label="Delete your comment"
            title="Delete your comment"
            className={s.noteButton}
          >
            <Trash2 aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          tabIndex={tabIndex}
          aria-pressed={cheered}
          aria-label={`Like ${comment.author}'s comment, ${cheers} ${cheers === 1 ? "like" : "likes"}`}
          onClick={() => onCheer(comment.id)}
          className={s.noteButton}
        >
          <Heart aria-hidden="true" />
          <span>{cheers}</span>
        </button>
      </footer>
    </article>
  );
});
