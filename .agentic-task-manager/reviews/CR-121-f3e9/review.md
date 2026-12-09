+++
id = "01a20f34-59ed-74f0-876a-c6de9579f3e9"
number = 121
title = "Closing the sandbox boundary gaps: the decisions"
status = "approved"
tasks = ["CMD-269"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T20:16:58Z
updated = 2026-11-24T20:20:20Z
+++

The sandbox's boundary gaps (audit S1–S3, S16–S18, B7, B8), decided with the maintainer and written into the designs before any code. No code changes here.

**The sandbox's design, decision 10, with threats T11 to T14:**
- **S1, B8:** a parent says `hello` only after a load it started, and any other load removes the frame and shows the fallback. The rule is one for page, use and compile frames. A frame of another version is reported as `version`.
- **S1:** the host's page MUST have `frame-src` naming the frames' origin, and `runCheck` probes for it.
- **S2:** `ComponentCode` carries its pack. A permissive frame gets its own pack's permissive code and strict code only, and another pack's permissive component is `not-here`.
- **S3, B8:** compile and image requests are matched by `id`, a superseded one is rejected, and only a matched answer is cached. Each times out after 30 s of awake time. `host` calls are already matched by id and get no timeout, since the reader may be answering.
- **S16:** a page frame's `set` must name an own key that a use binds, as in host mode.
- **S17:** the parent checks `link` with `safeUrl`. Its URL and timing are the frame's, never a reader's click.
- **S18:** the frame runtime starts only with an opaque origin, and the `sandbox` header is a MUST where headers can be set.
- **B7:** trust and `print` are keyed by entry.

**The protocol:**
- Decisions 5 to 7 are added. The old decision 5 is now 8, and its one reference is updated.
- The message tables match `messages.ts` (audit I1). They now have `type-style`, `images-allowed`, `allow-origin` and `fetched.refused`, and `level.schemes` was already there.
- New fields: `id` on `compile`, `compiled`, `failed`, `image` and `fetched`, and `pack` on `code`'s components. These are protocol version 4.
- `ping` goes to P and U only, as the code does.
- Three new rows in "Strict code tries to break out", and the "Checks, by end" section updated.

**Hosting:** decision 10 makes the page's `frame-src` a requirement, and decision 11's check probes self-navigation. H2 records that a frame document opened without the header now runs nothing.

**Follow-up tasks:** CMD-271 to CMD-274 and CMD-276 say what was decided instead of "if the design says so". CMD-272 and CMD-273 share the bump to protocol version 4.
