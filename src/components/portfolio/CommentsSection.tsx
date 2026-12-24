"use client";

import { ChevronLeft, ChevronRight, LayoutGrid, PenLine } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AllComments } from "./AllComments";
import { CommentComposer, EMPTY_DRAFT } from "./CommentComposer";
import { CommentNote } from "./CommentNote";
import { CommentStream, type CommentStreamHandle } from "./CommentStream";
import { messageSize } from "./commentHelix";
import {
  SEED_PORTFOLIO_COMMENTS,
  loadCheersState,
  loadUserComments,
  newestFirst,
  saveCheersState,
  saveUserComments,
  type PortfolioComment,
} from "./commentsData";
import s from "./Comments.module.css";

/** Comments for Me: notes from visitors riding the Knock-Up Stream out of an open sea. */
export function CommentsSection({
  sectionId = "gl-comments",
  isDark,
  onHoverReadout,
}: {
  sectionId?: string;
  isDark: boolean;
  onHoverReadout?: (text: string) => void;
}) {
  // Saved comments load after mount so the first render matches the server's
  const [mine, setMine] = useState<PortfolioComment[]>([]);
  const mineRef = useRef<PortfolioComment[]>([]);
  mineRef.current = mine;
  const [likes, setLikes] = useState<ReturnType<typeof loadCheersState>>({ extra: {}, liked: {} });
  const [index, setIndex] = useState(0);
  const [launchId, setLaunchId] = useState<string | null>(null);
  const [open, setOpen] = useState<"composer" | "all" | null>(null);
  const draftRef = useRef(EMPTY_DRAFT);
  const [removed, setRemoved] = useState<PortfolioComment | null>(null);
  const [restored, setRestored] = useState(false);
  const [spoken, setSpoken] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<CommentStreamHandle>(null);
  const writeRef = useRef<HTMLButtonElement>(null);
  const allRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMine(loadUserComments());
    setLikes(loadCheersState());
    setRestored(true);
  }, []);

  // The stream keeps its place when the list changes, so start over on the newest
  useEffect(() => {
    if (restored) streamRef.current?.goTo(0);
  }, [restored]);

  // Focus goes back to the button that opened the dialog, once the page can take it
  const opened = useRef<typeof open>(null);
  useEffect(() => {
    if (!open && opened.current) {
      (opened.current === "all" ? allRef : writeRef).current?.focus({ preventScroll: true });
    }
    opened.current = open;
  }, [open]);

  const comments = useMemo(() => newestFirst([...mine, ...SEED_PORTFOLIO_COMMENTS]), [mine]);
  const count = comments.length;
  const front = comments[Math.min(index, count - 1)];

  const likesOf = useCallback(
    (comment: PortfolioComment) => Math.max(0, comment.cheers + (likes.extra[comment.id] ?? 0)),
    [likes.extra]
  );

  const toggleLike = useCallback((id: string) => {
    setLikes((was) => {
      const liked = !was.liked[id];
      const next = {
        extra: { ...was.extra, [id]: (was.extra[id] ?? 0) + (liked ? 1 : -1) },
        liked: { ...was.liked, [id]: liked },
      };
      saveCheersState(next);
      return next;
    });
  }, []);

  const save = useCallback((change: (was: PortfolioComment[]) => PortfolioComment[]) => {
    setMine((was) => {
      const next = change(was);
      saveUserComments(next);
      return next;
    });
  }, []);

  const remove = useCallback(
    (id: string) => {
      setRemoved(mineRef.current.find((c) => c.id === id) ?? null);
      save((was) => was.filter((c) => c.id !== id));
    },
    [save]
  );

  useEffect(() => {
    if (!removed) return;
    const timer = window.setTimeout(() => setRemoved(null), 8000);
    return () => window.clearTimeout(timer);
  }, [removed]);

  const renderStreamNote = useCallback(
    (comment: PortfolioComment, isFront: boolean, size: { w: number; h: number }) => (
      <CommentNote
        comment={comment}
        cheers={likesOf(comment)}
        cheered={Boolean(likes.liked[comment.id])}
        onCheer={toggleLike}
        onDelete={remove}
        idle={!isFront}
        messageSize={messageSize(comment.message.length, size.w, size.h)}
      />
    ),
    [likesOf, likes.liked, toggleLike, remove]
  );

  const renderGridNote = useCallback(
    (comment: PortfolioComment) => (
      <CommentNote
        comment={comment}
        cheers={likesOf(comment)}
        cheered={Boolean(likes.liked[comment.id])}
        onCheer={toggleLike}
        onDelete={remove}
      />
    ),
    [likesOf, likes.liked, toggleLike, remove]
  );

  const onDraftChange = useCallback((next: typeof EMPTY_DRAFT) => {
    draftRef.current = next;
  }, []);

  const onComposerClosed = useCallback(() => setOpen(null), []);

  const onPostComment = useCallback(
    (comment: PortfolioComment) => {
      save((was) => [comment, ...was]);
      setLaunchId(comment.id);
      draftRef.current = EMPTY_DRAFT;
    },
    [save]
  );

  const step = (dir: 1 | -1) => {
    setSpoken(true);
    streamRef.current?.step(dir);
  };

  const undo = (
    <div role="status" className={s.toastArea}>
      {removed && (
        <p className={s.toast}>
          Comment deleted
          <button
            type="button"
            autoFocus
            onClick={() => {
              save((was) => [removed, ...was]);
              setRemoved(null);
              // Bring the restored note back to the front once it is in the list
              const at = newestFirst([removed, ...comments]).findIndex((c) => c.id === removed.id);
              requestAnimationFrame(() => streamRef.current?.goTo(at));
              if (!open) writeRef.current?.focus({ preventScroll: true });
            }}
          >
            Undo
          </button>
        </p>
      )}
    </div>
  );

  return (
    <>
      <section
        id={sectionId}
        aria-labelledby="comments-title"
        className={s.section}
        onMouseEnter={() => onHoverReadout?.("OBSERVATION · COMMENTS FOR ME")}
        onKeyDown={(e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            step(e.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        <CommentStream
          comments={comments}
          index={Math.min(index, count - 1)}
          onIndex={setIndex}
          launchId={launchId}
          isDark={isDark}
          frameRef={frameRef}
          handleRef={streamRef}
          renderNote={renderStreamNote}
        />

        <div className={`voyage-content ${s.content}`}>
          <div className={s.title}>
            <h2 id="comments-title">Comments for Me</h2>
            <p className="gear-scalable-copy">
              Kind words from teammates, friends and visitors. Add yours to the stream.
            </p>
          </div>

          <div ref={frameRef} className={s.frame} />

          <div className={s.actions}>
            <button
              ref={writeRef}
              type="button"
              onClick={() => setOpen("composer")}
              className={`rubber-pill ${s.write}`}
            >
              <PenLine aria-hidden="true" />
              Write a comment
            </button>
            <button
              ref={allRef}
              type="button"
              onClick={() => setOpen("all")}
              className={`rubber-pill ${s.seeAll}`}
            >
              <LayoutGrid aria-hidden="true" />
              See all
            </button>
          </div>

          <div className={s.stepper}>
            <button type="button" aria-label="Newer comment" disabled={index <= 0} onClick={() => step(-1)}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <span aria-hidden="true">
              {Math.min(index, count - 1) + 1} of {count}
            </span>
            <button type="button" aria-label="Older comment" disabled={index >= count - 1} onClick={() => step(1)}>
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
          <p aria-live="polite" className="sr-only">
            {spoken && front ? `Comment ${index + 1} of ${count}, from ${front.author}. ${front.message}` : ""}
          </p>

          {open !== "all" && undo}
        </div>
      </section>

      {open === "composer" && (
        <CommentComposer
          initialDraft={draftRef.current}
          onDraft={onDraftChange}
          onClosed={onComposerClosed}
          onPost={onPostComment}
        />
      )}
      {open === "all" && (
        <AllComments
          comments={comments}
          likesOf={likesOf}
          onClosed={onComposerClosed}
          footer={undo}
          renderNote={renderGridNote}
        />
      )}
    </>
  );
}
