//! The window a plan is drawn in ([a document drawn in the editor], Terms and decision 4), as a renderer that draws
//! `block` says it is: what is wider than it is laid out to fit it (decision 15).
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use serde::Deserialize;

/// A window: its text's width in display cells, and whether it wraps long lines.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
pub(crate) struct Window {
    pub(crate) width: usize,
    pub(crate) wrap: bool,
}

impl Window {
    /// The width elements are laid out to: `None` for a window that doesn't wrap, whose long lines scroll.
    pub(crate) const fn layout_width(self) -> Option<usize> {
        if self.wrap { Some(self.width) } else { None }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_window_that_wraps_lays_out() {
        let wrapping = Window {
            width: 40,
            wrap: true,
        };
        assert_eq!(wrapping.layout_width(), Some(40));
        let scrolling = Window {
            width: 40,
            wrap: false,
        };
        assert_eq!(scrolling.layout_width(), None);
    }
}
