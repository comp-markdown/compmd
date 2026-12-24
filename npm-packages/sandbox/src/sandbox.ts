// The sandbox's default for a whole document (docs/running-components-in-the-sandbox.md, Q1, Q7): the host chooses
// where the page renders. In frame mode the page is one strict frame per document; in host mode the page renders in
// the host's page, trusted components inline, every other use in a frame of its level. Either way the host gives
// trees and gets `set`, links and errors, and never writes a frame or a policy itself.

import type { HostComponent } from "@compmd/processor";
import { measureZoomViews, schemeOf, type Change, type ExpandedInput, type ExpandedRoot, type Line, type Source, type Splice, type StateFiles } from "@compmd/render";
import type { SpliceOptions } from "@compmd/render/frame";
import { DocumentFolder, type DocumentFolderOptions } from "./document-folder.ts";
import { found, type Where } from "./found.ts";
import { HostRuntime, type HostRuntimeOptions, type ModuleSource } from "./host/runtime.ts";
import { Log, reportedBy, type Observation, type ObservedEvent } from "./observation.ts";
import { Observer } from "./observer.ts";
import { errorEvent, framePage, hostPage } from "./pages.ts";
import { printLight } from "./print.ts";
import type { ErrorReason, SandboxDiagnostic, Scheme } from "./protocol/messages.ts";
import type { RefusedStyle } from "./refused-styles.ts";
import { nextRendering, Settling } from "./settling.ts";

/**
 * A sandbox's options. Where its frames and built modules are comes from the page's own build (`virtual:compmd`'s
 * `sandbox`: the bundle's `frames` and `modules`), under the origin the host's adapter gives (`__COMPMD__`); a host
 * that serves frames it built itself gives their `base` instead.
 */
export interface SandboxOptions extends Omit<HostRuntimeOptions, "base" | "modules" | "folder" | "stateFiles" | "readOnly">, Where {
  /** Where the page renders: in a strict frame per document (the default), or in the host's page. */
  page?: "frame" | "host";
}

/** `SandboxOptions` with the frames' `base` found, and each module's URL. */
export type FoundOptions = Omit<SandboxOptions, "modules"> & { base: string; modules?: ModuleSource; packs?: string };

export interface ViewEvents {
  set: { input: string; value: unknown };
  /**
   * The reader changed an input of example `example` (spec §7.8): the host processes the document again with it in
   * the request's `exampleInputs`, never in the document's own `inputs`.
   */
  exampleSet: { example: number; input: string; value: unknown };
  /**
   * A link to open, which a page may follow (relative, `https:`, `http:`, `mailto:` or one of the host's schemes). The
   * URL, and when it comes, are from the page's or a frame's code, which may send it without any click: the host shows
   * the reader the URL, and opens it only when they say so (spec §15 rule 4).
   */
  link: { url: string };
  /**
   * A component shows its fallback, why, and the diagnostic it is when it is one (`diagnosticOf`). `use` names the
   * use, an opaque id, when it has one: a later `recovered` with the same `use` says it draws again.
   */
  error: { component: string; reason: ErrorReason; code?: SandboxDiagnostic; message: string; use?: string };
  /** A use that failed draws again: what the host listed for its `error`, with the same `use`, can go. */
  recovered: { component: string; use: string };
  /**
   * A framed use's component threw after its `mount` or `update` returned, nothing catching it (spec §7.4): W118, with
   * its drawing kept. Once for each message until the use updates. A component in the host's page, or in a page frame
   * with others, isn't told apart, and its errors reach only the browser's console.
   */
  uncaught: { component: string; code: "W118"; message: string };
  /**
   * The host's page refused an inline style while trusted components were mounted there, in host mode: its policy
   * breaks the promise that inline styles apply in a component's box (spec §7.4). `component` names the one whose box
   * holds what was refused, when one does; a library that writes elsewhere in the page gets a refusal of no box.
   */
  refusedStyle: RefusedStyle;
  /** A render or splice is painted, `ms` after it started. */
  rendered: { ms: number };
  /** The components last given are loaded in the page, or show their fallbacks: a host may show the page from now. */
  loaded: Record<string, never>;
  /**
   * The reader clicked in the page, on what came from `source` (as `@compmd/render`'s `Page.sourceOf` gives it): an
   * editor moves its caret there. Only once the host listens: the first listener turns it on, so a page doesn't
   * report its reader's clicks unasked. The click itself goes on as usual, a link to `link`.
   */
  pointed: { source: Source };
  /** What the page shows may have moved, so its `lines()` may have: as `@compmd/render`'s `onLayout`. */
  layout: Record<string, never>;
  /** The page has settled again (`View.settled`), after a render, a splice, or something that moved it. */
  settled: Record<string, never>;
}

/** How a host sends splices. */
export interface ViewSpliceOptions extends SpliceOptions {
  /**
   * The document's inputs after the splices, which its page may set: what a processor's `ChangesJson` gives beside
   * splices it sends as text. Splices as objects carry their own.
   */
  inputs?: Readonly<Record<string, ExpandedInput>>;
}

/** One document in its sandbox. */
export interface View {
  /** Renders `tree`, as `@compmd/render`'s page does. */
  render(tree: ExpandedRoot, change?: Change): void;
  /** Applies `splices`, each of them maybe a processor's JSON text, as `@compmd/render`'s page does. */
  splice(splices: readonly (Splice | string)[], change?: Change, options?: ViewSpliceOptions): void;
  /** The document's components are now `components`: resolves once each is compiled, or has failed. */
  components(components: readonly HostComponent[]): Promise<void>;
  theme(tokens: Record<string, string>): void;
  /**
   * The host switched its own theme (a class on its page, or a stylesheet, not a media query): the page's colour scheme
   * is read again, and its frames and components follow it. It is read at each render too, when the reader's preference
   * changes, and when printing starts and ends. In host mode, each use's box's type is read again too (its font, its
   * size), which a theme may change, and a use's frame and a trusted component get it as an update.
   */
  scheme(): void;
  /** The host's stylesheets for the page and its frames, in place of `stylesheets`; served from the frames' origin. */
  styles(urls: readonly string[]): void;
  /**
   * Sends the host's event `event` with `data`, which must be copyable, to every component given `host` (spec §7.4):
   * the trusted ones in the host's page, and those of permissive packs given it, which hear it with `host.on`. Strict
   * components never do.
   *
   * @example
   * view.emit("ratings-changed", { product: "p-1" });
   */
  emit(event: string, data: unknown): void;
  /**
   * Scrolls the page, as little as it takes, to what the source at `offset` drew (`Page.elementsAt`), and marks it
   * briefly (`reveal`, class `compmd-revealed`). Nothing when nothing the page shows came from there. In order with
   * renders and splices: after the last one sent.
   *
   * @param offset - A code-point offset in the text of the last render or splice; an editor's caret through
   * `codePointOffset`.
   *
   * @example
   * editor.onCaret((caret) => view.reveal(codePointOffset(text, caret)));
   */
  reveal(offset: number): void;
  /**
   * Scrolls the page, as little as it takes, to the block that holds `line` of the text of the last render or splice:
   * the last top-level block that starts on it or before it. It marks nothing, unlike `reveal`, so a page that follows
   * an editor as the writer types (the preview) scrolls without a flash at every key. In order with renders and
   * splices, as `reveal`.
   *
   * @example
   * events.addEventListener("change", ({ data }) => view.scrollToLine(JSON.parse(data).line));
   */
  scrollToLine(line: number): void;
  /**
   * The boxes of what the source at `offset` drew, one per element, in the host's viewport (as
   * `getBoundingClientRect()` gives them), for a host that draws its own marks over the page. In frame mode the
   * frame measures them and the frame's place is added; they are as of when the frame answered. Empty when nothing
   * came from there, or the view is gone. In order with renders and splices, as `reveal`.
   *
   * @example
   * const [box] = await view.rectsAt(offset);
   * if (box) Object.assign(marker.style, { top: `${box.top + scrollY}px`, height: `${box.height}px` });
   */
  rectsAt(offset: number): Promise<DOMRect[]>;
  /**
   * Each line of the text of the last render or splice that draws something, from line `from` (1 without it), with the
   * boxes it shows in, one per visual line it covers, in CSS pixels from the top left corner of the container's
   * content, by `@compmd/render`'s rules (its `Page.lines`): for a gutter of line numbers. Each line is measured as
   * the loop reaches it; in frame mode the frame measures a batch at a time, of its page as if it weren't scrolled,
   * and where the frame is in the container is added. A use in a frame of its own is placed as a whole, on its first
   * line. `layout` says when to ask again.
   *
   * @example
   * view.on("layout", async () => {
   *   for await (const { line, rects } of view.lines()) place(line, rects);
   * });
   */
  lines(from?: number): AsyncGenerator<Line>;
  /**
   * Makes the code blocks' lines `heights` names at least that tall: by their line in the text, as `lines` numbers
   * them, in CSS pixels; an empty map gives every line its own height back. Kept as later renders and splices draw and
   * move the lines, until the next call. Lines that aren't a code block's are left as they are. In frame mode the frame
   * sizes them. In order with renders and splices, as `reveal`. For example, a host that shows a diff's two sides in
   * two views keeps their lines level: each line as tall as the taller of its two sides, from what `lines` measured.
   *
   * @example
   * // each line as tall as the taller of its two sides
   * const tallest = new Map([...left].map(([line, height]) => [line, Math.max(height, right.get(line) ?? 0)]));
   * leftView.lineHeights(tallest);
   * rightView.lineHeights(tallest);
   */
  lineHeights(heights: ReadonlyMap<number, number>): void;
  /**
   * The files at `urls` changed, as the host learned (an editor's preview watching them, docs/component-files.md,
   * decision 14): what the view kept of them goes, and each image and each use with a file param that loads from one
   * of them asks for it again, in both modes, its frames' uses too, showing what it shows until the new file comes.
   * A URL is absolute, as a relative destination resolves (`resolve`) against the page.
   *
   * @example
   * events.addEventListener("files", ({ data }) => view.filesChanged(JSON.parse(data).paths.map((path) => new URL(path, base).href)));
   */
  filesChanged(urls: readonly string[]): void;
  /**
   * Resolves the next time the page has settled, at once when it has: after the latest render or splice, every use in
   * the host's page and in every frame at any depth mounted or showing its fallback, every drawing a component gave
   * `busy` settled (spec §7.4), every frame settled with its last size applied, the page's images loaded or failed and
   * its fonts loaded, then a layout done at once, every box's view measured, and the page's next rendering step, in which
   * nothing changed (a frame waits for no rendering step, which one off screen never gets). The container has `data-compmd-settled` while it
   * is settled, and `settled` comes each time it settles again. A frame that hangs is stopped and counts as settled; a
   * drawing or a frame that never says it is done holds it up for `BUSY_MS` at most.
   *
   * @example
   * view.render(processed.expanded);
   * await view.settled();   // safe to click, print, or scroll to a link's target
   */
  settled(): Promise<void>;
  /**
   * Prints the page as paper shows it (docs/printing.md): in the light scheme, once the page and every frame have
   * redrawn for it and the view has settled, then the browser's print; the scheme is put back after. A reader's own
   * ⌘P prints at once, without waiting.
   *
   * @example
   * printButton.onclick = () => view.print();
   */
  print(): Promise<void>;
  /**
   * The host shows a read-only view of the document (`on`), or its editing again (docs/component-state.md, decisions
   * 7 and 16): each use with a state file turns to `view`, or back, in the host's page and in every frame, and its
   * component gets an update with its new `mode`; a save still pending rejects.
   *
   * @example
   * readOnlySwitch.onchange = () => view.readOnly(readOnlySwitch.checked);
   */
  readOnly(on: boolean): void;
  /**
   * The view's `stateFiles` answers otherwise (`viewReason`): the reader allowed editing a document that isn't their
   * own, or the host's configuration changed. Each use works its mode out again.
   *
   * @example
   * allowEditing.onclick = () => { trusted.add(path); view.remode(); };
   */
  remode(): void;
  /**
   * Listens for `type`; a listener added as soon as `open` returns hears everything, opening's errors too. The first
   * listener for `pointed` asks the page to report clicks.
   */
  on<T extends keyof ViewEvents>(type: T, listener: (event: ViewEvents[T]) => void): void;
  /**
   * Observes the view (docs/devtools.md, decisions 5 and 6), for developer tools: its frames, down to those its frames
   * make, the messages on their ports, the components mounted in each window, with their times, and their fallbacks.
   * `listener` gets each event as it comes; what a frame reported is marked with `by`. Only the host's page can turn
   * this on: nothing a document or a frame sends does. The sandbox observes while an observation listens.
   *
   * @example
   * const observation = view.observe((events) => { tools.update(observation.events); });
   * observation.stop();
   */
  observe(listener: (events: readonly ObservedEvent[]) => void): Observation;
  destroy(): void;
}

/**
 * A view's document: its components, and where its relative links, images and fonts' files are, in both page modes.
 * Without `resolve`, they stay as written and the page's URL is their base.
 */
export interface ViewOptions extends DocumentFolderOptions {
  components: readonly HostComponent[];
  /**
   * The host's writer of this document's state files, the files its writable file params name (spec §7.4;
   * docs/component-state.md): a use with one is in `edit`, and its component's saves are written, each checked in the
   * host's page first. For a document that isn't the reader's own, its `viewReason` says `not-own` (decision 18);
   * without it, every use is in `view`.
   *
   * @example
   * stateFiles: { write: (param, contents) => folder.write(new URL(param.url, documentUrl), contents) }
   */
  stateFiles?: StateFiles | undefined;
  /** Whether the host shows a read-only view of the document at first; `View.readOnly` switches it. */
  readOnly?: boolean;
}

export interface Sandbox {
  /**
   * Opens a document in `container`, which the page fills, with its components. `resolve` gives the address each of
   * its relative destinations stands for (`@compmd/render`'s `resolve`), so a link the reader follows comes as `link`
   * resolved; `files` gives the file of a relative image or font by that address, where the page can't load it, such as
   * an app with no server.
   *
   * @example
   * const view = sandbox.open(container, {
   *   components: processed.hostComponents,
   *   resolve: (to) => new URL(to, `https://example.com/rev/${revision}/docs/notes.comp.md`).href,
   *   files: (url) => app.readFile(url),
   * });
   */
  open(container: HTMLElement, options: ViewOptions): View;
}

type Listeners = { [T in keyof ViewEvents]: ((event: ViewEvents[T]) => void)[] };

/** The components' names and levels, which decide each use's mount; their code doesn't. */
const shapeOf = (components: readonly HostComponent[]): string =>
  components.map(({ name, trust, module }) => `${name}:${trust.level}:${module ? "module" : "source"}`).join("\n");

/**
 * A sandbox for a host's documents.
 *
 * @example
 * import { sandbox } from "virtual:compmd";
 * const view = createSandbox({ ...sandbox, page: "host" }).open(container, { components: processed.hostComponents });
 * view.render(processed.expanded);
 * view.on("set", ({ input, value }) => rerender({ [input]: value }));
 * @throws Error when neither the bundle's frames with an origin nor a `base` say where the frames are.
 */
export function createSandbox(given: SandboxOptions): Sandbox {
  const options: FoundOptions = found(given);
  return {
    open(container, { components, resolve, files, wikiLink, stateFiles, readOnly }) {
      const folder = new DocumentFolder({ resolve, files, wikiLink }, options.packs);
      const listeners: Listeners = { set: [], exampleSet: [], link: [], error: [], recovered: [], uncaught: [], refusedStyle: [], rendered: [], loaded: [], pointed: [], layout: [], settled: [] };
      /** What the page shows changed or moved: it isn't settled until it settles again. */
      let changed: () => void = () => undefined;
      const emit = <T extends keyof ViewEvents>(type: T, event: ViewEvents[T]) => {
        if (type === "layout") changed();
        for (const listener of listeners[type]) listener(event);
      };
      const observations = new Set<{ log: Log; listener: (events: readonly ObservedEvent[]) => void }>();
      const observer = new Observer((events, by) => {
        const marked = reportedBy(events, by);
        for (const { log, listener } of observations) {
          log.add(marked);
          listener(marked);
        }
      });
      const runtime = new HostRuntime(
        { ...options, observer, folder, ...(stateFiles ? { stateFiles } : {}), ...(readOnly === undefined ? {} : { readOnly }) },
        {
          set: (input, value) => {
            emit("set", { input, value });
          },
          exampleSet: (example, input, value) => {
            emit("exampleSet", { example, input, value });
          },
          link: (url) => {
            emit("link", { url: folder.address(url, "link") });
          },
          error: (component, reason, message, use) => {
            emit("error", errorEvent(component, reason, message, use));
          },
          recovered: (component, use) => {
            emit("recovered", { component, use });
          },
          uncaught: (component, message) => {
            emit("uncaught", { component, code: "W118", message });
          },
          refusedStyle: (refused) => {
            emit("refusedStyle", refused);
          },
          moved: () => {
            changed();
          },
        },
      );
      const page = options.page === "host" ? hostPage(container, runtime, options, folder, observer, emit) : framePage(container, runtime, options, folder, observer, emit);
      // The frames take the page's colour scheme: when the view opens, when the reader's preference changes, when
      // printing starts and ends, at each render, and when the host says it switched its own. A page in the host's
      // page reads its own for its components, so a view with no frame reads nothing here: reading it makes the
      // browser style the whole host document first, at every view a host opens.
      let scheme: Scheme | undefined;
      const framed = () => page.frames()[Symbol.iterator]().next().done !== true;
      const followScheme = () => {
        if (!framed()) return;
        const next = schemeOf(container);
        if (next === scheme) return;
        scheme = next;
        runtime.scheme(next);
        page.scheme(next);
      };
      const preference = matchMedia("(prefers-color-scheme: dark)");
      preference.addEventListener("change", followScheme);
      addEventListener("beforeprint", followScheme);
      addEventListener("afterprint", followScheme);
      followScheme();
      /**
       * The page's components, compiled. Trees and splices wait for components of names or levels the page hasn't
       * had, so their uses mount with code; new code for the same ones swaps in where they are mounted.
       */
      // After `open` returns, so the listeners a host adds at once hear what the components' code reports.
      let ready = Promise.resolve()
        .then(() => runtime.set(components))
        .then(() => {
          page.code();
        });
      let shape = shapeOf(components);
      const settling = new Settling(
        {
          drawn: () => ready.then(() => page.drawn()),
          frames: () => page.frames(),
          root: () => container,
          layOut: () => measureZoomViews(document),
          rendered: nextRendering,
        },
        () => {
          container.dataset.compmdSettled = "";
          emit("settled", {});
        },
      );
      changed = () => {
        delete container.dataset.compmdSettled;
        settling.changed();
      };
      return {
        render: (tree, change) => {
          followScheme();
          changed();
          void ready.then(() => {
            page.render(tree, change);
            followScheme();
          });
        },
        splice: (splices, change, spliceOptions) => {
          changed();
          void ready.then(() => {
            page.splice(splices, change, spliceOptions);
            followScheme();
          });
        },
        components: (next) => {
          changed();
          const loading = ready.then(async () => {
            await runtime.set(next);
            page.code();
            followScheme();
          });
          const nextShape = shapeOf(next);
          if (nextShape !== shape) ready = loading;
          shape = nextShape;
          return loading;
        },
        theme: (tokens) => {
          changed();
          runtime.theme(tokens);
          page.theme(tokens);
        },
        scheme: () => {
          changed();
          followScheme();
          page.reread();
        },
        styles: (urls) => {
          changed();
          runtime.styles(urls);
          page.styles(urls);
        },
        emit: (event, data) => {
          runtime.emit(event, data);
        },
        reveal: (offset) => {
          void ready.then(() => {
            page.reveal(offset);
          });
        },
        scrollToLine: (line) => {
          void ready.then(() => {
            page.scrollToLine(line);
          });
        },
        rectsAt: (offset) => ready.then(() => page.rectsAt(offset)),
        lines: async function* (from) {
          await ready;
          yield* page.lines(from);
        },
        lineHeights: (heights) => {
          const kept = new Map(heights);
          void ready.then(() => {
            page.lineHeights(kept);
          });
        },
        filesChanged: (urls) => {
          runtime.files.changed(new Set(urls));
        },
        settled: () => settling.whenSettled(),
        // A print is `view` for its length, in the host's page and every frame (spec §14).
        print: async () => {
          runtime.modes.printing(true);
          try {
            await printLight(
              container,
              () => {
                changed();
                followScheme();
                page.reread();
              },
              () => settling.whenSettled(),
            );
          } finally {
            runtime.modes.printing(false);
          }
        },
        readOnly: (on) => {
          changed();
          runtime.modes.readOnly(on);
        },
        remode: () => {
          changed();
          runtime.modes.remode();
        },
        on: (type, listener) => {
          if (type === "pointed" && listeners.pointed.length === 0) page.point();
          listeners[type].push(listener);
        },
        observe: (listener) => {
          const observation = { log: new Log(), listener };
          // A second observation starts with the host's page's live frames and components; the first, with frames' too.
          if (observer.on) observation.log.add(observer.live());
          observations.add(observation);
          observer.start();
          return {
            get events() {
              return observation.log.events;
            },
            get dropped() {
              return observation.log.dropped;
            },
            stop: () => {
              observations.delete(observation);
              if (observations.size === 0) observer.stop();
            },
          };
        },
        destroy: () => {
          observer.stop();
          observations.clear();
          preference.removeEventListener("change", followScheme);
          removeEventListener("beforeprint", followScheme);
          removeEventListener("afterprint", followScheme);
          page.destroy();
          runtime.destroy();
        },
      };
    },
  };
}

