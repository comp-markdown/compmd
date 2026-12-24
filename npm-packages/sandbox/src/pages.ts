// Where a view's page renders (docs/running-components-in-the-sandbox.md, Q1, Q7): in the host's page, with the
// runtime's components, or in one strict frame, which renders it through `@compmd/render`'s frame protocol.

import { applySplices, createPage, fallbackMessage, reveal, type Change, type ExpandedRoot, type Line, type Page, type Splice } from "@compmd/render";
import { connectFrame, type FrameConnection } from "@compmd/render/frame";
import type { DocumentFolder } from "./document-folder.ts";
import { frameAsks } from "./frame-asks.ts";
import { FrameSaves } from "./frame-saves.ts";
import { followLoads, sandboxedFrame } from "./frame-loads.ts";
import { frameUrl } from "./frame-url.ts";
import { packFileOf } from "./found.ts";
import { forSent, sentBlocks } from "./frames-highlight.ts";
import { framesMath } from "./from-frames.ts";
import type { HostRuntime } from "./host/runtime.ts";
import { hostFonts, hostImages, PageImages } from "./images.ts";
import { codeFor } from "./mounts.ts";
import { PageInputs } from "./page-inputs.ts";
import type { Observer } from "./observer.ts";
import { diagnosticOf, fileKeyOf, fileParamOfKey, HELLO, SANDBOX_VERSION, type ErrorReason, type Scheme } from "./protocol/messages.ts";
import { connectChild, failureText, type ChildEnd, type ChildFailure } from "./protocol/parent-end.ts";
import { readerClickIn } from "./reader-click-in.ts";
import { sentFiles } from "./sent-files.ts";
import { urlIn } from "./url-in.ts";
import type { FoundOptions, ViewEvents, ViewSpliceOptions } from "./sandbox.ts";

/** The `error` event for `component`, with its diagnostic, and its use when it has one. */
export const errorEvent = (component: string, reason: ErrorReason, message: string, use?: string): ViewEvents["error"] => {
  const code = diagnosticOf(reason);
  return { component, reason, ...(code ? { code } : {}), message, ...(use === undefined ? {} : { use }) };
};

/** Where a view's page renders: what each mode does with trees, code and the theme. */
export interface PageEnd {
  render(tree: ExpandedRoot, change?: Change): void;
  splice(splices: readonly (Splice | string)[], change?: Change, options?: ViewSpliceOptions): void;
  /** The runtime's code changed. */
  code(): void;
  theme(tokens: Record<string, string>): void;
  styles(urls: readonly string[]): void;
  /** The page's colour scheme, for the page's own frame. */
  scheme(scheme: Scheme): void;
  /** The host switched its own theme: a page in the host's page reads its scheme again, for its trusted components. */
  reread(): void;
  reveal(offset: number): void;
  /** Scrolls to the block that holds `line`, without marking it, as `@compmd/render`'s `Page.scrollToLine`. */
  scrollToLine(line: number): void;
  rectsAt(offset: number): Promise<DOMRect[]>;
  /** Reports the source of what the reader clicks, as `pointed`, from now on. */
  point(): void;
  /** Each line's place, from the container's content's top left corner: at once in the host's page, from a frame later. */
  lines(from?: number): Iterable<Line> | AsyncIterable<Line>;
  /** Sizes code blocks' lines by their line in the text, as `@compmd/render`'s `Page.lineHeights`. */
  lineHeights(heights: ReadonlyMap<number, number>): void;
  /** What renders in the host's page has drawn: its components mounted, their `busy` drawings settled. */
  drawn(): Promise<void>;
  /** The frames the host's page made for the page, each of which says when it has settled. */
  frames(): Iterable<{ settled(): Promise<void> }>;
  destroy(): void;
}

/** Tells the view's listeners of an event. */
export type Emit = <T extends keyof ViewEvents>(type: T, event: ViewEvents[T]) => void;

/** Host mode: the page in the host's page, with the runtime's components. */
export function hostPage(container: HTMLElement, runtime: HostRuntime, options: FoundOptions, folder: DocumentFolder, observer: Observer, emit: Emit): PageEnd {
  const packs = options.packs === undefined ? undefined : { at: options.packs, files: options.packFiles };
  const resolve = folder.resolver;
  const page: Page = createPage(container, {
    components: runtime.mounts,
    examples: runtime.examples,
    // The frames' own Temml, from its file, so math looks the same in both modes, and the app ships one copy of it;
    // code as the runtime highlights it for every frame too.
    math: framesMath(options.base),
    highlight: runtime.highlight,
    ownSchemes: runtime.schemes,
    // A pack's own files, which its definitions link to and show (spec §12.3), where the bundle serves the pack.
    ...(options.packs === undefined ? {} : { packFile: packFileOf(options.packs) }),
    printsFallback: (name) => runtime.printsFallback(name),
    // The document's relative destinations as the host resolves them, for this view's document.
    ...(resolve === undefined ? {} : { resolve }),
    ...(folder.wikiLink === undefined ? {} : { wikiLink: folder.wikiLink }),
    // Images of the host's own schemes from the host's files; remote ones once the reader allows their origin (spec §15).
    images: hostImages(runtime.schemes, options.ownImages, runtime.gate, packs, folder),
    // The document's own fonts as the page loads them, a registry pack's the host holds from its file (spec §9.4).
    fonts: hostFonts(packs, folder),
    allowOrigin: (origin) => void runtime.gate.allow(origin),
    // The uses' files as images come, under the same gate; a trusted component's `open` after a reader's click (spec §7.4).
    files: (param, component) => runtime.answer(param, component),
    openFile: (param, how) => {
      runtime.offer(param, how);
    },
    // The trusted components in this page get `host` as the runtime gives it; framed ones get theirs from their frame.
    ...(runtime.host ? { host: runtime.host } : {}),
    // The document's modes, which the runtime's frames share: one read-only view, one print, one writer.
    modes: runtime.modes,
    onMode: ({ component, use, reason }) => {
      observer.mode(component, reason, use);
    },
    onSet: (input, value) => {
      emit("set", { input, value });
    },
    onSetExample: (example, input, value) => {
      emit("exampleSet", { example, input, value });
    },
    onError: (error) => {
      if (!("component" in error)) return;
      const message = fallbackMessage(error);
      observer.fallback(error.component, error.reason, message);
      emit("error", errorEvent(error.component, error.reason, message, error.use));
    },
    onRecovered: (recovered) => {
      emit("recovered", recovered);
    },
    onLayout: () => {
      emit("layout", {});
    },
  });
  const unfollowAllowed = runtime.gate.onAllowed((origin) => {
    page.imagesAllowed(origin);
  });
  const unfollowChanged = runtime.files.onChanged((urls) => {
    page.filesChanged({ file: (param) => runtime.files.isAt(param, urls), image: (src) => urls.has(urlIn(folder.address(src, "image"), document.baseURI) ?? "") });
  });
  // Captured, so a component that stops a click's propagation still has it reported, as in a page's frame.
  const pointed = (event: Event) => {
    const source = page.sourceOf(event.target as Node);
    if (source) emit("pointed", { source });
  };
  /** Reports a render once it is painted: after the next frame, and once the browser has drawn it. */
  const painted = (started: number) => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        emit("rendered", { ms: performance.now() - started });
      }, 0);
    });
  };
  // A link in the page is the host's own to open, as any of its links; links in frames come as `link`.
  return {
    render: (tree, change) => {
      const started = performance.now();
      page.render(tree, change);
      painted(started);
    },
    // A document opened again replaces the page, as in a page's frame (`replace`), rather than adding to it.
    splice: (splices, change, spliceOptions = {}) => {
      const started = performance.now();
      applySplices(page, splices, change, spliceOptions.replace === true);
      painted(started);
    },
    // The trusted components are the host's, loaded already; each frame loads its own as it mounts.
    code: () => {
      emit("loaded", {});
    },
    theme: (tokens) => {
      page.theme(tokens);
    },
    // The host's page has its own stylesheets and scheme; the runtime gives these to its frames.
    styles: () => undefined,
    scheme: () => undefined,
    // A theme of the host's may change the type around the uses too (a host style's fonts): each reads its box's again,
    // and a use's frame gets it.
    reread: () => {
      page.scheme();
      page.restyle();
      runtime.restyle();
    },
    reveal: (offset) => {
      reveal(page.elementsAt(offset));
    },
    scrollToLine: (line) => {
      page.scrollToLine(line);
    },
    rectsAt: (offset) => Promise.resolve(page.elementsAt(offset).map((element) => element.getBoundingClientRect())),
    point: () => {
      container.addEventListener("click", pointed, { capture: true });
    },
    // The page's root is the container: its lines are where they should be.
    lines: (from) => page.lines(from),
    lineHeights: (heights) => {
      page.lineHeights(heights);
    },
    drawn: () => page.drawn(),
    frames: () => runtime.frames(),
    destroy: () => {
      unfollowAllowed();
      unfollowChanged();
      container.removeEventListener("click", pointed, { capture: true });
      page.destroy();
    },
  };
}

/** Frame mode: the page in one strict frame, which renders it through `@compmd/render`'s frame protocol. */
export function framePage(container: HTMLElement, runtime: HostRuntime, options: FoundOptions, folder: DocumentFolder, observer: Observer, emit: Emit): PageEnd {
  const iframe = sandboxedFrame(document, "The rendered page");
  iframe.className = "compmd-page-frame";
  iframe.style.cssText = "border: 0; width: 100%; height: 100%; display: block;";
  /** The inputs the page may set. */
  const inputs = new PageInputs();
  const packs = options.packs === undefined ? undefined : { at: options.packs, files: options.packFiles };
  // The frame names a relative image, font or link as the document has it: the host's page resolves it.
  const images = new PageImages(fetch, document.baseURI, { schemes: runtime.schemes, file: options.ownImages }, runtime.gate, packs, folder);
  /** The code blocks of the trees and splices sent, which alone the frame gets tokens for. */
  const blocks = sentBlocks();
  /** The file params of the trees and splices sent, which alone the frame gets files for, or offers. */
  const files = sentFiles();
  /** The page frame's saves, checked against the trees sent and the reader's actions in the frame. */
  const saves = new FrameSaves(iframe, (component, param, contents) => runtime.save(component, param, contents));
  // A page's origin is never asked about here: the frame can't load it (spec §15).
  images.alsoAskAbout((origin) =>
    files.some((key) => {
      const param = fileParamOfKey(key);
      return param.destination !== "url" && runtime.files.originOf(param) === origin;
    }),
  );
  const { port1, port2 } = new MessageChannel();
  const id = observer.frame("strict", { kind: "page" });
  const port = observer.port(id, port1);
  // Greeted once (below), so one key.
  const asks = frameAsks(iframe);
  const child: ChildEnd = connectChild(port, {
    level: "strict",
    asks,
    ...(runtime.schemes.length ? { schemes: runtime.schemes } : {}),
    ...(options.packs === undefined ? {} : { packs: options.packs }),
    binds: (input) => inputs.binds(input),
    ping: { every: 1000, timeout: options.timeout ?? 5000 },
    image: (url) => images.file(url),
    allowOrigin: (origin) => void images.allowOrigin(origin),
    highlight: forSent(blocks, runtime.framesHighlight),
    file: (param) => (files.has(fileKeyOf(param)) ? runtime.files.answer(param, true) : Promise.resolve({ unavailable: "missing" })),
    open: (param, how) => {
      // On the reader's click in the page's frame, never one elsewhere on the host's page.
      if (files.has(fileKeyOf(param)) && readerClickIn(iframe)) runtime.offer(param, how);
    },
    acted: () => {
      saves.acted();
    },
    save: (component, param, contents) => saves.save(component, param, contents),
  });
  // Before the first tree, so its uses mount in the mode they have.
  child.mode(runtime.frameModes());
  const unfollowModes = runtime.onModes((modes) => {
    child.mode(modes);
  });
  const unfollowAllowed = runtime.gate.onAllowed((origin) => {
    child.imagesAllowed(origin);
  });
  const unfollowChanged = runtime.files.onChanged((urls) => {
    const changed = files.filter((key) => runtime.files.isAt(fileParamOfKey(key), urls));
    const shown = images.changed(urls);
    if (changed.length > 0 || shown.length > 0) child.filesChanged(changed, shown);
  });
  observer.connected(id, child);
  child.on("refused", ({ input }) => {
    observer.refused(id, input);
  });
  // `@compmd/render`'s protocol on the same port: its messages wait for the page's renderer, which starts after the level.
  const frame: FrameConnection = connectFrame(child.counting(port));
  child.on("set", (event) => {
    emit("set", event);
  });
  child.on("link", ({ url }) => {
    emit("link", { url: folder.address(url, "link") });
  });
  child.on("error", ({ reason, component, message, use }) => {
    emit("error", errorEvent(component ?? "", reason, message, use));
  });
  child.on("recovered", (event) => {
    emit("recovered", event);
  });
  child.on("rendered", (event) => {
    emit("rendered", event);
  });
  child.on("loaded", (event) => {
    emit("loaded", event);
  });
  // An example's input (spec §7.8): only the example's, which the processor gives no value that doesn't fit its type.
  // Its splices may come as JSON text this end doesn't read, so it checks the message's shape, not the example's inputs.
  frame.on("exampleSet", ({ example, input, value }) => {
    if (Number.isInteger(example) && typeof input === "string") emit("exampleSet", { example, input, value });
  });
  frame.on("pointed", ({ source }) => {
    emit("pointed", { source });
  });
  frame.on("layout", () => {
    emit("layout", {});
  });
  const url = frameUrl(options.base, "strict.html");
  const failed = (failure: ChildFailure) => {
    observer.gone(id, failure.reason);
    const message = `the page's frame ${failureText(failure, url)}`;
    // The host's page says why too: a frame that never loaded has nothing of its own in the console.
    if (failure.reason === "unloaded") console.error(`CompMD: ${message}`);
    emit("error", errorEvent("", failure.reason === "unloaded" ? "failed" : "threw", message));
  };
  child.on("failed", failed);
  if (options.stylesheets?.length) child.styles([...options.stylesheets]);
  // Greeted once: a second load is its code navigating it, or the frame moved, and the page it held is gone either way
  // (docs/running-components-in-the-sandbox.md, decision 10).
  const loads = followLoads(iframe, url, {
    started: () => iframe.contentWindow?.postMessage({ type: HELLO, version: SANDBOX_VERSION, key: asks.key }, "*", [port2]),
    other: () => {
      loads.stop();
      child.close();
      failed({ reason: "navigated" });
    },
  });
  loads.load();
  container.append(iframe);
  return {
    render: (tree, change) => {
      inputs.rendered(tree);
      images.rendered(tree);
      blocks.rendered(tree.children);
      files.rendered(tree.children);
      saves.rendered(tree.children);
      frame.render(tree, change);
    },
    splice: (splices, change, spliceOptions = {}) => {
      inputs.spliced(splices, spliceOptions.inputs);
      images.spliced(splices);
      blocks.spliced(splices);
      files.spliced(splices);
      saves.spliced(splices);
      frame.splice(splices, change, spliceOptions.replace ? { replace: true } : {});
    },
    code: () => {
      child.code(codeFor(runtime.code, "strict"));
    },
    theme: (tokens) => {
      frame.theme(tokens);
    },
    styles: (urls) => {
      child.styles([...urls]);
    },
    scheme: (scheme) => {
      child.scheme(scheme);
    },
    // The page's frame takes its scheme from `scheme`.
    reread: () => undefined,
    reveal: (offset) => {
      frame.reveal(offset);
    },
    scrollToLine: (line) => {
      frame.scrollToLine(line);
    },
    // The frame's boxes are in its viewport: where the frame's content starts in the host's is added.
    rectsAt: async (offset) => {
      const rects = await frame.rectsAt(offset);
      const { x, y } = iframe.getBoundingClientRect();
      return rects.map((rect) => new DOMRect(rect.x + x + iframe.clientLeft, rect.y + y + iframe.clientTop, rect.width, rect.height));
    },
    point: () => {
      frame.point(true);
    },
    // The frame's lines are in its page: where the frame's content starts in the container's is added.
    lines: async function* (from) {
      for await (const { line, rects } of frame.lines(from)) {
        const at = iframe.getBoundingClientRect();
        const around = container.getBoundingClientRect();
        const dx = at.x - around.x + iframe.clientLeft + container.scrollLeft;
        const dy = at.y - around.y + iframe.clientTop + container.scrollTop;
        yield { line, rects: rects.map((rect) => ({ ...rect, x: rect.x + dx, y: rect.y + dy })) };
      }
    },
    lineHeights: (heights) => {
      frame.lineHeights(heights);
    },
    // Nothing renders here: the page's frame settles after all the host sent it, its own frames with it.
    drawn: () => Promise.resolve(),
    frames: () => [child],
    destroy: () => {
      unfollowAllowed();
      unfollowChanged();
      unfollowModes();
      loads.stop();
      frame.close();
      child.close();
      iframe.remove();
      observer.gone(id, "removed");
    },
  };
}
