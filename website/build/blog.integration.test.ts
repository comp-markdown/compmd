// @vitest-environment node
// The site's blog built in its layout, from the posts in the repository: real builds, each made before its test.
import { CONTENT_MARKER, readConfig, readPosts } from "@compmd/blog";
import { beforeAll, describe, expect, it } from "vitest";
import { BLOG_FOLDER, buildBlog, missingLibraries } from "./blog.ts";

const LAYOUT = `<html><head></head><body><nav class="site">The site</nav>${CONTENT_MARKER}</body></html>`;

type BlogBuild = Awaited<ReturnType<typeof buildBlog>>;

describe("the published blog", () => {
  let blog: BlogBuild;
  beforeAll(async () => {
    blog = await buildBlog({ layout: LAYOUT, drafts: false });
  });

  it("has every page in the layout, each post for the search index, and the pages' folders for the sitemap", async () => {
    const { site, posts, folders } = blog;
    const published = await readPosts(BLOG_FOLDER, await readConfig(BLOG_FOLDER), { drafts: false });
    expect(published.length).toBeGreaterThan(0);
    expect(posts.map(({ url, page }) => [url, page])).toEqual(published.map((post) => [`blog/${post.slug}/`, `Blog: ${post.title}`]));
    for (const { html } of posts) expect(html).toContain('<nav class="site">The site</nav>');
    expect(folders).toContain("blog/");
    expect(folders).toEqual(expect.arrayContaining(published.map((post) => `blog/${post.slug}/`)));
    expect(site.files.has("feed.xml")).toBe(true);
  });
});

describe("the blog with its drafts", () => {
  let blog: BlogBuild;
  beforeAll(async () => {
    blog = await buildBlog({ layout: LAYOUT, drafts: true });
  });

  it("has every library its posts' packs need, so none of their components renders its fallback for one", () => {
    expect(missingLibraries(blog.site.warnings)).toEqual([]);
  });
});
