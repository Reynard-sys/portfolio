"use client";

import { useSyncExternalStore } from "react";

const subscribe = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};

/** Where the app is, as parts: `#/content/project/3` is ["content", "project", "3"]. Works offline and with the back button. */
export function useRoute(): string[] {
  const hash = useSyncExternalStore(subscribe, () => location.hash, () => "");
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  return parts.length ? parts : ["today"];
}
export const go = (path: string) => {
  location.hash = `/${path}`;
};
