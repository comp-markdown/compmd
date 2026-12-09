+++
id = "01a20e19-8957-75a2-896c-31b9ef512c93"
number = 107
title = "Vite: a pack folder read by one module, confined to the pack"
status = "approved"
tasks = ["CMD-297"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T15:08:04Z
updated = 2026-11-24T16:55:18Z
+++

Audit S21 (Vite part), S22, I4, I5, R8, B19 and A10. A pack's folder is now read by one module, `@compmd/vite/pack-folder`, which the plugin, the bundle and `@compmd/pack` share. Each path a pack names stays inside the pack.

## The module (`npm-packages/vite/src/pack-folder/`, one concern a file)
- `confined.ts`: `isPackPath` and `joinedInPack`, the processor's `FilePath` rule. A path never leads out of the pack with `..`, never starts at `/`, and has no name with `\`, `:` or NUL.
- `manifest.ts`:
  - `manifestAt`.
  - `identityOf`: the name is a pack's name and the version is semver. Both become a bundle folder, `packs/<name>@<version>/`.
  - `documentOf`: `compmd` must be a path in the pack.
- `references.ts`: `mdOf` (it was written three times) and `referencesOf`. That is everything §8.6 resolves against the pack:
  - relative imports;
  - data `from` and `fallback`;
  - fonts' files;
  - link and image destinations inside ` ```compmd component=… ` definitions.
  A destination that starts with an interpolation is the caller's. One that interpolates after literal text is `unlisted`.
- `reach.ts`: `reachOf` follows the documents a pack imports.
- `published.ts`: `publishedFiles` reads `files` as npm does: globs, folders, and what npm always adds. A match outside the pack, or a pattern through `..`, is dropped.
- `pack-error.ts`: one `PackError`. `@compmd/pack` re-exports it.

## What changed, by finding
- **S21:** the plugin's `readPack` refuses a `from` with `\` or `:`, or one that leaves the pack. Before, it checked only for `../` at the start.
- **S22:**
  - A pack's name and version are checked before either names a bundle folder.
  - An installed package whose `package.json` names another pack is refused.
  - `files` globs are confined to the pack.
  - A folder pack without `files` publishes only what its documents name, plus what npm always adds (your answer). If a definition names a path no one can list in advance, such as `./icons/{{icon}}.svg`, the build stops and asks for `files`.
  - An installed pack without `files` is still copied whole, since that is what npm published.
- **I4:** one rule for a pack's name, the registry's `isPackName`, now capped at 214 characters as in the processor. The configuration uses it for `packs` and `deny`, so `@-x/y`, which a registry serves, can now be listed or denied.
- **I5:** the bundle reads a deny range with the processor's `newestMatching`, as the resolver does, instead of `semver.satisfies`.
- **R8 and B19:**
  - `@compmd/pack` reads its document, imports and fonts through the module.
  - The publish check reads `files` with globs (`dist/*.js` passes), and the whole folder when there is no `files`.
  - It now checks every file the documents reach: data and definition images too, and paths that leave the pack.
  - `publishedSize` counts what is published.

## A point to check
I applied the "can't be listed" rule to data `from`s too: `./{{md.input.region}}.csv` in a pack without `files` stops the build, as an interpolated destination does. Say if data should be left out of that rule.

## Docs
- The `@compmd/vite` README: what the bundle copies, and the new subpath.
- `docs/hosting.md`'s bundle layout.
- The `@compmd/pack` README and Developer's Guide chapter 17: what the check finds.

## Tests
- Unit tests for `confined`, `references` and `published`.
- The plugin's `readPack`: Windows names, a `compmd` outside the pack, bad names and versions, and an installed package named as another pack.
- The bundle:
  - a folder pack without `files` copies its data, fallback, font, image and link target, and nothing else;
  - an interpolated destination stops the build;
  - `../**` and `/x` copy nothing outside the pack.
- The configuration: names under the shared rule.
- The registry: the length cap.
- The publish check: globs, no `files`, and data, image and outside paths.
