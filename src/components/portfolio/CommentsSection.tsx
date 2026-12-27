"use client";

import { bold, useWording } from "@/lib/content/wording";
import { ChevronLeft, ChevronRight, LayoutGrid, PenLine } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CommunityRequestError,
  communityErrorMessage,
  fetchPublicComments,
  sendCheer,
  splitCommentsForStream,
} from "@/lib/content/community";
import { AllComments } from "./AllComments";
import { BeforeTheStream, type BeforeTheStreamVariant } from "./BeforeTheStream";
import { CommentComposer, EMPTY_DRAFT } from "./CommentComposer";
import { CommentNote } from "./CommentNote";
import { CommentStream, type CommentStreamHandle } from "./CommentStream";
import { messageSize } from "./commentHelix";
import {
  loadCheeredIds,
  saveCheeredIds,
  type PortfolioComment,
} from "./commentsData";
import s from "./Comments.module.css";

type LoadState = "idle" | "loading" | "ready" | "error";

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
  const words = useWording("comments");
  const [comments, setComments] = useState<PortfolioComment[]>([]);
  const [removedCount, setRemovedCount] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [cheeredIds, setCheeredIds] = useState<Record<string, boolean>>({});
  const cheeredRef = useRef<Record<string, boolean>>({});
  cheeredRef.current = cheeredIds;
  const pendingCheersRef = useRef(new Set<string>());
  const [cheerNotice, setCheerNotice] = useState<string | null>(null);

  const [ownStreamIds, setOwnStreamIds] = useState<string[]>([]);
  const [erupting, setErupting] = useState(false);
  const eruptVariantRef = useRef<BeforeTheStreamVariant>("empty");
  const pendingLaunchIdRef = useRef<string | null>(null);

  const [index, setIndex] = useState(0);
  const [launchId, setLaunchId] = useState<string | null>(null);
  const [open, setOpen] = useState<"composer" | "all" | null>(null);
  const draftRef = useRef(EMPTY_DRAFT);
  const [spoken, setSpoken] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<CommentStreamHandle>(null);
  const writeRef = useRef<HTMLButtonElement>(null);
  const allRef = useRef<HTMLButtonElement>(null);
  const hasRequestedRef = useRef(false);
  const activeFetchRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setCheeredIds(loadCheeredIds());
  }, []);

  const loadComments = useCallback(async () => {
    activeFetchRef.current?.abort();
    const controller = new AbortController();
    activeFetchRef.current = controller;
    setLoadState("loading");
    try {
      const result = await fetchPublicComments(controller.signal);
      if (controller.signal.aborted) return;
      setComments((prev) => {
        // Keep any note the visitor posted in this session if the server read lagged behind
        const seen = new Set(result.comments.map((c) => c.id));
        const localOnly = prev.filter((c) => c.localPreview && !seen.has(c.id));
        return [...localOnly, ...result.comments];
      });
      setRemovedCount(result.removedCount);
      setLoadState("ready");
    } catch {
      if (controller.signal.aborted) return;
      setLoadState("error");
    }
  }, []);

  // Load when the section comes near the screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      if (!hasRequestedRef.current) {
        hasRequestedRef.current = true;
        void loadComments();
      }
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !hasRequestedRef.current) {
          hasRequestedRef.current = true;
          io.disconnect();
          void loadComments();
        }
      },
      { rootMargin: "800px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadComments]);

  useEffect(() => () => activeFetchRef.current?.abort(), []);

  useEffect(() => {
    if (!cheerNotice) return;
    const timer = window.setTimeout(() => setCheerNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [cheerNotice]);

  // Focus goes back to the button that opened the dialog, once the page can take it
  const opened = useRef<typeof open>(null);
  useEffect(() => {
    if (!open && opened.current) {
      (opened.current === "all" ? allRef : writeRef).current?.focus({ preventScroll: true });
    }
    opened.current = open;
  }, [open]);

  const ownStreamSet = useMemo(() => new Set(ownStreamIds), [ownStreamIds]);
  const { stream: streamComments, all: allComments } = useMemo(
    () => splitCommentsForStream(comments, ownStreamSet),
    [comments, ownStreamSet]
  );

  const count = streamComments.length;
  const safeIndex = count > 0 ? Math.min(index, count - 1) : 0;
  const front = streamComments[safeIndex];

  const showingBefore = loadState === "ready" && (erupting || count === 0);
  const showingStream = loadState === "ready" && !erupting && count > 0;
  const beforeVariant: BeforeTheStreamVariant = erupting
    ? eruptVariantRef.current
    : allComments.length === 0
      ? "empty"
      : "waiting";

  const likesOf = useCallback((comment: PortfolioComment) => Math.max(0, comment.cheers), []);

  const toggleCheer = useCallback((id: string) => {
    if (pendingCheersRef.current.has(id)) return;
    pendingCheersRef.current.add(id);
    const nextCheered = !cheeredRef.current[id];
    const delta = nextCheered ? 1 : -1;

    setCheeredIds((was) => {
      const next = { ...was, [id]: nextCheered };
      if (!nextCheered) delete next[id];
      saveCheeredIds(next);
      return next;
    });
    setComments((was) =>
      was.map((comment) =>
        comment.id === id
          ? { ...comment, cheers: Math.max(0, comment.cheers + delta) }
          : comment
      )
    );

    void sendCheer(id, nextCheered)
      .catch((error) => {
        // Roll back the optimistic cheer and localStorage entry on failure
        setCheeredIds((was) => {
          const next = { ...was, [id]: !nextCheered };
          if (nextCheered) delete next[id];
          saveCheeredIds(next);
          return next;
        });
        setComments((was) =>
          was.map((comment) =>
            comment.id === id
              ? { ...comment, cheers: Math.max(0, comment.cheers - delta) }
              : comment
          )
        );
        const code = error instanceof CommunityRequestError ? error.code : "unknown";
        setCheerNotice(communityErrorMessage(code, "cheer"));
      })
      .finally(() => {
        pendingCheersRef.current.delete(id);
      });
  }, []);

  const renderStreamNote = useCallback(
    (comment: PortfolioComment, isFront: boolean, size: { w: number; h: number }) => {
      const isLocalPreview = Boolean(
        (comment.localPreview || ownStreamSet.has(comment.id)) && !comment.featured
      );
      const effectiveHeight = isLocalPreview ? Math.max(180, size.h - 38) : size.h;
      return (
        <CommentNote
          comment={comment}
          cheers={likesOf(comment)}
          cheered={Boolean(cheeredIds[comment.id])}
          onCheer={toggleCheer}
          idle={!isFront}
          localStreamNote={isLocalPreview}
          messageSize={messageSize(comment.message.length, size.w, effectiveHeight)}
        />
      );
    },
    [likesOf, cheeredIds, toggleCheer, ownStreamSet]
  );

  const renderGridNote = useCallback(
    (comment: PortfolioComment) => (
      <CommentNote
        comment={comment}
        cheers={likesOf(comment)}
        cheered={Boolean(cheeredIds[comment.id])}
        onCheer={toggleCheer}
        showUnfeaturedBadge
      />
    ),
    [likesOf, cheeredIds, toggleCheer]
  );

  const onDraftChange = useCallback((next: typeof EMPTY_DRAFT) => {
    draftRef.current = next;
  }, []);

  const onComposerClosed = useCallback(() => setOpen(null), []);

  const handleBeforeAction = useCallback(() => {
    if (beforeVariant === "empty") setOpen("composer");
    else setOpen("all");
  }, [beforeVariant]);

  const handleErupted = useCallback(() => {
    setErupting(false);
    if (pendingLaunchIdRef.current) {
      setLaunchId(pendingLaunchIdRef.current);
      pendingLaunchIdRef.current = null;
    }
    setIndex(0);
  }, []);

  const onPostComment = useCallback(
    (comment: PortfolioComment) => {
      const wasBeforeStream = count === 0;
      const previousAllCount = allComments.length;
      setComments((was) => [comment, ...was.filter((c) => c.id !== comment.id)]);
      setOwnStreamIds((was) => (was.includes(comment.id) ? was : [comment.id, ...was]));
      setLoadState("ready");
      draftRef.current = EMPTY_DRAFT;

      if (wasBeforeStream) {
        eruptVariantRef.current = previousAllCount === 0 ? "empty" : "waiting";
        pendingLaunchIdRef.current = comment.id;
        setErupting(true);
      } else {
        setLaunchId(comment.id);
        setIndex(0);
      }
    },
    [count, allComments.length]
  );

  const step = (dir: 1 | -1) => {
    if (!showingStream || count <= 1) return;
    setSpoken(true);
    streamRef.current?.step(dir);
  };

  const openAll = () => {
    if (!hasRequestedRef.current) {
      hasRequestedRef.current = true;
      void loadComments();
    }
    setOpen("all");
  };

  const statusToast = (
    <div role="status" className={s.toastArea}>
      {cheerNotice && <p className={s.toast}>{cheerNotice}</p>}
    </div>
  );

  return (
    <>
      <section
        ref={sectionRef}
        id={sectionId}
        aria-labelledby="comments-title"
        data-quiet={!showingStream && !showingBefore ? "" : undefined}
        className={s.section}
        onMouseEnter={() => onHoverReadout?.("OBSERVATION · COMMENTS FOR ME")}
        onKeyDown={(e) => {
          if (e.altKey || e.ctrlKey || e.metaKey || open || !showingStream) return;
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            step(e.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        {showingStream && (
          <CommentStream
            comments={streamComments}
            index={safeIndex}
            onIndex={setIndex}
            launchId={launchId}
            isDark={isDark}
            frameRef={frameRef}
            handleRef={streamRef}
            renderNote={renderStreamNote}
          />
        )}

        {showingBefore && (
          <BeforeTheStream
            embedded
            isDark={isDark}
            variant={beforeVariant}
            erupting={erupting}
            onAction={handleBeforeAction}
            onErupted={handleErupted}
          />
        )}

        <div className={`voyage-content ${s.content}`}>
          <div className={s.title}>
            <h2 id="comments-title">{words.heading}</h2>
            <p className="gear-scalable-copy">
              {bold(words.intro)}
            </p>
          </div>

          <div ref={frameRef} className={s.frame}>
            {loadState === "error" && (
              <div role="alert" className={s.loadError}>
                <p>Could not load comments right now.</p>
                <button
                  type="button"
                  onClick={() => {
                    hasRequestedRef.current = true;
                    void loadComments();
                  }}
                  className={`rubber-pill ${s.retry}`}
                >
                  Try again
                </button>
              </div>
            )}
          </div>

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
              onClick={openAll}
              className={`rubber-pill ${s.seeAll}`}
            >
              <LayoutGrid aria-hidden="true" />
              See all
            </button>
          </div>

          {showingStream && (
            <div className={s.stepper}>
              <button
                type="button"
                aria-label="Newer comment"
                disabled={safeIndex <= 0}
                onClick={() => step(-1)}
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <span aria-hidden="true">
                {safeIndex + 1} of {count}
              </span>
              <button
                type="button"
                aria-label="Older comment"
                disabled={safeIndex >= count - 1}
                onClick={() => step(1)}
              >
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          )}

          <p aria-live="polite" className="sr-only">
            {spoken && front
              ? `Comment ${safeIndex + 1} of ${count}, from ${front.author}. ${front.message}`
              : ""}
          </p>

          {open !== "all" && statusToast}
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
          comments={allComments}
          removedCount={removedCount}
          likesOf={likesOf}
          onClosed={onComposerClosed}
          footer={statusToast}
          renderNote={renderGridNote}
        />
      )}
    </>
  );
}
