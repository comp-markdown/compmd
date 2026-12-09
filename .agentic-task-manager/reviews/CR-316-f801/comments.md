## website/blog/posts/compmd-in-vs-code.comp.md:18 · round 2 · t1
> server that writes components for you, formats them and refactors them.

- [x] **Hakan Serce** · 2026-12-05T00:01:46Z · c1
  what do you mean that writes components for you?
  - **claude:b9a31f8c** · 2026-12-05T00:02:06Z · c2
    The templates: completions at the start of a line that insert a whole component (a container with its required params as tab stops and its closer, a leaf, a slot, a row, a definition). "Writes components for you" was vague and sounded like generated content, so the intro and the summary now say it plainly: "the language server now has templates for components, formatting and refactorings."

## website/blog/posts/compmd-in-vs-code.comp.md:18 · round 3 · t2
> actorings.

- [x] **Hakan Serce** · 2026-12-05T00:03:29Z · c3
  we should also say, on top of the already existing features such as inline table rendering and a live preview
  - **claude:b9a31f8c** · 2026-12-05T00:03:45Z · c4
    Done: "On top of what the other editors already have, such as tables drawn in place and the live preview, it comes with something they are getting at the same time: the language server now has templates for components, formatting and refactorings."
    - **Hakan Serce** · 2026-12-05T00:04:44Z · c5
      the sentence became too long, too moutfhfull, can you simplify/rephrase.
      - **claude:b9a31f8c** · 2026-12-05T00:04:58Z · c6
        Split into short sentences: "You get what the other editors have, like tables drawn in place and the live preview. And there is more: the language server now has templates for components, formatting and refactorings, in every editor."

## website/blog/posts/compmd-in-vs-code.comp.md:23 · round 5 · t3
> ::: box {padding=m background=subtle border-radius=m}

- [x] **Hakan Serce** · 2026-12-05T00:06:48Z · c7
  This part makes it look like the preferred way is the onliner. I think most people rather prefer installating extensions via vscode ui. so let's cange it so that it reads correctly. also put a placeholder for a vs code extension installation screenshot
  - **claude:b9a31f8c** · 2026-12-05T00:07:13Z · c8
    Rewritten with the Extensions view first: open it (Ctrl+Shift+X / Cmd+Shift+X), search for CompMD, click Install; VSCodium, Cursor and the others find it the same way. A placeholder figure, Figure 1, `compmd-in-vs-code/install.png`, follows the box (the other figures renumbered), and the command is one line after it, for those who prefer the terminal.
    - **Hakan Serce** · 2026-12-05T00:08:19Z · c9
      can we use our nice tab component here, with first tab being the one with screenshot and ui, the second the code based installation?
      - **claude:b9a31f8c** · 2026-12-05T00:08:48Z · c10
        Done: `tabs` from @compmd/basics (no import needed). The first tab, "In the editor", has the Extensions view steps and the screenshot (Figure 1, install.png); the second, "From the terminal", the `code` and `codium` commands. "That is all, the server comes with it" follows the tabs.

## website/blog/posts/compmd-in-vs-code.comp.md:38-39 · round 7 · t4
> Open a .comp.md file, or any Markdown file.

- [x] **Hakan Serce** · 2026-12-05T00:26:11Z · c11
  make it something like, just open a ... file, and the extension is ready to go, or something like that.
  - **claude:b9a31f8c** · 2026-12-05T00:26:24Z · c12
    Done: "That is all: just open a `.comp.md` file, or any Markdown file, and the extension is ready to go. It brings the language server with it, so there is nothing else to install."

## website/blog/posts/compmd-in-vs-code.comp.md:59-62 · round 8 · t5
> VS Code draws with decorations, which can colour and add text but can't draw a line of their own, so a code block's
> language sits on its fence rather than on a rule above it. Each style is a theme colour (`compmd.heading1`,
> `compmd.component`, …) that your theme or `workbench.colorCustomizations` can change, and `compmd.render.enabled`
> turns the drawing off if you'd rather see the text alone.

- [x] **Hakan Serce** · 2026-12-05T00:37:44Z · c13
  too much detail for a lot of people, either remove or make it appealing to regular vscode user
  - **claude:b9a31f8c** · 2026-12-05T00:38:00Z · c14
    Replaced with one line for a regular VS Code user: "The colours come from your theme, so it fits right in, and if you would rather see the plain text, one setting turns the drawing off." The decorations, the colour ids and the setting names are in the extension README.

## website/blog/posts/compmd-in-vs-code.comp.md:72 · round 9 · t6
> ### Refactorings

- [x] **Hakan Serce** · 2026-12-05T01:11:15Z · c15
  We can shorten the refactoring and formatting part, no need to get into a lot of details. I'll just leave it with the screen capture I added right now under templates, no need for more. Make sure to mention that we also show documentation of components during completion or hover.
  - **claude:b9a31f8c** · 2026-12-05T01:11:58Z · c16
    Done. "Templates, and the documentation as you go" now ends with: each component’s documentation shows right in the completion list, and again when you hover over it; your screen capture is Figure 3. Refactorings and formatting are one short section of two sentences, with no list. I committed your three images with it (drawn.png, install.png, screen-capture.gif); template.gif and extract.gif are no longer needed.
