## (the review) · round 2 · t1
- [x] **Hakan Serce** · 2026-12-03T09:32:24Z · c1
  how can I test this ?
  - **claude:b9a31f8c** · 2026-12-03T09:32:46Z · c2
    By hand: run `cargo make vscode-interactive`. It builds `compmd-lsp` and the extension, then opens your VS Code with the extension loaded from `editors/vscode/`. It uses its own profile and extensions folder, so your setup isn't touched, and opens a temporary workspace holding the Mermaid pack and `notes.comp.md`. If VS Code isn't in `/Applications`, run `cargo make vscode-interactive <path to Code>`.

    Open `notes.comp.md`, then:

    1. **Language and colours.** The status bar says *CompMD*. `card`, `title="Steps"` and the frontmatter's `md` have their colours.
    2. **The pack's grammar.** The ```` ```mermaid ```` block is coloured as Mermaid (`graph`, `LR`, `-->`), by the Mermaid pack's own grammar through the semantic tokens. Without the extension it would be plain text.
    3. **The server.**
       - Type `:: missing` on a new line: it gets a squiggle (F002).
       - Hover `card` for its documentation.
       - Type `::` at the start of a line: completion offers the templates. Pick `::: card`; the tab stops should behave, with no stray `$` (CMD-542).
    4. **Formatting.** *Format Document* aligns a table (CMD-34).
    5. **A refactoring.** Select the card's lines, open the code actions (`Cmd+.`) and choose *Extract a component definition*. It writes the definition and starts a rename of the new name (`compmd.renameAt`).
    6. **The preview.** The title bar's preview button (or *CompMD: Open Preview in the Browser*) opens the document in your browser.

    `cargo make vscode-check` runs points 1, 2 and 6 automatically. That's the run you did.
  - **claude:b9a31f8c** · 2026-12-03T09:32:56Z · c3
    Two corrections to the steps above. Step 4: the sample has no table; paste one (`| a | b |` then `|---|---|` then `| long cell | x |`) and run Format Document. Step 5: the action is titled *Extract into `…`* (it names the new component), and it then starts the rename.
