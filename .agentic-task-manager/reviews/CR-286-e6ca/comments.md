## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-02T18:51:54Z · c1
  I am actually thinking exposing all built ins created clutter rathern than helping in disovery.  If I just want to think from the perspective of a user of the component index, I probably want to see something like this in terms of where each Common compoennt goes:
  - Layout (box, grid, row, .., foldable, stack, tabs, steps)
  - Logic (inputs, each, if)
  - Data (value)

  Also, I don't want to see tabs and tab as separate things, or grid and row. I think we might need to introduce a concept of sub-component (or something like that) to indicate that a concept is meaningful only within another component. This could be useful for type checking/lsp, but for index purposes this could mean we don't list sub components separately from their components.

  Again, we can implement this for built ins/core in this sprint, and create a separate task to reflect this to all other packs in the next packs sprint.

  Thoughts?
  - **claude:b9a31f8c** · 2026-12-02T18:52:22Z · c2
    Agreed: the reader thinks in what a component is for, not in which pack it comes from, and a built-in is just a component every document has. Thoughts, then one question.

    **1. The built-ins into categories.** Each built-in component gets its own category, since core spans several: box, row, stack, grid, foldable, tabs, steps in Layout; the inputs, if and each in Logic; value in Data. For this sprint it's this index's own data, in `builtins/core/components.json` and `builtins/basics/components.json` (`{"box": {"category": "layout"}, …}`), copied into the built-ins' entries as a `categories` key, like `previews` (no interoperability at stake). Common goes away.

    **Logic** isn't one of the companion's categories (text, layout, media, data, diagrams, music, embeds, other). For the built-ins the page can show a Logic group of its own this sprint; whether packs may write `logic` too is a companion change (a pack's category is interoperable), which I'd put with the Packs 3 task below.

    **2. Sub-components.** `tab` means something only inside `tabs`; `step` would inside `steps`. I'd call it a component's **parent**: `tab` has `tabs`. For the index this sprint: `components.json` says `{"tab": {"parent": "tabs"}}`, the entry carries it, and the page shows no card of its own for `tab`; `tabs`' card names it ("with `tab`"), and its pack's page lists it under `tabs`.

    For type checking and the language server it belongs in the spec: a signature key, say `parent: tabs`, so a processor reports a `tab` used outside a `tabs` (a new diagnostic) and an editor completes `tab` only inside one. That's interoperable, so a spec change with your go; I'd make it a task in Packs 3 with the per-pack part (packs naming their sub-components, the builder and the page reading it from the signature instead of `components.json`).

    **The question: `grid` and `row`.** Unlike `tab`, neither lives inside the other: `row`, `stack` and `grid` are three layouts that stand on their own. Did you mean one card for the family ("grid, row and stack: blocks side by side, in a grid or one under another"), each still on its pack page with its own docs? If so, that's a **family** rather than a parent, and `components.json` would say `{"row": {"family": "grid"}}`, `grid` the card that names the others. Or did you mean something else?

    If this is the direction, this sprint: CMD-529 grows to the categories, Logic, parents (and families, if so) for the built-ins; Packs 3: a task for `parent` in the spec and the packs, and `logic` with per-component categories in the companion.
    - **Hakan Serce** · 2026-12-02T18:57:13Z · c3
      for categories, I don't think we need to list all possibilities in the spec/companion, let's get rid of them. implementations can choose whatever label they want to use.

      Additionally, do we have a keywords block for components? this could help define multiple keywords for each component to help with search. For instance, I just searhed for design and expected mermaid and wireframe as well as others come up, but nothing did, keyword  could/would help here.

      other than that we are aligned.

      girdi/row/stack should go under layout separately, agreed.
      - **claude:b9a31f8c** · 2026-12-02T19:00:30Z · c4
        Done for the built-ins in this round; the rest are tasks for Packs 3:

        - **No Common.** A card's group is its component's own category, else its pack's, else Other: Layout, Logic, Data, then the companion's others, then any other label by name, Other last. `builtins/core/components.json` and `builtins/basics/components.json` in the index give each built-in its category (box, row, stack, grid, tabs, foldable, steps in Layout; the inputs, if, each in Logic; value in Data). grid, row and stack are cards of their own.
        - **Parents.** `tab` has `tabs` as its parent: no card of its own; the `tabs` card says "With `tab`."
        - **Keywords.** Each built-in has keywords (box, row, stack, grid, tabs, foldable and steps have *design* among them), and the filter searches them, and a pack's own keywords (not `compmd` or `compmd-pack`). A search for *design* finds the built-ins now; mermaid and wireframe get theirs with CMD-533.
        - **Packs 3:** CMD-532 makes categories free labels (the companion drops its list; the registry, the pack check and the page follow), CMD-533 puts `parent`, `category` and `keywords` in a component's signature (the spec, a diagnostic for a part outside its parent, the language server, our packs; the index then reads them there and `components.json` goes).

        Tests: the registry's 111 (7 for the cards), the page's 10, the index's 18; lints clean.
