use super::super::literal;
use super::*;
use crate::parse::TextEdit;
use crate::testing::{codes_at, expanded};
use crate::tree::{self, Move};

fn text(value: &str) -> expanded::Node {
    expanded::Node {
        content: Content::Text(literal(value)),
        origin: None,
    }
}

/// A block that gave `nodes` nodes.
fn block(nodes: usize) -> Block {
    Block {
        nodes,
        start: State::START,
        end: State::START,
        reads_heading: false,
        keeps_heading: true,
        reports: Vec::new(),
        evaluations: Evaluations::default(),
        layout: Vec::new(),
    }
}

#[test]
fn text_two_blocks_give_next_to_each_other_is_joined() {
    let replaced = ReplacedNodes {
        nodes: 0..1,
        inserted: 1,
        by: Move::default(),
    };
    let loaded = LoadedData::default();
    let joined = finished(
        vec![text("a"), text("b")],
        vec![block(1), block(0), block(1)],
        &loaded,
        (None, None),
        Some(replaced.clone()),
    );
    assert_eq!(joined.root.children.len(), 1);
    assert!(joined.blocks.is_none(), "the blocks can't be taken apart");
    assert_eq!(joined.replaced, None, "it replaced the whole tree");
    let paragraph = expanded::Node {
        content: Content::Paragraph(tree::Parent {
            children: Vec::new(),
            position: None,
        }),
        origin: None,
    };
    let apart = finished(
        vec![text("a"), paragraph],
        vec![block(1), block(1)],
        &loaded,
        (None, None),
        Some(replaced.clone()),
    );
    assert_eq!(apart.root.children.len(), 2);
    assert!(apart.blocks.is_some());
    assert_eq!(apart.replaced, Some(replaced));
}

/// The depths of the expanded tree's headings, in order, however deep they are.
fn depths(value: &serde_json::Value) -> Vec<u64> {
    let own = (value["type"] == "heading")
        .then(|| value["depth"].as_u64())
        .flatten();
    let children = value["children"].as_array().into_iter().flatten();
    own.into_iter().chain(children.flat_map(depths)).collect()
}

#[test]
fn an_edit_expands_again_a_later_block_that_read_the_heading_and_moves_the_others_reports() {
    let text = "# Notes\n\n```compmd component=part\n---\n# Part\n```\n\n:: part[Part]\n\nPort: :value[none]{of=(md.doc.port)}.\n\n::: row {gap=m}\n::: box\n::: grid {md:grid-template-columns=\"1fr 1fr\"}\nA\n\nB\n::: /grid\n::: /box\n::: /row\n";
    let processor = expanded(text, &crate::expand::Options::default());
    let tree = |processor: &crate::Processor<crate::processor::Expanded>| {
        serde_json::to_value(processor.expanded()).expect("a tree")
    };
    assert_eq!(depths(&tree(&processor)), [1, 2]);
    let before = codes_at(&processor);
    assert_eq!(before, ["F024 10:31", "W114 13:1"]);
    let processor = processor.edit(&TextEdit {
        start: 0,
        end: 0,
        text: "#".into(),
    });
    assert_eq!(
        depths(&tree(&processor)),
        [2, 3],
        "the part follows the heading"
    );
    assert_eq!(codes_at(&processor), before);
    let processor = processor.edit(&TextEdit {
        start: 0,
        end: 0,
        text: "Notes.\n\n".into(),
    });
    assert_eq!(codes_at(&processor), ["F024 12:31", "W114 15:1"]);
}

#[test]
fn an_edit_above_moves_a_body_error_reported_once_for_its_uses() {
    let text = "```compmd component=ratio\n---\nRatio :value[none]{of=(string(1 / 0))}.\n```\n\n:: ratio[A]\n\n:: ratio[B]\n";
    let processor = expanded(text, &crate::expand::Options::default());
    assert_eq!(
        codes_at(&processor),
        ["F024 3:33"],
        "once, in the body, at the division"
    );
    let processor = processor.edit(&TextEdit {
        start: 0,
        end: 0,
        text: "Notes.\n\n".into(),
    });
    assert_eq!(codes_at(&processor), ["F024 5:33"]);
}
