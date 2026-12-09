+++
id = "01a21c71-fcac-7194-aede-f018dd0a3aea"
number = 190
title = "The broken-link warning, and the references no definition defines"
status = "approved"
tasks = ["CMD-453"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T09:59:22Z
updated = 2026-11-27T17:18:25Z
+++

Task 3 of [links and headings](docs/language-server.md#links-and-headings) (decision 15, Q10, Q12): the broken-link warning, with Q10's processor change.

## What to look at

- **The markdown-rs fork** (`crates/markdown-rs`, a commit of its own there): `to_mdast_with_undefined_references` gives the mdast and each reference whose label no definition defines, `UndefinedReference { label, position }`, the label as written and its text's place. `label_end` records them as it parses: a full reference (`[text][label]`) by its own label after it, a collapsed (`[label][]`) or shortcut (`[label]`) one at its `]`; never a resource, a footnote call or an empty `[]`, each once though a full reference is tried twice. They travel the tokenizer's results as definitions do (`Subresult::append`). `to_mdast` is the new function without them. The fork's readme says so; its test `compmd_undefined_references` and the doctest pass with the fork's whole suite (with the readme's pins).
- **The processor:** `Processor::unresolved_references()` (`compmd::unresolved_references::UnresolvedReference`), in plain Markdown documents too, in code points. It parses the document's text again with its syntax, so the labels a container or any part of the document defines count, and an edit is followed; one in an inline component's fallback, parsed on its own, isn't seen. It costs one more parse of the fork per call. Doctest and unit tests.
- **The server:** `features/broken_links.rs`, published with the processor's diagnostics after each processing: a link (or a definition's target) to a file that isn't there, an anchor its target's headings haven't (a target the index hasn't read, or that isn't Markdown, is left unchecked), a label no definition defines. Severity warning, source `compmd`, code `broken-link`. `links.diagnostics` (`true`, under `links.enabled`): the server drops them while it is off, and a change of it reprocesses every document, so they are posted again. A file created or removed on the disk reprocesses them already.
- The server's README.

## To decide

- The fork's commit and this one's submodule pointer aren't pushed: the fork first, with your go.
- Every edit now parses the document once more for its labels (in the server's worker). Fine for the documents we have; say if you want it measured against the editor's budget first.

## Checks

Unit tests for each part; a protocol test: two warnings posted for a document, none once `links.diagnostics` is off. `cargo make ci` green: 99.01% of lines, 4 min 32 s.
