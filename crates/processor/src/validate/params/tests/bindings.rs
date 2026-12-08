//! Params that bind: a name (F009, F013, W132), and an input by its name (F030), which a host component's binding
//! keeps out of data sources (F031).

use crate::validate::testing::codes_at;

#[test]
fn a_name_or_an_input_is_bound_as_written_not_by_an_expression() {
    let text = "---\nitems: [1]\nmd:\n  inputs:\n    since: date = (md.today())\n---\n\n::: each {in=(md.doc.items) as=(x)}\nItem.\n::: /each\n\n:: date-input[Since] {bind=(since)}\n:: date-input[Since] {bind=\"since\"}\n";
    assert_eq!(codes_at(text), ["F009 8:32", "F009 12:28", "F009 13:28"]);
}

#[test]
fn a_name_bound_is_neither_reserved_nor_a_namespace() {
    let text = "---\nitems: [1]\n---\n\n::: each {in=(md.doc.items) as=md}\nItem.\n::: /each\n\n::: each {in=(md.doc.items) as=math}\nItem.\n::: /each\n";
    assert_eq!(codes_at(text), ["F013 5:32", "W132 9:32"]);
}

#[test]
fn an_input_is_bound_when_it_is_declared_and_of_a_type_the_param_binds() {
    let text = "---\nmd:\n  inputs:\n    region: all | eu = all\n    since: date = (md.today())\n---\n\n:: date-input[Since] {bind=since}\n:: date-input[Wrong] {bind=region}\n:: number-input[Undeclared] {bind=count}\n";
    assert_eq!(codes_at(text), ["F030 9:28", "F030 10:35"]);
}

#[test]
fn an_input_a_host_component_binds_cant_be_sent_out_by_a_data_source() {
    let text = "---\nmd:\n  inputs:\n    port: string = harbour\n  data:\n    - from: ./tides-{{md.input.port}}.csv\n      as: tides\n---\n\n```jsx component=picker\nexport default function Picker() { return null; }\n```\n\n```compmd component=picker signature\nparams:\n  value: input<string>\n```\n\n:: picker[Port] {value=port}\n";
    assert_eq!(codes_at(text), ["F031 6:23"]);
}
