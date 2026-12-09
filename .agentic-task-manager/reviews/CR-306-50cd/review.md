+++
id = "01a23ae1-1310-715a-96ac-8a79f89a50cd"
number = 306
title = "The formatter: component lines in their canonical form, from the tree"
status = "approved"
tasks = ["CMD-34"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T07:49:18Z
updated = 2026-12-03T08:15:39Z
+++

The formatter, built to docs/formatting.md as approved in CR-298, decisions 2, 3 and 5 kept.

- `features/formatting/component_lines.rs` rebuilds each component line from the processor's tree:
  - *openers and leaves:* marker, name, the leaf's fallback right after it, and ` {params}`, each param's own source text one space apart;
  - *the other lines:* continuations as `::: + params`, closers as `::: /name`, slots as `:: #name`;
  - *inside a line:* inline components' `{params}` with no inner padding, and a definition fence's info string one space between its words.
- **Indentation:** kept in a list item or a quote. Each line keeps its own prefix, so an opener on `- ::: box` keeps the marker, and its closer keeps only the item's indentation. Elsewhere indentation goes.
- `features/formatting.rs`:
  - *blank lines:* one where W108 is reported, and one after a closer that a paragraph directly follows; none others added or removed;
  - *tables:* aligned as before;
  - *edits:* one per changed line; a range formats the lines it meets.
- **Safety:** a line recovery made, or one whose rewrite would change more than spaces and tabs, is left as written. That second check was added for a duplicate param (F017), which the tree holds once, so rebuilding the line would have dropped one.
- **Tests:** one or more per rule; formatting twice changes nothing; every conformance case keeps its expanded tree and diagnostics, W108 aside. That test found the two bugs above, both fixed.
- `docs/formatting.md`: approved, the safety rule added, and a wrong example corrected (`:::+` isn't a continuation line; the grammar needs a space before `+`). Open question 1 (long lines) isn't built.
- README: *Formatting*. Checked: 448 server tests, clippy, coverage 99.01%.

Worth a look: the meaning test runs over the conformance set, not the spec's and guides' examples the design also names. Those are mostly the same constructs.
