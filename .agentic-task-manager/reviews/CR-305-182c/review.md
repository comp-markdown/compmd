+++
id = "01a23ad5-c0ff-7058-9dcd-b27601eb182c"
number = 305
title = "CompMD’s TextMate grammar in every Shiki: sandbox, spec page, blog and guides"
status = "approved"
tasks = ["CMD-31"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T07:36:56Z
updated = 2026-12-03T08:02:40Z
+++

CompMD's TextMate grammar, `@compmd/textmate` 0.3.0 from npm, now highlights everywhere CompMD is shown as code, replacing the hand-written injection and its two-Shiki workaround.

- `npm-packages/sandbox/src/highlight/grammar.ts` (`@compmd/sandbox/grammar`):
  - `COMPMD`: the grammar as Shiki's language `compmd`, embedding Markdown, YAML, TOML and JSON;
  - `githubThemes()`: GitHub's two themes with one added rule, so an interpolation keeps its constant colour (`#005CC5`/`#79B8FF`); GitHub's themes leave the grammar's `variable.other` scope uncoloured;
  - `asWritten()`: a `compmd` block with a `---` line past its first, and no frontmatter, is a definition, read inside a fence whose two lines are dropped, so its signature shows as YAML.
- The sandbox's highlighter: one Shiki, `compmd` loaded as any language (with what it embeds). Both page modes, the playground and the Developer Tools get it. The README describes it.
- The spec page (`website/build/highlight.ts`) and `@compmd/blog` (posts, the guides' pages, the books) use the same language and themes.
- `website/vitest.config.ts`: Vite handles the sandbox's JSON import in the site's tests; vitest's runner dropped the import attribute otherwise.
- Budget: a post's limit is 110 KB gzipped (your decision): `/blog/first-packs/` grew by 0.6 KB of coloured spans to 100.6 KB. `check.ts` and `website/docs/design.md` say so.
- `pnpm-workspace.yaml`: pnpm added `@compmd/textmate@0.3.0` to `minimumReleaseAgeExclude`, since it is hours old. It's our own package.
- Checked: the sandbox's 732 tests (Chrome and WebKit), the site's and the blog's highlight and build tests, lint for all three, and `cargo make site`.
