"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";
import { prepareVoyage } from "./SeaCrossing";
import { SITE_PAGES } from "./siteNav";
import { useSite } from "./SiteShell";

/**
 * A link to one of the four pages, or a section of one. It sails there on the Going Merry,
 * who stays at sea until that page's scenes have drawn. `onHere` runs when already on the page.
 */
export function PageLink({ href, onHere, ...rest }: Omit<ComponentProps<typeof Link>, "href" | "onClick"> & { href: string; onHere?: () => void }) {
  const pathname = usePathname();
  const { setSail } = useSite();
  const page = SITE_PAGES.find((p) => p.href === href.split("#")[0]);
  const here = page?.href === pathname;

  const onClick = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (here) {
      if (!onHere) return;
      event.preventDefault();
      onHere();
      return;
    }
    if (!page || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    setSail(page, href);
  };

  return <Link {...rest} href={href} onClick={onClick} onPointerDown={here ? undefined : prepareVoyage} />;
}
