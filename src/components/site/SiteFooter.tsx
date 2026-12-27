"use client";

import React from "react";
import { useWording } from "@/lib/content/wording";
import { PageLink } from "./PageLink";
import { SITE_PAGES } from "./siteNav";

const LINK = "inline-flex min-h-11 min-w-11 items-center text-[15px] font-semibold text-ink hover:text-accent";

/** Every page and every way to get in touch. */
export const SiteFooter = React.memo(function SiteFooter() {
  const details = useWording("details");
  return (
    <footer className="border-t-[3px] border-border-ink bg-canvas pb-[var(--tabbar)]">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-x-10 gap-y-4 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-center gap-3.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/player-one/skull.webp"
            alt=""
            width={176}
            height={194}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="h-14 w-auto shrink-0"
          />
          <p className="text-[15px] text-muted">
            <span className="font-display text-lg font-extrabold text-ink">{details.fullName}</span>
            <br />
            {details.availability}. {details.place}.
          </p>
        </div>
        <div className="flex flex-col gap-x-10 sm:flex-row sm:flex-wrap">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5">
            {SITE_PAGES.map(({ href, label }) => (
              <PageLink key={href} href={href} className={LINK}>
                {label}
              </PageLink>
            ))}
          </nav>
          <div className="flex flex-wrap gap-x-5">
            <a href={details.github} target="_blank" rel="noreferrer" className={LINK}>
              GitHub
            </a>
            <a href={details.linkedin} target="_blank" rel="noreferrer" className={LINK}>
              LinkedIn
            </a>
            <a href={`mailto:${details.email}`} className={LINK}>
              {details.email}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
});
