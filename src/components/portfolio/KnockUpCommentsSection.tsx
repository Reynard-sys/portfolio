"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Heart,
  MessageSquarePlus,
  MessageSquareQuote,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import {
  COMMENT_ACCENT_PALETTE,
  COMMENT_TAG_OPTIONS,
  SEED_PORTFOLIO_COMMENTS,
  loadCheersState,
  loadUserComments,
  saveCheersState,
  saveUserComments,
  type CommentTag,
  type PortfolioComment,
} from "./commentsData";
import { ViewportStageGuard } from "./ViewportStageGuard";
import { KnockUpCommentsStage } from "./KnockUpCommentsStage";
import { RubberScrollReveal } from "./RubberScroll";
import {
  ArmamentShineOverlay,
  ObservationFutureSightOverlay,
} from "./HakiEffects";
import { fireGear5Pop } from "./sakugaHelpers";

export interface KnockUpCommentsSectionProps {
  sectionId?: string;
  isDark: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
  onHoverReadout?: (text: string) => void;
}

const MAX_MESSAGE_LEN = 240;
const MIN_MESSAGE_LEN = 6;

function parseRoleAndHandle(
  author: string,
  roleOrHandleInput: string
): { role: string; handle: string } {
  const cleaned = roleOrHandleInput.trim();
  const slug =
    author
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 14) || "nakama";

  if (!cleaned) {
    return {
      role: "Grand Line Visitor",
      handle: `@${slug}`,
    };
  }

  if (cleaned.startsWith("@")) {
    return {
      role: "Grand Line Visitor",
      handle: cleaned.slice(0, 26),
    };
  }

  // Allow users to write "Designer · @handle" or "Engineer (@handle)"
  const handleMatch = cleaned.match(/@[A-Za-z0-9._-]+/);
  if (handleMatch) {
    const foundHandle = handleMatch[0];
    const strippedRole = cleaned
      .replace(foundHandle, "")
      .replace(/[·|(),-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return {
      role: strippedRole || "Grand Line Visitor",
      handle: foundHandle,
    };
  }

  return {
    role: cleaned.slice(0, 48),
    handle: `@${slug}`,
  };
}

function formatCurrentMonthYear(): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "numeric",
    }).format(new Date());
  } catch {
    return "Just now";
  }
}

export function KnockUpCommentsSection({
  sectionId = "gl-comments",
  isDark,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
  onHoverReadout,
}: KnockUpCommentsSectionProps) {
  // Hydration-safe state: initial render uses seed data only; localStorage hydrates inside useEffect
  const [userComments, setUserComments] = useState<PortfolioComment[]>([]);
  const [cheersState, setCheersState] = useState<{
    extra: Record<string, number>;
    liked: Record<string, boolean>;
  }>({ extra: {}, liked: {} });

  const [composerOpen, setComposerOpen] = useState(false);
  const [latestPostedId, setLatestPostedId] = useState<string | null>(null);

  // Composer form fields
  const [authorName, setAuthorName] = useState("");
  const [roleOrHandle, setRoleOrHandle] = useState("");
  const [tag, setTag] = useState<CommentTag>("Shoutout");
  const [projectMention, setProjectMention] = useState("");
  const [accentIdx, setAccentIdx] = useState(0);
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Hydrate persisted user comments & cheers safely on client mount
  useEffect(() => {
    setUserComments(loadUserComments());
    setCheersState(loadCheersState());
  }, []);

  // Modal Escape key & initial focus
  useEffect(() => {
    if (!composerOpen) return;
    setFormError(null);
    const tid = window.setTimeout(() => nameInputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setComposerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(tid);
      window.removeEventListener("keydown", onKey);
    };
  }, [composerOpen]);

  const allComments = useMemo(
    () => [...userComments, ...SEED_PORTFOLIO_COMMENTS],
    [userComments]
  );

  const getCheersCount = useCallback(
    (comment: PortfolioComment) =>
      Math.max(0, comment.cheers + (cheersState.extra[comment.id] ?? 0)),
    [cheersState.extra]
  );

  const isCheered = useCallback(
    (commentId: string) => Boolean(cheersState.liked[commentId]),
    [cheersState.liked]
  );

  const totalCheers = useMemo(
    () => allComments.reduce((sum, c) => sum + getCheersCount(c), 0),
    [allComments, getCheersCount]
  );

  const handleToggleCheer = useCallback((commentId: string) => {
    setCheersState((prev) => {
      const alreadyLiked = Boolean(prev.liked[commentId]);
      const delta = alreadyLiked ? -1 : 1;
      const next = {
        extra: {
          ...prev.extra,
          [commentId]: (prev.extra[commentId] ?? 0) + delta,
        },
        liked: {
          ...prev.liked,
          [commentId]: !alreadyLiked,
        },
      };
      saveCheersState(next);
      return next;
    });
  }, []);

  const handleDeleteComment = useCallback((commentId: string) => {
    setUserComments((prev) => {
      const next = prev.filter((c) => c.id !== commentId);
      saveUserComments(next);
      return next;
    });
  }, []);

  const handleClearLatestPosted = useCallback(() => {
    setLatestPostedId(null);
  }, []);

  const handleOpenComposer = useCallback((el?: Element | null) => {
    if (el) {
      fireGear5Pop(el, { sfxText: "SIGN THE LOGBOOK!" });
    }
    setComposerOpen(true);
  }, []);

  const handleSubmitComment = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = authorName.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setFormError("Please enter your name (at least 2 characters).");
      return;
    }
    if (trimmedMessage.length < MIN_MESSAGE_LEN) {
      setFormError(
        `Please write a quick note of at least ${MIN_MESSAGE_LEN} characters.`
      );
      return;
    }

    const palette =
      COMMENT_ACCENT_PALETTE[accentIdx] ?? COMMENT_ACCENT_PALETTE[0];
    const { role, handle } = parseRoleAndHandle(trimmedName, roleOrHandle);
    const trimmedProject = projectMention.trim();

    const created: PortfolioComment = {
      id: `cmt-user-${Date.now()}`,
      author: trimmedName.slice(0, 44),
      handle,
      role,
      tag,
      message: trimmedMessage.slice(0, MAX_MESSAGE_LEN),
      dateLabel: formatCurrentMonthYear(),
      ...(trimmedProject ? { projectMention: trimmedProject.slice(0, 40) } : {}),
      accentHex: palette.hex,
      accentSoft: palette.soft,
      cheers: 1,
      isUserPost: true,
    };

    const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
    fireGear5Pop(submitBtn, {
      sfxText: "KNOCK-UP LAUNCH!!",
      withBurst: true,
      withDonut: true,
    });

    setUserComments((prev) => {
      const next = [created, ...prev];
      saveUserComments(next);
      return next;
    });
    setLatestPostedId(created.id);
    setAuthorName("");
    setRoleOrHandle("");
    setProjectMention("");
    setMessage("");
    setFormError(null);
    setComposerOpen(false);
  };

  return (
    <>
      <section
        id={sectionId}
        className="scroll-mt-[84px] border-b-[3px] border-border-ink bg-canvas py-14 sm:py-20"
      >
        <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <RubberScrollReveal direction="up">
            <div className="mb-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              {/* Left: Badge, H2, Subtitle */}
              <div className="max-w-2xl">
                <div
                  onMouseEnter={() =>
                    onHoverReadout?.("GUESTBOOK · KNOCK-UP STREAM NOTES")
                  }
                  className={`relative inline-flex items-center gap-2 overflow-hidden rounded-full border-2 px-3.5 py-1 font-mono text-[11px] font-extrabold tracking-widest uppercase shadow-[3px_3px_0_var(--color-shadow-cel)] ${
                    armamentOn
                      ? "border-[#FDE047] bg-[#160D29] text-[#FDE047]"
                      : "border-border-ink bg-surface text-accent"
                  }`}
                >
                  <MessageSquareQuote className="h-3.5 w-3.5" />
                  <span>CREW VOICES &amp; GUESTBOOK</span>
                </div>

                <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                  Comments for Me
                </h2>

                <p className="gear-scalable-copy mt-2.5 text-sm leading-relaxed font-medium text-muted sm:text-base">
                  Notes from hackathon teammates, collaborators, and builders
                  across the Grand Line—spin the Knock-Up Stream to read or
                  launch your own message into the sky.
                </p>
              </div>

              {/* Right: Live Stats + Prominent Write a Comment CTA */}
              <div
                onMouseEnter={() =>
                  onHoverReadout?.("LAUNCH YOUR NOTE INTO THE 3D STREAM")
                }
                className={`relative flex flex-wrap items-center gap-3 overflow-hidden rounded-2xl border-[2.5px] p-3 shadow-[5px_5px_0_var(--color-shadow-cel)] ${
                  armamentOn
                    ? "border-[#FDE047] bg-[#140B26] text-white"
                    : "border-border-ink bg-surface text-ink"
                }`}
              >
                <ArmamentShineOverlay active={armamentOn} variant="card" />
                <ObservationFutureSightOverlay
                  active={observationOn}
                  burstKey={obsBurstKey}
                />

                <div className="relative z-10 flex items-center gap-2 px-1.5">
                  <div className="rounded-xl border-2 border-border-subtle bg-surface-alt px-3 py-1.5 text-center">
                    <p className="font-mono text-[9.5px] font-extrabold tracking-wider text-muted uppercase">
                      Notes
                    </p>
                    <p className="font-display text-lg leading-tight font-black text-ink tabular-nums">
                      {allComments.length}
                    </p>
                  </div>
                  <div className="rounded-xl border-2 border-border-subtle bg-surface-alt px-3 py-1.5 text-center">
                    <p className="font-mono text-[9.5px] font-extrabold tracking-wider text-muted uppercase">
                      Cheers
                    </p>
                    <p className="inline-flex items-center gap-1 font-display text-lg leading-tight font-black text-ink tabular-nums">
                      <Heart className="h-3.5 w-3.5 fill-amber-500 text-amber-600" />
                      {totalCheers}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleOpenComposer(e.currentTarget)}
                  className="rubber-pill relative z-10 inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-border-ink bg-accent px-4 py-2.5 font-display text-sm font-extrabold text-on-accent shadow-[4px_4px_0_var(--color-shadow-cel)]"
                >
                  <MessageSquarePlus className="h-4 w-4" />
                  <span>Write a Comment</span>
                </button>
              </div>
            </div>
          </RubberScrollReveal>

          {/* Viewport-Gated 3D Grand Line Knock-Up Stream Helix Stage */}
          <ViewportStageGuard
            isDark={isDark}
            label="Knock-Up Stream · Crew Voices & Comments"
            sublabel="Summoning rising notes from the Grand Line..."
            heightClassName="h-[640px] sm:h-[700px] lg:h-[740px]"
            accentHex="#0284C7"
          >
            <KnockUpCommentsStage
              comments={allComments}
              isDark={isDark}
              getCheersCount={getCheersCount}
              isCheered={isCheered}
              onToggleCheer={handleToggleCheer}
              onDeleteComment={handleDeleteComment}
              onOpenComposer={() => handleOpenComposer()}
              latestPostedId={latestPostedId}
              onClearLatestPosted={handleClearLatestPosted}
              onHoverReadout={onHoverReadout}
            />
          </ViewportStageGuard>
        </div>
      </section>

      {/* ====================================================================
          LAUNCH A COMMENT INTO THE KNOCK-UP STREAM MODAL
          ==================================================================== */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Launch a Comment into the Knock-Up Stream"
        >
          <div
            className="fixed inset-0 bg-[var(--color-scrim)]"
            onClick={() => setComposerOpen(false)}
          />

          <div className="animate-g5-boing relative z-10 flex max-h-[90dvh] w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border-[3px] border-border-ink bg-surface shadow-[8px_9px_0_var(--color-shadow-cel)]">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b-[2.5px] border-border-ink bg-surface-alt px-5 py-4 sm:px-6">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-extrabold tracking-widest text-accent uppercase">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>LIVE 3D GUESTBOOK LAUNCH</span>
                </div>
                <h3 className="mt-0.5 font-display text-xl font-extrabold text-ink sm:text-2xl">
                  Launch a Comment into the Knock-Up Stream
                </h3>
                <p className="mt-0.5 text-xs font-medium text-muted">
                  Your note spawns live as a glowing curved 3D card inside the
                  stream and saves locally in your browser.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close comment composer"
                className="rubber-pill grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl border-2 border-border-ink bg-surface text-ink hover:bg-accent hover:text-on-accent"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form
              onSubmit={handleSubmitComment}
              className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6"
            >
              {/* Row 1: Name + Role/Handle */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="knockup-author-name"
                    className="block font-mono text-[11px] font-extrabold tracking-wide text-ink uppercase"
                  >
                    Your Name <span className="text-punch">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    id="knockup-author-name"
                    type="text"
                    required
                    maxLength={44}
                    value={authorName}
                    onChange={(e) => {
                      setAuthorName(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="e.g. Alex Rivera"
                    className="mt-1.5 w-full rounded-xl border-2 border-border-ink bg-surface-alt px-3.5 py-2 text-sm font-semibold text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="knockup-role-handle"
                    className="block font-mono text-[11px] font-extrabold tracking-wide text-ink uppercase"
                  >
                    Role / Company / Handle
                  </label>
                  <input
                    id="knockup-role-handle"
                    type="text"
                    maxLength={54}
                    value={roleOrHandle}
                    onChange={(e) => setRoleOrHandle(e.target.value)}
                    placeholder="Grand Line Visitor · @handle"
                    className="mt-1.5 w-full rounded-xl border-2 border-border-ink bg-surface-alt px-3.5 py-2 text-sm font-semibold text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Tag Selector */}
              <div>
                <span className="block font-mono text-[11px] font-extrabold tracking-wide text-ink uppercase">
                  Note Tag
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {COMMENT_TAG_OPTIONS.map((option) => {
                    const active = tag === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setTag(option)}
                        className={`cursor-pointer rounded-full border-2 px-3 py-1 font-mono text-[11px] font-extrabold transition ${
                          active
                            ? "border-border-ink bg-accent text-on-accent shadow-[2px_2px_0_var(--color-shadow-cel)]"
                            : "border-border-subtle bg-surface-alt text-muted hover:border-border-ink hover:text-ink"
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 3: Optional Project Mention + Accent Swatches */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="knockup-project-mention"
                    className="block font-mono text-[11px] font-extrabold tracking-wide text-ink uppercase"
                  >
                    Project Mention (Optional)
                  </label>
                  <input
                    id="knockup-project-mention"
                    type="text"
                    maxLength={40}
                    value={projectMention}
                    onChange={(e) => setProjectMention(e.target.value)}
                    placeholder="e.g. AccessPulse, SnappyStrip..."
                    className="mt-1.5 w-full rounded-xl border-2 border-border-ink bg-surface-alt px-3.5 py-2 text-sm font-semibold text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block font-mono text-[11px] font-extrabold tracking-wide text-ink uppercase">
                    Card Accent Color
                  </span>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {COMMENT_ACCENT_PALETTE.map((swatch, idx) => {
                      const active = accentIdx === idx;
                      return (
                        <button
                          key={swatch.name}
                          type="button"
                          onClick={() => setAccentIdx(idx)}
                          aria-label={`Select ${swatch.name} accent`}
                          title={swatch.name}
                          className={`h-8 w-8 cursor-pointer rounded-full border-2 transition-transform ${
                            active
                              ? "scale-110 border-border-ink ring-2 ring-[#FDE047] ring-offset-2 ring-offset-surface"
                              : "border-border-ink/60 hover:scale-105"
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Row 4: Message Textarea with Live Counter */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="knockup-comment-message"
                    className="font-mono text-[11px] font-extrabold tracking-wide text-ink uppercase"
                  >
                    Your Comment <span className="text-punch">*</span>
                  </label>
                  <span
                    className={`font-mono text-[11px] font-extrabold tabular-nums ${
                      message.length >= MAX_MESSAGE_LEN
                        ? "text-punch"
                        : "text-muted"
                    }`}
                  >
                    {message.length}/{MAX_MESSAGE_LEN}
                  </span>
                </div>
                <textarea
                  id="knockup-comment-message"
                  rows={4}
                  required
                  minLength={MIN_MESSAGE_LEN}
                  maxLength={MAX_MESSAGE_LEN}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Drop a shoutout, feedback on a project, hackathon memory, or a note for Reynard..."
                  className="mt-1.5 w-full resize-none rounded-xl border-2 border-border-ink bg-surface-alt px-3.5 py-2.5 text-sm leading-relaxed font-medium text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>

              {formError && (
                <p
                  role="alert"
                  className="font-mono text-xs font-extrabold text-[var(--color-feedback-error)]"
                >
                  {formError}
                </p>
              )}

              {/* Footer Submit Row */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border-subtle pt-4">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="cursor-pointer rounded-xl border-2 border-border-subtle bg-surface-alt px-4 py-2 font-mono text-xs font-extrabold text-muted hover:border-border-ink hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    authorName.trim().length < 2 ||
                    message.trim().length < MIN_MESSAGE_LEN
                  }
                  className={`rubber-pill inline-flex items-center gap-2 rounded-xl border-2 border-border-ink px-5 py-2 font-display text-sm font-extrabold transition ${
                    authorName.trim().length < 2 ||
                    message.trim().length < MIN_MESSAGE_LEN
                      ? "cursor-not-allowed bg-surface-alt text-muted opacity-65"
                      : "cursor-pointer bg-accent text-on-accent shadow-[4px_4px_0_var(--color-shadow-cel)]"
                  }`}
                >
                  <Send className="h-4 w-4" />
                  Launch into the Stream!
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
