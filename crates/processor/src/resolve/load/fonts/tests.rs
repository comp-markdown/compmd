use super::*;
use crate::testing::{codes_at, validated_beside};

fn font(document: usize, name: &str) -> Font {
    Font {
        document: DocumentId(document),
        name: name.into(),
        family: String::new(),
        fallback: Fallback::Body,
        files: Vec::new(),
    }
}

/// Fonts a shared document declares and exports: `sans`, and `serif` with its heading fallback.
const ONE: &str = "---\nmd:\n  export:\n    fonts: \"*\"\n  fonts:\n    sans:\n      files: [{ from: ./sans.woff2 }]\n    serif:\n      fallback: heading\n      files: [{ from: ./serif.woff2 }]\n---\n";

fn fonts_of(text: &str, files: &[(&str, &str)]) -> Vec<String> {
    codes_at(&validated_beside(text, files))
}

#[test]
fn the_processed_documents_fonts_keep_their_names_and_others_take_the_next_free_one() {
    let mut fonts = vec![
        font(0, "serif"),
        font(0, "serif-2"),
        font(1, "serif"),
        font(1, "sans"),
    ];
    name_families(&mut fonts, DocumentId(1));
    let families: Vec<&str> = fonts.iter().map(|font| font.family.as_str()).collect();
    assert_eq!(families, ["serif-2", "serif-2-2", "serif", "sans"]);
}

#[test]
fn a_font_file_is_a_relative_woff2_or_woff_path() {
    for path in ["./a.woff2", "fonts/a.WOFF", "../x/a.woff"] {
        assert!(is_font_path(path), "{path}");
    }
    for path in [
        "https://a.org/a.woff2",
        "/a.woff2",
        "a.ttf",
        "a.woff2?v=1",
        ".woff2",
        "data:a.woff",
    ] {
        assert!(!is_font_path(path), "{path}");
    }
}

#[test]
fn a_font_is_named_once_with_a_name_no_token_has_and_a_fallback_of_three() {
    let text = "---\nmd:\n  fonts:\n    body:\n      files: [{ from: ./a.woff2 }]\n    \"bad name\":\n      files: [{ from: ./b.woff2 }]\n    quiet:\n      fallback: serif\n      files: [{ from: ./q.woff2 }]\n    empty:\n      fallback: mono\n---\n";
    assert_eq!(
        fonts_of(text, &[]),
        ["F013 4:5", "F009 6:5", "F009 9:17", "F009 11:5"],
        "a token's name, a name with a space, `serif` as a fallback, `empty` without files"
    );
}

#[test]
fn a_fonts_files_are_relative_woff_paths_in_its_root_each_of_a_weight_and_style_once() {
    let text = "---\nmd:\n  fonts:\n    mixed:\n      files:\n        - { from: \"https://fonts.example.com/m.woff2\" }\n        - { from: ./m.ttf }\n        - { from: ../m.woff2 }\n        - { weight: 600 }\n        - { from: ./m.woff2, weight: heavy }\n        - { from: ./m.woff2, style: slanted }\n        - { from: ./m.woff2 }\n        - { from: ./m-again.woff2 }\n        - { from: ./m-bold.woff2, weight: bold, style: italic }\n---\n";
    assert_eq!(
        fonts_of(text, &[]),
        [
            "F009 6:20",
            "F009 7:19",
            "F026 8:19",
            "F009 9:11",
            "F009 10:38",
            "F009 11:37",
            "F013 13:11",
        ],
        "the same weight and style twice is F013; bold italic is another"
    );
}

#[test]
fn an_import_takes_the_fonts_a_document_exports_under_the_names_it_gives() {
    let text = "---\nmd:\n  import:\n    - from: ./one.comp.md\n      fonts: \"*\"\n    - from: ./one.comp.md\n      fonts: [missing, { name: serif, as: mono }, { name: serif, as: title }, { name: sans, as: title }]\n    - from: ./gone.comp.md\n      fonts: [lost]\n    - from: ./gone.comp.md\n      fonts: \"*\"\n    - from: ./chart.jsx\n      fonts: [plot]\n---\n";
    assert_eq!(
        fonts_of(
            text,
            &[
                ("one.comp.md", ONE),
                ("chart.jsx", "export default () => null;\n")
            ]
        ),
        [
            "F021 7:15",
            "F013 7:32",
            "F013 7:87",
            "F026 8:13",
            "F026 10:13",
            "F021 13:15"
        ],
        "`mono` is a token's, and `title` is given twice"
    );
}

#[test]
fn a_document_exports_its_fonts_or_those_it_names_under_names_no_token_has() {
    let shelf = "---\nmd:\n  import:\n    - from: ./one.comp.md\n      fonts: [sans]\n  export:\n    fonts: [sans, { name: sans, as: mono }, { name: sans, as: plain }, nothing]\n---\n";
    let text = "---\nmd:\n  import:\n    - from: ./shelf.comp.md\n      fonts: [plain, sans]\n---\n\n::: box {font-family=plain}\nAn imported font, exported under another name.\n::: /box\n";
    assert_eq!(
        fonts_of(text, &[("one.comp.md", ONE), ("shelf.comp.md", shelf)]),
        ["F013 7:27"],
        "in the shelf, at the name exported as `mono`"
    );
}
