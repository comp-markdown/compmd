+++
id = "01a22fef-65b3-750d-8574-9db23b037f99"
number = 250
title = "Component: foldable, a section that folds"
status = "approved"
tasks = ["CMD-311"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T04:49:08Z
updated = 2026-12-01T05:40:24Z
+++

`foldable` finished (CMD-311), on top of CMD-310 (CR-249).

**A button and its content, not `<details>`.** The first version (CMD-309) was a `<details>`. A browser lays out nothing of a closed one, so no print rule can show its content, and the task asks for print open. Now it follows the ARIA disclosure pattern:
- a summary `<button>` with `aria-expanded` and `aria-controls`, and the content region;
- the folded region is `hidden="until-found"`, so the browser's find in page unfolds it at a match (`beforematch`); older browsers treat it as plain `hidden`;
- the reader's choice stays until the document's `open` changes, as before.

**Look:** on the basics' stylesheet, adopted once, next to the tabs':
- a chevron marker that turns as it unfolds, mirrored right to left, without the transition when the reader asks for less motion;
- the focus ring in `--compmd-accent`;
- on paper the content prints and the marker doesn't.

**Fallback:** its slot, as for tabs, so a processor without the pack shows the content without its summary. There is no spec change.

**Tests, in Chrome and WebKit:**
- summary and ARIA wiring, unfolded by `open`;
- click, and the reader's choice kept across renders until `open` changes;
- find in page (`beforematch`);
- the print rule;
- frame mode.

**Demo:** the playground's "The basics" now ends with a troubleshooting section of two foldables, one open.

**Docs:** the design doc's row 2 renamed `foldable`, with the name's origin and the decisions; decision 6's list; a Foldable section in the sandbox README.

The sandbox suite (718 tests), the website and lint pass. `cargo make ci` is running for CMD-310 and CMD-311 together.
