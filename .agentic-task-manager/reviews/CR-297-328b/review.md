+++
id = "01a23a74-dbed-73da-bc41-bc9e5f6f328b"
number = 297
title = "Templates in the language server, from the signatures the document can name"
status = "approved"
tasks = ["CMD-33"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T05:51:06Z
updated = 2026-12-03T06:01:11Z
+++

Templates in the language server (docs/language-server.md, *Templates, code actions, refactorings*): completions with snippets at the start of a line (at most 3 spaces in, the typed word replaced), after the hint's own completions.

- From `processor.components()`, the signatures the document can name, never a fixed list: a component with `slots` is a container (`::: card {title="${1:title}" tone=${2|info,warn|} ${3|,wide=|}}`, its body a stop, a line per named slot, the closer), one without is a leaf (`:: badge[${1}] {count=${2:0}}`); every one is offered inline too (`:badge[${1}]{…}`). Required params (neither optional nor defaulted) are tab stops with the value their type takes first (an enum's members and a boolean as a choice, a number `0`, a string quoted, an array or object as an expression); the others are one choice of their keys, empty first. A code renderer's `code` isn't written.
- Inside a container, a line for each slot its signature declares (the default aside); a `row` of two boxes when `row` and `box` are nameable; a `compmd` definition and a signature fence, which hold for any document.
- `templates.rs` (what and where), `templates/snippet.rs` (params as a snippet), tests in `templates/tests.rs` (5).
- README: the templates; it also lists two things of CMD-25's in the same commit (the blocks' `textmate`, the wider legend), whose code is CMD-25's.

Worth a look: the "others in a choice" reading of the design (a choice of keys, `wide=`), and whether templates should also show mid-line for inline components (today only at a line's start, as the design says).
