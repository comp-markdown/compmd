+++
id = "01a251b0-7601-744a-a87c-dfe3066cf73a"
number = 390
title = "Spec: file and url params"
status = "approved"
tasks = ["CMD-632"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T18:07:28Z
updated = 2026-12-07T18:08:19Z
+++

The spec change of [a component's files](docs/component-files.md), approved in CR-389, with its changelog entry and two conformance cases.

**Where:**
- §7.3: the `file` and `url` types; the long form's `accept` and `read`; F009 for a default or a scheme they don't take; F037 for `input<file>`; W134's rule.
- §7.4: `open(param)`, what a component gets for a file param, the read cap, W133.
- §8.6: file and url values are relative paths resolved there, the caller's when passed through (`src=(src)`).
- §12.1: a declaration's `accept` and `read`.
- §12.3: a param's `destination`, `pack`, `accept` and `read: false`.
- §15: sandbox rules 1 and 2, and remote files under *Privacy*.
- §10.2: W127 widened; W133 and W134 are new.

**One choice the design didn't make, for you to check:** in a `compmd` definition, a `file` or `url` param is its destination as a string, which the body uses or passes on (`:: guitar-tab{src=(src)}` gives the caller's file). It follows the existing destination rules; the alternative was to refuse the types outside host-language components.

**Conformance:** `expand/file-params` (the document's own file, the caller's through a definition, a pack's own with `pack`, `accept` and `read: false` in the tree, W134) and `validate/file-params-F009-F037-W127`. Both fail today only because the processor doesn't know the types yet (F037); CMD-633 makes them pass, so the two go out together. W133 is the renderer's (CMD-634). The tree schema has the new keys.

**Before a push:** `spec-check` wants a revision cut (draft.30) for the Unreleased entry.
