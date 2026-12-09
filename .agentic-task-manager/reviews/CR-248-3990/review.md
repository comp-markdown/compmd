+++
id = "01a22f89-f2fa-70d5-b941-1384ae273990"
number = 248
title = "@compmd/basics: the sandbox built-in pack"
status = "open"
tasks = ["CMD-309"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T02:58:19Z
updated = 2026-12-01T04:27:40Z
+++

Round 2: what full CI found in round 1.

- **Importing `@compmd/basics` now works as spec §6.3 and §6.4 say.** Round 1's parser refused every `@compmd/` import, so the approved sentence's "importing one the host doesn't list is F026" was dead code. Coverage caught it. Now only `@compmd/core` is refused by the parser, since it is never imported. Another `@compmd/` pack is imported when the host lists it as ambient, which picks its names over another ambient pack's. When the host doesn't list it, the import is F026, before the host would look for it on a registry. New conformance case: `resolve/built-in-listed`. New processor tests: a basic is listed trusted with no code when the pack is ambient, and is F002 when it isn't. The spec text is unchanged; the changelog entry says the import picks names, and names the new case.
- **Developer's Guide, chapter 25:** a section for the `basics` key; its test checks that every schema key has one.
- **Expectations:** the guide's own-components example and the playground's documents now have `@compmd/basics` in `ambient`, since it is on by default.

Coverage is at 99.01% of lines. The guides, the website and `cargo make packages` pass.
