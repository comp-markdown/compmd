## website/blog/posts/diagramming-with-compmd.comp.md:8-10 · round 1 · t1
> A diagram is often the quickest way to explain something: how a booking goes through, what a screen should hold, which
> ferry calls where. In most writing tools a diagram is a picture you draw somewhere else, export, and paste in, and the
> next time something changes you draw it again.

- [x] **Hakan Serce** · 2026-12-07T07:33:53Z · c1
  change the first part:
  "A diagram is often the quickest way to explain something, a few boxes and a few arrows can explain what would otherwise take a long paragraph of text that the read should read multiple times to comprehend.

  In some domains, diagrams are especially important and they are part of the daily work. Software development is a good examples, where flowcharts, sequence diagrams, architecture diagrams are an essential part of the work. When there is frontend involved, wireframes are also another piece of the puzzle.  There are many diagramming tools around some free, some commercial.

  CompMD supports embedded plain text diagramming inside Markdown documents by using Mermaid, Graphviz and Wireframe diagrams. Let's check out how each works with some examples in the following sections."

  needs proof reading, though.
  - **claude:b9a31f8c** · 2026-12-07T07:36:02Z · c2
    Done in 800ca46, proofread: "the read should read" became "one the reader has to go through several times to follow"; "a good examples" became "a good example"; the comma after "around". I listed the three in the order the sections and the title use (Mermaid, wireframes, Graphviz). The old second paragraph was folded into your third: it keeps the strict sandbox, light and dark, sharp on paper, and how a viewer without the pack shows the block.

## website/blog/posts/diagramming-with-compmd.comp.md:15-18 · round 2 · t2
> CompMD lets you write diagrams as plain text inside a Markdown document, with Mermaid, wireframes and Graphviz.
> You write each in a code block and the page draws it, in the host's strict sandbox, in the page's light or dark
> colours, and sharp on paper. A Markdown viewer without the pack, GitHub included, shows the code block as it is, which
> still describes the diagram. Let's see how each one works, with some examples.

- [x] **Hakan Serce** · 2026-12-07T07:38:01Z · c3
  we might want to take the previous paragraphs last sentence to this paragraph. Also, no need to give sandbox or other details that the reader will have a hard time to follow.
  - **claude:b9a31f8c** · 2026-12-07T07:39:34Z · c4
    Done in 1bb821d: the tools sentence now opens the third paragraph, which says only that you write a diagram as text in a code block and the page draws it. The sandbox, light and dark, paper and fallback details are gone.

## website/blog/posts/diagramming-with-compmd.comp.md:45 · round 3 · t3
> ````compmd {render=both}

- [x] **Hakan Serce** · 2026-12-07T07:41:52Z · c5
  Put an actual sequence diagram here. Maybe SMTP protocols email send interactions as an example? The original and simple one.
  - **claude:b9a31f8c** · 2026-12-07T07:43:03Z · c7
    Done in aa0da8c: the sequence diagram is now RFC 821 SMTP, a sending server handing an e-mail to a receiving one. The steps: the 220 greeting, HELO, MAIL FROM, RCPT TO, DATA and 354, the message ending in a lone ".", 250 queued, then QUIT and 221. The angle brackets are written as Mermaid’s `#lt;`/`#gt;`, so they show as `<ana@harbour.example.com>`; I checked the drawn diagram’s text on the dev server.

## website/blog/posts/diagramming-with-compmd.comp.md:19 · round 3 · t4
> ## Flowcharts and sequences, with Mermaid

- [x] **Hakan Serce** · 2026-12-07T07:43:00Z · c6
  Show some fancy Mermaid diagrams in the end, by saying something like "you can do whatever mermaid can do including fancy diagrams like the following as well"
  - **claude:b9a31f8c** · 2026-12-07T07:46:05Z · c10
    Done in 11e1bba: after the SMTP diagram, "You can do whatever Mermaid can do, fancier diagrams included", then a mind map of the club’s website, a git graph with a bookings branch merged back and a release tag, and a quadrant chart of ideas by effort and value. All three draw on the dev server.

## website/blog/posts/diagramming-with-compmd.comp.md:42 · round 4 · t5
> `alt` is what a screen reader reads, and what shows where the diagram can't be drawn. Mermaid draws sequence diagrams,

- [x] **Hakan Serce** · 2026-12-07T07:43:38Z · c8
  We should start a new paragraph for the sequence diagram text
  - **claude:b9a31f8c** · 2026-12-07T07:46:07Z · c11
    Done in 11e1bba: the sentence about `alt` is a paragraph of its own, and the sequence diagram’s text starts the next.

## website/blog/posts/diagramming-with-compmd.comp.md:46 · round 4 · t6
> ````compmd {render=both}

- [x] **Hakan Serce** · 2026-12-07T07:44:11Z · c9
  also footers in the sequence diagrams are typically ugly, can you get rid of them
  - **claude:b9a31f8c** · 2026-12-07T07:46:08Z · c12
    Done in d071816: the diagram sets Mermaid’s `mirrorActors: false` in its own config header, so the participants show only at the top (2 boxes drawn, where there were 4). If you’d like that for every sequence diagram, the mermaid pack could make it its default: a new pack version, as its own task.

## website/blog/posts/diagramming-with-compmd.comp.md:21-23 · round 5 · t7
> [Mermaid](https://mermaid.js.org/) is the diagram language most people have met already. Import `mermaid`, and every
> ` ```mermaid ` block in the document is drawn. Here is how a rowing club's boat booking works, as the club's handbook
> might explain it:

- [x] **Hakan Serce** · 2026-12-07T07:54:02Z · c13
  "Mermaid is a well established plain text diagramming tool as of this writing."
  - **claude:b9a31f8c** · 2026-12-07T07:54:24Z · c14
    Done in f48e231: the Mermaid section now opens with "Mermaid is a well established plain text diagramming tool as of this writing."

## website/blog/posts/diagramming-with-compmd.comp.md:137 · round 6 · t8
> Before a page or an app is built, people sketch it: a few boxes, a button, a note on what happens when. `wireframe`

- [x] **Hakan Serce** · 2026-12-07T07:59:28Z · c15
  "A wireframe, i.e. a rough visual representation of a screen/window/page, is a great tool to help communicate what will be implemented, before getting into implementation. CompMD provides wireframe as a pack adopted from https://github.com/StardockCorp/Wireloom."
  - **claude:b9a31f8c** · 2026-12-07T07:59:53Z · c16
    Done in 4dc80dd, your text lightly proofread, with the outline sentence kept after it. I took out my "CompMD’s own language", which the pack’s README contradicts: the README says the language follows Wireloom’s syntax (MIT, Stardock), while its grammar, parser and drawing are the pack’s own. "Adopted from" fits that; say if you’d prefer "based on Wireloom’s syntax".

## website/blog/posts/diagramming-with-compmd.comp.md:164-165 · round 7 · t9
> Sketches have tabs, toggles, menus, trees, grids and notes on any part; [the language](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/wireframe/LANGUAGE.md)
> lists them all.

- [x] **Hakan Serce** · 2026-12-07T08:02:29Z · c17
  As a second example, show the wireframe for a drawing tool like photoshop/gimp with tools, image, toolbar, and so on.
  - **claude:b9a31f8c** · 2026-12-07T08:03:53Z · c18
    Done in 7879eae: after the phone screen, "A desktop application works the same way", then an image editor, kept generic, with no product named: a menu bar (File, Edit, Image, Layer, Filters), a bar of the brush’s options (brush, opacity, smoothing, undo and redo), the tools down the left, the photo in the middle, layers and colours on the right, and a status line, with a note on the brush in use. Checked on the dev server: it draws with no W118. Tools show as their first letter until the pack has drawn icons.

## website/blog/posts/diagramming-with-compmd.comp.md:219-221 · round 8 · t10
> Some diagrams are about how things connect, and the layout is the hard part: where each box goes so that the lines
> don't cross. That is what [Graphviz](https://graphviz.org/) has done for over thirty years. `graphviz` runs it in the
> page, compiled to WebAssembly, and draws every ` ```dot ` block. Here are the harbour's ferry routes:

- [x] **Hakan Serce** · 2026-12-07T08:09:10Z · c19
  Instead of this, have this one:
  "Graphviz is another great diagramming tool. It is the more mature technology and although it doesn't provide the special diagrams that Mermaid provide, Graphviz is highly custimizable to draw both simple and very complex diagrams"

  Then first show your ferries example as the simple one, then  have a  B-tree representation as a diagram for the complex example, and maybe one more complex one you suggest?
  - **claude:b9a31f8c** · 2026-12-07T08:14:24Z · c20
    Done in 3e37ff5:

    - The section opens with your text, lightly proofread, and "Import `graphviz`, and every ```dot block is drawn". The WebAssembly detail is gone.
    - The ferry routes come first, as the simple example.
    - Then a B-tree of order 3, drawn with Graphviz records: each node holds its keys, with a port between each pair of keys, and an edge from each port to its child. A root, three inner nodes, nine leaves.
    - My suggestion for one more is an architecture diagram, which ties back to the introduction's "architecture diagrams". The club's booking system: clusters for clients, services, storage and messages; a cylinder for the database, a 3D box for the queue, notes for e-mail and push messages; labelled edges. It reads left to right.

    All three draw on the dev server.

    I also found and fixed a bug while checking: the "Diagrams from your data" leaf never drew, and showed only its fallback. Its expression made Mermaid nodes from quoted strings, which Mermaid can't parse. It now gives each step an id and a label (`s0["Carry the boat down"]`, by `lists.range`). It also has `controls`, so it starts fitted (CMD-619) instead of cutting off the last step.

## website/blog/posts/diagramming-with-compmd.comp.md:326-328 · round 9 · t11
> A code block is never filled in from the document: what you write is what is drawn. When a diagram should follow the
> document's data, write the component as a leaf instead, and build its code in an expression. Here the steps of a
> how-to come from the frontmatter, so the diagram changes when the list does:

- [x] **Hakan Serce** · 2026-12-07T08:18:48Z · c21
  "With CompMD's inputs and CEL, you can do more than hand written diagrams. You can take your data and turn into a diagram automatically as well. Here is a simple example with mermaid, but you are limited with your imagination only."
  - **claude:b9a31f8c** · 2026-12-07T08:19:09Z · c22
    Done in 89edf09: your text, lightly proofread ("turn it into", "limited only by your imagination", "its expressions (CEL)" so CEL is named for what it is), joined with the one line the example needs (the steps come from the frontmatter, so the diagram follows the list). The sentences about code blocks never being filled in and writing a leaf are gone; "The same works for wireframe and graphviz" after the example stays.

## website/blog/posts/diagramming-with-compmd.comp.md:346-348 · round 10 · t12
> Copy any of the examples above into the [playground](https://compmd.dev/playground/) and change them: the diagram
> follows as you type. If a kind of diagram you draw is missing, tell me in the comments below, or in
> [an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

- [x] **Hakan Serce** · 2026-12-07T08:21:18Z · c23
  "Feel free to copy and try the examples in the playground or in your editor (put links to blog and authors guide specific pages here), and please let me know if you see any issues or if you have any feedback.
  - **claude:b9a31f8c** · 2026-12-07T08:21:52Z · c24
    Done: your text, with the links. Editors: the "CompMD in VS Code" post, the "CompMD is coming to your editor" post for the others, and the Author’s Guide chapters for VS Code, Neovim, Emacs and Helix. Feedback: the comments below or a GitHub issue, as before. "Tomorrow: QR codes…" and the sign-off stay.
