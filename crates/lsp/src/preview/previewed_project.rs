//! A project whose documents the preview shows: its files, its packs, its registries, its links, and its documents'
//! pages. Each has a number, which its addresses start with on both ports, so two projects with packs of one name and
//! version stay apart.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Instant;

use compmd_host::Store;
use compmd_host::registry::Proxy;
use percent_encoding::percent_decode_str;

use crate::links::wiki_target::{WikiTarget, names_heading, wiki_file, wiki_target};
use crate::project_index::ProjectIndex;

use super::document_page::DocumentPage;
use super::page_route::{encoded, encoded_path};
use super::project_files::{ProjectFiles, relative_name, relative_path};

/// What the frames load of a project's packs, and the page of its registries.
#[derive(Clone)]
pub(crate) struct ProjectPacks {
    /// The packs the bundle doesn't hold: the project's.
    pub(crate) store: Arc<dyn Store>,
    /// The proxy of the registries its configuration names; `None` when it names none.
    pub(crate) proxy: Option<Arc<Proxy>>,
}

/// A project the preview shows documents of.
pub(crate) struct PreviewedProject {
    pub(crate) files: ProjectFiles,
    packs: Mutex<ProjectPacks>,
    pub(crate) index: Arc<ProjectIndex>,
    documents: Mutex<HashMap<String, Arc<DocumentPage>>>,
}

impl PreviewedProject {
    /// The project whose root `index` indexes, the reader's `own` or not, with `packs`.
    pub(crate) fn new(index: Arc<ProjectIndex>, own: bool, packs: ProjectPacks) -> Self {
        let files = if own {
            ProjectFiles::own(index.root())
        } else {
            ProjectFiles::new(index.root())
        };
        Self {
            files,
            packs: Mutex::new(packs),
            index,
            documents: Mutex::default(),
        }
    }

    pub(crate) fn root(&self) -> &Path {
        self.index.root()
    }

    pub(crate) fn packs(&self) -> ProjectPacks {
        self.packs
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    pub(crate) fn set_packs(&self, packs: ProjectPacks) {
        *self.packs.lock().unwrap_or_else(PoisonError::into_inner) = packs;
    }

    fn documents(&self) -> MutexGuard<'_, HashMap<String, Arc<DocumentPage>>> {
        self.documents
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
    }

    /// The page of the document named `name` (its path in the project, `/`-separated), when it has one.
    pub(crate) fn page(&self, name: &str) -> Option<Arc<DocumentPage>> {
        self.documents().get(name).cloned()
    }

    /// The page of the document named `name`, made when it has none, and whether it was made.
    pub(crate) fn page_or_new(&self, name: &str) -> (Arc<DocumentPage>, bool) {
        let mut documents = self.documents();
        if let Some(page) = documents.get(name) {
            return (Arc::clone(page), false);
        }
        let page = Arc::new(DocumentPage::new(Instant::now()));
        documents.insert(name.to_owned(), Arc::clone(&page));
        (page, true)
    }

    /// Every document's page.
    pub(crate) fn pages(&self) -> Vec<Arc<DocumentPage>> {
        self.documents().values().cloned().collect()
    }

    /// Lets go the documents no page has listened to for a while, at `now`, and gives their names.
    pub(crate) fn let_go(&self, now: Instant) -> Vec<String> {
        let mut left = Vec::new();
        self.documents().retain(|name, page| {
            let gone = page.is_left(now);
            if gone {
                left.push(name.clone());
            }
            !gone
        });
        left
    }

    /// The name of the document at `url_path`, its path as a URL has it: a Markdown file of the project that is there,
    /// or one the editor shows before it is saved.
    pub(crate) fn document_at(&self, url_path: &str) -> Option<String> {
        let name = document_name(url_path)?;
        (self.page(&name).is_some() || self.files.holds(url_path)).then_some(name)
    }

    /// The path in a URL, with its anchor, of where the wiki link to `target` in the document at `document` leads, both
    /// as a URL has them; `None` when it names no file of the project.
    pub(crate) fn wiki_address(&self, document: &str, target: &str) -> Option<String> {
        let document = self.root().join(relative_path(document)?);
        let target = percent_decode_str(target).decode_utf8().ok()?;
        let WikiTarget { page, heading } = wiki_target(&target);
        let files = self.index.files();
        let file = wiki_file(
            &page,
            &document,
            self.root(),
            files.keys().map(PathBuf::as_path),
        )?;
        let anchor = heading
            .and_then(|written| {
                let indexed = files.get(&file)?;
                let named = indexed
                    .headings
                    .iter()
                    .find(|heading| names_heading(&written, heading))?;
                Some(format!("#{}", encoded(&named.anchor)))
            })
            .unwrap_or_default();
        let name = relative_name(&file, self.root())?;
        Some(format!("{}{anchor}", encoded_path(&name)))
    }
}

/// The name of the document `url_path` names, when it names a Markdown file: its path in the project, `/`-separated.
pub(crate) fn document_name(url_path: &str) -> Option<String> {
    let path = relative_path(url_path)?;
    let markdown = path
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case("md"));
    markdown.then(|| {
        path.iter()
            .map(|part| part.to_string_lossy())
            .collect::<Vec<_>>()
            .join("/")
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_document_is_a_markdown_file_named_by_its_path() {
        assert_eq!(
            document_name("posts/the%20frost.comp.md").as_deref(),
            Some("posts/the frost.comp.md")
        );
        assert_eq!(document_name("README.MD").as_deref(), Some("README.MD"));
        for other in ["posts/frost.png", "../a.md", "md", ""] {
            assert_eq!(document_name(other), None, "{other}");
        }
    }
}
