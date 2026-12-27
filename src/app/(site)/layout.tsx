import type { ReactNode } from "react";
import { SiteShell } from "@/components/site/SiteShell";
import { ContentProvider } from "@/lib/content/ContentProvider";
import { getSiteContent } from "@/lib/content/published";

/** Published edits show up within a minute. */
export const revalidate = 60;

export default async function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <ContentProvider content={await getSiteContent()}>
      <SiteShell>{children}</SiteShell>
    </ContentProvider>
  );
}
