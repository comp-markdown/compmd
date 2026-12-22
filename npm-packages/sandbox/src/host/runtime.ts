// The host runtime (docs/running-components-in-the-sandbox.md, Q6, Q7): in the host's page, one per document. It
// turns the processor's components into what frames run (compiled in the document's compile frame, or built modules
// by their URL or as files the host holds, with the library packs they import), mounts trusted components inline and frames every other use at its level, gives `host` to trusted
// components and to permissive frames of packs given it, sends them the host's events, and stops a frame that stops answering.

import type { HostComponent, Trust } from "@compmd/processor";
import { createRegion, fallbackMessage, Modes, ownSchemes, type CodeHighlighter, type ExpandedInput, type ExpandedUse, type FileAnswer, type FileOffer, type FileParam, type Mount, type StateFiles, type ViewReason } from "@compmd/render";
import type { DocumentFolder } from "../document-folder.ts";
import { offerFile, type OpenFile } from "../file-offer.ts";
import { followLoads, sandboxedFrame } from "../frame-loads.ts";
import { HostFiles } from "../host-files.ts";
import type { GoneReason } from "../protocol/observed.ts";
import { frameUrl } from "../frame-url.ts";
import { packFileOf } from "../found.ts";
import { oneBlockATask, type FrameHighlight } from "../frames-highlight.ts";
import { framesHighlight } from "../from-frames.ts";
import { apiFor, localHost, serveHost, type Caller, type HostApi, type HostClient, type HostSource } from "../host-api.ts";
import { withModuleFiles } from "./module-files.ts";
import { withUseHost, type UseHost } from "./use-host.ts";
import { ImageGate, type ImageGateOptions } from "../image-gate.ts";
import { messageOf } from "../message-of.ts";
import { MountSet } from "../mount-set.ts";
import { codeFor, Mounts } from "../mounts.ts";
import { OriginRequests } from "../origin-requests.ts";
import { confirmablePageOf, providerPageOf } from "../provider-page.ts";
import { readerClickIn } from "../reader-click-in.ts";
import { RefusedStyles, type RefusedStyle } from "../refused-styles.ts";
import type { Observer } from "../observer.ts";
import { cacheStorage, compiledWith, type CompiledCache } from "../compiled-cache.ts";
import { connectCompiler, type Compiler } from "../protocol/compiler.ts";
import { failureText } from "../protocol/parent-end.ts";
import { bindingOf, entryOf, fileKeyOf, HELLO, SANDBOX_VERSION, type ComponentCode, type ErrorReason, type FrameModes, type Level, type Libraries, type LibraryCode, type Scheme } from "../protocol/messages.ts";
import { frameUse } from "../use.ts";

type Place = NonNullable<HostComponent["module"]>;

/**
 * A built module: where it is served, with its file's hash, which the host checked when it got the pack; or its file
 * as a `Blob` the host has checked, as a resolver of registry packs gives it, which frames load as a `blob:` module.
 * A library pack's module is asked for the same way, and must be given as code. `undefined` when the host has none:
 * its uses show their fallbacks.
 */
export type ModuleSource = (module: Place) => { url: string; integrity: string } | { code: Blob } | undefined;

/** A built module's place in its pack, `pack@version/path`. */
const placeOf = ({ pack, version, path }: Place): string => `${pack}@${version}/${path}`;

export interface HostRuntimeOptions {
  /** Where the host serves the frame documents (`buildFrames`), ending in `/`: a full URL, or one relative to the page. */
  base: string;
  /** The host's own components, which run in its page: those the processor marks trusted. */
  trusted?: Readonly<Record<string, Mount>>;
  /**
   * What trusted components, and permissive components of packs given `host`, can call (spec §7.4): one API for all,
   * or a function that gives the API for each caller, the component the runtime serves and its use's box (`Caller`),
   * called when a permissive frame loads and when a trusted use mounts.
   */
  host?: HostSource;
  /** Where each built module is served, or its file; without it, a built module's uses show their fallbacks. */
  modules?: ModuleSource;
  /** The host's stylesheets, which every frame loads; served from the frames' origin. */
  stylesheets?: readonly string[];
  /**
   * The host's own URL schemes, such as `app` for its own pages and files (spec §15): the page's links, wiki links and
   * images may use them, in the host's page and in every frame. A click on such a link comes as `link`, as on any link;
   * such an image loads through `ownImages`. `javascript`, `vbscript`, `data`, `blob` and `file` can never be named.
   */
  ownSchemes?: readonly string[];
  /**
   * The file of an image of one of the host's own schemes (`ownSchemes`), by its `src` as the document has it, or
   * `undefined` when there is none: its alt text shows then. The page's frame shows it without ever seeing the scheme,
   * and the host's page shows it from a `blob:` URL. Without it, such an image shows only its alt text in a frame, and
   * loads from its `src` in the host's page.
   */
  ownImages?: (src: string) => Promise<Blob | undefined>;
  /**
   * Where the host serves the packs' files, ending in `/` (`/compmd/packs/`): a link or an image from a pack's definition
   * names one of them by its place (spec §12.3), which is its URL under this, in the host's page and in every frame.
   */
  packs?: string;
  /**
   * A file a frame may load of a pack fetched from a registry while the document is open, an image or a font's file,
   * by its place, which nothing serves under `packs`: `@compmd/registry`'s `resolvePacks` gives them (`files`), checked
   * against the pack's integrity. The page shows it from a `blob:` URL, and a page frame gets its file. A link to such
   * a pack's file has no file to open. (`packImages`, of images only, until 0.11.0.)
   */
  packFiles?: (place: string) => Blob | undefined;
  /**
   * Highlights the document's code blocks, in the host's page and for every frame, which asks the host's page for each
   * block's tokens (docs/host-highlighter.md): a host whose editor highlights with its own engine gives it here, so
   * its pages show the same colours. Without it, Shiki from the frames' `highlight.js`, loaded the first time a page
   * has a code block.
   */
  highlight?: CodeHighlighter;
  /**
   * Who asks the reader about the origins of the document's remote images, and where the answers are kept (spec §15):
   * the same as the host gives `loadData`, so one answer covers an origin's data and images. Each image of an origin
   * not configured is asked about the first time it is drawn; a host without a reader gives an `ask` that refuses.
   */
  origins?: ImageGateOptions;
  /**
   * Where compiled code is kept, by its source, so a component isn't compiled again in another document or view
   * (docs/hosting.md, decision 6): the page's Cache Storage by default (`cacheStorage`); `null` keeps nothing.
   */
  compiled?: CompiledCache | null;
  /** How long a frame may not answer before it is stopped, in ms (default 5000). */
  timeout?: number;
  /**
   * The largest file a component reads through a `file` param, in bytes (spec §7.4): 25 MB by default. A larger one
   * shows the use's fallback, with W133. A file only offered (`read: false`) has no cap.
   */
  fileCap?: number;
  /**
   * Offers the reader a use's file (`open`, spec §7.4), by the address its param names and its name, after a reader's
   * click the sandbox checked: for a host that saves files its own way, or wants a remote one saved rather than opened
   * as a link. Without it, a file the host gives or the page's origin serves is downloaded, and a remote one comes as
   * `link`.
   */
  openFile?: OpenFile;
  /** The document's relative destinations and the files the host gives of them, for its `file` params too. */
  folder?: DocumentFolder;
  /** The observer of the host's page, which records the document's frames, their messages and its components. */
  observer?: Observer;
  /**
   * The host's writer of the uses' state files (spec §7.4; docs/component-state.md): a use with one is in `edit`, and
   * its component's saves are written, in the host's page and from every frame, each checked here again. Without it,
   * every use is in `view`.
   */
  stateFiles?: StateFiles;
  /** Whether the host shows a read-only view at first (decision 7); `modes.readOnly` switches it. */
  readOnly?: boolean;
}

/** What a document's components do that the host hears of. */
export interface HostEvents {
  set(input: string, value: unknown): void;
  /** A framed use in example `example` set one of the example's inputs (spec §7.8). */
  exampleSet?(example: number, input: string, value: unknown): void;
  /** A link a reader clicked in a frame; the host shows its URL before it opens (spec §15 rule 4). */
  link(url: string): void;
  /** A component shows its fallback; `use` names the use, when it has one, for a later `recovered`. */
  error(component: string, reason: ErrorReason, message: string, use?: string): void;
  /** The use `use` of `component`, which failed, draws again. */
  recovered?(component: string, use: string): void;
  /** A framed use's component threw after its `mount` or `update` returned (spec §7.4): W118, its drawing kept. */
  uncaught?(component: string, message: string): void;
  /**
   * The host's page refused an inline style while trusted components were mounted there: its policy breaks the
   * promise that inline styles apply in a component's box (spec §7.4). Keep such a component in a frame, by giving
   * its pack a sandbox level, rather than loosening the page. Each refusal comes once, as the browser reports it.
   */
  refusedStyle?(refused: RefusedStyle): void;
  /** A use's frame took a new size from its box (the page's observer of it): the page settles again. */
  moved?(): void;
}

/** The trusted components, each with its box watched for refused inline styles. */
function watched(trusted: Readonly<Record<string, Mount>>, refused: RefusedStyles): Record<string, Mount> {
  return Object.fromEntries(Object.entries(trusted).map(([name, mount]) => [name, refused.watch(name, mount)]));
}


/**
 * `code` with what its component is beside its code: its pack, by which a permissive frame runs only its own pack's
 * code (spec §15); its `print`, which the frames read to print its uses' fallbacks (spec §7.3); and its example's
 * number, which the renderers find an example's components by (spec §7.8).
 */
const withIdentity = (code: ComponentCode | undefined, component: HostComponent): ComponentCode | undefined =>
  code && {
    ...code,
    ...(component.pack === undefined ? {} : { pack: component.pack }),
    ...(component.print === "fallback" ? { print: "fallback" as const } : {}),
    ...(component.example === undefined ? {} : { example: component.example }),
  };

/** A component's pack, and the version its module or source file names. */
const identityOf = ({ pack, module, place }: HostComponent): Pick<Caller, "pack" | "version"> => {
  const version = module?.version ?? place?.version;
  return { ...(pack === undefined ? {} : { pack }), ...(version === undefined ? {} : { version }) };
};

/** A level as a frame has it; a trusted component never runs in one. */
const levelOf = (trust: Trust): Level | "trusted" => trust.level;

/**
 * The host runtime of one document.
 *
 * @example
 * const runtime = new HostRuntime({ base: "/compmd/", trusted: { stars: react(Stars) } }, events);
 * await runtime.set(processed.hostComponents);
 * createPage(container, { components: runtime.mounts }).render(processed.expanded);
 */
export class HostRuntime {
  readonly #options: HostRuntimeOptions;
  readonly #events: HostEvents;
  readonly #mounts: Mounts;
  #code: ComponentCode[] = [];
  #trust = new Map<string, Trust>();
  #compiler: { compiler: Compiler; frame: HTMLIFrameElement; id: string | undefined } | undefined;
  #styles: readonly string[];
  /** Where compiled code is kept; `null` when nothing is. */
  readonly #compiled: CompiledCache | null;
  /** `host` for the trusted components in the host's page, when the host gives one API for all. */
  readonly #local: ReturnType<typeof localHost> | undefined;
  /**
   * What sends an event to each permissive frame given `host`, and to each trusted use's own `host`, while it is on
   * the page.
   */
  readonly #frameEvents = new Set<(event: string, data: unknown) => void>();
  /** Each component's pack and version, by entry, which its caller names. */
  #identity = new Map<string, Pick<Caller, "pack" | "version">>();
  /** The host's own URL schemes, checked. */
  readonly schemes: readonly string[];
  /** The components whose uses print their fallback, as `set` last gave them. */
  #printing = new Set<string>();
  /** The gate the document's images pass, in the host's page and its page frame (spec §15). */
  readonly gate: ImageGate;
  /** What highlights the document's code blocks in the host's page. */
  readonly highlight: CodeHighlighter;
  /** What answers a frame's code blocks: `highlight`, one block a task across the window's frames. */
  readonly framesHighlight: FrameHighlight;
  /** The uses' files, got in the host's page for it and every frame (spec §7.4). */
  readonly files: HostFiles;
  /**
   * The document's modes (docs/component-state.md, decisions 7 and 16): the host's writer, its read-only view and a
   * print, for the page in the host's page and every frame, which writes their saves.
   */
  readonly modes: Modes;
  /** What tells each frame why its uses may not save, while it is on the page. */
  readonly #modeListeners = new Set<(modes: FrameModes) => void>();

  /** @throws Error when `options.ownSchemes` names something that isn't a scheme, or one a host can't name. */
  constructor(options: HostRuntimeOptions, events: HostEvents) {
    this.#options = options;
    this.#events = events;
    this.schemes = ownSchemes(options.ownSchemes ?? []);
    this.gate = new ImageGate(options.origins);
    this.highlight = options.highlight ?? framesHighlight(options.base);
    this.framesHighlight = oneBlockATask(this.highlight);
    const packs = options.packs === undefined ? undefined : { at: options.packs, files: options.packFiles };
    this.files = new HostFiles(fetch, document.baseURI, { schemes: this.schemes, file: options.ownImages }, this.gate, packs, options.folder, options.fileCap);
    this.#styles = options.stylesheets ?? [];
    this.modes = new Modes(window, options.stateFiles, options.readOnly === true);
    this.modes.follow({
      remode: () => {
        this.#sendModes();
      },
    });
    this.#compiled = options.compiled === undefined ? cacheStorage() : options.compiled;
    const source = options.host;
    this.#local = source && typeof source !== "function" ? localHost(source) : undefined;
    const trusted = typeof source === "function" ? this.#withCallers(options.trusted ?? {}, source) : (options.trusted ?? {});
    this.#mounts = new Mounts({
      here: "host",
      inline: MountSet.of(watched(trusted, new RefusedStyles((refused) => this.#events.refusedStyle?.(refused)))),
      frame: (target, node, inputs, component, fallback, expand) => this.#frame(target, node, inputs, component, fallback, expand),
      report: (component, reason, message) => {
        this.#fallback(component, reason, message);
      },
      ...(options.observer ? { observer: options.observer } : {}),
    });
  }

  /** The components for a renderer in the host's page, the same object as they change. */
  get mounts(): Record<string, Mount> {
    return this.#mounts.mounts;
  }

  /** Each example's components (spec §7.8), by its number, for a renderer's `examples`; the same object as they change. */
  get examples(): Record<number, Record<string, Mount>> {
    return this.#mounts.examples;
  }

  /** What each frame of the document runs, as `set` last made it. */
  get code(): readonly ComponentCode[] {
    return this.#code;
  }

  /** `host` for the trusted components in the host's page; `undefined` when the host gives none. */
  get host(): HostClient | undefined {
    return this.#local?.client;
  }

  /**
   * Sends the host's event `event` with `data`, which must be copyable, to every component given `host`: the trusted
   * ones in the host's page, and those of permissive frames of packs given it. Strict components never hear it.
   */
  emit(event: string, data: unknown): void {
    this.#local?.emit(event, data);
    for (const send of this.#frameEvents) send(event, data);
  }

  /** The document's components are now `components`: resolves once each is compiled, or has failed. */
  async set(components: readonly HostComponent[]): Promise<void> {
    // Trust by entry, as the code is: a document's `chart` and an example's are two components, each of its own trust
    // (B7). Print stays by name, as the renderer asks it; one printed as its fallback in error is only on paper.
    this.#trust = new Map(components.map((component) => [entryOf(component), component.trust]));
    this.#identity = new Map(components.map((component) => [entryOf(component), identityOf(component)]));
    this.#printing = new Set(components.filter((component) => component.print === "fallback").map((component) => component.name));
    const code = await Promise.all(components.map(async (component) => withIdentity(await this.#codeOf(component), component)));
    // A component whose code didn't compile or has no URL is left out: its uses show their fallbacks, as missing.
    this.#code = code.filter((component) => component !== undefined);
    this.#mounts.set(this.#code);
    // The host's writer answers by component: another set of them may have other answers.
    this.#sendModes();
  }

  /**
   * Why the uses in a frame may not save, as the document's modes have it now: every use's reason (a print, a
   * read-only view, no writer), and those the host's writer gives the document's components by name. The frame works
   * out the rest, a state file it can't write, and the parent checks each save again.
   */
  frameModes(): FrameModes {
    const reason = this.modes.pageReason();
    const reasons: Record<string, ViewReason> = {};
    for (const { name } of this.#code) {
      const given = this.modes.componentReason(name);
      if (given !== undefined) reasons[name] = given;
    }
    return { ...(reason === undefined ? {} : { reason }), ...(Object.keys(reasons).length > 0 ? { reasons } : {}) };
  }

  /** Calls `listener` with `frameModes` each time they may have changed, until the returned function stops it. */
  onModes(listener: (modes: FrameModes) => void): () => void {
    this.#modeListeners.add(listener);
    return () => {
      this.#modeListeners.delete(listener);
    };
  }

  #sendModes(): void {
    if (this.#modeListeners.size === 0) return;
    const modes = this.frameModes();
    for (const listener of this.#modeListeners) listener(modes);
  }

  /** Writes a save a frame's parent end let through: checked again for the use's mode and the cap (`Modes.write`). */
  save(component: string, param: FileParam, contents: Blob): Promise<void> {
    return this.modes.write(component, param, contents);
  }

  /** Whether the uses of the component `name` print their fallback (its signature's `print`, spec §7.3). */
  printsFallback(name: string): boolean {
    return this.#printing.has(name);
  }

  /**
   * Offers the reader `param`'s file (`open`, spec §7.4), when the host's page has a reader's click now. The caller has
   * checked that `param` is a file param of what it sent the component's window.
   */
  offer(param: FileParam, how?: FileOffer): void {
    void offerFile(window, this.files, param, how, this.#options.openFile, (url) => {
      this.#events.link(url);
    });
  }

  /**
   * The answer for `param` of a use of `component` in the host's page: a page's address unasked unless the component
   * is trusted, which makes its own frames (spec §15). A trusted component runs only in the document, never an example.
   */
  answer(param: FileParam, component: string): Promise<FileAnswer> {
    return this.files.answer(param, this.#trust.get(component)?.level !== "trusted");
  }

  /** The answers for `params`, by `fileKeyOf`, as a use frame gets them with its part, a page's address unasked. */
  async #answers(params: readonly FileParam[]): Promise<Record<string, FileAnswer>> {
    return Object.fromEntries(await Promise.all(params.map(async (param) => [fileKeyOf(param), await this.files.answer(param, true)] as const)));
  }

  /**
   * Mounts one use in `target`, inline or in a frame of its level, as an editor's widget does; the handle updates and
   * removes it.
   */
  mountUse(target: HTMLElement, node: ExpandedUse, inputs: Readonly<Record<string, ExpandedInput>>): { update(node: ExpandedUse, inputs: Readonly<Record<string, ExpandedInput>>): void; destroy(): void } {
    const region = createRegion(target, {
      components: this.mounts,
      onSet: (input, value) => {
        this.#events.set(input, value);
      },
      onError: (error) => {
        if ("component" in error) this.#fallback(error.component, error.reason, fallbackMessage(error), error.use);
      },
      onRecovered: ({ component, use }) => {
        this.#events.recovered?.(component, use);
      },
      ownSchemes: this.schemes,
      ...(this.#options.packs === undefined ? {} : { packFile: packFileOf(this.#options.packs) }),
      printsFallback: (name) => this.printsFallback(name),
      files: (param, component) => this.answer(param, component),
      openFile: (param, how) => {
        this.offer(param, how);
      },
      modes: this.modes,
      ...(this.#local ? { host: this.#local.client } : {}),
    });
    region.render([node], { inputs: { ...inputs } });
    return {
      update: (next, nextInputs) => {
        region.render([next], { inputs: { ...nextInputs } });
      },
      destroy: () => {
        region.destroy();
      },
    };
  }

  /** The host's stylesheets for the document's frames, in place of `stylesheets`. */
  styles(urls: readonly string[]): void {
    this.#styles = urls;
    this.#mounts.styles(urls);
  }

  /** Gives the document's frames the page's theme tokens (spec §9.4), which their documents don't inherit. */
  theme(tokens: Readonly<Record<string, string>>): void {
    this.#mounts.theme(tokens);
  }

  /** Gives the document's frames the page's colour scheme, which their documents don't inherit either. */
  scheme(scheme: Scheme): void {
    this.#mounts.scheme(scheme);
  }

  /** The host's theme changed around the document's use frames: each reads its box's type again. */
  restyle(): void {
    this.#mounts.restyle();
  }

  /** The document's use frames in the host's page now, each of which says when it has settled. */
  frames(): Iterable<{ settled(): Promise<void> }> {
    return this.#mounts.frames();
  }

  destroy(): void {
    this.#closeCompiler("removed");
    this.modes.destroy();
    this.#modeListeners.clear();
  }

  /** Removes the compile frame, for `why`: the next compile makes another. */
  #closeCompiler(why: GoneReason): void {
    this.#compiler?.compiler.close();
    this.#compiler?.frame.remove();
    if (this.#compiler?.id !== undefined) this.#options.observer?.gone(this.#compiler.id, why);
    this.#compiler = undefined;
  }

  /** The caller of the component `name` at `entry`, at `level`, whose use's box is `element`: as the runtime knows it. */
  #callerOf(entry: string, name: string, level: Caller["level"], element: Element): Caller {
    return { component: name, ...this.#identity.get(entry), level, element };
  }

  /** The trusted components, each use with a `host` of its own, from what `source` gives its caller. */
  #withCallers(trusted: Readonly<Record<string, Mount>>, source: (caller: Caller) => HostApi): Record<string, Mount> {
    const useHost = (name: string, box: Element): UseHost => {
      const { client, emit } = localHost(source(this.#callerOf(name, name, "trusted", box)));
      this.#frameEvents.add(emit);
      return {
        client,
        release: () => {
          this.#frameEvents.delete(emit);
        },
      };
    };
    return Object.fromEntries(Object.entries(trusted).map(([name, mount]) => [name, withUseHost(mount, (box) => useHost(name, box))]));
  }

  /** A component shows its fallback in the host's page, or none of its uses can: its code failed. */
  #fallback(component: string, reason: ErrorReason, message: string, use?: string): void {
    this.#options.observer?.fallback(component, reason, message);
    this.#events.error(component, reason, message, use);
  }

  async #codeOf(component: HostComponent): Promise<ComponentCode | undefined> {
    const level = levelOf(component.trust);
    if (level === "trusted") return { name: component.name, level };
    // A component the host implements has no code: below the trusted level its uses show their fallbacks (decision 11).
    if (component.language === undefined) return { name: component.name, level };
    const given = this.#given(component);
    if (typeof given === "string") {
      this.#fallback(component.name, "failed", given);
      return undefined;
    }
    const withLibraries = Object.keys(given.libraries).length > 0 ? { libraries: given.libraries } : {};
    if ("module" in given) {
      const { module, place } = given;
      return "code" in module ? { name: component.name, level, binding: "plain", code: module.code, place, ...withLibraries } : { name: component.name, level, module };
    }
    const compiled = this.#compiledAhead(component, given.libraries);
    if (compiled) {
      const binding = bindingOf(component.language);
      return { name: component.name, level, module: compiled, ...(binding === "plain" ? {} : { binding }) };
    }
    // Plain JavaScript compiles to itself: it skips the compile frame, which would only boot to give it back. One
    // naming a runtime still goes there, which says the frames have none for it.
    if (component.language === "js" && !component.runtime) return { name: component.name, level, binding: "plain", code: component.code, ...withLibraries };
    try {
      const request = { name: component.name, language: component.language, code: component.code, ...(component.runtime ? { runtime: component.runtime } : {}) };
      const { code, css } = await compiledWith(this.#compiled, request, (asked) => this.#compilerFor().compile(asked));
      return { name: component.name, level, binding: bindingOf(component.language), code, ...(css === undefined ? {} : { css }), ...withLibraries };
    } catch (error) {
      this.#fallback(component.name, "failed", messageOf(error));
      return undefined;
    }
  }

  /**
   * What the host gives for `component`: the modules of the library packs it imports, and a built module's file or
   * URL, with its place; why not, when one of them isn't given as a frame needs it.
   */
  #given(component: HostComponent): { libraries: Libraries } | { libraries: Libraries; module: NonNullable<ReturnType<ModuleSource>>; place: string } | string {
    const libraries = this.#librariesOf(component.libraries);
    if (typeof libraries === "string") return libraries;
    if (!component.module) return { libraries };
    const place = placeOf(component.module);
    const module = this.#options.modules?.(component.module);
    if (!module) return `no URL for \`${place}\``;
    const names = Object.keys(libraries).map((name) => `\`${name}\``);
    if ("url" in module && names.length > 0) return `\`${place}\` loads by its URL, so its imports of library packs (${names.join(", ")}) can't be written: give it as code`;
    return { libraries, module, place };
  }

  /**
   * The module the host compiled ahead from `component`'s source in its pack (spec §6.4), by its URL; none when the
   * host has none, or when it imports library packs, whose imports a frame writes into code it holds
   * (docs/hosting.md, H5): then `code` is compiled.
   */
  #compiledAhead(component: HostComponent, libraries: Libraries): { url: string; integrity: string } | undefined {
    if (!component.place || Object.keys(libraries).length > 0) return undefined;
    const module = this.#options.modules?.(component.place);
    return module && "url" in module ? { url: module.url, integrity: module.integrity } : undefined;
  }

  /**
   * The library packs `libraries` names, as frames get them, each module's file from `modules`; why not, when one
   * isn't given as code, which a frame needs to write the imports of it (docs/sharing-library-packs.md, decision 8).
   */
  #librariesOf(libraries: HostComponent["libraries"]): Libraries | string {
    const found: Record<string, LibraryCode> = {};
    for (const [name, module] of Object.entries(libraries ?? {})) {
      const place = placeOf(module);
      const source = this.#options.modules?.(module);
      if (!source || !("code" in source)) return `the library pack \`${place}\` isn't given as code, which a frame needs to load it`;
      const own = this.#librariesOf(module.libraries);
      if (typeof own === "string") return own;
      found[name] = { place, code: source.code, ...(Object.keys(own).length > 0 ? { libraries: own } : {}) };
    }
    return found;
  }

  /** The document's compile frame, a hidden strict frame that runs no components, made the first time it's needed. */
  #compilerFor(): Compiler {
    if (this.#compiler) return this.#compiler.compiler;
    const frame = sandboxedFrame(document, "compile");
    frame.hidden = true;
    // Hidden whatever the host's page styles iframes with: an author rule (`iframe { display: block }`) beats `hidden`.
    frame.style.display = "none";
    const { port1, port2 } = new MessageChannel();
    const url = frameUrl(this.#options.base, "strict.html");
    const { observer } = this.#options;
    const id = observer?.frame("strict", { kind: "compile" });
    const ready = { timeout: this.#options.timeout ?? 5000, url };
    const compiler = connectCompiler(observer && id !== undefined ? observer.port(id, port1) : port1, { ready });
    // Greeted once: a second load is its code navigating it, or the frame moved. Its requests fail, and the next
    // compile makes a new compile frame (docs/running-components-in-the-sandbox.md, decision 10).
    const loads = followLoads(frame, url, {
      started: () => frame.contentWindow?.postMessage({ type: HELLO, version: SANDBOX_VERSION }, "*", [port2]),
      other: () => {
        loads.stop();
        compiler.fail(new Error(`the compile frame ${failureText({ reason: "navigated" }, url)}`));
        this.#closeCompiler("navigated");
      },
    });
    loads.load();
    document.body.append(frame);
    this.#compiler = { compiler, frame, id };
    return compiler;
  }

  #frame(target: Element, node: ExpandedUse, inputs: Readonly<Record<string, ExpandedInput>>, component: ComponentCode, fallback: Element, expand: (on: boolean) => void) {
    const level = component.level === "permissive" ? "permissive" : "strict";
    const trust = this.#trust.get(entryOf(component));
    const permissive = trust?.level === "permissive" ? trust : undefined;
    const source = this.#options.host;
    /** The port this frame's `host` is served on, and what sends it the host's events: one at a time, its last load's. */
    let served: { port: MessagePort; send: (event: string, data: unknown) => void } | undefined;
    const unserve = () => {
      if (!served) return;
      this.#frameEvents.delete(served.send);
      served.port.close();
      served = undefined;
    };
    let failed: (message: string, reason: "threw" | "failed") => void = () => undefined;
    const url = frameUrl(this.#options.base, `${level}.html`);
    /** The frame's requests to ask the reader about an origin its use's files were refused for. */
    const requests = new OriginRequests(this.gate);
    const frame = frameUse(target, {
      url,
      level,
      code: codeFor(this.#code, level, component.pack),
      withFiles: (needed) => withModuleFiles(needed, url),
      node,
      inputs,
      fallback,
      ...(component.example === undefined ? {} : { example: component.example }),
      ...(permissive ? { network: permissive.network } : {}),
      ...(permissive?.host && source
        ? {
            host: () => {
              unserve();
              const { port1, port2 } = new MessageChannel();
              // The caller is the runtime's: the component this frame is for, never what its code says it is.
              const api = apiFor(source, this.#callerOf(entryOf(component), component.name, "permissive", target));
              served = { port: port1, send: serveHost(port1, api) };
              this.#frameEvents.add(served.send);
              return port2;
            },
          }
        : {}),
      styles: this.#styles,
      schemes: this.schemes,
      ...(this.#options.packs === undefined ? {} : { packs: this.#options.packs }),
      highlight: this.framesHighlight,
      files: (params) => this.#answers(params),
      // Each on the reader's click in this use's frame, never one elsewhere on the page (spec §7.4).
      open: (param, how) => {
        if (readerClickIn(frame.iframe)) this.offer(param, how);
      },
      // The use's box in this page expands.
      expand: (on) => {
        if (readerClickIn(frame.iframe)) expand(on);
      },
      // A permissive use's page, of an origin its pack is given, framed in its box as soon as it asks: the host chose
      // that by giving the pack the origin. A strict use's `https:` page waits for the reader to confirm it, its full
      // address shown, on the host's own button. Any other ask shows the host's notice with the use's fallback, only on
      // the reader's click in the box, so no component fills its box with the notice (docs/embeds.md, decisions 2 and
      // 6; T15 to T17).
      frame: (url, allow) => {
        const page = permissive ? providerPageOf(url, permissive.network, allow) : undefined;
        const confirmable = permissive ? undefined : confirmablePageOf(url, allow);
        if (page) frame.showPage(page);
        else if (confirmable) frame.confirmPage(confirmable);
        else if (readerClickIn(frame.iframe)) frame.showRefusal();
      },
      allowOrigin: (origin) => void requests.ask(origin),
      // Each save checked by the frame's parent end (`FrameSaves`), then for the use's mode and the cap.
      save: (name, param, contents) => this.save(name, param, contents),
      modes: this.frameModes(),
      ping: { every: 1000, timeout: this.#options.timeout ?? 5000 },
      ...(this.#options.observer ? { observer: this.#options.observer } : {}),
      moved: () => this.#events.moved?.(),
      on: {
        // A use in an example sets the example's input, never the document's of the same name (spec §7.8).
        set: ({ input, value }) => {
          if (component.example === undefined) this.#events.set(input, value);
          else this.#events.exampleSet?.(component.example, input, value);
        },
        link: ({ url }) => {
          this.#events.link(url);
        },
        error: ({ reason, component: name, message, use }) => {
          this.#events.error(name ?? component.name, reason, message, use);
        },
        recovered: ({ component: name, use }) => {
          this.#events.recovered?.(name, use);
        },
        uncaught: ({ message }) => {
          this.#events.uncaught?.(component.name, message);
        },
        failed: (failure) => {
          const message = `its frame ${failureText(failure, url)}`;
          // The host's page says why too: a frame that never loaded has nothing of its own in the console.
          if (failure.reason === "unloaded") console.error(`CompMD: ${component.name}: ${message}`);
          failed(message, failure.reason === "unloaded" ? "failed" : "threw");
        },
      },
    });
    const unfollowAllowed = this.gate.onAllowed((origin) => {
      frame.allowed(origin);
    });
    const unfollowChanged = this.files.onChanged((urls) => {
      frame.filesChanged((param) => this.files.isAt(param, urls));
    });
    const unfollowModes = this.onModes((modes) => {
      frame.mode(modes);
    });
    return {
      update: (next: ExpandedUse, nextInputs: Readonly<Record<string, ExpandedInput>>) => {
        frame.update(next, nextInputs);
      },
      destroy: () => {
        unfollowAllowed();
        unfollowChanged();
        unfollowModes();
        unserve();
        frame.destroy();
      },
      code: (next: readonly ComponentCode[]) => {
        frame.code(codeFor(next, level, component.pack));
      },
      theme: (tokens: Readonly<Record<string, string>>) => {
        frame.theme(tokens);
      },
      styles: (urls: readonly string[]) => {
        frame.styles(urls);
      },
      scheme: (scheme: Scheme) => {
        frame.scheme(scheme);
      },
      restyle: () => {
        frame.restyle();
      },
      expanded: (on: boolean) => {
        frame.expanded(on);
      },
      failed: (listener: (message: string, reason: "threw" | "failed") => void) => {
        failed = listener;
      },
      settled: () => frame.settled(),
    };
  }
}
