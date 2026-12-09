+++
id = "01a22abf-6f0a-7645-8cf6-d04672da0742"
number = 231
title = "Release compmd 0.14"
status = "approved"
tasks = ["CMD-484"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T04:38:38Z
updated = 2026-11-30T05:24:16Z
+++

0.14.0 is out: `v0.14.0` at `e492be79`, its release workflow green (npm staged and approved, the crates published, the GitHub release with `compmd-lsp`'s six binaries and `SHA256SUMS`); the 11 packs' minor versions tagged and staged by `release-packs.yml`, approved; `spec-v1.0-draft.24` pushed; compmd-ts-mode pushed (one commit), its CI green; compmd.nvim already current.

The range holds other tasks' commits too (CMD-485, CMD-340, CMD-487); CMD-484's are the `feat(CMD-484)` ones:

- **The checks on Linux** (`cargo make linux`, the container like CI's runner): the vite tests' servers and `fetch` on `127.0.0.1`, `website/build/dev.test.ts` and `guides/test/part-3.test.ts` the same: in the container `localhost` is `::1` first, Vite listened on IPv6 alone, and Node's `fetch` was refused on `127.0.0.1`. `run.sh` has a package mode (`cargo make linux package <folder>`) for one package's tests with the browsers' dependencies.
- **Shiki's time limit** off (`tokenizeTimeLimit: 0`), as agreed.
- **CI's `links` job** checks a link to this repository's files against the checkout (`--remap`, as `cargo make links` does): GitHub answered 503 to 70 of them from the runner, twice; `docs/ci.md` says so.

To check: the full `cargo make linux` still times out in a few JavaScript packages when all of them run at once under x86-64 emulation; each passes alone (create-pack, website, guides). Left as it is.
