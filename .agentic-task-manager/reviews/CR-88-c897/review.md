+++
id = "01a20b59-6644-77aa-a826-5aed8d58c897"
number = 88
title = "A tarball intake bounded from fetch to files"
status = "approved"
tasks = ["CMD-278"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T02:18:57Z
updated = 2026-11-24T02:43:54Z
+++

Closes audit S10, S11, S12 and A9: a tarball's intake is one bounded pipeline, from fetch to files.

- `intake.ts`: the download is read up to `maxPackSize` (`Registry.tarball(version, maxBytes)`, and refused after if a host's own registry read past it), hashed, gunzipped up to `maxPackSize`, and untarred with the files' total capped at the registry's declared `unpackedSize`. The resolver's `#fetchFiles` calls it.
- `capped.ts`: `readCapped(stream, cap, message)` counts bytes as they come and cancels the stream past the cap; the download and the gunzip use it.
- `tar.ts`: an entry's size must be octal digits (a negative size, `1e3` or a base-256 size is refused, so the offset always advances), an entry can't run past the archive's end, and the regular files' total can't pass the declared size.
- `registry.ts`: `NpmRegistry.tarballResponse` fetches a tarball only from the registry's own origin, so the registry's headers never reach another host and the proxy (which uses it) never fetches another address the metadata names. Same origin means the registry's scheme too, so an `https:` registry's tarballs are `https:`.
- A refusal throws with a message saying which step refused it; the resolver lists it in `problems`, and the document gets the processor's F026.
- Tests: `intake.test.ts` (a normal pack; a wrong integrity; over the cap; a gzip bomb; files larger than declared; a negative size; a refusal through `resolvePacks`; metadata naming another origin, nothing fetched there), `tar.test.ts` (the bounds one by one; the tar-building helpers moved to `test/tar-archive.ts`), `registry.test.ts` (the download cap; the origin check, headers sent nowhere), `proxy.test.ts` (another-origin tarball is a 502, never fetched).
- Docs: the README (0.11.0 note, the bounds, `tarball(version, maxBytes)`), design decisions 7 and 11.

To check, one choice: the task offered "tarballs only from the registry's origin, or headers only there". I took the first: it fixes both the token leak and the proxy fetching any address, and npm's registry serves its tarballs on its own origin. A private registry that serves tarballs from a CDN on another host won't work any more; if that has to keep working, the alternative is to send headers only to the registry's origin and allow `https:` tarballs anywhere, which leaves the proxy able to fetch any `https:` address the metadata names.
