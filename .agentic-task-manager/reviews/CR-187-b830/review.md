+++
id = "01a21c1d-f1e2-74a7-b707-7e6d4ce0b830"
number = 187
title = "The project index, definitions, references, hovers and workspace symbols"
status = "approved"
tasks = ["CMD-443"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T08:27:34Z
updated = 2026-11-27T08:47:14Z
+++

Task 1 of the five that CR-184 approved (decision 15, Q9, Q12): the project index, then four features on it: go to definition, references, hover and workspace symbols. They work in CompMD and plain Markdown files alike. The design's commits were CR-184's; this is the code.

## What to look at

- **`links/`**, read from the processor's trees:
  - `target.rs`: a link's destination, a project file and an anchor. A URL with a scheme, a passage alone, or nothing isn't followed. Paths are percent-decoded, and `/` means the root.
  - `headings.rs`: the expanded tree's headings with their anchors, each placed by its origin. The worker's and the index's expansions now keep origins (`origins: true`). This is how a CompMD heading built with `{{md.doc.title}}` gets its expanded anchor at its line, with no text read again.
  - `document_links.rs`: inline links and images, references and definitions, from the parse tree, slots included.
- **`project_index.rs`**, Q9: one index per root, made when the root's first document opens and read on a thread of its own with the `ignore` crate (a new workspace dependency). It skips `node_modules`, hidden folders and what `.gitignore` names (`require_git(false)`, so a project outside git is read the same), and stops at 10,000 files or a file over 1 MB.
  - A file not open is processed alone, with no packs, so it gives anchors and links only.
  - An open document's entry is its worker's after each change, and the background read never overwrites it.
  - A watched `.md` change re-reads that file, unless it is open.
- **Features:**
  - `link_definition.rs`: to a file's start, to the heading an anchor names, and from a reference to its definition. A file that isn't there gives `None`.
  - `references.rs`: on a heading, every link to its anchor across the project (the document's own links first, then each indexed file's), with the heading itself when `includeDeclaration` is set. On a reference or a definition, its label's uses.
  - `link_hover.rs`: the target's section up to the next heading of its level or higher, at most 12 lines, or a file's first lines.
  - `workspace_symbols.rs`: every index's headings, matched by the query's characters in order, any case, with the file as the container. Each symbol sits at the start of its line, so no file is read for a query.

  Definition and hover try the processor's hint first, so a component's name still wins.
- **Wiring:** the capabilities `referencesProvider` and `workspaceSymbolProvider`. `Asked` gains `path`, `index` and `links`. The index goes to the worker in its `Document`, because clippy allows `run` at most seven parameters. `compmd.links.enabled` (default `true`) switches it all off.

## Judgment calls

- A reference link whose label has a definition goes to the definition, not the definition's destination; the definition then goes on to its destination.
- References read a target file from the disk to convert positions to the client's encoding. A file open in another worker with unsaved edits is read as saved.

## Next

CMD-452 (completion), CMD-453 (the warning), CMD-454 (rename), CMD-455 (wiki links and passages).

## Checks

`cargo make ci` green (320 s; packages 239 s, coverage 48 s), lines 99.01%: the new modules are covered, the margin is thin.
