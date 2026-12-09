+++
id = "01a251b7-33f3-7466-ab9b-859bfc3ee8cb"
number = 391
title = "The repository as a landing page"
status = "approved"
tasks = ["CMD-572"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T18:14:50Z
updated = 2026-12-07T18:14:56Z
+++

Step 1 of [promoting CompMD](docs/promotion.md): the repository as a landing page.

- **README's top:** one sentence, the picture (a document beside its page, light and dark), and how to try it.
- **The pictures:** `branding/readme-light.png`, `branding/readme-dark.png` and `branding/social-preview.png`, made by `website/scripts/repository-images.ts` (`Makefile.toml` task) in the social cards' design. `website/build/card.ts` takes GitHub's size, with a test.
- **`branding/README.md`** says how to make them again.
- **On GitHub (done by you):** the social preview and the topics; the description kept.
