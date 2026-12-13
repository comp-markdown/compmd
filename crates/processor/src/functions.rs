//! The functions an expression can call (spec §8.2), each with its signatures, what it gives and examples: the `md.`
//! functions, the functions and methods the profile takes from CEL, and its macros. One catalog, for an editor's
//! completion and hover, a reference page and a language server; the processor's own hints read it too.
//!
//! ```
//! let functions = compmd::functions::all();
//! let currency = functions.iter().find(|f| f.name == "md.currency").unwrap();
//! assert_eq!(currency.signatures[0].written, "md.currency(n: number, code: string) → string");
//! assert_eq!(currency.examples[0].expression, r#"md.currency(price * 10, "USD")"#);
//! assert_eq!(currency.examples[0].result, serde_json::json!("$120.00"));
//! ```

mod by_type;
mod defined;
#[cfg(test)]
pub(crate) mod examples;
mod macros;
#[cfg(test)]
mod tests;

pub use by_type::of_type;
pub(crate) use defined::of_definition;

use crate::cel::functions::Function as CelFunction;
use crate::cel::library::{self, Library};
use crate::cel::lists::ListsFunction;
use crate::cel::math::MathFunction;
use crate::cel::namespaces::Namespace;
use crate::cel::optionals::OptionalFunction;
use crate::cel::regexes::RegexFunction;
use crate::cel::sets::SetsFunction;
use crate::cel::strings::StringsFunction;
use crate::md::MdFunction;
use serde::Serialize;
use serde_json::{Map, Value as Json};

/// A function an expression can call.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct Function {
    /// How it is called: `md.currency`, `size`, `contains` (a method, `s.contains(…)`), `map` (a macro).
    pub name: String,
    /// Where it comes from.
    pub kind: Kind,
    /// Each way to call it.
    pub signatures: Vec<Signature>,
    /// What it gives, in one line.
    pub description: String,
    /// Calls of it, and what each gives at a render at 2026-10-21T10:00:00Z, in UTC, in English (`md.lang` `en`).
    pub examples: Vec<Example>,
    /// The spec's section that defines it: `8.2`.
    pub section: String,
}

/// Where a function comes from.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
#[non_exhaustive]
pub enum Kind {
    /// One of CompMD's, called `md.<name>(…)`.
    Md,
    /// One the profile takes from CEL's standard definitions or its common extensions, called `name(…)`, on a value,
    /// `value.name(…)`, or in a namespace, `math.abs(…)`.
    Cel,
    /// A macro: `has(…)`, `cel.bind(…)`, and the comprehensions on a list or a map (`list.map(x, …)`), whose first
    /// arguments name each element, or each index or key and its element or value.
    Macro,
    /// One a function fence defines (spec §7.9), in the document, a file of the project's or a pack: called by its
    /// name alone, or by its import's namespace, `qrCode.wifiEscape(…)`.
    Defined,
}

/// One way to call a function.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[non_exhaustive]
pub struct Signature {
    /// The type of the value it is called on, for a method: `string`, `list(string)`; `None` for a function.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub receiver: Option<String>,
    /// Its params, in order.
    pub params: Vec<Param>,
    /// The type it gives: `string`, or `dyn` where it depends on what it is given.
    pub result: String,
    /// The signature as an editor shows it: `string.indexOf(substring: string, start: int) → int`.
    pub written: String,
}

/// A param of a signature.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[non_exhaustive]
pub struct Param {
    /// Its name: the spec's, for the `md.` functions.
    pub name: String,
    /// Its type, as CEL writes it (`number` is an `int`, a `uint` or a `double`; `name` is a macro's element).
    #[serde(rename = "type")]
    pub ty: String,
}

/// A call of a function, and what it gives at a render at 2026-10-21T10:00:00Z, in UTC, in English.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct Example {
    /// The expression.
    pub expression: String,
    /// The variables it reads, by name (`price`, `md.doc`), with their values.
    #[serde(skip_serializing_if = "Map::is_empty")]
    pub given: Map<String, Json>,
    /// What it gives, as JSON: a date or a timestamp as the string it is written as.
    pub result: Json,
}

/// The spec's section of every function and macro.
const SECTION: &str = "8.2";

/// Every function an expression can call: the `md.` functions, then CEL's, then the macros, each in the order the
/// spec lists it.
#[must_use]
pub fn all() -> Vec<Function> {
    let md = MdFunction::ALL
        .iter()
        .map(|function| of_library(*function, Kind::Md));
    let cel = CelFunction::ALL
        .iter()
        .map(|function| of_library(*function, Kind::Cel));
    let namespaced = Namespace::ALL
        .iter()
        .flat_map(|namespace| of_namespace(*namespace));
    md.chain(cel)
        .chain(namespaced)
        .chain(macros::all_macros())
        .collect()
}

/// The functions of a namespace of CEL's: `optional.of`, `math.abs`, ….
pub(crate) fn of_namespace(namespace: Namespace) -> Vec<Function> {
    fn each<L: Library>() -> Vec<Function> {
        L::names()
            .iter()
            .filter_map(|name| L::from_name(name))
            .map(|function| of_library(function, Kind::Cel))
            .collect()
    }
    match namespace {
        Namespace::Optional => each::<OptionalFunction>(),
        Namespace::Lists => each::<ListsFunction>(),
        Namespace::Math => each::<MathFunction>(),
        Namespace::Strings => each::<StringsFunction>(),
        Namespace::Regex => each::<RegexFunction>(),
        Namespace::Sets => each::<SetsFunction>(),
    }
}

/// The function written `name`, `md.` and all (`md.currency`, `trim`, `math.abs`, `map`).
pub(crate) fn named(name: &str) -> Option<Function> {
    if let Some(name) = name.strip_prefix("md.") {
        return MdFunction::from_name(name).map(|function| of_library(function, Kind::Md));
    }
    if let Some((namespace, _)) = name.split_once('.')
        && let Some(namespace) = Namespace::from_name(namespace)
    {
        return of_namespace(namespace)
            .into_iter()
            .find(|function| function.name == name);
    }
    CelFunction::from_name(name)
        .map(|function| of_library(function, Kind::Cel))
        .or_else(|| macros::named(name))
}

/// `function` of a [`Library`], from its definition.
fn of_library<L: Library>(function: L, kind: Kind) -> Function {
    let definition = function.definition();
    let written_name = format!("{}{}", L::PREFIX, definition.name);
    let signatures = definition
        .overloads
        .iter()
        .map(|overload| {
            let params = overload
                .names
                .iter()
                .zip(overload.params)
                .map(|(name, param)| Param {
                    name: (*name).to_string(),
                    ty: param.written().to_string(),
                })
                .collect();
            signature(
                &written_name,
                overload
                    .receiver
                    .map(|receiver| receiver.written().to_string()),
                params,
                overload.returns_written(),
            )
        })
        .collect();
    Function {
        name: written_name,
        kind,
        signatures,
        description: definition.description.to_string(),
        examples: definition.examples.iter().map(example).collect(),
        section: SECTION.to_string(),
    }
}

/// A signature, written as an editor shows it; the macros' are written so too.
pub(crate) fn signature(
    name: &str,
    receiver: Option<String>,
    params: Vec<Param>,
    result: &str,
) -> Signature {
    let on = receiver
        .as_ref()
        .map(|receiver| format!("{receiver}."))
        .unwrap_or_default();
    let list: Vec<String> = params
        .iter()
        .map(|param| format!("{}: {}", param.name, param.ty))
        .collect();
    Signature {
        written: format!("{on}{name}({}) → {result}", list.join(", ")),
        receiver,
        params,
        result: result.to_string(),
    }
}

/// An entry's example, its JSON read.
pub(crate) fn example(example: &library::Example) -> Example {
    let json = |text: &str| serde_json::from_str(text).unwrap_or(Json::Null);
    Example {
        expression: example.expression.to_string(),
        given: example
            .given
            .iter()
            .map(|(name, value)| ((*name).to_string(), json(value)))
            .collect(),
        result: json(example.result),
    }
}
