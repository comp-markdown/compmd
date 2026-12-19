//! Fenced code with `component=` in its info string: component definitions and signature fences (spec §7, §7.3).

use super::documentation::{DocumentationKeys, Places};
use super::params::{self, is_name};
use super::source::right;
use super::yaml;
use super::{Converter, Labels};
use crate::diagnostic::Location;
use crate::tree::{
    Declaration, DeclaredType, DefaultValue, Definition, DefinitionBody, ExampleLines, Headings,
    Node, Param, Point, Position, Print, Signature, SignatureFence, SlotDeclaration, SlotTemplate,
    TypeName, UnquotedDefault, strings,
};
use markdown::mdast;
use serde_json::Value;

impl Converter<'_, '_> {
    /// The definition or signature fence `code` is, if its info string names a component; or the function fence it
    /// is, if it names a function (spec §7.9).
    pub(super) fn definition(
        &mut self,
        code: &mdast::Code,
        position: Option<Position>,
    ) -> Option<Node> {
        let meta = code.meta.as_deref().unwrap_or("");
        let attributes: Vec<&str> = meta[..meta.find('{').unwrap_or(meta.len())]
            .split_whitespace()
            .collect();
        let Some(name) = attributes.iter().find_map(|a| a.strip_prefix("component=")) else {
            return self.function(code, &attributes, position);
        };
        if !is_name(name) {
            return None;
        }
        let start = position.map_or(super::START, |position| position.start);
        let fence_params = self.fence_params(start);
        let language = code.lang.clone().unwrap_or_default();
        if language != "compmd" {
            let runtime = attributes.iter().find_map(|a| a.strip_prefix("runtime="));
            return Some(Node::ComponentDefinition(Definition {
                name: name.to_string(),
                language,
                signature: None,
                params: fence_params,
                body: DefinitionBody::Host {
                    source: code.value.clone(),
                    runtime: runtime.map(str::to_string),
                },
                position,
            }));
        }
        if attributes.contains(&"signature") {
            // Whether the component's definition fence styles its box too (F036) is known once it is resolved.
            return Some(Node::ComponentSignature(SignatureFence {
                name: name.to_string(),
                signature: self.signature(&code.value, start.line + 1),
                params: fence_params,
                position,
            }));
        }
        let lines: Vec<&str> = code.value.split('\n').collect();
        let separator = lines.iter().position(|line| *line == "---");
        let (header, children) = match separator {
            Some(index) => {
                let body = lines[index + 1..].join("\n");
                let body_line = start.line + 2 + index;
                let origin = self
                    .source
                    .line(body_line)
                    .map_or(start, |(_, origin)| origin);
                (
                    lines[..index].join("\n"),
                    self.placed(&body, origin, &Labels::NONE)
                        .document(false)
                        .children,
                )
            }
            None => (code.value.clone(), Vec::new()),
        };
        Some(Node::ComponentDefinition(Definition {
            name: name.to_string(),
            language,
            signature: self.signature(&header, start.line + 1),
            params: fence_params,
            body: DefinitionBody::Compmd { children },
            position,
        }))
    }

    /// The param list that ends the info string of the fence at `start`, which styles the component's box
    /// (spec §7).
    fn fence_params(&mut self, start: Point) -> Vec<Param> {
        let (line, line_start) = self.source.line(start.line).unwrap_or(("", start));
        let chars: Vec<char> = line.chars().collect();
        let component = line
            .find("component=")
            .map_or(0, |byte| line[..byte].chars().count());
        let Some(brace) = chars[component..]
            .iter()
            .position(|c| *c == '{')
            .map(|i| component + i)
        else {
            return Vec::new();
        };
        let mut list = params::braced(&chars, brace);
        if list.broke_at.is_none() {
            let trailing = chars[list.end..].iter().position(|c| !c.is_whitespace());
            list.broke_at = trailing.map(|i| list.end + i);
        }
        let mut fence_params = Vec::new();
        self.add_params_at(&mut fence_params, list, |index| right(line_start, index));
        fence_params
    }

    /// A signature: YAML whose `params` are declarations in short or long form (spec §7.3), written from line
    /// `first` of the document; `None` when it isn't YAML.
    fn signature(&self, yaml_text: &str, first: usize) -> Option<Signature> {
        let document = yaml::parse_yaml(yaml_text).ok()?;
        let yaml_lines: Vec<&str> = yaml_text.split('\n').collect();
        // Where column `column` of the YAML's line `yaml_line` is in the document: past what the fence's container (a
        // list item, a quote) puts before each of its lines.
        let place = |yaml_line: usize, column: usize| -> Option<Location> {
            let written = yaml_lines.get(yaml_line.checked_sub(1)?)?;
            let (line, start) = self.source.line(first + yaml_line - 1)?;
            let before = line.chars().count().saturating_sub(written.chars().count());
            Some(right(start, before + column).into())
        };
        // Where the text of the value at a pointer starts in the document: past its quote.
        let text_at = |pointer: &str| -> Option<Location> {
            let mark = document.values.get(pointer)?;
            let quoted = yaml_lines
                .get(mark.line.checked_sub(1)?)?
                .chars()
                .nth(mark.column)
                .is_some_and(|c| c == '"' || c == '\'');
            place(mark.line, mark.column + usize::from(quoted))
        };
        // Where the lines of the literal block scalar at a pointer are in the document: the YAML marks it where its
        // text starts, on the line after the one its `|` ends.
        let literal_at = |pointer: &str| -> Option<ExampleLines> {
            let mark = document.values.get(pointer)?;
            let header = yaml_lines.get(mark.line.checked_sub(2)?)?.trim_end();
            let indicators = header
                .trim_end_matches(['-', '+', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
            if !indicators.ends_with('|') {
                return None;
            }
            let start = place(mark.line, mark.column)?;
            Some(ExampleLines {
                first: start.line,
                column: start.column,
            })
        };
        Some(signature(
            &document.value,
            &Places {
                text_at: &text_at,
                literal_at: &literal_at,
            },
        ))
    }
}

/// The JSON pointer where a declaration at `pointer` writes its type: the short form itself, or the long form's
/// `type`.
pub(crate) fn type_pointer(pointer: &str, written: &Value) -> String {
    if written.is_string() {
        pointer.to_string()
    } else {
        format!("{pointer}/type")
    }
}

/// A signature read from its YAML `value`; `places` gives where its values are.
fn signature(value: &Value, places: &Places) -> Signature {
    let text_at = places.text_at;
    let mut documentation = DocumentationKeys::new(places);
    let mut params: Vec<Declaration> = value
        .get("params")
        .and_then(Value::as_object)
        .map(|params| {
            params
                .iter()
                .map(|(name, declared)| {
                    let at = text_at(&type_pointer(&format!("/params/{name}"), declared));
                    let mut declaration = declaration(name, declared, at);
                    if declared.is_object() {
                        if declaration.refused_default_at.is_some() {
                            declaration.refused_default_at =
                                text_at(&format!("/params/{name}/default")).or(at);
                        }
                        documentation.text(
                            declared.get("doc"),
                            &format!("/params/{name}/doc"),
                            &format!("the param `{name}`'s `doc`"),
                        );
                        let file = declaration.declared == DeclaredType::Name(TypeName::File);
                        documentation.file_keys(name, declared, file);
                    }
                    declaration
                })
                .collect()
        })
        .unwrap_or_default();
    let doc = documentation.text(value.get("doc"), "/doc", "the signature's `doc`");
    let examples = documentation.examples(value.get("examples"));
    documentation.listing(value);
    let slots = slots(value.get("slots"), &mut documentation);
    let headings = if value.get("headings").and_then(Value::as_str) == Some("absolute") {
        Headings::Absolute
    } else {
        Headings::Relative
    };
    let renders = renders(value.get("renders"));
    if renders.is_some() && !params.iter().any(|param| param.name == CODE) {
        params.insert(0, code_declaration());
    }
    let (print, print_written) = print(value.get("print"), || text_at("/print"));
    Signature {
        params,
        slots,
        headings,
        renders,
        print,
        print_written,
        documentation: documentation.finish(doc, examples),
    }
}

/// `print`: `drawn` or `fallback` (spec §7.3), any other value printing as drawn; with where it is written, from
/// `at`, and its value as written, for W122.
fn print(
    value: Option<&Value>,
    at: impl FnOnce() -> Option<Location>,
) -> (Print, Option<(Location, String)>) {
    let Some(value) = value else {
        return (Print::Drawn, None);
    };
    let written = value
        .as_str()
        .map_or_else(|| value.to_string(), str::to_string);
    let print = Print::from_name(&written).unwrap_or_default();
    (print, at().map(|at| (at, written)))
}

/// The param a code block's text fills when a code renderer renders it (spec §7.7).
pub(crate) const CODE: &str = "code";

/// `code` as a code renderer has it without declaring it: a required string.
fn code_declaration() -> Declaration {
    Declaration {
        name: CODE.to_string(),
        declared: DeclaredType::Name(TypeName::String),
        optional: false,
        default: None,
        doc: None,
        accept: None,
        read: None,
        write: None,
        refused_at: None,
        type_at: None,
        refused_default_at: None,
        unquoted: None,
    }
}

/// `renders`: a language, or a list of names of one (spec §7.3).
fn renders(value: Option<&Value>) -> Option<Vec<String>> {
    let languages: Vec<String> = match value? {
        Value::String(language) => vec![language.clone()],
        Value::Array(languages) => languages
            .iter()
            .filter_map(Value::as_str)
            .map(str::to_string)
            .collect(),
        _ => Vec::new(),
    };
    (!languages.is_empty()).then_some(languages)
}

/// `slots`: a list of names, or a mapping from names to options, where `{each, as}` makes a template slot and `doc`
/// documents the slot; a `doc` that isn't a string is found by `misdocumented`.
fn slots(
    value: Option<&Value>,
    misdocumented: &mut DocumentationKeys,
) -> Option<Vec<SlotDeclaration>> {
    let name = |value: &Value| {
        value
            .as_str()
            .map_or_else(|| value.to_string(), str::to_string)
    };
    match value? {
        Value::Array(names) => Some(
            names
                .iter()
                .map(|n| SlotDeclaration::named(name(n)))
                .collect(),
        ),
        Value::Object(entries) => Some(
            entries
                .iter()
                .map(|(slot, options)| {
                    let template = match (
                        options.get("each").and_then(Value::as_str),
                        options.get("as").and_then(Value::as_str),
                    ) {
                        (Some(each), Some(binding)) => Some(SlotTemplate {
                            each: each.to_string(),
                            binding: binding.to_string(),
                        }),
                        _ => None,
                    };
                    SlotDeclaration {
                        name: slot.clone(),
                        template,
                        doc: misdocumented.text(
                            options.get("doc"),
                            &format!("/slots/{slot}/doc"),
                            &format!("the slot `{slot}`'s `doc`"),
                        ),
                    }
                })
                .collect(),
        ),
        _ => None,
    }
}

/// A declaration, short form (`info | warn = info`) or long form (`{type, default, doc}`); `type_at` is where its
/// type's text starts in the document, when known.
pub(crate) fn declaration(name: &str, written: &Value, type_at: Option<Location>) -> Declaration {
    if let Some(short) = written.as_str() {
        let (type_text, default, unquoted, default_at) = match split_default(short) {
            Some((type_text, written)) => {
                let text = written.trim();
                let (default, cut) = short_default(text);
                let start = short.len() - written.trim_start().len();
                let unquoted = cut
                    .then_some(type_at)
                    .flatten()
                    .map(|at| unquoted(short, start, text, at));
                let default_at = type_at
                    .map(|at| Location::new(at.line, at.column + short[..start].chars().count()));
                (type_text, default, unquoted, default_at)
            }
            None => (short, None, None, None),
        };
        let (declared, optional) = type_of(type_text);
        let refused_at = refused_at(&declared, type_text, type_at);
        return without_destination_default(
            Declaration {
                name: name.to_string(),
                declared,
                optional,
                default,
                doc: None,
                accept: None,
                read: None,
                write: None,
                refused_at,
                type_at,
                refused_default_at: None,
                unquoted,
            },
            default_at,
        );
    }
    let type_text = written.get("type").and_then(Value::as_str).unwrap_or("");
    let (declared, optional) = type_of(type_text);
    let file_key = |key: &str| {
        written
            .get(key)
            .filter(|_| declared == DeclaredType::Name(TypeName::File))
    };
    let accept = file_key("accept").and_then(strings);
    let read = file_key("read").and_then(Value::as_bool);
    let write = file_key("write")
        .and_then(Value::as_bool)
        .filter(|write| *write && writable(accept.as_deref(), read));
    let declaration = Declaration {
        accept,
        read,
        write,
        name: name.to_string(),
        refused_at: refused_at(&declared, type_text, type_at),
        type_at,
        refused_default_at: None,
        declared,
        optional,
        default: written.get("default").cloned().map(DefaultValue::Yaml),
        unquoted: None,
        doc: written
            .get("doc")
            .and_then(Value::as_str)
            .map(str::to_string),
    };
    without_destination_default(declaration, type_at)
}

/// Whether a `file` param declared `write: true`, with `accept` and `read` as given, is writable (spec §7.3): it is
/// read, and its `accept` is given and names no document's extension, so a component never writes a document.
pub(crate) fn writable(accept: Option<&[String]>, read: Option<bool>) -> bool {
    read != Some(false)
        && accept.is_some_and(|accept| {
            !accept.is_empty() && !accept.iter().any(|kind| names_document(kind))
        })
}

/// Whether `kind`, an entry of `accept`, is a document's extension, `.md` or `.comp.md`, in any case.
pub(crate) fn names_document(kind: &str) -> bool {
    let kind = kind.to_ascii_lowercase();
    kind == ".md" || kind == ".comp.md"
}

/// `declaration` without its default when it is a `file` or `url` param, which has none (spec §7.3): where it is
/// written, `default_at`, is kept for F009.
fn without_destination_default(
    mut declaration: Declaration,
    default_at: Option<Location>,
) -> Declaration {
    let destination = matches!(
        declaration.declared,
        DeclaredType::Name(TypeName::File | TypeName::Url)
    );
    if destination && declaration.default.take().is_some() {
        declaration.refused_default_at = default_at.or(declaration.type_at);
        declaration.unquoted = None;
    }
    declaration
}

/// Where the name F037 refuses in `declared` is, in `type_text`, which starts at `type_at`: the last place it is
/// written, since in `input<…>` it is the inner one.
fn refused_at(
    declared: &DeclaredType,
    type_text: &str,
    type_at: Option<Location>,
) -> Option<Location> {
    let unknown = declared.refused()?;
    let at = type_at?;
    let before = type_text
        .rfind(unknown)
        .map_or(0, |byte| type_text[..byte].chars().count());
    Some(Location::new(at.line, at.column + before))
}

/// A short form split at its `=` with white space on both sides: the type, and the default.
pub(super) fn split_default(short: &str) -> Option<(&str, &str)> {
    let bytes = short.as_bytes();
    let space = |at: usize| matches!(bytes.get(at), Some(b' ' | b'\t'));
    let equals =
        (1..bytes.len()).find(|at| bytes[*at] == b'=' && space(at - 1) && space(at + 1))?;
    Some((&short[..equals], &short[equals + 1..]))
}

/// A short form's default, read as a param value, and whether it was cut at a white space with more after it, as an
/// unquoted value with spaces is (spec §3.1).
fn short_default(text: &str) -> (Option<DefaultValue>, bool) {
    let chars: Vec<char> = format!("d={text}").chars().collect();
    let list = params::unbraced(&chars, 0);
    let cut = list.params.len() > 1;
    match (list.broke_at, list.params.into_iter().next()) {
        (None, Some(param)) => (Some(DefaultValue::Param(param.value)), cut),
        _ => (None, false),
    }
}

/// The default `text`, at byte `start` of the short form `short`, which starts at `type_at`: where it is, and where
/// what its first white space leaves out starts.
fn unquoted(short: &str, start: usize, text: &str, type_at: Location) -> UnquotedDefault {
    let column = |byte: usize| type_at.column + short[..byte].chars().count();
    let first = text.find(char::is_whitespace).unwrap_or(text.len());
    let rest = first + (text.len() - first - text[first..].trim_start().len());
    UnquotedDefault {
        at: Location::new(type_at.line, column(start)),
        text: text.to_string(),
        rest_at: Location::new(type_at.line, column(start + rest)),
    }
}

/// A type and whether it ends in `?`. `enum` is a type only inside `input<…>`: alone, it isn't one.
pub(crate) fn type_of(text: &str) -> (DeclaredType, bool) {
    let text = text.trim();
    let (text, optional) = match text.strip_suffix('?') {
        Some(required) => (required.trim(), true),
        None => (text, false),
    };
    let declared = match declared_type(text) {
        DeclaredType::Name(TypeName::Enum) => DeclaredType::Other(text.to_string()),
        declared => declared,
    };
    (declared, optional)
}

/// A type name, an enum (`a | b`), or `input<type>`.
fn declared_type(text: &str) -> DeclaredType {
    if let Some(inner) = text
        .strip_prefix("input<")
        .and_then(|t| t.strip_suffix('>'))
    {
        return DeclaredType::Input {
            input: Box::new(declared_type(inner.trim())),
        };
    }
    if text.contains('|') {
        return DeclaredType::Enum {
            members: text.split('|').map(member).collect(),
        };
    }
    DeclaredType::named(text)
}

/// An enum member as written: a name, or text with spaces in double quotes, which aren't part of it (spec §7.3,
/// `'"to do" | done = done'`).
fn member(written: &str) -> String {
    let written = written.trim();
    written
        .strip_prefix('"')
        .and_then(|inner| inner.strip_suffix('"'))
        .unwrap_or(written)
        .to_string()
}

#[cfg(test)]
mod tests;
