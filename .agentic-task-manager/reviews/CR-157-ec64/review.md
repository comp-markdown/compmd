+++
id = "01a21521-9bfe-7474-a312-551363e9ec64"
number = 157
title = "Code actions: the coverage fix and the design’s choices"
status = "approved"
tasks = ["CMD-421"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T23:54:13Z
updated = 2026-11-25T23:55:06Z
+++

What came after CR-156's approval.

- **Coverage**: CI's first run had the workspace at 98.997% of lines, under 99%.
  - `pack_imports.rs` finds the unknown name with one `Option` helper.
  - `toml_writer.rs` has no branch that can't be reached.
  - Two tests added: an import the frontmatter can't take, and imports of one source where only one has names.
  - `cargo make ci` is green.
- **The design** (`docs/language-server.md`, code actions): the three choices CR-156 asked about, as they were approved:
  - `source.addFrontmatterKey.compmd`, the kind of the common keys;
  - the keys' empty values;
  - the organize actions write the whole frontmatter again.
