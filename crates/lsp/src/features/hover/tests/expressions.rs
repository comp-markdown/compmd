//! Hovers in expressions and interpolations, on frontmatter keys and on types.

use super::{hovered, text_at};

#[test]
fn operators_and_literals_in_an_expression() {
    let (member, range) =
        hovered("::: if {when=(\"a\" i|n [\"a\"])}\nYes.\n::: /if\n").expect("a hover");
    assert!(
        member.starts_with("**`in`**\n\n```cel\na in b\n```"),
        "{member}"
    );
    assert!(
        member.contains("`\"b\" in [\"a\", \"b\"]` gives `true`"),
        "{member}"
    );
    assert_eq!((range.start.character, range.end.character), (18, 20));
    let optional = text_at("::: box {padding=(md.doc|.?a.orValue(1))}\n::: /box\n");
    assert!(optional.starts_with("**`.?`**"), "{optional}");
    let raw = text_at("::: box {class=(r\"\\d|+\")}\n::: /box\n");
    assert!(raw.starts_with("**`raw string`**"), "{raw}");
}

#[test]
fn paths_functions_frontmatter_keys_and_types() {
    let path = text_at("Hello {{ md.do|c.title }}.\n");
    assert!(path.starts_with("`md.doc`"), "{path}");
    let function = text_at("::: box {padding=(md.numb|er(1))}\n::: /box\n");
    assert!(
        function.starts_with("**`md.number`**\n\n```cel\n"),
        "{function}"
    );
    assert!(function.contains("(spec §8.2)"), "{function}");
    let nothing = text_at("::: box {padding=(md.nop|e(1))}\n::: /box\n");
    assert!(
        nothing.starts_with("**`md.nope`** is no function"),
        "{nothing}"
    );
    assert!(text_at("---\nmd:\n  la|ng: en\n---\n").starts_with("`md.lang`: "));
    assert!(text_at("---\nmd:\n  inputs:\n    n: num|ber\n---\n").starts_with("**`number`**: "));
    assert!(
        text_at("---\nmd:\n  inputs:\n    n: numbr|\n---\n").starts_with("**`numbr`** is no type")
    );
}

#[test]
fn a_path_lists_its_fields_and_a_key_compmd_doesnt_read_says_so() {
    let path =
        text_at("---\ntitle: Harbour notes\nport: Oslo\n---\n\nHello {{ md.do|c.title }}.\n");
    assert!(
        path.ends_with("\n\nFields: `port: string`, `title: string`"),
        "{path}"
    );
    assert_eq!(
        text_at("---\nmd:\n  nop|e: 1\n---\n"),
        "`md.nope` isn't a key CompMD reads\n\n---\n\n**W111** unknown key `md.nope`, ignored"
    );
}
