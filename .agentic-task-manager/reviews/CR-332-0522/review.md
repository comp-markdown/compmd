+++
id = "01a245b1-2b28-70d8-b3ba-237c88110522"
number = 332
title = "The renderer resolves relative destinations by the host’s resolver"
status = "approved"
tasks = ["CMD-569"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T10:12:48Z
updated = 2026-12-05T20:36:02Z
+++

`createPage` and `createRegion` take `resolve(destination, kind)`, so a host showing several documents in one page (a review's two revisions side by side) resolves each view's relative destinations against its own document's base.

## What to check

- **The rule** (`destination.ts`, `resolveDestination`): a destination is asked about when it has no scheme and isn't a `#` fragment (nor empty); `/root.png` and `../x` count, since they are relative to the document too. Without a resolver, destinations stay as written, as before.
- **Where it applies**: Markdown links and images, links and images by reference (the definition's URL), raw HTML's `href` and `src` (`kind` by the tag: an `img`'s is `image`), a document's own font files (`FontFaces`, the page's and an example's), and an example's whole document, through the same surface. The renderer's own elements (a footnote's `#fn-1`) are untouched.
- **Safety**: what the resolver gives is checked with `safeUrl`, as any URL is, so a resolver can't make a link `javascript:`; raw HTML's attribute is dropped then, a Markdown link becomes its text.
- **Order with the other options**: a pack's file still goes through `packFile` and never through `resolve`; `images` and `fonts` get the resolved URL; `ownSchemes` still decides which schemes pass.
- `imageSources` and `fontSources` take the resolver as a last optional argument, so a host lists what the page will ask for. The sandbox doesn't pass one yet: its frames show one document each.
- Docs: the README (a paragraph beside *Images from elsewhere*, and 0.17.0), the Developer's Guide chapter 7 with the review example.

## Tests

`src/destination.test.ts`: two pages of one document at two revisions' bases, each link, image (Markdown, reference, raw HTML) and font resolved against its own, the pack's image by `packFile`, `#tides`, `https:` and `app:` untouched, each `kind` as asked; a resolver giving `javascript:` drops the destination; `imageSources` and `fontSources` resolved. The renderer's 608 tests pass, lint clean; the guides' 298.
