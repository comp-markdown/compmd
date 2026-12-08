use super::*;

fn names(params: &[KnownParam]) -> Vec<&str> {
    params.iter().map(|param| param.name.as_str()).collect()
}

#[test]
fn the_attributes_are_the_four_and_take_no_breakpoint() {
    let vocabulary = vocabulary();
    assert_eq!(
        names(&vocabulary.attributes),
        ["class", "id", "lang", "dir"]
    );
    assert!(vocabulary.attributes.iter().all(|param| !param.breakpoints));
}

#[test]
fn the_common_params_style_a_box_and_some_carry_a_breakpoint() {
    let vocabulary = vocabulary();
    let padding = vocabulary
        .common
        .iter()
        .find(|param| param.name == "padding")
        .expect("padding");
    assert!(padding.breakpoints);
    assert!(padding.up_to > 1, "padding takes a value for each side");
    assert!(!names(&vocabulary.common).contains(&"class"));
}

#[test]
fn boxs_own_params_come_from_its_core_signature_each_with_a_breakpoint() {
    let layout = vocabulary().layout;
    assert!(names(&layout).contains(&"gap"));
    assert!(names(&layout).contains(&"flex-direction"));
    let display = layout
        .iter()
        .find(|param| param.name == "display")
        .expect("display");
    assert_eq!(display.tokens, ["block", "flex", "grid", "contents"]);
    assert!(layout.iter().all(|param| param.breakpoints));
}
