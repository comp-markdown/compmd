<!-- A document beside the page it renders: its snapshot, made live once it scrolls into view. A live example with
     inputs renders in this page; one with components renders through the sandbox in this page, as an app does: the
     site's own trusted components inline, every other in a strict frame of its own. The page is the site's, so its box
     takes the page's height at every width. -->
<script lang="ts">
  import { onMount } from "svelte";
  import type { Snapshot } from "../build/snapshots.ts";
  import { files } from "virtual:snapshots";

  interface Props {
    /** The document's file name, shown on its sheet. */
    name: string;
    snapshot: Snapshot;
    /** How it goes live: in this page, so the reader can change its inputs; or through the sandbox in this page. */
    live?: "page" | "host" | undefined;
  }

  let { name, snapshot, live }: Props = $props();
  let page: HTMLElement;
  /** Where the sandbox renders the page, for `live="host"`. */
  let sandboxed: HTMLElement | undefined = $state();
  /** Whether the sandbox's page has rendered, and shows in place of the snapshot. */
  let framed = $state(false);
  /** Whether the page, live in this page, has replaced the snapshot. */
  let ready = $state(false);
  let close: (() => void) | undefined;

  /** Makes the example live: in this page, or in a sandbox; `live.ts` and `framed.ts` load only when one does. */
  async function liven(): Promise<void> {
    if (live === "page") {
      const { liven } = await import("./live.ts");
      close = (await liven(page, name, snapshot.text, files)).destroy;
      ready = true;
    } else if (live === "host" && sandboxed) {
      const { renderInSandbox } = await import("./framed.ts");
      close = await renderInSandbox(sandboxed, name, snapshot.text, files, () => (framed = true));
    }
  }

  onMount(() => {
    const observer = live
      ? new IntersectionObserver(([entry]) => {
          if (!entry?.isIntersecting) return;
          observer?.disconnect();
          void liven();
        })
      : undefined;
    observer?.observe(page);
    return () => {
      observer?.disconnect();
      close?.();
    };
  });
</script>

<div class="pair">
  <figure class="manuscript">
    <figcaption>{name}</figcaption>
    <pre>{snapshot.text}</pre>
  </figure>
  <div class={["proof", live && "live", ready && "ready", live === "host" && "framing", framed && "framed"]}>
    <div class="compmd-page" bind:this={page} hidden={framed}>{@html snapshot.html}</div>
    {#if live === "host"}
      <!-- Not `hidden` until it renders, which would keep its frames from loading: it waits invisible over the snapshot. -->
      <div class="sandboxed" bind:this={sandboxed}></div>
    {/if}
  </div>
</div>
