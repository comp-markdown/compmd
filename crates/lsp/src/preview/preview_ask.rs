//! What the preview's server asks of the language server, which has the documents' workers.

use std::path::PathBuf;

/// A document of a project the preview shows.
#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub(crate) struct PreviewedDocument {
    /// The project's root.
    pub(crate) root: PathBuf,
    /// Whether the project is the reader's own.
    pub(crate) own: bool,
    /// Where the document is on the disk.
    pub(crate) path: PathBuf,
}

/// What the preview needs of a document.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum PreviewAsk {
    /// A page was opened of it, and nothing gave it its text yet.
    Document(PreviewedDocument),
    /// Its file changed on the disk.
    Changed(PreviewedDocument),
    /// No page shows it any more.
    Left(PreviewedDocument),
}
