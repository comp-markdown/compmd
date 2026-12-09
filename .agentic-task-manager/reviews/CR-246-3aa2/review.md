+++
id = "01a22f33-1ca2-7233-92af-3bfadf593aa2"
number = 246
title = "Named time zones in pure expressions, from the processor tzdb"
status = "approved"
tasks = ["CMD-495"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T01:23:28Z
updated = 2026-12-01T05:41:05Z
+++

Named time zones in pure expressions, from the processor's own tzdb (CMD-495), as you settled on 2026-12-01: bundled for pure expressions only, a render keeps the host's zones, and your wording.

**Spec (§8.1, §8.2), with its changelog entry:**
- A pure expression's getter names an offset, or an IANA name read from the processor's own copy of the tzdb, never the host's or the system's. A name that copy lacks is F024 when evaluated.
- A processor states the release beside the spec version it implements, and a render reads it as `md.tzdb` (in the variables table and the variables list).
- Two details I decided, please check:
  - Names are read ignoring ASCII case, as the data's lookup does and `Intl` does too.
  - The result paragraph now says a getter naming a zone gives the same result for the same tzdb release.

**Processor:**
- `src/cel/zones.rs`: `jiff-tzdb` 1.0 (tzdb 2026f, Unlicense or MIT; cargo-deny passes) read with `jiff` 1, default features off, `alloc` only.
- A pure evaluation's `offset()` takes an offset, then a name; the error for an unknown zone says how to name one.
- `compmd::tzdb_version()`; `md.tzdb` in a render, with its type, name check and hint.

**WebAssembly:** `tzdbVersion()` exported. The module is 4.22 MB, up from 3.88 MB before CMD-493 and this, about 230 KB of it zone data, as measured.

**Conformance:**
- `pure/time-zone` now reads `Europe/Berlin`, in either case, and an unknown name fails.
- `pure/time-zone-daylight-saving`: New York's offset on each side of both of its 2026 changes.

**Docs:** the processor's pure-expressions design (decision 3 settled), the WebAssembly README, and the Author's Guide (chapter 23, `md.tzdb`).

**Tests:** the processor's and the WebAssembly package's all pass; clippy and lint are clean. `cargo make ci` is running.
