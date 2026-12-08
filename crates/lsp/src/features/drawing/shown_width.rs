//! How much of inline Markdown a client doesn't show when it conceals Markdown's inline markup in a `.md` file, as
//! Neovim's Markdown parser does at `conceallevel` 2 (nvim-treesitter's `markdown_inline` highlights): emphasis and
//! strikethrough delimiters, a code span's backticks, a link's brackets and destination, an image's `![` `](…)`, a
//! reference's label, an escape's backslash, an entity's name. A table's cells are padded to their widths as shown
//! ([a document drawn in the editor], decision 7).
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use compmd::tree::Node;
use unicode_width::UnicodeWidthStr;

use super::source::Source;

/// How many display cells of `nodes`, as written, such a client doesn't show.
pub(crate) fn concealed(nodes: &[Node], source: &Source) -> usize {
    nodes
        .iter()
        .map(|node| written(node, source).saturating_sub(shown(node, source)))
        .sum()
}

/// The width of `node` as written: what its position covers, on one line; 0 for one across lines or without one.
fn written(node: &Node, source: &Source) -> usize {
    let Some(at) = node.position() else {
        return 0;
    };
    let ((line, from), (end_line, to)) = (Source::place(at.start), Source::place(at.end));
    if line == end_line {
        source.slice(line, from, to).width()
    } else {
        0
    }
}

/// The width of `node` as shown: its text without the markup that is concealed.
fn shown(node: &Node, source: &Source) -> usize {
    let children = |nodes: &[Node]| nodes.iter().map(|node| shown(node, source)).sum();
    match node {
        Node::Text(literal) | Node::InlineCode(literal) => literal.value.width(),
        Node::Strong(parent) | Node::Emphasis(parent) | Node::Delete(parent) => {
            children(&parent.children)
        }
        Node::Link(link) => children(&link.children),
        Node::LinkReference(reference) => children(&reference.children),
        Node::Image(image) => image.alt.width(),
        Node::ImageReference(image) => image.alt.width(),
        _ => written(node, source),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::encoding::Encoding;
    use crate::features::testing::processed;

    /// What of the first paragraph of `text` is concealed.
    fn concealed_in(text: &str) -> usize {
        let processor = processed(text);
        let paragraph = processor
            .tree()
            .children
            .first()
            .map_or(&[][..], Node::children);
        concealed(paragraph, &Source::new(text, Encoding::Utf32))
    }

    #[test]
    fn markups_delimiters_links_and_escapes_are_concealed() {
        assert_eq!(concealed_in("plain text\n"), 0);
        assert_eq!(concealed_in("**bold** and *it*\n"), 6);
        assert_eq!(concealed_in("`code` ~~gone~~\n"), 6);
        assert_eq!(
            concealed_in("[the tide](https://example.org/tide)\n"),
            "[](https://example.org/tide)".len()
        );
        assert_eq!(concealed_in("![a gull](gull.png)\n"), "![](gull.png)".len());
        assert_eq!(concealed_in("a \\* star\n"), 1);
    }

    #[test]
    fn a_references_label_is_concealed_and_what_crosses_lines_or_isnt_markup_isnt() {
        assert_eq!(
            concealed_in("[tide][t] and ![gull][g]\n\n[t]: tide.md\n[g]: gull.png\n"),
            "[][t]".len() + "![][g]".len()
        );
        assert_eq!(concealed_in("*one\ntwo*\n"), 0, "across lines");
        assert_eq!(
            concealed_in("a <b>bold</b>\n"),
            0,
            "raw HTML, shown as written"
        );
    }
}
