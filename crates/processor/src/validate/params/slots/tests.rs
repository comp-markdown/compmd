use crate::validate::testing::{codes_at, fixes};

const PANEL: &str = "```compmd component=panel\nslots: [default, footer]\n---\n{{md.slot}} {{md.slot.footer}}\n```\n\n```compmd component=aside\nslots: [side]\n---\n{{md.slot.side}}\n```\n\n";

#[test]
fn a_slot_the_component_doesnt_declare_is_f006_with_the_nearest_name_as_its_fix() {
    let text = format!("{PANEL}::: panel\nBody.\n:: #foter\nEnd.\n::: /panel\n");
    assert_eq!(codes_at(&text), ["F006 15:1"]);
    assert_eq!(fixes(&text), ["footer"]);
}

#[test]
fn no_default_slot_is_f006_only_for_content_before_the_first_slot_line() {
    let text = format!(
        "{PANEL}::: aside\n:: #side\nA note.\n::: /aside\n\n::: aside\nBefore.\n:: #side\nA note.\n::: /aside\n"
    );
    assert_eq!(codes_at(&text), ["F006 19:1"], "at `Before.`");
}
