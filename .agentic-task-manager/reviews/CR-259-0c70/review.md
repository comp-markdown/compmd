+++
id = "01a23096-2f73-76c9-8d89-ba1b97040c70"
number = 259
title = "The playground opens a listed pack’s demo"
status = "approved"
tasks = ["CMD-509"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T07:51:18Z
updated = 2026-12-01T07:53:03Z
+++

I11 of the pack index: `/playground/?pack=@scope/name` (with `&version=` for a version other than the newest) opens a listed pack's demo. This is what the Components page's **Try it** opens.

- **`website/playground/src/listed-pack.ts`** reads `index.compmd.dev/v1/` as companion §6 says:
  - `packs.json` for the newest version (skipped when a version is named);
  - the entry;
  - each file of `demo.files`, from `packs/<scope>/<name>/<version>/<path>`.

  It makes a playground document of them, the files as the document's own. The demo imports its pack by name, so the tools fetch the pack from npm as they do for any document.
- **Addresses** take only a scoped pack name and a version with no `/`. An entry path that leaves the pack (`..`, absolute) is refused before anything is fetched.
- **`App.svelte`**:
  - The menu gets the demo first. Until it is read, the page says so ("Opening … demo").
  - A pack the index doesn't list, a missing demo or a file the index can't serve opens a page saying why.
  - The address bar and "Copy link to selection" keep `?pack=` for it, through a new optional `address` on a playground document.
  - `exampleIndex` takes the menu it looks in.
- **Tests**:
  - Unit tests with a fake index: the newest version or the named one, the files asked in order, a pack not listed, a 404, a path outside the pack, the error page.
  - A Chrome test in `npm.test.ts`: the index is answered by the test, the Mermaid pack comes from the local registry, and the demo's two diagrams (one from a data file the demo reads) draw with no diagnostics. A second test checks that a pack not listed opens the page saying so.
- **Docs**: the playground README.

**Found on the way, filed as CMD-513 and not fixed here.** The test uses a small demo, not the Mermaid pack's own. With the real demo, the components inside its `compmd {render=both}` examples fail in frame mode when the pack comes from a registry ("mermaid: undefined"). The same uses draw outside an example. Every demo is written that way, so `?pack=` shows real demos' examples undrawn until CMD-513 is fixed. CMD-12 now depends on CMD-513.

Checked:
- `pnpm --dir website lint` is clean.
- The playground's unit tests (99) pass.
- `npm.test.ts` (5) and `address.test.ts` pass in Chrome.
