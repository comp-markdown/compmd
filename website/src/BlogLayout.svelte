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
      <a href="{ROOT}blog/feed.xml">Follow it by its feed</a>
    </p>
  {/snippet}
  <div class="spec">
    {@html content}
  </div>
</ReadingPage>
