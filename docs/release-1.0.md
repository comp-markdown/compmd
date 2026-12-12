# Release 1.0.0

Status: proposed (2026-12-12), its open issues to settle with the maintainer (CMD-638). Due 2026-12-14, the sprint
*Release 1.0.0*.

Version 1.0 of the spec and 1.0.0 of the packages and crates: what is left before it, what it promises, and the steps.
[Releases](releases.md) already decides the rest: the implementation is `0.x` until the spec's version 1 and becomes
`1.0.0` with it, a breaking change needing a new major version from then on (decision 3); one version for every
package and crate, checked by the release workflow (decision 2); each pack versioned on its own (decision 8).

## Terms

- **The cut:** `cargo make spec-revision --release`, which turns the spec's `1.0-draft.N` into `1.0`, tags it
  `spec-v1.0`, and makes `/spec/` the release and `/spec/draft/` the draft on the website.
- **The stable surface:** what 1.0.0 promises not to break in 1.x: for an npm package, the entry points its
  `package.json` `exports` names and the types they export; for a crate, the items its documentation shows.
- **A minor version only adds** (spec §1): a 1.x document, pack or host written for 1.0 keeps working.

## Open issues

Each with what was found and the recommendation. None is decided yet.

### The spec

The spec is at `1.0-draft.33` (2026-12-11), with nothing under `### Unreleased`. The cut refuses to run without an
entry there, and rewrites only the documents' header lines: the "(draft)" titles (`spec/compmd-spec-v1.md`,
`spec/compmd-registry-v1.md`), "This is a working draft", and the changelog's `## Version 1 (draft)` and intro stay.

1. **Record keys** (§17, the only unchecked item): in an `each`, a component's state follows the position, not the
   record, so it moves when records are inserted; the spec says "to decide when a host needs it". *Recommended:*
   defer to a minor version, which may add them, and say so in §17.
2. **Pinned dependencies:** §8.2's CEL extensions behave as cel-go's "at the release a revision of this spec names",
   but none is named; §17's locale data is "an unpinned recent CLDR". *Recommended:* name the cel-go release and the
   CLDR version in 1.0.
3. **Conformance:** 331 cases, and every diagnostic code has one but W133 (the renderer's, tested there). §13.2 says
   every example in the spec is also a case (6 are), and that a runner reports what is not covered (none does).
   *Recommended:* a coverage report in the runner (codes, sections, the spec's examples), and the missing example
   cases, before 1.0.
4. **The cut's text:** *recommended:* the tool also changes the "(draft)" titles, the working-draft sentence and the
   changelog's heading and intro, so a release is one command.
5. **The media type:** §1 registers `compmd` in IANA's Markdown Variants registry (RFC 7764) "when version 1 is
   published". *Recommended:* a step after the release.

Also: §13.1's table runs its "remote data" and "interactive inputs" rows together on one line; fixed with the cut.

### The packages and crates

12 npm packages and 8 crates, all at 0.20.0, in lockstep; `compmd-markdown`, the parser's fork, keeps its own version
(0.3.0). Every crate's description says "In development"; nothing says what is stable. The processor has about 30
public modules; `compmd-macros` is for the processor's use only but public; no type is `#[non_exhaustive]`; nothing
is deprecated.

6. **The stable surface:** every published export and public item, or a named surface with the rest marked internal?
   *Recommended:* named: the packages' `exports` entry points and each crate's documented entry points;
   `compmd-macros` hidden from the docs; `#[non_exhaustive]` on public enums and structs that may grow; "In
   development" taken out of the descriptions and READMEs.
7. **The sandbox protocol after 1.0:** its version (8) is its own number, each bump so far a breaking minor of the
   packages. *Recommended:* a rule in [the sandbox protocol](sandbox-protocol.md): a new protocol version is a new
   major version of the packages, unless frames accept the version before it too.
8. **The breaking changes in the sprint:** the frame protocol's version 9 (CMD-682), a verified release for the host's
   store (CMD-397), descriptive names (CMD-461), unused exports removed (CMD-6). *Recommended:* all before 1.0, since
   each would cost a major version after.

### The packs

38 packs, each versioned on its own. No pack says which CompMD or spec version it needs: `release-packs` only checks
that the latest CompMD on npm processes it.

9. **Their versions at 1.0:** *recommended:* each keeps its own (decision 8).
10. **Checked against 1.0.0:** *recommended:* one release task after CompMD's, re-releasing every pack built and tested
    on 1.0.0.
11. **A pack naming the spec version it needs:** *recommended:* later, in a minor version of the spec, which may add
    it.

### What 1.0 promises

12. **A page of promises:** *recommended:* a design here saying concretely what 1.x keeps: a 1.0 document processes
    the same in every 1.x; a pack written for 1.0 keeps working; a host on 1.0 loads any 1.x frame, or knows it can't.

### The checks before it goes out

Six designs still say *proposed*, some only stale (H1 of [hosting](hosting.md) is settled and built); the
[language server](language-server.md) has Q6 and Q8 open, [music playback](music-playback.md),
[no-code components](no-code-components.md) and [npm packages](npm-packages.md) open points. The website says
"draft" in about eight places (the spec page, the landing page, the spec's PDF name). Stale docs: the language
server crate's README says it isn't on crates.io; the Tauri README's install snippet says 0.7.0; the Developer's
Guide says it is written for 0.7.0; the grammars' CI tests against CompMD 0.11.0; [releases](releases.md) steps 2 and
the "both package.json files" line are out of date.

13. **The designs:** *recommended:* each *proposed* design settled or marked as later, and `docs/README.md`'s labels
    brought up to date.
14. **The release checklist:** *recommended:* one task: the conformance report, the guides' tests, the site check, the
    editors' versions, the stale docs and the website's wording.

### The due date

2026-12-14 is tight. The least that keeps the promise: 2, 4, 6, 8, 12, 13 and 14. The conformance suite (3) is the
largest piece, and the packs' re-release (10) can follow CompMD's.

## Steps

Written once the open issues are settled: the tasks, each with its checklist, in the sprint.
