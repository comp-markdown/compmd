//! What a `file` param takes (spec §7.3), for an editor that offers the document's files after its `=`.

use serde::Serialize;

use crate::tree::{Declaration, DeclaredType, TypeName};

/// A `file` param's `accept` and `write`, as its declaration writes them.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[non_exhaustive]
pub struct FileHint {
    /// The media types (`image/*`, `application/pdf`) and extensions (`.gp5`) the component takes; empty when it takes
    /// any file.
    pub accept: Vec<String>,
    /// Whether the component writes the file back, its state file (spec §7.3), which may not exist yet: its first
    /// save creates it.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub write: bool,
}

impl FileHint {
    /// The hint of `declaration` when it declares a `file` param, else `None`.
    pub(crate) fn of(declaration: &Declaration) -> Option<Self> {
        matches!(declaration.declared, DeclaredType::Name(TypeName::File)).then(|| Self {
            accept: declaration.accept.clone().unwrap_or_default(),
            write: declaration.write == Some(true),
        })
    }
}
