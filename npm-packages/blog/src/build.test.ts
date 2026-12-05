import { rm } from "node:fs/promises";
import { Window } from "happy-dom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildSite, type Site } from "./build.ts";
import { BLOG, post, writeBlog } from "./test-blog.ts";

let dir: string;
let site: Site;
const NOW = "2026-11-25T12:00:00Z";

/** A built file's text. */
const text = (path: string): string => {
  const content = site.files.get(path);
  if (typeof content !== "string") throw new Error(`no ${path}`);
  return content;
};

/** A built page as a document. */
const page = (path: string): Document => {
  const window = new Window();
  window.document.write(text(path));
  return window.document as unknown as Document;
};

beforeAll(async () => {
  dir = await writeBlog();
  site = await buildSite(dir, { drafts: false, now: NOW });
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("buildSite", () => {
  it("writes the list, a page per post, the tags, the feed, the posts as data, the sitemap and the posts' files", () => {
    expect([...site.files.keys()].sort()).toEqual([
      "feed.xml",
      "first/index.html",
      "first/photo.svg",
      "index.html",
      "posts.json",
      "second/index.html",
      "sitemap.xml",
      "style.css",
      "tags/code-notes/index.html",
      "tags/index.html",
      "tags/intro/index.html",
    ]);
    expect(site.warnings).toEqual([]);
  });

  it("lists the posts newest first, each with its date, author, tags and summary, escaped", () => {
    const list = page("index.html");
    expect(list.title).toBe("Notes & Code");
    expect([...list.querySelectorAll(".post-list h2 a")].map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Second <post>", "/blog/second/"],
      ["First", "/blog/first/"],
    ]);
    expect(list.querySelector(".post-list .post-meta")?.textContent).toBe("November 10, 2026, updated November 12, 2026 · Grace · intro Code Notes");
    expect([...list.querySelectorAll(".post-list .tags a")].map((link) => link.getAttribute("href"))).toEqual(["/blog/tags/intro/", "/blog/tags/code-notes/", "/blog/tags/intro/"]);
    expect(list.querySelector('link[rel="alternate"]')?.getAttribute("href")).toBe("/blog/feed.xml");
    expect(list.querySelector('link[rel="stylesheet"]')?.getAttribute("href")).toBe("/blog/style.css");
  });

  it("renders a post with CompMD, its code highlighted, its relative links one folder up, between its neighbours", () => {
    const second = page("second/index.html");
    expect(second.querySelector("article h1")?.textContent).toBe("Second <post>");
    expect(second.querySelector(".post-body .compmd-box, .post-body [class*='compmd-b']")?.textContent).toContain("In a box.");
    expect(second.querySelector("pre.shiki code")?.textContent).toBe("const a = 1;");
    expect(second.querySelector("style")?.textContent).toContain("compmd");
    expect(second.querySelector('a[rel="prev"]')?.getAttribute("href")).toBe("/blog/first/");
    expect(second.querySelector('meta[property="og:type"]')?.getAttribute("content")).toBe("article");
    const first = page("first/index.html");
    expect(first.querySelector(".post-body img")?.getAttribute("src")).toBe("../first/photo.svg");
    expect(first.querySelector('.post-body a[href="https://example.com/"]')).not.toBeNull();
    expect(first.querySelector('a[rel="next"]')?.getAttribute("href")).toBe("/blog/second/");
    expect(first.querySelector("#comments")).toBeNull();
  });

  it("writes each tag's page and the tags' page", () => {
    expect([...page("tags/index.html").querySelectorAll(".tag-list li")].map((item) => item.textContent)).toEqual(["Code Notes (1)", "intro (2)"]);
    expect([...page("tags/intro/index.html").querySelectorAll(".post-list h2")].map((heading) => heading.textContent)).toEqual(["Second <post>", "First"]);
  });

  it("writes the feed with each post's HTML, the posts as data and the sitemap", () => {
    const feed = text("feed.xml");
    expect(feed).toContain('<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">');
    expect(feed).toContain("<title>Second &lt;post&gt;</title>");
    expect(feed).toContain("<id>https://example.com/blog/second/</id>");
    expect(feed).toContain('<category term="Code Notes"/>');
    expect(feed).toContain("<updated>2026-11-12T00:00:00Z</updated>");
    expect(feed).toContain("&lt;pre class=&quot;shiki");
    // The feed is read elsewhere than the post's page: its relative image is absolute, its page's `../` isn't there.
    expect(feed).toContain("src=&quot;https://example.com/blog/first/photo.svg&quot;");
    expect(feed).not.toContain("../first/photo.svg");
    expect(JSON.parse(text("posts.json"))).toEqual([
      { title: "Second <post>", date: "2026-11-10", updated: "2026-11-12", summary: "Code and a box.", author: "Grace", tags: ["intro", "Code Notes"], url: "https://example.com/blog/second/" },
      { title: "First", date: "2026-11-01", summary: "The first post.", author: "Ada", tags: ["intro"], url: "https://example.com/blog/first/" },
    ]);
    expect(text("sitemap.xml")).toContain("<url><loc>https://example.com/blog/second/</loc><lastmod>2026-11-12</lastmod></url>");
  });

  it("builds drafts when asked, a blog's own layout and theme, and comments", async () => {
    const config = { title: "N", url: "https://example.com/", author: "A", comments: { giscus: { repo: "a/b", repoId: "R", category: "Blog", categoryId: "C" } } };
    const own = await writeBlog({ ...BLOG, "blog.config.json": JSON.stringify(config), "layout.html": "<html><head></head><body><nav>mine</nav><!-- content --></body></html>", "theme.css": ".mine {}" });
    try {
      const built = await buildSite(own, { drafts: true, now: NOW });
      expect(built.files.has("draft/index.html")).toBe(true);
      const draft = built.files.get("draft/index.html") as string;
      expect(draft).toContain("<nav>mine</nav>");
      expect(draft).toContain('<section id="comments"');
      expect(draft).toContain('"data-mapping","pathname"');
      expect(built.files.get("style.css")).toContain(".mine {}");
      // A layout given, as a site gives the one it makes, in place of the blog's own.
      const inSiteLayout = await buildSite(own, { drafts: false, now: NOW, layout: "<html><head></head><body><nav>the site's</nav><!-- content --></body></html>" });
      expect(inSiteLayout.files.get("index.html")).toContain("<nav>the site's</nav>");
      expect(inSiteLayout.files.get("index.html")).not.toContain("<nav>mine</nav>");
    } finally {
      await rm(own, { recursive: true, force: true });
    }
  });

  it("leaves a scheduled post out of every page and list until its day, and shows it marked with the drafts", async () => {
    const scheduled = await writeBlog({ ...BLOG, "posts/next.comp.md": post({ title: "Next", date: "2026-11-26", tags: ["later"] }), "posts/next/plan.svg": "<svg/>" });
    try {
      const before = await buildSite(scheduled, { drafts: false, now: NOW });
      expect([...before.files.keys()].filter((path) => path.includes("next") || path.includes("later"))).toEqual([]);
      for (const path of ["index.html", "feed.xml", "posts.json", "sitemap.xml", "tags/index.html", "second/index.html"]) expect(before.files.get(path), path).not.toContain("Next");
      const shown = await buildSite(scheduled, { drafts: true, now: NOW });
      expect(shown.files.get("next/index.html")).toContain('<strong class="post-scheduled">Scheduled</strong> for <time datetime="2026-11-26">');
      expect(shown.files.get("second/index.html")).not.toContain("post-scheduled");
      const onItsDay = await buildSite(scheduled, { drafts: false, now: "2026-11-26T00:00:00Z" });
      expect(onItsDay.files.has("next/index.html")).toBe(true);
      expect(onItsDay.files.has("next/plan.svg")).toBe(true);
      expect(onItsDay.files.get("next/index.html")).not.toContain("post-scheduled");
      expect(onItsDay.files.get("feed.xml")).toContain("<title>Next</title>");
    } finally {
      await rm(scheduled, { recursive: true, force: true });
    }
  });

  it("gives every page the blog's default social image, and a post with its own that one, and none without either", async () => {
    expect(page("index.html").querySelector('meta[property="og:image"]')).toBeNull();
    const config = { title: "N", url: "https://example.com/blog/", author: "A", defaultSocialImage: { url: "card.png", alt: "The <card>" } };
    const own = { title: "Own", date: "2026-11-03", socialImage: { url: "own/cover.png", alt: "A cover" } };
    const asDefault = { title: "As the default", date: "2026-11-02", socialImage: { url: "https://example.com/blog/card.png", alt: "The card again" } };
    const imaged = await writeBlog({ ...BLOG, "blog.config.json": JSON.stringify(config), "posts/own.comp.md": post(own), "posts/as-default.comp.md": post(asDefault) });
    try {
      const built = await buildSite(imaged, { drafts: false, now: NOW });
      const head = (path: string) => {
        const window = new Window();
        window.document.write(built.files.get(path) as string);
        const document = window.document as unknown as Document;
        const content = (selector: string) => document.querySelector(selector)?.getAttribute("content");
        return [content('meta[property="og:image"]'), content('meta[property="og:image:alt"]'), content('meta[name="twitter:card"]')];
      };
      expect(head("index.html")).toEqual(["https://example.com/blog/card.png", "The <card>", "summary_large_image"]);
      expect(head("first/index.html")).toEqual(["https://example.com/blog/card.png", "The <card>", "summary_large_image"]);
      expect(head("own/index.html")).toEqual(["https://example.com/blog/own/cover.png", "A cover", "summary_large_image"]);
      // The list shows a post's own picture, linked to it; not the default's, which every post would show.
      const window = new Window();
      window.document.write(built.files.get("index.html") as string);
      const pictures = [...window.document.querySelectorAll(".post-list > li")].map((item) => {
        const link = item.querySelector(".post-image");
        return [item.querySelector("h2")?.textContent, link?.getAttribute("href"), link?.getAttribute("aria-hidden"), link?.getAttribute("tabindex"), link?.querySelector("img")?.getAttribute("src"), link?.querySelector("img")?.getAttribute("alt")];
      });
      expect(pictures).toEqual([
        ["Second <post>", undefined, undefined, undefined, undefined, undefined],
        ["Own", "/blog/own/", "true", "-1", "/blog/own/cover.png", ""],
        ["As the default", undefined, undefined, undefined, undefined, undefined],
        ["First", undefined, undefined, undefined, undefined, undefined],
      ]);
    } finally {
      await rm(imaged, { recursive: true, force: true });
    }
  });

  it("shows a post's images from the blog's own origin, and those of another origin as their alt text, with a warning", async () => {
    const body = "![ours](https://example.com/blog/card.png) and ![theirs](https://elsewhere.example/p.png)\n";
    const imaged = await writeBlog({ ...BLOG, "posts/images.comp.md": post({ title: "Images", date: "2026-11-04" }, body) });
    try {
      const built = await buildSite(imaged, { drafts: false, now: NOW });
      const window = new Window();
      window.document.write(built.files.get("images/index.html") as string);
      const article = window.document.querySelector(".post-body");
      expect([...(article?.querySelectorAll("img") ?? [])].map((image) => image.getAttribute("src"))).toEqual(["https://example.com/blog/card.png"]);
      expect(article?.querySelector(".compmd-image-refused")?.textContent).toContain("theirs");
      expect(built.warnings).toEqual(["posts/images.comp.md: its images from https://elsewhere.example show their alt text: compmd.config.json's `origins` doesn't name https://elsewhere.example"]);
    } finally {
      await rm(imaged, { recursive: true, force: true });
    }
  });

  it("shows every image, with no warning, when the blog's compmd.config.json allows every origin", async () => {
    const body = "![theirs](https://elsewhere.example/p.png)\n";
    const every = await writeBlog({ ...BLOG, "compmd.config.json": JSON.stringify({ origins: "any" }), "package.json": "{}", "posts/images.comp.md": post({ title: "Images", date: "2026-11-04" }, body) });
    try {
      const built = await buildSite(every, { drafts: false, now: NOW });
      expect(built.files.get("images/index.html")).toContain('<img src="https://elsewhere.example/p.png"');
      expect(built.warnings).toEqual([]);
    } finally {
      await rm(every, { recursive: true, force: true });
    }
  });

  it("keeps a post's language and direction on its body, and none on a post that writes neither", async () => {
    const arabic = await writeBlog({ ...BLOG, "posts/arabic.comp.md": post({ title: "الميناء", date: "2026-11-05", md: { lang: "ar" } }, "الميناء عند الغروب.\n") });
    try {
      const built = await buildSite(arabic, { drafts: false, now: NOW });
      const window = new Window();
      window.document.write(built.files.get("arabic/index.html") as string);
      const body = window.document.querySelector(".post-body [dir]");
      expect([body?.getAttribute("lang"), body?.getAttribute("dir")]).toEqual(["ar", "rtl"]);
      expect(body?.textContent).toContain("الميناء عند الغروب.");
      expect(page("first/index.html").querySelector(".post-body [dir]")).toBeNull();
    } finally {
      await rm(arabic, { recursive: true, force: true });
    }
  });

  it("refuses two things written at one path, naming both: tags that slug alike, a post named tags, a post's file named feed.xml", async () => {
    const cases: [Record<string, string>, string][] = [
      [{ "posts/c.comp.md": post({ title: "C", date: "2026-11-03", tags: ["C", "C++"] }) }, 'tags/c/index.html would be written twice: by the page of the tag "C", and by the page of the tag "C++"'],
      [{ "posts/tags.comp.md": post({ title: "Tags", date: "2026-11-03" }) }, "tags/index.html would be written twice: by the page of posts/tags.comp.md, and by the tags' page"],
      [{ "posts/feed.xml": "<feed/>" }, "feed.xml would be written twice: by posts/feed.xml, and by the feed"],
    ];
    for (const [files, message] of cases) {
      const clashing = await writeBlog({ ...BLOG, ...files });
      try {
        await expect(buildSite(clashing, { drafts: false, now: NOW })).rejects.toThrow(message);
      } finally {
        await rm(clashing, { recursive: true, force: true });
      }
    }
  });

  it("fails on a post with an error, naming it, and on a layout without its content", async () => {
    const broken = await writeBlog({ ...BLOG, "posts/broken.comp.md": post({ title: "Broken", date: "2026-11-02" }, ":: nowhere[Nothing]\n") });
    const noContent = await writeBlog({ ...BLOG, "layout.html": "<html><head></head><body></body></html>" });
    try {
      await expect(buildSite(broken, { drafts: false, now: NOW })).rejects.toThrow(/posts\/broken\.comp\.md has errors:\n- posts\/broken\.comp\.md:\d+:\d+: F002 unknown component `nowhere`/);
      await expect(buildSite(noContent, { drafts: false, now: NOW })).rejects.toThrow("layout.html has no `<!-- content -->` for each page's content");
    } finally {
      await rm(broken, { recursive: true, force: true });
      await rm(noContent, { recursive: true, force: true });
    }
  });
});
