+++
id = "01a2247e-5d48-72e4-bff2-160d0a452cd3"
number = 210
title = "Wrap: TypeScript libraries parsed once per process"
status = "approved"
tasks = ["CMD-473"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-28T23:29:50Z
updated = 2026-11-28T23:31:42Z
+++

Wrapping a web component built three TypeScript programs (`kindOf`'s `elementTags`, `exportOf`'s `elementTags`, `readProps`), each parsing all 64 default library files again. The 0.12.0 release's build failed twice on `create-pack`'s `wraps a web component by its only element…`, which took 3.1 to 4.4 s on CI before against vitest's 5 s.

- `programOf` (`npm-packages/pack/src/wrap/props.ts`) keeps TypeScript's library files, parsed, for the process: only files in TypeScript's library folder; a package's files and the entry are read fresh each time.
- `readProps`'s doc comment, which was above `programOf`, is on `readProps` again.
- A test reads two web components in turn, each declaring a tag in `HTMLElementTagNameMap`: each program sees only its own package's tag, in either order.

Locally, the slow test goes from 296 ms to 163 ms and the file's other three from 72 to 84 ms to 6 to 12 ms. No time limit changed.

To check: that sharing the parsed library files can't carry one package's global declarations into another's program (the new test), and that keying them by path is enough while `OPTIONS` is one constant.
