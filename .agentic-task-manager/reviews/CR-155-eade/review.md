+++
id = "01a21503-763d-7780-aea9-8531b334eade"
number = 155
title = "@compmd/registry on the registry rules’ WebAssembly, the steps at the registry’s level"
status = "approved"
tasks = ["CMD-422"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T23:21:18Z
updated = 2026-11-25T23:21:30Z
+++

`@compmd/registry` on the registry rules' WebAssembly build: [hosting](docs/hosting.md) H1 (c), part 2 of 3, with the answer (a) to its question.

## What to check

- **The steps at the registry's level** ([the registry rules](docs/registry-rules.md), decision 2, rewritten): `Versions { registry, pack }`, answered with `Versions { versions, maxAge }` or `Failed`; `Tarball { registry, version, max_bytes }`. npm's protocol is public in `compmd-host` (`metadata_url`, `answered_versions`, `versions_of`, `off_origin`) for the registries that speak it; the resolution no longer reads metadata or checks a tarball's origin, the registry does, and the resolution checks every tarball's bytes. `give_up(pack, Duration)`: "0.05 s".
- **The binding** (`npm-packages/host-js/src/resolution.rs`, `compmd-host-wasm` with the `registry` feature): `Resolution` with `nextSteps`, `give` (JSON), `giveTarball` (bytes), `giveUp`; `answeredVersions`, `offOrigin`. **`@compmd/host/registry`** types the steps and answers and loads the module (`loaded()`: from its file in Node, `init()` in a page).
- **`resolvePacks`** (`npm-packages/registry/src/resolve.ts`): a driver of the steps, each round's at once, a timer per pack from each `Missing` step, the `fetch: "host"` check before every tarball; each distinct `Registry` named to the rules by its URL, with `#n` when two share one; the cache's keys as before. `NpmRegistry` reads its metadata and checks a tarball's origin with the crate's functions. `tar.ts`, `intake.ts`, `integrity.ts`, `file-types.ts` and their tests go; the API and the other tests are unchanged and pass, in Node, Chrome and WebKit.
- **The shared cases** (`crates/host/fixtures/registry/`, decision 7): four cases, run by `resolution/tests/fixtures.rs` and by `@compmd/registry`'s `rules.test.ts` through the WebAssembly build, each building its tarballs, integrities and metadata itself.
- `@compmd/registry` depends on `@compmd/host`, so the release stages `host-js` before `registry` (`PACKAGES`, RELEASING.md).

## Worth a look

A release's binary files (images, fonts) cross into and out of the module as JSON arrays of numbers (`Kept`, `Keep`, `Resolved.files`); a tarball's bytes go as bytes. The binding's error paths (`JsError`) can't run in native tests.
