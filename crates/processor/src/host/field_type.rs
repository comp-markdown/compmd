//! A field's type in a host's declaration of an object type (spec §8.6), read from its text.

use crate::cel::time::{parse_duration, parse_timestamp};
use crate::tree::TypeName;
use crate::values::forms::is_identifier;
use serde_json::Value as Json;
use std::fmt;

/// The type of a field of a host's object type, without its `?`.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum FieldType {
    /// Text.
    String,
    /// A number, a CEL `double`.
    Number,
    /// `true` or `false`.
    Boolean,
    /// A CEL `int`, given as a whole JSON number.
    Int,
    /// A CEL `uint`, given as a whole JSON number not below zero.
    Uint,
    /// A CEL `timestamp`, given as RFC 3339 text (`2026-10-21T10:00:00Z`); it has no zero value.
    Timestamp,
    /// A CEL `duration`, given as text `duration()` takes (`"5400s"`, as CEL's JSON mapping writes it); `0s` when unset.
    Duration,
    /// A `date`, or a grammar type (spec §9.4), a string its grammar takes.
    Grammar(TypeName),
    /// `list<T>`.
    List(Box<FieldType>),
    /// `map<T>`, with string keys.
    Map(Box<FieldType>),
    /// An object type, by its identifier.
    Object(String),
}

/// A field's type as written, `number?` or `list<Book>`, read.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct WrittenType {
    /// The type.
    pub field_type: FieldType,
    /// Whether it ends in `?`.
    pub optional: bool,
}

impl WrittenType {
    /// Reads `text`, or says why it isn't a field's type: a list or map of optionals, or a name that is no
    /// identifier. An identifier that is no type name is read as an object type's, which the declarations check.
    pub(crate) fn read(text: &str) -> Result<Self, String> {
        let text = text.trim();
        let (inner, optional) = text
            .strip_suffix('?')
            .map_or((text, false), |inner| (inner.trim_end(), true));
        Ok(Self {
            field_type: FieldType::read(inner)?,
            optional,
        })
    }
}

impl FieldType {
    /// Reads a type without its `?`.
    fn read(text: &str) -> Result<Self, String> {
        if let Some(element) = generic(text, "list") {
            return Ok(Self::List(Box::new(Self::element(element)?)));
        }
        if let Some(value) = generic(text, "map") {
            return Ok(Self::Map(Box::new(Self::element(value)?)));
        }
        // The profile's value types by their CEL names (spec §8.6); `double` and `bool` are `number` and `boolean`.
        match text {
            "int" => return Ok(Self::Int),
            "uint" => return Ok(Self::Uint),
            "timestamp" => return Ok(Self::Timestamp),
            "duration" => return Ok(Self::Duration),
            "double" => return Ok(Self::Number),
            "bool" => return Ok(Self::Boolean),
            _ => {}
        }
        match TypeName::from_name(text) {
            Some(TypeName::String) => Ok(Self::String),
            Some(TypeName::Number) => Ok(Self::Number),
            Some(TypeName::Boolean) => Ok(Self::Boolean),
            Some(
                TypeName::Array
                | TypeName::Object
                | TypeName::Json
                | TypeName::Name
                | TypeName::Enum,
            ) => {
                Err(format!(
                    "`{text}` isn't a field's type: a field takes a type of the expressions' profile (`string`, `number`, `boolean`, `int`, `uint`, `timestamp`, `duration`), `date`, a grammar type, `list<T>`, `map<T>` or an object type"
                ))
            }
            Some(name) => Ok(Self::Grammar(name)),
            None if is_identifier(text) => Ok(Self::Object(text.to_string())),
            None => Err(format!("`{text}` isn't a type")),
        }
    }

    /// Reads the type of a list's elements or a map's values, which can't be optional.
    fn element(text: &str) -> Result<Self, String> {
        let text = text.trim();
        if text.ends_with('?') {
            return Err(format!(
                "a list or a map holds values, so `{text}` can't be optional: one that may be missing is empty when unset"
            ));
        }
        Self::read(text)
    }

    /// The value a field of this type reads as when it is unset and has no default: `""`, `0.0`, `false`, `0`, `0s`,
    /// `[]` or `{}`; `None` for a `timestamp`, a `date` or a grammar type, which have none, and for an object type,
    /// whose unset field is its empty object.
    #[must_use]
    pub fn zero(&self) -> Option<Json> {
        match self {
            Self::String => Some(Json::from("")),
            Self::Number => Some(Json::from(0.0)),
            Self::Boolean => Some(Json::Bool(false)),
            Self::Int | Self::Uint => Some(Json::from(0)),
            Self::Duration => Some(Json::from("0s")),
            Self::List(_) => Some(Json::Array(Vec::new())),
            Self::Map(_) => Some(Json::Object(serde_json::Map::new())),
            Self::Timestamp | Self::Grammar(_) | Self::Object(_) => None,
        }
    }

    /// The object type it names, as itself or as its elements' or values' type.
    pub(crate) fn object_type(&self) -> Option<&str> {
        match self {
            Self::Object(id) => Some(id),
            Self::List(inner) | Self::Map(inner) => inner.object_type(),
            Self::String
            | Self::Number
            | Self::Boolean
            | Self::Int
            | Self::Uint
            | Self::Timestamp
            | Self::Duration
            | Self::Grammar(_) => None,
        }
    }

    /// Whether `value`, as JSON, is of this type. An object never is: its value is the host's, never written.
    #[must_use]
    pub fn fits(&self, value: &Json) -> bool {
        match (self, value) {
            (Self::String, Json::String(_))
            | (Self::Number, Json::Number(_))
            | (Self::Boolean, Json::Bool(_)) => true,
            (Self::Int, Json::Number(number)) => number.is_i64(),
            (Self::Uint, Json::Number(number)) => number.is_u64(),
            (Self::Timestamp, Json::String(text)) => parse_timestamp(text).is_some(),
            (Self::Duration, Json::String(text)) => parse_duration(text).is_some(),
            (Self::Grammar(name), Json::String(text)) => name.kind().accepts_text(text),
            (Self::List(element), Json::Array(items)) => {
                items.iter().all(|item| element.fits(item))
            }
            (Self::Map(value), Json::Object(entries)) => {
                entries.values().all(|entry| value.fits(entry))
            }
            _ => false,
        }
    }
}

/// What is between `name<` and `>` in `text`.
fn generic<'a>(text: &'a str, name: &str) -> Option<&'a str> {
    text.strip_prefix(name)?
        .trim_start()
        .strip_prefix('<')?
        .strip_suffix('>')
}

impl fmt::Display for FieldType {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::String => f.write_str("string"),
            Self::Number => f.write_str("number"),
            Self::Boolean => f.write_str("boolean"),
            Self::Int => f.write_str("int"),
            Self::Uint => f.write_str("uint"),
            Self::Timestamp => f.write_str("timestamp"),
            Self::Duration => f.write_str("duration"),
            Self::Grammar(name) => f.write_str(name.name()),
            Self::List(element) => write!(f, "list<{element}>"),
            Self::Map(value) => write!(f, "map<{value}>"),
            Self::Object(id) => f.write_str(id),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn read(text: &str) -> Result<WrittenType, String> {
        WrittenType::read(text)
    }

    fn field(text: &str) -> FieldType {
        read(text).expect("a field's type").field_type
    }

    #[test]
    fn types_are_read_with_their_question_mark() {
        assert_eq!(
            read("number?"),
            Ok(WrittenType {
                field_type: FieldType::Number,
                optional: true
            })
        );
        assert_eq!(field("string"), FieldType::String);
        assert_eq!(field("boolean"), FieldType::Boolean);
        assert_eq!(field("date"), FieldType::Grammar(TypeName::Date));
        assert_eq!(field("color"), FieldType::Grammar(TypeName::Color));
        assert_eq!(
            field("list<Book>"),
            FieldType::List(Box::new(FieldType::Object("Book".into())))
        );
        assert_eq!(
            field("map< list<number> >"),
            FieldType::Map(Box::new(FieldType::List(Box::new(FieldType::Number))))
        );
        assert_eq!(field("Book"), FieldType::Object("Book".into()));
    }

    #[test]
    fn optionals_in_lists_and_other_types_are_refused() {
        assert!(read("list<number?>").is_err());
        assert!(read("map<date?>?").is_err());
        assert!(read("array").is_err());
        assert!(read("object").is_err());
        assert!(read("a b").is_err());
        assert!(read("list<a b>").is_err());
    }

    #[test]
    fn a_type_is_written_as_read() {
        for text in ["string", "number", "boolean", "date", "list<map<Book>>"] {
            assert_eq!(field(text).to_string(), text);
        }
    }

    #[test]
    fn zero_values_are_for_types_that_have_one() {
        assert_eq!(field("string").zero(), Some(json!("")));
        assert_eq!(field("number").zero(), Some(json!(0.0)));
        assert_eq!(field("boolean").zero(), Some(json!(false)));
        assert_eq!(field("list<string>").zero(), Some(json!([])));
        assert_eq!(field("map<string>").zero(), Some(json!({})));
        assert_eq!(field("date").zero(), None);
        assert_eq!(field("Book").zero(), None);
    }

    #[test]
    fn values_fit_by_their_type() {
        assert!(field("string").fits(&json!("a")));
        assert!(field("number").fits(&json!(4.5)));
        assert!(field("boolean").fits(&json!(true)));
        assert!(field("date").fits(&json!("2026-10-21")));
        assert!(!field("date").fits(&json!("soon")));
        assert!(field("list<number>").fits(&json!([1, 2])));
        assert!(!field("list<number>").fits(&json!([1, "2"])));
        assert!(field("map<boolean>").fits(&json!({"a": true})));
        assert!(!field("map<boolean>").fits(&json!({"a": 1})));
        assert!(!field("Book").fits(&json!({})));
        assert!(!field("string").fits(&json!(7)));
    }

    #[test]
    fn the_profiles_types_are_read_by_their_cel_names() {
        assert_eq!(field("int"), FieldType::Int);
        assert_eq!(field("uint"), FieldType::Uint);
        assert_eq!(field("timestamp"), FieldType::Timestamp);
        assert_eq!(field("duration"), FieldType::Duration);
        assert_eq!(field("double"), FieldType::Number);
        assert_eq!(field("bool"), FieldType::Boolean);
        for text in ["int", "uint", "timestamp", "duration", "list<timestamp>"] {
            assert_eq!(field(text).to_string(), text);
        }
    }

    #[test]
    fn the_profiles_types_fit_as_cels_json_mapping_writes_them() {
        assert!(field("int").fits(&json!(-3)));
        assert!(!field("int").fits(&json!(1.5)));
        assert!(field("uint").fits(&json!(3)));
        assert!(!field("uint").fits(&json!(-3)));
        assert!(field("timestamp").fits(&json!("2026-10-21T10:00:00+02:00")));
        assert!(!field("timestamp").fits(&json!("tomorrow")));
        assert!(!field("timestamp").fits(&json!(0)));
        assert!(field("duration").fits(&json!("5400s")));
        assert!(field("duration").fits(&json!("1h30m")));
        assert!(!field("duration").fits(&json!("a while")));
        assert_eq!(field("int").zero(), Some(json!(0)));
        assert_eq!(field("duration").zero(), Some(json!("0s")));
        assert_eq!(field("timestamp").zero(), None);
    }

    #[test]
    fn the_object_type_named_is_found_inside_lists_and_maps() {
        assert_eq!(field("map<list<Book>>").object_type(), Some("Book"));
        assert_eq!(field("list<string>").object_type(), None);
    }
}
