//! The operators and literal forms an expression is written with (spec §8.2), each with how it is written, what it
//! does for which types, and an example with its result: the catalog beside [`crate::functions`], for an editor's
//! hover and completion on what isn't a function.
//!
//! ```
//! let syntax = compmd::syntax::all();
//! let member = syntax.iter().find(|entry| entry.id == "in").unwrap();
//! assert_eq!(member.written, ["a in b"]);
//! assert_eq!(member.examples[0].expression, r#""b" in ["a", "b"]"#);
//! ```

use crate::functions::Example;
use serde::Serialize;
use serde_json::{Map, Value as Json, json};

/// An operator, or a form of literal.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct Syntax {
    /// What names it: the operator as written (`in`, `&&`, `?:`, `.?`), `negate` for the prefix `-`, or the literal's
    /// kind (`string`, `uint`).
    pub id: String,
    /// What it is.
    pub kind: SyntaxKind,
    /// How it is written: `a in b`; a literal's forms, `"text"` and `'text'`.
    pub written: Vec<String>,
    /// What it does, in one line.
    pub description: String,
    /// What it takes and gives, each as `int + int → int`.
    pub types: Vec<String>,
    /// Expressions written with it, and what each gives.
    pub examples: Vec<Example>,
    /// What a completion inserts for it.
    pub inserted: String,
    /// The spec's section that defines it.
    pub section: String,
}

/// Whether an entry is an operator or a literal.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
#[non_exhaustive]
pub enum SyntaxKind {
    /// An operator: arithmetic, a comparison, membership, logic, the conditional, an optional selection or index.
    Operator,
    /// A form of literal value.
    Literal,
}

/// Every operator and literal form, in the order the spec lists them.
#[must_use]
pub fn all() -> Vec<Syntax> {
    arithmetic()
        .into_iter()
        .chain(comparisons())
        .chain(logic_and_access())
        .chain(literals())
        .collect()
}

/// The entry `id` names.
#[must_use]
pub fn named(id: &str) -> Option<Syntax> {
    all().into_iter().find(|entry| entry.id == id)
}

/// The spec's section of every operator and literal.
const SECTION: &str = "8.2";

fn arithmetic() -> Vec<Syntax> {
    vec![
        operator(
            "+",
            "a + b",
            "adds numbers, joins strings and lists, and moves a timestamp by a duration",
            &[
                "int + int → int",
                "double + double → double",
                "string + string → string",
                "list + list → list",
                "timestamp + duration → timestamp",
                "duration + duration → duration",
            ],
            ("1 + 2", json!(3)),
        ),
        operator(
            "-",
            "a - b",
            "subtracts numbers, durations, and a timestamp from another",
            &[
                "int - int → int",
                "double - double → double",
                "timestamp - timestamp → duration",
                "timestamp - duration → timestamp",
            ],
            ("5 - 2", json!(3)),
        ),
        Syntax {
            id: "negate".to_owned(),
            inserted: "-".to_owned(),
            ..operator(
                "negate",
                "-a",
                "the number or duration with its sign changed",
                &["-int → int", "-double → double", "-duration → duration"],
                ("-(2 + 1)", json!(-3)),
            )
        },
        operator(
            "*",
            "a * b",
            "multiplies numbers",
            &["int * int → int", "double * double → double"],
            ("2 * 3", json!(6)),
        ),
        operator(
            "/",
            "a / b",
            "divides numbers; an int's quotient is rounded toward zero, and dividing by zero is an error",
            &["int / int → int", "double / double → double"],
            ("7 / 2", json!(3)),
        ),
        operator(
            "%",
            "a % b",
            "the remainder of an int division",
            &["int % int → int"],
            ("7 % 3", json!(1)),
        ),
    ]
}

fn comparisons() -> Vec<Syntax> {
    vec![
        operator(
            "==",
            "a == b",
            "whether two values are equal",
            &["A == A → bool"],
            ("1 + 1 == 2", json!(true)),
        ),
        operator(
            "!=",
            "a != b",
            "whether two values differ",
            &["A != A → bool"],
            (r#""a" != "b""#, json!(true)),
        ),
        operator(
            "<",
            "a < b",
            "whether a comes before b: numbers, strings, timestamps and durations",
            &["A < A → bool"],
            ("1 < 2", json!(true)),
        ),
        operator(
            "<=",
            "a <= b",
            "whether a comes before b or is equal to it",
            &["A <= A → bool"],
            ("2 <= 2", json!(true)),
        ),
        operator(
            ">",
            "a > b",
            "whether a comes after b",
            &["A > A → bool"],
            ("3 > 2", json!(true)),
        ),
        operator(
            ">=",
            "a >= b",
            "whether a comes after b or is equal to it",
            &["A >= A → bool"],
            ("2 >= 3", json!(false)),
        ),
        operator(
            "in",
            "a in b",
            "whether a list holds the value, or a map has the key",
            &["A in list(A) → bool", "K in map(K, V) → bool"],
            (r#""b" in ["a", "b"]"#, json!(true)),
        ),
    ]
}

fn logic_and_access() -> Vec<Syntax> {
    vec![
        operator(
            "!",
            "!a",
            "the bool turned over",
            &["!bool → bool"],
            ("!true", json!(false)),
        ),
        operator(
            "&&",
            "a && b",
            "true when both are; b isn't evaluated when a is false, and an error on one side is absorbed when the other is false",
            &["bool && bool → bool"],
            ("true && false", json!(false)),
        ),
        operator(
            "||",
            "a || b",
            "true when either is; b isn't evaluated when a is true, and an error on one side is absorbed when the other is true",
            &["bool || bool → bool"],
            ("false || true", json!(true)),
        ),
        Syntax {
            inserted: "? : ".to_owned(),
            ..operator(
                "?:",
                "c ? a : b",
                "a when the condition is true, b otherwise; only the one chosen is evaluated",
                &["bool ? A : A → A"],
                (r#"2 > 1 ? "more" : "less""#, json!("more")),
            )
        },
        operator(
            ".?",
            "a.?field",
            "the field as an optional: its value when the map or record has it, none otherwise",
            &["map.?field → optional(V)"],
            (r#"{"a": 1}.?b.orValue(0)"#, json!(0)),
        ),
        operator(
            "[?",
            "a[?index]",
            "the element or the key's value as an optional: none when there is none",
            &["list[?int] → optional(A)", "map[?K] → optional(V)"],
            ("[1, 2][?5].hasValue()", json!(false)),
        ),
        operator(
            "[]",
            "a[index]",
            "the element at a list's index, from 0, or a map's value for a key; an error when there is none",
            &["list[int] → A", "map[K] → V"],
            (r#"["a", "b"][1]"#, json!("b")),
        ),
    ]
}

fn literals() -> Vec<Syntax> {
    vec![
        literal(
            "int",
            &["42", "-7", "0x2A"],
            "a whole number, decimal or hexadecimal, from -2⁶³ to 2⁶³ - 1",
            ("0x2A", json!(42)),
            "0",
        ),
        literal(
            "uint",
            &["42u"],
            "a whole number that is never negative, written with `u`",
            ("42u + 1u", json!(43)),
            "0u",
        ),
        literal(
            "double",
            &["1.5", "1e3", ".5"],
            "a number with a fraction or an exponent",
            ("1e3", json!(1000.0)),
            "0.0",
        ),
        literal(
            "string",
            &[r#""text""#, "'text'"],
            "text, in double or single quotes, with `\\n`, `\\t`, `\\\"` and `\\u00e9` escapes",
            (r#""a\tb""#, json!("a\tb")),
            r#""""#,
        ),
        literal(
            "triple-quoted string",
            &[r#""""text""""#, "'''text'''"],
            "text that may hold quotes and line breaks",
            (r#"'''say "hi"'''"#, json!("say \"hi\"")),
            r#""""""""#,
        ),
        literal(
            "raw string",
            &[r#"r"text""#],
            "text whose backslashes are kept as written, for patterns",
            (r#"r"\d+""#, json!("\\d+")),
            r#"r"""#,
        ),
        literal(
            "bool",
            &["true", "false"],
            "true or false",
            ("true", json!(true)),
            "true",
        ),
        literal("null", &["null"], "no value", ("null", Json::Null), "null"),
        literal(
            "list",
            &["[1, 2]"],
            "a list of values; `?x` leaves out an optional element that is none",
            ("[1, 2, 3]", json!([1, 2, 3])),
            "[]",
        ),
        literal(
            "map",
            &[r#"{"key": value}"#],
            "a map of keys to values; `?key: value` leaves out an entry whose optional value is none",
            (r#"{"a": 1}"#, json!({"a": 1})),
            "{}",
        ),
    ]
}

/// An operator written `written`, which a completion inserts as `id`.
fn operator(
    id: &str,
    written: &str,
    description: &str,
    types: &[&str],
    example: (&str, Json),
) -> Syntax {
    syntax_entry(
        SyntaxKind::Operator,
        id,
        &[written],
        description,
        types,
        example,
        id,
    )
}

/// A literal written in the forms `written`, which a completion inserts as `inserted`.
fn literal(
    id: &str,
    written: &[&str],
    description: &str,
    example: (&str, Json),
    inserted: &str,
) -> Syntax {
    syntax_entry(
        SyntaxKind::Literal,
        id,
        written,
        description,
        &[],
        example,
        inserted,
    )
}

fn syntax_entry(
    kind: SyntaxKind,
    id: &str,
    written: &[&str],
    description: &str,
    types: &[&str],
    (expression, result): (&str, Json),
    inserted: &str,
) -> Syntax {
    Syntax {
        id: id.to_owned(),
        kind,
        written: written.iter().map(|form| (*form).to_owned()).collect(),
        description: description.to_owned(),
        types: types.iter().map(|ty| (*ty).to_owned()).collect(),
        examples: vec![Example {
            expression: expression.to_owned(),
            given: Map::new(),
            result,
        }],
        inserted: inserted.to_owned(),
        section: SECTION.to_owned(),
    }
}

#[cfg(test)]
mod tests;
