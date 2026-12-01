<!-- The site's footer, pinned to the window's bottom: a section's status on its left, when the page has one (the spec's
     draft or version and its PDF, a guide's PDF, the blog's feed), and the copyright and the licenses on its right. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    /** The section's status: what it is, and its links. */
    status?: Snippet | undefined;
    /** Whether the status is a draft's, marked as one. */
    draft?: boolean;
  }

  let { status, draft = false }: Props = $props();
</script>

<footer class={["site", draft && "draft"]}>
  <div class="wrap">
    {#if status}
      <div class="status">
        {@render status()}
      </div>
    {/if}
    <p class="copyright">
      <span class="word">Copyright</span> © 2026 Hakan Serce. <span class="licenses"
        >The spec under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, the code under the
        <a href="https://www.apache.org/licenses/LICENSE-2.0">Apache 2.0 license</a>.</span
      >
    </p>
  </div>
</footer>
