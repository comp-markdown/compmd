+++
id = "01a249ae-f36c-77fc-96d0-f6575399e26b"
number = 342
title = "Controls on a box: the spec, conformance and the processor"
status = "approved"
tasks = ["CMD-590"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T04:48:52Z
updated = 2026-12-06T05:01:14Z
+++

Box controls in the spec and the processor, as [the design](docs/box-controls.md) (approved in CR-334) settles them. **The spec's wording needs the maintainer's go**: §7.7, §9.2, §9.3, §10.2, §12.3, §14 and the changelog's entry.

## What to check

- **The spec**
  - §9.2: `controls` (a flag, `true`, `false`, or a list of `zoom` and `expand`) and `zoom` (`natural`, `fit`).
  - §9.3: neither takes a breakpoint.
  - §7.7: a rendered block that draws has both controls by default.
  - §12.3: the tree writes `controls` as a list, in the order `zoom`, `expand`.
  - §14: controls never print.
  - §10.2: W130 (`controls` on an inline use, ignored) and W131 (`zoom` on a box without the `zoom` control).
- **The changelog**: breaking only for a signature that declares a param named `controls` or `zoom`, which is now F013 as for any common param.
- **The processor**
  - `controls.rs`: the control names, and how a value reads and is written.
  - `Kind::CONTROLS` and `Kind::ZOOM`.
  - F009 for an expression on either: they are decided as the document is written.
  - `validate/params/box_controls.rs` gives W130 and W131.
  - `expand/controls.rs` gives a drawing block's default controls, drops them on an inline box and writes the list.
- **Hints**: a rendered block's `controls` shows `true` as its default.
- **Conformance**
  - new: `expand/controls`, `validate/controls-F009`, `validate/controls-inline-W130`, `validate/zoom-W131`;
  - updated: the code-renderer cases' expanded trees, which now hold the default `controls`.
- **The guides**: W130 and W131 in the Author's Guide (chapter 25) and the Developer's Guide (chapter 26), each with a document that makes it.
- **The renderer**: it lists both names as common params and gives them no CSS yet. CMD-591 draws the buttons.
