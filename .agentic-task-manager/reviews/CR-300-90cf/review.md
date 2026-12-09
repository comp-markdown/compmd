+++
id = "01a23a7b-80e7-7741-8740-dae79ca190cf"
number = 300
title = "WebKit’s first highlight, measured again: under 100 ms"
status = "approved"
tasks = ["CMD-249"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T05:58:22Z
updated = 2026-12-03T06:09:17Z
+++

No code change: the earlier tasks already met the target, and this measures it again.

- Spike `highlight-perf`, measured again with the sandbox as built today: `sandbox-shared-wasm` (the host page's Shiki with Oniguruma) and `frames-wasm`, 3 runs each, WebKit and Chromium. Results in `results-cmd-249.json` and a new section of the README.
- WebKit: the opening is blocked 3–5 ms and its longest frame is 53–55 ms (the task saw 1.3–1.5 s). The task's bar is under 100 ms.
- Since 0.9.0 the host's page tokenizes for its frames, so the host row covers both page modes.
- What's left: a host page whose policy refuses WebAssembly still has the JavaScript engine's one-second first block in WebKit. That's the host's choice, and the sandbox README states it.

Worth a look: whether you also want this checked in the atm app (its `real-review.spec.ts`), which lives in atm's repository, not here.
