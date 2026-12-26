"use client";

import React from "react";
import { PORTFOLIO_NOW_STATUS } from "@/components/portfolio/portfolioData";
import { PageLink } from "./PageLink";
import { SITE_PAGES } from "./siteNav";

const LINK = "inline-flex min-h-11 min-w-11 items-center text-[15px] font-semibold text-ink hover:text-accent";

/** Every page and every way to get in touch. */
export const SiteFooter = React.memo(function SiteFooter() {
  return (
    <footer className="border-t-[3px] border-border-ink bg-canvas pb-[var(--tabbar)]">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-x-10 gap-y-4 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <p className="text-[15px] text-muted">
          <span className="font-display text-lg font-extrabold text-ink">Reynard John B. Rabanal</span>
          <br />
          {PORTFOLIO_NOW_STATUS.availability}. Manila, Philippines.
        </p>
        <div className="flex flex-col gap-x-10 sm:flex-row sm:flex-wrap">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5">
            {SITE_PAGES.map(({ href, label }) => (
              <PageLink key={href} href={href} className={LINK}>
                {label}
              </PageLink>
            ))}
          </nav>
          <div className="flex flex-wrap gap-x-5">
            <a href={PORTFOLIO_NOW_STATUS.github} target="_blank" rel="noreferrer" className={LINK}>
              GitHub
            </a>
            <a href={PORTFOLIO_NOW_STATUS.linkedin} target="_blank" rel="noreferrer" className={LINK}>
              LinkedIn
            </a>
            <a href={`mailto:${PORTFOLIO_NOW_STATUS.email}`} className={LINK}>
              {PORTFOLIO_NOW_STATUS.email}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
});
