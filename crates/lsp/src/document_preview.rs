//! A document's preview, as its worker keeps it ([the language server], decision 13): its page, once one shows it, and
//! what the page is given: the document's request after each processing, and each change with the line being edited.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md

use std::path::Path;
use std::sync::Arc;

use compmd_host::registry::{Client, Options, Proxy};
use compmd_project::{DiskFiles, PackFolders, config_of, integrities};
use lsp_types::TextDocumentContentChangeEvent;

use crate::preview::{DocumentPage, PageRequest, ProjectPacks, ProjectStore};
use crate::previews::Previews;
use crate::request_timeout::REQUEST_TIMEOUT;
use crate::worker::{Document, relative};

/// A document's preview, and what it was last given.
pub(crate) struct DocumentPreview {
    previews: Previews,
    page: Option<Arc<DocumentPage>>,
    request: Option<PageRequest>,
    /// The line being edited, from 1.
    line: usize,
}

/// The line being edited after `changes`, from 1: where the last one's text ends; the first line after a whole new
/// text.
pub(crate) fn line_of(changes: &[TextDocumentContentChangeEvent]) -> Option<usize> {
    let last = changes.last()?;
    let Some(range) = last.range else {
        return Some(1);
    };
    let start = usize::try_from(range.start.line).unwrap_or(usize::MAX);
    Some(
        start
            .saturating_add(last.text.matches('\n').count())
            .saturating_add(1),
    )
}

/// The first line, from 1, `text` has otherwise than `before`: where a file saved elsewhere was edited.
pub(crate) fn line_changed(before: &str, text: &str) -> usize {
    let same = before
        .lines()
        .zip(text.lines())
        .take_while(|(old, new)| old == new)
        .count();
    (same + 1).min(text.lines().count().max(1))
}

/// The packs found in the project at `root`, for the frames: its folder packs, its installed ones and the library packs
/// they need.
fn project_store(root: &Path) -> ProjectStore {
    let config = config_of(root, &DiskFiles).unwrap_or_default();
    let listed = PackFolders::listed(&config, root, DiskFiles).map(|found| found.packs().to_vec());
    let installed = PackFolders::installed(root, DiskFiles, &integrities(root, &DiskFiles))
        .map(|found| [found.packs(), found.libraries()].concat());
    ProjectStore::new(listed.into_iter().chain(installed).flatten().collect())
}

impl DocumentPreview {
    /// The preview of a document no page shows yet, in `previews`.
    pub(crate) fn new(previews: Previews) -> Self {
        Self {
            previews,
            page: None,
            request: None,
            line: 1,
        }
    }

    /// The document was processed: its page, if there is one, gets the request it makes, kept for when there is.
    pub(crate) fn processed(&mut self, request: PageRequest) {
        if let Some(page) = &self.page {
            page.set_request(&request.json());
        }
        self.request = Some(request);
    }

    /// What the processor read grew, after an edit: the page gets the request again, a `reload` if it changed.
    pub(crate) fn read_more(&self) {
        if let (Some(page), Some(request)) = (&self.page, &self.request) {
            page.set_request(&request.json());
        }
    }

    /// The document's text is now `text`, the line `line` (from 1) being edited, or the one before when unknown.
    pub(crate) fn changed(&mut self, text: &str, line: Option<usize>) {
        self.line = line.unwrap_or(self.line).max(1);
        if let Some(page) = &self.page {
            page.change(text, self.line);
        }
    }

    /// Shows `document` in the preview, and gives its page's address: the page gets the document as it is, its
    /// `registry/` passing on to `registries`. In the reader's own project, the page writes its uses' state files
    /// (docs/component-state.md, decisions 1 and 18).
    ///
    /// # Errors
    ///
    /// Why it can't be shown: a build without the preview, or a port or a token it can't have.
    pub(crate) fn show(
        &mut self,
        document: &Document,
        registries: Option<&Options>,
    ) -> Result<String, String> {
        let preview = self.previews.started()?;
        let packs = ProjectPacks {
            store: Arc::new(project_store(&document.root)),
            proxy: registries
                .map(|options| Arc::new(Proxy::new(options.clone(), Client::new(REQUEST_TIMEOUT)))),
        };
        let name = relative(&document.path, &document.root);
        let (page, address) = preview.show(&document.index, document.own, packs, &name);
        let shown = self
            .page
            .as_ref()
            .is_some_and(|shown| Arc::ptr_eq(shown, &page));
        if !shown {
            if let Some(request) = &self.request {
                page.set_request(&request.json());
            }
            page.change(&document.text, self.line);
            self.page = Some(page);
        }
        Ok(address)
    }
}

#[cfg(test)]
mod tests {
    use lsp_types::{Position, Range};

    use super::*;

    fn edit(line: u32, text: &str) -> TextDocumentContentChangeEvent {
        let at = Position { line, character: 0 };
        TextDocumentContentChangeEvent {
            range: Some(Range { start: at, end: at }),
            range_length: None,
            text: text.into(),
        }
    }

    #[test]
    fn the_line_being_edited_is_where_the_last_changes_text_ends() {
        assert_eq!(line_of(&[]), None);
        assert_eq!(line_of(&[edit(4, "x")]), Some(5));
        assert_eq!(line_of(&[edit(0, "a"), edit(2, "two\nlines\n")]), Some(5));
        let whole = TextDocumentContentChangeEvent {
            range: None,
            range_length: None,
            text: "# A\n".into(),
        };
        assert_eq!(line_of(&[whole]), Some(1));
    }

    #[test]
    fn a_saved_files_edit_is_at_its_first_other_line() {
        assert_eq!(line_changed("a\nb\nc\n", "a\nx\nc\n"), 2);
        assert_eq!(line_changed("a\n", "a\nb\nc\n"), 2);
        assert_eq!(line_changed("a\nb\nc\n", "a\n"), 1, "cut short");
        assert_eq!(line_changed("a\n", ""), 1);
    }
}
