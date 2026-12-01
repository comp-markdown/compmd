<!-- The playground: the CompMD website's page that embeds the Developer Tools (`@compmd/devtools`). It keeps what is the
     site's: the header with the menu of documents and the host's stylesheets the author can try, the About, the links
     and the footer. The tools open the chosen document, with the playground's sandbox and its registry. -->
<script lang="ts">
  import { HOST_STYLES, hostStyleOf, hostStyleUrl, mountDevtools, type DevtoolsHandle, type HostStyle, type Registries } from "@compmd/devtools";
  import { NpmRegistry } from "@compmd/registry";
  import { untrack } from "svelte";
  import { registry, sandbox } from "virtual:compmd";
  import { EXAMPLES, exampleIndex, type Example } from "./documents.ts";
  import { addressOf as packAddressOf, INDEX, listedDemo, listedPackOf, openingDemo, unopenedDemo } from "./listed-pack.ts";
  import { keep, recall } from "./stored.ts";
  // The site's own header and footer, so the playground is one of its pages.
  import Footer from "../../src/Footer.svelte";
  import Header from "../../src/Header.svelte";

  /** The listed pack whose demo `?pack=` opens, read from the pack index: the Components page's Try it. */
  const listed = listedPackOf(location.search);
  /** The menu: that demo first, when the address names one, then the playground's documents. Raw: the tools send them to their worker. */
  const menu: Example[] = listed ? [openingDemo(listed), ...EXAMPLES] : EXAMPLES;
  let documents: Example[] = $state.raw(menu);
  let chosen = $state(exampleIndex(new URLSearchParams(location.search).get("doc"), menu));
  const example = $derived(documents[chosen]);

  /** Reads the listed pack's demo, or why it can't be had, into the menu's first place, and opens it there if it is chosen. */
  async function openListed(): Promise<void> {
    if (!listed) return;
    const demo = await listedDemo(listed, INDEX, (url) => fetch(url)).catch((error: unknown) => unopenedDemo(listed, error instanceof Error ? error.message : String(error)));
    documents = [demo, ...documents.slice(1)];
    if (chosen === 0) tools?.open(demo);
  }

  /**
   * The host's stylesheet the page shows in, remembered between visits: one of the Developer Tools' host styles, which
   * the site serves beside the playground (`host-styles/`), and the page's frame links. The tools' editor has no menu of
   * its own for them: this one, in the site's header, is the only one.
   */
  const STYLE_KEY = "compmd-editor-host-style";
  let hostStyle: HostStyle = $state(hostStyleOf(recall(STYLE_KEY)) ?? HOST_STYLES[0].id);
  const stylesheetOf = (style: HostStyle): string[] => [hostStyleUrl(new URL("host-styles/", location.href).href, style)];

  /** The registries the configuration names, which the tools fetch the packs a document imports from. */
  const registries: Registries | undefined = registry && {
    registries: Object.fromEntries(Object.entries(registry.registries).flatMap(([scope, each]) => (each instanceof NpmRegistry ? [[scope, each.url]] : []))),
    fetch: registry.fetch,
    ...(registry.maxPackSize === undefined ? {} : { maxPackSize: registry.maxPackSize }),
  };

  /** The tools, in their element, with the document `?doc=` names and the passage `?select=` names. */
  let tools: DevtoolsHandle | undefined;
  function attach(element: HTMLElement): () => void {
    const first = documents[chosen];
    if (!first) return () => undefined;
    const select = /[?&]select=([^&]*)/.exec(location.search)?.[1];
    tools = mountDevtools(element, {
      sandbox,
      document: first,
      ...(registries ? { registries } : {}),
      stylesheets: stylesheetOf(hostStyle),
      ...(select === undefined ? {} : { select }),
      shareLink: (passage) => `${location.origin}${location.pathname}${addressOf(example)}&select=${passage}`,
      // The tools' Packs tab: a pack's demo opens as the Components page's Try it does, at its `?pack=`.
      packIndex: { root: INDEX, openDemo: (name) => location.assign(packAddressOf({ name })) },
    });
    // For the bench, which reads the editor's timings.
    (window as { compmdEditor?: DevtoolsHandle }).compmdEditor = tools;
    void openListed();
    return () => {
      tools?.destroy();
      tools = undefined;
    };
  }

  /** The page's address for `document`: `?doc=<id>`, or a listed pack's demo's `?pack=`. */
  const addressOf = (document: Example | undefined): string => document?.address ?? `?doc=${document?.id ?? ""}`;

  /** The page's address for the chosen document, so the address bar holds a link to it. */
  function showChosen(): void {
    if (!example) return;
    const url = new URL(location.href);
    url.search = addressOf(example);
    history.pushState(null, "", url);
  }

  /** Back and forward reopen the document the address names. */
  function openFromAddress(): void {
    chosen = exampleIndex(new URLSearchParams(location.search).get("doc"), documents);
    if (example) tools?.open(example);
  }

  $effect(() => {
    keep(STYLE_KEY, hostStyle);
    tools?.styles(stylesheetOf(hostStyle));
  });

  /** The CompMD website, which the playground is part of, at `playground/`: relative, so the links work wherever the site is published. */
  const SITE = "../";
</script>

<svelte:window onpopstate={openFromAddress} />

<Header root={SITE} current="playground" />

<div class="toolbar">
  <div class="title">
    <h1>Playground</h1>
    <p class="tagline">Write CompMD on the left, see the page on the right.</p>
  </div>
  <label class="document">
    <span>Document</span>
    <select
      bind:value={chosen}
      onchange={() => {
        if (example) tools?.open(example);
        showChosen();
      }}
    >
      {#each documents as each, i (each.id)}
        <option value={i}>{each.name}</option>
      {/each}
    </select>
  </label>
  <label class="document" title="The page's look is its host's, not the document's: try the stylesheets a host might give it.">
    <span>Host stylesheet</span>
    <select bind:value={hostStyle}>
      {#each HOST_STYLES as { id, label } (id)}
        <option value={id}>{label}</option>
      {/each}
    </select>
  </label>
</div>

<main>
  <div class="tools" {@attach (element) => untrack(() => attach(element))}></div>
</main>

<Footer />
