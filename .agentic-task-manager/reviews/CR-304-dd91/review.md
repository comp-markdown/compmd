+++
id = "01a23aa9-1b00-7509-833b-896ce67ddd91"
number = 304
title = "Refactorings: rename, inline, leaf and container, and the extracts"
status = "approved"
tasks = ["CMD-35"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T06:48:10Z
updated = 2026-12-03T07:15:38Z
+++

The five refactorings of `docs/refactorings.md` (approved in CR-299), built in four commits. Each one keeps the document valid: its tests check that a document has no more diagnostics after the action than before.

- **Leaf ↔ container** (`code_actions/leaf_container.rs`, `refactor.rewrite`): the fallback becomes the default slot, and back when the body is one paragraph. Continuation lines move with the opener, and list items keep their indentation. Not offered where content would be lost or the signature takes no default slot.
- **Rename a component** (`features/component_rename.rs`): every name token (uses, closers, `component=`), plus the frontmatter entry, rewritten as the organize actions write it.
  - *Imported:* only the local name changes, through `as`, which is dropped when you rename back.
  - *Defined:* the `md.export` entry changes too. Each project file that imports this one by path gets its entry and uses renamed (an entry with `as` keeps its local name). With `export.pack`, the public name stays as `{name: new, as: old}`.
  - *Refused:* with the reason, as an LSP error: `features::answer` now returns a `Result`, and the worker answers `RequestFailed`.
- **Extract a definition into a file** (`code_actions/extract_definition.rs`): the action's edit removes the fence and adds the import. Its command, `compmd.writeNewFile` (`src/new_file.rs`, never over a file), has the server write `<name>.comp.md` with the export and the imports the body uses (Q4).
- **Extract a selection** (`code_actions/extract_selection.rs`): whole blocks become a leaf with their first sentence; text in a line becomes an inline use. It goes into the document or into a file of its own, as `myComponent` (`myComponent2` when taken). A selection that reads `md.doc` or `md.data` is offered disabled. In VS Code the action then runs `compmd.renameAt` (Q3). The server learns the editor from `clientInfo` (`src/client.rs`, passed to the workers and to `Asked.editor_renames`).
- **Inline** (`code_actions/inline_use.rs`, `refactor.inline`):
  - *What it writes:* arguments, defaults (short and long form), slots, fallback, and the body's own headings shifted. The slots' headings stay as the caller wrote them (spec §7.2), and code blocks aren't touched. It adds `::: box {fence's params, the use's}` when either has box params. A component imported from a `.comp.md` file works too, under `as`.
  - *Disabled:* for an expression argument, a param in an expression, `md.slots`, nested definitions, or an imported body that reads `md.doc`.
- README: a *Refactorings* entry.
- Checked: the server's tests, clippy, and `cargo make ci`. Line coverage is 99.01% after tests for each refusal and edge case; the first run was at 98.87%.

Worth a look:
1. **An empty box.** A block use always expands to a `box`, even with no params (spec §7.2). The design writes the body without one, so inside a `row` or `grid` an inlined use becomes several items instead of one. The test compares the expanded trees with that empty box set aside. Should inline always write `::: box` for a block use, or only inside a layout container?
2. **Rename starts at a name in the body**, not at an import or export entry in the frontmatter (the processor gives no tokens there). Renaming from the frontmatter would need those positions.
3. **The VS Code side** of `compmd.renameAt` is in `editors/vscode/src/extension.ts`, which is still uncommitted CMD-25 work. It goes in with CMD-25's commit.
