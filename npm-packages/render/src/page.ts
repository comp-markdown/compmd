// The page layer: the tree's top-level blocks (`blocks.ts`), each rendered once and kept until a change replaces it,
// plus what only the whole tree has: the container breakpoints query, the theme tokens, footnote numbering with the
// list at the end, link definitions, and the inputs from the tree's root. A change is a splice of the blocks, or a
// whole tree; keys follow its edit, and invalid text keeps the last good render (`stable.ts`).
import { scrollToLine } from "./block-lines.ts";
import { Blocks } from "./blocks.ts";
import { LineHeights } from "./code-lines.ts";
import type { FileChanges } from "./file-readers.ts";
import { FontFaces } from "./fonts.ts";
import { diff, editOf, type Edit } from "./keys.ts";
import { setLanguage } from "./language.ts";
import { Layout } from "./layout.ts";
import { linesIn, type Line } from "./lines.ts";
import { modesOf, surfaceOf, type SurfaceOptions } from "./region.ts";
import { printLight } from "./print.ts";
import { Schemes } from "./scheme.ts";
import { elementsIn, sourceIn, type Source } from "./source.ts";
import { breaksDocument, errorsOf, type Change } from "./stable.ts";
import { styleRootOf, Stylesheet } from "./styles.ts";
import type { ExpandedRoot, Splice } from "./tree.ts";

export interface PageOptions extends SurfaceOptions {
  /** The theme: `--compmd-*` custom properties and their values (spec §9.4). */
  tokens?: Record<string, string>;
}

export interface Page {
  /**
   * Renders `tree`, or brings the page up to date with it. Without `change`, the text is unchanged (an input or data
   * changed). With it, keys follow the edit, and invalid text keeps the last good render (`stable.ts`).
   */
  render(tree: ExpandedRoot, change?: Change): void;
  /**
   * Brings the page up to date with `splices`, in order, each of the tree the one before left, as a processor that
   * keeps the document open gives them: only the blocks they replaced render. Keys follow each splice's edit.
   * `change` has the text after them and its diagnostics, for the rules for invalid text; its `edit` isn't read.
   */
  splice(splices: readonly Splice[], change?: Change): void;
  /** Replaces the theme tokens. */
  theme(tokens: Record<string, string>): void;
  /**
   * Reads the page's colour scheme again, after the host switched its own theme: components follow it. It is read at
   * each render too, when the reader's preference changes, and when printing starts and ends.
   */
  scheme(): void;
  /** Reads each component's box's type again, after something around them changed it: those it changed update. */
  restyle(): void;
  destroy(): void;
  /** The document's stylesheet, for regions and components an editor renders inside the page. */
  readonly stylesheet: Stylesheet;
  /**
   * The range of the source that made `node`, a node of the page's DOM (an element or text, in a component's shadow
   * root too): its own expanded node's origin, or that of the nearest one around it that has one, in the current
   * text. What the renderer adds itself (a footnote's ↩) has its parent's range; a component's own DOM, the
   * component's. `undefined` outside the page's blocks, or when the tree has no origins (request them with
   * `origins: true`; spec §12.3).
   *
   * @param node - Where the reader clicked or the selection is: an event's `target`, a selection's `anchorNode`.
   * @returns Lines and columns 1-based, offsets 0-based, columns and offsets in code points.
   *
   * @example
   * root.addEventListener("click", (event) => {
   *   const source = page.sourceOf(event.target as Node);
   *   if (source?.start.offset !== undefined) editor.moveCaret(utf16Offset(text, source.start.offset));
   * });
   */
  sourceOf(node: Node): Source | undefined;
  /**
   * The elements that the source at `offset` drew: those of the innermost node whose range holds it. Where one range
   * ends and the next starts, the next. Several when its node drew several (each iteration of an `each`); of elements
   * drawn inside one another for one range (a `compmd` component's box and its body), the outermost. Empty when nothing
   * the page shows came from there (a definition fence, the frontmatter), or when the tree has no origins.
   *
   * @param offset - A code-point offset in the current text; an editor's UTF-16 offset through `codePointOffset`.
   *
   * @example
   * editor.onCaret((caret) => page.elementsAt(codePointOffset(text, caret))[0]?.scrollIntoView({ block: "nearest" }));
   */
  elementsAt(offset: number): Element[];
  /**
   * Each line of the current text that draws something, in line order from line `from`, with the boxes it shows in,
   * one per visual line it covers, in CSS pixels from the top left corner of the root's content: where its text shows,
   * a code block's line in its `<pre>`, or, for a line with no text of its own (a component's, an image's), the box of
   * what its range drew. Lines that draw nothing (blank lines, frontmatter, a closing line) are left out. Each line is
   * measured when the generator reaches it; `onLayout` says when to ask again.
   *
   * @param from - The first line to give, 1-based; 1 without it.
   *
   * @example
   * for (const { line, rects: [first] } of page.lines(firstShown)) {
   *   if (first.y > root.scrollTop + root.clientHeight) break;   // past what shows: the rest isn't measured
   *   gutter.append(number(line, first.y));
   * }
   */
  lines(from?: number): Generator<Line>;
  /**
   * Makes the code blocks' lines `heights` names at least that tall: by their line in the current text, as `lines`
   * numbers them, in CSS pixels. Only those: an empty map gives every line its own height back. Kept as later renders
   * draw and move the lines, until the next call. A line that isn't a code block's is left as it is. For example, a
   * host that shows a diff's two sides in two pages keeps their lines level, with what `lines` measured of each.
   *
   * @example
   * // line 4 wrapped on the other side, to 45px
   * page.lineHeights(new Map([[4, 45]]));
   */
  lineHeights(heights: ReadonlyMap<number, number>): void;
  /**
   * Scrolls, as little as it takes, to the block that holds `line` of the current text: the last top-level block that
   * starts on it or before it (`data-line`). It marks nothing, unlike `elementsAt` with `reveal`, so a page that follows
   * an editor as the writer types (the preview) scrolls without a flash at every key.
   *
   * @example
   * events.addEventListener("change", ({ data }) => page.scrollToLine(JSON.parse(data).line));
   */
  scrollToLine(line: number): void;
  /**
   * Resolves once the components of the last render and splice have mounted and every drawing they gave
   * `context.busy` has settled, fulfilled or rejected, and its code blocks are highlighted, or after `BUSY_MS` for one that never does; a render after it
   * makes it wait for that one's too. Nothing shows differently meanwhile.
   *
   * @example
   * page.render(tree);
   * await page.drawn();   // a diagram that draws asynchronously has drawn
   */
  drawn(): Promise<void>;
  /**
   * Prints the page as paper shows it (docs/printing.md): in the light scheme, once its components have redrawn for
   * it and settled, then the browser's print. A reader's own ⌘P prints at once, without waiting.
   *
   * @example
   * printButton.onclick = () => page.print();
   */
  print(): Promise<void>;
  /**
   * The reader allowed `origin` (spec §15): each image the page's image source refused for it asks again, and shows
   * when it is given.
   *
   * @example
   * gate.onAllowed((origin) => page.imagesAllowed(origin));
   */
  imagesAllowed(origin: string): void;
  /**
   * Files the page shows changed, as the host learned (an editor's preview, docs/component-files.md, decision 14): each
   * image whose `src` and each use with a file param `changes` names reads it again from its source, showing what it
   * shows until the new file is there. The host forgets what it kept of them first.
   *
   * @example
   * events.addEventListener("files", () => page.filesChanged({ file: (param) => param.url === "./tune.gp", image: () => false }));
   */
  filesChanged(changes: FileChanges): void;
  /**
   * The host shows a read-only view (`on`), or its editing again (docs/component-state.md, decisions 7 and 16): each
   * use with a state file turns to `view`, or back, and its component gets an update with its new `mode`.
   *
   * @example
   * readOnlySwitch.onchange = () => page.readOnly(readOnlySwitch.checked);
   */
  readOnly(on: boolean): void;
  /**
   * The host's writer answers otherwise (`StateFiles.viewReason`): the reader allowed editing someone else's document,
   * or the host's configuration changed. Each use works its mode out again.
   *
   * @example
   * trustButton.onclick = () => { own = true; page.remode(); };
   */
  remode(): void;
}

/**
 * Creates the page in `root`, which it owns: `root` becomes the container breakpoints query, with the theme tokens.
 *
 * @example
 * const page = createPage(document.body, { components: { chart }, onSet: (input, value) => rerender({ [input]: value }) });
 * page.render(tree);                                   // an input changed: same text, same keys
 * page.render(tree, { text, diagnostics, edit });      // a keystroke in an editor
 * page.splice([splice], { text, diagnostics });        // a keystroke, with a document kept open
 * page.elementsAt(42);                                 // what the source at offset 42 drew
 */
export function createPage(root: HTMLElement, options: PageOptions = {}): Page {
  root.classList.add("compmd-page");
  const stylesheet = new Stylesheet(styleRootOf(root));
  const schemes = new Schemes(root);
  const modes = modesOf(root.ownerDocument, options);
  const surface = surfaceOf(root.ownerDocument, stylesheet, schemes, modes, options);
  const blocks = new Blocks(root, surface);
  const fonts = new FontFaces(root, surface.packFile, surface.fonts, surface.resolve);
  /** The fonts of the tree, or of the last splice: the page waits for their rules to be written as it waits to draw. */
  const setFonts = (next: ExpandedRoot["fonts"]) => {
    surface.busy.add(fonts.set(next ?? []));
  };
  const heights = new LineHeights(root);
  const onLayout = options.onLayout?.bind(options);
  const layout = onLayout ? new Layout(root, onLayout) : undefined;
  /** The text the blocks are of, as the last change gave it. */
  let text: string | undefined;
  let rendered = false;
  const show = (change: Change | undefined) => {
    if (change) text = change.text;
    const errors = errorsOf(change);
    // Rule 1: the blocks follow the change, and show when the frontmatter parses again.
    if (rendered && breaksDocument(errors)) return;
    blocks.render(errors, text);
    heights.apply();
    stylesheet.flush();
    surface.pending.run();
    rendered = true;
    layout?.rendered();
  };
  let tokens: string[] = [];
  const theme = (next: Record<string, string>) => {
    for (const name of tokens) root.style.removeProperty(name);
    tokens = Object.keys(next).filter((name) => name.startsWith("--compmd-"));
    for (const name of tokens) root.style.setProperty(name, next[name] ?? "");
  };
  theme(options.tokens ?? {});
  return {
    stylesheet,
    render(tree, change) {
      schemes.read();
      const edit: Edit | undefined = change && text !== undefined && change.text !== text ? diff(text, change.text, change.edit) : undefined;
      setLanguage(root, tree);
      setFonts(tree.fonts);
      blocks.apply({ from: 0, to: blocks.length, nodes: tree.children, lines: 0, offset: 0, ...(tree.inputs ? { inputs: tree.inputs } : {}) }, edit);
      show(change);
    },
    splice(splices, change) {
      schemes.read();
      for (const splice of splices) blocks.apply(splice, splice.edit ? editOf(splice.edit) : undefined);
      const last = splices.at(-1);
      if (last) setFonts(last.fonts);
      show(change);
    },
    theme,
    scheme() {
      schemes.read();
    },
    restyle() {
      schemes.restyle();
    },
    sourceOf: (node) => sourceIn(blocks.placed(), node, root),
    elementsAt: (offset) => elementsIn(blocks.placed(), offset),
    lines: (from) => linesIn(blocks.placed(), root, from),
    lineHeights: (next) => {
      heights.set(next);
    },
    scrollToLine: (line) => {
      scrollToLine(root, line);
    },
    // Mounts run in the render itself, so what is left is what the components said they were drawing.
    drawn: () => surface.busy.idle(),
    // Paper shows the document's own fonts, so a print waits for them too (spec §9.4).
    // A print is `view` for its length (spec §14).
    print: () => printLight(root, schemes, () => surface.busy.idle().then(() => fonts.loaded()), modes),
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
      blocks.destroy();
      fonts.remove();
      stylesheet.remove();
      theme({});
      root.classList.remove("compmd-page", "compmd-container", "compmd-fills");
    },
  };
}
