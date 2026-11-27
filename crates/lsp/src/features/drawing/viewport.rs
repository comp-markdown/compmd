//! What `compmd/drawing` asks the plan of ([a document drawn in the editor], decision 4): the lines a renderer shows,
//! and the window it shows them in, from a renderer that draws `block`.
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use lsp_types::Range;

use super::window::Window;

/// The lines asked for, and the window they are drawn in.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Viewport {
    pub(crate) range: Range,
    pub(crate) window: Option<Window>,
}

impl Viewport {
    /// The lines of `range`, from a renderer that sends no window: nothing is laid out.
    #[cfg(test)]
    pub(crate) const fn lines(range: Range) -> Self {
        Self {
            range,
            window: None,
        }
    }
}
