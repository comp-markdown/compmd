//! What an edit says changed, and the tree it changes.

use super::*;

#[test]
fn an_edit_says_which_blocks_changed() {
    let options = ParseOptions::default();
    let text = "One.\n\nTwo.\n\n```compmd component=note\n---\nHi.\n```\n\nThree.\n\nSee [l].\n";
    let change = |start, inserted: &str| {
        let edit = TextEdit {
            start,
            end: start,
            text: inserted.into(),
        };
        reparsed(parse_document(text, &options), text, &edit, &options).2
    };
    let Change::Blocks(typed) = change(9, "!") else {
        panic!("a block changed");
    };
    assert_eq!((typed.blocks, typed.inserted), (1..2, 1));
    assert_eq!(typed.moved.from.offset, 12, "from the definition on");
    assert_eq!(
        typed.moved.by,
        Move {
            lines: 0,
            offset: 1
        }
    );
    assert_eq!(change(43, "!"), Change::Whole, "in a definition");
    assert_eq!(
        change(0, "---\na: 1\n---\n\n"),
        Change::Whole,
        "frontmatter"
    );
    let Change::Blocks(defined) = change(50, "[l]: /y\n\n") else {
        panic!("blocks changed");
    };
    assert_eq!(
        (defined.blocks, defined.inserted, defined.moved),
        (3..5, 3, EditShift::NOTHING),
        "the definition, and the reference it makes a link"
    );
}

#[test]
fn an_edit_changes_a_tree_nothing_else_shares_in_place() {
    let options = ParseOptions::default();
    let text = "One.\n\nTwo.\n\nThree.\n";
    let parsed = parse_document(text, &options);
    let tree = Rc::as_ptr(&parsed.root);
    let edit = TextEdit {
        start: 9,
        end: 9,
        text: "!".into(),
    };
    let (_, edited, _) = reparsed(parsed, text, &edit, &options);
    assert_eq!(Rc::as_ptr(&edited.root), tree);
    let shared = Rc::clone(&edited.root);
    let (_, copied, _) = reparsed(edited, "One.\n\nTwo!.\n\nThree.\n", &edit, &options);
    assert_ne!(Rc::as_ptr(&copied.root), Rc::as_ptr(&shared));
    assert_eq!(
        shared.children.len(),
        3,
        "a tree another holds stays as it was"
    );
}
