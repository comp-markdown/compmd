+++
id = "01a230a0-ea2a-75e0-8b06-10116d2ab621"
number = 260
title = "Rendered examples draw a registry pack’s components"
status = "approved"
tasks = ["CMD-513"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T08:03:01Z
updated = 2026-12-01T08:28:17Z
+++

Every pack's demo now draws its `render=both` examples in frame mode when the pack comes from a registry. This is the playground's `?pack=`, and the Components page's live demo will need it too.

Two causes, both found with the Mermaid pack's real demo in the playground's Chrome test:

1. **An example kept the mounts it saw first** (`@compmd/render`, `example-view.ts`).
   - `ExampleView` read `surface.examples[n] ?? {}` once, when it was built. A registry pack's code arrives after the first draw, so the object didn't exist yet, and the view kept an empty `{}` for good.
   - The sandbox's `MountSet` then made `examples[n]` and mounted the component there, where the view never looked. So the use showed its fallback, reported as `missing` with no error, which the tools listed as `mermaid: undefined`.
   - A folder pack's code is there from the start, which is why `compmd-pack dev` drew.
   - **Fix:** the example's surface reads its components at each mount, through a getter, as the mount set's contract already says a page does.
2. **Each example's use imported its own instance of the pack's module** (`@compmd/sandbox`, `frame/load.ts`).
   - A module given as code loads from a `blob:` URL, a new instance each time. The document's Mermaid and each example's counted their diagrams' ids from the same start, the ids collided, and the sequence diagram failed (`Cannot read properties of null (reading 'getAttribute')`).
   - **Fix:** a module given as code with its place in a pack (`pack@version/path`, plus its library places) is imported once for the frame's life. That is how a module loaded by its URL already behaves.

**Tests:**
- `example-view.test.ts`: an example whose mounts come after it was drawn runs them. It failed before the fix.
- `npm.test.ts`: `?pack=` with the Mermaid pack's own demo. Both examples' diagrams draw, the sequence diagram among them, and the only problem listed is the demo's deliberate diagram with a mistake.

Checked: `@compmd/render` (593 tests) and `@compmd/sandbox` (722) pass, both lint clean, and the playground's `npm.test.ts` (6) passes in Chrome.
