import { Facebook, Globe, Instagram, Linkedin, Twitter, Youtube, type LucideIcon } from "lucide-react";

const SITES: [RegExp, string, LucideIcon][] = [
  [/(^|\.)(instagram\.com|instagr\.am)$/, "Instagram", Instagram],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "Facebook", Facebook],
  [/(^|\.)(x\.com|twitter\.com)$/, "X", Twitter],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube", Youtube],
  [/(^|\.)linkedin\.com$/, "LinkedIn", Linkedin],
  [/(^|\.)tiktok\.com$/, "TikTok", Globe],
  [/(^|\.)threads\.(net|com)$/, "Threads", Globe],
];

/** Turns pasted addresses into named links. "https://" may be left out; anything that is not an address is skipped. */
export function socialLinks(values: string[] = []): { href: string; name: string; Icon: LucideIcon }[] {
  return values.flatMap((value) => {
    const typed = value.trim();
    if (!typed || /\s/.test(typed)) return [];
    let url: URL;
    try {
      url = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`);
    } catch {
      return [];
    }
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) return [];
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const [, name, Icon] = SITES.find(([site]) => site.test(host)) ?? [null, host, Globe];
    return [{ href: url.href, name, Icon }];
  });
}
