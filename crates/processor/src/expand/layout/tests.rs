//! The layout checks, each on a document whose boxes show when it warns and when it doesn't.

use crate::expand;
use crate::testing::{codes_at, expanded};

fn layout(text: &str) -> Vec<String> {
    codes_at(&expanded(text, &expand::Options::default()))
}

#[test]
fn a_box_placing_all_its_blocks_by_position_needs_a_height_where_it_does() {
    let text = "::: box\nIts flow gives it a height.\n\n::: box {inset-block-start=1rem}\nPositioned.\n::: /box\n::: /box\n\n::: box {md:height=10rem}\n::: box {md:inset-inline-start=50%}\nFrom md up, where it has a height.\n::: /box\n::: /box\n\n::: box {md:height=10rem}\n::: box {inset-inline-start=50%}\nBelow md too, where it has none.\n::: /box\n::: /box\n\n::: box {aspect-ratio=16/9}\n::: box {inset-inline-end=0 inset-block-end=0}\nSized by its ratio.\n::: /box\n::: /box\n\n::: box {inset-inline-start=1rem}\nAt the top level.\n::: /box\n";
    assert_eq!(
        layout(text),
        ["W119 15:1", "W119 27:1"],
        "the box below md, not its block; and the block at the top level"
    );
}

#[test]
fn a_block_whose_blocks_use_breakpoints_needs_a_width_where_its_content_would_give_one() {
    let text = "::: stack\n::: box {align-self=center}\n::: box {show=md}\nCentered in a column.\n::: /box\n::: /box\n\n::: box {align-self=stretch}\n::: box {show=md}\nStretched.\n::: /box\n::: /box\n::: /stack\n\n::: row\n::: box\n::: box {hide=lg}\nIn a row.\n::: /box\n::: /box\n\n::: box {width=20rem}\n::: box {hide=lg}\nWith a width.\n::: /box\n::: /box\n::: /row\n\n::: grid\n::: box {justify-self=end}\n::: box {md:padding=s}\nPlaced in its cell.\n::: /box\n::: /box\n::: /grid\n\n::: box {height=10rem}\n::: box {inset-inline-start=0}\n::: box {show=md}\nPositioned from one side.\n::: /box\n::: /box\n\n::: box {inset-inline-start=0 inset-inline-end=0}\n::: box {show=md}\nPositioned from both.\n::: /box\n::: /box\n::: /box\n";
    assert_eq!(
        layout(text),
        ["W114 2:1", "W114 16:1", "W114 30:1", "W114 38:1"]
    );
}

#[test]
fn a_box_that_stretches_its_link_holds_one() {
    let text = "::: box {stretch-link}\nNo link here.\n::: /box\n\n::: box {stretch-link}\n**[The tide table](tides.comp.md)**\n::: /box\n";
    assert_eq!(layout(text), ["W124 1:1"]);
}

#[test]
fn a_box_that_fits_an_image_holds_one() {
    let text = "::: box {aspect-ratio=1 object-fit=cover}\n![Boats at the quay](harbour.jpg)\n::: /box\n\n::: box {object-position=end}\nNo image here.\n::: /box\n";
    assert_eq!(layout(text), ["W125 5:1"]);
}

#[test]
fn a_boxs_text_contrasts_with_its_background_at_every_breakpoint() {
    let text = "::: box {color=#777 background=#888}\nGrey on grey.\n::: /box\n\n::: box {color=#000 background=#fff md:background=#111}\nDark from md up.\n::: /box\n\n::: box {color=#000 background=#fff}\nBlack on white.\n::: /box\n";
    assert_eq!(layout(text), ["W126 1:1", "W126 5:1"]);
}
