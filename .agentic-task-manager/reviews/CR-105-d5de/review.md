+++
id = "01a20c11-8332-757a-b316-e8997505d5de"
number = 105
title = "spec-revision: a cut that is whole or not at all, and a release cut"
status = "approved"
tasks = ["CMD-305"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T05:40:04Z
updated = 2026-11-24T16:56:42Z
+++

Audit B26: `cargo make spec-revision` cuts a revision whole or not at all.

- **`cutRevision(root, today, git, { release })`:** the cut's writing part, out of `main`, with its git passed in (`Repository`, `Git` plus `commit` and `tag`) so the tests can make one fail.
  - It stops before writing anything when the next revision's tag exists.
  - It also stops when the current revision has no tag. Before, the companion counted as unchanged; now it says whether that can't be told.
  - A commit that fails puts the three files back and says so.
  - A tag that fails after the commit says how to tag it by hand.
- **A release's header:** `cargo make spec-revision --release` cuts `1.0` from `1.0-draft.N`, with the spec's and the companion's headers and the changelog's heading `### 1.0, <date>`, tagged `spec-v1.0`. `releaseOf` refuses a spec that is already a release. RELEASING.md's spec steps now use it instead of a bare `git tag`, and the Makefile task passes its arguments on (`${@}`).
- **Smaller:** the date is the local day (`localDay`), not UTC's. `### Unreleased` is found and replaced line by line with its line ending, so a CRLF changelog reads and keeps its endings. `main` takes the arguments and a `Repository` and catches the tool's errors as exit 1, with the usage for anything else (2).
- **Tests** (`spec-revision.test.ts`): a commit that fails leaves the three files as they were; an existing tag stops the cut with nothing written or committed; so does a current revision without its tag. Also covered: a release's cut, `releaseOf`, CRLF, `localDay`, and a whole cut's commit and tag. `cargo make spec-check` passes on the repository as it is.
- `docs/releases.md`, decision 1, says both.
