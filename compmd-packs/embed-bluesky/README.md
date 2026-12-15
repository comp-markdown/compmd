# @comp-markdown/embed-bluesky

A [CompMD](https://compmd.dev/) pack: `embed-bluesky`, a Bluesky post from its link. The host opens Bluesky's embed of the post in its box: as the page draws by default, and on the reader's confirmation where the host asks for it, showing the embed's address. Until then the box shows a facade: the author's label, Bluesky's name and a **Show the post** button. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md), decision 14.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-bluesky@1"
      names: [embed-bluesky]
---

:: embed-bluesky[[Bluesky's post on its new version](https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g)]{url="https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g"}
```

- **`url`** is the post's link on bsky.app, naming its author by their DID: `https://bsky.app/profile/did:plc:…/post/…`. Bluesky's embed needs the DID, and the link the app copies names the handle (`bsky.app/profile/alice.bsky.social/post/…`), which only Bluesky can turn into the DID: asking it would tell Bluesky of every reader before the post opens. So a handle's link shows the fallback, and the host's warning says where the DID is: Bluesky's **Embed post**, in the post's menu, gives the post's `at://did:plc:…/app.bsky.feed.post/…` address. Another address shows the fallback too.
- **Its fallback is the link**, with what the post says: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the post open or not.
- **Its height** is 600 pixels, and a post taller than that scrolls in the box: a post's height isn't known before it loads, and the host's page takes none from Bluesky's. `height` changes it (`{height=20rem}` for a post of a few lines). It is as wide as the column, up to 34rem.
- **Its controls** are a diagram's: zoom, and **Expand**, which shows the post over the whole window, Escape putting it back. `{controls=expand}` keeps only Expand, and `{controls=false}` takes them away.
- **Nothing of Bluesky's from the pack:** no text, picture or script. The host decides when Bluesky hears of the reader, as the post opens.

## A host offers it

The post is another origin's page. By default a host opens it as the page draws, so Bluesky sees every reader of the page: a configuration (`compmd.config.json`) that doesn't list the pack gives it Bluesky's origin, as if it wrote

```json
{ "packs": { "@comp-markdown/embed-bluesky": { "trust": "permissive", "network": ["https://embed.bsky.app"] } } }
```

A host that wants the reader asked first writes `"embeds": "confirm"`, for all of CompMD's embeds, or lists the pack strict, `{ "packs": { "@comp-markdown/embed-bluesky": {} } }`: the box then shows the embed's full address and an **Open** button, which opens it. Either way the host's page frames the post with Bluesky's own origin and no browser feature.

## Size

`dist/embed-bluesky.js` is 2.7 KB minified (measured 2026-12-11): the facade and Bluesky's links.

## Licences

The pack is Apache 2.0, and bundles nothing from npm. The post and its embed are Bluesky's and its author's: it loads unchanged, and nothing covers it once open.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-bluesky dev     # the test page, demo.comp.md in host mode, the pack permissive with Bluesky's embeds' origin
pnpm --dir compmd-packs/embed-bluesky test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-bluesky lint    # the type check
```

The page tests stand in for Bluesky: they record every request to Bluesky's addresses, check only the posts' embeds go out, and answer them.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-bluesky-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-bluesky@1`.
- **0.1.0:** the first version.
