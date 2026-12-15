# CompMD

Component Markdown: a Markdown flavor with components, containers, slots and layout, readable in any plain Markdown renderer. This repository holds the spec, its processor (Rust), the renderer, the sandbox, the host and registry packages, packs, the guides and the website. The [README](README.md) lists every folder.

## Where things are

- `spec/`: the spec (`compmd-spec-v1.md`) and its companion (`compmd-registry-v1.md`, with the pack index's JSON Schemas in `schemas/index-v1/`). `spec/CHANGELOG.md` records every change to them, under `### Unreleased` until a revision is cut (`cargo make spec-revision`, [docs/releases.md](docs/releases.md)).
- `docs/README.md`: the design documents, each leading with its status and decisions. Read the designs a change touches before changing code.
- `docs/code/`: how code is written here: [Rust](docs/code/rust.md), [Svelte](docs/code/svelte.md), [Playwright](docs/code/playwright.md).
- `conformance/`: the test cases any implementation runs (spec §13.2).
- `guides/`: the Author's Guide and the Developer's Guide; their examples are tested.
- `crates/`: the Rust crates; `npm-packages/`: the npm packages (`wasm/` and `host-js/` are a crate as well); `compmd-packs/`: CompMD's own packs; `tools/`: the repository's own tools.
- `crates/markdown-rs/`: a git submodule, the fork `comp-markdown/markdown-rs` (branch `compmd`), the processor's parser.
- `grammars/compmd-grammars/`: a git submodule, `comp-markdown/compmd-grammars`: the editors' tree-sitter and TextMate grammars and what they share. Push it before a commit here that points to it.
- `compmd-index/`: a git submodule, `comp-markdown/index`: the pack index's listing and builder ([docs/pack-index.md](docs/pack-index.md)). Push it before a commit here that points to it.
- `.agentic-task-manager/`: the task list and the code reviews (atm). It is public, like the rest of the repository.

## The spec comes first

- **Code does what the spec says.** When the spec has a gap or the code needs something it doesn't say, change the spec (with its changelog entry and conformance cases), never work around it in code.
- **CompMD is a format of its own** and doesn't depend on any application. Nothing here names or assumes one; examples are what people write: newsletters, posts, notes, with CompMD's own parts shown off.
- Spec changes and every push need the maintainer's go.

## Commands

- `cargo make ci`: every check CI runs: fmt, the type names (`cargo make type-names`, ast-grep's rules in `rules/`), clippy (warnings are errors), coverage (99% of lines), doctests, API docs, the WebAssembly build, cargo-deny, the TypeScript packages and the scripts.
- While developing: `cargo fmt --all`, then `cargo make dev` (clippy, the unit tests and their line coverage); for the packages, `pnpm --dir <package> lint` and `pnpm --dir <package> test`.
- The unit tests alone: `cargo make unit-rust` (every crate's, through cargo-nextest) and `pnpm test:unit` (every package's and pack's, in one Vitest run from the root). Tests of real resources (builds, processes, file watching, real waits) are in `*.integration.test.ts` files beside the code, which only each package's own `pnpm test` runs.
- `cargo make site`: the website's build and check. Not part of `ci`: run it after a change to the website, the guides or the spec.
- Linux is checked on CI only, never locally before a push. `cargo make linux …` (a container like CI's runner) is for a failure on CI that its log doesn't explain.
- `cargo make tauri-check`: the Tauri plugin and its example app.

## How to work

- **Never assume.** If a requirement, a design point or a behaviour is not settled in the spec or the designs, ask before acting. Settle open design points in conversation, then write them into the design.
- **Decisions first** in designs and plans: the decisions at the top, new terms defined concretely, then the rest. Test a spec proposal on real example documents and list its gaps up front.
- **Verify before claiming.** Run the tests and checks; report failures as they are.
- **A CI failure is a bug when it first shows,** even one that doesn't come back: it gets a task before the work moves on, with diagnostics added when its cause isn't known. A flaky test blocks a release.
- **A second failure stops the work.** When a second failure (a test, a check, a CI or release run) shows in the same piece of work, stop fixing: analyse the failures together, with their evidence, and tell the maintainer before another fix. A fix names the evidence that shows its cause; a fix for a cause not yet shown (a longer timeout, a retry, a rerun) isn't one.
- **The machine is shared:** nothing heavy (load, stress runs, long parallel jobs) runs on it without the maintainer's go; load runs in the CPU-capped container.
- **Stay in scope.** Do what the task asks.
- **Docs:** plain wording, one edit per change.
- **Git:** commit only when asked, never push unless asked, no `Co-Authored-By`, `Claude-Session` or other AI attribution lines in commit messages. Push the `markdown-rs` fork before a commit here that points to it.

## Tasks and reviews

Tasks and code reviews go through atm, the agentic task manager (`atm docs` lists its reference for agents). Never edit `.agentic-task-manager/` by hand.

- A task is committed, then reviewed as an atm code review (`atm review create --task <key> --range <base>..HEAD`), and done once the review is approved.
- **A review's summary names the rules that apply to the change, and how it follows each:** the rules of `docs/code/` for the code it changes (a browser test, the [Playwright guide](docs/code/playwright.md)'s), and those of this file (a raised timeout, a skipped test, a loosened tolerance). A rule it doesn't follow is said, with why, for the maintainer to decide.
- A task whose scope isn't finished (only a design, follow-ups missing) is blocked, not in review.
- A task that adds a pack or changes a pack's version is done once its review is approved. Its release to npm is a task of its own, one for each batch of versions: the first pack task with a new version creates it, or adds itself to the open one as a dependency ([RELEASING.md](RELEASING.md), *The release task*). Nothing waits blocked on a release.
- The same for CompMD (the npm packages and the crates), the grammars and the VS Code extension: a task that changes what one of them ships creates its release task, or adds itself to the open one as a dependency. `cargo make release-status` lists what waits for each release; run it when a sprint closes.
- Blocked is for a decision only: a question the maintainer must answer before the work can go on.
- Task text, notes and review comments are public: write them as the rest of the repository is written.

## Code quality

Every change leaves the code better than it found it.

- **Simple and elegant.** KISS, DRY, YAGNI. When there is a simpler, clearer or more maintainable way to write something, use it.
- **SOLID**, especially open-closed: extend behaviour through new types and trait implementations rather than editing working code paths.
- **One concept per module:** each public type and each concern in a file of its own from the first commit.
- **Types are concrete nouns:** each struct, class, interface and type alias is named for what its data is (a domain thing or an artifact), never for what happened to it. Not `Seen`, `Parsed`, `Validated`, `Found`, `Counted`; but `VisitedSet`, `Ast`, `VerifiedPayload`, `SearchMatch`, `DownloadReport`.
  - **No wrapper named for a state:** a flag or status is never a struct named after an adjective (`struct Ran(bool)`). Use `Result`, `Option` or a domain enum (`enum TaskOutcome { Completed, Skipped }`).
  - **The one exception is a typestate:** a past participle may name a state used only as a type parameter, a zero-sized marker or the state's own data (`Processor<Expanded>`, Rust's typestate pattern), never a type that is handed around or returned on its own.
  - **No doc comment that restates the name** (`/// A seen item.` on `Seen`): a type's comment says its invariants, its lifecycle or what isn't obvious.
  - `cargo make type-names` checks this (part of `dev` and `ci`). A typestate, or a published name kept as a deprecated alias until the next major version, has an `ast-grep-ignore: <rule>` comment on the line above it, after a plain `//` line saying why (right after a `///` doc comment, ast-grep doesn't see it).
- **Code documents itself.** Clear names and small functions instead of comments. Comment only what the code can't say (a non-obvious reason or constraint). Tests show how the code is meant to be used.
- **Public APIs get high-quality docs:** what it does, its arguments, errors and an example where useful (`///` in Rust, TSDoc in TypeScript).
- **Idiomatic code**, with the rules in `docs/code/`.

## Testing

- **Unit tests** next to the code; property tests for algebraic code.
- **Conformance cases** for every construct and every diagnostic code the spec defines.
- **Browser tests** for what runs in a page, in Chrome and WebKit.
- Test files stay readable. In TypeScript, tests are in `foo.test.ts` next to `foo.ts`, and a test file that grows large is split, one file per capability. About 400 lines is a guideline, not a threshold.

Rust crates keep at least 99% line coverage. A change is done when its tests pass and `cargo make ci` is green.
