//! The profile's macros (spec §8.2): `has`, `cel.bind`, and the comprehensions on a list or a map, whose first
//! arguments name each element, or each index or key and its element or value. They are syntax, not functions with
//! overloads, so their signatures are written here.

use super::{Example, Function, Kind, Param, SECTION, signature};
use crate::cel::ast::{Macro, MacroVariables};
use serde_json::{Map, Value as Json};

/// CEL's bindings extension's macro.
const BIND: &str = "cel.bind";

/// Every macro: `has`, `cel.bind`, then the comprehensions, those on a list or a map first.
pub(super) fn all_macros() -> Vec<Function> {
    [has(), bind()]
        .into_iter()
        .chain(Macro::ALL.iter().copied().map(comprehension))
        .collect()
}

/// The comprehensions a list or a map is called with (`list.map(x, …)`), or, when `optional`, those an optional is
/// called with (`opt.optMap(x, …)`).
pub(super) fn comprehensions(optional: bool) -> Vec<Function> {
    Macro::ALL
        .iter()
        .copied()
        .filter(|found| found.on_optional() == optional)
        .map(comprehension)
        .collect()
}

/// The macro written `name`.
pub(super) fn named(name: &str) -> Option<Function> {
    match name {
        "has" => return Some(has()),
        BIND => return Some(bind()),
        _ => {}
    }
    Macro::from_name(name).map(comprehension)
}

/// `has(x.field)`.
fn has() -> Function {
    Function {
        name: "has".to_string(),
        kind: Kind::Macro,
        signatures: vec![signature(
            "has",
            None,
            vec![param("x.field", "field")],
            "bool",
        )],
        description: "true when the map or record has the field".to_string(),
        examples: vec![example(
            "has(md.doc.title)",
            Some(("md.doc", serde_json::json!({ "title": "Notes" }))),
            Json::Bool(true),
        )],
        section: SECTION.to_string(),
    }
}

/// `cel.bind(name, value, expression)`, CEL's bindings extension.
fn bind() -> Function {
    Function {
        name: BIND.to_string(),
        kind: Kind::Macro,
        signatures: vec![signature(
            BIND,
            None,
            vec![
                param("name", "name"),
                param("value", "dyn"),
                param("expression", "dyn"),
            ],
            "dyn",
        )],
        description: "the expression with the name bound to the value, which is evaluated once"
            .to_string(),
        examples: vec![example(
            "cel.bind(t, 2 + 3, t * t)",
            None,
            serde_json::json!(25),
        )],
        section: SECTION.to_string(),
    }
}

/// A comprehension: `list.all(x, predicate)` and the others.
#[allow(clippy::too_many_lines, reason = "one arm for each macro")]
fn comprehension(found: Macro) -> Function {
    let (body, result, description, examples) = match found {
        Macro::All => (
            "predicate",
            "bool",
            "true when every element satisfies the predicate; with two names, each index or key and its element or value",
            vec![
                ("[1, 2, 3].all(x, x > 0)", Json::Bool(true)),
                ("[1, 2, 3].all(i, x, x == i + 1)", Json::Bool(true)),
            ],
        ),
        Macro::Exists => (
            "predicate",
            "bool",
            "true when any element satisfies the predicate; with two names, each index or key and its element or value",
            vec![
                ("[1, 2, 3].exists(x, x > 2)", Json::Bool(true)),
                (
                    "{\"a\": 1, \"b\": 2}.exists(k, v, k == \"b\" && v == 2)",
                    Json::Bool(true),
                ),
            ],
        ),
        Macro::ExistsOne => (
            "predicate",
            "bool",
            "true when exactly one element satisfies the predicate; with two names, each index or key and its element or value",
            vec![
                ("[1, 2, 3].exists_one(x, x > 2)", Json::Bool(true)),
                ("[3, 2, 1].exists_one(i, x, i == x)", Json::Bool(false)),
            ],
        ),
        Macro::Filter => (
            "predicate",
            "list",
            "the elements that satisfy the predicate",
            vec![("[1, 2, 3].filter(x, x > 1)", serde_json::json!([2, 3]))],
        ),
        Macro::Map => (
            "expression",
            "list",
            "each element made into another; `map(x, filter, expression)` keeps those the filter keeps",
            vec![("[1, 2, 3].map(x, x * 2)", serde_json::json!([2, 4, 6]))],
        ),
        Macro::SortBy => (
            "key",
            "list",
            "the elements in ascending order of the key each gives, stably; the keys have one type with an order",
            vec![(
                "[{\"n\": \"b\", \"at\": 2}, {\"n\": \"a\", \"at\": 1}].sortBy(e, e.at).map(e, e.n)",
                serde_json::json!(["a", "b"]),
            )],
        ),
        Macro::TransformList => (
            "expression",
            "list",
            "each index and element, or key and value, made into a list's element; a filter keeps those it keeps",
            vec![
                (
                    "[\"a\", \"b\"].transformList(i, x, x + string(i))",
                    serde_json::json!(["a0", "b1"]),
                ),
                (
                    "[1, 2, 3].transformList(i, x, i > 0, x * 10)",
                    serde_json::json!([20, 30]),
                ),
            ],
        ),
        Macro::TransformMap => (
            "expression",
            "map",
            "a map with the same keys, or a list's indexes, each with the value the expression makes; a filter keeps those it keeps",
            vec![(
                "{\"a\": 1, \"b\": 2}.transformMap(k, v, v * 10)",
                serde_json::json!({"a": 10, "b": 20}),
            )],
        ),
        Macro::TransformMapEntry => (
            "entry",
            "map",
            "a map of the entries the expression makes, a map each, for each index and element or key and value; a key made twice is an error",
            vec![(
                "{\"a\": \"x\", \"b\": \"y\"}.transformMapEntry(k, v, {v: k})",
                serde_json::json!({"x": "a", "y": "b"}),
            )],
        ),
        Macro::OptMap => (
            "expression",
            "optional",
            "the optional's value made into another, as an optional; none stays none",
            vec![(
                "optional.of(2).optMap(x, x * 3).value()",
                serde_json::json!(6),
            )],
        ),
        Macro::OptFlatMap => (
            "expression",
            "optional",
            "the optional the expression gives for the optional's value; none stays none",
            vec![(
                "optional.of(2).optFlatMap(x, x > 1 ? optional.of(x) : optional.none()).hasValue()",
                Json::Bool(true),
            )],
        ),
    };
    let ty = match body {
        "predicate" => "bool",
        "entry" => "map",
        _ => "dyn",
    };
    // A map's one-variable comprehension ranges over its keys (spec §8.2).
    let receiver = match found {
        _ if found.on_optional() => "optional",
        Macro::SortBy => "list",
        _ => "list | map",
    };
    let signatures = forms(found)
        .into_iter()
        .map(|names| {
            let mut params: Vec<Param> = names.iter().map(|name| param(name, "name")).collect();
            if let Some(filter) = params.iter().position(|p| p.name == "filter") {
                params[filter].ty = "bool".to_string();
            }
            params.push(param(body, ty));
            signature(found.name(), Some(receiver.to_string()), params, result)
        })
        .collect();
    Function {
        name: found.name().to_string(),
        kind: Kind::Macro,
        signatures,
        description: description.to_string(),
        examples: examples
            .into_iter()
            .map(|(expression, gives)| example(expression, None, gives))
            .collect(),
        section: SECTION.to_string(),
    }
}

/// The names each form of a macro takes before its expression: its variables, and a filter where it takes one.
fn forms(found: Macro) -> Vec<Vec<&'static str>> {
    let one = vec!["x"];
    let two = vec!["i", "x"];
    let filtered = |mut names: Vec<&'static str>| {
        names.push("filter");
        names
    };
    match found.variables() {
        MacroVariables::One if found.takes_filter(false) => vec![one.clone(), filtered(one)],
        MacroVariables::One => vec![one],
        MacroVariables::OneOrTwo => vec![one, two],
        MacroVariables::Two => vec![two.clone(), filtered(two)],
    }
}

fn param(name: &str, ty: &str) -> Param {
    Param {
        name: name.to_string(),
        ty: ty.to_string(),
    }
}

fn example(expression: &str, given: Option<(&str, Json)>, result: Json) -> Example {
    Example {
        expression: expression.to_string(),
        given: given
            .into_iter()
            .map(|(name, value)| (name.to_string(), value))
            .collect::<Map<_, _>>(),
        result,
    }
}
