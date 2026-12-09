+++
id = "01a21e71-a7e9-71db-a1ec-e145c75bd107"
number = 194
title = "A name two ambient packs export is F023 where it is used"
status = "approved"
tasks = ["CMD-458"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T19:18:14Z
updated = 2026-11-27T19:27:32Z
+++

From IN-4, as decided (2026-11-27): a name two ambient packs export is F023 where it is used.

## What to look at

- **The spec (§6.3, §10.2) and its changelog:**
  - level 4 gets the rule level 3 has: not an error until used, then F023 naming both packs, whatever order the processor has them in, resolved by a local definition or an explicit import;
  - an explicit import of an ambient pack is an import like any other (listed names at level 2, its wildcard at level 3), so it chooses between them;
  - F023's entry names ambient packs.
  - The changelog calls it breaking for a document that used such a name.
- **The processor (`resolve/names.rs`, `resolve/load.rs`):** ambient names are collected as wildcard ones are: each name's components with their packs, one component two packs give counted once. Two make the name `Ambiguous`, which the existing F023 reports (`` `field` is provided by @acme/fields and @kit/fields; list it in one import to choose ``). The packs are sorted, so the message doesn't follow the host's order.
- **compmd-host** passes the manifest's `ambient` list as it was, so the processor's rule covers it; nothing changed there.
- **Conformance:** `resolve/ambient-two-packs-F023` and `-either-order` (the host's order swapped: the same F023), `-listed` (importing `field` from one pack: its component, nothing reported; the other pack's `field` takes no `value`, so the wrong one would be F008), `-unused` (nothing).
- **The Developer's Guide:** chapter 10 (ambient packs) and chapter 22 (F023's row).

## Not changed

A code block whose language two such ambiguous components render gets no renderer, as with two wildcard imports before this change. This task doesn't change it.

## Checks

The processor's unit test and the conformance cases (one expectation broken on purpose, to see the runner check it). `cargo make ci` green (99.01% of lines, 4 min 25 s), and `cargo make site` green for the spec and the guide.
