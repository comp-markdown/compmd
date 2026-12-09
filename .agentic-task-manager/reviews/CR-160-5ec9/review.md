+++
id = "01a21540-b004-76c0-a8b5-35ee98cd5ec9"
number = 160
title = "A pack’s compmd.languages: the spec, the check and compmd/blocks"
status = "approved"
tasks = ["CMD-427"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T00:28:10Z
updated = 2026-11-26T00:31:02Z
+++

A pack's content languages ([content languages in editors](docs/content-languages.md), decisions 2 and 3), with the spec change you chose (a).

## What to check

- **The spec**:
  - §6.4: the `compmd` field names the pack's document by its path, or, as an object, by its `document`. An object may say more, and the one with `library` is a library pack.
  - The companion §2: the object's `languages`, each with its `id` (a language its renderers `renders`), `textmate`, `treeSitter`, `aliases`, `languageId` and `extensions`. A processor ignores them.
  - The companion §5: a library pack is the object with `library`.
  - The changelog entry is under Unreleased. It isn't breaking: a string field reads as before.
- **Reading the object's `document`**: the processor (`resolve/load/packs.rs`), `compmd-project`'s `is_pack`, `@compmd/vite`'s `documentOf` and `@compmd/pack`'s `readPack`. Each has a test of the object form.
- **`compmd-pack check`** (`npm-packages/pack/src/languages.ts`): each entry's `id` is one of the languages the renderers in the pack's documents `renders`, read through the processor's parse. Each grammar is published and is what it says: a TextMate grammar is JSON with a `scopeName`, a tree-sitter grammar a WebAssembly module. The names are strings.
- **`compmd/blocks`**: each block now also gives its language's `aliases`, `languageId` and `extensions`. They come from the `package.json` of the pack its renderer comes from (the processor's `RenderedBlock` gains `pack`, the release). That works when the pack is on the disk; a registry pack the server doesn't hold gives none yet.
- `docs/content-languages.md` shows the object with `document`, and no longer says "no spec change".

## Worth a look

The site check (`cargo make site`) for the spec change runs after this review opens. I'll say if it fails.
