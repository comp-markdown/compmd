+++
id = "01a20bc2-1cce-72bb-82e7-d59fb0728692"
number = 97
title = "A data source classified once, a pack file read from the document own import"
status = "approved"
tasks = ["CMD-285"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T04:13:20Z
updated = 2026-11-24T16:53:30Z
+++

Closes audit B3, I6 and A6: a data `from` is classified once, and a pack's file is read through the document's own import.

- `settings/data_source.rs`: `DataSource` (file, pack, remote, host) is told from the written `from` when the settings are read, and kept on `DataImport.source`. It knows its literal prefix and a remote one's origin. Validation (`validate/data.rs`) and the needed sources (`load.rs`) read them from it, and loading (`load/from.rs`) only fills the interpolations in. An interpolated value is percent-encoded as one segment, so it can't turn one kind into another. One rule changed: `host:` is told first, so `host:a://b` is a host source, never a URL, and gets no F028.
- `Document.packs`: the release each of a document's pack imports took, by name, with the ambient packs' releases under them. The loader fills it in (`record_pack`, `ambient_releases`). `@scope/pack/file` reads only from there, so a document that doesn't import the pack gets "`@scope/pack` isn't imported, so … can't be loaded", and with two versions loaded each document reads its own.
- Tests: the kinds, prefixes and origins (`data_source.rs`, moved from `validate/data.rs`); a document reading `@acme/kit/icons.json` through another pack's import gets that message; with kit 1 and 2 loaded, the document shows `main v2` and the pack importing kit 1 shows `old v1`. Both fail on the old lookup (no diagnostic; `main v1`). The existing data cases pass.
- ci: the first run failed somewhere I couldn't see (its output was cut short); a second run with no change was green.

To check: a pack's own document reading `@its/own/file` now needs to import itself or use a relative path. The spec says "a file inside an imported pack", so I read it that way; no test or conformance case relied on the old reading.
