+++
id = "01a23055-d42e-7778-90e8-1f80bb5ae729"
number = 255
title = "Registry companion: compmd.demo and compmd.preview"
status = "approved"
tasks = ["CMD-500"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T06:41:00Z
updated = 2026-12-01T07:06:57Z
+++

`compmd.demo` and `compmd.preview` in the registry companion (CMD-500, I1 of the pack index), with the wording you approved in the batch Q&A.

**Spec:** two items under *A registry pack*, after `category`, and a changelog entry:
- the demo is a CompMD document of the pack showing its components, with the files it reads beside it;
- the picture is a PNG, WebP or JPEG of at most 200 KB, shown at 16:9;
- a processor ignores both, and a tool that finds a broken picture shows none.

**`compmd-pack build`'s publish check:**
- `src/showcase.ts` checks that each named path is a published file of the pack, the demo a `.comp.md`, and the picture of an allowed type and size.
- The demo is then processed with the pack, as the pack's document is: `documentFindings` takes a document's path, and adds the demo with the documents it imports and its data, which the pack's own document doesn't reach.
- The README's "What it checks" says so.

**`create-pack`:** the common template's `package.json` names `./demo.comp.md` as the demo and publishes it. Every components pack it writes has one: the leaf and renderer templates ship one, and wrap writes one.

**Tests:**
- `showcase.test.ts`: each rule;
- `check.test.ts`: a demo that processes passes, and one with an F008 fails at its place;
- `create.test.ts`: a new pack names its demo.

The pack tool's tests (99), `create-pack`'s (55) and both lints pass. `cargo make ci` is running.
