use crate::expand::Options;
use crate::testing::{codes_at, expanded, expanded_beside};
use serde_json::Value;

/// `parts/card.comp.md`: a host component `chart` taking a file, and `card`, which gives it the file it is given.
const CARD: &str = "---\nmd:\n  export:\n    names: [card]\n---\n\n```jsx component=chart runtime=react@19\nexport default () => null;\n```\n\n```compmd component=chart signature\nparams:\n  src: file\n```\n\n```compmd component=card\nparams:\n  photo: file\n---\n:: chart[Tides] {src=\"{{photo}}\"}\n```\n";

#[test]
fn a_quoted_value_starting_with_a_callers_value_resolves_against_the_callers_document() {
    let text = "---\nmd:\n  import:\n    - from: ./parts/card.comp.md\n      names: [card]\n---\n\n:: card[Card] {photo=./tides.csv}\n";
    let files = [("parts/card.comp.md", CARD), ("tides.csv", "a\n1\n")];
    let processor = expanded_beside(text, &files, &Options::default());
    assert_eq!(codes_at(&processor), Vec::<String>::new());
    let tree = serde_json::to_string(processor.expanded()).expect("a tree");
    assert!(tree.contains("\"value\":\"./tides.csv\""), "{tree}");
}

#[test]
fn a_template_in_a_body_given_breakpoint_values_is_evaluated_at_each_breakpoint() {
    let text = "---\nfew: [Oslo]\nmany: [Oslo, Bergen]\n---\n\n```compmd component=ports\nparams:\n  names: array\n---\n::: each {in=(names) as=n}\n::: box {padding=(size(names) > 1 ? \"l\" : \"s\")}\n{{n}}\n::: /box\n::: /each\n```\n\n:: ports[Ports] {names=(md.doc.few) md:names=(md.doc.many)}\n";
    let processor = expanded(text, &Options::default());
    assert_eq!(codes_at(&processor), Vec::<String>::new());
    let tree: Value = serde_json::to_value(processor.expanded()).expect("a tree");
    let written = tree.to_string();
    assert!(
        written.contains(r#"{"key":"padding","breakpoint":"md","value":"l"}"#),
        "{written}"
    );
}

#[test]
fn a_param_an_inner_use_gives_from_the_callers_breakpoint_values_takes_them_too() {
    let text = "```compmd component=cell\nparams:\n  space: string\n---\n::: box {padding=(space)}\nCell.\n::: /box\n```\n\n```compmd component=pair\nparams:\n  wide: boolean\n---\n:: cell[Cell] {space=(wide ? \"l\" : \"s\")}\n```\n\n:: pair[Pair] {wide=(false) md:wide=(true)}\n";
    let processor = expanded(text, &Options::default());
    assert_eq!(codes_at(&processor), Vec::<String>::new());
    let written = serde_json::to_value(processor.expanded())
        .expect("a tree")
        .to_string();
    assert!(
        written.contains(r#"{"key":"padding","breakpoint":"md","value":"l"}"#),
        "{written}"
    );
}
