<!-- The blog's layout, as `@compmd/blog` takes one (`build/blog.ts`): the site's reading page around the place each page
     of the blog goes, its status bar saying how the blog is made and where its feed is, once here rather than in every
     post. One layout for every page of the blog, at any depth, so its links start at the site's root. -->
<script lang="ts">
  import ReadingPage from "./ReadingPage.svelte";
  import { REPOSITORY } from "./site.ts";

  interface Props {
    /** What goes where each page's content is: the blog tool's marker for it. */
    content: string;
  }

  let { content }: Props = $props();

  /** The site's root, from any page of the blog. */
  const ROOT = "/";
</script>

<ReadingPage root={ROOT} current="blog" kind="blog">
  {#snippet status()}
    <p>
      <strong>The CompMD blog.</strong> Every post is a CompMD document, built with <a href="{REPOSITORY}/tree/main/npm-packages/blog">@compmd/blog</a>.
    </p>
    <!-- The feed's usual mark, in the link's own colour; drawn by its attributes, since the layout's own style doesn't
         reach the built page. -->
    <a href="{ROOT}blog/feed.xml" style="display: inline-flex; align-items: center; gap: 0.4em">
      <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linecap="round"
        ><circle cx="3" cy="13" r="2" fill="currentColor" stroke="none" /><path d="M1 6.5a8.5 8.5 0 0 1 8.5 8.5M1 1.5A13.5 13.5 0 0 1 14.5 15" fill="none" /></svg
      >Follow our blog feed
    </a>
  {/snippet}
  <div class="spec">
    {@html content}
  </div>
</ReadingPage>
