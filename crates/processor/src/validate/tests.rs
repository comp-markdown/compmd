use crate::expand::Options;
use crate::parse::TextEdit;
use crate::testing::{codes_at, expanded};
use crate::validate::testing::codes_at as validated_codes_at;

#[test]
fn an_input_named_what_expressions_cant_use_or_as_a_namespace_is_reported() {
    let text = "---\nmd:\n  inputs:\n    in: string = \"a\"\n    lists: boolean = false\n---\n";
    assert_eq!(validated_codes_at(text), ["F013 4:5", "W132 5:5"]);
}

#[test]
fn an_edit_checks_its_blocks_again_and_moves_what_follows() {
    let text = "Tides: :value[none]{of=(string(1))}.\n\n```compmd component=gauge\nparams:\n  depth: number\n---\nDepth {{depth}}.\n```\n\n:: gauge[Gauge]\n\nPort: :value[none]{of=(md.doc.port)}.\n";
    let processor = expanded(text, &Options::default());
    let before = codes_at(&processor);
    assert_eq!(before, ["F010 10:1", "F024 12:31"]);
    let processor = processor.edit(&TextEdit {
        start: 31,
        end: 32,
        text: "2".into(),
    });
    assert_eq!(codes_at(&processor), before, "nothing moved");
    let processor = processor.edit(&TextEdit {
        start: 0,
        end: 0,
        text: "Notes.\n\n".into(),
    });
    assert_eq!(codes_at(&processor), ["F010 12:1", "F024 14:31"]);
    let processor = processor.edit(&TextEdit {
        start: 8,
        end: 13,
        text: "Tide".into(),
    });
    assert_eq!(
        codes_at(&processor),
        ["F010 12:1", "F024 14:31"],
        "the same expression, written again"
    );
    let tree = serde_json::to_string(processor.expanded()).expect("a tree");
    assert!(tree.contains("Tide: "), "{tree}");
}
