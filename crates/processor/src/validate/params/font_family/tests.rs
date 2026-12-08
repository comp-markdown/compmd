use crate::testing::{codes_at, validated_beside};
use crate::validate::testing::{codes_at as validated_codes, fixes};

/// A shared document declaring and exporting the font `serif`.
const SERIF: &str = "---\nmd:\n  export:\n    fonts: \"*\"\n  fonts:\n    serif:\n      files: [{ from: ./serif.woff2 }]\n---\n";

#[test]
fn a_font_family_is_a_type_token_or_a_font_of_the_document() {
    let text = "---\nmd:\n  fonts:\n    harbour:\n      files: [{ from: ./harbour.woff2 }]\n    empty:\n      fallback: mono\n---\n\n::: box {font-family=heading}\n::: /box\n\n::: box {font-family=harbour}\n::: /box\n\n::: box {font-family=empty}\n::: /box\n\n::: box {font-family=harbor}\n::: /box\n";
    assert_eq!(
        validated_codes(text),
        ["F009 6:5", "F009 19:22"],
        "`empty` has no files, so its use is refused without a word of its own; `harbor` is no font"
    );
    assert_eq!(fixes(text), ["harbour"]);
}

#[test]
fn without_fonts_a_font_family_is_one_of_the_tokens() {
    assert_eq!(
        validated_codes("::: box {font-family=fancy}\n::: /box\n"),
        ["F009 1:22"]
    );
}

#[test]
fn a_font_family_given_by_an_expression_is_checked_at_render() {
    let text = "---\nface: mono\nmd:\n  fonts:\n    harbour:\n      files: [{ from: ./harbour.woff2 }]\n---\n\n::: box {font-family=(md.doc.face)}\n::: /box\n\n::: box {font-family=\"{{md.doc.face}}\"}\n::: /box\n";
    assert_eq!(
        validated_codes(text),
        Vec::<String>::new(),
        "an expression, and a quoted value with an interpolation"
    );
}

#[test]
fn a_font_two_wildcard_imports_give_is_f023() {
    let text = "---\nmd:\n  import:\n    - from: ./a.comp.md\n      fonts: \"*\"\n    - from: ./b.comp.md\n      fonts: \"*\"\n---\n\n::: box {font-family=serif}\n::: /box\n";
    let processor = validated_beside(text, &[("a.comp.md", SERIF), ("b.comp.md", SERIF)]);
    assert_eq!(codes_at(&processor), ["F023 10:22"]);
}
