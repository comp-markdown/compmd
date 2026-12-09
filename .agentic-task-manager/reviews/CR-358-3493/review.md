+++
id = "01a24e0e-0878-70da-8b3a-dda35ff93493"
number = 358
title = "Release 0.17.0: functions in expressions and controls on a box"
status = "approved"
tasks = ["CMD-604"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T01:11:12Z
updated = 2026-12-07T01:11:38Z
+++

Release 0.17.0, published on npm and crates.io: the tag `v0.17.0` is at 6d3a4d8, on the spec's draft `1.0-draft.28`. The range also holds CMD-603's commits (9108f49, 8b1374f, 6d3a4d8), reviewed in CR-357.

- **944637a, the version and notes:**
  - 0.17.0 in every crate and package, and in both lock files;
  - `SPEC_VERSION` is `1.0-draft.28`;
  - a 0.17.0 entry in each README.
- **a107cff:** the token reader names a function fence's name (`function-name`, as `syntax/tokens.json` has it), and the language server gives it as `function`. CI had failed on the missing kind.
- **a9141af:** `ZoomView` measures the drawing without waiting for a frame, which WebKit can hold back in a frame it thinks hidden (the zoom=fit test showed 800, not 398).
- **1fb11e8:** the jq and graphviz test pages on ports of their own (4253, 4254).
- **809df8b:** the Mermaid zoom test waits for a wheel's smooth scroll to end before it drags with the hand tool. Linux WebKit had measured 349 for 340. The first release run was cancelled for it, before anything was published, and the tag moved.
- **f4539e1:** the Tauri example's `Cargo.lock` at 0.17.0 (it said 0.15.0).
- **5aab26a:** closing WebKit in the Mermaid test page gets 30 s, which a busy runner needed. CI on `main` is green with it.
