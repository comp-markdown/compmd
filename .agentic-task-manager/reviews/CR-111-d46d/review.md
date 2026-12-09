+++
id = "01a20e59-cfd7-73ca-8396-6b002525d46d"
number = 111
title = "Sandbox: a use shows its fallback until its component has drawn (spec §7.4)"
status = "approved"
tasks = ["CMD-395"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T16:18:16Z
updated = 2026-11-24T16:52:49Z
+++

A framed component's use shows its fallback until the component has drawn, never a gap. This fixes "The cheese was ⎵ at best" on a cold load of compmd.dev's *The first packs*.

## Spec (as you approved)
- New §7.4 bullet, *A component not drawn yet*: until `mount` returns, or, for a component that runs elsewhere (a sandbox's frame), until it reports that its `mount` returned, the processor shows the use's fallback in its box, as for a component on its way (§4.5). The drawing then takes its place in one change, so the text around an inline use moves at most once. What a component shows while busy after `mount` is its own.
- The actor is "the processor", as in the rest of §7.4. My question had said "the host".
- `spec/CHANGELOG.md` has a new `### Unreleased` section with its entry. No conformance case: it is a renderer's behaviour, not the expanded tree's.

## Where the gap came from, and the fixes
1. **Inside a frame, while the component's code loads:** `frame/components.ts`'s `#indirect` left the box empty until the code loaded. It now shows the fallback, which the code's mount replaces. This is the whole fix for frame mode, and for the inside of a use frame.
2. **In the host's page, while a use frame loads (host mode):**
   - `frameUse` takes the use's `fallback` and shows it in the box through `fallbackUntilDrawn` (new, `fallback-until-drawn.ts`).
   - Meanwhile the frame's sizer stays in the box, unseen and 1px high, since WebKit may stop rendering a frame with no area.
   - `Mounts` passes `fallback.element` to both frame factories: the host's page, and a permissive frame's nested strict frames.
3. **The signal:** a use frame now sends `rendered {ms}` once its part's `mount` has run with its code loaded, after sending its `size`. The host then swaps in the drawing at its natural size, so the text moves once.
   - `rendered` was already in the protocol, from P and U, but a use frame never sent it. No protocol version change.
   - `docs/sandbox-protocol.md` says what it means from U.
4. `@compmd/render` needs no change: a page runs its pending mounts within the same render, so it never shows a gap of its own.

## Tests
- Browser test, Chrome and WebKit (`test/not-drawn-yet.test.ts`). The test server holds back a built module for 1.5 s (`packs/held.js`, in `setup.ts`). The document reads "The cheese was `rating` at best.", plus a block `rating`.
  - Host mode: both fallbacks show, then the drawings. The text after the inline use takes at most two places across the frames sampled.
  - Frame mode: a strict watcher in the page's frame saw both fallbacks before the drawing.
- Unit tests:
  - `fallbackUntilDrawn`: shows, then swaps once.
  - `Components`: its test now expects the fallback, not an empty box, before code loads.

The sandbox README's 0.11.0 note says what changed.
