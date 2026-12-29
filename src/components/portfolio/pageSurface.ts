/** Helpers for scenes that carry the visitor off the page: the buried hall and the lantern sky. */

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The lowest edge of the bars that stay at the top of the page. */
export const headerEdge = () =>
  Math.max(0, ...Array.from(document.querySelectorAll("body header:not(dialog *), [data-page-bar]"), (el) => {
    const r = el.getBoundingClientRect();
    return r.top < 120 ? r.bottom : 0;
  }));

/** What slides away when the ground or the sky goes by: the page and its header. */
export const surface = () =>
  Array.from(document.querySelectorAll<HTMLElement>("#main-content, body header:not(dialog *)"));

/** The bars that float over the page, and the way each one leaves the screen. */
export const pageBars = () => {
  const all = (query: string) => Array.from(document.querySelectorAll<HTMLElement>(query));
  const top = [...all("body header:not(dialog *), [data-scroll-ribbon]"), ...all("[data-page-bar]").filter((el) => el.getBoundingClientRect().top < 120)];
  const foot = all(".site-tabbar").filter((el) => el.offsetHeight > 0);
  const side = all(".powers-dock, .powers-pill");
  const head = headerEdge();
  const tail = Math.max(0, ...foot.map((el) => innerHeight - el.getBoundingClientRect().top));
  return {
    /** Room the bars take at the top and the bottom. */
    head,
    tail,
    /** 0 is in place, 1 is gone. */
    leave(k: number) {
      const at = (x: number, y: number) => (k ? `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)` : "");
      top.forEach((el) => (el.style.transform = at(0, -(head + 8) * k)));
      foot.forEach((el) => (el.style.transform = at(0, (tail + 8) * k)));
      side.forEach((el) => (el.style.translate = k ? `${(140 * k).toFixed(1)}px 0` : ""));
    },
  };
};
