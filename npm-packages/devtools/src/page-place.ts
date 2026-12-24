// Where the reader is in the preview's page. The document is in a shadow root and scrolls in a pane of its own, neither
// of which the browser looks into: a link to a heading (`#tides`) is followed here, and the place the reader left a page
// at is kept in its history entry, so Back returns to it.

/** The id a URL's `hash` names, its percent-encoding undone; `undefined` for none, or one that isn't UTF-8. */
export function idOf(hash: string): string | undefined {
  try {
    return decodeURIComponent(hash.slice(1)) || undefined;
  } catch {
    return undefined;
  }
}

/** The place a history entry keeps, when the page left it one. */
const placeOf = (state: unknown): number | undefined => {
  const place = (state as { compmdPlace?: unknown } | null)?.compmdPlace;
  return typeof place === "number" ? place : undefined;
};

/** How long after its last event a scroll has ended, in milliseconds: browsers limit how often a page writes its history. */
const SCROLL_END = 200;

/** The link `event`, a click, is on. */
const linkOf = (event: Event): HTMLAnchorElement | undefined => event.composedPath().find((node) => node instanceof HTMLAnchorElement);

/**
 * Keeps the reader's place in `pane`, whose document is in `root`, as the browser keeps a page's: `arrive`, once the
 * page has drawn, returns to the place its history entry kept, or goes to the heading its address names. A place is
 * kept once a scroll has ended, and at a click on a link; never as the page is left (`pagehide`), when WebKit's history
 * is at the next entry already, and would keep it there.
 *
 * @example
 * const place = followPlace(pane, container.getRootNode() as ShadowRoot);
 * void view.settled().then(place.arrive);
 * place.stop();
 */
export function followPlace(pane: HTMLElement, root: ShadowRoot | Document): { arrive: () => void; stop: () => void } {
  const toHeading = () => {
    const id = idOf(location.hash);
    if (id !== undefined) root.getElementById(id)?.scrollIntoView({ block: "start" });
  };
  /** Until the page has drawn, what scrolls it isn't the reader. */
  let arrived = false;
  const keep = () => {
    if (arrived) history.replaceState({ ...(history.state as object | null), compmdPlace: pane.scrollTop }, "");
  };
  const arrive = () => {
    arrived = true;
    const place = placeOf(history.state);
    if (place === undefined) toHeading();
    else pane.scrollTop = place;
  };
  const clicked = (event: Event) => {
    const link = linkOf(event);
    if (!link) return;
    keep();
    // To where the address is already: the browser tells no one.
    if (link.hash !== "" && link.href === location.href) toHeading();
  };
  let ended: ReturnType<typeof setTimeout> | undefined;
  const forget = () => {
    clearTimeout(ended);
  };
  const scrolled = () => {
    forget();
    ended = setTimeout(keep, SCROLL_END);
  };
  root.addEventListener("click", clicked);
  pane.addEventListener("scroll", scrolled);
  addEventListener("hashchange", arrive);
  addEventListener("pagehide", forget);
  return {
    arrive,
    stop: () => {
      forget();
      root.removeEventListener("click", clicked);
      pane.removeEventListener("scroll", scrolled);
      removeEventListener("hashchange", arrive);
      removeEventListener("pagehide", forget);
    },
  };
}
