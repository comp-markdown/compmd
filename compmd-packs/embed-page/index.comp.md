---
md:
  import:
    - from: ./dist/embed-page.js
      names: [embed-page]
  export:
    pack: "@comp-markdown/embed-page"
    version: "0.1.0"
    names: [embed-page]
---

# @comp-markdown/embed-page

`embed-page` shows a web page in place, from its `https:` address: the host opens the page in its box. Until then the box shows a facade with the author's label, the page's site and an **Open the page** button, at 4:3. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-page[[CompMD's site](https://compmd.dev/)]{url="https://compmd.dev/"}`.

A host that makes the pack permissive opens the pages its `network` lists as the page draws, and only those: a site's origin, `https://compmd.dev`, and from CompMD 0.20.0 a site's subdomains, `https://*.example.com`, or every page, `https:`, for a host whose own authors write every document, as a blog's do. Another asks the reader first, showing the page's full address. A page that refuses to be shown in another site's page shows the browser's own error in the box.

```compmd component=embed-page signature {width=100% max-width=48rem controls}
doc: |
  A web page in place, from its https address, opened by the host in its box: as the page draws where the host makes
  the pack permissive for the page's site, on the reader's confirmation of its full address otherwise. Its fallback
  should be the link, with the page's title.
keywords: [web page, page, site, iframe, embed]
print: fallback
params:
  url:
    type: url
    doc: The page's address, `https://…`. Any other (`http:`, or one with a user name or password) shows the fallback.
examples:
  - |
    :: embed-page[[CompMD's site](https://compmd.dev/)]{url="https://compmd.dev/"}
```
