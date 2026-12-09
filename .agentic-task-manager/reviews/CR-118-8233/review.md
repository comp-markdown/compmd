+++
id = "01a20ed9-9a13-73b0-9565-1c1c7cb58233"
number = 118
title = "The audit spec questions, decided"
status = "approved"
tasks = ["CMD-270"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T18:37:51Z
updated = 2026-11-24T18:44:15Z
+++

The audit's five spec questions, as decided with the maintainer, written into the spec with changelog entries under `### Unreleased`.

- **S4, a release's own name (§6.4):** a release whose `package.json` `name` isn't the imported pack, or whose `version` is outside the import's version, can't be loaded: F026, with the reason. The F026 catalog row says so.
- **S5, work (§8.5):** a work floor separate from the 100,000 nodes. Every processor does up to 1,000,000 iterations of `each` and template slots and invocations, and MAY stop with F034 beyond. The F034 row names both limits.
- **S9, depth (§4.1, §8.5):** blocks nested up to 100 deep and invocations nested up to 100 deep. Beyond, a processor MAY stop with F038 (new). It is found at parsing for blocks and at evaluating for invocations (§11). For recovery (§10.3), the block renders as plain text and the invocation renders its fallback. §4.1 no longer says "to any depth".
- **S28, W109 (§8.1):** the scheme rule applies when an interpolation comes before the URL's first `:`, `/`, `?` or `#`, so `java{{…}}` is checked. A scheme written before the interpolation is checked as a written URL. The W109 row matches.
- **S31, classes and ids (§15):** kept as written. A host SHOULD keep its own styles out of the area it renders a document into, and a processor MAY prefix ids, rewriting the document's links to them.

The guides follow:
- The Author's Guide's chapter 21 gets F038, and its rows for F034 and W109 are updated.
- The Developer's Guide's chapter 22 updates the same two rows. F038 goes under "In the catalogue, not reported" until CMD-282 builds it.

The range also holds 7f8a448, CMD-401's test fix, which has its own review (CR-117). CMD-270's commits are 026f7b0 and 0e39d9b.

To check:
- **Examples share their document's limits.** §8.5 now says it, under "Work". This covers audit S8, which CMD-279 builds. Agreed with the work floor, but not asked about on its own.
- **No conformance cases here.** CMD-279 and CMD-282 add them, with the code that passes them. Their descriptions now say what was decided.
