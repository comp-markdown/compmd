// `@compmd/pack/component` (docs/writing-a-pack.md, decision 6): what a component that draws asynchronously would
// otherwise write itself, bundled into its module. A component that draws synchronously writes plain `mount`.

import type { FileOffer, Fit, Mount, MountContext, MountedComponent, Params, Scheme, Slots, TypeStyle } from "@compmd/render";
import { messageOf } from "./message-of.ts";
import { CONTAIN, fitBox } from "./fit.ts";
import { DrawingSheet, parseMarkup } from "./markup.ts";

/** The host contract's types (spec §7.4). */
export type { Fallback, FileOffer, Fit, Mount, MountContext, MountedComponent, Params, Scheme, Slots, TypeStyle } from "@compmd/render";
export { fillBox, fitBox } from "./fit.ts";
export { DrawingSheet } from "./markup.ts";

/** The contract's context, its params typed as the component's signature declares them. */
export interface Context<P> extends Omit<MountContext, "params"> {
  params: P;
}

/** What a component's `mount` returns, its params typed. */
export interface Updates<P> {
  update?(params: P, slots: Slots): void;
  destroy?(): void;
}

/**
 * A component written as plain `mount` (spec §7.6), its params typed: `P` is what its signature declares, which the
 * processor has checked before the component sees them.
 *
 * @example
 * export default component<{ value: string }>((target, { params }) => {
 *   target.textContent = params.value;
 *   return { update: (next) => { target.textContent = next.value; } };
 * });
 */
// A mount that needs no update or destroy returns nothing, as the plain binding allows.
// eslint-disable-next-line @typescript-eslint/no-invalid-void-type
export function component<P = Params>(mount: (target: Element, context: Context<P>) => Updates<P> | undefined | void): Mount {
  return mount as unknown as Mount;
}

/** What a drawing is made with besides its params. */
export interface DrawContext {
  /** The colour scheme the component is shown in (spec §7.4). */
  scheme: Scheme;
  /** How the drawing sits in the box (spec §7.4): `draw` fits an SVG, an `img` or a `canvas` by it, so most draws ignore it. */
  fit: Fit;
  /** The use's fallback as text (spec §7.4), for a drawing that shows it, as a caption; a `role` labels it already. */
  fallback: string;
  /** The box's type (spec §7.4), for a drawing whose text a library sets itself; absent from a renderer before it. */
  type?: TypeStyle;
  /** The box's language (spec §7.4), a BCP 47 tag, to write dates and numbers in; absent from a renderer before it. */
  lang?: string;
  /**
   * Offers the reader the file of a `file` param (spec §7.4), from a button the reader clicks: `"save"` downloads it,
   * `"view"` opens it in the browser's viewer, the host's choice without `how`. Absent from a renderer before it.
   */
  open?: (param: string, how?: FileOffer) => void;
  /**
   * Shows the box over the whole window, or back in its place (spec §7.4), from a button the reader clicks. Absent from
   * a renderer before it.
   */
  expand?: (on: boolean) => void;
  /** Whether the box shows over the window as this draw runs: then it has the window's size, nothing scaled. */
  expanded?: boolean;
  /**
   * Calls `listener` each time the box goes over the window or back, until a newer draw overtakes this one. The drawing
   * isn't drawn again for it, so what the reader is doing in it (the focus, a scroll) stays: it lays itself out anew.
   */
  onExpanded?: (listener: (expanded: boolean) => void) => void;
  /** Aborted when a newer draw overtakes this one, or the component goes. */
  signal: AbortSignal;
}

/** What a draw gives: an element, or SVG or HTML as text. */
export type Drawing = Element | string;

export interface DrawOptions {
  /** The drawing's role, `img` for a diagram: the drawing gets it, with the fallback's text as its label. */
  role?: string;
  /**
   * Draws one at a time, for a library with one global configuration, as Mermaid has: each draw waits for the one
   * before, so two components' themes never mix. One queue per frame, which loads the module once.
   */
  oneAtATime?: boolean;
}

/** Where `@compmd/pack/testing` finds a component's draws, to wait for them. */
export const SETTLED = Symbol.for("compmd.pack.settled");

/** A mounted component `draw` made: its draws can be waited for. */
export interface MountedDrawing extends MountedComponent {
  [SETTLED](): Promise<void>;
}

/** The draws waiting to run, for `oneAtATime`. */
let queue: Promise<unknown> = Promise.resolve();


/**
 * A component that draws with `render`, which may take its time: the newest params win, a draw that a newer one
 * overtakes is dropped, the drawing replaces the last one only once it is ready, and a draw that throws calls
 * `context.fail` with its message (spec §7.4), so the fallback shows until the next update. `render` runs again
 * when the scheme, the fit, the box's type or its language changes; when the box goes over the window or back, the
 * drawing is told instead (`onExpanded`). A drawing that is one SVG, `img` or `canvas` is fitted in the box by the box's
 * `fit` (`fitBox`); anything else flows in it.
 *
 * @example
 * export default draw<{ code: string }>(async ({ code }, { scheme }) => (await library.render(code, { dark: scheme === "dark" })).svg, { role: "img" });
 */
// `P` types the params `render` destructures, as the component's signature declares them.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
export function draw<P = Params>(render: (params: P, context: DrawContext) => Drawing | Promise<Drawing>, options: DrawOptions = {}): Mount {
  return (target, context): MountedDrawing => {
    const drawing = target.ownerDocument.createElement("div");
    // The box's size, so a drawing fitted in it has the box's inside to fit; it scrolls a drawing that keeps a natural
    // size larger than the box (`fitBox`, `fit.sized`).
    drawing.style.cssText = "width: 100%; height: 100%; min-width: 0; overflow-x: auto;";
    if (options.role !== undefined) drawing.setAttribute("role", options.role);
    // A renderer before `fit` has none: as large as fits, centred.
    const fitNow = () => (context as Partial<MountContext>).fit ?? CONTAIN;
    let current: AbortController | undefined;
    let settled: Promise<void> = Promise.resolve();
    const sheet = new DrawingSheet(target);
    /** Whether the box was over the window at the last update, which a renderer before `expand` never says. */
    let expanded = (context as Partial<MountContext>).expanded;
    /** What the newest draw follows the box's expansion with (`onExpanded`). */
    let followers: ((expanded: boolean) => void)[] = [];
    /** The expansion as the newest draw is told it: `expand`, `expanded` and `onExpanded`. */
    const expansionOf = (signal: AbortSignal): Partial<DrawContext> => {
      const { expand } = context as Partial<MountContext>;
      if (!expand) return {};
      const onExpanded = (follower: (expanded: boolean) => void) => {
        if (!signal.aborted) followers.push(follower);
      };
      return { expand, expanded: expanded === true, onExpanded };
    };
    const run = (params: Params) => {
      current?.abort();
      const own = new AbortController();
      current = own;
      followers = [];
      const job = async () => {
        // A draw waiting its turn may be overtaken before it starts.
        own.signal.throwIfAborted();
        const { type, lang, open } = context as Partial<MountContext>;
        const drawn = await render(params as P, { scheme: context.scheme, fit: fitNow(), fallback: context.fallback.text, ...(type ? { type } : {}), ...(lang ? { lang } : {}), ...(open ? { open } : {}), ...expansionOf(own.signal), signal: own.signal });
        if (own.signal.aborted) return;
        if (options.role !== undefined) drawing.setAttribute("aria-label", context.fallback.text);
        if (typeof drawn === "string") {
          // Parsed inert, so a page that refuses inline styles still has the drawing's.
          const { nodes, css } = parseMarkup(drawn, target.ownerDocument);
          drawing.replaceChildren(nodes);
          sheet.replace(css, drawing);
        } else {
          drawing.replaceChildren(drawn);
          sheet.drop();
        }
        if (drawing.children.length === 1 && drawing.firstElementChild) fitBox(drawing.firstElementChild, fitNow());
        // After a failure, the box was the renderer's: the drawing goes back into it.
        if (drawing.parentNode !== target) target.replaceChildren(drawing);
      };
      const attempt = options.oneAtATime ? queue.then(job) : job();
      if (options.oneAtATime) queue = attempt.catch(() => undefined);
      settled = attempt.catch((error: unknown) => {
        if (!own.signal.aborted) context.fail(messageOf(error));
      });
      // The page waits for the drawing when it waits to settle (spec §7.4), until it shows or is overtaken: an
      // overtaken draw will never show. A renderer before `busy` has none.
      const done = new Promise<void>((resolve) => {
        own.signal.addEventListener(
          "abort",
          () => {
            resolve();
          },
          { once: true },
        );
        void settled.then(resolve);
      });
      (context as Partial<MountContext>).busy?.(done);
    };
    run(context.params);
    return {
      update: (params) => {
        // The renderer updates for the box going over the window or back alone (spec §7.4): the drawing follows it.
        const now = (context as Partial<MountContext>).expanded;
        if (now !== expanded) {
          expanded = now;
          for (const follower of followers) follower(now === true);
          return;
        }
        run(params);
      },
      destroy: () => {
        current?.abort();
        sheet.drop();
        target.replaceChildren();
      },
      [SETTLED]: () => settled,
    };
  };
}
