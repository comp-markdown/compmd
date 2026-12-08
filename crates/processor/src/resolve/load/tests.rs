//! A document's imports of component files, and the names it declares.

use crate::testing::{codes_at, validated_beside};

const DIAL: &str = "export default () => null;\n";

#[test]
fn a_component_file_that_cant_be_loaded_drops_its_names_without_f002() {
    let text = "---\nmd:\n  import:\n    - from: ../../outside.jsx\n      names: [outside]\n    - from: ./missing.jsx\n      names: [missing]\n---\n\n:: outside[Out]\n\n:: missing[Gone]\n";
    let processor = validated_beside(text, &[]);
    assert_eq!(codes_at(&processor), ["F026 4:13", "F026 6:13"]);
}

#[test]
fn a_listed_import_of_a_name_ambiguous_where_it_is_exported_is_ambiguous_here_too() {
    let card = |text: &str| {
        format!(
            "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```compmd component=card\n---\n{text}\n```\n"
        )
    };
    let (a, b) = (card("A."), card("B."));
    let kit = "---\nmd:\n  import:\n    - from: ./a.comp.md\n      names: \"*\"\n    - from: ./b.comp.md\n      names: \"*\"\n  export:\n    names: [card]\n---\n";
    let text = "---\nmd:\n  import:\n    - from: ./kit.comp.md\n      names: [card]\n---\n\n:: card[Tides]\n";
    let files = [
        ("a.comp.md", a.as_str()),
        ("b.comp.md", &b),
        ("kit.comp.md", kit),
    ];
    let processor = validated_beside(text, &files);
    assert_eq!(codes_at(&processor), ["F023 8:4"]);
}

#[test]
fn a_component_file_exports_its_one_component_by_its_stem() {
    let text = "---\nmd:\n  import:\n    - from: ./dial.jsx\n      names: [dial, knob]\n---\n";
    let processor = validated_beside(text, &[("dial.jsx", DIAL)]);
    assert_eq!(
        codes_at(&processor),
        ["F021 5:21", "W105 5:15"],
        "`knob` isn't its component; `dial` has no signature"
    );
}

#[test]
fn a_from_that_names_nothing_is_f026_and_a_pending_packs_names_are_pending_however_imported() {
    let text = "---\nmd:\n  import:\n    - from: \"@kit\"\n      names: [gauge]\n    - from: \"@kit/charts@1\"\n      names: \"*\"\n    - from: \"@kit/maps@1\"\n      fonts: \"*\"\n---\n\n:: chart[Sales by month]\n";
    let packs = crate::host::WithPending {
        held: (),
        pending: std::collections::HashSet::from(["@kit/charts".into(), "@kit/maps".into()]),
    };
    let processor = crate::Processor::new("notes.comp.md", text)
        .parse(&crate::ParseOptions::default())
        .resolve((), packs, &crate::Ambient::default())
        .validate(&[])
        .load(crate::testing::context(), (), ())
        .expand(&crate::expand::Options::default());
    assert_eq!(
        codes_at(&processor),
        ["F026 4:13"],
        "`chart` may be the wildcard's"
    );
    assert_eq!(processor.pending().packs, ["@kit/charts", "@kit/maps"]);
}

#[test]
fn a_definition_may_shadow_a_core_component_with_w112() {
    let text = "```compmd component=row\nslots: [default]\n---\n{{md.slot}}\n```\n";
    let processor = validated_beside(text, &[]);
    assert_eq!(codes_at(&processor), ["W112 1:1"]);
}
