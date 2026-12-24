# compmd-pack

The names [CompMD](https://compmd.dev/) packs and their files are known by (spec §6.4), each checked once, when it is made:

- `PackName`: `@scope/name`, as npm names scoped packages; `is_reserved` for `@compmd/`.
- `ReleaseId`: a pack at one version, `@kit/mermaid@1.2.0`.
- `FilePath`: a file's path in a pack, which can't leave it.
- `Place`: a release and a file's path in it, `@kit/mermaid@1.2.0/dist/mermaid.js`.
- `Integrity`: `sha256-`, `sha384-` or `sha512-` and its digest, as written (the spec's examples shorten one, `sha512-9c1fQe…`).

The processor (`compmd`, which re-exports it as `compmd::pack`) and `compmd-host` both use it, so these mean one thing everywhere. In JSON each is what the spec writes: a name, a path and an integrity are strings, and a place is `{"pack", "version", "path"}`.

## Stable surface

What the crate keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): the names (`PackName`, `ReleaseId`, `FilePath`, `Place`, and `Integrity` with its `Algorithm`), the error `InvalidInput`, and `range` and `newest_matching`. Anything its API documentation doesn't show is internal.

## Status

Released with CompMD's packages at the same version.

**Versions:**
- **1.1.0:** the release's version; nothing else changed.
- **1.2.0:** the release's version; nothing else changed.
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** nothing changed; released with `compmd` 1.3.0, on the spec's version 1.2 (a component's state, in a file it writes), which also reads a GFM alert in a file with CRLF line endings as an alert.
- **1.4.0:** nothing changed; released with `@compmd/render` 1.4.0, whose box keeps its toolbar above a drawing's own layers, and `@compmd/registry` 1.4.0, whose listed packs' demos bring their files that aren't text.
- **1.5.0:** nothing changed; released with `@compmd/render` 1.5.0, whose zoomed box no longer stops a wheel's scroll short in WebKit, and `compmd-lsp` 1.5.0, which asks nothing about npm.
- **1.6.0:** nothing changed; released with `compmd-lsp` 1.6.0, whose preview follows links between documents and can be opened over SSH.
- **1.0.0:** the release's version. Its types that a minor version may add to are `#[non_exhaustive]`. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** the release's version; nothing else changed.
- **0.19.0:** the release's version; nothing else changed.
- **0.18.0:** the release's version; nothing else changed.
- **0.17.0:** Breaking: `Invalid` is `InvalidInput`, named for what its data is.
- **0.16.0:** the release's version; nothing else changed.
- **0.15.0:** the release's version; nothing else changed.
- **0.14.0:** the release's version; nothing else changed.
- **0.13.0:** the release's version; nothing else changed.
- **0.12.0:** `range`, what the version or range after a pack's name in an import's `from` is (spec §6.1), and whether it is one exact version (`1.4.2` is that release only), and `newest_matching`, the newest of a list of versions a range takes, for a host that picks the release a document needs. Nothing breaks.
- **0.11.0:** `FilePath::join_folder`, the folder a relative path such as `../guide/` names from a file's folder (`None` when it leaves the root), and `Algorithm::ALL`, every algorithm an integrity may name. The crate declares its `rust-version` (1.99) and ships its licence. Nothing breaks.
- **0.10.0:** the same as 0.9.0.
- **0.9.0:** the same as 0.8.0.
- **0.8.0:** the same as 0.7.1.
- **0.7.1:** the same as 0.7.0; its homepage and links name the website's new address, [compmd.dev](https://compmd.dev/).
- **0.7.0:** the first version.
