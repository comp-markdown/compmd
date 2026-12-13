<!-- The conformance page: the conformance set's traceability matrix, `conformance/traceability.comp.md`, drawn in the
     reader's browser by the Developer Tools' preview without its Inspector, as an editor's preview draws a document. Its
     packs are the site's installed ones, in the strict sandbox (`../compmd.config.json`): nothing of the site's own is
     trusted here, and no registry is reached. -->
<script lang="ts">
  import { mountPreview } from "@compmd/devtools";
  import { untrack } from "svelte";
  import { request as configured, sandbox } from "virtual:compmd";
  import ReadingPage from "../../src/ReadingPage.svelte";
  import { DOCUMENT, traceabilityFiles, traceabilityLink } from "./traceability.ts";

  const files = traceabilityFiles(
    import.meta.glob<string>(["../../../conformance/traceability.comp.md", "../../../conformance/traceability*.csv"], { query: "?raw", import: "default", eager: true }),
  );

  /** The host styles the site serves beside the playground: the page's look is the reference one, as the site's examples'. */
  const REFERENCE = new URL("../playground/host-styles/reference.css", location.href).href;

  /** Draws the document in `element`, and gives what removes it. */
  function draw(element: HTMLElement): () => void {
    const preview = mountPreview(element, {
      sandbox: { ...sandbox, page: "host" },
      request: () => Promise.resolve({ ...configured, path: DOCUMENT, files, now: new Date().toISOString() }),
      stylesheets: [REFERENCE],
      inspector: false,
      resolve: (destination) => traceabilityLink(destination, location.href),
    });
    return () => {
      preview.destroy();
    };
  }
</script>

<ReadingPage root="../" current="spec">
  {#snippet status()}
    <p>
      <strong>The conformance set.</strong> The cases any implementation runs against its processor (spec §13.2), and the sections, codes and examples each covers.
    </p>
    <a href="https://github.com/comp-markdown/compmd/tree/main/conformance">The cases on GitHub</a>
  {/snippet}
  <div class="traceability" {@attach (element) => untrack(() => draw(element))}></div>
</ReadingPage>
