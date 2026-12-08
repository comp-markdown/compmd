use crate::validate::testing::codes_at;

/// A `compmd` leaf, `compmd` containers (one `display=contents`, one whose fence asks for `expand`), a host component
/// and a code renderer.
const COMPONENTS: &str = "```compmd component=tag\n---\n**{{md.fallback}}**\n```\n\n```compmd component=flat {display=contents}\nslots: [default]\n---\n{{md.slot}}\n```\n\n```compmd component=frame {controls=expand}\nslots: [default]\n---\n{{md.slot}}\n```\n\n```compmd component=figure\nslots: [default]\n---\n{{md.slot}}\n```\n\n```js component=dial\nexport default function mount() {}\n```\n\n```compmd component=dial signature\nslots: [default]\n```\n\n```js component=plot\nexport default function mount() {}\n```\n\n```compmd component=plot signature\nrenders: plot\n```\n\n";

/// The line of the first line after [`COMPONENTS`].
const FIRST: usize = 40;

fn codes(uses: &str) -> Vec<String> {
    codes_at(&format!("{COMPONENTS}{uses}"))
}

#[test]
fn controls_on_an_inline_box_are_w130_and_ignored() {
    assert_eq!(
        codes("A :tag[new]{controls} badge and :tag[a zoomed one]{zoom=fit}.\n"),
        [format!("W130 {FIRST}:13"), format!("W131 {FIRST}:52")],
        "an inline box has no control, so no `zoom` either"
    );
}

#[test]
fn zoom_on_a_box_without_the_zoom_control_is_w131() {
    let uses = "::: dial {zoom=fit}\n::: /dial\n\n::: frame {zoom=natural}\n::: /frame\n\n::: flat {zoom=fit}\n::: /flat\n\n```plot {render=source zoom=fit alt=\"A plot\"}\n1, 2\n```\n";
    assert_eq!(
        codes(uses),
        [
            format!("W131 {FIRST}:11"),
            format!("W131 {}:12", FIRST + 3),
            format!("W120 {}:11", FIRST + 6),
            format!("W131 {}:11", FIRST + 6),
            format!("W131 {}:24", FIRST + 9),
        ],
        "a host component's box, a fence's `expand` only, a `display=contents` component (no box: W120), a block shown as its source"
    );
}

#[test]
fn zoom_on_a_box_with_the_zoom_control_or_maybe_an_image_box_is_left_to_expanding() {
    let uses = "::: dial {controls zoom=fit}\n::: /dial\n\n::: frame {controls=zoom zoom=fit}\n::: /frame\n\n::: figure {zoom=natural}\n![A quay](quay.png)\n::: /figure\n\n::: box {zoom=fit}\n![A quay](quay.png)\n::: /box\n\n```plot {zoom=natural alt=\"A plot\"}\n1, 2\n```\n";
    assert_eq!(codes(uses), Vec::<String>::new());
}
