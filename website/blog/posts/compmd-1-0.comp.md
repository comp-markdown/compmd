---
title: "CompMD 1.0 is here 🎉"
date: 2026-12-15
summary: "The CompMD spec is at version 1, and so is everything built on it: the processor, the renderer, the language server, the blog, our 38 packs, the Component Index and the editors. A document you write for 1.0 stays valid, in every 1.x to come."
tags: [about, release]
socialImage: { url: "compmd-1-0/social.png", alt: "CompMD 1.0 is here: the post's timeline, from the Component Index on 2–3 December to CompMD 1.0 on 13 December." }
md:
  import:
    - from: "@comp-markdown/timeline@1"
      names: [timeline, event]
---

Less than four weeks ago, I said [hello to the world](https://compmd.dev/blog/hello-world/) and called CompMD "still in
an early stage". Today it isn't anymore: **CompMD is 1.0!** 🎉

The [spec](https://compmd.dev/spec/) reached version 1.0 on 13 December, and CompMD 1.0.0, which implements it, came
out the same day. It took 33 drafts of the spec and 24 releases to get here, and every one of them made CompMD a little
better.

## What 1.0 means for you

A document you write for CompMD 1.0 stays valid. From now on, a minor version of the spec only adds to it, and a
breaking change would need a version 2. So go ahead and write your posts, notes and newsletters in CompMD: they will
keep working with every 1.x to come.

## What's out

Everything is on npm and crates.io, ready to use:

- **The processor, the renderer and the language server**, at 1.1.0, along with the blog you are reading this on
  (`npm create @compmd/blog`) and the tools for making packs.
- **Our 38 packs and the [Component Index](https://compmd.dev/components/)**: cards, charts, diagrams, music, embeds
  and the rest, at 1.0.0, each now naming the spec version it is written for, and every one of their components in the
  index with a live demo. The guitar player is at 1.10.0.
- **The editors**, released with 1.0: [VS Code](https://compmd.dev/guides/authors/writing-in-vs-code/),
  [Neovim](https://compmd.dev/guides/authors/writing-in-neovim/) and
  [Emacs](https://compmd.dev/guides/authors/writing-in-emacs/) at 1.0.1, and
  [Zed](https://github.com/comp-markdown/zed-compmd) at 1.0.0, which you can install from its repository until it is
  listed in Zed's extensions. [Helix](https://compmd.dev/guides/authors/writing-in-helix/) works with the language
  server and the grammars, which are out at 1.0.1 for tree-sitter, Lezer and TextMate.

## The road here

::: timeline
::: event {date="19 November" title="Hello, world"}
[The first post](https://compmd.dev/blog/hello-world/): Markdown with components, with a spec, a playground and the
guides.
::: /event

::: event {date="23 November" title="The first packs"}
[Cards, galleries, notes and timelines](https://compmd.dev/blog/first-packs/), like the one you are reading now.
::: /event

::: event {date="29 November" title="In your editor"}
[Neovim, Emacs and Helix](https://compmd.dev/blog/compmd-is-coming-to-your-editor/), and
[VS Code](https://compmd.dev/blog/compmd-in-vs-code/) a few days later.
::: /event

::: event {date="2–3 December" title="Data, and the Component Index"}
[Charts, calendars and tables](https://compmd.dev/blog/more-components/), and
[every component in one place](https://compmd.dev/blog/component-index-is-live/).
::: /event

::: event {date="8–10 December" title="Diagrams, QR codes and data"}
[Mermaid, wireframes and Graphviz](https://compmd.dev/blog/diagramming-with-compmd/),
[QR codes on paper](https://compmd.dev/blog/qr-codes-with-compmd/), and
[expressions, tables and jq](https://compmd.dev/blog/data-processing-with-compmd/).
::: /event

::: event {date="11 December" title="Music"}
[Chords, tabs and sheet music](https://compmd.dev/blog/compmd-for-music/) that plays.
::: /event

::: event {date="13 December" title="CompMD 1.0 🥳" tone=accent}
The spec at 1.0, and CompMD 1.0.0 with it.
::: /event
::: /timeline

## Where to start

New to CompMD? The [Author's Guide](https://compmd.dev/guides/authors/) gets you writing, and the
[playground](https://compmd.dev/playground/) lets you try it right in your browser, with nothing to install. When
you need a component, the [Component Index](https://compmd.dev/components/) has them all, each with a live demo. And
if you want to make your own, the [Developer's Guide](https://compmd.dev/guides/developers/) walks you through a first
pack.

## What's next

1.0 is a milestone, not the finish line 🎊. Please try it and tell me what you think, in the comments below or in
[an issue on GitHub](https://github.com/comp-markdown/compmd/issues). What you build with it, what's missing and what
gets in your way all help us decide where to go from here.

Thank you to everyone who tried CompMD on the way to 1.0.

Until next time...

Hakan Serce
