//! An example's stages as its document is edited and loaded again.

use super::*;

#[test]
fn an_edit_elsewhere_keeps_an_example_and_what_it_reported() {
    let processor = expanded(INDENTED, &expand::Options::default());
    let end = INDENTED.chars().count();
    let edited = processor.edit(&TextEdit {
        start: end,
        end,
        text: "\nThe ferry leaves at six.\n".into(),
    });
    assert_eq!(codes_at(&edited), ["F008 4:12", "F014 5:13"]);
    let moved = edited.edit(&TextEdit {
        start: 0,
        end: 0,
        text: "Notes.\n\n".into(),
    });
    assert_eq!(codes_at(&moved), ["F008 6:12", "F014 7:13"]);
}

#[test]
fn loading_again_takes_the_examples_back_with_the_document() {
    let text = "```compmd {render=output}\n---\nmd:\n  data:\n    - from: ./tides.csv\n      as: tides\n---\nTides.\n```\n";
    let loaded = validated(text).load(context(), (), ());
    assert_eq!(codes_at(&loaded), ["F026 5:13"]);
    let again = loaded.reload(context(), (), ());
    assert_eq!(codes_at(&again), ["F026 5:13"], "once, not twice");
}

#[test]
fn an_example_still_validated_is_validated_again_as_it_is() {
    let stage = Stage::Validated(Box::new(validated("::: box {pading=m}\n::: /box\n")));
    assert_eq!(codes_at(&stage.validated_again()), ["F008 1:10"]);
}

#[test]
fn a_loaded_example_gives_what_stages_1_to_3_made() {
    let loaded = validated("::: box\nTides.\n::: /box\n").load(context(), (), ());
    let stage = Stage::Loaded(Box::new(loaded));
    assert_eq!(stage.validated().kept, 0);
}
