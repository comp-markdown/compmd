//! `compmd/drawing` ([a document drawn in the editor], decisions 1 to 6, 11 and 15): the drawing plan of a range of a
//! document, for the window it is drawn in, made from the processor's tree, positions and tokens, which an editor's
//! renderer draws without knowing Markdown or CompMD. The plan uses only the primitives the client declared at `initialize` (decision 3), each mark
//! with its style and the lines it gives way on, in the order they start; its ranges and positions are in the encoding
//! agreed at `initialize`.
//!
//! The plan is always of the document as the server holds it, which has every change the client sent before the
//! request; its `version` says which, and a renderer drops a plan older than its buffer (decision 4). The request's
//! own version isn't checked.
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

mod callout;
mod checkbox;
mod client_drawing;
mod code_block;
mod container;
mod drawn_line;
mod fit;
mod frontmatter;
mod glyphs;
mod heading;
mod inline_code;
mod layout;
mod leaf;
mod line_span;
mod list;
mod mark;
mod param_spans;
mod planner;
mod planning;
mod primitive;
mod quote;
mod refresh;
mod rule;
mod shown_width;
mod source;
mod style;
mod table;
mod value_widths;
mod viewport;
mod walk;
mod wide_table;
mod window;
mod word_wrap;

pub(crate) use client_drawing::ClientDrawing;
pub(crate) use layout::Layout;
pub(crate) use planning::Planning;
pub(crate) use refresh::Refresh;
pub(crate) use source::Source;
pub(crate) use viewport::Viewport;

use compmd::Processor;
use compmd::processor::Expanded;
use compmd::tree::Node;
use lsp_types::{Range, Uri, VersionedTextDocumentIdentifier};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::RequestContext;
use line_span::LineSpan;
use mark::Mark;
use planner::Planner;
use value_widths::ValueWidths;
use walk::Nesting;
use window::Window;

/// The request's method.
pub(crate) const METHOD: &str = "compmd/drawing";

/// The request's parameters.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DrawingParams {
    text_document: VersionedTextDocumentIdentifier,
    range: Range,
    #[serde(default)]
    window: Option<Window>,
    #[serde(default)]
    inlay_hints: bool,
}

/// The document `params` asks the plan of, and the lines it asks for, as the editor shows them.
pub(crate) fn read_drawing_params(params: Value) -> Result<(Uri, Viewport), serde_json::Error> {
    let params: DrawingParams = serde_json::from_value(params)?;
    let viewport = Viewport {
        range: params.range,
        window: params.window,
        inlay_hints: params.inlay_hints,
    };
    Ok((params.text_document.uri, viewport))
}

/// The answer: the plan of the document at `version`. `plain_markdown` says that it is a `.md` file without an `md`
/// key, so a renderer can leave it to another plugin that draws Markdown (decision 13).
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Plan {
    pub(crate) version: i32,
    pub(crate) plain_markdown: bool,
    pub(crate) marks: Vec<Mark>,
}

/// The plan of `viewport`'s lines of the document `asked` is about, made with `planning`: no marks when the drawing
/// is off or the document couldn't be processed.
pub(crate) fn plan(viewport: Viewport, planning: &Planning, asked: &RequestContext) -> Plan {
    let drawn =
        planning.render.enabled && (planning.render.markdown_files || !asked.plain_markdown_file);
    let marks = match asked.processor {
        Some(processor) if drawn => marks(processor, viewport, planning, asked),
        _ => Vec::new(),
    };
    Plan {
        version: asked.version,
        plain_markdown: asked
            .processor
            .map_or(asked.plain_markdown_file, Processor::is_plain_markdown),
        marks,
    }
}

fn marks(
    processor: &Processor<Expanded>,
    viewport: Viewport,
    planning: &Planning,
    asked: &RequestContext,
) -> Vec<Mark> {
    let tokens = processor.tokens();
    let source = Source::new(asked.text, asked.encoding);
    let values = if viewport.inlay_hints && planning.render.values {
        ValueWidths::of(processor, &tokens)
    } else {
        ValueWidths::default()
    };
    let mut planner = Planner::new(source, (planning, viewport.window), &tokens)
        .concealing_markup(planning.conceals_markdown && asked.plain_markdown_file)
        .showing_values(values);
    let lines = LineSpan::of_range(&viewport.range);
    for node in &processor.tree().children {
        if lines_of(node).is_none_or(|of| of.meets(lines)) {
            walk::draw(std::slice::from_ref(node), &mut planner, Nesting::default());
        }
    }
    planner.finish(lines)
}

/// The lines a block of the document's top level is drawn on: a container's from its opener to its closer.
fn lines_of(node: &Node) -> Option<LineSpan> {
    let end = match node {
        Node::ComponentContainer(container) => container.close_position?.end,
        _ => node.position()?.end,
    };
    let start = node.position()?.start;
    Some(LineSpan::of(Source::place(start).0, Source::place(end).0))
}

#[cfg(test)]
mod tests;
