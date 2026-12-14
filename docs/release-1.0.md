# Release 1.0.0

Status: decided (2026-12-12, CR-457, CMD-638). Due 2026-12-14, the sprint *Release 1.0.0*.

Version 1.0 of the spec and 1.0.0 of the packages and crates: what goes in before it, what it promises, and the
steps. [Releases](releases.md) already decides the rest: the implementation is `0.x` until the spec's version 1 and
becomes `1.0.0` with it, a breaking change needing a new major version from then on (decision 3); one version for
every package and crate, checked by the release workflow (decision 2); each pack versioned on its own (decision 8).

## Decisions

1. **Record keys are deferred.** In an `each`, a component's state follows the position, not the record (spec §8.3). A
   minor version may add record keys; §8.3 says so. §17, *Open issues*, is removed: every issue in it is settled
   (CR-459).
2. **The spec defines CEL's extensions itself.** §8.2's "behaves exactly as cel-go's does, at the release a revision
   of this spec names" goes: the spec's text and its conformance cases define each extension, and cel-go isn't
   named (CR-459). The processor has its own CEL; the `cel` crate is only a test's oracle.
3. **Locale data isn't pinned.** §8.2 says formatted dates and numbers follow a recent CLDR and may change in a minor
   version, so a document must not depend on an exact formatted string.
4. **Conformance shows its coverage.** The runner reports the diagnostic codes, the sections and the spec's examples
   without a case (spec §13.2), and every example in the spec is a case.
5. **No draft wording is left.** The cut changes the spec's own (the "(draft)" titles, "This is a working draft", the
   changelog's heading and intro); "draft", "in development", "0.x while the spec is a draft" and the like go from
   the READMEs, the website (front page, About, the spec page and its PDF's name), both guides, the packages' and
   crates' descriptions and the GitHub repositories' descriptions. A search for them is a release check.
6. **The media type is registered after the release:** `compmd` in IANA's Markdown Variants registry (RFC 7764, spec
   §1), its text drafted here and submitted by the maintainer.
7. **Everything goes to 1.0.0 and is stable:** the 12 npm packages, the 8 crates, and `compmd-markdown`, the parser's
   fork, which keeps its own version after 1.0.0.
8. **A named stable surface** is what 1.x keeps: an npm package's `exports` entry points and the types they export,
   and each crate's documented entry points. `compmd-macros` is hidden from the docs; public enums and structs that
   may grow are `#[non_exhaustive]`, so a minor version can add to them.
9. **The sandbox protocol follows semver.** After 1.0, a new protocol version is a new major version of the packages,
   unless frames accept the version before it too ([the sandbox protocol](sandbox-protocol.md)).
10. **The breaking changes go in before 1.0:** the frame protocol's version 9 (CMD-682), a verified release for the
    host's store (CMD-397), descriptive names (CMD-461), unused exports removed (CMD-6).
11. **Each pack keeps its own version** (decision 8 of [releases](releases.md)), and **every pack is released again,
    built and tested on 1.0.0**, in one release task after CompMD's. **That release is each pack's 1.0.0** (decided
    2026-12-13, CMD-704): every 0.x pack goes to 1.0.0, chart and data-table straight from 0.2 (their 0.3.0 was never
    released); the library pack chord-shapes too, and guitar-player, at 1.9.0 already, to 1.10.0, once a library
    pack's version is its author's rather than its library's (CMD-718). Every import of a pack in the repository moves from
    `@0` to `@1`; a reader's document importing `@0` keeps the 0.x versions until its import changes. From then on each
    pack's version follows its own changes, a breaking one a new major. **The packs wait for CompMD 1.1.0** (decided
    2026-12-14, CMD-720): `release-packs` checks each pack with the latest `@compmd/pack` on npm, and 1.0.0's still
    asks a library pack for its library's version, so the spec's 1.1 (CMD-718's companion change) and CompMD 1.1.0,
    implementing it, go first.
12. **A pack names the spec version it is written for:** `"compmd": { "spec": "1.0" }`, `MAJOR.MINOR`, in its
    `package.json`, a library pack's too; read as `1.0` when it has none, so every pack published before stays valid.
    A host loads a pack of its major and a minor it implements; one of a later minor with a warning naming the version
    it needs; none of another major, with an error. `create-pack` writes it, `release-packs` checks it, the pack
    index shows it. A spec change for 1.0, with its changelog entry and conformance cases.
13. **What 1.0 promises** is written in a design of its own, [what 1.0 promises](compatibility.md): what 1.x keeps for documents, packs and
    hosts, the stable surface (8), a pack's spec version (12), and support:
    - the latest release is the supported one, best effort, with no backports and no support period;
    - what a major version will remove is deprecated in a minor first (`@deprecated`, `#[deprecated]`, a warning in
      the spec);
    - the spec's released versions stay published (`/spec/1.0/` after 1.1 and 2.0);
    - `SECURITY.md` says so, and how to report a vulnerability privately.
14. **The designs are settled or put off:** each design still *proposed* is settled with the maintainer or marked as
    later, and `docs/README.md`'s labels are brought up to date.
15. **One release checklist** (step 10) runs every check before the cut.
16. **The due date stays 2026-12-14.** The steps are ordered so what the release needs comes first; a step that would
    miss the date is said as soon as it shows.

## Terms

- **The cut:** `cargo make spec-revision --release`, which turns the spec's `1.0-draft.N` into `1.0`, tags it
  `spec-v1.0`, and makes `/spec/` the release and `/spec/draft/` the draft on the website.
- **The stable surface:** decision 8.
- **A minor version only adds** (spec §1): a document, pack or host written for 1.0 keeps working in every 1.x.

## Where it stands (2026-12-12)

- **The spec** is at `1.0-draft.33`, nothing under `### Unreleased`. The cut refuses to run without an entry there,
  and rewrites only the documents' header lines. §13.1's table runs its "remote data" and "interactive inputs" rows
  together on one line.
- **Conformance:** 331 cases; every diagnostic code has one but W133 (the renderer's, tested there). 6 of the spec's
  examples are cases, and no runner reports what isn't covered, as §13.2 asks.
- **The packages and crates:** 12 npm packages and 8 crates at 0.20.0, `compmd-markdown` at 0.3.0. Every crate's
  description says "In development". The processor has about 30 public modules; `compmd-macros` is public; no type is
  `#[non_exhaustive]`; nothing is deprecated. The sandbox protocol is at version 8, each bump so far a breaking minor.
- **The packs:** 38, each versioned on its own; none says which version it needs, and `release-packs` only checks that
  the latest CompMD on npm processes it.
- **The designs:** 15 still say *proposed* in [the designs' list](README.md), some only stale.
- **Stale docs:** the language server crate's README says it isn't on crates.io; the Tauri README's install snippet
  says 0.7.0; the Developer's Guide says it is written for 0.7.0; the grammars' CI tests against CompMD 0.11.0;
  [releases](releases.md) step 2 and its "both package.json files" are out of date. The website says "draft" in about
  eight places.

## Steps

Each step is a task in the sprint, its checklist in the task. The existing tasks in the sprint stay as they are:
CMD-682, CMD-397, CMD-461 and CMD-6 (decision 10), CMD-406, CMD-686, CMD-687, CMD-689, CMD-690 and CMD-691.

1. **The spec for 1.0** (decisions 1, 2, 3, 12): §17 says record keys may come in a minor version; §8.2 without the
   cel-go clause, with a sentence or a conformance case for each extension's edge it leaves to cel-go today; §17's
   CLDR sentence; a pack's `compmd.spec` in the companion and the spec's loading of packs, with its diagnostics; the
   §13.1 table fixed. Each with its changelog entry under `### Unreleased` and its conformance cases.
2. **A pack's spec version, built** (decision 12): the processor and `@compmd/registry` read it and report its
   diagnostics; `create-pack` writes it; `release-packs` checks it; the index builder shows it. After step 1.
3. **The cut's text** (decision 5): `spec-revision --release` also changes the "(draft)" titles, the working-draft
   sentence and the changelog's heading and intro; tested.
4. **Conformance coverage** (decision 4): the runner reports the codes, sections and spec examples without a case,
   and fails while one is missing; the missing example cases written.
5. **The stable surface** (decision 8): `compmd-macros` `#[doc(hidden)]`; `#[non_exhaustive]` on the public enums and
   structs that may grow; each crate's docs and each package's README name its stable entry points. After CMD-461 and
   CMD-6.
6. **The promises** (decisions 9, 13): `docs/compatibility.md`; the protocol rule in `docs/sandbox-protocol.md`;
   `SECURITY.md`.
7. **The designs** (decision 14): each of the 15 *proposed* designs, its open points brought to the maintainer one
   by one, then settled or marked later; the labels in [the designs' list](README.md) brought up to date.
8. **The wording and the stale docs** (decision 5): draft and in-development wording out of every place named; the
   language server crate's README (it is on crates.io), the Tauri README's install snippet, the Developer's Guide's
   version, the grammars' CI's CompMD version, [releases](releases.md) step 2 and its "both package.json files"; the
   GitHub repositories' descriptions, with the maintainer's go.
9. **`compmd-markdown` 1.0.0** (decision 7): released from the fork, before CompMD's release, which depends on it.
10. **The release checklist and CompMD 1.0.0** (decision 15): the conformance report clean, the guides' tests, `cargo
    make ci`, `cargo make site`, the editors' versions, the wording search, `SECURITY.md`; then the version commit
    (1.0.0 everywhere, each README's 1.0.0 line), the cut, `v1.0.0`, as [RELEASING.md](../RELEASING.md) says.
11. **The packs on 1.0.0** (decision 11): every pack's next version, with `compmd.spec`, built and tested on 1.0.0,
    released in one batch after step 10.
12. **The VS Code extension** with 1.0.0's language server, after step 10.
13. **The media type** (decision 6): the registration's text drafted ([the registration](iana-registration.md)), submitted by the maintainer, after step 10.

The order for the date: steps 1, 2, 3, 5, 6, 8, 9 and 10 are the release; 4 and 7 run beside them and are checked in
10; 11, 12 and 13 follow it.
