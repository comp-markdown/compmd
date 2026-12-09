+++
id = "01a23546-7afb-7108-94a6-284f45260f2c"
number = 277
title = "The index first deploy, and init-compmd-index"
status = "approved"
tasks = ["CMD-526"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T05:42:21Z
updated = 2026-12-02T07:50:27Z
+++

The pack index's first deploy, so `https://index.compmd.dev/v1/` (`PACK_INDEX`) answers and CI's `links` job checks a real address instead of excluding it.

- `cargo make init-compmd-index <N>` (`tools/pack-index/init-version.ts`, tested in `cargo make scripts`): writes `compmd-index/site/vN/` with the root page and both lists with no items (`packs: []`, `names: {}`, `format: N`); refuses a malformed version, and stops writing nothing when any of the files is there.
- `comp-markdown/index` `5ec1978`: `site/v1/` as the step wrote it, and a minimal Pages workflow publishing `site/`. Pushed and deployed: `/`, `/v1/`, `/v1/packs.json` and `/v1/names.json` answer 200, the lists as `application/json` with `Access-Control-Allow-Origin: *`.
- `docs/pack-index.md`, decision 8: an empty index still has both lists, empty; each format version's root has a page for people, which no client reads; the step starts a version.
- CMD-505 and CMD-507 updated: the builder writes empty lists when nothing is listed and never over `v1/index.html`; the publishing workflow grows this `pages.yml`.

CI on `263b6ca3` green, `links` included.

Follow-up worth a task: the Components page with an empty index shows its filter and "No pack matches “”"; it wants wording for an index with nothing listed.
