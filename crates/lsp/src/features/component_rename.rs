//! Rename a component ([refactorings], decisions 1 and 6): at its name where the document uses, closes or defines it,
//! every such place in the document, and its entry in the frontmatter. An imported component changes only its local
//! name (`as`), so its source is left alone. A component the document defines changes its `md.export` entry too. When
//! that changes the name other documents import, each project file that imports this one by path has its import
//! entry and its uses renamed, except for a document published by name (`export.pack`), whose public name stays
//! (`{name: <new>, as: <old>}`). A built-in, a name taken with `names: "*"`, a new name that isn't a name, and one the
//! document can already name are refused, with the reason.
//!
//! [refactorings]: https://github.com/comp-markdown/compmd/blob/main/docs/refactorings.md

use std::collections::HashMap;
use std::path::{Component, Path, PathBuf};

use compmd::Processor;
use compmd::diagnostic::Range as SourceRange;
use compmd::processor::Expanded;
use compmd::tokens::TokenKind;
use compmd::tree::Node;
use lsp_types::{Position, Range, TextEdit, Uri, WorkspaceEdit};
use serde_json::{Map, Value};

use super::RequestContext;
use super::code_actions::frontmatter::Frontmatter;
use super::link_targets::{text_of, uri_of};
use crate::encoding::Encoding;
use crate::project_index::processed_alone;

/// Why a rename is refused, as the writer reads it.
pub(crate) type Refusal = String;

/// The range of the component name at `position`, or why it can't be renamed; `None` where no component is named.
pub(crate) fn prepare_component_rename(
    position: Position,
    asked: &RequestContext,
) -> Option<Result<Range, Refusal>> {
    let processor = asked.processor?;
    let (name, range) = name_at(processor, position, asked)?;
    Some(origin(processor, &name, asked).map(|_| asked.encoding.range(asked.text, &range)))
}

/// The edits that rename the component named at `position` to `new_name`, or why they can't; `None` where no
/// component is named.
pub(crate) fn rename_component(
    position: Position,
    new_name: &str,
    asked: &RequestContext,
) -> Option<Result<WorkspaceEdit, Refusal>> {
    let processor = asked.processor?;
    let (name, _) = name_at(processor, position, asked)?;
    Some(renamed(processor, &name, new_name, asked))
}

fn renamed(
    processor: &Processor<Expanded>,
    name: &str,
    new_name: &str,
    asked: &RequestContext,
) -> Result<WorkspaceEdit, Refusal> {
    if !is_name(new_name) {
        return Err(format!(
            "`{new_name}` isn't a component name: a letter, then letters, digits, `-` and `_`"
        ));
    }
    if new_name == name {
        return Ok(WorkspaceEdit::default());
    }
    let origin = origin(processor, name, asked)?;
    let frontmatter = Frontmatter::of_text(asked.text, processor.tree(), asked.encoding);
    let imported = frontmatter
        .as_ref()
        .map(|frontmatter| imported_names(&frontmatter.value))
        .unwrap_or_default();
    if nameable(processor)
        .chain(imported)
        .any(|named| named == new_name)
    {
        return Err(format!("the document can already name `{new_name}`"));
    }
    let mut edits = Edits::new(asked.encoding);
    edits.uses(asked.uri, asked.text, processor, name, new_name);
    match origin {
        Origin::Imported => {
            let frontmatter = frontmatter.ok_or("its import isn't in a frontmatter that reads")?;
            let mut value = frontmatter.value.clone();
            rename_import(&mut value, name, new_name)?;
            edits.frontmatter(asked.uri, &frontmatter, &value)?;
        }
        Origin::Defined => {
            if let Some(frontmatter) = frontmatter {
                let mut value = frontmatter.value.clone();
                if rename_export(&mut value, name, new_name)? == ImportVisibility::Changed {
                    edits.frontmatter(asked.uri, &frontmatter, &value)?;
                    rename_in_importers(&mut edits, name, new_name, asked)?;
                } else if value != frontmatter.value {
                    edits.frontmatter(asked.uri, &frontmatter, &value)?;
                }
            }
        }
    }
    Ok(edits.into_workspace_edit())
}

/// Where a component the document can name comes from, for a rename.
enum Origin {
    /// A definition fence of the document.
    Defined,
    /// An import of another file or pack, under a local name.
    Imported,
}

/// Where the component `name` comes from, as the document writes it, or why it can't be renamed: a definition fence
/// of its own, an import that lists it, or else a built-in or a name taken with `names: "*"`.
fn origin(
    processor: &Processor<Expanded>,
    name: &str,
    asked: &RequestContext,
) -> Result<Origin, Refusal> {
    let defined = processor.tree().children.iter().any(
        |node| matches!(node, Node::ComponentDefinition(definition) if definition.name == name),
    );
    if defined {
        return Ok(Origin::Defined);
    }
    let mut value = Frontmatter::of_text(asked.text, processor.tree(), asked.encoding)
        .map(|frontmatter| frontmatter.value)
        .unwrap_or_default();
    if imported_names(&value)
        .iter()
        .any(|imported| imported == name)
    {
        return Ok(Origin::Imported);
    }
    let built_in = processor.components().groups.iter().any(|group| {
        group.provided
            && group
                .components
                .iter()
                .any(|component| component.name == name)
    });
    if built_in {
        return Err(format!("`{name}` is built in, and keeps its name"));
    }
    let takes_all = value
        .get_mut("md")
        .and_then(|md| md.get("import"))
        .and_then(Value::as_array)
        .is_some_and(|imports| {
            imports
                .iter()
                .any(|import| import.get("names").and_then(Value::as_str) == Some("*"))
        });
    Err(if takes_all {
        format!("`{name}` may come with `names: \"*\"`: list it in its import to rename it")
    } else {
        format!("`{name}` is no component the document defines or imports")
    })
}

/// The local names the frontmatter `value`'s imports list.
fn imported_names(value: &Map<String, Value>) -> Vec<String> {
    let mut value = value.clone();
    names_lists(&mut value, "import")
        .into_iter()
        .flat_map(|names| names.iter())
        .filter_map(local_name)
        .map(str::to_owned)
        .collect()
}

/// The component name at `position`, and its range in the source.
fn name_at(
    processor: &Processor<Expanded>,
    position: Position,
    asked: &RequestContext,
) -> Option<(String, SourceRange)> {
    names(processor, asked.text).into_iter().find(|(_, range)| {
        let range = asked.encoding.range(asked.text, range);
        range.start <= position && position <= range.end
    })
}

/// Every component name `processor`'s document writes (used, closed or defined), with its range.
fn names(processor: &Processor<Expanded>, text: &str) -> Vec<(String, SourceRange)> {
    let lines: Vec<&str> = text.split('\n').collect();
    processor
        .tokens()
        .into_iter()
        .filter(|token| token.kind == TokenKind::ComponentName)
        .filter_map(|token| {
            let line = lines.get(token.range.start.line.checked_sub(1)?)?;
            let start = token.range.start.column.checked_sub(1)?;
            let length = token.range.end?.column.checked_sub(start + 1)?;
            Some((line.chars().skip(start).take(length).collect(), token.range))
        })
        .collect()
}

/// The names the document can name.
fn nameable(processor: &Processor<Expanded>) -> impl Iterator<Item = String> {
    processor
        .components()
        .groups
        .into_iter()
        .flat_map(|group| group.components)
        .map(|component| component.name)
}

/// Whether `name` is a component name (spec §3.1).
fn is_name(name: &str) -> bool {
    let mut chars = name.chars();
    chars.next().is_some_and(|c| c.is_ascii_alphabetic())
        && chars.all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'))
}

/// The local name an entry of `names` gives: the string, or its `as`, else its `name`.
fn local_name(entry: &Value) -> Option<&str> {
    entry.as_str().or_else(|| {
        entry
            .get("as")
            .or_else(|| entry.get("name"))
            .and_then(Value::as_str)
    })
}

/// The entries of `names` lists under `md.<key>` (each import's, or the export's).
fn names_lists<'a>(value: &'a mut Map<String, Value>, key: &str) -> Vec<&'a mut Vec<Value>> {
    let Some(md) = value.get_mut("md").and_then(Value::as_object_mut) else {
        return Vec::new();
    };
    match md.get_mut(key) {
        Some(Value::Array(imports)) => imports
            .iter_mut()
            .filter_map(|import| match import.get_mut("names") {
                Some(Value::Array(names)) => Some(names),
                _ => None,
            })
            .collect(),
        Some(Value::Object(export)) => match export.get_mut("names") {
            Some(Value::Array(names)) => vec![names],
            _ => Vec::new(),
        },
        _ => Vec::new(),
    }
}

/// The import entry that gives the local name `name` renamed `new_name`: an `as`, dropped when it is the export's own
/// name. An error when no import lists it.
fn rename_import(
    value: &mut Map<String, Value>,
    name: &str,
    new_name: &str,
) -> Result<(), Refusal> {
    let entry = names_lists(value, "import")
        .into_iter()
        .flat_map(|names| names.iter_mut())
        .find(|entry| local_name(entry) == Some(name))
        .ok_or_else(|| format!("no import lists `{name}`"))?;
    let exported = entry
        .get("name")
        .and_then(Value::as_str)
        .unwrap_or(name)
        .to_owned();
    *entry = if exported == new_name {
        Value::String(exported)
    } else {
        serde_json::json!({ "name": exported, "as": new_name })
    };
    Ok(())
}

/// Whether a rename changes the name other documents import.
#[derive(PartialEq)]
enum ImportVisibility {
    Changed,
    Kept,
}

/// The export entry of the defined component `name` renamed `new_name`: the public name stays where it has an `as`, or
/// where the document is published by name (`export.pack`), which gives it one.
fn rename_export(
    value: &mut Map<String, Value>,
    name: &str,
    new_name: &str,
) -> Result<ImportVisibility, Refusal> {
    let export = value
        .get("md")
        .and_then(|md| md.get("export"))
        .cloned()
        .unwrap_or(Value::Null);
    let published = export.get("pack").is_some();
    if export.get("names").and_then(Value::as_str) == Some("*") {
        return if published {
            Err(format!(
                "the document is published by name and exports `names: \"*\"`: list `{name}` in `md.export` to rename it"
            ))
        } else {
            Ok(ImportVisibility::Changed)
        };
    }
    let Some(entry) = names_lists(value, "export")
        .into_iter()
        .flat_map(|names| names.iter_mut())
        .find(|entry| {
            entry.as_str() == Some(name) || entry.get("name").and_then(Value::as_str) == Some(name)
        })
    else {
        return Ok(ImportVisibility::Kept);
    };
    if let Some(public) = entry.get("as").cloned() {
        *entry = serde_json::json!({ "name": new_name, "as": public });
        return Ok(ImportVisibility::Kept);
    }
    if published {
        *entry = serde_json::json!({ "name": new_name, "as": name });
        return Ok(ImportVisibility::Kept);
    }
    *entry = Value::String(new_name.to_owned());
    Ok(ImportVisibility::Changed)
}

/// The renames in the project's other files that import the document by path: their import entries, and their uses
/// of the name, where they use it under it.
fn rename_in_importers(
    edits: &mut Edits,
    name: &str,
    new_name: &str,
    asked: &RequestContext,
) -> Result<(), Refusal> {
    let Some(index) = asked.index else {
        return Ok(());
    };
    let files: Vec<PathBuf> = index.files().keys().cloned().collect();
    files
        .iter()
        .filter(|file| file.as_path() != asked.path)
        .filter_map(|file| rename_in_importer(edits, file, name, new_name, asked))
        .collect()
}

/// The renames in `file`, when it imports the document by path.
fn rename_in_importer(
    edits: &mut Edits,
    file: &Path,
    name: &str,
    new_name: &str,
    asked: &RequestContext,
) -> Option<Result<(), Refusal>> {
    let text = text_of(file, asked)?;
    let processor = processed_alone(file, &text, false);
    let frontmatter = Frontmatter::of_text(&text, processor.tree(), asked.encoding)?;
    let mut value = frontmatter.value.clone();
    let uses_it = rename_imported_from(&mut value, file, asked.path, name, new_name)?;
    let uri = uri_of(file)?;
    if uses_it {
        edits.uses(&uri, &text, &processor, name, new_name);
    }
    // An import of every name (`"*"`) is left as written.
    Some(if value == frontmatter.value {
        Ok(())
    } else {
        edits.frontmatter(&uri, &frontmatter, &value)
    })
}

/// In the frontmatter `value` of `importer`, the imports of `source` that take `name` renamed: an entry under the
/// name itself, or its `name` where an `as` keeps the local one. Whether the importer uses it under `name`; `None`
/// when it doesn't import it.
fn rename_imported_from(
    value: &mut Map<String, Value>,
    importer: &Path,
    source: &Path,
    name: &str,
    new_name: &str,
) -> Option<bool> {
    let folder = importer.parent()?;
    let imports = value.get_mut("md")?.get_mut("import")?.as_array_mut()?;
    let mut uses_it = None;
    for import in imports.iter_mut() {
        let from = import
            .get("from")
            .and_then(Value::as_str)
            .unwrap_or_default();
        if !from.starts_with('.') || normalized(&folder.join(from)) != normalized(source) {
            continue;
        }
        match import.get_mut("names") {
            Some(Value::String(all)) if all == "*" => uses_it = Some(true),
            Some(Value::Array(names)) => {
                for entry in names.iter_mut() {
                    if entry.as_str() == Some(name) {
                        *entry = Value::String(new_name.to_owned());
                        uses_it = Some(true);
                    } else if entry.get("name").and_then(Value::as_str) == Some(name) {
                        let local = entry.get("as").cloned();
                        *entry = match local {
                            Some(local) => serde_json::json!({ "name": new_name, "as": local }),
                            None => Value::String(new_name.to_owned()),
                        };
                        uses_it = Some(uses_it.unwrap_or(false) || entry.is_string());
                    }
                }
            }
            _ => {}
        }
    }
    uses_it
}

/// `path` with its `.` and `..` resolved, as written.
fn normalized(path: &Path) -> PathBuf {
    let mut resolved = PathBuf::new();
    // An absolute path's components have no `.` past its start.
    for part in path.components() {
        if part == Component::ParentDir {
            resolved.pop();
        } else {
            resolved.push(part);
        }
    }
    resolved
}

/// The edits of a rename, by file, their ranges in the client's encoding.
struct Edits {
    encoding: Encoding,
    changes: HashMap<Uri, Vec<TextEdit>>,
}

impl Edits {
    fn new(encoding: Encoding) -> Self {
        Self {
            encoding,
            changes: HashMap::new(),
        }
    }

    /// Every place the document at `uri`, `text` processed by `processor`, writes `name`, renamed `new_name`.
    fn uses(
        &mut self,
        uri: &Uri,
        text: &str,
        processor: &Processor<Expanded>,
        name: &str,
        new_name: &str,
    ) {
        let edits = names(processor, text)
            .into_iter()
            .filter(|(written, _)| written == name)
            .map(|(_, range)| TextEdit {
                range: self.encoding.range(text, &range),
                new_text: new_name.to_owned(),
            });
        self.changes.entry(uri.clone()).or_default().extend(edits);
    }

    /// The frontmatter of the document at `uri` written again with `value`.
    fn frontmatter(
        &mut self,
        uri: &Uri,
        frontmatter: &Frontmatter,
        value: &Map<String, Value>,
    ) -> Result<(), Refusal> {
        let edit = frontmatter
            .rewritten(frontmatter.syntax, value)
            .map_err(|unwritable| unwritable.0)?;
        self.changes.entry(uri.clone()).or_default().push(edit);
        Ok(())
    }

    fn into_workspace_edit(self) -> WorkspaceEdit {
        WorkspaceEdit {
            changes: Some(self.changes),
            ..WorkspaceEdit::default()
        }
    }
}

#[cfg(test)]
mod tests;
