// @vitest-environment node
// The site's blog's layout, made from a page template and the site's header and footer. `blog.integration.test.ts`
// builds the blog in it.
import { CONTENT_MARKER } from "@compmd/blog";
import { describe, expect, it } from "vitest";
import { blogLayout } from "./blog.ts";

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
