+++
id = "01a24ce5-d68c-76fb-b406-2b71a658cb57"
number = 356
title = "Functions in expressions: the registry and the website"
status = "approved"
tasks = ["CMD-600"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T19:47:40Z
updated = 2026-12-06T21:21:11Z
+++

A pack's functions on the website (docs/expression-functions.md, decision 7). The builder's part waits for 0.17.0 on npm (CMD-604, then CMD-605), as settled with the maintainer.

**`@compmd/processor`'s types:** the parse tree's `FunctionDefinition` (`FunctionHeader`, `FunctionDeclaration`, `FunctionType`), in `ParseNode`.

**`@compmd/registry`:**
- `pack-functions.ts`: `EntryFunction`, `FunctionSummary`, `namespaceOf` (the processor's lower camel case: `@comp-markdown/qr-code` is `qrCode`), `writtenType`, and `writtenCall` (`textTools.slug(title: string, parts: list<string>?) → string`).
- `Entry.functions`, `ListedPack.functions` and `functionSummaries`.
- One card for a pack's functions (answer (a)): named by the namespace, after the pack's components, in the pack's group, with its summary and picture; its `functions` searched by the filter. A pack of functions alone has it too.
- `importYaml` writes `names` and `functions` each only when it takes something (an import needs one, spec §6.1).
- The pack filter finds a pack by a function's name.

**The website:** the pack page's *Its functions* (`#functions`): each function as it is called, its doc, and its params' table when one has a doc; the import names the functions; no *Its components* heading for a pack of none. The list's card says "Functions: slug." and links to `#functions`.

**Tests:** the registry's (122) and the Components page's (14), with a pack of functions alone in the test index.
