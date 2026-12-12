//! Fenced code with `function=` in its info string: functions and function signatures (spec §7.9). The header is
//! read here, with what is wrong with it kept for resolving to report; the name and the body are checked then.

use super::Converter;
use super::definitions::{declaration, split_default, type_pointer};
use super::source::right;
use super::yaml;
use crate::diagnostic::{Code, Diagnostic, Location};
use crate::tree::{
    FunctionDefinition, FunctionParam, FunctionPlaces, FunctionSignature, FunctionType, Node,
    Point, Position,
};
use markdown::mdast;
use serde_json::{Map, Value};

/// The keys a function's header takes.
const HEADER_KEYS: [&str; 3] = ["params", "returns", "doc"];

impl Converter<'_, '_> {
    /// The function fence `code` is, if it is a ```` ```compmd ```` fence whose info string names a function.
    pub(super) fn function(
        &mut self,
        code: &mdast::Code,
        attributes: &[&str],
        position: Option<Position>,
    ) -> Option<Node> {
        if code.lang.as_deref() != Some("compmd") {
            return None;
        }
        let name = attributes
            .iter()
            .find_map(|a| a.strip_prefix("function="))
            .filter(|name| !name.is_empty())?;
        let start = position.map_or(super::START, |position| position.start);
        let fence = self.source.line(start.line).unwrap_or(("", start));
        let signature = attributes
            .contains(&"signature")
            .then(|| word_at(fence, "signature", true))
            .flatten();
        let places = FunctionPlaces {
            name: word_at(fence, "function=", false).map_or(start.into(), |at| {
                Location::new(at.line, at.column + "function=".len())
            }),
            signature,
            body: None,
        };
        let lines: Vec<&str> = code.value.split('\n').collect();
        let separator = lines.iter().position(|line| *line == "---");
        let header_end = separator.unwrap_or(lines.len());
        let header = lines[..header_end].join("\n");
        let mut definition = FunctionDefinition {
            name: name.to_string(),
            signature: self.function_signature(&header, start),
            body: None,
            position,
            places,
        };
        match separator {
            Some(index) if definition.places.signature.is_none() => {
                let body_line = start.line + 2 + index;
                let written = lines.get(index + 1).copied().unwrap_or("");
                definition.body = Some(lines[index + 1..].join("\n"));
                definition.places.body = Some(
                    self.source
                        .line(body_line)
                        .map_or(start.into(), |(line, at)| written_at(line, at, written)),
                );
            }
            None if definition.places.signature.is_none() => {
                definition.signature.problems.push(Diagnostic::new(
                    Code::F009,
                    start.into(),
                    "a function's fence holds its header, then `---` and its body, one expression; it isn't defined",
                ));
            }
            _ => {}
        }
        Some(Node::FunctionDefinition(definition))
    }

    /// A function's header, written from the line after the fence's at `start`: YAML with `params`, `returns` and
    /// `doc`, and what is wrong with it.
    fn function_signature(&self, header: &str, start: Point) -> FunctionSignature {
        let refused = |message: &str| FunctionSignature {
            problems: vec![Diagnostic::new(Code::F009, start.into(), message)],
            ..FunctionSignature::default()
        };
        let Ok(document) = yaml::parse_yaml(header) else {
            return refused(
                "a function's header is YAML, with `params`, `returns` and `doc`; it isn't defined",
            );
        };
        let entries = match &document.value {
            Value::Object(entries) => entries.clone(),
            Value::Null => Map::new(),
            _ => {
                return refused(
                    "a function's header is a YAML mapping, with `params`, `returns` and `doc`; it isn't defined",
                );
            }
        };
        let header_lines: Vec<&str> = header.split('\n').collect();
        let place = |line: usize, column: usize| -> Option<Location> {
            let written = header_lines.get(line.checked_sub(1)?)?;
            let (text, at) = self.source.line(start.line + line)?;
            let at = written_at(text, at, written);
            Some(Location::new(at.line, at.column + column))
        };
        let key_at = |pointer: &str| {
            let mark = document.keys.get(pointer)?;
            place(mark.line, mark.column)
        };
        let text_at = |pointer: &str| -> Option<Location> {
            let mark = document.values.get(pointer)?;
            let quoted = header_lines
                .get(mark.line.checked_sub(1)?)?
                .chars()
                .nth(mark.column)
                .is_some_and(|c| c == '"' || c == '\'');
            place(mark.line, mark.column + usize::from(quoted))
        };
        let mut problems = Vec::new();
        for key in entries
            .keys()
            .filter(|key| !HEADER_KEYS.contains(&key.as_str()))
        {
            problems.push(Diagnostic::new(
                Code::F009,
                key_at(&format!("/{key}")).unwrap_or(start.into()),
                format!("a function's header takes `params`, `returns` and `doc`, not `{key}`; the function isn't defined"),
            ));
        }
        let returns = match entries.get("returns") {
            None => {
                problems.push(Diagnostic::new(
                    Code::F009,
                    start.into(),
                    "a function's header needs `returns`, the type it gives; it isn't defined",
                ));
                None
            }
            Some(Value::String(text)) => Some(FunctionType::of(text)),
            Some(_) => {
                problems.push(Diagnostic::new(
                    Code::F009,
                    text_at("/returns").unwrap_or(start.into()),
                    "`returns` is a type, such as `string` or `list<int>`; the function isn't defined",
                ));
                None
            }
        };
        let doc = match entries.get("doc") {
            None => None,
            Some(Value::String(doc)) => Some(doc.clone()),
            Some(_) => {
                problems.push(Diagnostic::new(
                    Code::W127,
                    text_at("/doc").unwrap_or(start.into()),
                    "the function's `doc` isn't a string, so it is ignored",
                ));
                None
            }
        };
        let params = entries
            .get("params")
            .and_then(Value::as_object)
            .map(|params| {
                params
                    .iter()
                    .map(|(name, written)| {
                        let at = text_at(&type_pointer(&format!("/params/{name}"), written));
                        function_param(name, written, at)
                    })
                    .collect()
            })
            .unwrap_or_default();
        FunctionSignature {
            params,
            returns,
            doc,
            returns_at: text_at("/returns"),
            problems,
        }
    }
}

/// A function's param, a declaration of spec §7.3 whose type may be one of CEL's (`int`, `list<T>`, …); `type_at`
/// is where its type is written.
fn function_param(name: &str, written: &Value, type_at: Option<Location>) -> FunctionParam {
    let declared = declaration(name, written, type_at);
    let type_text = written.as_str().map_or_else(
        || written.get("type").and_then(Value::as_str).unwrap_or(""),
        |short| split_default(short).map_or(short, |(type_text, _)| type_text),
    );
    let type_text = type_text.trim();
    let type_text = type_text.strip_suffix('?').unwrap_or(type_text);
    FunctionParam {
        name: declared.name,
        declared: FunctionType::of(type_text),
        optional: declared.optional,
        default: declared.default,
        doc: declared.doc,
        type_at,
    }
}

/// Where `written`, a line of a fence's content, starts on the document's `line`, which starts at `at`: past what
/// the fence's container (a list item, a quote) puts before it.
fn written_at(line: &str, at: Point, written: &str) -> Location {
    let before = line.chars().count().saturating_sub(written.chars().count());
    right(at, before).into()
}

/// Where `word` is on the fence's line `(line, at)`: the first attribute that is it (`whole`) or starts with it.
fn word_at((line, at): (&str, Point), word: &str, whole: bool) -> Option<Location> {
    let mut column = 0;
    for token in line.split(char::is_whitespace) {
        let found = if whole {
            token == word
        } else {
            token.starts_with(word)
        };
        if found {
            return Some(right(at, column).into());
        }
        column += token.chars().count() + 1;
    }
    None
}

#[cfg(test)]
mod tests;
