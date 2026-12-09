+++
id = "01a23009-4f1c-739c-ac51-2a8f98951f22"
number = 252
title = "The Components section: its design"
status = "approved"
tasks = ["CMD-12"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T05:17:26Z
updated = 2026-12-01T05:36:14Z
+++

The design of the Components section (CMD-12), before I build it. Settled with you in chat on 2026-12-01: the name Components, its place after Guides, pictures on the list taken at build, and groups from a category the companion now defines.

**Committed with it (the spec change you approved):**
- the companion's `compmd.category` sentence and its changelog entry;
- every pack of `compmd-packs/` given its category;
- `@compmd/registry`'s `PACK_CATEGORIES`, `isPackCategory` and `categoryOf`;
- `compmd-pack build`'s publish check refuses a category outside the list.

**Please check the points I chose myself:**
1. **Where the basics' demos live** (decision 2): `npm-packages/sandbox/src/basics/demos/<name>.comp.md`, one per component, beside their code.
2. **What "built on" names** (decision 2): the libraries in both `dist/LICENSES.md` and the pack's `package.json`. That gives chart's Plot and d3-shape, without Plot's own d3 modules.
3. **Light and dark pictures** (decision 4), chosen by the reader's scheme.
4. **The filter buttons only scroll to a group** (decision 4), so the list works without its script.
5. **A component's page shows its picture until the live demo has drawn** (decision 5).
6. **The playground takes the packs from the workspace** (decision 6), not from npm, so Try it never depends on what's published.
7. **A budget for the list:** at most 150 KB gzipped with its pictures (decision 7).
