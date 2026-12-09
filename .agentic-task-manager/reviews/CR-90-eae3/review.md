+++
id = "01a20b71-46f3-7713-b0f2-a12a8648eae3"
number = 90
title = "Names from a document looked up as own keys only"
status = "approved"
tasks = ["CMD-288"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T02:45:02Z
updated = 2026-11-24T02:46:33Z
+++

Closes audit S13, S27 and the lookup part of A4: a name a document or a frame writes finds only a table's own keys, never `constructor`, `__proto__` or `toString`.

- Render: the raw-HTML allowlist (`html.ts`) and `INPUTS` (`component-views.ts`) are `Map`s; the host's tables, `surface.code` (`render.ts`, `markdown-views.ts`) and `surface.components` (`component-views.ts`), go through a small `lookup(table, name)` (`lookup.ts`, `Object.hasOwn`). `surface.examples` is keyed by the processor's example number, not a name, so it stays as it is.
- The frame protocol (`frame.ts`): both port listeners drop data that isn't an object, and the host end finds its listeners with `lookup`, so a frame's `{ type: "constructor" }` reaches none.
- The wireframe pack: `PARTS`, `DRAW` and a part's attributes are looked up with its own `lookup`, and "given twice" or "needs" checks use `Object.hasOwn`.
- The blog's highlighter: a fence language counts only when it is one of Shiki's own `bundledLanguages` keys.
- Tests: `<constructor x>`, `<toString>…</toString>` and `<__proto__>` show as text; fences in `constructor`, `__proto__` and `toString` show their code; a frame's `constructor`, `__proto__` and `toString` messages and non-object data at either end throw nothing; wireframe parts `constructor` and `valueOf` and an attribute `toString` are errors; the blog loads no `constructor` language.

To check: the sandbox's own protocol (`parent-end.ts`, `frame-end.ts`) isn't in this task's list; its message table is the audit's A1.
