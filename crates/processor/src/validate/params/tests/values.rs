//! A param's key and value against what the component takes: unknown keys (F008), values outside their type or
//! grammar (F009), and the types of expressions (F024), with the fixes they suggest.

use crate::validate::testing::{codes_at, fixes};

#[test]
fn a_value_its_param_doesnt_take_is_refused_with_the_nearest_token_as_its_fix() {
    let text =
        "::: box {border-radius=\"fulll\" padding=wide}\nThe ferry leaves at six.\n::: /box\n";
    assert_eq!(codes_at(text), ["F009 1:24", "F009 1:40"]);
    assert_eq!(fixes(text), ["full"], "`wide` is near no token");
}

#[test]
fn a_param_nothing_declares_is_ignored_with_the_nearest_name_as_its_fix() {
    let text = "::: box {pading=m tone=loud}\nText.\n::: /box\n";
    assert_eq!(codes_at(text), ["F008 1:10", "F008 1:19"]);
    assert_eq!(fixes(text), ["padding"]);
}

#[test]
fn display_contents_is_for_a_definitions_fence_only() {
    let text = "::: box {display=contents}\nText.\n::: /box\n";
    assert_eq!(codes_at(text), ["F009 1:18"]);
}

#[test]
fn a_grid_area_names_an_area_of_the_box_it_is_placed_in_when_those_are_known() {
    let text = "---\narea: side\n---\n\n::: box {display=grid grid-template-areas=\"'head head' 'side main'\"}\n::: box {grid-area=head}\nTop.\n::: /box\n\n::: box {grid-area=mian}\nBody.\n::: /box\n\n::: box {grid-area=\"{{md.doc.area}}\"}\nDecided as it renders.\n::: /box\n::: /box\n\n::: box {display=grid grid-template-areas=(\"'a b'\")}\n::: box {grid-area=anything}\nIts areas aren't known.\n::: /box\n::: /box\n";
    assert_eq!(codes_at(text), ["F009 10:20"]);
    assert_eq!(fixes(text), ["main"]);
}

#[test]
fn a_common_param_is_written_as_is_where_it_takes_no_expression() {
    let text = "::: box {controls=(true) lang=\"{{md.doc.missing}}\"}\nText.\n::: /box\n";
    assert_eq!(codes_at(text), ["F009 1:19", "F014 1:34"]);
}

#[test]
fn an_expression_of_a_removed_function_is_refused_with_its_rewrite_as_the_fix() {
    let text = "---\ntags: [b, a]\n---\n\n:value[none]{of=(string(md.sort(md.doc.tags)))}\n";
    assert_eq!(codes_at(text), ["F024 5:28"]);
    assert_eq!(fixes(text), ["md.doc.tags.sort()"]);
}

#[test]
fn values_of_shows_an_optional_and_other_params_take_their_type() {
    let text = "---\ntitle: Harbour\n---\n\n:value[none]{of=(md.doc.?subtitle)}\n\n::: box {padding=(1)}\nText.\n::: /box\n";
    assert_eq!(codes_at(text), ["F024 7:19"]);
}
