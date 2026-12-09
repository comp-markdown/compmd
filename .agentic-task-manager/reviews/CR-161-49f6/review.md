+++
id = "01a21564-1873-7701-91b0-9a7a763249f6"
number = 161
title = "Registry packs in the language server"
status = "approved"
tasks = ["CMD-420"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T01:06:51Z
updated = 2026-11-26T04:48:56Z
+++

The language server gets the packs a document imports from the registries its configuration names, as its site would (part 1 of task 8, decisions 4 and 6).

## compmd-host

- `registry::FolderCache` (the `registry` feature): the resolution's cache steps from a folder. Releases as `FolderStore` keeps them (new `FolderStore::files_of`), each pack's versions per registry under `versions/`, fresh for the registry's `Cache-Control` max-age.
- `registry::Client` and `registry::resolve` (new `client` feature, `ureq`): metadata with the abbreviated accept header, tarballs only from the registry's origin and capped at the size limit; `resolve` drives a `Resolution` to its end, with no client meaning off the network (stale versions and kept files still serve).
- `registry::LocalRegistry` (new `local-registry` feature): serves packs over npm's protocol on 127.0.0.1 for tests; the host's and the server's tests use it, and the tar tests' tarball helper now reuses its `tarball`.
- `Files::from` a map of bytes splits text from binary, which `intake` now uses.

## compmd-lsp

- `registry_packs.rs`: one fetch thread for the server, its cache in the user's cache folder (`compmd/packs`), honouring `compmd.packs.network`.
- `fetched_packs.rs`: a document's registry packs, chained after the folder and installed packs: releases held, packs on their way pending (spec 6.4), refusals added to the policy, each import asked once until the project is read again.
- `worker.rs`: after processing (whole or after an edit), the packs `sources()` lists that weren't asked are sent to the thread and the document processed again as pending; `Job::Fetched` holds what came and processes again. Problems go to the log.
- `project.rs`: the registry options (registries, maxPackSize, deny) from the configuration; none without registries.

## Check

- Tests against a local registry: a pack pending, then fetched and used (F021 for a name it lacks shows it loaded), then from the cache with the registry gone; an import typed in; one the registry hasn't (F026); the network off (F026, logged, nothing asked).
- `docs/language-server.md` decision 5's table names `FetchedPacks` in `compmd-lsp` instead of a `RegistryPacks` in `compmd-host`.
- A pack's `peerDependencies` libraries are asked in a second ask, after the document is processed with the pack.
