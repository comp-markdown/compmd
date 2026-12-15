//! Where a param's diagnostics are: an unknown key over the key, a refused value over the value, and the rest over
//! the whole param, so an editor marks what is wrong, not its first character.

use crate::validate::testing::codes_over;

#[test]
fn an_unknown_param_is_marked_over_its_key() {
    let text = "::: box {colour=red}\nThe tide comes in at six.\n::: /box\n";
    assert_eq!(codes_over(text), ["F008 1:10-1:16"]);
}

#[test]
fn a_value_its_param_doesnt_take_is_marked_over_the_value() {
    let text = "```jsx component=chart\nexport default function Chart() { return null; }\n```\n\n:: chart[Sales] {width=wide}\n";
    assert_eq!(codes_over(text), ["W105 1:1", "F009 5:24-5:28"]);
}

#[test]
fn a_breakpoint_where_none_is_taken_is_marked_over_the_whole_param() {
    let text = "```jsx component=chart\nexport default function Chart() { return null; }\n```\n\n```compmd component=chart signature\nparams:\n  size: number\n```\n\n:: chart[Sales] {size=2 md:size=3 xl:gap=m}\n";
    assert_eq!(codes_over(text), ["F008 10:25-10:34", "F008 10:35-10:43"]);
}

#[test]
fn a_param_for_a_box_a_component_hasnt_is_marked_over_the_whole_param() {
    let text = "```compmd component=tiles {display=contents}\nslots: [default]\n---\n{{md.slot}}\n```\n\n::: tiles {.wide padding=s}\nTide tables.\n::: /tiles\n";
    assert_eq!(codes_over(text), ["W120 7:12-7:17", "W120 7:18-7:27"]);
}
