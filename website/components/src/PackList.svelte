<!-- The list of packs (docs/pack-index.md, decision 17): the index's `packs.json`, grouped by category in the registry
     companion's order, each card a pack's picture, name, summary and category, with a filter. The list draws no demo. -->
<script lang="ts">
  import { PACK_CATEGORIES } from "@compmd/registry";
  import { readLists, type Listed } from "../../src/pack-index.ts";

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

  /** A pack's category: one of the companion's, `other` for any other or none. */
  const categoryOf = (pack: Listed): string => (PACK_CATEGORIES as readonly string[]).includes(pack.category ?? "") ? (pack.category ?? "other") : "other";

  /** Whether `pack` is one the filter's words all find in its name, summary, components or category. */
  const matches = (pack: Listed, words: string[]): boolean => {
    const text = [pack.name, pack.summary ?? "", categoryOf(pack), ...pack.components].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  };

  /** The packs the filter keeps, by category in the companion's order, a category without one left out. */
  const groups = $derived.by(() => {
    const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
    const kept = (packs ?? []).filter((pack) => matches(pack, words));
    return PACK_CATEGORIES.map((category) => ({ category, packs: kept.filter((pack) => categoryOf(pack) === category) })).filter((group) => group.packs.length > 0);
  });

  const LABELS: Record<string, string> = { text: "Text", layout: "Layout", media: "Media", data: "Data", diagrams: "Diagrams", music: "Music", embeds: "Embeds", other: "Other" };
</script>

<h1>Components</h1>
<p class="lede">
  The packs of components a document can import: CompMD's own and anyone's, each listed in the <a href={index.replace(/v1\/$/, "")}>pack index</a> and published on npm. Open one for its components, its demo and how to import it.
</p>

{#if failure}
  <p class="notice" role="alert">The pack index couldn't be read ({failure}). Its files are at <a href={index}>{index}</a>.</p>
{:else if !packs}
  <p class="notice" aria-live="polite">Reading the pack index…</p>
{:else}
  <label class="filter">
    <span>Filter</span>
    <input type="search" placeholder="chart, tabs, data…" bind:value={filter} />
  </label>
  {#each groups as group (group.category)}
    <section aria-labelledby="category-{group.category}">
      <h2 id="category-{group.category}">{LABELS[group.category] ?? group.category}</h2>
      <ul class="cards">
        {#each group.packs as pack (pack.name)}
          <li>
            <a class="card" href="?pack={pack.name}">
              {#if pack.preview}
                <img src="{index}{pack.preview}" alt="" loading="lazy" width="320" height="180" />
              {:else}
                <span class="no-picture" aria-hidden="true">{pack.components.slice(0, 3).join(" · ")}</span>
              {/if}
              <strong>{pack.name}</strong>
              {#if pack.summary}<span>{pack.summary}</span>{/if}
              <small>{pack.components.length === 1 ? "1 component" : `${String(pack.components.length)} components`}{pack.builtIn ? " · built in" : ""}</small>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {:else}
    <p class="notice">No pack matches “{filter}”.</p>
  {/each}
{/if}

<style>
  .filter {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    margin: 1.5rem 0;
  }
  .filter input {
    flex: 1;
    max-width: 24rem;
    font: inherit;
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--sheet);
    color: var(--ink);
  }
  .cards {
    list-style: none;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
    gap: 1rem;
  }
  .card {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    height: 100%;
    padding: 0.75rem;
    border: 1px solid var(--rule);
    border-radius: var(--radius);
    background: var(--sheet);
    color: var(--ink);
    text-decoration: none;
  }
  .card:hover,
  .card:focus-visible {
    border-color: var(--accent);
  }
  .card img,
  .no-picture {
    width: 100%;
    aspect-ratio: 16 / 9;
    height: auto;
    border-radius: calc(var(--radius) - 2px);
    border: 1px solid var(--rule);
    object-fit: cover;
    object-position: top;
  }
  .no-picture {
    display: grid;
    place-items: center;
    background: var(--desk);
    color: var(--ink-secondary);
    font-family: var(--mono);
    font-size: 0.85rem;
  }
  .card span {
    color: var(--ink-secondary);
  }
  .card small {
    margin-top: auto;
    color: var(--ink-secondary);
  }
  .notice {
    color: var(--ink-secondary);
  }
</style>
