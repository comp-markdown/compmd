<!-- The list of components (docs/pack-index.md, decision 17; a card per component, decided in CR-284 and CR-286): the
     index's `packs.json` alone, its component summaries (the companion, section 6.3; a pack listed before them, its
     newest entry), a card per component it gives, grouped by the component's own
     category, else its pack's (Layout, Logic, Data, …); a component meaningful only inside another is named on that
     one's card, and a pack's functions have one card, named by their namespace. Each card the component's picture (its own, else its pack's), name, summary, pack and the pack's weekly
     npm downloads, with a filter over names, words and keywords, and a sort: by category, most downloaded or by name,
     the last two in one list. The list draws no demo. Its look is the site's: the guides' shelf (`spec.css`),
     with no styles of its own. -->
<script lang="ts">
  import { categoryHeading, cardsOf, cardsOfListed, groupCards, readEntry, readLists, sortCards, type CardOrder, type ComponentCard } from "@compmd/registry";

  interface Props {
    /** The pack index's root. */
    index: string;
  }

  let { index }: Props = $props();

  /** Every listed pack's components, once the index and the entries answer; or why the index didn't. */
  let cards: ComponentCard[] | undefined = $state();
  let listedCount = $state(0);
  /** The packs whose entry couldn't be read: their components are left out. */
  let missing: string[] = $state([]);
  let failure: string | undefined = $state();
  let filter = $state("");
  let order: CardOrder = $state("category");

  $effect(() => {
    const fetchText = (url: string) => fetch(url);
    readLists(index, fetchText).then(
      async (listed) => {
        listedCount = listed.length;
        // A packs.json written before component summaries: those packs' cards come from their entries.
        const unsummarised = listed.filter((pack) => pack.componentSummaries === undefined && pack.versions[0] !== undefined);
        const read = await Promise.allSettled(unsummarised.map((pack) => readEntry(index, pack.name, pack.versions[0] as string, fetchText)));
        missing = unsummarised.filter((_, at) => read[at]?.status !== "fulfilled").map((pack) => pack.name);
        const downloads = new Map(listed.map((pack) => [pack.name, pack.downloads]));
        cards = [...listed.flatMap(cardsOfListed), ...read.flatMap((result) => (result.status === "fulfilled" ? cardsOf(result.value, downloads.get(result.value.name)) : []))];
      },
      (error: unknown) => (failure = error instanceof Error ? error.message : String(error)),
    );
  });

  /** The cards the filter keeps: by category in the list's order, or in one list, unheaded, by downloads or name. */
  const sections = $derived(order === "category" ? groupCards(cards ?? [], filter) : [{ group: undefined, cards: sortCards(cards ?? [], filter, order) }].filter((section) => section.cards.length > 0));

  const numberFormat = new Intl.NumberFormat("en");
</script>

<h1>Components</h1>
<p>
  The components a document can name: those every document has, and the packs' anyone can import, CompMD's own and anyone's, each listed in the <a href={index.replace(/v1\/$/, "")}>pack index</a> and published on npm. Open one for its params, its pack's demo and how to import it.
</p>

{#if failure}
  <p role="alert">The pack index couldn't be read ({failure}). Its files are at <a href={index}>{index}</a>.</p>
{:else if !cards}
  <p aria-live="polite">Reading the pack index…</p>
{:else if listedCount === 0}
  <p>No pack is listed yet. To list yours, open a pull request to <a href="https://github.com/comp-markdown/index">comp-markdown/index</a>.</p>
{:else}
  <p>
    <label>Filter <input type="search" placeholder="chart, tabs, data…" bind:value={filter} /></label>
    <label
      >Sort <select bind:value={order}>
        <option value="category">by category</option>
        <option value="downloads">most downloaded</option>
        <option value="name">by name</option>
      </select></label
    >
  </p>
  {#if missing.length > 0}
    <p role="status">The entries of {missing.join(", ")} couldn't be read, so their components aren't shown.</p>
  {/if}
  <!-- Each group's cards are the text's own list, so they are the guides' shelf's cards. -->
  {#each sections as section (section.group ?? "all")}
    {#if section.group !== undefined}<h2 id="group-{section.group}">{categoryHeading(section.group)}</h2>{/if}
    <ul>
      {#each section.cards as card (`${card.pack} ${card.name}`)}
        <li class="card">
          {#if card.picture}
            <img src="{index}{card.picture}" alt="" loading="lazy" width="320" height="180" />
          {:else}
            <span class="no-picture" aria-hidden="true">{card.name}</span>
          {/if}
          <strong><a href="?pack={card.pack}#{card.functions ? 'functions' : `component-${card.name}`}">{card.name}</a></strong>
          {#if card.summary}<br />{card.summary}{/if}
          {#if card.functions}<br />Functions: {#each card.functions as name, at (name)}{at > 0 ? ", " : ""}<code>{name}</code>{/each}.{/if}
          {#if card.parts.length > 0}<br />With {#each card.parts as part, at (part)}{at > 0 ? ", " : ""}<code>{part}</code>{/each}.{/if}
          {#if card.also.length > 0}<br />Also {#each card.also as kind, at (kind)}{at > 0 ? ", " : ""}<a href="?pack={card.pack}#component-{kind}"><code>{kind}</code></a>{/each}.{/if}
          <br /><small>{card.pack}{#if card.weeklyDownloads !== undefined} · {numberFormat.format(card.weeklyDownloads)} downloads a week{/if}</small>
        </li>
      {/each}
    </ul>
  {:else}
    <p>No component matches “{filter}”.</p>
  {/each}
{/if}
