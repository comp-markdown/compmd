use crate::testing::{codes_at, validated_beside};
use crate::validate::testing::codes_at as validated_codes;

#[test]
fn a_use_outside_the_parent_its_signature_names_is_w129_at_any_depth_inside_it_none() {
    let text = "```compmd component=timeline\nslots: [default]\n---\n{{md.slot}}\n```\n\n```compmd component=event\nparent: timeline\n---\n**{{md.fallback}}**\n```\n\n:: event[Launch]\n\n::: timeline\n::: box\n:: event[Ferry]\n::: /box\n::: /timeline\n";
    assert_eq!(validated_codes(text), ["W129 13:1"]);
}

#[test]
fn a_rendered_blocks_info_string_problems_are_reported_and_its_alt_paths_checked() {
    let text = "```js component=plot\nexport default function mount() {}\n```\n\n```compmd component=plot signature\nrenders: plot\n```\n\n```plot {render=sideways alt=\"{{md.doc.missing}}\"}\n1, 2\n```\n";
    assert_eq!(validated_codes(text), ["F009 9:10", "F014 9:33"]);
}

#[test]
fn an_example_takes_no_alt() {
    let text = "```compmd {alt=\"A note\" render=sideways}\nA note.\n```\n";
    assert_eq!(validated_codes(text), ["F009 1:25", "F008 1:12"]);
}

#[test]
fn a_definition_that_names_nothing_or_was_already_given_is_checked_once() {
    let text = "```compmd component=box {padding=l}\n---\nNot a box.\n```\n\n```compmd component=note {padding=wide}\n---\nFirst.\n```\n\n```compmd component=note {padding=wider}\n---\nSecond.\n```\n";
    assert_eq!(
        validated_codes(text),
        ["F013 1:1", "F013 11:1", "F009 6:35"],
        "`box` is a keyword, the second `note` is dropped: only the first's padding is checked"
    );
}

#[test]
fn a_path_past_text_written_with_a_colon_and_no_space_says_what_yaml_read() {
    let processor =
        crate::testing::validated("---\nreading: page:120\n---\n\nPage {{md.doc.reading.page}}.\n");
    let [diagnostic] = processor.diagnostics() else {
        panic!("one diagnostic: {:?}", processor.diagnostics());
    };
    assert_eq!(diagnostic.code.to_string(), "F014");
    assert!(
        diagnostic.message.contains(
            "`reading` is the text `page:120`; a colon needs a space after it to make `page` a key with a value"
        ),
        "{}",
        diagnostic.message
    );
}

#[test]
fn a_signature_fence_styles_the_box_of_an_imported_component_file() {
    let text = "---\nmd:\n  import:\n    - from: ./dial.jsx\n      names: [dial]\n---\n\n```compmd component=dial signature {padding=wide}\n```\n\n```compmd component=dial signature {padding=m}\n```\n";
    let processor = validated_beside(text, &[("dial.jsx", "export default () => null;\n")]);
    assert_eq!(
        codes_at(&processor),
        ["F036 11:37", "F009 8:45"],
        "the second fence is ignored, the first's padding checked"
    );
}

#[test]
fn a_signature_fence_naming_no_component_is_f002_and_its_params_unchecked() {
    let text = "```compmd component=ghost signature {padding=wide}\n```\n";
    let processor = validated_beside(text, &[]);
    assert_eq!(codes_at(&processor), ["F002 1:1"], "no F009 for `wide`");
}
