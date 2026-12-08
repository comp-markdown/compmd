//! A signature's examples, processed beside the document that defines the component.

use super::*;

#[test]
fn a_signatures_examples_report_at_their_text_or_where_their_value_starts() {
    let text = "```compmd component=card\nparams:\n  tone: quiet | loud = quiet\nslots: [default]\nexamples:\n  - |\n    ::: card {tone=loud}\n    Fine, and {{md.doc.missing}}.\n    ::: /card\n  - \"::: card {tone=shouting}\\nA tone it doesn't take.\\n::: /card\"\n---\n{{md.slot}}\n```\n";
    assert_eq!(codes_at(&validated(text)), ["F014 8:17", "F009 10:6"]);
}

#[test]
fn a_signatures_example_failing_in_the_components_body_is_reported_there() {
    let text = "```compmd component=rows\nparams:\n  items: array\nexamples:\n  - |\n    :: rows[Rows] {items=([1, 2])}\n---\n::: each {in=(items) as=item join=list}\nRow {{item}}.\n::: /each\n```\n";
    let processor = expanded(text, &expand::Options::default());
    let [failure] = processor.diagnostics() else {
        panic!("one diagnostic: {:?}", codes_at(&processor));
    };
    assert_eq!(
        (
            failure.code,
            failure.file.as_deref(),
            failure.range.start.line
        ),
        (Code::F025, None, 8),
        "in the body, which is in the processed document"
    );
}

#[test]
fn a_signatures_example_leaves_the_documents_own_errors_to_it() {
    let text = "```compmd component=card\nslots: [default]\nexamples:\n  - |\n    ::: card\n    A card.\n    ::: /card\n---\n{{md.slot}} {{md.doc.missing}}\n```\n";
    let processor = expanded(text, &expand::Options::default());
    assert_eq!(codes_at(&processor), ["F014 9:15"], "once");
}

#[test]
fn a_signatures_example_written_as_a_string_has_its_origins_where_its_value_starts() {
    let text = "```compmd component=card\nslots: [default]\nexamples:\n  - \"::: card\\nA card.\\n::: /card\"\n---\n{{md.slot}}\n```\n";
    let options = expand::Options {
        origins: true,
        definition_examples: true,
        ..expand::Options::default()
    };
    let processor = expanded(text, &options);
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    let card = &tree["children"][0]["document"]["children"][0];
    assert_eq!(
        (
            &card["origin"]["start"]["line"],
            &card["origin"]["start"]["column"]
        ),
        (&Value::from(4), &Value::from(6)),
        "inside its quotes: {tree:#}"
    );
}
