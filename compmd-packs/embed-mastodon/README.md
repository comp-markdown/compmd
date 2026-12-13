# @comp-markdown/embed-mastodon

A [CompMD](https://compmd.dev/) pack: `embed-mastodon`, a Mastodon post from its link, on any server. The host opens the server's embed of the post in its box: as the page draws for the servers it lists where it makes the pack permissive, and on the reader's confirmation otherwise, showing the embed's address. Until then the box shows a facade: the author's label, the post's server and a **Show the post** button. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md), decision 14.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-mastodon@1"
      names: [embed-mastodon]
---

:: embed-mastodon[[Mastodon on portability](https://mastodon.social/@Mastodon/117762358651459689)]{url="https://mastodon.social/@Mastodon/117762358651459689"}
```

- **`url`** is the post's link on its author's server, `https://<server>/@<user>/<number>`, opened at its `/embed`. Only an address shaped like a post is taken: a profile's, a sign-in page, a remote account's post as another server shows it (`/@user@other.server/…`), an `http:` address or one with a user name or password show the fallback, and the host reports why.
- **The facade names the server** as the browser spells it: an international name shows as `xn--…`, so a name that looks like another server's shows as itself.
- **Its fallback is the link**, with what the post says: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the post open or not.
- **Its height** is 600 pixels, and a post taller than that scrolls in the box: a post's height isn't known before it loads, and the host's page takes none from the server's. `height` changes it. It is as wide as the column, up to 34rem.
- **Its controls** are a diagram's: zoom, and **Expand**, which shows the post over the whole window, Escape putting it back. `{controls=expand}` keeps only Expand, and `{controls=false}` takes them away.

## What a server learns of the reader

Once the post opens, the reader's browser asks the post's server for its embed page, its pictures and its script: the server sees the reader's address, their browser, and the host's site (the referrer, its origin only). Before the post opens, nothing.

## A host offers it

Every Mastodon server is its own site, run by anyone, so the host decides which it trusts:

- **Permissive, for the servers it lists.** A host that makes the pack permissive and gives it servers' origins opens their posts as the page draws, so each server sees every reader of the page. A post on a server it doesn't list is refused, the box showing the host's line and the link.

  ```json
  { "packs": { "@comp-markdown/embed-mastodon": { "trust": "permissive", "network": ["https://mastodon.social"] } } }
  ```

- **Strict, as it is by default:** a post on any `https:` server, once the reader confirms it in the box, on the host's own **Open** button, which shows the embed's full address.

Either way the host's page frames the post with the server's own origin and no browser feature: it can run its scripts and open a window on the reader's click, never navigate the host's page, submit a form or reach the host's page. A server's page could still pass itself off as something else, a sign-in form, as any page can: that is why a host lists the servers it trusts (threat T22).

## Size

`dist/embed-mastodon.js` is 2.2 KB minified (measured 2026-12-11): the facade and the post's address's check.

## Licences

The pack is Apache 2.0, and bundles nothing from npm. The post and its embed are its server's and its author's: it loads unchanged, and nothing covers it once open.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-mastodon dev     # the test page, demo.comp.md in host mode, the pack permissive with https://mastodon.social
pnpm --dir compmd-packs/embed-mastodon test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-mastodon lint    # the type check
```

The page tests stand in for mastodon.social: they record every request to it, check only the posts' embeds go out, and answer them.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-mastodon-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-mastodon@1`.
- **0.1.0:** the first version.
