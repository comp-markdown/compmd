<!-- The page every section that is read renders through (the spec, the guides, the blog and the Components page): the
     site's header, a status bar saying what the section is, the text in one column centred in the window, the lists beside
     it when the page has them, and the footer. Its rules are in `spec.css`, so every section's title and text sit at the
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
    /** The status bar's line: what the section is, and its links. */
    status: Snippet;
    /** Whether the status bar is marked as a draft's. */
    draft?: boolean;
    /** The contents, in the column's left margin. */
    contents?: Snippet | undefined;
    /** "On this page", in the column's right margin. */
    onPage?: Snippet | undefined;
    /** A class for the page's body, for a section's own rules: `shelf` for cards, `blog` for the blog's. */
    kind?: "shelf" | "blog" | undefined;
    /** The text. */
    children: Snippet;
  }

  let { root, current, status, draft = false, contents, onPage, kind, children }: Props = $props();
</script>

<Header {root} {current} />

<div class={["status", draft && "draft"]}>
  <div class="wrap">
    {@render status()}
  </div>
</div>

<main class={["wrap", "reading", kind]}>
  {@render contents?.()}
  <div class="text">
    {@render children()}
  </div>
  {@render onPage?.()}
</main>

<Footer />
