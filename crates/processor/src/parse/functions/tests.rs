use crate::validate::testing::codes_at;

#[test]
fn a_header_that_isnt_a_yaml_mapping_or_a_fence_without_a_body_is_f009() {
    let text = "```compmd function=open\nparams: [\n---\n1\n```\n\n```compmd function=rows\n- one\n---\n1\n```\n\n```compmd function=bare\nreturns: string\n```\n";
    assert_eq!(codes_at(text), ["F009 1:1", "F009 7:1", "F009 13:1"]);
}

#[test]
fn a_name_after_a_tab_is_placed_at_the_name() {
    let text = "```compmd\tfunction=Shout\nreturns: string\n---\n\"!\"\n```\n";
    assert_eq!(codes_at(text), ["F009 1:20"]);
}

#[test]
fn a_function_without_a_header_returns_nothing_and_is_f009() {
    let text = "```compmd function=tide\n---\n\"high\"\n```\n";
    assert_eq!(codes_at(text), ["F009 1:1"]);
}

#[test]
fn returns_of_the_wrong_kind_is_f009_and_doc_of_the_wrong_kind_w127() {
    let text = "```compmd function=tides\nreturns: [string]\ndoc: 3\n---\n\"high\"\n```\n";
    assert_eq!(codes_at(text), ["F009 2:10", "W127 3:6"]);
}

#[test]
fn a_long_form_param_gives_its_type_and_default() {
    let text = "```compmd function=knots\nparams:\n  speed: {type: int, default: 3}\nreturns: int\n---\nspeed * 2\n```\n";
    assert_eq!(codes_at(text), Vec::<String>::new());
}
