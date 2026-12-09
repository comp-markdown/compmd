+++
id = "01a232a1-dad9-71ed-9ddb-061140570b59"
number = 266
title = "Developer Tools: a list of packs from the index"
status = "approved"
tasks = ["CMD-511"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T17:23:17Z
updated = 2026-12-01T17:25:37Z
+++

I13 of [the pack index](docs/pack-index.md): the Developer Tools' list of packs, as you approved it: a third tab, **Packs**, in the playground's tools only.

**The tab** (`npm-packages/devtools/src/PacksView.svelte`):
- `mountDevtools`' editor takes `packIndex: { root, openDemo }` (`src/pack-index.ts`). Given it, a third tab, **Packs**, sits beside Page and CompMD Inspector; without it, there is none. The inspector and the preview never have it.
- The tab reads `packs.json` when it opens. It groups the packs by category in the companion's order, with a filter over name, summary, components and category.
- Each card has the pack's picture (or its first components' names), name, summary and component count, plus:
  - **Open demo**: the host opens it;
  - **Copy import**: the `md:` frontmatter that imports every component, at the newest version's major.
- While the index loads, the tab says so; when it can't be read, it says that, with the index's root.
- The page stays mounted under the tab, as it does under the Inspector.

**The playground** gives `packIndex` with `index.compmd.dev`. Its `openDemo` goes to the demo's `?pack=` (CMD-509) through the playground's own `addressOf`.

**One reader of the index, not two:** the website's `src/pack-index.ts` (CMD-12) moved into `@compmd/registry` as `pack-index.ts`, which the website and the Developer Tools both depend on already. The index is the registry companion's section 6.
- It is now exported as `PACK_INDEX`, `readLists`, `newestVersion`, `readEntry`, `readDemo`, `importOf`, and the URL checks.
- Two functions are new, taken out of the Components page's list so both lists use them:
  - `groupListed(packs, filter)`, the grouping and the filter;
  - `importYaml(name, version, components)`, the import text, which the pack page uses too.
- `PACK_CATEGORY_LABELS` holds the category headings.
- The Components page, the pack page and the playground's `listed-pack.ts` import from `@compmd/registry`, and the website's copy is gone.
- The reader has unit tests of its own in the registry; before, only its users tested it.

**Not as the proposal wrote it, please check:**
1. **A built-in pack's card has no buttons.** A document never imports `@compmd/core` or `@compmd/basics` from npm, and their demos come with CMD-506.
2. **Release 0.15.0 isn't published yet** (CMD-503), so the devtools and registry READMEs list these changes under 0.15.0.

**Docs:** the devtools README (version line, example, *The tabs*), the registry README (version line, a new section *A pack index*), the website README, and `docs/devtools.md`, decision 8.

**Tests:**
- Registry: `pack-index.test.ts` covers the list, the newest version, an entry, a demo (its file first, a path outside the pack refused), the URL checks, the import, and the grouping with the filter.
- Devtools: `packs.view.test.ts` covers the groups, the filter, Open demo through the host, Copy import's text, a built-in pack without buttons, and the index unreachable. `panes.view.test.ts` checks that the third tab appears only when given, with the page kept mounted.
- Playground, in Chrome: the Packs tab lists a routed index, and Open demo goes to `?pack=`.

Checked:
- lint for registry, devtools and website;
- tests for registry (104), devtools (142) and website (212);
- the site's build.

**`cargo make site` itself failed twice**, both times the same way: in the check's first step, "page.waitForLoadState: Target page, context or browser has been closed", on the landing, spec, guides and blog pages, which this change doesn't touch. Run alone on the same build (`node scripts/check.ts --no-timing`), the check passed every step, the playground's included. I take it for the browser closing when the check starts straight after the build prints its PDFs, but I haven't found the cause.
