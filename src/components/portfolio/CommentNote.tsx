"use client";

import { Heart } from "lucide-react";
import { memo, type CSSProperties } from "react";
import { initials, type PortfolioComment } from "./commentsData";
import s from "./Comments.module.css";

/** One comment on paper. Used on the stream and in the full list. */
export const CommentNote = memo(function CommentNote({
  comment,
  cheers,
  cheered,
  onCheer,
  messageSize,
  idle = false,
  showUnfeaturedBadge = false,
  localStreamNote = false,
}: {
  comment: PortfolioComment;
  cheers: number;
  cheered: boolean;
  onCheer: (id: string) => void;
  /** Pixel size that fills a fixed-size note. Omit to let the note grow. */
  messageSize?: number;
  /** Turned away from the reader, so its buttons leave the tab order. */
  idle?: boolean;
  /** Show a "Not featured" tag when this comment is not on the main stream. */
  showUnfeaturedBadge?: boolean;
  /** Shown on the visitor's own freshly posted note riding the stream for them only. */
  localStreamNote?: boolean;
}) {
  const tabIndex = idle ? -1 : undefined;
  return (
    <article
      data-dominion=""
      className={`op-pinned-poster rubber-card gear-reactive-frame ${s.note}`}
      style={
        {
          "--accent": comment.accentHex,
          ...(messageSize ? { "--message": `${messageSize}px` } : {}),
        } as CSSProperties
      }
    >
      <div className={s.noteInner}>
        <header className={s.noteHead}>
          <span aria-hidden="true" className={s.seal}>
            {initials(comment.author)}
          </span>
          <div className={s.who}>
            <h3>{comment.author}</h3>
            {comment.role && <p>{comment.role}</p>}
          </div>
          {showUnfeaturedBadge && !comment.featured && (
            <span className={s.unfeaturedTag}>Not featured</span>
          )}
        </header>
        <p className={s.message}>{comment.message}</p>
        {localStreamNote && !comment.featured && (
          <p className={s.localNotice}>
            Saved under See all. It joins the stream once Reynard features it.
          </p>
        )}
        <footer className={s.noteFoot}>
          <p className={s.about}>
            {comment.projectMention && <strong>{comment.projectMention}</strong>}
            <span>{comment.dateLabel}</span>
          </p>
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
      </div>
    </article>
  );
});
