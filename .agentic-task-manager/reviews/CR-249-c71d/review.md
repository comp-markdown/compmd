+++
id = "01a22fec-7c6b-772c-bebf-a4d7af01c71d"
number = 249
title = "Component: tabs, and code groups"
status = "approved"
tasks = ["CMD-310"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T04:45:57Z
updated = 2026-12-01T05:40:06Z
+++

`tabs` and `tab` in `@compmd/basics` (CMD-310), as settled with you on 2026-12-01.

**Settled points:**
- A tab is a `tab` use (`label: string`, a default slot). An item that isn't a `tab` is labelled by its place (`1`, `2`, ...).
- A code group is tabs that each hold one code block.
- `selected: input<string>?` binds the selected tab's label. Groups bound to one input switch together.
- No spec change. The fallback is the slot, as for any container (§4.5), so a processor without the pack shows each tab without its label. A plain Markdown renderer shows the `::: tab {label=…}` lines.

**Processor:** the two signatures in `basics.comp.md`. A new conformance case, `expand/built-in-basics-tabs`: a code group bound to a string input.

**Sandbox (`src/basics/`):**
- `tabs.ts` follows the ARIA tabs pattern: a tab list of buttons, panels with `aria-controls` and `aria-labelledby`, one tab in the tab order, arrow keys that select as they go (reversed right to left), Home and End.
  - A click or key selects at once and, when bound, calls `set("selected", label)`.
  - An update rebuilds the tabs, keeps the selection and keeps focus.
- `rules.ts` adopts the tabs' CSS once per document or shadow root, as a constructed sheet, which a strict CSP allows (a `<style>` where those aren't supported). It holds the print rules: every panel shows under its label, and the tab list is hidden. The look takes the theme's `--compmd-border-subtle-color` and `--compmd-accent`.
- `tab.ts` shows its content. `slot-items.ts` flattens a slot's items, now shared with `foldable`.

**Tests, in Chrome and WebKit:** `test/basics.test.ts`, a new file, since `view.test.ts` was over 1,100 lines. It holds `foldable`'s two tests, moved, and seven for tabs:
- labels and ARIA wiring;
- click and keys;
- right to left;
- an item labelled by its place;
- the bound input (shown from it, and set on a click);
- the print rules;
- frame mode, with a strict component inside a tab.

The view helpers moved from `view.test.ts` to `test/open-view.ts` for both files.

**Demo:** a playground example, "The basics: tabs that switch together". It's a getting-started page whose install and run commands are two code groups bound to one input, plus an unbound group with a table. CMD-311 and CMD-312 can add to it.

**Docs:** a Tabs section in the sandbox README, the design doc's row 1, and the basics lists in the Vite README and chapter 25.

The sandbox suite (712 tests), the website, the guides, the processor, lint and fmt all pass. `cargo make ci` is running.
