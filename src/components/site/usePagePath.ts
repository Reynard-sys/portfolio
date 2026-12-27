"use client";

import { usePathname } from "next/navigation";

/** The page's address. Vercel rebuilds the home page as "/index", which the browser knows as "/". */
export function usePagePath(): string {
  const path = usePathname();
  return path === "/index" ? "/" : path;
}
