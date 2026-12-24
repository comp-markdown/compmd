// @compmd/devtools: the CompMD Developer Tools as a part any page embeds (docs/devtools.md). Written in Svelte, compiled
// into the package, so a page embeds it with a function, whatever it is written in; it renders in a shadow root, so the
// page's styles can't reach in, and its own can't leak out. Two ways to embed it (decision 3): the editor, with a
// document's text and its page, and the inspector, attached to a view a host app already renders. And the preview, a
// language server's page of the document a writer edits elsewhere (docs/editor-support.md, decision 8).

import type { Request } from "@compmd/processor";
import type { DocumentFolderOptions, SandboxOptions, View, ViewOptions } from "@compmd/sandbox";
import { mount, unmount } from "svelte";
import Devtools from "./Devtools.svelte";
import css from "./devtools.css?inline";
import type { DevtoolsDocument } from "./document.ts";
import type { EditorState } from "./editor.ts";
import Inspector from "./Inspector.svelte";
import type { PackIndex } from "./pack-index.ts";
import Preview from "./Preview.svelte";
import type { Registries } from "./protocol.ts";

export type { DevtoolsDocument, SupportingFile } from "./document.ts";
export type { EditorState } from "./editor.ts";
export type { WriterChange } from "./follow.ts";
export { HOST_STYLES, hostStyleOf, hostStyleUrl, type HostStyle } from "./host-styles.ts";
export type { PackIndex } from "./pack-index.ts";
export { projectFileUrl } from "./project-file-url.ts";
export type { Registries } from "./protocol.ts";
export type { Timings } from "./timings.ts";

/** The editor: a document's text and its page, which the tools render in a sandbox of their own. */
export interface EditorOptions {
  /**
   * The sandbox the page renders in, as `createSandbox` takes it (`@compmd/sandbox`): where its frame documents are
   * served, its built modules. The tools add the modules they fetch from a registry.
   */
  sandbox: SandboxOptions;
  /** The document to open first. */
  document: DevtoolsDocument;
  /** Where to fetch the packs a document imports that its request doesn't hold; without it, those are F026. */
  registries?: Registries;
  /** The host's stylesheets for the page, served from the frames' origin. */
  stylesheets?: readonly string[];
  /**
   * A passage of the text to select once the first document opens: a text fragment's `text=` value, its parts
   * percent-encoded as written (`?select=` in a link to the tools).
   */
  select?: string;
  /**
   * The link that opens this document with the passage `select` selected, the same value as above: given it, the tools
   * offer to copy a link to the selected text.
   */
  shareLink?: (select: string) => string;
  /**
   * A pack index to list in a third tab, Packs, beside the page and the CompMD Inspector: its packs by category, each
   * with its demo to open (`openDemo`) and its import to copy. Without it, there is no such tab.
   */
  packIndex?: PackIndex;
}

/** The inspector: attached to a sandbox view a host app already renders, with the document it renders. */
export interface InspectorOptions {
  /** The host's view, which the inspector observes while it is mounted (`view.observe`). */
  view: View;
  /** The document the view renders, as the host processes it: the inspector processes it again for its views. */
  document: DevtoolsDocument;
}

export type DevtoolsOptions = EditorOptions | InspectorOptions;

/** The tools, mounted. */
export interface DevtoolsHandle {
  /**
   * The editor opens `document` in place of the one open, in a new page; the inspector takes it as the host's document
   * now, when the host processed it again.
   */
  open(document: DevtoolsDocument): void;
  /** The host's stylesheets for the editor's page, in place of those it had; the inspector's page is the host's. */
  styles(urls: readonly string[]): void;
  /** What the editor shows besides the page: its diagnostics, problems and timings; `undefined` until it opened, and in the inspector. */
  readonly state: EditorState | undefined;
  /** Removes the tools; the inspector stops observing the host's view. */
  destroy(): void;
}

/**
 * The preview (docs/editor-support.md, decision 8): the page of a document the writer edits in an editor elsewhere,
 * full window, with the CompMD Inspector behind a tab. A language server serves it, and sends each change.
 */
export interface PreviewOptions {
  /** The sandbox the page renders in, as `createSandbox` takes it (`@compmd/sandbox`). */
  sandbox: SandboxOptions;
  /**
   * The URL of the server's events (`EventSource`): `change`, whose data is the JSON `{ "text", "line" }`, the
   * document's text and the line being edited (from 1), for each change in the writer's editor; `reload`, when what
   * the document reads changed; and `files`, whose data is the JSON `{ "paths" }`, the project's files the page was
   * served that changed on disk, by their path in the project (`/` between folders), which the page asks for again.
   * Without it, the preview shows a document of its own: `request` gives it whole, its text among its files, once.
   */
  events?: string;
  /**
   * The URL of the folder the server serves the project's files at (`files/`, ending in `/`), which a `files` event's
   * paths are read against ({@link projectFileUrl}); without it, `files` events are ignored.
   */
  files?: string;
  /**
   * The document's request but its text, from the server: its path, the files it reads, its policy and allowed
   * origins. Asked when the first change comes, and again at each `reload`. Without `events`, the whole request, the
   * document's text among its files, asked once.
   */
  request: () => Promise<Request>;
  /** Where to fetch the packs a document imports that its request doesn't hold; without it, those are F026. */
  registries?: Registries;
  /** The host's stylesheets for the page, served from the frames' origin. */
  stylesheets?: readonly string[];
  /**
   * The URL of the folder the package's `host-styles/` are served at, from the frames' origin (`hostStyles` of
   * `@compmd/devtools/vite` serves them). Given it, the preview offers the writer the host styles ({@link HOST_STYLES}),
   * the page shows in the one chosen after `stylesheets`, and the choice is kept for the next time, in a cookie of the
   * page's host, whatever its port. A host that gives the page its own look leaves it out.
   */
  hostStyles?: string;
  /**
   * Whether the CompMD Inspector is behind a tab (`true`, the default). `false` shows the page alone, with no tab bar:
   * a site's page drawn in the reader's browser.
   */
  inspector?: boolean;
  /**
   * The address each relative destination of the document stands for, its links' and images' (`@compmd/sandbox`'s
   * `resolve`); without it, they resolve against the page's own URL. A link the reader follows in a component to an
   * `https:`, `http:` or `mailto:` address opens in a new tab, and one to a Markdown file under `files` in this one.
   */
  resolve?: DocumentFolderOptions["resolve"];
  /** The address a wiki link's target stands for (`@compmd/sandbox`'s `wikiLink`); without it, one shows its label. */
  wikiLink?: DocumentFolderOptions["wikiLink"];
  /**
   * Where the page's uses save their state files (`@compmd/sandbox`'s `stateFiles`, docs/component-state.md), and why
   * they may not; without it, they are in `view`.
   */
  stateFiles?: ViewOptions["stateFiles"];
}

/** The preview, mounted. */
export interface PreviewHandle {
  /** Removes it: the events stop, and its page and worker end. */
  destroy(): void;
}

/**
 * Mounts the preview in `target`'s shadow root, which it makes. Its worker is a file of its own next to it, as
 * {@link mountDevtools}'s are. Give it an element of its own, not `document.body`: the sandbox asks the reader about a
 * data origin with a dialog in the body, which a body holding a shadow root doesn't show.
 *
 * @example
 * const base = new URL(".", location.href);
 * const preview = mountPreview(document.getElementById("preview"), {
 *   sandbox,
 *   events: new URL("events", base).href,
 *   files: new URL("files/", base).href,
 *   request: async () => (await fetch(new URL("request.json", base))).json(),
 *   hostStyles: new URL("host-styles/", base).href,
 * });
 * preview.destroy();
 *
 * @example
 * // A site's page: a document of its own, drawn without the Inspector, its relative links to the repository.
 * mountPreview(element, {
 *   sandbox,
 *   request: async () => request,
 *   inspector: false,
 *   resolve: (to) => new URL(to, "https://github.com/comp-markdown/compmd/blob/main/conformance/traceability.comp.md").href,
 * });
 */
export function mountPreview(target: HTMLElement, options: PreviewOptions): PreviewHandle {
  const root = target.shadowRoot ?? target.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [sheet];
  const preview = mount(Preview, { target: root, props: options });
  return {
    destroy: () => {
      void unmount(preview);
    },
  };
}

/** What `Devtools.svelte` and `Inspector.svelte` export, typed here: only svelte-check reads a `.svelte` file's own. */
interface ToolsExports {
  open(document: DevtoolsDocument): void;
  styles?(urls: readonly string[]): void;
  editorState?(): EditorState | undefined;
}

/**
 * Mounts the tools in `target`'s shadow root, which it makes: the editor with `options.document` open, or, given a
 * `view`, the inspector on it.
 *
 * Its workers are files of their own next to it (`new Worker(new URL("./worker.js", import.meta.url))`), with the
 * processor's WebAssembly: a host's bundler that handles workers (Vite, webpack 5) builds them with the page. Vite builds
 * a package's workers only when it doesn't pre-bundle it: such a host lists `@compmd/devtools` in `optimizeDeps.exclude`.
 *
 * @example
 * const tools = mountDevtools(element, { sandbox: { base: "/sandbox/" }, document: { request } });
 * tools.open({ request: other });
 * tools.destroy();
 *
 * @example
 * // In development, beside the app's own page.
 * const inspector = mountDevtools(panel, { view, document: { request } });
 * inspector.open({ request: processedAgain });
 */
export function mountDevtools(target: HTMLElement, options: DevtoolsOptions): DevtoolsHandle {
  const root = target.shadowRoot ?? target.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [sheet];
  const tools = ("view" in options ? mount(Inspector, { target: root, props: options }) : mount(Devtools, { target: root, props: options })) as ToolsExports;
  return {
    open: (document) => {
      tools.open(document);
    },
    styles: (urls) => {
      tools.styles?.(urls);
    },
    get state() {
      return tools.editorState?.();
    },
    destroy: () => {
      void unmount(tools);
    },
  };
}
