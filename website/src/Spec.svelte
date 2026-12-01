<!-- A version of the spec as a page: rendered on the server only, as static HTML; `spec.ts` adds the scroll-spy and the
     phone menu. The contents are beside the text, every section and subsection. -->
<script lang="ts" module>
  /** A version of the spec to link to. */
  export interface VersionLink {
    label: string;
    href: string;
    current: boolean;
  }
</script>

<script lang="ts">
  import type { Heading } from "../build/spec.ts";
  import Footer from "./Footer.svelte";
  import FrontMatter from "./FrontMatter.svelte";
  import Header from "./Header.svelte";
  import Meta from "./Meta.svelte";
  import { SITE, specPdf } from "./site.ts";

  interface Props {
    /** The spec as HTML, from `renderSpec`. */
    html: string;
    toc: Heading[];
    /** The path from this page to the site's root. */
    root: string;
    /** Its version, `1.0`; absent for the draft. */
    version?: string | undefined;
    /** For the draft, the revision it is, `1.0-draft.13`, when its header numbers it. */
    draft?: string | undefined;
    /** Every version of the spec, this one among them. */
    versions: VersionLink[];
  }

  let { html, toc, root, version, draft, versions }: Props = $props();
  const title = $derived(version === undefined ? "CompMD specification, version 1 (draft)" : `CompMD specification, version ${version}`);
  const description = "The CompMD specification: Markdown with components, data, inputs and layout, readable as text in any Markdown renderer.";
  /** The month it was printed in, for the draft's edition. */
  const month = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date());

  /** Each section with its subsections, for "On this page": `spec.ts` shows the one being read. */
  const sections = $derived(
    toc.flatMap((heading, i) => {
      if (heading.level !== 2) return [];
      const after = toc.slice(i + 1);
      const end = after.findIndex((next) => next.level === 2);
      return [{ id: heading.id, subsections: end === -1 ? after : after.slice(0, end) }];
    }),
  );
</script>

<svelte:head>
  <title>{title}</title>
</svelte:head>

<Meta {title} {description} />

<!-- The PDF's first pages, which only its typesetting shows (`build/book.css`): first, so they are the PDF's first pages. -->
<FrontMatter
  {title}
  subtitle="Markdown with components, data, inputs and layout, readable as text in any Markdown renderer."
  edition={version === undefined ? `The editor's draft${draft === undefined ? "" : `, ${draft},`} of ${month}, which changes as the spec does.` : `Version ${version}, released and never changed after.`}
  online="{SITE}spec/"
  license={{ text: "The specification text is licensed under CC BY 4.0; its conformance set and any code, under the Apache 2.0 license. The terms:", url: "https://creativecommons.org/licenses/by/4.0/" }}
/>

<Header {root} current="spec" />

<div class={["status", version === undefined && "draft"]}>
  <div class="wrap">
    <p>
      {#if version === undefined}
        <strong>Draft{draft === undefined ? "" : ` ${draft}`}.</strong> This is the editor's draft from <code>main</code>: it changes as the spec does, and a change can still break documents.
      {:else}
        <strong>Version {version}.</strong> Released, and never changed after.
      {/if}
      <a href={specPdf(version)} download>Download as PDF</a>
    </p>
    {#if versions.length > 1}
      <nav aria-label="Versions of the spec">
        {#each versions as link (link.href)}
          <a href={link.href} aria-current={link.current ? "page" : undefined}>{link.label}</a>
        {/each}
      </nav>
    {/if}
  </div>
</div>

<div class="wrap reading">
  <nav class="toc" aria-label="Contents">
    <button type="button" class="toc-toggle" aria-expanded="false" aria-controls="toc-list" hidden>Contents</button>
    <ol id="toc-list">
      {#each toc as heading (heading.id)}
        <li class="level-{heading.level}"><a href="#{heading.id}">{heading.text}</a></li>
      {/each}
    </ol>
  </nav>
  <div class="text">
    <article class="spec">
      {@html html}
    </article>
  </div>
  <nav class="onpage" aria-label="On this page">
    <p>On this page</p>
    {#each sections as section, i (section.id)}
      {#if section.subsections.length > 0}
        <ol data-section={section.id} hidden={i !== 0}>
          {#each section.subsections as heading (heading.id)}
            <li><a href="#{heading.id}">{heading.text}</a></li>
          {/each}
        </ol>
      {/if}
    {/each}
  </nav>
</div>

<Footer />
