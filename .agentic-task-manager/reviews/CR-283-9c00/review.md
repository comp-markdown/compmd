+++
id = "01a237b2-a38d-7386-91c6-a9eae9d99c00"
number = 283
title = "The index listing pull request checks"
status = "approved"
tasks = ["CMD-508"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T16:59:43Z
updated = 2026-12-02T18:28:13Z
+++

I9 of the pack index: a listing pull request's checks, in `comp-markdown/index` (commit `6e85aae` there, pushed; this commit moves the submodule to it).

- **The change** (`builder/listing-change.ts`): listing.json is JSON, format 1, only `format`, `packs` and `withdrawn`; each listed pack has a scoped name, `listed` as a day and `by`, nothing else; in name order, none twice; a listed pack isn't changed, only names added or removed.
- **Each added pack** (`builder/check-listing.ts`): not listed already; on npm with a version that isn't deprecated; its newest version fetched and checked and its entry built by the builder (`makeEntry`, now also giving the demo's F diagnostics); `compmd-pack` among its keywords; an SPDX licence (`spdx-expression-parse`); its picture kept and its demo processing with the pack, else errors. A name one or two edits from a listed one, or in `@comp-markdown` or `@compmd`, is flagged for the maintainer, not refused (`builder/close-names.ts`).
- **One comment** with the errors, the flags and what each entry says (its category, licence, components and params), found again by its marker and edited at each push (`gh pr comment --edit-last --create-if-none`); the check fails on any error.
- **The workflow** (`.github/workflows/listing-checks.yml`) runs on `pull_request_target`, which can comment on a fork's pull request, so it runs nothing of the pull request: it checks out main, installs main's lockfile, and reads the pull request's listing.json with `git show` as data. Untrusted values reach the shell only as environment variables.

Tests: 17 (7 new), against a registry served from the test; the type check is clean. A local run against npm, adding `@comp-markdown/badge` to a listing without it, passed with the scope flagged and the entry shown. The workflow itself runs for the first time on the first listing pull request.
