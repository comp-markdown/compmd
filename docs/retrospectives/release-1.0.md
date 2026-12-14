# Retrospective: Release 1.0.0's run of failures

From the evening of 2026-12-13 to the morning of 2026-12-14, one failure followed another: CI, Pages and a release run
failing, the pack release refused, the spec tool unable to cut 1.1, CompMD 1.1.0's version needing five CI runs. The
maintainer stopped the fixes on 2026-12-14 and asked for an analysis first (CMD-722). This is it: what failed, with its
evidence, and the root causes behind it, each with its five whys. It changes nothing: what to change is decided with the
maintainer from it.

## Decisions

None yet. The root causes, for the maintainer to decide on, with what is left to do under [Action items](#action-items):

| | Root cause | Status (2026-12-14) | Failures it caused | Tasks so far, and their status |
|---|---|---|---|---|
| R1 | **Browser checks depend on what the test doesn't control**: live outside services, and Chrome's routing of a click into a frame of another process | **Partly fixed:** the site check (CMD-721), outside requests answered in every browser test (CMD-726). **Needs further investigation:** the conformance test (CMD-724). **Planned:** `clickIn` everywhere (CMD-725) | the site check (twice), the conformance page test (twice, the second blocking `v1.1.0`) | CMD-721 (done): the site check answers every outside request itself. CMD-717 (done): raised the conformance test's timeout, which treated the symptom. CMD-724 (to do): the release run's conformance failure, diagnostics first; created only now, though AGENTS.md asks for a task when a failure shows |
| R2 | **What was learnt is written as prose, not enforced**: the rules that would have prevented R1 existed, and a test and a fix were written and approved without them | **Planned:** the guide's rule (CMD-688), a lint or shared helper (CMD-727), a line in review (CMD-728) | the conformance page test's fix (CMD-717), the Packs 5 actions still open | CMD-688 (to do, in Packs 6): the Playwright guide's rule from Packs 5 |
| R3 | **One fact, the spec version, written in seven places**, only some tied by tests | **Fixed:** `IMPLEMENTED` (CMD-720), the other copies checked by one test (CMD-729), a pre-release check, `cargo make release-check` (CMD-730) | five CI runs for CompMD 1.1.0's version | CMD-720 (in progress): `IMPLEMENTED` read from `SPEC_VERSION` |
| R4 | **Release paths nobody had walked before they were needed**, and a change decided in the middle of the release that needed them | **Partly fixed:** the spec tool's minor release (CMD-719). **Planned:** the dry runs before a tag (CMD-731). **Skipped:** a release freeze (CMD-732) | the pack release refused (CMD-704), the spec tool's missing minor release (CMD-719), CompMD 1.1.0 and spec 1.1 added to the release | CMD-719 (done): the spec tool's minor release. CMD-720 (in progress): spec 1.1 and CompMD 1.1.0, its release run failed. CMD-704 (to do): the packs, waiting for CMD-720 |
| R5 | **The way of working: each failure fixed where it showed, the whole suite rerun to find the next**, with no point at which to stop and look | **Planned:** a stop rule (CMD-733) | the hours: about ten local `cargo make ci` runs of 15 to 25 minutes, and four CI and release runs | CMD-722 (in review): this analysis |

## What failed

In order, with the evidence for each.

| When (UTC) | What | Evidence | Task |
|---|---|---|---|
| 12-13 20:15 | CI's `links` job on 7ae20c07: a TSDoc example linked a repository that doesn't exist | run 49158425642, lychee's 404 | CMD-716 |
| 12-13 20:15 | CI on 7ae20c07: the conformance page test, *links a table's case …*, timed out at vitest's 5 s, in Chrome | run 49158425642 | CMD-717 |
| 12-13 20:15 | Pages on 7ae20c07: GitHub's "Deployment failed, try again later", no reason in any API | run 49158425446; the next push deployed | CMD-715 |
| 12-13 22:47 | CMD-717 closed: the conformance tests' timeout raised to 30 s over their 8 s waits | commit 38e4e33, CR-492 | CMD-717 |
| 12-13 23:00 | CMD-704's `cargo make ci`: the website's prerender failed on W121, because `compmd-pack build` wrote the library packs' versions back to their libraries'; then the Components page test, which wrote `@0.<minor>` into its expectation; then create-pack's tests, run against a stale build of `@compmd/pack` | the session's CI runs | CMD-704, CMD-718 |
| 12-13 23:07 | CMD-718 decided in the middle of CMD-704: a library pack's version is its author's; the companion, the pack tool and its check changed | CR-493 | CMD-718 |
| 12-14 03:40 | `release-packs --dry-run --without-compmd`: chord-shapes 1.0.0 and guitar-player 1.10.0 refused by npm's `@compmd/pack` 1.0.0, which still has the old rule | the dry run's output | CMD-704 |
| 12-14 03:45 | Releasing CompMD first needs the spec released (CMD-718 changed the companion), and `spec-revision --release` cuts a release only from a draft: no way from 1.0 to 1.1 | `releaseOf` threw "a release is cut from a draft" | CMD-719 |
| 12-14 04:00 | CompMD 1.1.0's version: `cargo make ci` failed on the `SPEC_VERSION` doctest (`starts_with("1.0")`), then on create-pack's templates (`"spec": "1.0"`), then on W110 "this processor implements 1.0" from a second constant, `SpecVersion::IMPLEMENTED`, then on formatting | five local runs | CMD-720 |
| 12-14 04:25 | Pages on db6df8e: the site check's `networkidle` timed out on `/blog/embeds-in-compmd/`, its open requests "none" | run 49212220313; a local run reproduced it: never quiet in 60 s, 47 outside origins (Vimeo's video segments, Sentry and Tag Manager beacons, SoundCloud, Spotify, Instagram, Mastodon, X, Bluesky, YouTube), and the providers' own console errors (Mastodon's 55, Instagram's and SoundCloud's 5) | CMD-721 |
| 12-14 05:12 | The `v1.1.0` release run: `build` failed in `cargo make ci`, the same conformance page test, in Chrome, at the new 30 s | run 49217616801; nothing was staged or published | CMD-724 |

The release run's timings show where it hung. In Chrome: *the page opened* 205 ms, *a frame with a table's link* 560 ms,
*the frame scrolled into view* 42 ms, *the link clicked and its tab opened* 29,191 ms. That line was printed at
05:45:50.196, after the test had already timed out (it started at about 05:45:19.4, and timed out at 30,002 ms): the
step never ended, and its line came when the browser was closed under it. No tab opened. The same test passed in CI on
the same commit an hour before (run 49215323906), and in WebKit in the same run.

## R1: browser checks depend on what the test doesn't control

### The conformance page test

1. **Why did `v1.1.0`'s release fail?** The conformance page test timed out in Chrome: no tab opened after the click on
   a table's case link.
2. **Why did no tab open?** The host's page opens a tab only on a reader's click in that component's frame:
   `readerClickIn` asks for the page's user activation *and* the frame having the page's focus
   (`npm-packages/sandbox/src/reader-click-in.ts`, `host/runtime.ts`, `open`). A click that doesn't land in the frame
   gives neither, and the ask is dropped without a word, as designed (a component can't open tabs on its own).
3. **Why would the click not land in the frame?** The test scrolls the frame into view, then at once calls Playwright's
   `link.click()`. The project's own Playwright guide says what that does: Chrome runs a component's frame in a process
   of its own and routes a click into it by where it last presented the frame, so a click just after the frame moved
   "goes to the page under it"; a test clicks with `clickIn` (`@compmd/pack/test-page`), which waits until the frame
   sees the pointer ([docs/code/playwright.md](../code/playwright.md), *Waiting*; CMD-678). The test does what the
   guide warns against. *This is the explanation the evidence fits; the run logged no event that proves the click went
   astray. A second mechanism fits too: the frame's ask could reach the host's page before Chrome tells it the frame
   has focus, which CMD-669 met before ([embeds](../embeds.md), decision 2), and which a focus moving into a frame of
   another process makes possible ([Chromium review 1761633002](https://codereview.chromium.org/1761633002),
   [Mozilla bug 1440754](https://bugzilla.mozilla.org/show_bug.cgi?id=1440754)). Telling them apart needs the test to
   log, on failure, where the click landed and what `readerClickIn` saw.*
4. **Why does the test click that way?** It was written on 2026-12-13 (CMD-710), two days after the guide's rule
   (CMD-678, 2026-12-11), and reviewed and approved without it. `clickIn` is offered to packs' tests; nothing points a
   website test at it, and nothing fails a plain `click()` into a component's frame.
5. **Why didn't CMD-717 find it?** CMD-717 read the first failure from its numbers (a 5 s test over 8 s waits) and
   raised the test's timeout to 30 s, which the same guide says no test does. It didn't reproduce the failure or wait
   for the step timings it had just added to show which step hung. The diagnosis stopped at a plausible cause.

### The site check

1. **Why did Pages fail on db6df8e?** `/blog/embeds-in-compmd/` never went quiet within 30 s.
2. **Why not?** The page loads its embeds live: 47 origins outside the site, among them a video player streaming
   segments and analytics beacons that keep the network busy, so Chrome rarely sees the half second without requests
   that `networkidle` needs. The providers' own pages also log console errors, which the check counts as the page's.
3. **Why did the check load them?** It answered only giscus, the blog's comments service, itself; every other outside
   request went out. The embeds post (CMD-343, 2026-12-11) brought live providers into the checked site, and nothing
   said the check now depended on them.
4. **Why wasn't that seen when the post was added?** It usually passes: the providers are usually quiet enough within
   30 s. A check that fails only sometimes looks green in review and in the next run.
5. **Why is there no rule against it?** No guide says a check runs without the outside network. The giscus stub was
   added for giscus alone. The earlier `networkidle` failure (Pages run 48757302797, 2026-12-11) got diagnostics
   (CMD-680), and the rule *a failure gets a task, with diagnostics when its cause isn't known* (AGENTS.md) ended
   there, without a reproduction.

*Not known:* what failed on 2026-12-11. That run's log is no longer kept, it named no page, and it ran before the
embeds post was added (e85a09af came a minute after its commit, 31c06842). It may have been another page, or another
cause.

## R2: what was learnt is written as prose, not enforced

1. **Why did the same kinds of failure come back?** The Packs 5 retrospective, two days before
   ([packs-5.md](packs-5.md)), named them: browser tests that failed only on a busy machine, a `networkidle` timeout
   with no page named, a failure found only at the release run.
2. **Why didn't its actions prevent them?** They were rules in documents. One is still open: CMD-688, a rule for the
   Playwright guide, in Packs 6. The rule that would have prevented the conformance failure, `clickIn`, was already in
   the guide.
3. **Why didn't a rule in the guide prevent it?** Nothing checks it: no lint, no shared helper a website test must go
   through, no line in the review that asks for it. A test is checked by passing, and an intermittent test passes.
4. **Why didn't review catch it?** The reviews (CR-492 among them) are of a diff, read for what it changes; a rule
   elsewhere in the repository is only seen if the reviewer and the author think of it. The author was the agent,
   which didn't.
5. **Why does the agent not apply the rules?** It reads `docs/code/` when told, not as a step of writing a test, and
   it trusted a passing run. Its fixes were judged by green CI, which an intermittent failure gives.

## R3: one fact written in seven places

1. **Why did CompMD 1.1.0's version take five CI runs?** Each run found another place where the spec version was
   `1.0`.
2. **Why are there several places?** The spec version CompMD implements is written in `compmd::SPEC_VERSION`,
   `@compmd/processor`'s `SPEC_VERSION`, `SpecVersion::IMPLEMENTED` (as numbers), create-pack's two templates and
   `docs/create-pack.md`, a doctest, test messages, and four READMEs.
3. **Why weren't they tied together?** Some are: tests compare `@compmd/processor`'s and the READMEs with the crate's,
   and the templates with it. `IMPLEMENTED` and the doctest had nothing, so they were found only when they broke. The
   release steps (RELEASING.md, *Prepare*) list the files a version changes, not the copies of the spec version.
4. **Why wasn't it found at 1.0.0?** 1.0.0 moved `SPEC_VERSION` from `1.0-draft.33` to `1.0`: the major and minor
   didn't change, so `IMPLEMENTED`, `{ major: 1, minor: 0 }`, stayed right by coincidence. 1.1 was the first release
   to change them.
5. **Why was it written twice?** `IMPLEMENTED` (CMD-694, 2026-12-12) needed numbers at compile time, and reading them
   from the string at compile time wasn't done; review didn't ask for one source, though AGENTS.md asks for DRY. It is
   fixed in CMD-720 (a const parser reads it from `SPEC_VERSION`); the other copies remain, held by tests.

## R4: release paths nobody had walked

1. **Why did the pack release stop?** `release-packs` checks each pack with the `@compmd/pack` released on npm
   (decided 2026-12-08, CMD-640), and npm's 1.0.0 refused two library packs.
2. **Why did npm's tool refuse them?** CMD-718 changed the rule in the repository's tool only, a few hours earlier,
   and its release hadn't happened.
3. **Why was CMD-718 done without its release?** It was decided in the middle of CMD-704, to get past a CI failure,
   and its effect on the release order wasn't traced. RELEASING.md says exactly this: a pack that needs unreleased
   CompMD code waits for CompMD's release. The rule was known; it wasn't applied when deciding.
4. **Why couldn't CompMD just be released then?** A CompMD release implements the spec at its commit, CMD-718 had
   changed the companion, so the spec had to be released, and `spec-revision --release` could only release from a
   draft: it was written for 1.0 (CMD-696), and the next step, a minor release, didn't exist (CMD-719). The release
   workflow's dry run (`gh workflow run release.yml --ref main`, RELEASING.md) wasn't run before the tag either.
5. **Why were these paths unwalked?** Release 1.0's plan ([release-1.0.md](../release-1.0.md)) covers the way to 1.0,
   not a change to the spec between CompMD 1.0.0 and the packs' release. The tools were written for the step at hand,
   and nothing rehearsed the next one before it was needed. And the release accepted new spec and tool changes while
   it was under way.

## R5: the way of working

1. **Why did this take most of a day?** About a dozen failures were met one at a time, with about ten local
   `cargo make ci` runs of 15 to 25 minutes, CI and release runs between.
2. **Why one at a time?** Each failure was fixed where it showed, and the whole suite run again to find the next.
3. **Why wasn't there a pause to look for the pattern?** Nothing calls for one. AGENTS.md says a CI failure gets a
   task, then the work goes on; nothing says that a second failure in a chain stops the work for an analysis.
4. **Why did the fixes bring new failures?** They added work to the release: CMD-718, then CMD-719, then spec 1.1 and
   CompMD 1.1.0, each needing a path not walked (R4), and each found by a full run (R3).
5. **Why?** The agent proposed each change to get unblocked, and the release had no freeze; working on, under *keep
   going*, was taken to mean fixing on.

## What would remove each cause

Proposals, to decide with the maintainer; each would become a task.

- **R1.** Every browser check runs with the outside network answered by the test (done for the site check in CMD-721).
  The conformance test clicks with `clickIn`, and its failure logs where the click landed and what the host saw; every
  test clicking in a component's frame does, found by a search. Reproduce before fixing: a fix names the evidence that
  shows the cause.
- **R2.** Rules enforced by code where they can be: a lint for `click()` on a locator in a component's frame and for
  `page.route`-less outside requests in tests, a shared website test helper that sets both. CMD-688 done. A review
  checklist line: which guide rules apply, and does the change follow them.
- **R3.** Each release fact read from one place: the spec version's copies generated from `SPEC_VERSION` or checked
  against it, the doctest made not to name a number, and one pre-release check that names every copy at once.
- **R4.** The release dry run and `release-packs --dry-run` required before any tag; a release accepts no new spec or
  release-tool change once it has started, unless the maintainer decides it, with its release order traced first.
- **R5.** A stop rule: a second failure in the same piece of work stops it for an analysis like this one, before
  another fix.

## Action items

Everything left to fix this fully, in the order proposed: the causes first, then the release they stopped. Each has a task
in the sprint Release 1.0.0, created on the maintainer's word in this review.

**R1: tests that control what they depend on**
- [x] The site check answers every request outside the site itself (CMD-721)
- [ ] The conformance test's failure diagnosed: diagnostics that say where the click landed and what `readerClickIn`
  saw, the cause found and fixed, and the 30 s timeout CMD-717 raised put back (CMD-724)
- [ ] Every browser test that clicks in a component's frame found by a search, and moved to `clickIn` (CMD-725)
- [x] Every browser test checked for outside requests it doesn't answer itself (CMD-726)

**R2: rules enforced, not only written**
- [ ] The Playwright guide's rule from Packs 5: wait for the state checked, read in one `evaluate` (CMD-688, in Packs 6;
  proposed for this sprint)
- [ ] A lint, or a shared website test helper, that refuses a plain `click()` in a component's frame and an unanswered
  outside request (CMD-727)
- [ ] A line in the review: which guide rules apply to the change, and does it follow them (CMD-728)

**R3: each release fact in one place**
- [x] `SpecVersion::IMPLEMENTED` read from `SPEC_VERSION` (CMD-720, committed, not released)
- [x] The other copies of the spec version checked against `SPEC_VERSION` by one test that names each file, and the
  doctest naming no number but the major (CMD-729)
- [x] One pre-release check that names every place a release changes, at once: `cargo make release-check` (CMD-730)

**R4: release paths walked before they are needed**
- [x] The spec tool cuts a minor release after a published one (CMD-719)
- [ ] RELEASING.md: the release workflow's dry run and `release-packs --dry-run` before any tag, as a step that can't
  be skipped (CMD-731)
- Skipped on the maintainer's decision (CR-503), since it would slow more changes than it saves: ~~RELEASING.md: a
  release, once started, takes no new spec or release-tool change without the maintainer's decision, its release
  order traced first (CMD-732)~~

**R5: a point at which to stop**
- [ ] AGENTS.md: a second failure in the same piece of work stops it for an analysis before another fix (CMD-733)

**The release itself, once the above that blocks it is done**
- [ ] CompMD 1.1.0: the release redone from a commit with CMD-724 fixed, after the dry run, then approved
  (`approve-release`, crates) (CMD-720)
- [ ] Every pack released on CompMD 1.1.0 with its spec version (CMD-704)
- [ ] The VS Code extension with the 1.1.0 language server (CMD-705)

## What worked

- Nothing wrong was published: every failure stopped before npm or crates.io, and the release run failed before
  staging.
- The tests did find each problem, including the copies of the spec version and the pack tool's rule.
- A local reproduction of the site check gave its cause in one run, after diagnostics alone hadn't.
