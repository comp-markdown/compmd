+++
id = "01a2142e-faa0-714f-b9b0-c47803940f4c"
number = 146
title = "Design: the registry rules in compmd-host"
status = "approved"
tasks = ["CMD-19"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T19:29:12Z
updated = 2026-11-25T19:38:22Z
+++

A design before the code, since this is the registry's checks (integrity, the policy before a download) and its shape isn't settled: `@compmd/registry`'s resolver is async over `fetch`, the language server is synchronous on threads, and the WebAssembly build (CMD-422) runs over the browser's `fetch`. An HTTP client "as a trait" can't be one plain trait for both.

Proposed: the rules as a state machine that does no I/O (decision 1). The host performs each step (the processor's `sources`, the cache, the registry's metadata, the tarball) and answers it; every decision stays in the crate. The points to check:

- decision 1, the state machine over traits;
- decision 2, the steps, which are exactly today's I/O;
- decision 4, what stays the host's (headers and tokens, the cache, the clock, timeouts, the page's origin);
- decision 5, keeping the processor out of `compmd-host`'s rules, and moving `newest_matching` to `compmd-pack`;
- decision 7, fixtures shared with `@compmd/registry`'s tests.

The task stays in review until the design is settled, then the code follows on this task.
