<!-- The Components page (docs/pack-index.md, decision 17): one page, drawn in the reader's browser from the pack index.
     `/components/` lists the packs; `/components/?pack=@scope/name` (with `&version=`) is a pack's page. A query, not a
     path, since a static host serves only files: every address is this one page. -->
<script lang="ts">
  import Footer from "../../src/Footer.svelte";
  import Header from "../../src/Header.svelte";
  import { PACK_INDEX as INDEX, isListedName, isListedVersion } from "@compmd/registry";
  import PackList from "./PackList.svelte";
  import PackPage from "./PackPage.svelte";

  const params = new URLSearchParams(location.search);
  const name = params.get("pack");
  const version = params.get("version");
  /** The pack the address names, when it names one the index could list. */
  const pack = name !== null && isListedName(name) && (version === null || isListedVersion(version)) ? { name, version: version ?? undefined } : undefined;
</script>

<Header root="../" current="components" />

<!-- The guides' shelf: a column of text, no contents beside it, its cards across it. -->
<main class="wrap reading shelf">
  <div class="text">
    <article class="spec">
      {#if pack}
        <PackPage index={INDEX} name={pack.name} version={pack.version} />
      {:else}
        <PackList index={INDEX} />
      {/if}
    </article>
  </div>
</main>

<Footer />
