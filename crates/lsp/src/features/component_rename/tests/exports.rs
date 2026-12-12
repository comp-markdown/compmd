//! An exported component renamed: its export entry, and the files that import it.

use std::path::Path;

use serde_json::{Map, Value, json};

use super::super::{names_lists, rename_imported_from};
use super::*;

#[test]
fn an_exported_component_is_renamed_in_the_files_that_import_it() {
    let root = project_folder("component-rename");
    let source = format!("---\nmd:\n  version: 1\n  export:\n    names: [card]\n---\n\n{CARD}");
    let plain = "---\nmd:\n  version: 1\n  import:\n    - from: ./kit.comp.md\n      names: [card]\n---\n\n:: card[x]\n";
    let aliased = "---\nmd:\n  version: 1\n  import:\n    - from: ./kit.comp.md\n      names:\n        - name: card\n          as: promo\n---\n\n:: promo[x]\n";
    let all = "---\nmd:\n  version: 1\n  import:\n    - from: ../kit.comp.md\n      names: \"*\"\n---\n\n:: card[x]\n";
    // Named by `name` alone; and an import of another file, a pack and a file with no frontmatter, left alone.
    let named = "---\nmd:\n  version: 1\n  import:\n    - from: ./other.comp.md\n      names: [card]\n    - from: \"@kit/ui\"\n      names: [badge]\n    - from: ./kit.comp.md\n      names:\n        - name: card\n---\n\n:: card[x]\n";
    let at = source.rfind("card\n").expect("the definition");
    let renames = asking_in_project(
        &root,
        &[
            ("plain.comp.md", plain),
            ("aliased.comp.md", aliased),
            ("notes/all.comp.md", all),
            ("named.comp.md", named),
            ("bare.md", "# Bare\n"),
        ],
        ("kit.comp.md", &source),
        |asked| {
            rename_component(position_of(&source, at), "panel", asked)
                .expect("a name")
                .expect("renamed")
        },
    );
    let file = |name: &str| {
        let path = root.join(name);
        let text = std::fs::read_to_string(&path).expect("written");
        let uri = crate::features::link_targets::uri_of(&path).expect("a URI");
        edited(&text, edit_of(&renames, &uri))
    };
    assert_eq!(file("kit.comp.md"), source.replace("card", "panel"));
    assert_eq!(file("plain.comp.md"), plain.replace("card", "panel"));
    assert_eq!(
        file("aliased.comp.md"),
        aliased.replace("name: card", "name: panel")
    );
    assert_eq!(
        file("notes/all.comp.md"),
        all.replace(":: card", ":: panel")
    );
    assert_eq!(
        file("named.comp.md"),
        "---\nmd:\n  version: 1\n  import:\n    - from: ./other.comp.md\n      names: [card]\n    - from: \"@kit/ui\"\n      names: [badge]\n    - from: ./kit.comp.md\n      names: [panel]\n---\n\n:: panel[x]\n"
    );
    assert_eq!(file("bare.md"), "# Bare\n");
}

#[test]
fn the_export_entry_follows_the_definition() {
    let document = |export: &str, name: &str| {
        format!(
            "---\nmd:\n  version: 1\n{export}---\n\n```compmd component={name}\n---\n{{{{md.slot}}}}\n```\n"
        )
    };
    let at = "ca|rd";
    assert_eq!(
        renamed(
            &document("  export:\n    names: [{ name: card, as: tile }]\n", at),
            "panel"
        ),
        Ok(document(
            "  export:\n    names:\n      - name: panel\n        as: tile\n",
            "panel"
        )),
        "its public name kept"
    );
    assert_eq!(
        renamed(&document("  export:\n    names: \"*\"\n", at), "panel"),
        Ok(document("  export:\n    names: \"*\"\n", "panel")),
        "every name exported"
    );
    assert_eq!(
        renamed(&document("  export:\n    pack: \"@kit/cards\"\n    names: \"*\"\n", at), "panel"),
        Err("the document is published by name and exports `names: \"*\"`: list `card` in `md.export` to rename it".to_owned())
    );
    assert_eq!(
        renamed(&document("", at), "panel"),
        Ok(document("", "panel")),
        "not exported"
    );
    assert_eq!(
        renamed(&document("", at), "card"),
        Ok(document("", "card")),
        "the same name"
    );
    assert_eq!(
        renamed(":: no|where[x]\n", "panel"),
        Err("`nowhere` is no component the document defines or imports".to_owned())
    );
}

#[test]
fn a_published_document_keeps_the_public_name() {
    let document = |names: &str, name: &str| {
        format!(
            "---\nmd:\n  version: 1\n  export:\n    pack: \"@kit/cards\"\n    names:{names}\n---\n\n```compmd component={name}\n---\n{{{{md.slot}}}}\n```\n"
        )
    };
    assert_eq!(
        renamed(&document(" [card]", "ca|rd"), "panel"),
        Ok(document("\n      - name: panel\n        as: card", "panel"))
    );
}

/// `value`, a JSON object, as a frontmatter's map.
fn frontmatter(value: Value) -> Map<String, Value> {
    match value {
        Value::Object(map) => map,
        _ => Map::new(),
    }
}

#[test]
fn only_listed_names_are_lists_to_rename_in() {
    let mut every = frontmatter(json!({ "md": { "export": { "names": "*" } } }));
    assert_eq!(names_lists(&mut every, "export").len(), 0);
}

#[test]
fn an_import_of_fonts_only_is_left_as_it_is() {
    let mut fonts = frontmatter(json!({ "md": { "import": [
        { "from": "./kit.comp.md", "fonts": ["quay"] },
        { "from": "./kit.comp.md", "names": [{ "name": "other" }] }
    ] } }));
    let before = fonts.clone();
    let uses = rename_imported_from(
        &mut fonts,
        Path::new("/site/notes.comp.md"),
        Path::new("/site/kit.comp.md"),
        "card",
        "panel",
    );
    assert_eq!(uses, None, "it imports no `card`");
    assert_eq!(fonts, before);
}
