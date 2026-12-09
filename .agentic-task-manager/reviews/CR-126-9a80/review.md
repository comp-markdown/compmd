+++
id = "01a20fbb-5429-75d5-948c-3f627b7f9a80"
number = 126
title = "The frame runtime starts only in a sandboxed frame"
status = "approved"
tasks = ["CMD-276"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T22:44:24Z
updated = 2026-11-24T22:44:48Z
+++

Audit S18: the frame runtime no longer trusts that it is sandboxed.

- `npm-packages/sandbox/src/frame/runtime.ts`: the hello listener is installed only when `self.origin === "null"`; otherwise the runtime logs why in the console and runs nothing.
- `npm-packages/sandbox/README.md`: `Content-Security-Policy: sandbox allow-scripts` is a MUST where a host can set headers; the runtime's check is what holds where it can't (GitHub Pages).
- `guides/developers/11-the-sandbox-closer.md`: the headers table says the same.
- `npm-packages/sandbox/test/strict.test.ts`: a strict frame embedded without `sandbox` never takes the port (T14); the existing frame tests still start.

`cargo make ci` is green.
