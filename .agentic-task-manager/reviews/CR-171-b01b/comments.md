## docs/editor-rendering.md:5-14 · round 2 · t1
> What render-markdown.nvim does for Markdown in Neovim, for CompMD, in every editor as far as the editor allows: a
> heading's `#`s drawn as its level, a code block as a box with its language, a table with borders, a checkbox as a box,
> a callout with its icon and title, and CompMD's own parts drawn too, a container as a titled box and a component's
> params set back, while the text stays the writer's text. The raw text comes back on the line being edited.
>
> render-markdown can't be layered on CompMD: it runs only on trees whose language is named `markdown` or
> `markdown_inline` (its handlers, its nesting check and its queries name them), and CompMD's grammars are `compmd` and
> `compmd_inline`. Its queries would match CompMD's trees, which extend Markdown's, but its code never runs them there.
> Drawing it ourselves also lets Emacs and VS Code draw the same, which render-markdown can't, and draws what only
> CompMD has.

- [x] **Hakan Serce** · 2026-11-27T00:31:23Z · c1
  Let's rewrite this. This is more context than an intro paragraph. Explain what we the design and this document is about in this paragraph, then have a very short Context section to describe how came to the idea from render-markdown.nvim, etc.
  - **claude:89a77ee9** · 2026-11-27T00:32:58Z · c4
    Rewritten: the first paragraph says what the design decides and that it ends with its tasks; a short Context section after it says how it came from render-markdown.nvim and why it can’t be layered on CompMD.

## docs/editor-rendering.md:229-233 · round 4 · t2
> **A CompMD heading's anchor (decision 14).** Section 8.1 says a processor that makes heading anchors uses the expanded
> text, but not how that text becomes an anchor, so a link's `#heading` can't be checked or renamed in a CompMD file by
> the spec. The proposal: the spec names GitHub's rule, the one a `.md` file's links already follow, so a document
> links the same in both. A spec change, for the maintainer's go; until then, decision 14's anchors cover `.md` files
> only.

- [x] **Hakan Serce** · 2026-11-27T00:31:23Z · c2
  sure, let's fix this in the spec
  - **claude:89a77ee9** · 2026-11-27T00:32:59Z · c5
    The spec change is its own task, T1 in the new tasks section: GitHub’s rule in §8.1, its changelog entry and conformance cases. No processor makes heading anchors yet, so a case can only check the rule if the expanded tree carries each heading’s anchor. T1 asks whether it should.

## docs/editor-rendering.md:1 · round 4 · t3
> # A document drawn in the editor

- [x] **Hakan Serce** · 2026-11-27T00:31:23Z · c3
  Add a section to the end with proposed tasks and sprints (VSCode/Zed ones go to the other by default, and nvim/emacs/helix go to the current)
  - **claude:89a77ee9** · 2026-11-27T00:33:00Z · c6
    Added at the end: T1 to T9 in Editors 1 (the server’s tasks, compmd.nvim’s and compmd-ts-mode’s renderers, Helix’s Markdown files), T10 and T11 in Editors 2 (VS Code’s renderer, Zed’s Markdown files), each with what it waits for. The current sprint gains nine tasks with four days left, so T7 to T9 could move if it runs late.
