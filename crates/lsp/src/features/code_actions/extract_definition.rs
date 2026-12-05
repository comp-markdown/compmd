//! `refactor.extract` at a `compmd` definition fence ([refactorings], decision 5): the fence moves to `<name>.comp.md`
//! beside the document, which exports it, with the imports its body uses, and the document imports it. An
//! `md.export` entry for it in the document stays, as a re-export (spec §6.2). Offered while that file isn't there.
//!
//! The document's edit is the action's own; the new file is written by the server (the command
//! [`WRITE_NEW_FILE`]), since some editors leave a file an edit creates unsaved ([refactorings], Q4).
//!
//! [refactorings]: https://github.com/comp-markdown/compmd/blob/main/docs/refactorings.md

use std::collections::HashSet;

use compmd::tokens::TokenKind;
use compmd::tree::Node;
use lsp_types::{CodeAction, CodeActionKind, Command, Range, TextEdit};
use serde_json::{Map, Value, json};

use super::frontmatter::Frontmatter;
use super::{RequestContext, editing};
use crate::features::import_edit::adding_import;
use crate::features::link_targets::uri_of;

/// The command that writes a new file: its URI and its text, refused when the file is there.
pub(crate) const WRITE_NEW_FILE: &str = "compmd.writeNewFile";

/// The extraction of the `compmd` definition fence `range` starts in.
pub(super) fn extract_definition(range: Range, asked: &RequestContext) -> Option<CodeAction> {
    let processor = asked.processor?;
    let line = range.start.line as usize + 1;
    let definition = processor
        .tree()
        .children
        .iter()
        .find_map(|node| match node {
            Node::ComponentDefinition(definition)
                if definition.language == "compmd"
                    && definition
                        .position
                        .is_some_and(|at| (at.start.line..=at.end.line).contains(&line)) =>
            {
                Some(definition)
            }
            _ => None,
        })?;
    let file_name = format!("{}.comp.md", definition.name);
    let file = asked.path.parent()?.join(&file_name);
    if file.exists() {
        return None;
    }
    let position = definition.position?;
    let lines: Vec<&str> = asked.text.lines().collect();
    let fence = lines
        .get(position.start.line - 1..position.end.line)?
        .join("\n");
    let used = used_in(
        processor,
        asked.text,
        position.start.line,
        position.end.line,
    );
    let new_text = component_file(&definition.name, &fence, asked, &used);
    let import = adding_import(
        asked.text,
        processor.tree(),
        &format!("./{file_name}"),
        &definition.name,
    )?;
    // The fence's lines go, with the blank line after them.
    let last = if lines
        .get(position.end.line)
        .is_some_and(|line| line.trim().is_empty())
    {
        position.end.line
    } else {
        position.end.line - 1
    };
    let removed = TextEdit {
        range: Range {
            start: lsp_types::Position::new(u32::try_from(position.start.line - 1).ok()?, 0),
            end: lsp_types::Position::new(u32::try_from(last + 1).ok()?, 0),
        },
        new_text: String::new(),
    };
    Some(CodeAction {
        title: format!("Extract `{}` into {file_name}", definition.name),
        kind: Some(CodeActionKind::REFACTOR_EXTRACT),
        edit: Some(editing(asked, vec![import, removed])),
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

/// The component names written on lines `first` to `last` (from 1) of `text`, which `processor` processed.
pub(super) fn used_in(
    processor: &compmd::Processor<compmd::processor::Expanded>,
    text: &str,
    first: usize,
    last: usize,
) -> HashSet<String> {
    let lines: Vec<&str> = text.split('\n').collect();
    processor
        .tokens()
        .into_iter()
        .filter(|token| token.kind == TokenKind::ComponentName)
        .filter(|token| (first..=last).contains(&token.range.start.line))
        .filter_map(|token| {
            let line = lines.get(token.range.start.line.checked_sub(1)?)?;
            let start = token.range.start.column.checked_sub(1)?;
            let length = token.range.end?.column.checked_sub(start + 1)?;
            Some(line.chars().skip(start).take(length).collect())
        })
        .collect()
}

/// The text of the component file of `name`: a frontmatter that exports it and imports what its body uses of the
/// document's imports (`used`), then its definition `fence`.
pub(super) fn component_file(
    name: &str,
    fence: &str,
    asked: &RequestContext,
    used: &HashSet<String>,
) -> String {
    let imports: Vec<Value> = asked
        .processor
        .and_then(|processor| Frontmatter::of_text(asked.text, processor.tree(), asked.encoding))
        .and_then(|frontmatter| {
            frontmatter
                .value
                .get("md")?
                .get("import")?
                .as_array()
                .cloned()
        })
        .unwrap_or_default()
        .into_iter()
        .filter_map(|import| taking(import, used))
        .collect();
    let mut md = Map::new();
    md.insert("version".into(), json!(1));
    if !imports.is_empty() {
        md.insert("import".into(), Value::Array(imports));
    }
    md.insert("export".into(), json!({ "names": [name] }));
    let frontmatter =
        super::frontmatter::written_yaml(&Map::from_iter([("md".to_owned(), Value::Object(md))]));
    format!("---\n{frontmatter}---\n\n{fence}\n")
}

/// `import` with only the names `used` holds; `None` when it keeps none.
fn taking(mut import: Value, used: &HashSet<String>) -> Option<Value> {
    let names = import.get_mut("names")?.as_array_mut()?;
    names.retain(|entry| {
        entry
            .as_str()
            .or_else(|| {
                entry
                    .get("as")
                    .or_else(|| entry.get("name"))
                    .and_then(Value::as_str)
            })
            .is_some_and(|name| used.contains(name))
    });
    if names.is_empty() {
        return None;
    }
    if let Some(import) = import.as_object_mut() {
        import.remove("fonts");
    }
    Some(import)
}

#[cfg(test)]
mod tests;
