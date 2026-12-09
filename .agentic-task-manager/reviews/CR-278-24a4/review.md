+++
id = "01a2354e-9f14-739c-85cc-553dd47024a4"
number = 278
title = "Components page: wording for an index with nothing listed"
status = "approved"
tasks = ["CMD-527"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T05:51:14Z
updated = 2026-12-02T07:48:16Z
+++

The Components page with an index that lists no pack (as `index.compmd.dev` does since CMD-526, until the builder runs): "No pack is listed yet. To list yours, open a pull request to comp-markdown/index.", with no filter, instead of the filter and "No pack matches “”". The filter's message stays for a filter that keeps nothing.

Tested in `website/components/test/page.test.ts` (the page's 7 tests pass); the website's lint is clean.
