use crate::validate::testing::{codes_at, fixes};

#[test]
fn a_name_defined_twice_keeps_its_first_definition() {
    let text = "```compmd component=note\n---\nFirst.\n```\n\n```compmd component=note\n---\nSecond.\n```\n";
    assert_eq!(codes_at(text), ["F013 6:1"]);
}

#[test]
fn a_box_is_styled_by_one_fence_only() {
    let text = "```jsx component=dial runtime=react@19 {padding=m}\nexport default () => null;\n```\n\n```compmd component=dial signature {border}\n```\n";
    assert_eq!(codes_at(text), ["F036 5:37"]);
}

#[test]
fn slots_and_params_differ_in_more_than_hyphens_and_underscores() {
    let text = "```compmd component=aside\nparams:\n  side-note: string?\n  side_note: string?\nslots: [default, side-panel, side_panel]\n---\n{{md.slot}}\n```\n";
    assert_eq!(codes_at(text), ["F013 1:1", "F013 1:1"]);
}

#[test]
fn a_signature_never_declares_what_the_processor_keeps() {
    let text = "```compmd component=badge\nparams:\n  null: string?\n  padding: string?\n  object-fit: string?\n  class: string?\n  alt: string?\n---\nA badge.\n```\n\n```js component=plot\nexport default function mount() {}\n```\n\n```compmd component=plot signature\nrenders: plot\nparams:\n  alt: string?\n  code: number\n```\n";
    assert_eq!(
        codes_at(text),
        [
            "F013 1:1",
            "F013 4:12",
            "F013 5:15",
            "F013 6:10",
            "F013 19:8",
            "F009 20:9"
        ],
        "a variable's name, a common param, `fit`'s, an attribute, a rendered block's `alt` (not the badge's), `code` not a string"
    );
}

#[test]
fn a_host_component_imported_from_a_file_of_the_folder_has_its_code() {
    let text = "---\nmd:\n  import:\n    - from: ./Chart.jsx\n      names: [Chart]\n---\n\n:: Chart[Tides]\n";
    let processor = crate::testing::expanded_beside(
        text,
        &[("Chart.jsx", "export default () => null;\n")],
        &crate::expand::Options::default(),
    );
    assert_eq!(
        crate::testing::codes_at(&processor),
        ["W105 5:15"],
        "no analyser types its params"
    );
    let [chart] = processor.host_components().try_into().expect("one");
    assert_eq!(
        (
            chart.name.as_str(),
            chart.code.as_str(),
            chart.place.is_none()
        ),
        ("Chart", "export default () => null;\n", true),
        "named after its file's stem"
    );
}

#[test]
fn print_is_drawn_or_fallback_and_only_a_host_components() {
    let text = "```compmd component=badge\nprint: fallback\n---\nA badge.\n```\n\n```js component=map\nexport default function mount() {}\n```\n\n```compmd component=map signature\nprint: sketch\n```\n\n```js component=video\nexport default function mount() {}\n```\n\n```compmd component=video signature\nprint: fallback\n```\n";
    assert_eq!(codes_at(text), ["W122 2:8", "W122 12:8"]);
}

#[test]
fn a_declarations_type_is_a_type_name_never_a_file_input() {
    let text = "```compmd component=card\nparams:\n  size: nmber?\n  src: input<file>\n  title: string = Harbour notes\n  open: boolean\n  label: whatever?\n---\nA card.\n```\n";
    assert_eq!(
        codes_at(text),
        ["F037 3:9", "F037 4:14", "F011 5:27", "F037 7:10"],
        "`nmber`, a file input, a default with a space unquoted, `whatever`"
    );
    assert_eq!(fixes(text), ["number", "\"Harbour notes\""]);
}

#[test]
fn documentation_that_isnt_text_is_w127_and_ignored() {
    let text = "```compmd component=card\ndoc: [not, text]\nparams:\n  title:\n    type: string\n    doc: 3\n---\nA card.\n```\n";
    assert_eq!(
        codes_at(text),
        ["W127 6:10", "W127 2:6"],
        "the param's, then the signature's"
    );
}
