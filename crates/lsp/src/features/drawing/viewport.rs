//! What `compmd/drawing` asks the plan of ([a document drawn in the editor], decision 4): the lines a renderer shows,
//! the window it shows them in, from a renderer that draws `block`, and whether it shows inlay hints among them.
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use lsp_types::Range;

use super::window::Window;

/// The lines asked for, and how the editor shows them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Viewport {
    pub(crate) range: Range,
    pub(crate) window: Option<Window>,
    /// Whether the editor shows the document's inlay hints, so a table's cells are measured with them.
    pub(crate) inlay_hints: bool,
}

impl Viewport {
    /// The lines of `range`, from a renderer that sends no window and shows no hints: nothing is laid out.
    #[cfg(test)]
    pub(crate) const fn lines(range: Range) -> Self {
        Self {
            range,
            window: None,
            inlay_hints: false,
        }
    }
}
