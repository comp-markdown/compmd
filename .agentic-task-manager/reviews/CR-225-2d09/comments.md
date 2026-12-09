## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-11-29T19:40:09Z · c1
  where in the developer tool are we showing examples?
  - **claude:b9a31f8c** · 2026-11-29T19:40:28Z · c2
    Two places. (1) The page: the editor opens every document with definitionExamples on, so the Page shows each example of a definition the document holds right where the definition is written, its source then what it draws: the same in the language server’s preview, which is the Developer Tools’ page. (2) The Inspector’s Components tab: under the Used list, each component the document imports that has examples gets a row below it, “Its example” (open), with the examples drawn there (ComponentExamples.svelte, from the root’s componentExamples). The Defined here list shows none, since those are on the page already.
    - **Hakan Serce** · 2026-11-29T19:45:03Z · c3
      I don't see it on the website (pnpm dev) playground devtool for anything
      - **claude:b9a31f8c** · 2026-11-29T19:45:39Z · c4
        Likely nothing in it has examples: the playground’s samples define no documented component, and the packs it imports are npm’s published versions, from before CMD-479 documented them, so there is nothing to draw yet. (I rebuilt @compmd/devtools too, in case its dist was stale: restart pnpm dev.) To see case 1, paste this into the playground: a definition with an example, which the Page draws where the fence is, source then the note:

        ```compmd component=note
        examples:
          - ":: note[Bring the tide table]"
        ---
        **Note:** {{md.fallback}}
        ```

        Case 2 (the Components tab) needs an imported component with examples: once the documented packs are released with 0.14, `:: card` from `@comp-markdown/card` shows its example under Used. Until then it shows for a component imported from a second file of the document’s, as the test does. If you still see nothing with the snippet, tell me and I will look at the playground’s path.
