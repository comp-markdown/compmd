## docs/expression-functions.md:34 · round 1 · t1
> 2. **`md.` functions stay, and the overlap is resolved in CEL's favour for new writing.** `md.sort`, `md.sortBy`,

- [x] **Hakan Serce** · 2026-12-06T04:23:48Z · c1
  we don't need to repeat the md. versions if we already support the CEL form. Remove md. functions for these.
  - **claude:b9a31f8c** · 2026-12-06T04:24:20Z · c2
    Done in c457739: decision 2 now removes `md.sort`, `md.sortBy`, `md.reverse`, `md.slice`, `md.unique`, `md.min` and `md.max` for their CEL forms. A call to one is F024 (*unknown function*) with the CEL form as its fix, so an editor rewrites it in one step. It breaks documents that call them, which the draft allows; the changelog will say so. The repository’s own uses (the guides, the website, the playground’s tour, the spec’s examples; about 40) are rewritten in the processor task that removes them.

## docs/expression-functions.md:70 · round 2 · t2
> 5. **Where they come from, as components.** A document's own fences; a `.comp.md` file beside it or anywhere in the

- [x] **Hakan Serce** · 2026-12-06T04:25:32Z · c3
  what about how we are going to show them in the index? Maybe we should have a CEL functions section in the index? Thoughts?
  - **claude:b9a31f8c** · 2026-12-06T04:26:02Z · c5
    Yes, I’d list them beside components, in the same three places, so a pack of only functions is found like any other. (1) An entry (companion §6.5) gains `functions`, each `{name, signature}`: params, `returns`, `doc`, as the parse tree writes the fence, like `components`. (2) `packs.json` (§6.3) gains `functions`, the names, and `functionSummaries`, `{name, summary}` (the first line of `doc`), so the website lists them without reading entries. (3) The website: a pack’s card and page get a *Functions* section after its components (each name with its call, `wifiEscape(text: string) → string`, and its summary). Search finds a pack by a function’s name, and the language server offers an installed pack’s functions as it offers components. No `functions` category: a pack’s category stays what it is about (`text`, `data`). Shall I add it as decision 7, with the companion’s change and its schema in *The spec’s change*?
    - **Hakan Serce** · 2026-12-06T04:26:48Z · c7
      sounds good.

## docs/expression-functions.md:100 · round 2 · t3
> 1. **Defined functions' names**: plain (`wifiEscape(x)`), as proposed, or always namespaced by where they come from

- [x] **Hakan Serce** · 2026-12-06T04:26:02Z · c4
  namespaced
  - **claude:b9a31f8c** · 2026-12-06T04:26:27Z · c6
    Namespaced, then. A concrete form, for your word before I write it in: a function’s full name is `namespace.name`, written in its fence, ```` ```compmd function=qr.wifiEscape ````, so a document’s own functions are namespaced too and every call reads `qr.wifiEscape(network)`. The namespace is a lower-case CEL identifier and can’t be one of CEL’s or the profile’s (`md`, `math`, `lists`, `strings`, `sets`, `regex`, `cel`, `optional`; F013). An import brings a pack’s functions by their full names (`functions: [qr.wifiEscape]`, or `functions: qr` for all of a namespace), and `as` renames the namespace (`functions: { qr: codes }`) when two packs use the same one. Two functions of one full name from two imports are F023, as two components are. A method form stays out (open question 2). Agreed?
    - **Hakan Serce** · 2026-12-06T04:29:43Z · c8
      can we make it so, the namespace is the pack name, and function name in the fence doesn't say the namespace? they can use import/as format. Can you try this with a few examples to showcase how this idea works?
      - **claude:b9a31f8c** · 2026-12-06T04:30:05Z · c10
        Tried on four cases. The fence names the function alone; its namespace comes from where it is imported.

        **1. A pack's function.** The qr-code pack defines it:

        ````md
        ```compmd function=wifiEscape
        params:
          text: string
        returns: string
        ---
        text.replace("\\", "\\\\").replace(";", "\\;")
        ```
        ````

        and exports it (`md.export: { functions: [wifiEscape] }`). A document imports the pack:

        ```yaml
        md:
          import:
            - from: "@comp-markdown/qr-code@0"
              functions: [wifiEscape]
        ```

        and calls `qrCode.wifiEscape(md.doc.network)`.

        **2. Renamed with `as`**, when two packs would share a namespace, or for a shorter one:

        ```yaml
            - from: "@comp-markdown/qr-code@0"
              functions: [wifiEscape]
              as: qr
        ```

        `qr.wifiEscape(md.doc.network)`.

        **3. A file of the project's own**, `text-functions.comp.md`, imported as a pack is: `- from: ./text-functions.comp.md`, `functions: [slug]`, called as `text.slug(md.doc.title)`.

        **4. A document's own fence**, called in the same document.

        Gaps this leaves, each with a proposal:

        - **A pack's name isn't a CEL identifier**: `@comp-markdown/qr-code` has `@`, `/` and `-`. Proposal: the namespace is the name after the scope, in lower camel case (`qr-code` is `qrCode`, `data-table` is `dataTable`), unless `as` gives one.
        - **A file has no pack name.** Proposal: its file name without `.comp.md` and a trailing `-functions`, in lower camel case (`text-functions.comp.md` is `text`), unless `as` gives one.
        - **A document's own functions**: no import names them. Proposal: called bare, `slug(md.doc.title)`, since they are the document's and can't clash with an import's, which are always namespaced. A bare name can't be a CEL or profile function's (F013).
        - **One import of both components and functions**: `as` names the functions' namespace only; components keep `names` and their own `as` per name, as today.
        - **`@compmd/core`'s functions** stay `md.` (`md.encodeUriComponent`); core can't be imported, so it needs none of this.
        - **Two imports giving one namespace** (two packs both `qrCode` after the rule) is F023 at the second, with `as` as the fix.

        If this reads right, I’ll write it as decision 4's names and 5's imports.
        - **Hakan Serce** · 2026-12-06T04:33:09Z · c15
          good
          - **claude:b9a31f8c** · 2026-12-06T04:33:47Z · c16
            Written in 8c90a86, with c7, c9 and c14: decision 4 (the fence names the function alone; calls only, no methods), decision 5 (each namespace by where it comes from, with examples: a pack’s name after its scope in lower camel case, a file’s name, `as`, a document’s own bare, core’s `md.` declared by fences, F023 for two imports of one namespace), decision 7 (the index). The open questions are gone, all settled.

## docs/expression-functions.md:102 · round 2 · t4
> 2. **Methods**: may a defined function be called as a method, `network.wifiEscape()`, as CEL's string functions are?

- [x] **Hakan Serce** · 2026-12-06T04:30:01Z · c9
  no
  - **claude:b9a31f8c** · 2026-12-06T04:30:21Z · c11
    Noted: calls only, no method form, so a method is always CEL’s. I’ll write it in with the namespace decision once that one is settled (c10).

## docs/expression-functions.md:104 · round 2 · t5
> 3. **`@compmd/core`'s functions**: write some of the `md.` functions as defined functions in CompMD (`md.sum` is

- [x] **Hakan Serce** · 2026-12-06T04:31:09Z · c12
  how can we marry this together with the namespace discussion we are having on the other thread?
  - **claude:b9a31f8c** · 2026-12-06T04:31:29Z · c13
    They fit if `md.` *is* `@compmd/core`'s namespace, by the same rule as any pack's:

    - **`@compmd/core` is a pack whose functions are namespaced `md`.** Every document has it, as it has core's components, and can't import or rename it, so `md.` means the same everywhere. That is the one fixed name; every other namespace comes from the import (the pack's name, or `as`).
    - **Core declares every one of its functions with a fence**, as it declares `box` or `each`: a function a processor implements natively has a signature fence, ```` ```compmd function=encodeUriComponent signature ```` with `params`, `returns` and `doc`, as a host-implemented component has (spec §7.3); one simple enough to write in CompMD is a function fence with its body. Either way a document calls `md.encodeUriComponent(s)` and can't tell which it is.
    - **What that gives**: hover, completion, signature help, the Developer's Guide's list and the pack index read core's functions from the same fences as a pack's, so nothing lists `md.` functions by hand any more. A pack's `qrCode.wifiEscape` and core's `md.encodeUriComponent` show the same way.
    - **Open question 3's answer**, then: keep today's `md.` functions native (their costs are counted exactly, spec §8.5, and they are specified already), but declared by signature fences in core; write a new core function in CompMD when its body is one short expression.
    - A pack can't export into `md` (F013), so `md.` stays core's.

    If that reads right, it becomes decision 5's last point and closes question 3.
    - **Hakan Serce** · 2026-12-06T04:33:05Z · c14
      sounds good
