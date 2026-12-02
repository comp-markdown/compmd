<!-- The page every section that is read renders through (the spec, the guides, the blog and the Components page): the
     site's header, the text in one column centred in the window, the lists beside it when the page has them, and the
     pinned footer with the section's status on its left. Its rules are in `spec.css`, so every section's title and text sit at the
     same place. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Footer from "./Footer.svelte";
  import Header from "./Header.svelte";

  interface Props {
    /** The path from this page to the site's root. */
    root: string;
    /** The section the page is in, marked in the header. */
    current: "spec" | "guides" | "components" | "blog";
    /** The section's status, on the footer's left: what it is, and its links. */
    status: Snippet;
    /** Whether the status is marked as a draft's. */
    draft?: boolean;
    /** The contents, in the column's left margin. */
    contents?: Snippet | undefined;
    /** "On this page", in the column's right margin. */
    onPage?: Snippet | undefined;
    /** A class for the page's body, for a section's own rules: `shelf` for cards, `blog` for the blog's. */
    kind?: "shelf" | "blog" | undefined;
    /** Whether its column is as wide as a row of four cards, its paragraphs still at a reading width: a page of cards. */
    wide?: boolean;
    /** The text. */
    children: Snippet;
  }

  let { root, current, status, draft = false, contents, onPage, kind, wide = false, children }: Props = $props();
</script>

<Header {root} {current} />

<main class={["wrap", "reading", kind, { wide }]}>
  {@render contents?.()}
  <div class="text">
    {@render children()}
  </div>
  {@render onPage?.()}
</main>

<Footer {status} {draft} />
