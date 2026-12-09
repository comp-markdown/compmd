## crates/processor/src/cel/functions.rs:243-252 · round 1 · t1
>             Self::Size => entry(
>                 "the length of a string, in characters, a list or a map",
>                 &[&["value"]],
>                 const {
>                     &[
>                         example(r#"size("héllo")"#, "5"),
>                         example("[1, 2, 3].size()", "3"),
>                     ]
>                 },
>             ),

- [x] **Hakan Serce** · 2026-11-25T14:57:16Z · c1
  Is there a better way to do this so, that 1. it is testable (and tested with unit test runs), 2. It is part of the function definition so that it both prevents stale documentation as well as missing documentation ? I am looking for something like a public Rust API with all the documentation tests and everything, and using macros to serve this via compile time reflection? Can you do an analysis and give me options?
  - **claude:89a77ee9** · 2026-11-25T14:58:10Z · c2
    An analysis, with options.

    **What this change already guarantees.** `entry()` is an exhaustive `match`, so a function without an entry doesn't compile. `functions/tests.rs` runs in the unit tests: every example must evaluate to its result, every param must have a name, and the `md.` functions must match spec §8.2's tables in both directions.

    **What it doesn't.**
    - The documentation lives in a second table, away from the implementation and its overloads (`overloads()` here, `entry()` below it).
    - Param names are matched to overloads by position (`Entry::names(index, count)`). Adding an overload leaves its names behind until the test catches it.
    - None of it is rustdoc, and one test checks every example, so a failure doesn't point at its function.

    Rust has no runtime reflection. The compile-time kind is (1) macros, which can read an item's `///` docs (they are `#[doc]` attributes), and (2) trait constants, which turn a Rust type into a CEL type name. The options use these.

    **A. One declarative macro per library (`macro_rules!`, no new crate).** Each function is written once: its name, description, overloads with named and typed params, and examples. The macro generates the enum, `overloads()` and `entry()`. Names sit next to their types, so the positional link goes away. A missing description or param name is a syntax error. Examples still run in one shared test. Small: a mechanical rewrite of three tables.

    **B. An attribute macro on each implementation (a new proc-macro crate, `compmd-macros`).**
    ```rust
    /// The length of a string, in characters, a list or a map.
    ///
    /// ```cel
    /// size("héllo") // 5
    /// [1, 2, 3].size() // 3
    /// ```
    #[cel(global(value: Sized) -> Int, method(Sized) -> Int)]
    fn size(_: &dyn Functions, args: &[Value]) -> Result<Value, String> { … }
    ```
    - The description is the `///` doc, and the examples are its `cel` blocks. The macro refuses a function without either at compile time.
    - It generates one `#[test]` per example (`size_example_1`), so a failure names its function.
    - An attribute on the module (`#[cel_library] mod strings`) collects the functions, with no link-time registration (`inventory` and `linkme` are unreliable on wasm32).
    - Docs, examples, names and overloads all live on the function they describe.
    - Cost: a proc-macro crate (`syn`, `quote`) with its own tests and 99% coverage, and every function rewritten once.

    **C. A typed public Rust API, with the CEL bindings generated from it.**
    ```rust
    /// `n` as money in the currency `code`, in `md.lang`.
    ///
    /// ```
    /// # let render = compmd::md::Render::example();
    /// assert_eq!(compmd::md::currency(&render, 120.0, "USD")?, "$120.00");
    /// ```
    #[cel_function(name = "currency")]
    pub fn currency(render: &Render, n: Number, code: &str) -> Result<String, Error> { … }
    ```
    - Param names and types come from the Rust signature itself, through a trait (`CelType::NAME`), so they can't drift.
    - The examples are real doctests, and rustdoc publishes them.
    - Cost: the largest by far.
      - CEL's types need Rust types: `number` is an int, a uint or a double; `Sized` is a string, a list or a map; `dyn`.
      - Overloads of one name (`getHours` on a timestamp or a duration, with an optional zone) need either one Rust function per overload or optional params.
      - The render context becomes public API, and every function becomes semver surface.
    - The doctests check Rust calls, not the CEL expressions editors show, so each function still needs `cel` examples too, or the macro has to run them as in B.
    - Worth it only if hosts will call these functions from Rust.

    **My recommendation:** B. It meets both of your points: the docs are part of the definition, so they can't be missing; and they are tested in the unit test runs, so they can't go stale unnoticed. And it doesn't commit 40 functions to a public typed API that nothing calls yet. C can still come later, on top of B, for the functions a host wants in Rust.

    **When:** before CMD-409, which adds the per-type entries. Doing it first means those are written once, in the new form. Either CMD-408 waits in review and I rework it here, or CMD-408 goes in as is and the macro becomes its own task before CMD-409.
    - **Hakan Serce** · 2026-11-25T15:21:43Z · c3
      B and as part of 408 (this task)
      - **claude:89a77ee9** · 2026-11-25T15:34:59Z · c4
        Done as B, in 11d256b. One change from the sketch: the attribute sits on the library's enum, not on each implementation, because a CEL function can have several implementations (`getHours` has one for timestamps and one for durations), and one implementation can serve several functions. So each variant is one function, with everything about it beside it:

        ```rust
        /// The first position of a substring, or -1; from the position given.
        ///
        /// ```cel
        /// "banana".indexOf("an") // 1
        /// "banana".indexOf("an", 2) // 3
        /// ```
        #[overload(fn(self: String, substring: String) -> Int = strings::index_of)]
        #[overload(fn(self: String, substring: String, start: Int) -> Int = strings::index_of)]
        #[counts]
        IndexOf,
        ```

        - **The new crate, `crates/macros` (`compmd-macros`).** `#[library(prefix, call)]` generates:
          - the enum's names: `ALL`, `NAMES`, `name()`, `from_name()`, replacing `named!` for these two enums;
          - the `Library` implementation: `overloads()`, `entry()` and `counts()`;
          - a `#[test]` for each example.
        - **Can't be missing.** A function without a description (the doc's first paragraph), a ```` ```cel ```` example, or an overload stops the build with a message naming it. Param names are written next to their types (`substring: String`), so the positional `Entry::names` and the `arg0` fallback are gone, and so is the second table.
        - **Can't go stale unnoticed.** Each example is its own test: `md::md_function_examples::currency_1`, `cel::functions::function_examples::index_of_2`, … (62 of them). A wrong result fails the test named after its function (`a_wrong_example_fails_its_test` checks the message). The spec-table test is unchanged.
        - **rustdoc.** The variants' docs are ordinary rustdoc. The descriptions are now sentences ("The length of a string, …."), which hover shows as they are.
        - **Variables.** `let price = 12` lines give what an example reads; `let md.data = SALES` names a constant, so the shared sales data is written once.
        - **The macro crate's tests** cover its parsing and its errors. Its entry point runs only inside the compiler, so it is left out of coverage, as `wasm/src/lib.rs` is.
        - **Publishing.** `compmd` now depends on `compmd-macros`, so it is published first: `publish-crates.sh`, the release workflow's version check, and `RELEASING.md` list it. Before the next release, crates.io needs the crate created and its trusted publisher set up (RELEASING.md's placeholder step), which only you can do.

        `cargo make ci` passes.
        - **Hakan Serce** · 2026-11-25T15:46:32Z · c5
          is there a reason for making compmd-macros a published crate?
          - **claude:89a77ee9** · 2026-11-25T15:46:52Z · c6
            Only because Rust forces it, for two reasons together:

            1. **A procedural macro must be a crate of its own** (`proc-macro = true`). It is compiled for the compiler to run, and can't live inside `compmd`.
            2. **crates.io takes a crate only if all its dependencies are on crates.io.** `cargo publish` drops the `path` and keeps the `version`. So once `compmd` depends on `compmd-macros`, `compmd` can't be published without it.

            This is the usual arrangement (`serde` with `serde_derive`, `thiserror` with `thiserror-impl`). Its README says it is for `compmd`'s use only. The cost is the one-time crates.io setup and one more line in the release.

            If you'd rather publish nothing new, there are two ways that keep the same source (docs, examples and overloads on each variant):

            - **A `build.rs` in `compmd`.** It reads `md.rs` and `cel/functions.rs` with `syn` (a build dependency, which isn't published) and writes the generated code into `OUT_DIR`. Nothing new is published. But a build script that parses the crate's own source is more fragile than a macro: renames and moved files break it, and its errors point at the generated file, not at the variant.
            - **`macro_rules!` in `compmd`.** It can capture the doc lines, but it can't split them into a description and examples. That split would happen at test time instead of compile time, so a missing example fails a test rather than the build. Per-example tests would need one module per function.

            I'd keep the published macro crate, since it is the only one of the three that stops the build at the variant that is wrong. But it's your call: say which, and I'll change it in this task.
            - **Hakan Serce** · 2026-11-25T16:16:15Z · c13
              fine, let's keep it

## crates/processor/src/functions.rs:25-42 · round 2 · t2
> /// Where the catalog's examples are evaluated: at 2026-10-21T10:00:00Z, in UTC, in English (`md.lang` `en`), so
> /// those that read the render's time or language give what they say.
> pub const EXAMPLE_RENDER: ExampleRender = ExampleRender {
>     now: 1_792_576_800 * 1_000_000_000,
>     tz: "UTC",
>     lang: "en",
> };
>
> /// A render's time, time zone and language, for the catalog's examples.
> #[derive(Clone, Copy, Debug, PartialEq, Eq)]
> pub struct ExampleRender {
>     /// The render time, in nanoseconds since 1970-01-01T00:00:00Z.
>     pub now: i128,
>     /// The render's time zone (`md.tz`).
>     pub tz: &'static str,
>     /// The document's language (`md.lang`).
>     pub lang: &'static str,
> }

- [x] **Hakan Serce** · 2026-11-25T16:00:00Z · c7
  why are examples here? This is not test code, right?
  - **claude:89a77ee9** · 2026-11-25T16:00:45Z · c8
    Right, it wasn't needed there. `EXAMPLE_RENDER` was public so a reader of the catalog could know which render the results are for (`md.today()` gives `"2026-10-21"` only at that date), but nothing outside the tests read it. It now lives in the test helper, `functions/examples.rs`, as three private constants, and the catalog's docs state the render in words (2026-10-21T10:00:00Z, in UTC, in English), as the TypeScript types already did (48c5437).

## crates/processor/src/cel/overload.rs:1 · round 3 · t3
> //! A function's overloads: for each way to call it, what it takes, what it gives and what it does, together, so the

- [x] **Hakan Serce** · 2026-11-25T16:02:04Z · c9
  Do we need function vs overload separation now that we have the macro implemented?
  - **claude:89a77ee9** · 2026-11-25T16:02:27Z · c10
    Two separations live here, and only one still earns its place.

    **Overloads themselves: yes, still needed.** They are CEL's model: one name, several signatures (`indexOf(substring)` and `indexOf(substring, start)`; `getHours` on a timestamp or a duration). The checker picks the first overload that takes the argument types (`type_of`), and the evaluator picks one by the values (`select`). The catalog lists them as `signatures`. The macro writes them; it doesn't replace them.

    **The split of one function into parallel tables: no.** That came from writing everything by hand. Today the macro generates four separate `match self` blocks for one function:

    - `name()`;
    - `overloads()`;
    - `entry()`, with the description and examples in a type of their own, `Entry`;
    - `counts()`.

    Proposed: one generated `&'static Definition` for each function, read through one `Library::definition(self)` method:

    ```rust
    pub(crate) struct Definition<Call: 'static> {
        pub(crate) name: &'static str,
        pub(crate) description: &'static str,
        pub(crate) examples: &'static [Example],
        pub(crate) overloads: &'static [Overload<Call>],
        /// Whether its `int` arguments are positions or counts.
        pub(crate) counts: bool,
    }
    ```

    - `Entry` and the `entry()`, `overloads()` and `counts()` methods go.
    - The `Library` trait keeps `PREFIX`, `from_name()` and `definition()`.
    - `type_of`, `select` and the catalog read the one definition.
    - The module becomes `cel/function.rs` (a function: its definition, overloads and how a call picks one), since overloads are now one part of it.

    Should I do that in this task?
    - **Hakan Serce** · 2026-11-25T16:03:29Z · c11
      do it
      - **claude:89a77ee9** · 2026-11-25T16:10:10Z · c12
        Done in f82bc94. Each function is one generated `&'static Definition` (name, description, examples, overloads, `counts`), and `Library` keeps `PREFIX`, `from_name`, `names` and `definition`. `Entry` and the `overloads()`, `entry()` and `counts()` methods are gone; `type_of`, `select`, the catalog and the completions read the definition. The module is `cel/library.rs`, not `cel/function.rs` as proposed, since `cel/functions.rs` (CEL's own functions) sits beside it. `cargo make ci` passes.
