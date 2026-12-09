+++
id = "01a24f29-cc5f-749c-9538-f5660ff106e9"
number = 369
title = "qr-email: a QR code that starts an e-mail"
status = "approved"
tasks = ["CMD-589"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T06:21:09Z
updated = 2026-12-07T06:23:24Z
+++

`qr-email`, a `compmd` definition over `qr-code` like the pack's other kinds: `to`, `subject?`, `body?`, `level`, `caption`. Its text is `mailto:<to>`, then `?subject=…&body=…` with only the parts given, each percent-encoded with `md.encodeUriComponent` (spaces as `%20`, as RFC 6068 asks). The address is written as given.

To check: the kinds test (spaces, `&`, `?`, `#`, a newline and `ë` in the subject and body; no subject; a body alone), the demo's new example, and the README's table. A new component, so the pack goes to 0.2.0 (versions.json, package.json, export.version, README); the task is done once 0.2.0 is on npm.
