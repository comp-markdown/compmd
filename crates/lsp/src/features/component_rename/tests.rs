use lsp_types::{Position, TextEdit, Uri, WorkspaceEdit};

use super::{prepare, rename};
use crate::features::testing::{asking, asking_in_project, caret, processed, project_folder};

/// `text` with `edits` made, its positions ASCII.
fn edited(text: &str, edits: &[TextEdit]) -> String {
    let offset = |position: Position| {
        text.split_inclusive('\n')
            .take(position.line as usize)
            .map(str::len)
            .sum::<usize>()
            + position.character as usize
    };
    let mut edits = edits.to_vec();
    edits
        .sort_by_key(|edit| std::cmp::Reverse((edit.range.start.line, edit.range.start.character)));
    let mut text = text.to_owned();
    for edit in edits {
        text.replace_range(
            offset(edit.range.start)..offset(edit.range.end),
            &edit.new_text,
        );
    }
    text
}

/// The position of the code point `at` of `text`, its lines ASCII.
fn position_of(text: &str, at: usize) -> Position {
    let before = &text[..at];
    Position {
        line: u32::try_from(before.matches('\n').count()).expect("a line"),
        character: u32::try_from(at - before.rfind('\n').map_or(0, |newline| newline + 1))
            .expect("a column"),
    }
}

/// `marked` (a document with the caret `|` on a name) renamed `new_name`, or why not.
fn renamed(marked: &str, new_name: &str) -> Result<String, String> {
    let (text, at) = caret(marked);
    let processor = processed(&text);
    asking(&text, &processor, &[], |asked| {
        let edit = rename(position_of(&text, at), new_name, asked).expect("a component named")?;
        Ok(edited(&text, edit_of(&edit, asked.uri)))
    })
}

fn edit_of<'a>(edit: &'a WorkspaceEdit, uri: &Uri) -> &'a [TextEdit] {
    edit.changes
        .as_ref()
        .and_then(|changes| changes.get(uri))
        .map_or(&[], Vec::as_slice)
}

const CARD: &str = "```compmd component=card\n---\n{{md.slot}}\n```\n\n";

#[test]
fn a_defined_component_where_it_is_defined_used_and_closed() {
    assert_eq!(
        renamed(&format!("{CARD}::: ca|rd\nText with :card[a]{{}}.\n::: /card\n"), "panel"),
        Ok("```compmd component=panel\n---\n{{md.slot}}\n```\n\n::: panel\nText with :panel[a]{}.\n::: /panel\n".to_owned())
    );
}

#[test]
fn prepared_on_the_name_and_refused_with_the_reason() {
    let (text, at) = caret(&format!("{CARD}::: |box\n::: /box\n\n:: card[x]\n"));
    let processor = processed(&text);
    asking(&text, &processor, &[], |asked| {
        let built_in = prepare(position_of(&text, at), asked).expect("a name");
        assert_eq!(
            built_in,
            Err("`box` is built in, and keeps its name".to_owned())
        );
        let card = position_of(&text, text.rfind("card").expect("a use"));
        let range = prepare(card, asked).expect("a name").expect("renamable");
        assert_eq!((range.start.character, range.end.character), (3, 7));
        assert_eq!(
            prepare(
                Position {
                    line: 2,
                    character: 0
                },
                asked
            ),
            None,
            "no name there"
        );
    });
    assert_eq!(
        renamed(&format!("{CARD}:: ca|rd[x]\n"), "2card"),
        Err(
            "`2card` isn't a component name: a letter, then letters, digits, `-` and `_`"
                .to_owned()
        )
    );
    assert_eq!(
        renamed(&format!("{CARD}:: ca|rd[x]\n"), "box"),
        Err("the document can already name `box`".to_owned())
    );
}

#[test]
fn an_import_changes_only_its_local_name() {
    let document = |names: &str, uses: &str| {
        format!(
            "---\nmd:\n  version: 1\n  import:\n    - from: ./kit.comp.md\n      names:{names}\n---\n\n{uses}\n"
        )
    };
    // Written again as the organize actions write it: an entry with `as` in block form.
    let aliased = "\n        - name: card\n          as: promo";
    assert_eq!(
        renamed(&document(" [card]", ":: ca|rd[x]"), "promo"),
        Ok(document(aliased, ":: promo[x]"))
    );
    assert_eq!(
        renamed(&document(aliased, ":: pro|mo[x]"), "card"),
        Ok(document(" [card]", ":: card[x]")),
        "back to the export's own name"
    );
    assert_eq!(
        renamed(&document(" \"*\"", ":: ca|rd[x]"), "promo"),
        Err("`card` may come with `names: \"*\"`: list it in its import to rename it".to_owned())
    );
}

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
            rename(position_of(&source, at), "panel", asked)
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
