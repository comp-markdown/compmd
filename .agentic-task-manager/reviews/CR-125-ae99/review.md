+++
id = "01a20fae-4b5b-77f1-bae7-b999266bae99"
number = 125
title = "What a frame sends is checked before the parent acts on it"
status = "approved"
tasks = ["CMD-274"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T22:30:10Z
updated = 2026-11-24T22:43:36Z
+++

What a frame sends is checked before the parent acts on it (audit S16, S17, S28's shape checks), message by message, where each is read.

- **`set` (S16).** The page frame may set only an input the document declares as its own key and that a use of the trees and splices sent binds. Before, it was `input in inputs`, which took `__proto__` and any declared input. `PageInputs` (new, `page-inputs.ts`) keeps both, through `SentNodes` with `boundInputs`, so splices given as JSON text count too. A `set` whose input isn't a string is refused in the parent end.
- **`link` (S17).** The parent end passes on only a URL `safeUrl` takes, against the host's schemes. `@compmd/render` now exports `safeUrl`, so the rule is the renderer's own (its README's 0.11.0 entry). `ViewEvents.link`'s doc says the URL and when it comes are the frame's code's, so the host shows it to the reader first.
- **`pong`.** Only a whole number above the last answered and at most the last sent counts. `{n: Infinity}` no longer keeps a hung frame alive.
- **`error`, `rendered` and `size`.**
  - An error needs one of the protocol's reasons, a text message, and a text component if any.
  - `rendered` needs a finite time.
  - A size needs finite numbers, and is kept from 0 to `MAX_SIZE` (1,000,000 px).
- **`serveHost`.** Only a message with a call's shape (an id, a name, an argument list) is answered.

**Left out of the first text:** one guard table per direction, with the unions and `isMessage` derived from it (audit A1). It tidies the code but fixes no threat: each message is now checked where it is read.

**Tests:**
- `parent-end.test.ts`: `javascript:` and non-text links dropped, a host scheme passed; malformed errors, times and sizes dropped; a size clamped; a non-text `set` refused; `pong {n: Infinity}` doesn't keep a hung frame.
- `page-inputs.test.ts`: a declared and bound input is taken, a declared unbound one isn't, nor `__proto__` or `constructor`; a splice as JSON text brings its bindings.

Before `ci`, I ran the sandbox (after rebuilding its frames), editor and guides tests, which read these events: all pass.
