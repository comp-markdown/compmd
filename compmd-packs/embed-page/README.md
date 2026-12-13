# @comp-markdown/embed-page

A [CompMD](https://compmd.dev/) pack: `embed-page`, a web page shown in place from its `https:` address. The host opens the page in its box: as the page draws where it makes the pack permissive for the page's site, and on the reader's confirmation of the full address otherwise. Until then the box shows a facade: the author's label, the page's site and an **Open the page** button, at 4:3. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md), decision 13.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-page@1"
      names: [embed-page]
---

:: embed-page[[CompMD's site](https://compmd.dev/)]{url="https://compmd.dev/"}
```

- **`url`** is the page's address, `https://…`. Another (`http:`, `data:`, or one with a user name or password in it) shows the fallback, and the host reports why.
- **Its fallback is the link**, with the page's title: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the page open or not.
- **Its size** is 4:3, as wide as the column up to 48rem; `aspect-ratio`, `height`, `max-width` and `width` change it. A page reads better taller: `{aspect-ratio=3/4}`.
- **Its controls** are a diagram's: zoom, and **Expand**, which shows the page over the whole window, Escape putting it back. `{controls=expand}` keeps only Expand, and `{controls=false}` takes them away.
- **The facade names the site** as the browser spells it: an international name shows as `xn--…`, so a name that looks like another site's shows as itself.
- **A page that refuses to be framed** (by `X-Frame-Options` or its `Content-Security-Policy`'s `frame-ancestors`, as many sites' sign-in pages do) shows the browser's own error in the box. The fallback link still opens it.

## A host offers it

The page is another site's, so the host decides who sees it and when:

- **Permissive, for the sites it lists.** A host that makes the pack permissive opens the pages its `network` lists as the page draws, so their sites see every reader of the page. A page it doesn't list is refused, the box showing the host's line and the link.

  ```json
  { "packs": { "@comp-markdown/embed-page": { "trust": "permissive", "network": ["https://compmd.dev"] } } }
  ```

  An entry is a site's origin, as above; from CompMD 0.20.0, also a site's subdomains, `https://*.example.com` (not `example.com` itself), or `https:`, every page. `https:` is for a host whose own authors write every document, as a blog's do: their pages open as any site's page would, and a reader never has to confirm one. A host where anyone can write a document lists the sites instead, or keeps the pack strict.

  ```json
  { "packs": { "@comp-markdown/embed-page": { "trust": "permissive", "network": ["https:"] } } }
  ```

- **Strict, as it is by default:** any `https:` page, once the reader confirms it in the box, on the host's own **Open** button, which shows the page's full address.

Either way the host's page frames it with the page's own origin and none of a player's browser features: it can run its scripts and open a window on the reader's click, never navigate the host's page, submit a form or reach the host's page.

## Size

`dist/embed-page.js` is 1.9 KB minified (measured 2026-12-11): the facade and the address's check.

## Licences

The pack is Apache 2.0, and bundles nothing from npm. The page is its site's: it loads unchanged, and nothing covers it once open.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-page dev     # the test page, demo.comp.md in host mode, the pack permissive with https://compmd.dev
pnpm --dir compmd-packs/embed-page test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-page lint    # the type check
```

The page tests stand in for compmd.dev: they record every request to it, check only the demo's pages go out, and answer them.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-page-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-page@1`.
- **0.1.0:** the first version.
