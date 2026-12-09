+++
id = "01a21e81-a0ab-7301-a1ef-779e263fbbfa"
number = 195
title = "Every reference to a metadata path, and the edits that rename its key"
status = "approved"
tasks = ["CMD-460"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T19:35:41Z
updated = 2026-11-27T19:55:10Z
+++

From IN-3, as decided (2026-11-27): every reference to a metadata path, and the edits that rename its key, in the crate and in `@compmd/processor`.

## What to look at

- **`path_references.rs` (public):**
  - `MetadataPath` (`md`, then two names or more);
  - `PathReferences { reads, unrewritable }` and `KeyRename { edits, unrewritable }`, with `KeyRead { start, end }` in code points as `TextEdit` counts them;
  - `PathError` (`NotAPath`, `NotAKey`).
- **`Processor::path_references(path)` and `rename_key(path, key)`**, with doctests:
  - a read is the key's name in a selection by dot, in `has(…)`, or the text of a string literal index (raw and triple-quoted too, as written);
  - an index computed when it runs (`md.doc[name]`), and a literal written with escapes, are `unrewritable`, at the `[` or the literal;
  - the frontmatter's own key isn't edited: it is the host's, or the writer's;
  - a new key must be one the CEL parser reads after a `.` (`in` is one).
- **`written_expressions.rs`:** the document's expressions with where they start, as the parser reads them: each param's `(…)` (component lines, inline components, definition fences) and each interpolation's `{{…}}` (text, quoted params). They come from the syntax tokens' line reader, which now records them on the way, so there is one walk of the lines, not two. The spec puts computation only there (§8), so nothing in the frontmatter is read.
- **`cel::Program::indexings(path)`:** each index of a path (a string literal's key, or none for a computed one) and where it is. It comes from the same walk as `selections`, which now collects both.
- **`@compmd/processor`:** `OpenDocument.pathReferences` and `renameKey` (and the JSON class's), in UTF-16 positions, as `edit` takes them (`Text::utf16`, new), throwing on a wrong path or key; their types, `KeyRead`, `PathReferences`, `KeyRename`, with TSDoc.
- Both READMEs.

## Tests

- The task's document: the key in text, an `if`, a quoted param and an expression, an `each`, `:value` and a definition's param, plus the same text in a code span, a code block, prose and a CEL string, and `due_dates`. Find gives exactly the seven reads and the computed index. Rename's edits applied, with the frontmatter's key renamed as the host would, leave the look-alikes as they are, and the expanded tree, without positions and the frontmatter node, is the same as before.
- Other paths (`md.input.week`, `md.data.sales`), literal forms, a plain Markdown file, wrong paths and keys.
- The WebAssembly document in UTF-16 positions past an emoji; the TypeScript API on the same.
- `cargo make ci` green: 99.01% of lines, 6 min 36 s.
