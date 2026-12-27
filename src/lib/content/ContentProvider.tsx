"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SiteContent } from "./types";

const Content = createContext<SiteContent | null>(null);

export function ContentProvider({ content, children }: { content: SiteContent; children: ReactNode }) {
  return <Content.Provider value={content}>{children}</Content.Provider>;
}

/** What is published right now, read from the database by the (site) layout. */
export function useContent(): SiteContent {
  const content = useContext(Content);
  if (!content) throw new Error("useContent must be used inside ContentProvider");
  return content;
}
