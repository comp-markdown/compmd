+++
id = "01a21532-e3d3-702e-80a1-e6b47cba5c85"
number = 159
title = "The language server’s generate and update signature, on the reader’s defaults"
status = "approved"
tasks = ["CMD-428"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T00:13:06Z
updated = 2026-11-26T00:30:50Z
+++

*Generate signature* and *update signature* ([the design](docs/language-server.md#templates-code-actions-refactorings-in-1), decision 11), split from CMD-421.

## What to check

- **The reader** (`compmd-components`, `compmd::analysis::Prop`): a prop gains `optional` (TypeScript's `?`, or a default in the destructuring) and `default`, when the code writes a literal: a string, a template without expressions, a number (negative too) or a boolean. A default that isn't a literal (`make()`) still makes the prop optional. Both fields are left out of the JSON when empty, so W104 and `@compmd/vite` see what they saw before; the WebAssembly package's `Prop` type gains them too.
- **`signatures/declarations.rs`**: props become params in kebab-case (spec §7.6), in the short form (`string`, `number = 3`, `info | warn?`), or the long form when a default holds `: ` or ` #`. `children` is the slot `default`, a slot-typed prop a slot of its name, and the binding's `compmd` prop nothing. What the code doesn't state is left as a comment: an unstated type, a one-member enum, members that aren't names, a default its type doesn't take.
- **`signatures/fence_body.rs`**: *generate* writes `params` and `slots` (`params: {}` with neither). *Update* goes line by line. A param that still has a prop keeps its lines and the comments above it. A param with none goes, unless the component takes `...rest`. New props come after. `slots` is written again only when its names change. Other keys (`print`, `renders`, `headings`) stay as written. A `params` written in flow style is written again.
- **`signatures.rs`**: offered on the lines of a `jsx`, `tsx` or `svelte` definition fence whose props the reader can read. *Generate* inserts the fence after it; *update* replaces the signature fence's text, and is offered only when that would change something.

## Worth a look

- Only a component defined in the document gets these actions. One imported from its own file (`./Chart.jsx`) would need that file read, which isn't done here.
- With *update*, a slot written as a template slot (`{default: {each: rows, as: row}}`) is kept only while its names match the props'. When they don't, the slots are written again as a plain list.
