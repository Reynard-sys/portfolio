"use client";

import type { ReactNode } from "react";
import { scrollToSection } from "@/components/portfolio/sakugaHelpers";
import { PageLink } from "./PageLink";
import { CONTACT_HREF } from "./siteNav";
import { useSite } from "./SiteShell";

/** Glides to the contact desk on the landing page, and sails there from anywhere else. */
export function ContactLink({ className, children }: { className?: string; children: ReactNode }) {
  const { gearMode } = useSite();
  return (
    <PageLink href={CONTACT_HREF} className={className} onHere={() => scrollToSection("gl-contact", gearMode)}>
      {children}
    </PageLink>
  );
}
