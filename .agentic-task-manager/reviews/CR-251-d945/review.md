+++
id = "01a22ff8-56c4-718e-a61d-b2053556d945"
number = 251
title = "Component: steps"
status = "approved"
tasks = ["CMD-312"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T04:58:54Z
updated = 2026-12-01T05:41:17Z
+++

`steps` in `@compmd/basics` (CMD-312). As you chose on 2026-12-01, it wraps an ordered list, each item a step, as Starlight's does.

**Processor:** its signature (no params, a default slot), and the conformance case `expand/built-in-basics-steps`.

**Sandbox:** `src/basics/steps.ts`.
- Each ordered list in its slot gets the class `compmd-steps-list` and `role="list"`, since some screen readers drop list semantics with the markers.
- A CSS counter reset to the list's `start` numbers the steps, so `3.` starts at 3. It's set through `style.counterReset`, which a strict CSP allows.
- Other blocks show as they are.

**Look:** on the basics' stylesheet:
- the numbers in circles in `--compmd-accent`;
- a line in `--compmd-border-subtle-color` joins them, ending at the last step;
- on paper each step is kept whole.

**Fallback:** the numbered list itself, so nothing is lost in a processor without the pack or in a plain Markdown renderer.

**Tests, in Chrome and WebKit:**
- the list drawn as steps, numbered from 3: the role, the counter, a marker on each item, the line on all but the last, and a paragraph before it left as it is;
- frame mode, with a strict component in the second step finding itself there.

**Demo:** the playground's "The basics" gains a "Set up your first port" section.

**Docs:** a Steps section in the sandbox README, the design doc's row 3, and the basics lists (sandbox README, Vite README, chapter 25, `built_in.rs`).

The sandbox suite (722 tests), the website, the processor and lint pass. `cargo make ci` is running.
