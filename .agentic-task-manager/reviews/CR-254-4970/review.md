+++
id = "01a2302c-3de1-7438-90a9-590620b14970"
number = 254
title = "The pack index: its design"
status = "approved"
tasks = ["CMD-499"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T05:55:35Z
updated = 2026-12-01T06:26:25Z
+++

The pack index's design (CMD-499), from your proposal and the answers on 2026-12-01. Decisions 1 to 7 are yours; 8 to 14 are proposals for you to check:

8. **The files:** `packs.json` (every pack, about 1 KB each), `names.json` (component name to packs, for the language server), an entry per version, and each demo's files.
9. **An entry's fields:** from npm, `package.json`, the processed document (each component's signature, as the parse tree writes it), the README, the demo.
10. **What a reviewer checks before listing** a pack. Listing grants no trust.
11. **A pack names its demo**, `compmd.demo`: a change to the registry companion (G2).
12. **Removal:** entries stay, marked `withdrawn`, and drop out of `packs.json`.
13. **A repository of its own**, `comp-markdown/pack-index`, publishing to `index.compmd.dev` (G1).
14. **`@compmd/index`** in this repository for the types, builder and reader; a small Rust reader for the language server.

**How it fits the language server's known packs:** decision 7 makes the index one more `Packs::known` source. Suggested scopes stay for teams' and private packs, and `@comp-markdown` stops being a default scope, since its packs are listed.

**The gaps, G1 to G5, are the questions for you:** hosting, `compmd.demo`, the builder's schedule, pictures, and who reviews listings.
