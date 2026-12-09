+++
id = "01a2387e-b494-72f2-b927-cac711361c12"
number = 287
title = "W118 for a component that throws later, in its frame"
status = "approved"
tasks = ["CMD-535"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T20:42:37Z
updated = 2026-12-02T21:58:43Z
+++

W118 for a component that throws after `mount` or `update` returned, in a use frame (spec §7.4, agreed 2026-12-02).

What to check:

- **Spec** §7.4, new bullet *A component that throws later*: SHOULD report W118 when the processor can tell which component threw; once per message until the next `update`; the drawing is kept. The W118 row in §10.2, and the changelog entry under Unreleased. A spec revision still has to be cut before the push.
- **Protocol version 6**: `uncaught {message}` from a use frame (`protocol.schema.json`, `docs/sandbox-protocol.md`). The parent names the component from its own records and cuts the message to 2,000 characters. A page frame holds many components, so it sends nothing.
- **The frame** (`frame/uncaught.ts`): it listens for `error` and `unhandledrejection`. A browser notice with no error object (Chrome's ResizeObserver loop) is skipped. WebKit hides a `blob:` module's error as "Script error.", which is reported as "an error the browser shows only in its console".
- **Where it shows**: the sandbox's new `uncaught` view event (`code: "W118"`); the observer's `threw` event; and the Developer Tools Console line "W118 `chart` threw in frame N, after it drew: …". `reported()` in `@compmd/pack/test-page` lists it too.
- **Tests**: the protocol ends, observed events, the schema, `reportUncaught`, the console mapping, and a browser test in Chrome and WebKit: reported once per message, no fallback, reported again after an update.
