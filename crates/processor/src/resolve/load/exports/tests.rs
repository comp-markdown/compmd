use crate::validate::testing::codes_at;

#[test]
fn a_listed_export_is_a_name_no_keyword_has_and_one_the_document_has() {
    let text = "---\nmd:\n  export:\n    names: [{ name: card, as: box }, card, nothing]\n---\n\n```compmd component=card\n---\nA card.\n```\n";
    assert_eq!(codes_at(text), ["F013 4:21"]);
}

#[test]
fn an_exported_host_component_needs_a_signature_and_a_runtime() {
    let text = "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```jsx component=dial\nexport default () => null;\n```\n\n```jsx component=knob runtime=react@19\nexport default () => null;\n```\n\n```compmd component=knob signature\n```\n";
    assert_eq!(
        codes_at(text),
        ["F029 4:12", "W117 7:1"],
        "`dial` has neither; `knob` has both"
    );
}

#[test]
fn a_listed_host_component_is_checked_at_its_entry() {
    let text = "---\nmd:\n  export:\n    names: [dial]\n---\n\n```js component=dial\nexport default function mount() {}\n```\n";
    assert_eq!(
        codes_at(text),
        ["F029 4:13"],
        "plain JavaScript needs no runtime"
    );
}
