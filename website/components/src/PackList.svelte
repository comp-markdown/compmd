<!-- The list of packs (docs/pack-index.md, decision 17): the index's `packs.json`, grouped by category in the registry
     companion's order, each card a pack's picture, name, summary and category, with a filter. The list draws no demo.
     Its look is the site's: the guides' shelf (`spec.css`), with no styles of its own. -->
<script lang="ts">
  import { groupListed, PACK_CATEGORY_LABELS, readLists, type Listed } from "@compmd/registry";

  interface Props {
    /** The pack index's root. */
    index: string;
  }

  let { index }: Props = $props();

  /** The listed packs, once the index answers; or why it didn't. */
  let packs: Listed[] | undefined = $state();
  let failure: string | undefined = $state();
  let filter = $state("");

  $effect(() => {
    readLists(index, (url) => fetch(url)).then(
      (listed) => (packs = listed),
      (error: unknown) => (failure = error instanceof Error ? error.message : String(error)),
    );
  });

  /** The packs the filter keeps, by category in the companion's order. */
  const groups = $derived(groupListed(packs ?? [], filter));
</script>

<h1>Components</h1>
<p>
  The packs of components a document can import: CompMD's own and anyone's, each listed in the <a href={index.replace(/v1\/$/, "")}>pack index</a> and published on npm. Open one for its components, its demo and how to import it.
</p>

{#if failure}
  <p role="alert">The pack index couldn't be read ({failure}). Its files are at <a href={index}>{index}</a>.</p>
{:else if !packs}
  <p aria-live="polite">Reading the pack index…</p>
{:else if packs.length === 0}
  <p>No pack is listed yet. To list yours, open a pull request to <a href="https://github.com/comp-markdown/index">comp-markdown/index</a>.</p>
{:else}
  <p>
    <label>Filter <input type="search" placeholder="chart, tabs, data…" bind:value={filter} /></label>
  </p>
  <!-- Each category's cards are the text's own list, so they are the guides' shelf's cards. -->
  {#each groups as group (group.category)}
    <h2 id="category-{group.category}">{PACK_CATEGORY_LABELS[group.category]}</h2>
    <ul>
      {#each group.packs as pack (pack.name)}
        <li class="card">
          {#if pack.preview}
            <img src="{index}{pack.preview}" alt="" loading="lazy" width="320" height="180" />
          {:else}
            <span class="no-picture" aria-hidden="true">{pack.components.slice(0, 3).join(" · ")}</span>
          {/if}
          <strong><a href="?pack={pack.name}">{pack.name}</a></strong>
          {#if pack.summary}<br />{pack.summary}{/if}
          <br /><small>{pack.components.length === 1 ? "1 component" : `${String(pack.components.length)} components`}{pack.builtIn ? " · built in" : ""}</small>
        </li>
      {/each}
    </ul>
  {:else}
    <p>No pack matches “{filter}”.</p>
  {/each}
{/if}
