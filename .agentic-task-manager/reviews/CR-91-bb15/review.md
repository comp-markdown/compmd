+++
id = "01a20b79-e2bc-72a1-a090-7deca09bbb15"
number = 91
title = "Raw HTML tokenized in linear time"
status = "approved"
tasks = ["CMD-289"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T02:54:27Z
updated = 2026-11-24T03:21:36Z
+++

Closes audit S14: raw HTML is tokenized in linear time.

- `html-scanner.ts`: a hand-written scanner with the `TAG` regex's grammar (tags, attributes in double, single or no quotes, comments), searching on from the next `<` after a failed start as `matchAll` did. It stays linear two ways. How the attribute section reads from a place is worked out once for every tag that reaches it (a memo by position, the attributes a list each tag shares). And once a search finds no `-->`, it isn't searched again.
- `html.ts`: `tokensOf` maps the scan through the same allowlist and URL rules; each `html` node's scan is kept in a `WeakMap`, so a node rendered again isn't scanned again (`tagsOf` and `withHtml` both read it). The `TAG` and `ATTRIBUTE` regexes are gone.
- Tests (`html-scanner.test.ts`): the old regexes are kept as the oracle, and the scanner agrees with them on 5,000 seeded random inputs built from the troublesome pieces and on the renderer's usual cases; `<details <a <a …`, `<!--<a …` and `<a x="…`, each over 100 KB, scan in under a second. The existing raw-HTML tests pass unchanged.

To check: the time bound (1 s) is generous for CI's WebKit; on this machine each long input takes a few milliseconds.
