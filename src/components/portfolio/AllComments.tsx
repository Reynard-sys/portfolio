"use client";

import { Search, X } from "lucide-react";
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { newestFirst, searchComments, type PortfolioComment } from "./commentsData";
import { useModal } from "./useModal";
import s from "./Comments.module.css";

const PAGE = 24;
type Sort = "newest" | "liked";

const CommentGridItem = memo(function CommentGridItem({
  comment,
  renderNote,
}: {
  comment: PortfolioComment;
  renderNote: (comment: PortfolioComment) => ReactNode;
}) {
  return <li>{renderNote(comment)}</li>;
});

/** Every comment on one searchable page. Notes are added as the reader scrolls. */
export const AllComments = memo(function AllComments({
  comments,
  removedCount = 0,
  likesOf,
  renderNote,
  footer,
  onClosed,
}: {
  comments: PortfolioComment[];
  removedCount?: number;
  likesOf: (comment: PortfolioComment) => number;
  renderNote: (comment: PortfolioComment) => ReactNode;
  footer?: ReactNode;
  onClosed: () => void;
}) {
  const { dialogRef, close, dialogProps } = useModal(onClosed);
  const scrollRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [limit, setLimit] = useState(PAGE);
  const wanted = useDeferredValue(query);

  const found = useMemo(() => {
    const list = newestFirst(searchComments(comments, wanted));
    return sort === "liked" ? list.sort((a, b) => likesOf(b) - likesOf(a)) : list;
    // Liking a note must not make it jump away, so likes are read once per sort
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comments, wanted, sort]);

  useEffect(() => {
    setLimit(PAGE);
    scrollRef.current?.scrollTo(0, 0);
  }, [wanted, sort]);

  const more = limit < found.length;
  useEffect(() => {
    const mark = moreRef.current;
    if (!mark || !more) return;
    const io = new IntersectionObserver(
      (entries) => entries.at(-1)?.isIntersecting && setLimit((n) => n + PAGE),
      { root: scrollRef.current, rootMargin: "800px 0px" }
    );
    io.observe(mark);
    return () => io.disconnect();
  }, [more, limit]);

  const removedSuffix = removedCount > 0 ? ` · ${removedCount} removed` : "";

  return (
    <dialog ref={dialogRef} aria-labelledby="all-comments-title" className={s.all} {...dialogProps}>
      <header className={s.allHead}>
        <h2 id="all-comments-title">All comments</h2>
        <button type="button" onClick={close} aria-label="Close all comments" className={s.square}>
          <X aria-hidden="true" />
        </button>
        <label className={s.search}>
          <Search aria-hidden="true" />
          <span className="sr-only">Search comments</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search names, projects or words"
            enterKeyHint="search"
            autoComplete="off"
          />
        </label>
        <div role="group" aria-label="Sort comments" className={s.sort}>
          {(["newest", "liked"] as const).map((kind) => (
            <button key={kind} type="button" aria-pressed={sort === kind} onClick={() => setSort(kind)}>
              {kind === "newest" ? "Newest" : "Most liked"}
            </button>
          ))}
        </div>
      </header>
      <div ref={scrollRef} className={s.allScroll}>
        <p role="status" className={s.found}>
          {wanted.trim()
            ? found.length
              ? `${found.length} ${found.length === 1 ? "match" : "matches"}${removedSuffix}`
              : `Nothing matches “${wanted.trim()}”. Try a name or a project.${removedSuffix}`
            : `${found.length} ${found.length === 1 ? "comment" : "comments"}${removedSuffix}`}
        </p>
        <ul className={s.grid}>
          {found.slice(0, limit).map((comment) => (
            <CommentGridItem key={comment.id} comment={comment} renderNote={renderNote} />
          ))}
        </ul>
        <div ref={moreRef} />
      </div>
      {footer}
    </dialog>
  );
});
