# The Components section

**Status: superseded (2026-12-01) by [the pack index](../../docs/pack-index.md), decision 17: the page is rendered in
the browser from the index, which lists anyone's packs, not built from `compmd-packs/`. Kept for its history.** First
accepted on 2026-12-01 (CMD-12). A section of [the website](design.md) that lists the components a document
can use, shows each one drawn, says how to use it, and opens its demo in the playground.

## Decisions

1. **Its name is Components, at `/components/`, after Guides in the header** (Spec · Guides · Components · Blog ·
   Playground). It is the word the spec and the guides use; "Library" would clash with the spec's libraries, the npm
   packages a processor offers to component code (spec §6.3).

2. **It is built from the packs, never written by hand.** Each folder of `compmd-packs/` is one component's pack, and
   its files say everything the section shows:

   | Shown | Read from |
   |---|---|
   | Name, one line, its params and slots | `index.comp.md`: the component's signature (`doc`, `params`, `slots`), as the processor reads it |
   | Pack, version, licence | `package.json`: `name`, `version`, `license` |
   | Group | `package.json`'s `compmd.category` (decision 3) |
   | What it is built on | the libraries its modules bundle that the pack itself installs: those of `dist/LICENSES.md` (which the build writes, every bundled library with its version and licence) that its `package.json` names (a pack bundles its libraries, so they are `devDependencies`, beside its build tools). For `chart`, `@observablehq/plot` 0.6.19 and `d3-shape` 3.2.1, both ISC |
   | Where it runs | the processor's level for the pack: strict, or no code at all for a `compmd` definition |
   | The demo | `demo.comp.md`, with the files beside it it reads |

   The basics (`tabs`, `tab`, `foldable`, `steps`) come from `@compmd/basics`'s document, which the processor builds in,
   and their demos from `npm-packages/sandbox/src/basics/demos/<name>.comp.md`. They have no package, licence or
   import: their pages say they come with every document.

3. **Groups come from a pack's category,** which the companion spec now defines (*A registry pack*:
   `"compmd": { "document": "index.comp.md", "category": "data" }`, one of `text`, `layout`, `media`, `data`,
   `diagrams`, `music`, `embeds`, `other`). The list shows "Built in" first, then each category that has a pack, in
   the companion's order. Every pack of `compmd-packs/` gives one; the site's test fails for one that doesn't, and
   `compmd-pack build` refuses a value outside the list.

4. **The list's cards show a picture of each demo, taken at build,** as the books' pictures are
   (`build/previews.ts`): a light one and a dark one, chosen by the reader's scheme (`<picture>` with
   `prefers-color-scheme`). So the list loads no processor, sandbox or frame, and stays within a budget of its own
   (decision 7). A card is the component's name, its one line, its group, and what it is built on and its licence;
   the whole card links to its page.

   ```
    Components
    What you can use in a document: each one an import away, the basics with none.
    [ All ] [ Built in ] [ Text ] [ Layout ] [ Media ] [ Data ] [ Diagrams ]

    Built in · no import
    ┌────────────┐ ┌────────────┐ ┌────────────┐
    │  picture   │ │  picture   │ │  picture   │
    │ tabs       │ │ foldable   │ │ steps      │
    │ One shown  │ │ A section  │ │ Numbered   │
    │ at a time  │ │ that folds │ │ steps      │
    └────────────┘ └────────────┘ └────────────┘
    Data
    ┌────────────┐ ┌────────────┐
    │ chart      │ │ data-table │  …
    │ Observable │ │ Grid.js ·  │
    │ Plot · ISC │ │ MIT        │
    └────────────┘ └────────────┘
   ```

   The filter buttons only scroll to a group, so the page works without its script.

5. **A component's page draws its demo live,** in the strict sandbox's frame as the landing page's framed example is
   (`src/framed.ts`), with its picture shown until the frame has drawn, so the page never shows a gap. Under it, how to
   use it (the import, ready to copy), its params and slots from its signature (name, type, default, doc), and what
   it is: its pack, version and licence, what it is built on, where it runs, and links to its pack on npm and its
   folder on GitHub.

   ```
    Components › chart                             [ Try it ▸ ]
    Bar, line, area … charts over data rows.
    ┌──────────────────────────────────────────────┐
    │   the demo, drawn live in the sandbox        │
    └──────────────────────────────────────────────┘
    Use it            md:
                        import:
                          - from: "@comp-markdown/chart@0"
                            names: [chart]
    Params            rows   array               required   The rows to draw
                      mark   bar | line … = bar             …
    Slots             —
    About             @comp-markdown/chart 0.1.0 · MIT · npm · source
                      Built on @observablehq/plot 0.6.19 · ISC, d3-shape 3.2.1 · ISC
                      Runs in the strict sandbox
   ```

6. **Try it opens the demo in the playground** (`/playground/?doc=components/<name>`). The playground bundles every
   demo and takes the packs from the workspace, in its configuration, so it never depends on what is published on
   npm.

7. **The site's checks cover it:** every page of the section in light and dark, desktop and phone, styled before its
   script; its links; its pages in search and the sitemap; and a budget for the list, at most 150 KB gzipped with its
   pictures (the landing page's is 100 KB without pictures).

## Not in it

- A search of its own: the site's search finds each component's page.
- Versions of a pack other than the workspace's: the page shows the version the site is built with.
