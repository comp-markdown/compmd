// @vitest-environment node
// The site's blog's layout, made from a page template and the site's header and footer. `blog.integration.test.ts`
// builds the blog in it.
import { CONTENT_MARKER } from "@compmd/blog";
import { describe, expect, it } from "vitest";
import { blogLayout, missingLibraries } from "./blog.ts";

const TEMPLATE = `<!doctype html><html><head><link rel="icon" href="../logo/icon.svg"><link rel="stylesheet" href="../assets/spec.css"><!--head--></head><body><!--app--><script type="module" src="../assets/spec.js"></script></body></html>`;

describe("blogLayout", () => {
  const layout = blogLayout(TEMPLATE, ({ content }) => ({ head: "", body: `<header class="site">The site</header><main>${content}</main>` }), (href) => `/* ${href} */`);

  it("puts the site's header around the blog tool's content marker", () => {
    expect(layout).toContain(`<header class="site">The site</header><main>${CONTENT_MARKER}</main>`);
  });

  it("inlines the template's stylesheets, and starts its other links at the site's root, for pages at any depth", () => {
    expect(layout).toContain("<style>/* ../assets/spec.css */</style>");
    expect(layout).toContain('href="/logo/icon.svg"');
    expect(layout).toContain('src="/assets/spec.js"');
    expect(layout).not.toContain('="../');
  });
});

describe("missingLibraries", () => {
  it("picks the warnings of a component rendering its fallback for a library the site doesn't offer", () => {
    const missing = "posts/music.comp.md:24:13: W121 `@comp-markdown/chord@0.3.0` needs `@comp-markdown/chord-shapes` `^0.5.1`, which this host couldn't get, so its components that use it render their fallbacks";
    const other = "posts/notes.comp.md:3:1: W110 the document is written for CompMD 1.3, and this processor implements 1.0";
    expect(missingLibraries([other, missing])).toEqual([missing]);
    expect(missingLibraries([other])).toEqual([]);
  });
});
