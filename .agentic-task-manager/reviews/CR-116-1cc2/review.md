+++
id = "01a20ebb-e4f2-7597-8b9e-5182c7e41cc2"
number = 116
title = "A public API for expressions outside a document"
status = "approved"
tasks = ["CMD-399"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T18:05:24Z
updated = 2026-11-24T18:06:16Z
+++

A host can now use the CEL profile and the `md.` functions for an expression outside a document, such as a computed field of a table. It parses the expression once, checks it against the record type of `md.doc` to get the result type, and evaluates it for each row. The values, errors and budget are the same as in a body.

- `compmd::cel` and `compmd::md` are public modules.
- `Error::diagnostic(expression)` gives the F024 a document reports: the same line and column, found in the same stage. `Processor::evaluate` now uses it too.
- `Program::selections(path)` lists the fields an expression selects by dot under `path`, each with its name and its range in code points, so a host can rename them. Strings that look like a path are skipped, and so are fields read by index and names a comprehension binds. For this, `Has` now keeps the position of its field's name.
- `Value::date` and `Value::timestamp` build values the way `md.` builds them.
- `MAX_DEPTH` is re-exported. A const check makes sure `Program` stays `Send + Sync`.
- `tests/expressions.rs` is an integration test of the whole flow against a body: types, per-row values, a type error, an evaluation error, the budget, and renaming.
- The Developer's Guide has a section, "Expressions outside a document". The crate README links to it.

To check: that the public surface is no wider than a host needs (`Selection`, `diagnostic`, `date`, `timestamp`), and that ranges are counted in code points.
