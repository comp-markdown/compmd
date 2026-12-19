// The region layer: any list of expanded nodes rendered into a target and updated in place by key, with
// components through the component layer. A page is the region at the root; an editor can put regions in its widgets.
import { DrawingTracker } from "./busy.ts";
import type { ModeReport } from "./component.ts";
import type { ComponentError, ComponentRecovered, FileOffer, Mount, RenderError } from "./contract.ts";
import { Modes } from "./modes.ts";
import type { StateFiles } from "./state-files.ts";
import type { DestinationKind } from "./destination.ts";
import type { ExpansionHost } from "./expansion-host.ts";
import type { LinkDefinition } from "./document.ts";
import type { FileParam, FileSource } from "./file-params.ts";
import type { FontSource } from "./fonts.ts";
import type { CodeHighlighter } from "./highlight.ts";
import { ownSchemes } from "./html.ts";
import { FileReaders, type FileChanges } from "./file-readers.ts";
import { RefusedImages } from "./refused-images.ts";
import type { ImageSource } from "./images.ts";
import type { KeyOf } from "./keys.ts";
import { Layout } from "./layout.ts";
import { linesIn, type Line } from "./lines.ts";
import { needsContainer } from "./component-views.ts";
import { destroyAll, patch, PendingMounts, type CodeRenderer, type MathRenderer, type Surface, type View } from "./render.ts";
import { Schemes } from "./scheme.ts";
import { ViewIndex, elementsIn, placedOf, sourceIn, type Source } from "./source.ts";
import { styleRootOf, Stylesheet, type ParentLayout } from "./styles.ts";
import type { ExpandedInput, ExpandedNode } from "./tree.ts";

/** What a page or region needs from its caller. All of it is optional. */
export interface SurfaceOptions {
  /** Host-language components by name: a plain component's default export, or what `react()` or `svelte()` made. */
  components?: Record<string, Mount>;
  /**
   * Each example's host-language components (spec §7.8), by its number, then by name: the components an example's
   * nodes name are its own, never the document's.
   */
  examples?: Record<number, Record<string, Mount>>;
  /** A component or an input component changed an input; the caller processes the document again with it. */
  onSet?(input: string, value: unknown): void;
  /** A component or an input component in example `example` changed one of its inputs (spec §7.8). */
  onSetExample?(example: number, input: string, value: unknown): void;
  /**
   * A component shows its fallback: it isn't in `components`, or it threw (W118). Or a region's breakpoints have no
   * container to follow (`no-container`), reported once.
   */
  onError?(error: RenderError): void;
  /** A use that failed draws again, the `use` its error named: what a list of failures shows can go. */
  onRecovered?(recovered: ComponentRecovered): void;
  /** What components get as `host` (spec §7.4). */
  host?: unknown;
  /** Renderers for fenced code blocks by language, such as `mermaid`; others show their source. */
  code?: Record<string, CodeRenderer>;
  /** A renderer for math; without one, math shows its TeX source (spec §2.3). */
  math?: MathRenderer;
  /**
   * Highlights the code blocks that show as code: those no code renderer draws, and a code renderer's fallback. Without
   * it, their text is plain.
   */
  highlight?: CodeHighlighter;
  /** Where a wiki link points; without an answer it shows its label. */
  wikiLink?(target: string): string | undefined;
  /**
   * The URL the host serves a pack's file at, from its place (`@acme/kit@1.4.2/icons/star.svg`): a link or an image
   * from a pack's definition names one (spec §12.3). Without an answer the link shows its text, the image its alt.
   */
  packFile?(place: string): string | undefined;
  /**
   * The URL a relative destination of the document stands for (spec §12.3): every link, image and font file a page
   * shows whose destination has no scheme and isn't a `#` fragment, in Markdown and raw HTML, an example's too, with
   * what it is for (`kind`). A host showing several documents in one page gives each view its own document's base:
   * `(to) => new URL(to, revisionUrl).href`. Without it, destinations stay as written, relative to the page's URL.
   * `images` and `fonts` then get the resolved URL; a pack's file still goes through `packFile`.
   */
  resolve?(destination: string, kind: DestinationKind): string;
  /**
   * The host's own URL schemes, such as `app` for its own pages and files (spec §15): links, wiki links and images, in
   * Markdown and raw HTML, may use them as well as `https:`, `http:` and `mailto:`. A click on such a link is the host's
   * to handle, as a click on any link is; such an image loads as `images` gives it, or from its `src` without it.
   * `javascript`, `vbscript`, `data`, `blob` and `file` can never be named.
   */
  ownSchemes?: readonly string[];
  /**
   * Whether the component `name`'s uses print their fallback (a host component's `print`, spec §7.3): on paper each
   * shows its fallback (spec §4.5) instead of itself; on screen, itself. Asked as each use is drawn.
   */
  printsFallback?(name: string): boolean;
  /** Where images come from, for a page that can't load them itself; without it, each loads from its `src`. */
  images?: ImageSource;
  /** Where the files of the document's own fonts come from (spec §9.4), for a page that can't load them itself; without it, each loads from its URL. */
  fonts?: FontSource;
  /**
   * The reader asks to see the images of `origin`, which `images` refused (spec §15): the button beside a refused
   * image's alt text calls it. The host asks again, and when the origin is allowed tells the page (`imagesAllowed`).
   */
  allowOrigin?(origin: string): void;
  /**
   * Where the files of the uses' `file` and `url` params come from (spec §7.4): a use shows its fallback until each of
   * its own is answered, and with W133 when one can't be had. Without it, a file can't be had, and a page's address is
   * given as written. A refused one's button calls `allowOrigin`; once allowed (`imagesAllowed`), it asks again.
   */
  files?: FileSource;
  /**
   * Offers the reader the file of a use's `file` param, from the component's `open` (spec §7.4): only from a reader's
   * click in its box, which the host checks, and never from the component's copy; saved or viewed as `how` asks, the
   * host's choice without it. Without `openFile`, `open` does nothing.
   */
  openFile?(param: FileParam, how?: FileOffer): void;
  /**
   * What expands a use's box when its component asks (`expand`, spec §7.4), in place of the renderer's own popover over
   * the window the page is in: a sandbox's frame of one use asks the page around it.
   */
  expansion?: ExpansionHost;
  /**
   * Shows the page at `url` in a use's box, from the component's `frame` (spec §7.4), with the features `allow` names:
   * a sandbox's frame of one use asks the page around it, which decides whether the component's pack may frame that
   * address, or asks the reader. Without `openFrame`, `frame` does nothing.
   */
  openFrame?(url: string, allow: readonly string[]): void;
  /**
   * The host's writer of the uses' state files, the files their writable file params name (spec §7.3, §7.4): a use
   * with one is in `edit`, and its component's saves are written, unless the host shows a read-only view, the page
   * prints, `stateFiles` says why not, or the file can't be written (docs/component-state.md, decision 7). Without it,
   * every use is in `view`: a host with no way to write.
   */
  stateFiles?: StateFiles;
  /** Whether the host shows a read-only view at first (decision 7); `Page.readOnly` switches it. Default `false`. */
  readOnly?: boolean;
  /**
   * The page's modes, shared with what else answers its uses' saves (a sandbox's frames), in place of `stateFiles`
   * and `readOnly`: its owner switches them, and the page leaves them as they are when it goes.
   */
  modes?: Modes;
  /**
   * Why a use with a state file is in `view`, or `undefined` once it may edit: at its mount, and each time it changes.
   * For the host's developer tools (decision 14); the component never learns it.
   */
  onMode?(report: ModeReport): void;
  /**
   * What the page or region shows may have moved, so its `lines()` may have: after a render or splice is painted, when
   * its root or a block in it changes size, when fonts finish loading. At most once an animation frame.
   */
  onLayout?(): void;
}

export interface RegionOptions extends SurfaceOptions {
  /** The document's stylesheet, shared with the page around the region; by default the region has its own. */
  stylesheet?: Stylesheet;
  /**
   * Whether the region draws one use the page around it placed, as a frame of its own does: a `render=both` block's
   * code is then the page's, so the region draws its component alone, with no code in its fallback (spec §7.7).
   */
  part?: boolean;
}

/** What a region needs from the document around it. */
export interface RegionContext {
  /** The document's inputs, from the tree's root. */
  inputs?: Record<string, ExpandedInput>;
  /** The level of the last heading before the region (0 for none), for its components' heading level. */
  headingLevel?: number;
  /** The document's footnote numbers. */
  footnotes?: ReadonlyMap<string, number>;
  /** The document's link reference definitions. */
  definitions?: ReadonlyMap<string, LinkDefinition>;
  /** The nodes' keys; without them, nodes match the old views by place. */
  keyOf?: KeyOf;
  /** How the box around the region lays it out (default `block`). */
  parent?: ParentLayout;
}

export interface Region {
  /** Renders `nodes`, or brings what is rendered up to date with them. */
  render(nodes: readonly ExpandedNode[], context?: RegionContext): void;
  /**
   * Reads the colour scheme of `target` again, after the host switched its own theme: components follow it. It is
   * read at each render too, when the reader's preference changes, and when printing starts and ends.
   */
  scheme(): void;
  /** Reads each component's box's type again, after something around them changed it: those it changed update. */
  restyle(): void;
  /**
   * The range of the source that made `node`, a node of the region's DOM: as a page's `sourceOf`, from the origins of
   * the nodes last rendered, as given. A region has no splices, so they are the caller's to keep current.
   */
  sourceOf(node: Node): Source | undefined;
  /** The elements that the source at `offset` drew, a code-point offset: as a page's `elementsAt`. */
  elementsAt(offset: number): Element[];
  /** Each line that draws something and where it shows in `target`: as a page's `lines`. */
  lines(from?: number): Generator<Line>;
  /** Resolves once the components of the last render have mounted and drawn: as a page's `drawn`. */
  drawn(): Promise<void>;
  /** The reader allowed `origin`: the region's images and uses refused for it ask again, as a page's `imagesAllowed`. */
  imagesAllowed(origin: string): void;
  /** Files the region shows changed: its images and uses that read them read them again, as a page's `filesChanged`. */
  filesChanged(changes: FileChanges): void;
  /** The host shows a read-only view (`on`), or its editing again: as a page's `readOnly`. */
  readOnly(on: boolean): void;
  /** The host's writer answers otherwise (`StateFiles.viewReason`): as a page's `remode`. */
  remode(): void;
  destroy(): void;
  readonly stylesheet: Stylesheet;
}

/** The page's modes, from its options: those it is given, or its own, of its host's writer and its read-only view. */
export const modesOf = (document: Document, options: SurfaceOptions): Modes => options.modes ?? new Modes(document.defaultView, options.stateFiles, options.readOnly === true);

/** The parts of a surface every caller shares, from its options. */
export function surfaceOf(document: Document, stylesheet: Stylesheet, schemes: Schemes, modes: Modes, options: SurfaceOptions): Surface {
  return {
    document,
    stylesheet,
    pending: new PendingMounts(),
    schemes,
    modes,
    ...(options.onMode ? { onMode: (report: ModeReport) => options.onMode?.(report) } : {}),
    components: options.components ?? {},
    examples: options.examples ?? {},
    onSet: (input, value) => options.onSet?.(input, value),
    onSetExample: (example, input, value) => options.onSetExample?.(example, input, value),
    ...(options.onError ? { onError: (error: ComponentError) => options.onError?.(error) } : {}),
    ...(options.onRecovered ? { onRecovered: (recovered: ComponentRecovered) => options.onRecovered?.(recovered) } : {}),
    ...(options.host === undefined ? {} : { host: options.host }),
    code: options.code ?? {},
    math: options.math,
    highlight: options.highlight,
    wikiLink: options.wikiLink?.bind(options),
    packFile: options.packFile?.bind(options),
    resolve: options.resolve?.bind(options),
    ownSchemes: ownSchemes(options.ownSchemes ?? []),
    printsFallback: options.printsFallback?.bind(options) ?? (() => false),
    images: options.images,
    fonts: options.fonts?.bind(options),
    allowOrigin: options.allowOrigin?.bind(options),
    files: options.files,
    openFile: options.openFile?.bind(options),
    expansion: options.expansion,
    openFrame: options.openFrame?.bind(options),
    refused: new RefusedImages(),
    readers: new FileReaders(),
    drawn: new ViewIndex(),
    busy: new DrawingTracker(),
  };
}

/** Whether `element`, or an element around it, is a container that breakpoints can query. */
function insideContainer(element: Element): boolean {
  const view = element.ownerDocument.defaultView;
  for (let at: Element | null = element; at; at = at.parentElement) {
    if (at.classList.contains("compmd-page") || at.classList.contains("compmd-container")) return true;
    const type = view?.getComputedStyle(at).containerType;
    if (type && type !== "normal") return true;
  }
  return false;
}

/**
 * Creates a region rendering into `target`, which it owns. Its breakpoints follow the nearest container around it,
 * which the caller provides: inside a page, the page or a box in it; elsewhere, `target` or an element around it with
 * `compmd-container` (or `container-type: inline-size`). Without one, the region reports `no-container` once.
 *
 * @example
 * const region = createRegion(widget, { components, stylesheet: page.stylesheet });
 * region.render(nodes, { inputs: tree.inputs, headingLevel: 2 });
 */
export function createRegion(target: HTMLElement, options: RegionOptions = {}): Region {
  const document = target.ownerDocument;
  const stylesheet = options.stylesheet ?? new Stylesheet(styleRootOf(target));
  const schemes = new Schemes(target);
  const modes = modesOf(document, options);
  const surface = { ...surfaceOf(document, stylesheet, schemes, modes, options), part: options.part === true };
  let views: View[] = [];
  let rendered: readonly ExpandedNode[] = [];
  const placed = () => placedOf(rendered, surface.drawn, target, ({ start, end }) => ({ start, end }));
  const onLayout = options.onLayout?.bind(options);
  const layout = onLayout ? new Layout(target, onLayout) : undefined;
  let checked = false;
  // Checked once the target is in the document: an editor's widget is rendered before it is attached.
  const checkContainer = () => {
    if (checked || !target.isConnected) return;
    checked = true;
    if (!insideContainer(target)) {
      options.onError?.({ reason: "no-container", message: "The region's blocks use breakpoints, but no container is around it to follow." });
    }
  };
  return {
    stylesheet,
    render(nodes, context = {}) {
      schemes.read();
      rendered = nodes;
      views = patch(surface, target, views, nodes, {
        inputs: context.inputs ?? {},
        heading: { level: context.headingLevel ?? 0 },
        footnotes: context.footnotes ?? new Map(),
        ids: "compmd-",
        anchors: "",
        headings: new Set(),
        definitions: context.definitions ?? new Map(),
        keyOf: context.keyOf ?? (() => undefined),
        parent: context.parent ?? "block",
      });
      stylesheet.flush();
      surface.pending.run();
      layout?.rendered();
      if (checked || !needsContainer(nodes)) return;
      if (target.isConnected) checkContainer();
      else document.defaultView?.requestAnimationFrame(checkContainer);
    },
    scheme() {
      schemes.read();
    },
    restyle() {
      schemes.restyle();
    },
    sourceOf: (node) => sourceIn(placed(), node, target),
    elementsAt: (offset) => elementsIn(placed(), offset),
    lines: (from) => linesIn(placed(), target, from),
    drawn: () => surface.busy.idle(),
    imagesAllowed: (origin) => {
      surface.refused.allowed(origin);
    },
    filesChanged: (changes) => {
      surface.readers.changed(changes);
    },
    readOnly: (on) => {
      modes.readOnly(on);
    },
    remode: () => {
      modes.remode();
    },
    destroy() {
      layout?.destroy();
      schemes.destroy();
      if (!options.modes) modes.destroy();
      destroyAll(views);
      views = [];
      rendered = [];
      target.replaceChildren();
      if (!options.stylesheet) stylesheet.remove();
    },
  };
}
