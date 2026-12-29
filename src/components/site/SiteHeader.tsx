"use client";

import { usePagePath } from "./usePagePath";
import React, { type ReactNode } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { DevilFruitThemeSwitch } from "@/components/DevilFruitThemeSwitch";
import { SiteLogo } from "./SiteMarks";
import { scrollToSection } from "@/components/portfolio/sakugaHelpers";
import type { AudioPlaybackState } from "@/lib/siteAudio";
import { ContactLink } from "./ContactLink";
import { PageLink } from "./PageLink";
import { SITE_PAGES } from "./siteNav";
import { useSite } from "./SiteShell";

/** Phones navigate with the tab bar, so below 640px this holds only the name and controls. */
export const SiteHeader = React.memo(function SiteHeader({
  soundOn,
  audioState,
  onToggleSound,
  powers,
}: {
  soundOn: boolean;
  audioState: AudioPlaybackState;
  onToggleSound: () => void;
  powers: ReactNode;
}) {
  const pathname = usePagePath();
  const { gearMode } = useSite();
  const audible = soundOn && audioState !== "waiting-gesture";

  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-border-ink bg-canvas">
      <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-2 px-3 min-[380px]:gap-3 min-[380px]:px-4 sm:px-6 lg:px-8">
        <PageLink
          href="/"
          aria-label="Reynard Rabanal, home"
          onHere={() => scrollToSection("gl-top", gearMode)}
          className="tap flex min-h-11 shrink-0 items-center gap-2 min-[380px]:gap-2.5"
        >
          <SiteLogo className="h-11 w-auto shrink-0" />
          <span className="hidden font-wanted text-[17px] leading-[1.08] font-normal tracking-[0.02em] text-ink min-[350px]:inline sm:hidden lg:inline xl:text-[21px]">
            Reynard <br className="xl:hidden" />
            Rabanal
          </span>
        </PageLink>

        <nav aria-label="Main" className="hidden items-center sm:flex lg:gap-1.5">
          {SITE_PAGES.map(({ href, label, inside }) => (
            <PageLink
              key={href}
              href={href}
              title={inside}
              aria-current={pathname === href ? "page" : undefined}
              className="site-nav-link relative flex min-h-11 items-center px-2 font-wanted text-[17px] font-normal tracking-[0.02em] text-ink hover:text-accent aria-[current]:text-accent md:px-3 lg:text-[19px]"
            >
              {label}
            </PageLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 min-[380px]:gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={audible}
            aria-label="Music"
            title={audible ? "Mute music" : "Play music"}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border-2 border-border-ink bg-surface text-ink hover:bg-surface-alt sm:max-md:hidden"
          >
            {soundOn ? (
              <Volume2 className={`size-[18px] ${audible ? "text-accent" : "text-muted"}`} />
            ) : (
              <VolumeX className="size-[18px] text-muted" />
            )}
          </button>
          {powers}
          <DevilFruitThemeSwitch className="h-11 shrink-0" />
          <ContactLink className="rubber-pill hidden min-h-11 items-center rounded-xl border-[2.5px] border-border-ink bg-accent px-4 font-wanted text-[17px] font-normal tracking-[0.02em] text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)] lg:inline-flex">
            Contact
          </ContactLink>
        </div>
      </div>
    </header>
  );
});
