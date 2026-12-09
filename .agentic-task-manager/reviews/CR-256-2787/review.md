+++
id = "01a2305c-22b2-74b8-98cd-ab0a5a602787"
number = 256
title = "Companion spec: The CompMD pack index"
status = "approved"
tasks = ["CMD-501"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T06:47:54Z
updated = 2026-12-01T07:08:28Z
+++

The new companion spec, *The CompMD pack index* (CMD-501, I2 of the pack index). As you decided, it's written from the accepted design, and approving this review is the go on its wording.

**`spec/compmd-index-v1.md`:**
1. **Conventions:** an index is JSON files under a root ending in `/v1/`, served with `Access-Control-Allow-Origin: *`. Every object has `format: 1`, and a client ignores keys it doesn't know.
2. **The files:** `packs.json`, `names.json`, `packs/<scope>/<name>/<version>.json`, and a version's demo and picture under `packs/<scope>/<name>/<version>/<path>`.
3. **The lists:** each pack's name, built-in mark, category, summary, components, picture and versions (newest first); and each component name to the packs that give it.
4. **An entry's fields:** from npm, `package.json`, the processed document (components with `kind` compmd, code or host, and the parse tree's signature), the README, the demo and its files, the picture, and `withdrawn`.
5. **A version's files:** byte for byte from the tarball, checked against its integrity, never code. A demo imports its pack by name, which a client fetches from a registry.
6. **What never changes, and withdrawal:** an entry is written once and only gains `withdrawn`; withdrawn versions leave the lists.
7. **Running an index:**
   - the builder SHOULD run no pack code;
   - it checks integrity and size first;
   - a version with an F diagnostic gets no entry;
   - pictures follow the registry companion's rules;
   - listing grants no trust.
8. **What a client does:** shows the entry for the version an import's range picks, suggests but never imports or edits on its own, treats entry text as the author's, and works without the index when it can't be reached.

**JSON Schemas:** `spec/schemas/index-v1/` holds `packs`, `names` and `entry`.

**A second companion, everywhere one was assumed:**
- **The spec-revision tool** takes a list of companions, and dates each one only when it changed since the last tag. Its tests cover one changing while the other doesn't.
- **The website's spec page** shows each companion after the spec, in its own section (`#registry`, `#index`), with links between all three within the page. A version without the index just leaves it out.
- **The link checker** (`cargo make links`) maps `#index` links to the file.
- **The changelog** (its intro and an entry), the README's spec table and AGENTS.md name both companions.

The spec-revision tool's tests (14) and the website's companion tests pass, and the website lints clean. `cargo make ci` runs next.
