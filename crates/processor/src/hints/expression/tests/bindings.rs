//! The names a template and a macro bind, and where they are bound.

use super::*;

#[test]
fn a_template_binds_its_name_and_md_loop() {
    let body = format!(
        "::: each {{in=(md.data.books) as=b}}\n{{{{b.ti{CARET}tle}}}}, {{{{md.loop.number}}}}\n::: /each\n"
    );
    let json = books(&body);
    assert_eq!(json["subject"]["name"]["type"], "string");
    assert_eq!(texts(&json)[..3], ["pages", "read", "title"]);
    let bound = books(&body.replacen("b.ti‸tle", "b‸.title", 1));
    assert_eq!(
        bound["subject"]["name"]["about"],
        "each element of `(md.data.books)`"
    );
    let number = books(
        &body
            .replacen('‸', "", 1)
            .replacen("md.loop.number", "md.loop.num‸ber", 1),
    );
    assert_eq!(
        (
            &number["subject"]["name"]["about"],
            &number["subject"]["name"]["type"]
        ),
        (
            &json!("the element's position, from 1, for display"),
            &json!("int")
        )
    );
    let one = books(&format!(
        "::: each {{in=[{{\"a\": 1}}] as=x}}\n{{{{x.{CARET}a}}}}\n::: /each\n"
    ));
    assert_eq!(one["subject"]["name"]["type"], "double", "a JSON list");
    let cel = books(&format!(
        "::: each {{in=([{{\"a\": 1}}]) as=x}}\n{{{{x.{CARET}a}}}}\n::: /each\n"
    ));
    assert_eq!(cel["subject"]["name"]["type"], "int", "a CEL list");
    let opener = books(&format!(
        "::: each {{in=(md.data.books) as=b}}\n{{{{b{CARET}}}}}\n:: #empty\n{{{{b}}}}\n::: /each\n"
    ));
    assert_eq!(
        opener["subject"]["name"]["about"],
        "each element of `(md.data.books)`"
    );
    let empty = books(&format!(
        "::: each {{in=(md.data.books) as=b}}\nB.\n:: #empty\n{{{{b{CARET}}}}}\n::: /each\n"
    ));
    assert_eq!(
        empty["subject"]["name"].get("about"),
        None,
        "`empty` binds nothing"
    );
}

#[test]
fn templates_without_a_list_bind_dyn() {
    let unbound = books(&format!(
        "::: each {{in=(md.data.books)}}\n{{{{b{CARET}}}}}\n::: /each\n"
    ));
    assert_eq!(unbound["subject"]["name"].get("about"), None, "no `as`");
    let bare = books(&format!(
        "::: each {{in=rows as=r}}\n{{{{r{CARET}}}}}\n::: /each\n"
    ));
    assert_eq!(bare["subject"]["name"]["about"], "each element of `rows`");
    let missing = books(&format!("::: each {{as=r}}\n{{{{r{CARET}}}}}\n::: /each\n"));
    assert_eq!(missing["subject"]["name"]["about"], "each element of `in`");
    let number = books(&format!(
        "::: each {{in=(5) as=r}}\n{{{{r{CARET}}}}}\n::: /each\n"
    ));
    assert_eq!(number["subject"]["name"]["type"], "dyn");
    let after = books(&format!(
        "::: each {{in=(md.data.books) as=b}}\nB.\n::: /each\n\n{{{{b{CARET}}}}}\n"
    ));
    assert_eq!(
        after["subject"]["name"].get("about"),
        None,
        "past the closer"
    );
}

#[test]
fn macros_bind_their_names_inside_them_only() {
    let closed = books(&format!(
        ":value[x]{{of=(string(md.data.books.exists(b, b.read) && b{CARET}))}}\n"
    ));
    assert_eq!(closed["subject"]["name"].get("about"), None);
    let unnamed = books(&format!(":value[x]{{of=(md.data.books.exists(x{CARET}"));
    assert_eq!(unnamed["subject"]["name"].get("about"), None, "no `,` yet");
    let nested = books(&format!(
        ":value[x]{{of=(string(md.data.books.exists(b, md.data.books.exists(c, c.re{CARET}ad))))}}\n"
    ));
    assert_eq!(nested["subject"]["name"]["type"], "bool");
    let opening = books(&format!(":value[x]{{of={CARET}(md.today())}}\n"));
    assert_eq!(opening["subject"]["kind"], "param", "on the `(`");
}
