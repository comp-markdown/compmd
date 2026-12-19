//! Completion of a file param's value ([a component's files], decision 14): the files under the document's folder
//! that the param's `accept` takes, each written `./` and relative to the document, as a file param's destination is
//! (spec §7.3).
//!
//! [a component's files]: https://github.com/comp-markdown/compmd/blob/main/docs/component-files.md

use std::path::Path;

use compmd::hints::FileHint;
use lsp_types::{CompletionItem, CompletionItemKind, Range};

use super::RequestContext;
use super::link_completion::completion_item;
use crate::file_types::accepts;
use crate::links::relative_path::relative_path;
use crate::project_walk::project_walk;

/// How many files a completion offers at most, so a folder of thousands doesn't stall the editor.
const MOST_FILES: usize = 1000;

/// The files the file param `file` takes, each replacing `range`; none for a document with no folder. A writable
/// param's say that the component saves to the file (spec §7.3).
pub(super) fn file_param_completions(
    file: &FileHint,
    range: Range,
    asked: &RequestContext,
) -> Vec<CompletionItem> {
    let Some(folder) = asked.path.parent().filter(|folder| folder.is_dir()) else {
        return Vec::new();
    };
    let detail = file
        .write
        .then(|| "the component saves to this file".to_owned());
    project_walk(folder)
        .flatten()
        .filter(|entry| entry.file_type().is_some_and(|kind| kind.is_file()))
        .map(ignore::DirEntry::into_path)
        .filter(|path| path != asked.path && accepts(&file.accept, path))
        .take(MOST_FILES)
        .map(|path| written(&path, folder))
        .map(|path| completion_item(path, CompletionItemKind::FILE, detail.clone(), range))
        .collect()
}

/// `path` as a file param of a document in `folder` writes it: `./songs/intro.gp5`.
fn written(path: &Path, folder: &Path) -> String {
    format!("./{}", relative_path(path, folder))
}

#[cfg(test)]
mod tests;
