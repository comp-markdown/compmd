//! `refactor.extract` on a selection ([refactorings], decision 4, Q3): the selection becomes a new `compmd`
//! component, `myComponent` (`myComponent2` when that is taken), and a use of it where it was.
//!
//! - **Blocks** (whole lines, whole blocks of the document): a definition fence with `slots: []`, its body the selected
//!   text, after the document's last definition fence, or before its first block after the frontmatter; the
//!   selection becomes the leaf `:: myComponent[<its first sentence>]`.
//! - **Inline text** (within one line): the body is the selected text, and the selection becomes
//!   `:myComponent[<the selected text>]`.
//! - **Into a file of its own:** the same definition in `myComponent.comp.md`, which exports it, and an import of it
//!   (the server writes the file, as for a definition).
//!
//! A selection that reads the document's own data (`md.doc`, `md.data`) is offered disabled, since in the new
//! component that would read the component's. In VS Code the editor's rename starts on the new name at once.
//!
//! [refactorings]: https://github.com/comp-markdown/compmd/blob/main/docs/refactorings.md

use compmd::Processor;
use compmd::processor::Expanded;
use compmd::tree::Node;
use lsp_types::{
    CodeAction, CodeActionDisabled, CodeActionKind, Command, Position, Range, TextEdit,
};
use serde_json::{Value, json};

use super::extract_definition::{WRITE_NEW_FILE, component_file, used_in};
use super::{RequestContext, editing};
use crate::features::import_edit::adding_import;
use crate::features::link_targets::uri_of;

/// The command, run by the VS Code extension, that starts the editor's rename at a place: a document's URI and a
/// position.
pub(crate) const RENAME_AT: &str = "compmd.renameAt";

/// The extractions of the selection `range`: into the document, and into a file of its own.
pub(super) fn extract_selection(range: Range, asked: &RequestContext) -> Vec<CodeAction> {
    extractions(range, asked).unwrap_or_default()
}

fn extractions(range: Range, asked: &RequestContext) -> Option<Vec<CodeAction>> {
    let processor = asked.processor.filter(|_| range.start != range.end)?;
    let selection = Selection::of(range, processor, asked)?;
    let name = new_name(processor);
    if selection.text.contains("md.doc") || selection.text.contains("md.data") {
        return Some(vec![CodeAction {
            title: format!("Extract into `{name}`"),
            kind: Some(CodeActionKind::REFACTOR_EXTRACT),
            disabled: Some(CodeActionDisabled {
                reason: "the selection reads the document's own data (`md.doc`, `md.data`), which a component would read as its own".to_owned(),
            }),
            ..CodeAction::default()
        }]);
    }
    let mut actions = vec![into_document(&selection, &name, processor, asked)];
    actions.extend(into_file(&selection, &name, processor, asked));
    Some(actions)
}

/// What is selected, and how it is used once extracted.
struct Selection {
    /// The selected text, as written.
    text: String,
    /// Where it is.
    range: Range,
    /// Whether it is whole blocks, used as a leaf, or text in a line, used inline.
    blocks: bool,
    /// The fallback of its use.
    fallback: String,
    /// Its first and last line (from 1).
    lines: (usize, usize),
}

impl Selection {
    /// The selection `range` in the document `processor` processed, when it is whole blocks or text within a line.
    fn of(range: Range, processor: &Processor<Expanded>, asked: &RequestContext) -> Option<Self> {
        let lines: Vec<&str> = asked.text.split('\n').collect();
        let (first, last) = (range.start.line as usize, range.end.line as usize);
        let ends_line = |position: Position| {
            position.character == 0
                || lines
                    .get(position.line as usize)
                    .is_some_and(|line| asked.encoding.units(line) == position.character)
        };
        let start = asked.offset(range.start);
        let end = asked.offset(range.end);
        let text: String = asked.text.chars().skip(start).take(end - start).collect();
        let whole_lines =
            range.start.character == 0 && ends_line(range.end) && !text.trim().is_empty();
        if whole_lines {
            // A selection that ends at a line's start ends on the line before it.
            let last = if range.end.character == 0 {
                last.checked_sub(1)?
            } else {
                last
            };
            let nodes = blocks_on(processor, first + 1, last + 1)?;
            let text = lines.get(first..=last)?.join("\n");
            let fallback = first_sentence(
                &nodes
                    .iter()
                    .map(|node| plain_text(node))
                    .collect::<Vec<_>>()
                    .join(" "),
            );
            return Some(Self {
                text,
                range: Range {
                    start: Position::new(range.start.line, 0),
                    end: Position::new(
                        u32::try_from(last).ok()?,
                        asked.encoding.units(lines[last]),
                    ),
                },
                blocks: true,
                fallback: escaped(&fallback),
                lines: (first + 1, last + 1),
            });
        }
        if first != last || text.contains(['[', ']']) || text.trim().is_empty() {
            return None;
        }
        let in_text = processor.tree().children.iter().any(|node| {
            matches!(
                node,
                Node::Paragraph(_)
                    | Node::Heading(_)
                    | Node::List(_)
                    | Node::Blockquote(_)
                    | Node::Table(_)
            ) && node
                .position()
                .is_some_and(|at| (at.start.line..=at.end.line).contains(&(first + 1)))
        });
        in_text.then(|| Self {
            fallback: text.clone(),
            text,
            range,
            blocks: false,
            lines: (first + 1, first + 1),
        })
    }

    /// Its use, named `name`.
    fn use_of(&self, name: &str) -> String {
        if self.blocks {
            format!(":: {name}[{}]", self.fallback)
        } else {
            format!(":{name}[{}]", self.fallback)
        }
    }

    /// The definition fence of `name` with its body, in a fence longer than any it holds.
    fn definition(&self, name: &str) -> String {
        let longest = self
            .text
            .lines()
            .map(|line| line.trim_start().chars().take_while(|c| *c == '`').count())
            .max()
            .unwrap_or(0);
        let fence = "`".repeat((longest + 1).max(3));
        format!(
            "{fence}compmd component={name}\nslots: []\n---\n{}\n{fence}",
            self.text
        )
    }
}

/// The document's top-level blocks on lines `first` to `last` (from 1), when they are whole there and can move into a
/// component's body.
fn blocks_on(processor: &Processor<Expanded>, first: usize, last: usize) -> Option<Vec<&Node>> {
    let nodes: Vec<&Node> = processor
        .tree()
        .children
        .iter()
        .filter(|node| {
            node.position()
                .is_some_and(|at| at.start.line <= last && first <= at.end.line)
        })
        .collect();
    let starts = nodes.first()?.position()?.start.line == first;
    // A block that ends at a line's start (a list, past its last item's line end) ends on the line before.
    let end = nodes.last()?.position()?.end;
    let ends = (if end.column == 1 {
        end.line - 1
    } else {
        end.line
    }) == last;
    let movable = nodes.iter().all(|node| {
        !matches!(
            node,
            Node::Yaml(_)
                | Node::Toml(_)
                | Node::ComponentDefinition(_)
                | Node::ComponentSignature(_)
        )
    });
    (starts && ends && movable).then_some(nodes)
}

/// The text a node holds, without its markup.
fn plain_text(node: &Node) -> String {
    match node {
        Node::Text(text) | Node::InlineCode(text) => text.value.clone(),
        other => other.children().iter().map(plain_text).collect(),
    }
}

/// The first sentence of `text`: up to its first `.`, `!` or `?` before a space, or all of it.
fn first_sentence(text: &str) -> String {
    let chars: Vec<char> = text.chars().collect();
    let end = (0..chars.len())
        .find(|&at| {
            matches!(chars[at], '.' | '!' | '?')
                && chars.get(at + 1).is_none_or(|c| c.is_whitespace())
        })
        .map_or(chars.len(), |at| at + 1);
    chars[..end].iter().collect::<String>().trim().to_owned()
}

/// `text` with its brackets escaped, for a fallback.
fn escaped(text: &str) -> String {
    text.replace('[', "\\[").replace(']', "\\]")
}

/// `myComponent`, or `myComponent2`, … when the document can name it already.
fn new_name(processor: &Processor<Expanded>) -> String {
    let named: Vec<String> = processor
        .components()
        .groups
        .into_iter()
        .flat_map(|group| group.components)
        .map(|component| component.name)
        .collect();
    // One more than the names it can name is always free.
    std::iter::once("myComponent".to_owned())
        .chain((2..=named.len() + 2).map(|n| format!("myComponent{n}")))
        .find(|name| !named.contains(name))
        .unwrap_or_default()
}

/// Where a new definition goes: after the document's last definition fence, with a blank line before it; else before
/// its first block after the frontmatter, with a blank line after it.
fn definition_place(processor: &Processor<Expanded>) -> (u32, bool) {
    let children = &processor.tree().children;
    let after_definitions = children
        .iter()
        .filter(|node| matches!(node, Node::ComponentDefinition(_)))
        .filter_map(Node::position)
        .map(|at| at.end.line)
        .max();
    if let Some(line) = after_definitions {
        return (u32::try_from(line).unwrap_or(u32::MAX), true);
    }
    let first_block = children
        .iter()
        .find(|node| !matches!(node, Node::Yaml(_) | Node::Toml(_)))
        .and_then(Node::position)
        .map_or(0, |at| at.start.line - 1);
    (u32::try_from(first_block).unwrap_or(u32::MAX), false)
}

/// The extraction into a definition in the document.
fn into_document(
    selection: &Selection,
    name: &str,
    processor: &Processor<Expanded>,
    asked: &RequestContext,
) -> CodeAction {
    let (line, after) = definition_place(processor);
    let definition = selection.definition(name);
    let use_edit = TextEdit {
        range: selection.range,
        new_text: selection.use_of(name),
    };
    let edits = if selection.range.start == Position::new(line, 0) && !after {
        // The definition goes where the selection starts: one edit, the definition then the use.
        vec![TextEdit {
            range: selection.range,
            new_text: format!("{definition}\n\n{}", selection.use_of(name)),
        }]
    } else {
        let at = Position::new(line, 0);
        let inserted = if after {
            format!("\n{definition}\n")
        } else {
            format!("{definition}\n\n")
        };
        vec![
            TextEdit {
                range: Range { start: at, end: at },
                new_text: inserted,
            },
            use_edit,
        ]
    };
    let command = asked.editor_renames.then(|| Command {
        title: format!("Rename `{name}`"),
        command: RENAME_AT.to_owned(),
        arguments: Some(vec![
            Value::String(asked.uri.as_str().to_owned()),
            json!(renamed_at(selection, line, &definition)),
        ]),
    });
    CodeAction {
        title: format!("Extract into `{name}`"),
        kind: Some(CodeActionKind::REFACTOR_EXTRACT),
        edit: Some(editing(asked, edits)),
        command,
        ..CodeAction::default()
    }
}

/// Where the use's name is once the edits are made: its line moves down by the definition's lines and a blank line
/// when the definition goes above it (at `line`); the name follows the use's colons.
fn renamed_at(selection: &Selection, line: u32, definition: &str) -> Position {
    let added = u32::try_from(definition.lines().count()).unwrap_or(0) + 1;
    let moved = if line <= selection.range.start.line {
        added
    } else {
        0
    };
    let colons = if selection.blocks { 3 } else { 1 };
    Position::new(
        selection.range.start.line + moved,
        selection.range.start.character + colons,
    )
}

/// The extraction into a component file of its own, imported; `None` while that file is there.
fn into_file(
    selection: &Selection,
    name: &str,
    processor: &Processor<Expanded>,
    asked: &RequestContext,
) -> Option<CodeAction> {
    let file_name = format!("{name}.comp.md");
    let file = asked.path.parent()?.join(&file_name);
    if file.exists() {
        return None;
    }
    let used = used_in(processor, asked.text, selection.lines.0, selection.lines.1);
    let new_text = component_file(name, &selection.definition(name), asked, &used);
    let import = adding_import(
        asked.text,
        processor.tree(),
        &format!("./{file_name}"),
        name,
    )?;
    let use_edit = TextEdit {
        range: selection.range,
        new_text: selection.use_of(name),
    };
    Some(CodeAction {
        title: format!("Extract into {file_name}"),
        kind: Some(CodeActionKind::REFACTOR_EXTRACT),
        edit: Some(editing(asked, vec![import, use_edit])),
        command: Some(Command {
            title: format!("Write {file_name}"),
            command: WRITE_NEW_FILE.to_owned(),
            arguments: Some(vec![
                Value::String(uri_of(&file)?.as_str().to_owned()),
                Value::String(new_text),
            ]),
        }),
        ..CodeAction::default()
    })
}

#[cfg(test)]
mod tests;
