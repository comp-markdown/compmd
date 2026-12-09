+++
id = "01a21454-77fa-7462-b759-8c0ecb62bbc2"
number = 148
title = "The registry rules in compmd-host"
status = "approved"
tasks = ["CMD-19"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T20:10:09Z
updated = 2026-11-25T20:15:05Z
+++

The registry rules in `compmd-host`, built as [the design](docs/registry-rules.md) you approved in CR-146: the `registry` feature, `compmd_host::registry::Resolution`, a state machine the host drives with its own I/O.

## What it has

- **`resolution.rs`:** the loop and every decision of `@compmd/registry`'s `resolve.ts`, with the same messages:
  - ask what's missing, then resolve each import once;
  - a library's version that every range asked for it matches;
  - a pinned import from the cache, and a pinned integrity the registry's doesn't equal (fileless, the processor's F035);
  - the policy before any download (deny, the size cap against `unpackedSize`, a SHA-512 to check by);
  - a release fetched once, however many imports resolve to it;
  - a stale list when the registry fails;
  - `give_up(pack, seconds)` for a host's timeout.
- **`step.rs`:** the steps and answers, as plain data, and JSON (`kind` tags, camelCase) for CMD-422. A cache's keep steps don't hold a round up.
- **`metadata.rs`:** npm's abbreviated metadata, the tarball's URL resolved against the registry's, and the tarball only from its registry's origin (the TypeScript `NpmRegistry`'s rule, now the crate's).
- **`tar.rs`:** gzip read by hand (its header and optional fields), then `miniz_oxide`'s raw inflate up to the cap, and the tar as `tar.ts` reads it, with its limits. **`integrity.rs`:** `sha2` and `base64`. **`file_types.rs`:** the files a frame may load.
- **`newest_matching`** and the processor's reading of a range moved to `compmd-pack` (decision 5); `compmd::host::newest_matching` re-exports it.

## Not as the design says

- **The shared fixture files (decision 7) aren't in this change.** The tests run in memory, a registry and a cache in the test with tarballs built there, because only Rust runs them yet. The files come with their second runner, `@compmd/registry`'s tests, in CMD-422, which now says so. Tell me if you want them here.
- **`next()` is `next_steps()`**, since clippy flags a `next` that isn't an iterator's (the design's API block says so now).
- **gzip's CRC isn't checked:** the tarball's SHA-512 against its integrity already is, before it's read.
- **CMD-422 needs no `wasm-bindgen-futures`:** with the state machine, `@compmd/registry` awaits its own `fetch`. Its description says so now.

## Tests

22: the rules' modules, and the resolution driven by a host in memory through each case of `resolve.test.ts` that is a rule's (not `fetch: "host"`'s origin, which stays the JavaScript's). `cargo make ci` passes.
