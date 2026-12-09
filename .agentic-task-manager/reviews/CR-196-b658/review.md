+++
id = "01a21e88-11a5-7345-a8a7-ebd77bbab658"
number = 196
title = "A build-time warning for a name two ambient packs export"
status = "approved"
tasks = ["CMD-459"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T19:42:43Z
updated = 2026-11-27T19:55:40Z
+++

From IN-4, as decided (2026-11-27): the host side of CMD-458. `@compmd/vite`'s build, and `buildBundle`, warn when two ambient packs of the configuration export one name.

## What to look at

- **`ambient-clashes.ts` (new):**
  - each ambient pack's names are what the processor lists (`componentsOf`) for an empty document with that pack alone ambient, each by the file that defines it, `@compmd/core`'s left out;
  - a name whose defining files differ is a clash, so a pack that re-exports another's component is none, as the processor counts it;
  - the warning names the name and the packs, sorted: `` `field` is exported by 2 ambient packs, @kit/fields and @kit/forms: a document that uses it gets F023 and its fallback, until it imports the name from one of them ``.
- **`loadApp`** adds them to the app's warnings, which the plugin prints at its build and `buildBundle` returns. Documents are unchanged: they get CMD-458's F023.
- The Developer's Guide, chapter 10, says the build warns.

## Checks

`app.test.ts`: three ambient folder packs, two sharing `field`, give one warning naming both; without the second, none. `cargo make ci` green: 99.01% of lines, 4 min 39 s.
