+++
id = "01a20b53-561e-75ca-8dc6-09f44f07676f"
number = 87
title = "The image gate decides on the image resolved origin"
status = "approved"
tasks = ["CMD-275"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T02:12:20Z
updated = 2026-11-24T02:43:28Z
+++

Closes audit S15 and the `allow-origin` point of S28.

- `remoteOrigin(src, base)` (`remote-origin.ts`) is the one place an image's origin is decided: that of `new URL(src, base)`, when it is `http:` or `https:` and not the base's origin. `//tracker.example/p.png`, `\\tracker.example/p.png` and `/\tracker.example/p.png` are the tracker's.
- `ImageGate.decide` uses it, with a new `base` option (the host's page's `document.baseURI` by default; outside a page it throws without one). `PageImages.file` resolves the URL once and decides on and fetches that same URL; `PageImages.allowOrigin` matches the frame's images by `remoteOrigin` too.
- A frame's `allow-origin` now goes to `ImageGate.askAgain`, which asks without forgetting the stored answer: the old one stands until the reader gives a new one (`askAbout` in `origins.ts`; `answerFor` is the kept answer or `askAbout`). The host page's own button (`ImageGate.allow`) still forgets first. The one-minute limit after a refusal stays.
- Behaviour change: an absolute URL on the page's own origin (`https://docs.example.com/b.png` on that site) is no longer asked about, as the task says.
- Tests: the three tricks are asked about and not fetched until allowed; same-origin images, relative or not, aren't asked about; a frame's repeated `allow-origin` keeps a stored deny, and keeps it while its question is open; the host's button forgets; `remoteOrigin`'s cases.
- Docs: design decisions 1 and 6, the sandbox README (0.11.0 note and the images section).

To check, a spec question: §15 says "Images with a relative URL (the document's own files, a pack's) ... need no question". `//host/x.png` is a relative reference in RFC 3986 terms but loads from another origin. The code reads "relative" as "on the host's page's own origin once resolved", which is what the parenthesis means; the spec's wording could say so. I haven't changed the spec: that needs your go.
