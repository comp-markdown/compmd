# Pure expressions

**Status: built (CMD-471; approved in CR-207, IANA zones settled as proposed: offsets only).** How the processor offers a host the pure expressions of spec §8.2: an expression of the host's own, such as a value type's `read`, `show` and `check` (`docs/typed-values-in-cel.md`, decision 7), compiled once and evaluated for each value, with nothing of a render.

## Decisions

1. **One type, `compmd::cel::Pure`**, in `src/cel/pure.rs`: `Pure::compile(source, &scope)` parses the expression, checks it against the variables' types and refuses what isn't pure; `pure.result_type()` is the type it gives; `pure.evaluate(&values)` evaluates it within [`BUDGET`](../src/cel/eval.rs) steps, as a document's expression is. A `Pure` is immutable and evaluated as often as the host likes; its patterns are compiled with it (spec §8.2).
2. **What isn't pure is refused when compiled, at its column, as F024** (an `Error::Type`):
   - **`md`**, in any read (`md.doc`, `md.lang`, `md.tz`): "a pure expression reads only its own variables, not `md`". A scope that names a variable `md` is refused too.
   - **An `md.` function that reads the render or the locale**: `md.now`, `md.today`, `md.dateOf`, `md.startOf`, and `md.currency`, `md.number`, `md.date`, `md.plural`, `md.list` without a locale. The others are pure: `md.addDays`, `md.daysBetween`, `md.parseNumber`, `md.parseDate` and the list functions. Each `md.` function is in one of two lists in `pure/functions.rs`, and a test fails for one in neither, so a new function is a decision; the checker takes those of the pure list, and of the other a call whose overload takes a `locale`, its last param (`md::takes_locale`, from the overload the arguments' types select). *CMD-493, settled with the user 2026-12-01:* a call given a locale is pure: the same result for the same values and the same locale data (ICU4X's compiled CLDR); a literal locale that isn't a BCP 47 tag is refused when compiled (`md::check_locale`), and one from a variable fails when evaluated. Reading by a locale (`md.parseNumber(text, locale)`, `md.parseDate(text, locale)`) is `src/md/reading.rs`: each shape is learned from how the locale writes a known value, in Latin digits and the Gregorian calendar.
   - **A timestamp's getter without a time zone** (`t.getHours()`), which reads `md.tz`: "name its time zone, an offset such as `"+00:00"`". The checker knows the receiver's type, so the check is the checker's: it takes a `Profile`, `Document` or `Pure`, and in `Pure` the getters' overloads without a time zone are refused for a `timestamp`. A `duration`'s getters take no zone and are pure.
3. **What the checker can't tell fails when evaluated.** A getter without a zone on a `dyn` receiver that turns out to be a timestamp, and a time zone that is neither an offset nor a name the processor's own tzdb has, are F024 when evaluated: a pure evaluation has no `md.tz` and reads no host's zone data. *CMD-495, settled with the user 2026-12-01:* an IANA name is read from the processor's own copy of the tzdb (`jiff-tzdb`, read with `jiff`, `src/cel/zones.rs`), never the host's, so a getter naming a zone gives the same result for the same tzdb release; the release is `compmd::tzdb_version()`, `md.tzdb` in a render, and `tzdbVersion()` in `@compmd/processor`. A render's zones stay the host's (`host::Time`). It adds about 230 KB to the WebAssembly module, and is updated by updating `jiff-tzdb` with a release.
4. **Variables have the types of spec §7.3.** In Rust, the host gives a `Scope` of CEL `Type`s, `Type::declared` of a type name included; the WebAssembly binding takes type names (`{"text": "string", "value": "number"}`) and converts each value from JSON as a param of that type is (a `number` is a `double`).
5. **The WebAssembly binding**, `PureExpression` in `@compmd/processor`: `new PureExpression(source, variables)` throws a `PureExpressionError`, whose `diagnostic` is the F024 with its line and column, when it isn't pure; `.resultType` is its type as a string (`optional(double)`); `.evaluate(values)` gives `{value}` (as JSON: an optional none is `null`) or `{error}`, the `EvaluationResult` an open document's `evaluate` gives.
6. **Conformance has a third kind of case**, `conformance/pure/<name>/case.json`: `{"requires": ["processor"], "expression": "…", "variables": {"value": "number"}, "evaluations": [{"values": {"value": 65}, "result": "1:05"}]}`, an evaluation's `error` (`{code, line, column}`) in place of its `result`, or `"refused": {"code": "F024", "line": 1, "column": 12}` for one that isn't pure. The runner (`tests/conformance.rs`) runs it, and `conformance/README.md` and spec §13.2 describe it.

## The design

```rust
/// A pure expression (spec §8.2), compiled.
pub struct Pure {
    program: Program,
    result: Type,
}

impl Pure {
    /// Compiles `source` against the variables of `scope`.
    ///
    /// # Errors
    ///
    /// A parse or type error, or what isn't pure: `md`, an `md.` function that reads the render or the locale, a
    /// timestamp's getter without a time zone. Each at its column.
    pub fn compile(source: &str, scope: &Scope) -> Result<Self, Error>;

    /// The type it gives.
    pub fn result_type(&self) -> &Type;

    /// Evaluates it with `values`, one for each variable of its scope.
    ///
    /// # Errors
    ///
    /// An evaluation error, at its column; the budget spent, at the first column.
    pub fn evaluate(&self, values: &Values) -> Result<Value, Error>;
}
```

- **Compiling** is `Program::parse`, then `check` with `Profile::Pure` and `PureSignatures`, the `FunctionTypes` of the pure `md.` functions, which answers the others with the refusal above. `md` is refused by the checker's lookup of a name in `Profile::Pure`.
- **Evaluating** uses `PureRender`, the `Functions` of a pure evaluation: it calls the pure `md.` functions through an `Md` of no render (their implementations read nothing of it), and its `offset` knows only offsets (`time::parse_offset`); without a zone, it is the error of decision 3.
- **The checker's `Profile`** is a field of `Checker`, set by `check`'s callers; `Program::check` stays as it is, with `Profile::Document`.

## Tests

- `src/cel/pure/tests.rs`: the design's examples (a duration's and a distance's `read`, `show` and `check`) compile and give their results; each refusal of decision 2 at its column; decision 3's evaluation errors; a scope with `md`; the budget.
- The two lists of `md.` functions together are `MdFunction::ALL`.
- The binding's tests, in `npm-packages/wasm`: compiled, evaluated, refused.
- The conformance cases: the examples, and one refusal of each kind.

## Not in this change

- **A host's value types** (which expressions a type has, and what its variables are called): the host's (`docs/typed-values-in-cel.md`, gaps).
- **Writing a result for a reader** in their language, which the host does around it.
