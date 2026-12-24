<!-- The preview (docs/editor-support.md, decision 8): the document's page full window, as the writer's editor has it, and
     the CompMD Inspector behind a tab, on the view the page renders. It has no text of its own: the server's events
     bring each change, which the Developer Tools' worker processes and the page splices, as the editor's do. -->
<script lang="ts">
  import type { Request } from "@compmd/processor";
  import { createSandbox, type DocumentFolderOptions, type SandboxOptions, type View, type ViewOptions } from "@compmd/sandbox";
  import { untrack } from "svelte";
  import type { DevtoolsDocument } from "./document.ts";
  import { Editor } from "./editor.ts";
  import { Follower, type WriterChange } from "./follow.ts";
  import { chosenHostStyle, keepHostStyle } from "./host-style-choice.ts";
  import { HOST_STYLES, hostStyleUrl, type HostStyle } from "./host-styles.ts";
  import Inspector from "./Inspector.svelte";
  import { followPlace } from "./page-place.ts";
  import { projectFileUrl } from "./project-file-url.ts";
  import type { Registries, RegistryConfig } from "./protocol.ts";

  interface Props {
    sandbox: SandboxOptions;
    events?: string;
    files?: string;
    request: () => Promise<Request>;
    registries?: Registries;
    stylesheets?: readonly string[];
    hostStyles?: string;
    inspector?: boolean;
    resolve?: DocumentFolderOptions["resolve"];
    wikiLink?: DocumentFolderOptions["wikiLink"];
    stateFiles?: ViewOptions["stateFiles"];
  }

  let { sandbox: sandboxOptions, events, files, request, registries, stylesheets = [], hostStyles, inspector: withInspector = true, resolve, wikiLink, stateFiles }: Props = $props();

  /** In host mode the page's uses are in this document, so their boxes can be outlined; in a frame they can't. */
  const hostMode = untrack(() => sandboxOptions.page === "host");

  let tab: "page" | "inspector" = $state("page");
  /** The page's colour scheme: the reader's, or one chosen; and whether each use's box is outlined. */
  let scheme: "light dark" | "light" | "dark" = $state("light dark");
  let boxes = $state(false);
  /** The host style the page shows in, when the page offers them: the one the writer chose last, kept between runs. */
  let hostStyle: HostStyle = $state(chosenHostStyle(document) ?? HOST_STYLES[0].id);
  /** The pane the page scrolls in: in host mode, the page's body. */
  let pagePane: HTMLElement | undefined = $state();
  let pageContainer: HTMLElement | undefined;
  /** The links this preview gave its shadow root, in host mode. */
  let linked: HTMLLinkElement[] = [];

  /** The page's stylesheets: the page's own, then the host style chosen, where the page offers them. */
  const pageStylesheets = (): string[] => [...stylesheets, ...(hostStyles === undefined ? [] : [hostStyleUrl(hostStyles, hostStyle)])];
  /** Why the document couldn't be had from the server, until the next change. */
  let failure: string | undefined = $state();
  /** The page, and the document as it is now, which the Inspector processes again for its views. */
  let page: View | undefined = $state.raw();
  let inspected: DevtoolsDocument | undefined = $state.raw();
  let inspector: { open(document: DevtoolsDocument): void } | undefined = $state();

  /** Opens the page in `container`, follows the server's events, and gives what closes them. */
  function start(container: HTMLElement): () => void {
    pageContainer = container;
    const fetchedModules = new Map<string, Blob>();
    const sandbox = createSandbox({
      ...sandboxOptions,
      modules: (place) => {
        const code = fetchedModules.get(`${place.pack}@${place.version}/${place.path}`);
        return code ? { code } : sandboxOptions.modules?.(place);
      },
    });
    const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    if (registries) worker.postMessage({ type: "registry", ...registries } satisfies RegistryConfig);
    const view = sandbox.open(container, { components: [], resolve, wikiLink, stateFiles });
    page = view;
    applyStylesheets();
    // A reader's click in a component, which the sandbox passes on: to another site, or to another document of the
    // project, never to a script or any other page of the host's own.
    view.on("link", ({ url }) => {
      const to = new URL(url, document.baseURI);
      if (files !== undefined && to.href.startsWith(files) && /\.md$/i.test(to.pathname)) location.assign(to);
      else if (/^(https?|mailto):/i.test(url)) window.open(url, "_blank", "noopener,noreferrer");
    });
    const editor: Editor = new Editor(
      worker,
      view,
      () => {
        const document = editor.document;
        if (!document) return;
        inspected = { request: document };
        inspector?.open(inspected);
      },
      fetchedModules,
    );
    if (events === undefined) {
      // A document of its own, not a writer's: opened once, as its request gives it.
      request().then(
        (document) => {
          editor.open({ request: document });
        },
        (error: unknown) => (failure = `the document couldn't be had: ${error instanceof Error ? error.message : String(error)}`),
      );
      return () => {
        view.destroy();
        worker.terminate();
      };
    }
    // In host mode the page is here, so its headings and the pane it scrolls in, the container's parent, can be reached.
    const pane = hostMode ? container.parentElement : null;
    const place = pane ? followPlace(pane, container.getRootNode() as ShadowRoot) : undefined;
    let arrived = false;
    view.on("rendered", () => {
      if (arrived) return;
      arrived = true;
      void view.settled().then(place?.arrive);
    });
    const follower = new Follower(editor, view, request, (message) => (failure = message));
    const source = new EventSource(events);
    source.addEventListener("change", ({ data }: MessageEvent<string>) => {
      failure = undefined;
      follower.change(JSON.parse(data) as WriterChange);
    });
    source.addEventListener("reload", () => {
      follower.reload();
    });
    // Files the page was served changed on disk: its images and uses that read them ask for them again.
    source.addEventListener("files", ({ data }: MessageEvent<string>) => {
      if (files === undefined) return;
      const { paths } = JSON.parse(data) as { paths: string[] };
      view.filesChanged(paths.map((path) => projectFileUrl(path, files)));
    });
    return () => {
      place?.stop();
      source.close();
      view.destroy();
      worker.terminate();
    };
  }

  /**
   * Gives the page its stylesheets: a frame's page links them itself, and so does each use's frame; a page in host mode
   * is in this shadow root, which the host's own sheets don't reach, so they are linked here, in place of those before.
   */
  function applyStylesheets(): void {
    const urls = pageStylesheets();
    if (hostMode && pageContainer) {
      for (const link of linked) link.remove();
      linked = linkStylesheets(pageContainer, urls);
      // Once they apply, the page's look changed as a host's theme does: the uses read their boxes' type again.
      void Promise.all(linked.map(loaded)).then(() => page?.scheme());
    }
    page?.styles(urls);
  }

  /** When `link`'s stylesheet, and those it imports, have loaded, or failed to. */
  const loaded = (link: HTMLLinkElement): Promise<void> =>
    new Promise((resolve) => {
      link.addEventListener("load", () => resolve(), { once: true });
      link.addEventListener("error", () => resolve(), { once: true });
    });

  /** Links each of `urls` in the root `container` is in, before what it holds, and gives the links. */
  function linkStylesheets(container: HTMLElement, urls: readonly string[]): HTMLLinkElement[] {
    const root = container.getRootNode() as ShadowRoot | Document;
    const parent = "host" in root ? root : root.head;
    const links = urls.map((href) => Object.assign(container.ownerDocument.createElement("link"), { rel: "stylesheet", href }));
    parent.prepend(...links);
    return links;
  }

  /** The page shows in the host style chosen, which is kept for the next time. */
  function switchHostStyle(): void {
    keepHostStyle(document, hostStyle);
    applyStylesheets();
  }

  /** The page takes the scheme chosen, and its frames follow: on its pane, which a host style's body colours. */
  function switchScheme(): void {
    if (pagePane) pagePane.style.colorScheme = scheme;
    page?.scheme();
  }
</script>

<div class="devtools preview">
  {#if withInspector}
  <div class="tab-bar">
    <div class="tabs" role="tablist" aria-label="The preview">
      <button type="button" role="tab" aria-selected={tab === "page"} onclick={() => (tab = "page")}>Page</button>
      <button type="button" role="tab" aria-selected={tab === "inspector"} onclick={() => (tab = "inspector")}>CompMD Inspector</button>
    </div>
    <div class="page-controls">
      {#if hostMode}
        <label><input type="checkbox" bind:checked={boxes} /> Show boxes</label>
      {/if}
      {#if hostStyles !== undefined}
        <label title="The page's look is its host's, not the document's: try the stylesheets a host might give it."
          >Host style
          <select bind:value={hostStyle} onchange={switchHostStyle}>
            {#each HOST_STYLES as { id, label } (id)}
              <option value={id}>{label}</option>
            {/each}
          </select></label
        >
      {/if}
      <label
        >Colour scheme
        <select bind:value={scheme} onchange={switchScheme}>
          <option value="light dark">The reader's</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select></label
      >
    </div>
  </div>
  {/if}
  {#if failure}
    <p class="preview-failure" role="alert">{failure}</p>
  {/if}
  <div class="preview-page" class:host-body={hostMode} hidden={tab !== "page"} bind:this={pagePane}>
    <div class="page-frame" class:host-page={hostMode} class:show-boxes={boxes} {@attach (container) => untrack(() => start(container))}></div>
  </div>
  {#if withInspector && page && inspected}
    <div class="preview-inspector" hidden={tab !== "inspector"}>
      <Inspector bind:this={inspector} view={page} document={inspected} />
    </div>
  {/if}
</div>
