## website/blog/posts/qr-codes-with-compmd.comp.md:14-16 · round 1 · t1
> a pack for them, qr-code. You write one line, the page draws the code as SVG, sharp at any size on paper, and a plain Markdown viewer shows the link instead. Let's see what it can do, with some examples.

- [x] **Hakan Serce** · 2026-12-07T19:49:07Z · c1
  get rid of the marketing sentence in the end, simplify and use a more realistic and honest tone in general
  - **claude:b9a31f8c** · 2026-12-07T19:50:11Z · c3
    Done in 8dcf00b: the closing sentence is gone, and the intro and summary say plainly what a code does (a link on paper has to be typed; a code saves the typing). Also dropped "which nobody wants to write by hand" for "easy to get wrong by hand".

## website/blog/posts/qr-codes-with-compmd.comp.md:20-21 · round 1 · t2
> Import `qr-code`, give it the address in `value`, and write the link itself as its fallback, in `[…]`. The fallback is
> what a Markdown viewer without the pack shows, and what a screen reader reads:

- [x] **Hakan Serce** · 2026-12-07T19:49:31Z · c2
  N oneed to overly dramatize, just give some examples when they are enough
  - **claude:b9a31f8c** · 2026-12-07T19:50:11Z · c4
    Done in fd5423a: one plain sentence before the first example (the address in `value`, the link in `[…]` as the fallback); the example shows the rest.

## website/blog/posts/qr-codes-with-compmd.comp.md:69-70 · round 2 · t3
> message. Each of those needs its text in an exact form, with its own escaping, which is easy to get wrong by hand.
> The pack has a component for each, which writes that text from plain params.

- [x] **Hakan Serce** · 2026-12-07T19:52:47Z · c5
  no need to get technical
  - **claude:b9a31f8c** · 2026-12-07T19:53:12Z · c6
    Done in 10e9627: the exact form and escaping are gone; the paragraph says what a phone does with these codes and that the pack has a component for each.

## website/blog/posts/qr-codes-with-compmd.comp.md:169-173 · round 3 · t4
> Feel free to copy the examples and try them in the [playground](https://compmd.dev/playground/), or in your editor:
> [VS Code](https://compmd.dev/blog/compmd-in-vs-code/) and the
> [other editors](https://compmd.dev/blog/compmd-is-coming-to-your-editor/) have posts of their own. The pack's
> [README](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/qr-code/README.md) lists every param. And
> please let me know if you see any issues or have any feedback, in the comments below or in

- [x] **Hakan Serce** · 2026-12-07T20:01:08Z · c7
  Feel free to copy and try the examples in the playground or in your favorite editor (Authors guide link) . And please ...
  - **claude:b9a31f8c** · 2026-12-07T20:01:38Z · c8
    Done in f1441f6: the conclusion now reads as you wrote it, linking the playground and the Author’s Guide; the editor posts and the README sentence are gone.
