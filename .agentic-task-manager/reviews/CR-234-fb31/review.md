+++
id = "01a22d86-4007-7735-8b53-b6fb0510fb31"
number = 234
title = "The host contract gives a component its language"
status = "approved"
tasks = ["CMD-488"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T17:35:02Z
updated = 2026-11-30T20:21:24Z
+++

The host contract gives a component the language it is shown in, so a component writes dates, numbers and names in the document's language (the calendar's month names and first day of the week, CMD-322), in the page and in a frame alike.

- **The spec (§7.4), and its changelog under Unreleased:** `context.lang`, a BCP 47 tag, the box's language as HTML gives an element one: the use's `lang` param, the document's `md.lang` (which the processor already sets where it renders the document, §12.3), or where it is shown; `en`, `md.lang`'s default, when none says. A frame's root gets the box's language, as it gets its type; a change comes as an update. Not breaking.
- **`@compmd/render`:** `languageOf(element)` (the nearest `lang`, in `box-language.ts`, exported with `DEFAULT_LANG`), `MountContext.lang`, read at mount and with the box's type after an update or `restyle()`; the React and Svelte bindings pass it on; the README.
- **`@compmd/sandbox`:** a new message, `lang {lang}`, which the page's use sends when the frame connects and when the box's language changes, and the frame takes only when it is a tag's characters, setting its root's `lang` and restyling. The protocol is **version 5** (each added message raised it before), in `messages.ts`, `protocol.schema.json` (whose description said version 3) and `docs/sandbox-protocol.md`. A bug the test found: a frame remounting a component when its code arrives gave it a copy of `lang`, not the live one, as it already did for `scheme`, `fit` and `type` (`remountContext`).
- **`@compmd/pack`:** `mountForTest`'s `lang` and `setLang`, `draw()`'s render gets `lang`; its README, `docs/writing-a-pack.md`, and chapter 13 of the Developer's Guide (its context table had no `type` either; both added).

Tests: render's (the language, the document's over the page's, a use's over both, the new one after a render; Chrome and WebKit), the sandbox's (the message's checks, the schema, and a framed component in a French document, then a use in German, in host and frame mode, Chrome and WebKit), `mountForTest`'s and `draw()`'s. Render 574, sandbox 680, pack 91 pass; lint clean.

To check: the default (`en`, `md.lang`'s, rather than the reader's browser language), and the protocol version going to 5, which makes a host's page and frames of 0.14 refuse each other, as a version change always has.
