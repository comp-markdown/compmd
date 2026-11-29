<!-- A component's examples, each as the renderer draws an example (spec §7.8): its source, then what it draws, in a page
     of the renderer's own. Its compmd components draw here; a host-language component in one shows its fallback, as
     the tools run no component code outside the sandbox. -->
<script lang="ts">
  import type { ComponentExample } from "@compmd/processor";
  import { createPage } from "@compmd/render";
  import { examplesTree } from "./components.ts";

  let { examples }: { examples: readonly ComponentExample[] } = $props();
  let element: HTMLElement | undefined = $state();

  $effect(() => {
    if (!element) return;
    const page = createPage(element);
    page.render(examplesTree(examples));
    return () => {
      page.destroy();
    };
  });
</script>

<div class="component-examples" bind:this={element}></div>
