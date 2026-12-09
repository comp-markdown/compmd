+++
id = "01a232c0-e99c-77d8-9f09-cf83da78efbe"
number = 267
title = "DNS: index.compmd.dev"
status = "approved"
tasks = ["CMD-512"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T17:57:13Z
updated = 2026-12-01T18:23:54Z
+++

No code: `index.compmd.dev`, checked live. The commit holds only the task's state.

- **DNS:** a `CNAME` from `index.compmd.dev` to `comp-markdown.github.io` in Route 53. The record was first named `index.compmd.dev.compmd.dev`: Route 53 adds the zone's name to the record name. It is fixed. The zone's name servers and public resolvers (1.1.1.1, 8.8.8.8) give GitHub Pages' addresses.
- **Pages:** the domain is verified, the certificate approved (to 2027-03-01), and HTTPS enforced. `http://` redirects to `https://`.
- **Not yet:** the root answers 404, since nothing is deployed. The builder and its workflow publish the index (CMD-505 to CMD-508), after the 0.15.0 release.
