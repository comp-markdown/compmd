+++
id = "01a24980-834e-7455-a05a-0fc5e0763ea5"
number = 339
title = "Component summaries in packs.json"
status = "approved"
tasks = ["CMD-530"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T03:58:08Z
updated = 2026-12-06T04:21:16Z
+++

`packs.json` gains `componentSummaries`, so the Components page draws its cards from it alone. Your answers: CR-284 (2026-12-02), plus `category`, `parts` and `keywords` (2026-12-06).

## What to check

- **The companion, §6.3** (`spec/compmd-registry-v1.md`): the new row. One summary per component that names no `parent`, in its document's order, `{name, summary, preview, category, parts, keywords}`, each key but `name` absent when empty.
  - `preview` is the component's own picture only. A client falls back to the pack's.
  - `keywords` are the signature's, then the pack's `package.json` keywords without `compmd` and `compmd-pack`. This is what the page searched before.
  - Changelog entry under Unreleased; the `packs.schema.json` item schema.
- **The companion doesn't add keys to entries.** `parent`, `category` and `keywords` are already in an entry, inside each component's `signature` (spec §7.3, §12.1, since CMD-533). So "defining them on entries too" needed no change.
- **The builder** (`compmd-index` 64f0f7a, `builder/lists.ts`) writes the summaries. For built-in entries written before signatures carried those keys, it reads them from the component itself. Tests: `lists.test.ts` (new) and `build.test.ts`.
- **`@compmd/registry`:** `cardsOfListed(listed)`, cards from a listed pack's summaries, alongside `cardsOf(entry)`.
- **The page** (`PackList.svelte`) reads `packs.json` alone. A pack listed without summaries (a `packs.json` from before this) still gets its cards from its entry, so the page keeps working until the index is rebuilt. A new browser test checks that no entry is fetched for a summarised pack.
- `npm-packages/wasm/src/parse-tree.ts`: the TypeScript `Signature` type gains `parent`, `category` and `keywords`, which the parse tree already writes.
- `docs/pack-index.md`, decision 17: describes the list as it now works.

## Order of pushing

Push `compmd-index` (64f0f7a) before this repository.
