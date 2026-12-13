//! `refactor.inline` at a use of a `compmd` component the document defines, or imports from a `.comp.md` file
//! ([refactorings], decision 2): the use is replaced by its definition's body, written as the source it expands to.
//!
//! - `{{param}}` becomes the argument's text, or its default; `{{md.slot}}` and `{{md.slot.<name>}}` the slot's content
//!   as written; `{{md.fallback}}` the fallback.
//! - Relative headings are shifted to the level the use sits under (spec §7.2), unless the signature has
//!   `headings: absolute`.
//! - When the fence or the use has params for the component's box, the body goes inside `::: box {…}`, the fence's
//!   params first (spec §9.2).
//! - An inline use becomes its body's paragraph.
//!
//! Offered disabled when the body needs the definition's scope: a param or `md.slots` in an expression, an argument
//! given as an expression, a body with definitions of its own, or an imported body that reads its own document. The
//! definition is kept, since other uses may need it.
//!
//! [refactorings]: https://github.com/comp-markdown/compmd/blob/main/docs/refactorings.md

use compmd::tree::{
    Container, DefaultValue, Definition, Headings, Leaf, Node, Param, ParamValue, StringPart,
};
use lsp_types::{CodeAction, CodeActionDisabled, CodeActionKind, Position, Range, TextEdit};
use serde_json::Value;

use super::frontmatter::Frontmatter;
use super::leaf_container::{Component, component_at, container_lines, leaf_lines};
use super::{RequestContext, editing};
use crate::project_index::processed_alone;

/// The inlining of the use at the start of `range`.
pub(super) fn inline_use(range: Range, asked: &RequestContext) -> Option<CodeAction> {
    let processor = asked.processor?;
    let offset = asked.offset(range.start);
    let used = match inline_at(&processor.tree().children, offset) {
        Some(inline) => Use::Inline(inline),
        None => match component_at(&processor.tree().children, range.start.line as usize + 1)? {
            Component::Leaf(leaf) => Use::Leaf(leaf),
            Component::Container(container) => Use::Container(container),
        },
    };
    let source = DefinitionSource::of(used.name(), asked)?;
    let title = format!("Inline `{}`", used.name());
    let inlined = match Inlining::new(&used, &source, asked) {
        Ok(inlining) => inlining.edit(asked),
        Err(reason) => Err(reason),
    };
    Some(match inlined {
        Ok(edit) => CodeAction {
            title,
            kind: Some(CodeActionKind::REFACTOR_INLINE),
            edit: Some(editing(asked, vec![edit])),
            ..CodeAction::default()
        },
        Err(reason) => CodeAction {
            title,
            kind: Some(CodeActionKind::REFACTOR_INLINE),
            disabled: Some(CodeActionDisabled { reason }),
            ..CodeAction::default()
        },
    })
}

/// A use of a component.
enum Use<'a> {
    Leaf(&'a Leaf),
    Inline(&'a Leaf),
    Container(&'a Container),
}

impl Use<'_> {
    fn name(&self) -> &str {
        match self {
            Self::Leaf(leaf) | Self::Inline(leaf) => &leaf.name,
            Self::Container(container) => &container.name,
        }
    }

    fn params(&self) -> &[Param] {
        match self {
            Self::Leaf(leaf) | Self::Inline(leaf) => &leaf.params,
            Self::Container(container) => &container.params,
        }
    }

    /// The line (from 1) it starts on.
    fn first_line(&self) -> usize {
        match self {
            Self::Leaf(leaf) | Self::Inline(leaf) => leaf.position,
            Self::Container(container) => container.position,
        }
        .map_or(1, |at| at.start.line)
    }
}

/// The innermost inline component whose text holds the code point `offset`.
fn inline_at(nodes: &[Node], offset: usize) -> Option<&Leaf> {
    nodes.iter().find_map(|node| {
        let holds = node
            .position()
            .is_some_and(|at| at.start.offset <= offset && offset < at.end.offset);
        if !holds {
            return None;
        }
        match node {
            Node::ComponentContainer(container) => {
                inline_at(&container.children, offset).or_else(|| {
                    container
                        .slots
                        .iter()
                        .find_map(|slot| inline_at(&slot.children, offset))
                })
            }
            Node::ComponentInline(inline) => inline_at(&inline.fallback, offset).or(Some(inline)),
            other => inline_at(other.children(), offset),
        }
    })
}

/// A `compmd` definition and the text of the document it is in.
struct DefinitionSource {
    definition: Definition,
    text: String,
    /// Whether another file defines it.
    imported: bool,
}

impl DefinitionSource {
    /// The definition of the component the document names `name`: its own, or one an import of a `.comp.md` file
    /// gives.
    fn of(name: &str, asked: &RequestContext) -> Option<Self> {
        let processor = asked.processor?;
        if let Some(definition) = compmd_definition(&processor.tree().children, name) {
            return Some(Self {
                definition: definition.clone(),
                text: asked.text.to_owned(),
                imported: false,
            });
        }
        let (from, exported) = imported_from(name, asked)?;
        let path = asked.path.parent()?.join(&from);
        let text = std::fs::read_to_string(&path).ok()?;
        let other = processed_alone(&path, &text, false);
        let defined = defined_as(&exported, &text, &other).unwrap_or(exported);
        let definition = compmd_definition(&other.tree().children, &defined)?.clone();
        Some(Self {
            definition,
            text,
            imported: true,
        })
    }

    /// The body as written, after the signature's `---`.
    fn body(&self) -> Option<String> {
        let position = self.definition.position?;
        let lines: Vec<&str> = self.text.split('\n').collect();
        let inside = lines.get(position.start.line..position.end.line - 1)?;
        let rule = inside.iter().position(|line| line.trim_end() == "---")?;
        Some(inside[rule + 1..].join("\n"))
    }
}

/// The `compmd` definition fence of `name` among `nodes`.
fn compmd_definition<'a>(nodes: &'a [Node], name: &str) -> Option<&'a Definition> {
    nodes.iter().find_map(|node| match node {
        Node::ComponentDefinition(definition)
            if definition.name == name && definition.language == "compmd" =>
        {
            Some(definition)
        }
        _ => None,
    })
}

/// The `.comp.md` file an import of the document takes `name` from, and the name it exports it under.
fn imported_from(name: &str, asked: &RequestContext) -> Option<(String, String)> {
    let frontmatter = Frontmatter::of_text(asked.text, asked.processor?.tree(), asked.encoding)?;
    let imports = frontmatter.value.get("md")?.get("import")?.as_array()?;
    imports.iter().find_map(|import| {
        let from = import.get("from")?.as_str()?;
        if !from.starts_with('.') || !from.ends_with(".comp.md") {
            return None;
        }
        import.get("names")?.as_array()?.iter().find_map(|entry| {
            let (exported, local) = match entry {
                Value::String(exported) => (exported.as_str(), exported.as_str()),
                entry => {
                    let exported = entry.get("name")?.as_str()?;
                    (
                        exported,
                        entry.get("as").and_then(Value::as_str).unwrap_or(exported),
                    )
                }
            };
            (local == name).then(|| (from.to_owned(), exported.to_owned()))
        })
    })
}

/// The local definition a file exports as `exported`, when its `md.export` renames it.
fn defined_as(
    exported: &str,
    text: &str,
    processor: &compmd::Processor<compmd::processor::Expanded>,
) -> Option<String> {
    let frontmatter =
        Frontmatter::of_text(text, processor.tree(), crate::encoding::Encoding::Utf16)?;
    let names = frontmatter
        .value
        .get("md")?
        .get("export")?
        .get("names")?
        .as_array()?
        .clone();
    names.iter().find_map(|entry| {
        let defined = entry.get("name")?.as_str()?;
        (entry.get("as").and_then(Value::as_str) == Some(exported)).then(|| defined.to_owned())
    })
}

/// What the use becomes, before it is written in place.
struct Inlining<'a> {
    used: &'a Use<'a>,
    /// The body, with its interpolations of the use replaced.
    body: String,
    /// The box's params as written, the fence's first, when there are any.
    box_params: Vec<String>,
}

impl<'a> Inlining<'a> {
    /// The inlining of `used` by `source`, or why it can't be.
    fn new(
        used: &'a Use<'a>,
        source: &DefinitionSource,
        asked: &RequestContext,
    ) -> Result<Self, String> {
        let body = source.body().ok_or("its definition has no body")?;
        let signature = source.definition.signature.clone().unwrap_or_default();
        let declared: Vec<&str> = signature
            .params
            .iter()
            .map(|param| param.name.as_str())
            .collect();
        if let Some(refusal) = refusal(used, source, &body, &declared) {
            return Err(refusal.to_owned());
        }
        let argument = |name: &str| -> String {
            used.params()
                .iter()
                .find(|param| param.key.as_deref() == Some(name) && param.breakpoint.is_none())
                .and_then(|param| value_text(&param.value))
                .or_else(|| {
                    signature
                        .params
                        .iter()
                        .find(|param| param.name == name)
                        .and_then(|param| param.default.as_ref())
                        .and_then(default_text)
                })
                .unwrap_or_default()
        };
        // The body's own headings are shifted before the slots go in: the caller wrote theirs (spec §7.2).
        let level = match signature.headings {
            Headings::Relative => asked.processor.map_or(0, |processor| {
                heading_level_before(&processor.tree().children, used.first_line())
            }),
            Headings::Absolute => 0,
        };
        let body = shifted(&body, level).join("\n");
        let slot = |name: Option<&str>| slot_text(used, name, asked).unwrap_or_default();
        let fallback = match used {
            Use::Leaf(leaf) | Use::Inline(leaf) => nodes_text(&leaf.fallback, asked.text),
            Use::Container(_) => String::new(),
        };
        let body = interpolated(&body, |path| match path {
            "md.slot" => Some(slot(None)),
            "md.fallback" => Some(fallback.clone()),
            path => match path.strip_prefix("md.slot.") {
                Some(name) => Some(slot(Some(name))),
                None if declared.contains(&path) => Some(argument(path)),
                None => None,
            },
        });
        let mut box_params: Vec<String> = source
            .definition
            .params
            .iter()
            .filter_map(|param| written(param, &source.text))
            .collect();
        box_params.extend(
            used.params()
                .iter()
                .filter(|param| {
                    param
                        .key
                        .as_deref()
                        .is_none_or(|key| !declared.contains(&key))
                })
                .filter_map(|param| written(param, asked.text)),
        );
        if matches!(used, Use::Inline(_)) {
            if !box_params.is_empty() {
                return Err(
                    "an inline use with params for its box can't be written without its component"
                        .to_owned(),
                );
            }
            if body.trim().contains("\n\n") {
                return Err("its body isn't one paragraph".to_owned());
            }
        }
        Ok(Self {
            used,
            body,
            box_params,
        })
    }

    /// The edit that writes the use as its body.
    fn edit(self, asked: &RequestContext) -> Result<TextEdit, String> {
        let lines: Vec<&str> = asked.text.split('\n').collect();
        if let Use::Inline(inline) = self.used {
            let position = inline.position.ok_or("the use has no place")?;
            let text = self
                .body
                .trim()
                .lines()
                .map(str::trim)
                .collect::<Vec<_>>()
                .join(" ");
            return Ok(TextEdit {
                range: asked.encoding.span(asked.text, &position),
                new_text: text,
            });
        }
        let (first, last, column) = match self.used {
            // An inline use is written above.
            Use::Leaf(leaf) | Use::Inline(leaf) => {
                let (first, last) = leaf_lines(leaf).ok_or("the use has no place")?;
                (first, last, leaf.position.map_or(1, |at| at.start.column))
            }
            Use::Container(container) => {
                let (first, last) = container_lines(container).ok_or("the use has no place")?;
                (
                    first,
                    last,
                    container.position.map_or(1, |at| at.start.column),
                )
            }
        };
        let prefix: String = lines.get(first - 1).map_or(String::new(), |line| {
            line.chars().take(column - 1).collect()
        });
        let mut body: Vec<String> = self.body.split('\n').map(str::to_owned).collect();
        if !self.box_params.is_empty() {
            body.insert(0, format!("::: box {{{}}}", self.box_params.join(" ")));
            body.push("::: /box".to_owned());
        }
        let new_text = body
            .iter()
            .map(|line| {
                if line.is_empty() {
                    line.clone()
                } else {
                    format!("{prefix}{line}")
                }
            })
            .collect::<Vec<_>>()
            .join("\n");
        let end_line = lines.get(last - 1).ok_or("the use has no place")?;
        Ok(TextEdit {
            range: Range {
                start: Position::new(u32::try_from(first - 1).unwrap_or(u32::MAX), 0),
                end: Position::new(
                    u32::try_from(last - 1).unwrap_or(u32::MAX),
                    asked.encoding.units(end_line),
                ),
            },
            new_text,
        })
    }
}

/// Why `used`, with the `body` of `source` that declares the params `declared`, can't be inlined as it is written;
/// `None` when nothing in it stops it.
fn refusal(
    used: &Use<'_>,
    source: &DefinitionSource,
    body: &str,
    declared: &[&str],
) -> Option<&'static str> {
    let params = used.params();
    if params
        .iter()
        .any(|param| matches!(param.value, ParamValue::Expr(_)))
    {
        return Some("an argument is an expression, which its body would read in another scope");
    }
    if body.contains("md.slots") {
        return Some("its body reads `md.slots`, which only an invocation has");
    }
    if body.contains("component=") {
        return Some("its body has definitions of its own");
    }
    if source.imported && body.contains("md.doc") {
        return Some("its body reads its own document (`md.doc`)");
    }
    if expressions(body).any(|expression| declared.iter().any(|name| has_word(expression, name))) {
        return Some("its body uses a param in an expression");
    }
    if params
        .iter()
        .any(|param| value_text(&param.value).is_none())
    {
        return Some("a param is written in a form this server doesn't know");
    }
    None
}

/// The expressions of `body`'s param lists, `key=(…)`, without their parentheses.
fn expressions(body: &str) -> impl Iterator<Item = &str> {
    body.match_indices("=(").filter_map(|(at, _)| {
        let rest = &body[at + 2..];
        let mut depth = 1;
        let end = rest.char_indices().find_map(|(index, c)| {
            match c {
                '(' => depth += 1,
                ')' => depth -= 1,
                _ => {}
            }
            (depth == 0).then_some(index)
        })?;
        Some(&rest[..end])
    })
}

/// Whether `text` holds `word` on its own, not inside a longer name.
fn has_word(text: &str, word: &str) -> bool {
    let is_name = |c: char| c.is_alphanumeric() || matches!(c, '_' | '-' | '.');
    text.match_indices(word).any(|(at, _)| {
        text[..at].chars().next_back().is_none_or(|c| !is_name(c))
            && text[at + word.len()..]
                .chars()
                .next()
                .is_none_or(|c| !is_name(c))
    })
}

/// `body` with each interpolation `{{path}}` that `replace` gives a text for replaced by it.
fn interpolated(body: &str, replace: impl Fn(&str) -> Option<String>) -> String {
    let mut out = String::new();
    let mut rest = body;
    while let Some(start) = rest.find("{{") {
        let Some(length) = rest[start..].find("}}") else {
            break;
        };
        let path = rest[start + 2..start + length].trim();
        out.push_str(&rest[..start]);
        match replace(path) {
            Some(text) => out.push_str(&text),
            None => out.push_str(&rest[start..start + length + 2]),
        }
        rest = &rest[start + length + 2..];
    }
    out.push_str(rest);
    out
}

/// A param value's text, as an interpolation shows it; `None` for a form of value this server doesn't know.
fn value_text(value: &ParamValue) -> Option<String> {
    let text = match value {
        ParamValue::Bare(text) | ParamValue::Json(text) | ParamValue::Expr(text) => text.clone(),
        ParamValue::String(parts) => parts
            .iter()
            .map(|part| match part {
                StringPart::Text(text) => text.value.clone(),
                StringPart::Interpolation(interpolation) => {
                    format!("{{{{{}}}}}", interpolation.path)
                }
            })
            .collect(),
        ParamValue::Flag => "true".to_owned(),
        ParamValue::Class(name) | ParamValue::Id(name) => name.clone(),
        _ => return None,
    };
    Some(text)
}

/// A default's text, as an interpolation shows it; `None` for a form of value this server doesn't know.
fn default_text(default: &DefaultValue) -> Option<String> {
    match default {
        DefaultValue::Param(value) => value_text(value),
        DefaultValue::Yaml(value) => Some(
            value
                .as_str()
                .map_or_else(|| value.to_string(), str::to_owned),
        ),
    }
}

/// A param as written in `text`.
fn written(param: &Param, text: &str) -> Option<String> {
    let at = param.position?;
    Some(
        text.chars()
            .skip(at.start.offset)
            .take(at.end.offset - at.start.offset)
            .collect(),
    )
}

/// The source of `nodes` in `text`, from the first's start to the last's end.
fn nodes_text(nodes: &[Node], text: &str) -> String {
    let (Some(first), Some(last)) = (
        nodes.first().and_then(Node::position),
        nodes.last().and_then(Node::position),
    ) else {
        return String::new();
    };
    text.chars()
        .skip(first.start.offset)
        .take(last.end.offset - first.start.offset)
        .collect()
}

/// The content of `used`'s slot `name` (the default slot for `None`), its lines without the use's indentation.
fn slot_text(used: &Use, name: Option<&str>, asked: &RequestContext) -> Option<String> {
    let Use::Container(container) = used else {
        return None;
    };
    let children = match name {
        None => &container.children,
        Some(name) => {
            &container
                .slots
                .iter()
                .find(|slot| slot.name == name)?
                .children
        }
    };
    let first = children.first()?.position()?.start.line;
    let end = children.last()?.position()?.end;
    let last = if end.column == 1 {
        end.line - 1
    } else {
        end.line
    };
    let indent = container.position?.start.column - 1;
    let lines: Vec<&str> = asked.text.split('\n').collect();
    Some(
        lines
            .get(first - 1..last)?
            .iter()
            .map(|line| {
                line.chars()
                    .skip(indent.min(line.len() - line.trim_start().len()))
                    .collect::<String>()
            })
            .collect::<Vec<_>>()
            .join("\n"),
    )
}

/// The level of the last heading before line `line` (from 1); 0 when there is none.
fn heading_level_before(nodes: &[Node], line: usize) -> u8 {
    let mut level = 0;
    for node in nodes {
        if node.position().is_some_and(|at| at.start.line >= line) {
            break;
        }
        if let Node::Heading(heading) = node {
            level = heading.depth;
        }
    }
    level
}

/// `body`'s lines, its ATX headings outside code shifted down by `level` (at most to 6).
fn shifted(body: &str, level: u8) -> Vec<String> {
    let mut fence: Option<String> = None;
    body.split('\n')
        .map(|line| {
            let trimmed = line.trim_start();
            let marker: String = trimmed
                .chars()
                .take_while(|c| matches!(c, '`' | '~'))
                .collect();
            if marker.len() >= 3 {
                match &fence {
                    Some(open) if marker.starts_with(open.as_str()) => fence = None,
                    None => fence = Some(marker),
                    _ => {}
                }
                return line.to_owned();
            }
            let hashes = trimmed.chars().take_while(|c| *c == '#').count();
            let is_heading = (1..=6).contains(&hashes)
                && trimmed[hashes..]
                    .chars()
                    .next()
                    .is_none_or(char::is_whitespace);
            if fence.is_some() || !is_heading || level == 0 {
                return line.to_owned();
            }
            let depth = (hashes + usize::from(level)).min(6);
            format!("{}{}", "#".repeat(depth), &trimmed[hashes..])
        })
        .collect()
}

#[cfg(test)]
mod tests;
