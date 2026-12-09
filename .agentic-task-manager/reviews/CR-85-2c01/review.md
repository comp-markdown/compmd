+++
id = "01a20b44-5cdf-75ab-bffc-9b7bd9922c01"
number = 85
title = "A pinned import gets only its own pack cached release"
status = "approved"
tasks = ["CMD-277"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T01:55:59Z
updated = 2026-11-24T02:43:43Z
+++

Closes audit S4's registry side: a pinned import no longer takes cached files by integrity alone.

- `PackCache` keys a release's files by a new `ReleaseId` (pack, version, integrity), in `release-id.ts`, with `releaseKey` for a cache's own keys. `memoryCache`, `defaultCache` and the resolver's in-flight map use it. `defaultCache` moves to a new Cache Storage cache, `compmd-registry-v2`, as its layout changed.
- The kept pinned path goes through the same policy as a download (`#withheld`): a denied version is a release with no files (F026), and the size cap is checked against the kept files' own size (`unpackedSizeOf`), since no registry metadata is read on that path.
- Tests: another pack's cached release under the pinned integrity isn't given (F035 from the registry's integrity); a kept pinned import is denied and capped; the cache keeps files only for the same pack and version, in memory and Cache Storage. The existing pinned test still serves the same pack and version from the cache with nothing fetched.
- Docs: the registry README (0.11.0 note, the cache section), design decision 10, and packs-from-a-registry.

To check: the size of kept files is counted from their bytes (text re-encoded as UTF-8), not the registry's `unpackedSize`. The processor's side (a release's `package.json` name against the import) stays with the spec decisions task.
