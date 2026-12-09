+++
id = "01a20b84-dcae-70a4-89ff-85ebf4a0a117"
number = 93
title = "An open document moves only its nodes origins"
status = "approved"
tasks = ["CMD-292"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T03:06:26Z
updated = 2026-11-24T03:22:05Z
+++

Closes audit B1: after an edit, an open document moves only its nodes' origins.

- `move` in `open-document.ts` walks only what holds nodes or has an origin: a node's `children`, `instances`, `slots`, `fallback` and an example's `document.children`. Each node's, named slot's and instance's `origin` is moved. It never reads a param's or an instance's `value`, which is the document's data. I wrote the walker in place rather than use `@compmd/render`'s `walk`, which visits a named slot's children but not the slot itself, and a named slot has an `origin` too.
- Test: a pack component with an `array` param given flight records (`{ origin: SFO, to: JFK }`), edited twice above it, stays equal to a fresh `process` of the same text, and the records come through as written. The old `move` fails it with `Cannot read properties of undefined (reading 'line')`.
