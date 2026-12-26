"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { PageLink } from "./PageLink";
import { SITE_PAGES } from "./siteNav";

/** Phone navigation: every page one thumb tap away. Its height is --tabbar in globals.css. */
export const SiteTabBar = React.memo(function SiteTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="site-tabbar fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-border-ink bg-canvas sm:hidden"
    >
      <ul className="grid h-[61px] grid-cols-4">
        {SITE_PAGES.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <PageLink
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className="group flex h-full flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted aria-[current]:font-bold aria-[current]:text-accent"
            >
              <span className="grid h-7 w-12 place-items-center rounded-full transition-[color,background-color,transform] duration-150 group-active:scale-90 group-aria-[current]:bg-accent group-aria-[current]:text-on-accent">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              {label}
            </PageLink>
          </li>
        ))}
      </ul>
    </nav>
  );
});
