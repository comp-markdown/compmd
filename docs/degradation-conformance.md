# The degradation contract's conformance check

**Status: approved (2026-12-13), built.** CMD-711: how the conformance set checks spec §14, the degradation contract, against
the CommonMark and GFM reference renderers that §14 names. Until now no case names §14, and the coverage test fails on
it.

## Decisions

1. **The references are the reference renderers, run as programs.** CommonMark's is
   [cmark](https://github.com/commonmark/cmark) 0.31.2, which implements CommonMark 0.31, the version the spec names.
   GFM's is [cmark-gfm](https://github.com/github/cmark-gfm) 0.29.0.gfm.14, its latest release, run with GitHub's
   extensions (`-e table -e strikethrough -e autolink -e tagfilter -e tasklist`). Neither is linked into the
   processor or a test: each is a program the check runs on a file.
2. **Each is built from its upstream release, the way the project builds it.** `cargo make reference-renderers`
   downloads each release's source archive from GitHub, checks it against the SHA-256 pinned beside its version,
   builds it with CMake and installs it in `target/reference-renderers/`. A distro's package isn't used: Ubuntu
   ships cmark 0.30.2, which implements CommonMark 0.30, and its versions move with the distro. The step is the only
   one that needs a network; it does nothing when the pinned versions are already built.
3. **The check: every document of the set renders.** An integration test of the processor
   (`crates/processor/tests/reference_renderers.rs`) gives every `.comp.md` file under `conformance/` to both
   renderers. Each must exit with 0, write nothing on its error stream, and write HTML holding text for a document
   that holds any. A renderer that isn't built fails the test with the command that builds it: the test never skips.
   **Both run with `--unsafe`** (decided 2026-12-13, CMD-714), so raw HTML passes through, as most renderers authors
   use keep it; in cmark's default safe mode an HTML block is `<!-- raw HTML omitted -->`, and the text of a case
   such as `component-line-in-html-W116` wouldn't show. **A document CommonMark itself renders empty** (a link
   reference definition alone) is listed in `tools/reference-renderers/empty-renderings.json` with its reason; the
   test fails on an entry without a reason, one naming no document, and one a renderer shows text for.
4. **The cases that name §14 are `conformance/degradation/`**, one case for each row of §14's table: a container's
   opener, body, slot line and closer, a leaf with its fallback, an inline component, an interpolation, a definition
   fence, a rendered code block, and frontmatter. Each is an ordinary case (`case.json` naming `14`,
   `input.comp.md`, `parse.json`), so every runner runs it, and the check above renders it as it renders the rest.
5. **`cargo make ci` builds the renderers first.** The `integration` task depends on `reference-renderers`, so CI and
   a developer's `cargo make ci` run the check with no other step. CI's runner (Ubuntu 24.04) has CMake; a developer
   needs CMake and a C compiler once. A cache of `target/reference-renderers/` in the CI workflow would save the
   build (about half a minute) and is left for later.
6. **§13.2 gains one rule** (a spec change, with its changelog entry): every case's documents are also rendered by
   the CommonMark and GFM reference renderers, and each renders without failing (section 14).

## The gaps, up front

- **The check doesn't compare renderings.** cmark and cmark-gfm accept any input, so the check fails on a crash, a
  hang or an empty rendering, not on a rendering that hides author content. Expected renderings (a `plain.html` for
  each renderer, per case) would check §14's rules 1 to 5 one by one; they aren't part of this design, and can be
  added to `degradation/` cases later without changing the rest.
- **The references are C programs a developer builds.** That needs CMake and a C compiler, and a network the first
  time. A developer without CMake can't run `cargo make ci` until they install it.
- **§14's rule 4 (readable fallback text) is checked by stage 1, not by the renderers:** the parse tree of each
  `degradation/` case holds the fallback the plain rendering shows.

## How the check runs

```
cargo make reference-renderers
  └─ for cmark 0.31.2 and cmark-gfm 0.29.0.gfm.14:
       already in target/reference-renderers/<name>-<version>/ → nothing
       else download the release archive, check its SHA-256, cmake, build, install there
cargo make integration
  └─ reference_renderers.rs: for each conformance/**/*.comp.md
       cmark <file>                          → exit 0, no stderr, text in its HTML
       cmark-gfm -e table … -e tasklist <file> → the same
```

The test names each failing file and renderer, and what it wrote on its error stream.

## Considered and not chosen

- **markdown-rs in its plain modes** (the processor parser's own fork, with CompMD turned off): no download, but not
  the references §14 names, and not independent of the parser it would check.
- **comrak**, a Rust port of cmark-gfm: a dependency of the test, and a port rather than the reference.
- **Ubuntu's `cmark` and `cmark-gfm` packages:** one `apt-get install` on CI, but cmark 0.30.2 implements CommonMark
  0.30, not the 0.31 the spec names, and macOS developers would install other versions.
