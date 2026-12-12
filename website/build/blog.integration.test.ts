// @vitest-environment node
// The site's blog built in its layout, from the posts in the repository: a real build, so not a unit test.
import { CONTENT_MARKER, readConfig, readPosts } from "@compmd/blog";
import { describe, expect, it } from "vitest";
import { BLOG_FOLDER, buildBlog, missingLibraries } from "./blog.ts";

describe("buildBlog", () => {
  const LAYOUT = `<html><head></head><body><nav class="site">The site</nav>${CONTENT_MARKER}</body></html>`;

  it("builds every page in the layout, each post for the search index, and the pages' folders for the sitemap", async () => {
    const { site, posts, folders } = await buildBlog({ layout: LAYOUT, drafts: false });
    const published = await readPosts(BLOG_FOLDER, await readConfig(BLOG_FOLDER), { drafts: false });
    expect(published.length).toBeGreaterThan(0);
    expect(posts.map(({ url, page }) => [url, page])).toEqual(published.map((post) => [`blog/${post.slug}/`, `Blog: ${post.title}`]));
    for (const { html } of posts) expect(html).toContain('<nav class="site">The site</nav>');
    expect(folders).toContain("blog/");
    expect(folders).toEqual(expect.arrayContaining(published.map((post) => `blog/${post.slug}/`)));
    expect(site.files.has("feed.xml")).toBe(true);
  });

  it("gets every library its posts' packs need, so none of their components renders its fallback for one", async () => {
    const { site } = await buildBlog({ layout: LAYOUT, drafts: true });
    expect(missingLibraries(site.warnings)).toEqual([]);
  });
});
