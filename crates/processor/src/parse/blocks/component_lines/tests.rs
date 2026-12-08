use crate::nesting::NESTING;
use crate::testing::{codes_at, parsed};

fn codes(text: &str) -> Vec<String> {
    codes_at(&parsed(text))
}

#[test]
fn a_slot_given_twice_joins_the_first() {
    assert_eq!(
        codes("::: columns\n:: #left\nOne.\n\n:: #left\nTwo.\n::: /columns\n"),
        ["F007 5:1"]
    );
}

#[test]
fn a_closer_naming_no_open_container_closes_the_innermost() {
    assert_eq!(
        codes("::: box\nText.\n::: /row\n\n::: /box\n"),
        ["F003 3:1", "F005 5:1"],
        "`::: /row` closes the box, so `::: /box` closes nothing"
    );
}

#[test]
fn a_closer_in_a_list_item_never_closes_a_container_opened_outside_it() {
    assert_eq!(
        codes("::: box\n- An item\n  ::: /box\n::: /box\n"),
        ["F032 3:3"]
    );
    assert_eq!(
        codes("::: card\n> Quote.\n>\n> > ::: /card\n"),
        ["F032 4:5"],
        "two blocks in, the card closes at the end without F004"
    );
}

#[test]
fn a_continuation_line_adds_to_a_leaf_inside_a_container() {
    assert_eq!(
        codes("::: box\n:: icon[x]\n::: + size=m\n::: + size=l\n::: /box\n"),
        ["F017 4:7"],
        "`size` twice on the leaf"
    );
    assert_eq!(
        codes("Text.\n::: + size=m\n\n::: box\nText.\n::: + size=m\n::: /box\n"),
        ["F012 2:1", "F012 6:1"],
        "after no leaf, at the top or in a container"
    );
}

#[test]
fn an_inner_container_left_open_is_closed_by_its_outers_closer() {
    assert_eq!(codes("::: box\n::: row\nText.\n::: /box\n"), ["F004 2:1"]);
}

#[test]
fn a_leaf_past_the_nesting_limit_is_its_text() {
    let quotes = "> ".repeat(NESTING + 2);
    let parsed = parsed(&format!("{quotes}:: badge[high]\n"));
    assert_eq!(
        codes_at(&parsed),
        [format!("F038 1:{}", 2 * NESTING + 1)],
        "at the first quote past the limit"
    );
    let tree = serde_json::to_string(parsed.tree()).expect("a tree");
    assert!(tree.contains(r#""value":":: badge[high]""#), "{tree}");
}

#[test]
fn an_opener_past_the_nesting_limit_is_reported_once_with_those_inside_it() {
    let opening = "::: box\n".repeat(NESTING + 3);
    let closing = "::: /box\n".repeat(NESTING + 3);
    assert_eq!(
        codes(&format!("{opening}Deep.\n{closing}")),
        [format!("F038 {}:1", NESTING + 1)]
    );
}
