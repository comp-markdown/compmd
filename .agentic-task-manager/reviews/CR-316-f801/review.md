+++
id = "01a2408e-bbf4-7299-aa7b-116f7fb9f801"
number = 316
title = "The VS Code post, drafted"
status = "approved"
tasks = ["CMD-341"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-04T10:17:05Z
updated = 2026-12-05T01:21:59Z
+++

The VS Code post's draft, `website/blog/posts/compmd-in-vs-code.comp.md`, for review with the maintainer.

It covers installing from the Marketplace (the server comes with the extension), highlighting with a pack's grammar, the drawing and its limits in VS Code, templates, refactorings, formatting, the preview, Markdown files, and a note that Zed waits for its listing.

To check: the wording and voice (first person, as the editors post); the features' claims against the extension.

Screenshots, taken by the maintainer in VS Code, in `website/blog/posts/compmd-in-vs-code/`:
- `drawn.png`: a document drawn in place, with the preview beside it (Figure 1);
- `template.gif`: a container from its template, then an optional param (Figure 2);
- `extract.gif`: a selection extracted into a component and named (Figure 3);
- `social.png`: the social image.

`cargo make site` runs once they are in; the date is set when it is published.
