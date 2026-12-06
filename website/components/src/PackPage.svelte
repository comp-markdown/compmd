<!-- A pack's page (docs/pack-index.md, decision 17): its entry's components with their params and docs, its functions
     as they are called (docs/expression-functions.md, decision 7), its README, how
     to import it, its demo drawn live (`demo.ts`), and Try it in the playground. Text from an entry is the pack author's,
     so it is rendered as the processor renders Markdown (`plainHtml`), raw HTML as the spec treats it. -->
<script lang="ts">
  import { init, plainHtml } from "@compmd/processor";
  import { importYaml, namespaceOf, newestVersion, readDemo, readEntry, writtenCall, writtenType, type DeclaredParam, type Entry, type FunctionParam } from "@compmd/registry";
  import { drawDemo, type DrawnDemo } from "./demo.ts";

  interface Props {
    index: string;
    name: string;
    /** The version the address names; the newest without one. */
    version?: string | undefined;
  }

  let { index, name, version }: Props = $props();

  const read = (url: string) => fetch(url);
  /** The entry, once the index answers, with the processor ready to render its Markdown; or why it didn't. */
  let entry: Entry | undefined = $state();
  let failure: string | undefined = $state();
  /** The demo's state: being drawn, drawn (with why a pack couldn't be had), or why it couldn't be. */
  let demo: { problems: string[] } | { failed: string } | undefined = $state();

  $effect(() => {
    Promise.all([version ?? newestVersion(index, name, read), init()])
      .then(([chosen]) => readEntry(index, name, chosen, read))
      .then(
        (read) => (entry = read),
        (error: unknown) => (failure = error instanceof Error ? error.message : String(error)),
      );
  });

  /** Draws the demo in `container` once the entry names one; removes it when the page goes. */
  function demoIn(container: HTMLElement): () => void {
    let drawn: DrawnDemo | undefined;
    let gone = false;
    const shown = entry;
    if (shown?.demo) {
      readDemo(index, shown, read)
        .then(({ path, files }) => drawDemo(container, path, files))
        .then(
          (done) => {
            if (gone) done.destroy();
            else {
              drawn = done;
              demo = { problems: done.problems };
            }
          },
          (error: unknown) => (demo = { failed: error instanceof Error ? error.message : String(error) }),
        );
    }
    return () => {
      gone = true;
      drawn?.destroy();
    };
  }

  /** A declared param's type, as a signature writes it. */
  const typeOf = ({ type, optional }: DeclaredParam): string => {
    const written = typeof type === "string" ? type : "enum" in type ? type.enum.join(" | ") : "input<…>";
    return optional ? `${written}?` : written;
  };

  /** A declared default, as written, or none. */
  const defaultOf = ({ default: given }: DeclaredParam | FunctionParam): string => {
    if (!given) return "";
    return typeof given.value === "string" ? given.value : JSON.stringify(given.value);
  };

  /** The frontmatter that imports every component and function of `shown`. */
  const importText = (shown: Entry): string =>
    importYaml(
      shown.name,
      shown.version,
      shown.components.map((component) => component.name),
      (shown.functions ?? []).map((defined) => defined.name),
    );
</script>

<p class="back"><a href="./">All components</a></p>

{#if failure}
  <h1>{name}</h1>
  <p role="alert">This pack couldn't be read from the pack index ({failure}). Its files are at <a href={index}>{index}</a>.</p>
{:else if !entry}
  <h1>{name}</h1>
  <p aria-live="polite">Reading the pack index…</p>
{:else}
  <h1>{entry.name}</h1>
  {#if entry.description}<p>{entry.description}</p>{/if}
  <p class="facts">
    Version {entry.version}{#if entry.license}, {entry.license}{/if}.
    {#if entry.repository}<a href={entry.repository}>Source</a> ·{/if}
    {#if entry.homepage}<a href={entry.homepage}>Home page</a> ·{/if}
    <a href="https://www.npmjs.com/package/{entry.name}/v/{entry.version}">npm</a> ·
    <a href="{index}packs/{entry.name}/{entry.version}.json">Its entry in the index</a>
  </p>

  <h2>Import it</h2>
  <pre class="import"><code>{importText(entry)}</code></pre>

  {#if entry.demo}
    <h2>Its demo</h2>
    <p><a href="../playground/?pack={entry.name}&version={entry.version}">Try it in the playground</a></p>
    {#if demo && "failed" in demo}
      <p role="alert">The demo couldn't be drawn ({demo.failed}).</p>
    {:else if demo && demo.problems.length > 0}
      <p role="alert">Some of what the demo imports couldn't be had: {demo.problems.join("; ")}.</p>
    {/if}
    <div class="demo" {@attach demoIn}></div>
  {/if}

  {#if entry.components.length > 0}<h2>Its components</h2>{/if}
  {#each entry.components as component (component.name)}
    <section class="component" aria-labelledby="component-{component.name}">
      <h3 id="component-{component.name}"><code>{component.name}</code></h3>
      {#if component.signature.doc}
        <div class="doc">{@html plainHtml(component.signature.doc)}</div>
      {/if}
      {#if component.signature.renders?.length}
        <p>Draws <code>{component.signature.renders.join("`, `")}</code> code blocks.</p>
      {/if}
      {#if component.signature.params.length > 0}
        <table>
          <thead><tr><th>Param</th><th>Type</th><th>Default</th><th>What it is</th></tr></thead>
          <tbody>
            {#each component.signature.params as param (param.name)}
              <tr>
                <td><code>{param.name}</code></td>
                <td><code>{typeOf(param)}</code></td>
                <td>{#if defaultOf(param)}<code>{defaultOf(param)}</code>{/if}</td>
                <td>{#if param.doc}{@html plainHtml(param.doc)}{/if}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </section>
  {/each}

  {#if entry.functions?.length}
    <h2 id="functions">Its functions</h2>
    {#each entry.functions as defined (defined.name)}
      <section class="function" aria-labelledby="function-{defined.name}">
        <h3 id="function-{defined.name}"><code>{writtenCall(namespaceOf(entry.name), defined)}</code></h3>
        {#if defined.signature.doc}
          <div class="doc">{@html plainHtml(defined.signature.doc)}</div>
        {/if}
        {#if defined.signature.params.some((param) => param.doc)}
          <table>
            <thead><tr><th>Param</th><th>Type</th><th>Default</th><th>What it is</th></tr></thead>
            <tbody>
              {#each defined.signature.params as param (param.name)}
                <tr>
                  <td><code>{param.name}</code></td>
                  <td><code>{writtenType(param.type)}{param.optional ? "?" : ""}</code></td>
                  <td>{#if defaultOf(param)}<code>{defaultOf(param)}</code>{/if}</td>
                  <td>{#if param.doc}{@html plainHtml(param.doc)}{/if}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}
      </section>
    {/each}
  {/if}

  {#if entry.readme}
    <h2>Its README</h2>
    <div class="readme">{@html plainHtml(entry.readme)}</div>
  {/if}
{/if}

<style>
  /* The text's styles are the site's (`spec.css`); these are what only this page has. */
  /* A pack's name is one long word, `@comp-markdown/mermaid`, which breaks where it must on a phone. */
  h1 {
    overflow-wrap: anywhere;
  }
  .facts {
    color: var(--ink-secondary);
  }
  /* The demo's page fills its frame, which scrolls in this box: a window onto it, as the playground's page is. */
  .demo {
    height: min(40rem, 75vh);
    overflow: hidden;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--sheet);
  }
  /* The README is a document inside the page: its headings come under the page's own. */
  .readme :global(h1) {
    font-size: 1.3rem;
  }
  .readme :global(h2) {
    font-size: 1.1rem;
  }
  td :global(p) {
    margin: 0;
  }
</style>
