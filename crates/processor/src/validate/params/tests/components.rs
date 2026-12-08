//! What the component invoked allows: a runtime the host runs (W102), a signature (W105), a box (W120),
//! breakpoints (F008), an example's params, and `each`'s join (W103).

use crate::validate::testing::codes_at;

#[test]
fn a_component_on_a_runtime_no_binding_has_renders_its_fallback() {
    let text = "```jsx component=badge runtime=solid@1\nexport default function Badge() { return null; }\n```\n\n:: badge[New]\n";
    assert_eq!(codes_at(text), ["W105 1:1", "W102 5:1"]);
}

#[test]
fn a_component_without_a_signature_has_its_box_params_checked_and_the_rest_passed_on() {
    let text = "```jsx component=chart\nexport default function Chart() { return null; }\n```\n\n:: chart[Sales] {width=wide tone=(md.doc.missing) padding=m}\n";
    assert_eq!(codes_at(text), ["W105 1:1", "F009 5:24", "F024 5:42"]);
}

#[test]
fn a_component_without_a_box_has_no_class_id_or_box_param() {
    let text = "```compmd component=tiles {display=contents}\nslots: [default]\n---\n{{md.slot}}\n```\n\n::: tiles {.wide #main padding=s lang=en}\nTide tables.\n::: /tiles\n";
    assert_eq!(codes_at(text), ["W120 7:12", "W120 7:18", "W120 7:24"]);
}

#[test]
fn a_breakpoint_is_one_of_three_and_only_where_its_param_takes_one() {
    let text = "```jsx component=chart\nexport default function Chart() { return null; }\n```\n\n```compmd component=chart signature\nparams:\n  size: number\n```\n\n:: chart[Sales] {size=2 md:size=3 xl:gap=m md:lang=en}\n";
    assert_eq!(codes_at(text), ["F008 10:25", "F008 10:35", "F008 10:44"]);
}

#[test]
fn an_example_takes_render_the_common_params_class_and_id() {
    let text =
        "```compmd {render=both .wide padding=wide tone=loud}\nThe ferry leaves at six.\n```\n";
    assert_eq!(codes_at(text), ["F009 1:38", "F008 1:43"]);
}

#[test]
fn each_over_one_list_item_is_told_join_list_makes_one_list() {
    let each = |params: &str| {
        format!(
            "---\nchanges: []\n---\n\n::: each {{in=(md.doc.changes) as=c{params}}}\n- {{{{c}}}}\n::: /each\n"
        )
    };
    assert_eq!(codes_at(&each("")), ["W103 5:1"]);
    assert_eq!(codes_at(&each(" join=list")), Vec::<String>::new());
}
