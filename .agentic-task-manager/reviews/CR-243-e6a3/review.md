+++
id = "01a22f0d-e105-77cf-8483-e59f971de6a3"
number = 243
title = "Word cloud in its box font, with font examples"
status = "approved"
tasks = ["CMD-349"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T00:42:48Z
updated = 2026-12-01T00:51:53Z
+++

Round 3 (c6, examples that override fonts), after the approval, since it changes the component:

- **The cloud draws in its box's font:** `context.type.family`, the host's font where the box is, or the one its use sets with `font-family`. Before, it read the frame body's font, which a use's `font-family` never reaches. It waits for those faces to load before measuring, so a document's own font isn't measured in its fallback. A unit test covers it.
- **Demo:** "In another font", two clouds in a grid, `font-family=heading` and `font-family=mono`, each with its own label. The page test checks that they draw in the host's body font and in its code font.
- **Host styles set the type tokens a use can name:** `--compmd-font-mono` (all of them, the code font) and `--compmd-font-heading` (Magazine's display face and Hand-drawn's marker; the rest keep headings in the body font, the token's `inherit`).
- **Found on the way, switching the host style in host mode left each use's frame in the old font** until a reload, because a frame reads its box's type again only when its params or the scheme change. Fixed:
  - in `@compmd/sandbox`, `View.scheme()` (the host switched its theme) also has every use's box read its type again: `page.restyle()` for the page's components, and `restyle()` through `Mounts` to each use's frame;
  - the preview calls it once a new host style's stylesheets have loaded.
  
  A sandbox test in Chrome and WebKit: the host page's own font size changes, `view.scheme()`, and the framed component gets the new size.

Not done: an example with a font the document declares (`md.fonts`). It needs a font file with its licence in the pack, and I'd like you to pick the font (an OFL one, say).
