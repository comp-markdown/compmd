use crate::validate::testing::codes_at;

#[test]
fn display_contents_is_bare_and_leaves_the_fence_nothing_else() {
    let text = "```compmd component=flat {md:display=contents}\n---\nFlat.\n```\n\n```compmd component=bare {display=contents padding=m .wide}\n---\nBare.\n```\n";
    assert_eq!(
        codes_at(text),
        ["F009 1:38", "W120 6:44", "W120 6:54"],
        "`flat`'s breakpoint refuses its `display=contents`, so it keeps its box"
    );
}

#[test]
fn a_compmd_fence_takes_boxs_params_and_a_host_fence_doesnt() {
    let text = "```compmd component=card {.wide #main gap=m display=grid tone=calm}\n---\nA card.\n```\n\n```jsx component=dial runtime=react@19 {padding=m gap=m display=contents}\nexport default () => null;\n```\n";
    assert_eq!(
        codes_at(text),
        ["W105 6:1", "F008 1:58", "F008 6:51", "F008 6:57"],
        "`dial` has no signature (W105); `tone`, and the host's `gap` and `display`, are no fence's"
    );
}
