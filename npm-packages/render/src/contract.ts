// The host contract (spec §7.4): how the renderer runs a host-language component, whatever its framework.
import type { FileProblem } from "./file-params.ts";

/** A component's params, validated and typed by the processor. */
export type Params = Record<string, unknown>;

/**
 * One block of a slot: the box the renderer made around it, and, when the block is a component, its name and params.
 * A component still on its way has `pending: true` and no params (spec §7.4): its item shows its fallback until it
 * arrives.
 */
export interface SlotItem {
  element: Element;
  component?: { name: string; params: Params; pending?: true };
}

/** One element of a template slot (spec §7.5), with its rendered template. */
export interface SlotInstance {
  value: unknown;
  items: SlotItem[];
}

/** Each slot's content, by slot name (`default` too). */
export type Slots = Record<string, SlotItem[] | SlotInstance[]>;

/** The invocation's fallback, as plain text and rendered. */
export interface Fallback {
  text: string;
  element: Element;
}

/** A colour scheme a component is shown in. */
export type Scheme = "light" | "dark";

/** How the reader asked for an offered file (spec §7.4, `open`): saved, or shown in the browser's own viewer. */
export type FileOffer = "save" | "view";

/**
 * Whether a component offers its editing and its saves are written (`edit`), or it shows its state without them
 * (`view`), spec §7.4. A use whose component has no writable file param is always `view`.
 */
export type Mode = "edit" | "view";

/**
 * How a component fits a drawing with an aspect ratio of its own in its box (spec §7.4): `contain` (as large as
 * fits), `cover` (the box filled, the rest cropped) or `fill` (stretched); and where it sits, as fractions of the free
 * space before it, from the left (`x`) and from the top (`y`), the box's direction counted in. A component whose
 * content flows ignores it.
 */
export interface Fit {
  mode: "contain" | "cover" | "fill";
  x: 0 | 0.5 | 1;
  y: 0 | 0.5 | 1;
  /**
   * Whether the author sized the box (`width`, `height`, `aspect-ratio` or `fill`, from the use or its fence): without
   * it, a drawing with a natural size keeps it when it is larger than the box, which scrolls it (spec §7.4).
   */
  sized: boolean;
}

/**
 * The type of a component's box (spec §7.4, §9.2), resolved as the box shows it: its font's family, size in pixels,
 * weight and style, its text colour, line height and letter spacing, as CSS's computed values write them. A
 * component that draws with CSS inherits them anyway; one that draws on a canvas, which no CSS reaches, uses these.
 */
export interface TypeStyle {
  family: string;
  size: number;
  weight: string;
  style: string;
  color: string;
  lineHeight: string;
  letterSpacing: string;
}

export interface MountContext {
  params: Params;
  slots: Slots;
  /** Changes the input bound to an `input<…>` param; refused for any other param, and during `update`. */
  set: (param: string, value: unknown) => void;
  fallback: Fallback;
  /** The level the component's top heading should have (spec §7.2). */
  headingLevel: number;
  /** The colour scheme the component is shown in; when it changes, the renderer sets it and calls `update`. */
  scheme: Scheme;
  /** How it fits what it draws in its box (`object-fit`, `object-position`); when it changes, the renderer sets it and calls `update`. */
  fit: Fit;
  /** Its box's type (`font-size`, `color`, …, inherited or its own); when it changes, the renderer sets it and calls `update`. */
  type: TypeStyle;
  /**
   * Its box's language, a BCP 47 tag (the use's `lang`, the document's `md.lang`, or where it is shown; `en` when none
   * says), to write dates, numbers and names in; when it changes, the renderer sets it and calls `update`.
   */
  lang: string;
  /**
   * The component can't draw what it was given, found after `mount` or `update` returned: W118 with `message`, and the
   * fallback in `target` until the next `update`. Not for a resource that may come back.
   */
  fail: (message: string) => void;
  /**
   * The component is still drawing, until `work` settles: a drawing made after `mount` or `update` returned (spec
   * §7.4). A host that waits for its page to settle (to print, in a test) waits for it; nothing shows differently.
   */
  busy: (work: Promise<unknown>) => void;
  /**
   * Offers the reader the file of the `file` param `param` (spec §7.4), as `how` says: `"save"`, a download under its
   * name; `"view"`, opened as a link to it would be, in the browser's viewer for a PDF or an image; without it, as the
   * host chooses. Only from a reader's click in the component's box, and only for a `file` param of this use; any other
   * call is ignored.
   *
   * @example
   * download.addEventListener("click", () => context.open("src", "save"));
   */
  open: (param: string, how?: FileOffer) => void;
  /**
   * Shows the component's box over the whole window (`true`), as the box's `expand` control does, or back in its place
   * (spec §7.4). Only from a reader's click or key press in the box; any other call is ignored. The reader puts it back
   * with Escape or the back gesture too.
   *
   * @example
   * expandButton.addEventListener("click", () => context.expand(!context.expanded));
   */
  expand: (on: boolean) => void;
  /**
   * Whether the box shows over the window: then it has the window's size, nothing scaled; when it changes, the renderer
   * sets it and calls `update`.
   */
  expanded: boolean;
  /**
   * Asks the host to show the page at `url` in the use's box, in a frame of the host's own, in place of what the
   * component draws (spec §7.4): a provider's player. `allow` names the browser features the page may use
   * (`"fullscreen"`, `"encrypted-media"`, …); the host keeps those a player uses, and never `"autoplay"`. The host shows
   * a permissive component's page at once, for an address it lets the component's pack frame, and a strict one's once
   * the reader confirms it.
   *
   * @example
   * context.frame("https://www.youtube-nocookie.com/embed/abc", ["fullscreen"]);
   */
  frame: (url: string, allow?: readonly string[]) => void;
  /**
   * Writes `contents` to the use's state file of the writable file param `param` (spec §7.3, §7.4), fulfilled once it
   * is written. It rejects, writing nothing, when `param` isn't a writable file param of the use, when `mode` is
   * `view`, before a reader's click, touch or key press in the box since `mount`, during `mount` or `update`, when the
   * contents are larger than the host's cap, or when writing fails; and when the mode turns to `view` before it is
   * written. A save of the use's own doesn't come back through `update`.
   *
   * @example
   * excalidraw.onChange(debounce((scene) => context.save("src", new Blob([serialize(scene)])), 500));
   */
  save: (param: string, contents: Blob) => Promise<void>;
  /**
   * `edit` when the component may offer its editing and its saves are written, `view` when it shows its state without
   * them (spec §7.4), never why; when it changes, the renderer sets it and calls `update`.
   */
  mode: Mode;
  /** What the host gives components it trusts; absent otherwise. */
  host?: unknown;
}

export interface MountedComponent {
  update?(params: Params, slots: Slots): void;
  destroy?(): void;
}

/**
 * A component as the renderer runs it: a plain component's default export (the plain binding, spec §7.6), or what
 * `react()` and `svelte()` make of a framework component.
 */
// A plain component that needs no update or destroy returns nothing, as in spec §7.6's examples.
// eslint-disable-next-line @typescript-eslint/no-invalid-void-type
export type Mount = (target: Element, context: MountContext) => MountedComponent | undefined | void;

/**
 * Why a component shows its fallback: it isn't available here; it threw while mounting or updating or called `fail`,
 * with the message as `error` (W118); or a file one of its params names can't be had, `param` with `why` (W133).
 */
export interface ComponentError {
  component: string;
  /** The use that shows its fallback: an id the renderer gives each mounted use, which a later `onRecovered` names. */
  use?: string;
  reason: "missing" | "threw" | "file";
  error?: unknown;
  /** For `file`: the param whose file can't be had. */
  param?: string;
  /** For `file`: why it can't be had. */
  why?: FileProblem;
}

/** A use that failed (`threw`, without giving up for good) draws again: after an update that follows its failure. */
export interface ComponentRecovered {
  component: string;
  use: string;
}

/**
 * A region whose blocks use breakpoints has no container around it to follow, so they never apply: the caller gives
 * it one (a page, or an element with `compmd-container`).
 */
export interface LayoutError {
  reason: "no-container";
  message: string;
}

/** What `onError` reports. */
export type RenderError = ComponentError | LayoutError;
