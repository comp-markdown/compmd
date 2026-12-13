//! Function fences in a document (spec §7.9, §12.1): a function's name, its header's params, `returns` and `doc`,
//! and its body, or none for a function signature.

use super::{DeclaredType, DefaultValue, Position};
use crate::diagnostic::{Diagnostic, Location};
use crate::named::named;
use serde::{Serialize, Serializer};

/// A function fence, ```` ```compmd function=name ````, or a function signature, with `signature` after the name
/// (spec §7.9).
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct FunctionDefinition {
    /// The function's name, from `function=`, as written: whether it is one is checked when the document is resolved.
    pub name: String,
    /// The header.
    pub signature: FunctionSignature,
    /// The body, the expression as written; `None` for a function signature, which has none, and for a fence
    /// without `---`.
    pub body: Option<String>,
    /// Where the fence is.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub position: Option<Position>,
    /// Where its parts are written, for the diagnostics of resolving it.
    #[serde(skip)]
    pub(crate) places: FunctionPlaces,
}

impl FunctionDefinition {
    /// Whether it is a function signature: a function the processor implements, declared without a body.
    #[must_use]
    pub fn is_signature(&self) -> bool {
        self.places.signature.is_some()
    }
}

/// Where a function fence's parts are written in its document.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct FunctionPlaces {
    /// Where its name starts, after `function=`.
    pub(crate) name: Location,
    /// Where `signature` is, for a function signature.
    pub(crate) signature: Option<Location>,
    /// Where its body's first line starts; its other lines start at the same column, past what the fence's
    /// container puts before each.
    pub(crate) body: Option<Location>,
}

/// A function's header (spec §7.9): `{params, returns, doc}` in JSON, `doc` null unless given.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[non_exhaustive]
pub struct FunctionSignature {
    /// The declared params, in written order.
    pub params: Vec<FunctionParam>,
    /// The type it returns; `None` when the header has no `returns`, which the function needs.
    pub returns: Option<FunctionType>,
    /// What the function does, Markdown.
    pub doc: Option<String>,
    /// Where `returns`' type is written, when known.
    #[serde(skip)]
    pub(crate) returns_at: Option<Location>,
    /// What is wrong with the header: a key it doesn't take, no `returns`, no YAML mapping (F009), a `doc` that isn't
    /// a string (W127). Reported when the document is resolved; with an F009, the function isn't defined.
    #[serde(skip)]
    pub(crate) problems: Vec<Diagnostic>,
}

/// A declared param of a function (spec §7.9): a declaration of spec §7.3, whose type may also be one of CEL's.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct FunctionParam {
    /// The param's name.
    pub name: String,
    /// Its type.
    #[serde(rename = "type")]
    pub declared: FunctionType,
    /// Whether its type ends in `?`.
    pub optional: bool,
    /// Its default value.
    pub default: Option<DefaultValue>,
    /// The long form's `doc`.
    pub doc: Option<String>,
    /// Where its type is written, when known.
    #[serde(skip)]
    pub(crate) type_at: Option<Location>,
}

named! {
    /// A type of CEL's a function's signature takes besides those of spec §7.3.
    pub enum CelTypeName {
        /// A whole number, CEL's `int`.
        Int = "int",
        /// A point in time.
        Timestamp = "timestamp",
        /// A length of time.
        Duration = "duration",
    }
}

impl Serialize for CelTypeName {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(self.name())
    }
}

/// A type in a function's signature (spec §7.9, §12.1): a type of spec §7.3, `int`, `timestamp`, `duration`,
/// `list<T>` (`{"list": T}` in JSON) or `map<T>`, a map from strings (`{"map": T}`).
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(untagged)]
#[non_exhaustive]
pub enum FunctionType {
    /// A type of spec §7.3, or a name that is no type, as written.
    Declared(DeclaredType),
    /// `int`, `timestamp` or `duration`.
    Cel(CelTypeName),
    /// A list of values of a type.
    List {
        /// The elements' type.
        list: Box<FunctionType>,
    },
    /// A map from strings to values of a type.
    Map {
        /// The values' type.
        map: Box<FunctionType>,
    },
}

impl FunctionType {
    /// The type `text` writes: `list<T>` and `map<T>` around a type, one of CEL's, or one of spec §7.3.
    pub(crate) fn of(text: &str) -> Self {
        let text = text.trim();
        let inner = |prefix: &str| text.strip_prefix(prefix)?.strip_suffix('>');
        if let Some(element) = inner("list<") {
            return Self::List {
                list: Box::new(Self::of(element)),
            };
        }
        if let Some(value) = inner("map<") {
            return Self::Map {
                map: Box::new(Self::of(value)),
            };
        }
        CelTypeName::from_name(text).map_or_else(
            || Self::Declared(crate::parse::definitions::type_of(text).0),
            Self::Cel,
        )
    }

    /// The name it is written with when that isn't a type: `numbr`, alone or in `list<numbr>`.
    pub(crate) fn unknown(&self) -> Option<&str> {
        match self {
            Self::Declared(declared) => declared.unknown(),
            Self::Cel(_) => None,
            Self::List { list: inner } | Self::Map { map: inner } => inner.unknown(),
        }
    }

    /// The type as messages write it: `a string`, `one of a, b`, `a list<int>`.
    #[must_use]
    pub fn written(&self) -> String {
        match self {
            Self::Declared(declared) => declared.written(),
            other => format!("a {}", other.name()),
        }
    }

    /// The type as a signature writes it: `string`, `list<int>`, `map<a | b>`.
    pub(crate) fn name(&self) -> String {
        match self {
            Self::Declared(DeclaredType::Enum { members }) => members.join(" | "),
            Self::Declared(declared) => declared.written().trim_start_matches("a ").to_string(),
            Self::Cel(name) => name.name().to_string(),
            Self::List { list } => format!("list<{}>", list.name()),
            Self::Map { map } => format!("map<{}>", map.name()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tree::TypeName;

    #[test]
    fn a_function_type_is_one_of_spec_7_3_or_of_cel_or_a_list_or_a_map_of_one() {
        assert_eq!(
            FunctionType::of("string"),
            FunctionType::Declared(DeclaredType::Name(TypeName::String))
        );
        assert_eq!(
            FunctionType::of(" int "),
            FunctionType::Cel(CelTypeName::Int)
        );
        let nested = FunctionType::of("map<list<duration>>");
        assert_eq!(
            nested,
            FunctionType::Map {
                map: Box::new(FunctionType::List {
                    list: Box::new(FunctionType::Cel(CelTypeName::Duration))
                })
            }
        );
        assert_eq!(nested.written(), "a map<list<duration>>");
        assert_eq!(FunctionType::of("list<numbr>").unknown(), Some("numbr"));
        assert_eq!(nested.unknown(), None);
        assert_eq!(FunctionType::of("a | b").written(), "one of a, b");
        assert_eq!(FunctionType::of("list<a | b>").written(), "a list<a | b>");
        assert_eq!(FunctionType::of("number").written(), "a number");
        assert_eq!(
            serde_json::to_value(FunctionType::of("list<timestamp>")).expect("serializes"),
            serde_json::json!({ "list": "timestamp" })
        );
    }
}
