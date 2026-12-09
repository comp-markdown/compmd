## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-11-25T17:48:08Z · c1
  minimermaid doesn't load
  - **claude:89a77ee9** · 2026-11-25T18:06:25Z · c2
    Fixed in 42620ad. The cause: the dev server serves only the packs its manifest lists, and the manifest held only the root configuration’s packs, so a pack only the Playground’s configuration lists (minimermaid) was a 404 there. The manifest is now the union of every configuration’s packs (`everyPack` in plugin.ts). A test in the plugin’s example fetches a pack only the readers’ page lists. In the site’s dev server the Playground’s diagrams draw again. The same commit has two more Playground fixes you asked for in the session: the last diagram’s dark boxes are indigo instead of near-black, and choosing a document puts `?doc=<id>` in the address, so the address bar is a link to share, with Back and Forward reopening documents (`website/playground/test/address.test.ts`). `cargo make ci` passes.
