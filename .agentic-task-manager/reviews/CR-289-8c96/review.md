+++
id = "01a2392f-fab5-7595-bd33-605b0c998c96"
number = 289
title = "The blog's list shows each post's own social image"
status = "approved"
tasks = ["CMD-537"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T23:56:15Z
updated = 2026-12-03T00:12:40Z
+++

The blog's list (and each tag's page) shows a post's own social image beside it.

What to check:

- **Which picture:** the post's own `socialImage`, when it has one that isn't the blog's `defaultSocialImage`: the default would show the same card beside every post. A post without one is listed as before.
- **Markup** (`pages.ts`): the picture is linked to the post, out of the tab order and hidden from screen readers (`tabindex="-1"`, `aria-hidden`), with `alt=""`, since the title's link is the one to follow. It loads lazily at 1200 by 630. On the blog's own site its `src` is the path, so a server that isn't the site yet (`cblo dev`, the website's dev server) serves it; the Open Graph tags keep the absolute address.
- **Look** (`theme/default.css`): the picture 13rem wide beside the title, date and summary, which sit in a block of their own (`.post-text`); above them under 36rem. Rounded, with the blog's line colour.
- **Seen** on the website's dev server at `/blog/`: the two new posts with their cards, the older ones as before.
- **Tests:** `build.test.ts`, the list with a post's own image, one using the default's, and posts with none; the blog's 71 tests and lint pass.
- **Docs:** `docs/blog-tool.md` decision 4, `website/docs/blog.md` decision 1.
