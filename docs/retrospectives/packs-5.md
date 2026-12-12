# Retrospective: Packs 5, embeds

Held 2026-12-12 with the maintainer, after the sprint's releases: CompMD 0.20.0, nineteen packs, and the VS Code
extension 0.1.4 (CMD-684). The maintainer agreed with every change proposed below; each is a task in Packs 6.

## Decisions

| Point | Change | Task |
|---|---|---|
| The release order | `release-packs` stops while CompMD has unreleased commits, unless told to go on | CMD-687 |
| Tests that failed only on a busy machine | A rule in the Playwright guide: wait for the state checked, read what is compared in one `evaluate` | CMD-688 |
| A failure found only at the release | AGENTS.md: a CI failure that doesn't come back still gets a task | CMD-689 |
| A load generator on the shared machine | AGENTS.md: nothing heavy runs on the shared machine without the maintainer's go; load runs in a CPU-capped container | CMD-689, CMD-683 |
| Tooling gaps | RELEASING.md lines (CMD-690), nextest's pin (CMD-691), the index submodule's push over SSH (CMD-692), atm and submodules (CMD-693), the site build's library packs (CMD-686) | as named |

## What happened

**The release order.** The pack tags were moved and the packs' release was started before CompMD 0.20.0, though the
packs were built and tested against it. A staging run was cancelled before it packed anything, and the tags moved
twice. Passing the release check was taken to mean ready; RELEASING.md now says a pack that needs unreleased CompMD
code waits for CompMD's release, and CMD-687 makes the tool check it.

**Tests that failed only on a busy machine.** Mermaid's zoom test (Chrome's device pixel ratio flickering during a
smooth scroll, CMD-679), the site check's `networkidle` timeout with no page named (CMD-680), and the word cloud's
dark-scheme test (CMD-681). Each waited for one sign, then read other state separately; on a loaded runner the state
changed in between. The word cloud's cause is in the sandbox, which sends a frame its scheme and its colours in two
messages (CMD-682).

**A failure found only at the release.** CI had passed twice on the same code; the word cloud's test failed first in
the `v0.20.0` release run, which runs `cargo make ci` again. Nothing was published, the test was fixed and the tag
moved. Any flaky test can block a release, so a one-off failure is a bug when it first shows.

**Reproducing under load.** A load generator kept 32 cores busy for minutes on the shared machine, without asking.
Load now runs only in a container with its cores capped, agreed with the maintainer beforehand (CMD-683).

**Guessing and checking.** The music post's bar lines were nearly written from memory; they were taken from published
scores instead and checked with the pack's own reader (CMD-685). No change: AGENTS.md's *never assume* covers it.

## What worked

- The unit and integration split: the unit tests run in about 8 s (CMD-674).
- Measuring before fixing: the word cloud's cause was measured, not guessed.
- The releases' checklists, a review for every task, and npm's trusted publishers.

## Tooling gaps

- `atm vcs commit` refuses a submodule's move, so the index's move was committed with git (CMD-693).
- The `compmd-index` submodule's remote is HTTPS, which has no credentials on the maintainer's machine (CMD-692).
- GitHub's install action doesn't know cargo-nextest 0.9.152 and falls back to `cargo-binstall` (CMD-691).
- `npm view` refuses to run in the repository, whose root's `devEngines` names pnpm (CMD-690).
- The Marketplace listed the extension's 0.1.4 about 7 minutes after publishing, Open VSX about 3 (CMD-690).
- The site build can't get the library packs the music packs need, so the music post's components render their
  fallbacks there (CMD-686).
- `gh run list --commit` needs a commit's full SHA: a short one lists nothing.
