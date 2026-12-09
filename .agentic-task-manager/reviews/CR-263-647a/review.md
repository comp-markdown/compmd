+++
id = "01a2313e-12a6-7278-ac70-7c7dc573647a"
number = 263
title = "Website: the Components page, from the pack index"
status = "approved"
tasks = ["CMD-12"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T10:54:41Z
updated = 2026-12-01T21:53:53Z
+++

I10 of the pack index, decision 17: the website's Components page, drawn in the reader's browser from the index.

- **`website/components/`** is one static page. Its script draws what the address names, and the header now reads Spec · Guides · Components · Blog · Playground.
  - **`/components/`, the list:** `packs.json` grouped by category in the companion's order, with a filter over name, summary, components and category. Each card shows the picture (or the first component names when there is none), the name, the summary and the number of components.
  - **`/components/?pack=@scope/name`** (or `&version=`), a pack's page, built from its entry:
    - the description, licence, links (source, home page, npm, the entry itself) and the frontmatter that imports every component;
    - each component's doc, with its params' table: type, default and doc;
    - the README, rendered by `plainHtml`;
    - the demo, drawn live in the sandbox's strict frame with the pack fetched from npm by the reader's browser (`demo.ts`, `resolvePacks` with `fetch: "direct"`);
    - Try it, which opens `?pack=` in the playground (CMD-509).

    What a pack couldn't get from npm is shown above the demo.
  - **Loading and failure:** the page says it is reading the index until the index answers, and says it couldn't when it can't, linking to the index's files. Without the script, a `<noscript>` points to `index.compmd.dev`.
- **The page's own configuration** (`components/compmd.config.json`) names npm, with `fetch: "direct"`, and trusts nothing of the site's, like the playground's. It offers `d3`, as the others do, so the site keeps one build of the frames. `cargo make site`'s `oneCopy` check found that.
- **`website/src/pack-index.ts`** reads the index (the list, an entry, a demo's files, the import's range). The playground's `listed-pack.ts` now uses it too, with no change in behaviour; its tests pass.
- **Removed:**
  - the first design, `website/docs/components.md`, and its links in `docs/pack-index.md`;
  - CMD-12's first build files, which were never committed (`build/components.ts`, its test, `component-pages.ts`, `processor-module.ts`), and the uncommitted `snapshots.ts` change that went with them.

  The basics' demos stay, uncommitted, for CMD-506.
- **Also changed:** the sitemap lists `components/`, and the website README describes the page.

**Not as the task wrote it, please check:** the list's cards don't show the licence. `packs.json` has no licence (companion §6.3), so showing it would mean reading every pack's entry for the list. A pack's page shows it.

**Tests:** `components/test/page.test.ts` builds the page as the site does and opens it in Chrome. The pack index and npm are the test's (`page.route`): the Mermaid pack of this repository, packed as published, with its demo and picture. The tests cover:
- the list, grouped and filtered, its picture loaded;
- the index unreachable, said with its link;
- a pack's page in light and dark: the import, a param's doc, the README, Try it's link, and the demo's diagram drawn in the frame in the scheme;
- on a 390 px phone, the list and a pack's page don't scroll sideways. This test found that a pack's name, one long word, overflowed as the heading, so headings break anywhere.

I also looked at screenshots of both views.

Checked: `cargo make site` passes, lint is clean, and the site's (91), the playground's (115) and the page's (5) tests pass.
