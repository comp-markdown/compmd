//! What the server knows of its client from `initialize`, which every document's worker needs.

use lsp_types::ClientInfo;

use crate::encoding::Encoding;

/// The client, as a document's answers depend on it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Client {
    /// How it counts positions.
    pub(crate) encoding: Encoding,
    /// Whether it runs `editor.action.rename` from a code action (VS Code and the editors built on it), so an
    /// extraction starts the rename of the name it gave ([refactorings], Q3).
    ///
    /// [refactorings]: https://github.com/comp-markdown/compmd/blob/main/docs/refactorings.md
    pub(crate) renames: bool,
}

impl Client {
    /// The client that named itself `info`, counting positions in `encoding`.
    pub(crate) fn new(encoding: Encoding, info: Option<&ClientInfo>) -> Self {
        let name = info.map_or("", |info| info.name.as_str());
        Self {
            encoding,
            renames: ["Visual Studio Code", "VSCodium", "Code - OSS", "Cursor"]
                .iter()
                .any(|editor| name.starts_with(editor)),
        }
    }
}

#[cfg(test)]
mod tests;
