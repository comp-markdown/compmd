## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-02T18:05:52Z · c1
  built ins should be rendered with images similar to others as well (so they should have demos). Also we shouldn't call them Others, let's call them Common?. 

  We need to display all included component separately under Common category not just two packs. What are our options for doing this? We will need the same approach when we have a pack that contains multiple distinct components.
  - **claude:b9a31f8c** · 2026-12-02T18:06:30Z · c2
    Agreed on all three. How the page works today: each card is a pack (`packs.json`), grouped by its `compmd.category`; the built-ins have no category, so they land in Other, and a pack's components show only as a line of names. The options, per question:

    **1. A card per component**, for the built-ins and any pack with several:
    - **A. From the entries, in the browser.** The list reads `packs.json`, then each pack's newest entry, and makes a card per component (its name, the first line of its `doc`, its pack). No format change; costs one request per pack when the page opens (about 20 now, more as packs are listed).
    - **B. In `packs.json`** (recommended). Each listed pack gains `componentSummaries`, one per component: `{name, summary, preview?}`, the summary the first line of its signature's `doc`. It's an additive key, so format 1 holds and old clients ignore it; the companion's section 6.3 and the schema gain it (a spec change: your go). The page reads only `packs.json`, as now.
    - In both, a card links to its pack's page at that component.

    **2. Pictures and demos per component.** A pack names one picture today (`compmd.preview`). For a picture per component, `compmd.previews`, a map from a component to an image in the pack (same limits), which the builder copies like `preview`; a component without one shows its pack's picture, or words alone. Also a companion change (section 2). The pictures are taken as ours are now, from the demo, by our take-previews script, one per component example.

    **3. The built-ins' demos and pictures.** They come from the processor, which ships neither. Either:
    - **a. In `comp-markdown/index`** (recommended): `builtins/core/` and `builtins/basics/`, each a demo and its pictures, ours, maintained there and copied by the builder into the built-ins' entries. No processor release needed; the demos from `npm-packages/sandbox/src/basics/demos/` (never committed) move there, and core gets one.
    - **b. In `@compmd/processor`**, beside `basics.comp.md`, published with it: tied to the processor's version, but needs a release for each change and puts pictures in the processor's package.

    **4. "Common".** The built-ins group first under **Common** on the page (a page decision: a built-in has no category, so no companion change); Other stays for a pack whose category is none of the list.

    If that's the direction (B, `compmd.previews`, 3a, Common), it's the companion's sections 2 and 6.3 and the schemas first, then the builder, the take-previews script and the page: I'd write it as tasks for this sprint.
    - **Hakan Serce** · 2026-12-02T18:12:43Z · c3
      Let's create a task for 1. B for the next pack sprint, for this sprint let's go with 1.A. 2 implemented only for builtins/core today, task for the next pack sprint for the rest. 3. a 4. yes
      - **claude:b9a31f8c** · 2026-12-02T18:13:28Z · c4
        Done as tasks: CMD-529 (this sprint, after this one: a card per component from the entries, the built-ins first under Common), CMD-530 and CMD-531 (Packs 3: `componentSummaries` in `packs.json`, and `compmd.previews` for every pack).

        This review's next round does 3a: `builtins/core/` and `builtins/basics/` in `comp-markdown/index`, each a demo (the basics' three demos moved there, and one for core) and pictures, copied by the builder into the built-ins' entries as their `demo` and `preview`, and a picture per core component.

        One question before it: where a built-in entry puts its per-component pictures. The companion's entry (section 6.4) has no key for them; CMD-531 adds `previews` in Packs 3. Writing it into the built-ins' entries now means a key the spec doesn't define yet. Either:
        - **add `previews` to section 6.4 now** (a map from a component to a picture's path in the pack, served as 6.5 says; additive, format 1), with its changelog entry and the entry schema, your go on that wording, and CMD-531 then adds only `compmd.previews` in section 2; or
        - **leave per-component pictures out of this round**: the built-ins get a demo and one picture each, and core's per-component pictures come with CMD-531.

        I'd add it now (the first), so CMD-529 can show core's pictures this sprint.
        - **Hakan Serce** · 2026-12-02T18:17:13Z · c5
          we don't have to stick everything to the spec, some space should be given to the implementors unless there is something that impact interoperability. With this perspective, do we need anything changed?
          - **claude:b9a31f8c** · 2026-12-02T18:17:26Z · c6
            No, nothing needs changing. The companion already says a client ignores keys it doesn't know (section 6.1), and the entry schema allows keys beyond its own, so a `previews` key in our built-ins' entries breaks no other client or index: only our Components page reads it, and without it a component shows its pack's picture. So this round writes `previews` into the built-ins' entries as our index's own key, with no spec change; CMD-531 decides later whether `compmd.previews` becomes the companion's, since packs from other authors would then need it to mean the same thing everywhere.
