+++
id = "01a2539d-260a-764c-82cf-fc507da66f8c"
number = 398
title = "Release guitar-tab 0.1.0"
status = "open"
tasks = ["CMD-636"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T03:05:37Z
updated = 2026-12-08T03:05:37Z
+++

guitar-tab 0.1.0 is released: npm has it, published by `release-packs.yml` with provenance, and the pack index lists it.

- `d3371af4`: the mermaid test page's zoom test waits for the page to settle before it records the frame's size. It recorded the size before the frame had its drawn height, so the height's arrival counted as a resize from the zoom. That failed every time on Linux Chrome from CMD-635's commit on, and stopped the first release run. The tag `guitar-tab-v0.1.0` was moved to this commit, and the release ran again.
- `7c78948f`: the index submodule moves to the commit that lists guitar-tab, and `unreleased.json` no longer names it.

Not done: the `0.0.0` placeholder was not deprecated; the maintainer chose not to run `cargo make deprecate-placeholders`.
