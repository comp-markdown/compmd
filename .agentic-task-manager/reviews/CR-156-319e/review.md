+++
id = "01a21518-8b14-74d4-82a3-9482e1c4319e"
number = 156
title = "The language server’s code actions: quick fixes, organize imports and frontmatter, YAML and TOML"
status = "approved"
tasks = ["CMD-421"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T23:44:19Z
updated = 2026-11-25T23:45:14Z
+++

The language server's code actions ([the design](docs/language-server.md#templates-code-actions-refactorings-in-1), task 10), without the signature actions (now CMD-428) and the registry quick fix (now CMD-420's).

## What to check

- **`textDocument/codeAction`** (`features/code_actions.rs`): the kinds it offers are in the capabilities. It answers only the kinds the client's `only` names, or kinds under them (`source` takes `source.organizeImports`).
- **Quick fixes**:
  - `diagnostic_fixes.rs`: a diagnostic's `fix`, such as "did you mean", becomes a preferred quick fix. A diagnostic at a point (a name's start) is reached anywhere in the text its fix replaces.
  - `pack_imports.rs`: an unknown name (F002) that one of the project's packs exports gets "Import `aside` from `@kit/notes@1`", with the same edit auto-import makes.
- **One rewrite for the frontmatter** (`code_actions/frontmatter.rs`). It reads the frontmatter as written, through a new processor API, `compmd::frontmatter::Written`: the value with keys in written order and the line of each key, YAML or TOML. It then writes it again with `yaml_writer` or `toml_writer`. A full-line comment stays above the key after it; a comment after a value on the same line doesn't survive. Both writers have a property test: anything written reads back the same through the processor.
- **`source.organizeImports`**: imports sorted by `from`, imports of one source merged, names sorted by local name, unused names dropped.
  - A name counts as used when the body invokes it or `md.export` lists it (a re-export).
  - Fonts are never dropped. An import left with nothing goes.
  - Imports of one source that differ in anything else (`integrity`) stay apart.
- **`source.organizeFrontmatter.compmd`**: the author's keys first, then `md` with its keys in §2.1's order (`compmd::frontmatter::md_keys()`).
- **The common keys (Q7)**: `title`, `description`, `date`, `tags` and `md.lang`. Each is offered alone, as "Add `title` to the frontmatter", and each is inserted where it goes, nothing else changed. A document without a frontmatter is offered them on its first line.
- **`refactor.rewrite`**: "Write the frontmatter in TOML", and back to YAML. When TOML can't hold a value (YAML's empty value), the action is disabled and says which.

## Worth a look (choices I made)

1. **The organize actions rewrite the whole frontmatter** in the writers' layout. A value's quotes and its flow or block style can change, along with the order. Alternatives: edit only the part that moves (the import list, the keys out of order), which is much more code for each syntax; or offer organize only for frontmatters already in the writers' layout.
2. **The add-key actions have a kind of their own, `source.addFrontmatterKey.compmd`.** Under `source.organizeFrontmatter.compmd`, an editor set to organize on save would add the keys unasked, and Q7 says never.
3. **The added keys get empty values**: `""` for the text ones, `[]` for `tags`. `md.lang` gets `en`, its default. Today's date for `date` is the alternative.

Once you've chosen, I'll write the choices into the design's code actions.
