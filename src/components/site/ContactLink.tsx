"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { scrollToSection } from "@/components/portfolio/sakugaHelpers";
import { CONTACT_HREF } from "./siteNav";
import { useSite } from "./SiteShell";

/** Glides to the contact desk on the landing page, and goes there from anywhere else. */
export function ContactLink({ className, children }: { className?: string; children: ReactNode }) {
  const onLanding = usePathname() === "/";
  const { gearMode } = useSite();
  return (
    <Link
      href={CONTACT_HREF}
      className={className}
      onClick={(event) => {
        if (!onLanding || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        scrollToSection("gl-contact", gearMode);
      }}
    >
      {children}
    </Link>
  );
}
