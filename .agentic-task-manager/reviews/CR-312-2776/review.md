+++
id = "01a23d13-b1ee-728c-a7a1-5daab3652776"
number = 312
title = "Release 0.16.0, with the spec’s draft 27"
status = "approved"
tasks = ["CMD-544"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T18:03:50Z
updated = 2026-12-03T18:09:40Z
+++

Release 0.16.0, with the spec's draft 27. It is published:
- every `@compmd/*` npm package, at 0.16.0;
- the crates, `compmd-lsp` among them, on crates.io;
- the GitHub release `v0.16.0`, with the six `compmd-lsp` binaries and `SHA256SUMS`.

**The release commit (c347c3e9)**
- 0.16.0 in:
  - the 12 npm packages;
  - the 8 crates;
  - the workspace's crate versions;
  - the Tauri plugin's dependency on `compmd-host`;
  - both Cargo lockfiles.
- `compmd-markdown` stays 0.3.0, since the fork didn't change.
- `SPEC_VERSION` is `1.0-draft.27` in the crate and in `@compmd/processor`, and so are the READMEs that name it.
- The sandbox is on `@compmd/textmate` 0.4.0, the grammars released today, with `minimumReleaseAgeExclude` moved to it.
- Each package's README has its 0.16.0 line. The breaking changes:
  - the sandbox's protocol version 6 (`uncaught`);
  - `highlightWith` takes one Shiki;
  - `splitYaml` is gone;
  - `hints::Subject::Syntax` (Rust) and `HintSubject`'s `syntax` (TypeScript).
- The grammars submodule is at their v0.4.0 release commit.

**A flaky test (7ed78be, not pushed yet)**
- `observe.test.ts`, "sees the page frame's components in frame mode", took the first `mounted` event to be `chart`'s. In frame mode, `legend` mounts in the same frame, in no fixed order, and on CI's runner it came first, so `main`'s CI failed on c347c3e9.
- The test now waits for `chart`'s mount by name and checks that one.
- The release's own run passed it.

**Checked**
- `cargo make ci`: 6 minutes, line coverage 99.01%.
- `cargo make linux site` passed.
- `cargo make linux` failed twice under the emulated x86-64 container on timing:
  - the website PDF step, then five sandbox tests;
  - the sandbox, run alone there, passed all 81 test files.
  - One of the five was this flaky test.
- The release run: every job green.
