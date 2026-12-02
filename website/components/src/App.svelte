<!-- The Components page (docs/pack-index.md, decision 17): one page, drawn in the reader's browser from the pack index.
     `/components/` lists the packs; `/components/?pack=@scope/name` (with `&version=`) is a pack's page. A query, not a
     path, since a static host serves only files: every address is this one page. -->
<script lang="ts">
  import ReadingPage from "../../src/ReadingPage.svelte";
  import { PACK_INDEX as INDEX, isListedName, isListedVersion } from "@compmd/registry";
  import PackList from "./PackList.svelte";
  import PackPage from "./PackPage.svelte";

  const params = new URLSearchParams(location.search);
  const name = params.get("pack");
  const version = params.get("version");
  /** The pack the address names, when it names one the index could list. */
  const pack = name !== null && isListedName(name) && (version === null || isListedVersion(version)) ? { name, version: version ?? undefined } : undefined;
</script>

<!-- The guides' shelf: no contents beside it, its cards in the column; the list's column four cards wide, a pack's page
     the column of text. -->
<ReadingPage root="../" current="components" kind="shelf" wide={!pack}>
  {#snippet status()}
    <p>
      <strong>The pack index.</strong> Every pack a document can import, CompMD's own and anyone's, described from the pack itself and published on npm.
    </p>
    <a href={INDEX.replace(/v1\/$/, "")}>index.compmd.dev</a>
  {/snippet}
  <article class="spec">
    {#if pack}
      <PackPage index={INDEX} name={pack.name} version={pack.version} />
    {:else}
      <PackList index={INDEX} />
    {/if}
  </article>
</ReadingPage>
