<!-- The packs a pack index lists (docs/pack-index.md, I13): its `packs.json`, by category in the registry companion's
     order, with a filter; each pack its picture, name and summary, a button that opens its demo (the host decides how)
     and one that copies the frontmatter that imports it. A built-in pack has neither: a document never imports it from
     npm. -->
<script lang="ts">
  import { categoryHeading, groupListed, importYaml, readLists, type ListedPack } from "@compmd/registry";

  interface Props {
    /** The pack index's root, ending in `/`. */
    root: string;
    /** Opens `name`'s demo. */
    openDemo: (name: string) => void;
  }

  let { root, openDemo }: Props = $props();

  /** The listed packs, once the index answers; or why it didn't. */
  let packs: ListedPack[] | undefined = $state.raw();
  let failure: string | undefined = $state();
  let filter = $state("");
  /** The pack whose import was just copied, for a moment. */
  let copied: string | undefined = $state();

  $effect(() => {
    readLists(root, (url) => fetch(url)).then(
      (listed) => (packs = listed),
      (error: unknown) => (failure = error instanceof Error ? error.message : String(error)),
    );
  });

  const groups = $derived(groupListed(packs ?? [], filter));

  /** Copies the frontmatter that imports every component of `pack`, or shows it when it can't. */
  async function copyImport(pack: ListedPack): Promise<void> {
    const text = importYaml(pack.name, pack.versions[0] ?? "0.0.0", pack.components);
    try {
      await navigator.clipboard.writeText(text);
      copied = pack.name;
      setTimeout(() => (copied = copied === pack.name ? undefined : copied), 1500);
    } catch {
      prompt("Copy this import into the frontmatter:", text);
    }
  }
</script>

<div class="data packs">
  {#if failure}
    <p class="note error" role="alert">The pack index couldn't be read ({failure}). Its files are at {root}.</p>
  {:else if !packs}
    <p class="note" aria-live="polite">Reading the pack index…</p>
  {:else}
    <label class="pack-filter">
      <span>Filter</span>
      <input type="search" placeholder="chart, tabs, data…" bind:value={filter} />
    </label>
    {#each groups as group (group.category)}
      <section aria-labelledby="packs-{group.category}">
        <h2 id="packs-{group.category}">{categoryHeading(group.category)}</h2>
        <ul class="pack-cards">
          {#each group.packs as pack (pack.name)}
            <li class="pack-card">
              {#if pack.preview}
                <img src="{root}{pack.preview}" alt="" loading="lazy" width="320" height="180" />
              {:else}
                <span class="no-picture" aria-hidden="true">{pack.components.slice(0, 3).join(" · ")}</span>
              {/if}
              <strong>{pack.name}</strong>
              {#if pack.summary}<span class="summary">{pack.summary}</span>{/if}
              <small>{pack.components.length === 1 ? "1 component" : `${String(pack.components.length)} components`}{pack.builtIn ? " · built in" : ""}</small>
              {#if !pack.builtIn}
                <span class="pack-actions">
                  <button type="button" onclick={() => openDemo(pack.name)}>Open demo</button>
                  <button type="button" aria-label="Copy the import of {pack.name}" onclick={() => void copyImport(pack)}>{copied === pack.name ? "Copied" : "Copy import"}</button>
                </span>
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {:else}
      <p class="note">No pack matches “{filter}”.</p>
    {/each}
  {/if}
</div>
