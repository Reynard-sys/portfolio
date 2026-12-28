"use client";

import React from "react";
import { Github, Linkedin, Mail } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { HeroSeaStage } from "@/components/portfolio/HeroSeaStage";
import { useWording } from "@/lib/content/wording";
import { PageLink } from "./PageLink";
import { SiteLogo } from "./SiteMarks";
import { CONTACT_HREF, SITE_PAGES } from "./siteNav";

const COL_HEADING = "font-display text-sm font-extrabold tracking-tight text-ink";
const LINK =
  "inline-flex min-h-8 items-center text-[14.5px] font-medium text-muted transition-colors hover:text-ink";
const ICON_LINK =
  "inline-flex size-9 items-center justify-center rounded-lg text-ink/85 transition-colors hover:bg-surface-alt hover:text-accent";

const HIGHLIGHT_LINKS = [
  { href: "/#gl-projects", label: "Projects" },
  { href: "/#gl-experience", label: "Logbook" },
  { href: "/#gl-arcade", label: "Arcade" },
  { href: CONTACT_HREF, label: "Contact" },
];

/** Editorial footer that dissolves seamlessly into the animated Going Merry Grand Line seascape. */
export const SiteFooter = React.memo(function SiteFooter() {
  const details = useWording("details");
  const { theme } = useTheme();
  const isDark = theme === "blackbeard";
  return (
    <footer className="site-footer-merry relative isolate overflow-hidden border-t-[3px] border-border-ink bg-canvas pb-[var(--tabbar)]">
      {/* Top editorial directory on clean canvas */}
      <div className="relative z-20 mx-auto max-w-[1280px] px-4 pt-12 pb-3 sm:px-6 sm:pt-14 lg:px-8 lg:pr-24 lg:pt-16">
        <div className="flex flex-col justify-between gap-10 lg:flex-row lg:gap-16">
          {/* Left: Brand mark, availability tagline, and social icon row */}
          <div className="max-w-xs">
            <PageLink href="/" className="inline-flex items-center gap-2.5">
              <SiteLogo className="h-9 w-auto shrink-0" />
              <span className="font-display text-lg font-extrabold tracking-tight text-ink">
                {details.fullName}
              </span>
            </PageLink>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {details.availability}. {details.place}.
            </p>
            <div className="mt-4 flex items-center gap-1.5">
              <a
                href={details.github}
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub"
                title="GitHub"
                className={ICON_LINK}
              >
                <Github className="size-[18px]" aria-hidden="true" />
              </a>
              <a
                href={details.linkedin}
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
                title="LinkedIn"
                className={ICON_LINK}
              >
                <Linkedin className="size-[18px]" aria-hidden="true" />
              </a>
              <a
                href={`mailto:${details.email}`}
                aria-label={`Email ${details.email}`}
                title={details.email}
                className={ICON_LINK}
              >
                <Mail className="size-[18px]" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right: Multi-column navigation directory */}
          <div className="grid grid-cols-2 gap-x-10 gap-y-8 sm:grid-cols-[auto_auto_auto] sm:gap-x-12 lg:gap-x-16">
            <div>
              <h2 className={COL_HEADING}>Pages</h2>
              <nav aria-label="Footer pages" className="mt-3 flex flex-col gap-1.5">
                {SITE_PAGES.map(({ href, label }) => (
                  <PageLink key={href} href={href} className={LINK}>
                    {label}
                  </PageLink>
                ))}
              </nav>
            </div>

            <div>
              <h2 className={COL_HEADING}>Explore</h2>
              <nav aria-label="Footer sections" className="mt-3 flex flex-col gap-1.5">
                {HIGHLIGHT_LINKS.map(({ href, label }) => (
                  <PageLink key={href} href={href} className={LINK}>
                    {label}
                  </PageLink>
                ))}
              </nav>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h2 className={COL_HEADING}>Connect</h2>
              <div className="mt-3 flex flex-col gap-1.5">
                <a href={details.github} target="_blank" rel="noreferrer" className={LINK}>
                  GitHub
                </a>
                <a href={details.linkedin} target="_blank" rel="noreferrer" className={LINK}>
                  LinkedIn
                </a>
                <a href={`mailto:${details.email}`} className={`${LINK} sm:whitespace-nowrap`}>
                  {details.email}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Centered copyright resting softly over the sky fade */}
        <p className="mt-10 text-center text-xs font-semibold text-ink/75 sm:mt-12">
          © 2026 {details.fullName}.
        </p>
      </div>

      {/* Bottom panoramic Going Merry seascape (live Hero 3D wave/ship animation over still fallback) */}
      <div
        aria-hidden="true"
        className="site-footer-merry-stage pointer-events-none relative z-10 -mt-3 h-[clamp(240px,31vw,520px)] w-full overflow-hidden sm:-mt-4 lg:-mt-6"
      >
        <HeroSeaStage isDark={isDark} framing="footer" lazy />
      </div>
    </footer>
  );
});
