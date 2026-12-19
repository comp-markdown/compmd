//! Why the preview didn't write a state file the page sent (docs/component-state.md, decision 1).

use std::fmt;
use std::io;

/// Why a project file wasn't written.
#[derive(Debug)]
pub(crate) enum FileWriteError {
    /// The document isn't in a folder the editor opened: it isn't the reader's own (decision 18).
    NotOwn,
    /// The path leads out of the project's folder, by `..` or by a link, or isn't a file's.
    Outside,
    /// A folder is there.
    Folder,
    /// The file system refused it.
    Io(io::Error),
}

impl From<io::Error> for FileWriteError {
    fn from(error: io::Error) -> Self {
        Self::Io(error)
    }
}

impl fmt::Display for FileWriteError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotOwn => formatter.write_str("the document isn't in a folder the editor opened"),
            Self::Outside => formatter.write_str("the path isn't a file's in the project's folder"),
            Self::Folder => formatter.write_str("a folder is there"),
            Self::Io(error) => write!(formatter, "it can't be written: {error}"),
        }
    }
}
