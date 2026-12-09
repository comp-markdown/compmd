+++
id = "01a25a22-d8bd-73ee-907f-5a61f90eb22f"
number = 414
title = "expand(on): a component shows its box over the window; embed-pdf expands to fill it"
status = "approved"
tasks = ["CMD-629"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-09T09:29:22Z
updated = 2026-12-09T09:53:56Z
+++

The `expand` work agreed in CR-411 (c13 to c17), which came after that review's last round.

- **Spec §7.4:** `expand(on)` and `expanded` in the context. A component shows its box over the window, or back, only on a reader's click or key press. While over the window, the box has the window's size and nothing is scaled. `update` is called when it changes, and it prints in place. Changelog under Unreleased.
- **`@compmd/render`:** `ComponentExpansion` (a window overlay on the component's box), `ExpansionHost` (`SurfaceOptions.expansion`), and `hasReaderClick`, moved from the sandbox. A mount that renders its slots gets the live context on each update.
- **`@compmd/sandbox`:** `expand` and `expanded` messages, added to version 7 since an older frame ignores them (docs/sandbox-protocol.md). A use frame's component expands the host's box for its use. Fixed on the way: a component mounted again in a frame, and a trusted use given its own `host`, got a copy of the context, so `expanded` (and `scheme`) stopped following.
- **`@compmd/pack`:** `expand`, `expanded` and `onExpanded` in `draw`'s context. The component isn't drawn again for a change of `expanded`. The testing kit has `expansions` and `collapse()`.
- **embed-pdf:** Expand calls `expand(true)` and becomes Collapse. Over the window, the card fills it, the name and icons keep their size and place, and the preview takes the rest of the height, its pages redrawn wider.

To check: the page test in Chrome and WebKit (`pnpm --dir compmd-packs/embed-pdf test`), and Expand and Collapse on the demo (`compmd-pack dev` in compmd-packs/embed-pdf).

The release task CMD-652 (CompMD 0.19.0) lists the `expand` additions.
