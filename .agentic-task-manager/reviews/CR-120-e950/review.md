+++
id = "01a20f10-e153-7300-a762-6b53eb6ae950"
number = 120
title = "What the spec decisions settled, in the processor"
status = "approved"
tasks = ["CMD-282"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T19:38:14Z
updated = 2026-11-24T20:08:13Z
+++

The processor now builds what CMD-270 put into the spec: S4, S9, S28 and S31.

**A release's own name (§6.4).** `package()` in `resolve/load/packs.rs` refuses, with F026, a release whose `package.json` `name` or `version` isn't the release imported. Ambient packs go through the same check. Conformance case: `resolve/release-another-name-F026`.

**Nesting depth (§8.5, F038, new).** `Code::F038`, with `NESTING` = 100 in `nesting.rs`.
- **The deep tree itself.** The fork parses 10,000 nested `>` markers fine. What overflowed the stack was dropping that tree, and our own walkers recursing over it (`Labels::collect` among them). So `parse/nesting.rs` cuts the fork's mdast as soon as it is parsed, without recursion. A quote, list item or footnote definition past 100 becomes the paragraph of its text. A list is cut whole, since its items can't be paragraphs.
- **Containers.** The converter also counts the component containers open around a block. A block cut there takes back the cuts inside it, so each cut is reported once. A container opener past the limit is kept as its line of text, with its content in its parent and its closer as text. What is too deep inside it isn't reported again.
- **Invocations.** `component()` counts the invocations under way, built-in ones (`each`, `if`, `box`) included. The 101st renders its fallback with F038. Invocations inside that fallback fall back without reporting again. Within one document this matches block nesting, since every nested invocation is also a nested block.
- **Tests and cases.** `tests/depth.rs`: 10,000 quote markers, quotes and lists at the limit, a list past it, quotes inside 100 containers, a 101st container, and a chain of definitions at 100 and 101. Conformance cases: `base-syntax/quotes-too-deep-F038` (column 201, the 101st marker), `containers/nested-too-deep-F038` and `expand/invocations-too-deep-F038`, which is 100 nested `box`es around one more invocation.
- **The guide.** Chapter 22 lists F038 under `parse`, and its test checks the `evaluate` case too.

**W109 (§8.1).** `checked_url` warns when an interpolation comes before the URL's first `:`, `/`, `?` or `#` as written, through `interpolates_scheme`. `[x](java{{…}})` is now caught, and a written `app:notes/{{id}}` is left as written. Covered by a test in `tests/expand/tree.rs` and the case `expand/url-scheme-part-W109`.

**Classes and ids (§15).** Nothing changes in the processor. The renderer's README now tells hosts to render into an element their own styles don't reach.

To check:
- Inline nesting (emphasis nested thousands deep) isn't limited. §8.5 and S9 are about blocks.
- A definition's body is a document of its own, so its block depth starts again at 0. The expanded tree can then nest deeper than 100 blocks, through invocations, which are limited to 100 themselves.
