+++
id = "01a21168-f084-75ee-8f02-fc2441423ccb"
number = 135
title = "The Playground in the site, on the Developer Tools editor"
status = "approved"
tasks = ["CMD-247"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T06:33:39Z
updated = 2026-11-25T14:32:41Z
+++

The Playground split from the editor, as settled in conversation (2026-11-25): the reusable editor is `@compmd/devtools`' editor mode (a document's text beside its page), which already is a part any page embeds, so no second package does the same; the Playground is the site's page on it, and moves into the site.

What to check:
- **The move** (`git mv`, history kept): `npm-packages/editor/` is `website/playground/`, with `packs/minimermaid`; the package `@compmd/editor` is `@compmd/playground` (private, unpublished as before). The Playground itself is unchanged: its text beside its page, the menu of documents, the host's stylesheets.
- **Paths**: in the Playground, those that named a sibling package (`compmd.config.json`'s schema and the site's app pack, the site's header, footer, `base.css` and search, the wasm benchmarks' fixtures, the site's content, README links, minimermaid's link to `@compmd/pack`); outside it, `pnpm-workspace.yaml`, the lockfile, `website/package.json`, `scripts/assemble.ts`, the Pages workflow's paths (`website/**` covers it now), `lychee-inputs.txt`, the website's ESLint ignores (a package of its own), and the sandbox's test that compiles the Playground's charts.
- **The designs**: `website/docs/design.md` decision 1 (the playground in `website/playground/`, on the Developer Tools' editor, which is the reusable part); `docs/editor-support.md` decision 8: the editors' preview is the page full window with the Developer Tools' inspector behind a tab (or a key), no text of its own, sharing the editor's worker and splices, compiled into the server. `docs/devtools.md` and `docs/running-components-in-the-sandbox.md` keep `npm-packages/editor/` where they describe what was there then.
- Docs: the root README lists the playground under `website/`; the website's README and its dev command.

Checked: `cargo make ci` (the Playground's lint and tests, in Chrome, among them) and `cargo make site`.
