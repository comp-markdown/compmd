# RustWeek 2027: the talk proposal

- **Status:** Draft (2026-12-07), for the maintainer to rewrite in their own words and submit ([Promoting CompMD](../promotion.md), step 14 and decision 5).
- **Where:** [RustWeek 2027's call for speakers](https://sessionize.com/rustweek-2027), Utrecht, 24–29 May 2027; two days of talks in three tracks, about 30 talks picked.
- **Deadline:** 10 January 2027, 23:59 CET.

## The call, as read on 2026-12-07

- **Topics:** "We focus on Rust, but adjacent topics could be interesting as well. You can assume that most attendees are familiar with the language, and in-depth technical talks are very welcome. We also encourage you to consider how to make your talk accessible to people who are newer to Rust."
- **Formats and limits:** not published. The form is behind a Sessionize sign-in, so its fields and lengths are read when submitting; the draft below keeps the abstract short and puts the detail in the outline.
- **Not stated:** rules on promoting a project, on AI-assisted writing, on first-time speakers, or on talks given elsewhere. Workshops are proposed by e-mail, apart from the call. Speakers attend free; travel support isn't mentioned. Questions go to rustweek@rustnl.org.

## Decisions

1. **The talk is about building it in Rust, not about CompMD.** RustWeek's audience knows Rust; what they take home is how one Rust core serves a CLI, a language server, five editors and a browser page. CompMD is the example, named once and shown, never pitched.
2. **One thread: one parser, many hosts.** The processor runs natively in the language server and as WebAssembly in the page; every editor sees the same diagnostics as the site. Each part of the talk is a place that thread had to hold.
3. **Concrete problems with their fixes,** each one a slide's code: a fork of markdown-rs extended with new block and inline syntax; an expression language (CEL) evaluated safely; incremental reprocessing as the writer types over `lsp-server`; one crate compiled to WebAssembly with `wasm-bindgen`; tree-sitter grammars built for editors that clang 19 compiles to WebAssembly.
4. **30 minutes, an in-depth talk,** with a two-minute opening that someone newer to Rust can follow.

## The proposal (draft)

**Title:** One parser, five editors and a browser: a Markdown language in Rust

**Abstract.** Markdown with components is usually a JavaScript story. CompMD, Markdown with components, data and layout that still reads as plain text, is built the other way round: one Rust core parses, validates and expands a document, and the same code runs in a language server for Neovim, Emacs, Helix, VS Code and Zed, and as WebAssembly in the browser that renders the page. This talk follows that core through its hosts: extending markdown-rs with new syntax without losing CommonMark, evaluating a sandboxed expression language, reprocessing a document on every keystroke, compiling the same crates to WebAssembly, and keeping tree-sitter grammars, a TextMate grammar and the processor in agreement. You'll leave with patterns for building a language toolchain in Rust that runs everywhere a text is written or read.

**Outline (30 minutes).**

1. *(2 min)* A document as text and as a page; why one implementation matters: the editor, the site and the CLI must agree on every diagnostic.
2. *(6 min)* Extending a parser you don't own: a fork of markdown-rs with containers, leaves and inline components; staying a CommonMark and GFM parser, checked by a conformance set; what upstreaming the fixes taught.
3. *(5 min)* Expressions: CEL in the processor, typed against a document's data, with no I/O and a budget of 100,000 steps, so a document can't run away with the reader's machine.
4. *(6 min)* The language server: `lsp-server`, a document processed as the writer types, positions negotiated with each editor (UTF-32, UTF-8 or LSP's default UTF-16) against the processor's code points, and a preview served from the same binary with its sandbox embedded.
5. *(5 min)* The same crates in the browser: `wasm-bindgen`, one typed call from text to tree, and what had to change for the code to run in both.
6. *(4 min)* Grammars beside the parser: tree-sitter for the editors, built so clang 19 compiles them to WebAssembly; keeping three grammars and one parser in step with shared tests.
7. *(2 min)* What we'd do again, and what we wouldn't.

**What the audience takes home.**

- How to extend a third-party parser and keep it conformant.
- How to share one core between a native language server and WebAssembly.
- How to evaluate user-written expressions safely in Rust.

**Audience level:** intermediate; the opening is for anyone who writes Markdown.

## Before submitting

- [ ] The maintainer rewrites the abstract and outline in their own words.
- [ ] The form's fields and limits checked after signing in to Sessionize; the abstract cut to fit.
- [ ] The speaker's bio, written by the maintainer.
- [ ] Submitted by 10 January 2027.
