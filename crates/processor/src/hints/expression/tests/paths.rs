//! A path's hint: what each step is, its type and fields, and what is offered after it.

use super::*;

#[test]
fn each_step_of_a_path_names_what_it_is() {
    let data = books(&format!("{{{{md.data.boo{CARET}ks}}}}\n"));
    assert_eq!(data["range"], range(13, 11, 16));
    let subject = &data["subject"];
    assert_eq!(
        (&subject["kind"], &subject["path"]),
        (&json!("path"), &json!("md.data.books"))
    );
    let name = &subject["name"];
    assert_eq!(name["about"], "data from `./books.csv`");
    assert_eq!(name["type"], "list(map(string, dyn))");
    assert_eq!(
        name["fields"],
        json!(["pages: double", "read: bool", "title: string"])
    );
    assert_eq!(
        texts(&data),
        [
            "books",
            "size",
            "all",
            "exists",
            "exists_one",
            "filter",
            "map",
            "transformList",
            "transformMap",
            "transformMapEntry"
        ],
        "a record's fields, then what a map is called with"
    );
    let md = books(&format!("{{{{m{CARET}d.doc.title}}}}\n"));
    assert_eq!(md["subject"]["path"], "md");
    assert!(
        md["subject"]["name"]["about"]
            .as_str()
            .is_some_and(|about| about.contains("`doc`"))
    );
    let title = books(&format!("{{{{ md.doc.ti{CARET}tle }}}}\n"));
    assert_eq!(
        (
            &title["subject"]["name"]["about"],
            &title["subject"]["name"]["type"]
        ),
        (&json!("the frontmatter's `title`"), &json!("string"))
    );
    assert_eq!(texts(&title)[..2], ["shelf", "title"]);
    let field = books(&format!("{{{{md.doc.shelf.na{CARET}me}}}}\n"));
    assert_eq!(
        field["subject"]["name"]["about"],
        "the frontmatter's `shelf.name`"
    );
    let input = books(&format!("{{{{md.input.sin{CARET}ce}}}}\n"));
    assert_eq!(
        input["subject"]["name"]["about"],
        "the input `since`, a number"
    );
    let colon = hint(&format!(
        "---\nreading: {{page:120}}\n---\n\n{{{{md.doc.reading.pa{CARET}ge}}}}\n"
    ));
    assert_eq!(
        colon["subject"]["name"]["about"],
        "`reading` has a key `page:120`; a colon needs a space after it to give `page` a value"
    );
    let unknown = books(&format!("{{{{md.doc.nothin{CARET}g}}}}\n"));
    assert_eq!(unknown["subject"]["name"].get("type"), None);
    assert_eq!(unknown["diagnostics"][0]["code"], "F014");
}

#[test]
fn after_md_the_names_and_the_functions_are_offered() {
    let json = books(&format!("{{{{md.{CARET}"));
    let names = texts(&json);
    for name in [
        "data",
        "doc",
        "input",
        "version",
        "encodeUriComponent",
        "today",
    ] {
        assert!(names.contains(&name), "{name} in {names:?}");
    }
    assert!(
        !names.contains(&"sortBy"),
        "a removed function isn't offered"
    );
    assert_eq!(json["range"], range(13, 6, 6));
    for (path, about) in [
        ("md.doc", "the frontmatter's own keys"),
        ("md.data", "the data the frontmatter imports"),
        ("md.input", "the inputs the reader sets"),
        (
            "md.version",
            "the CompMD version the document is written in",
        ),
        ("md.lang", "the document's language, a BCP 47 tag"),
        ("md.tz", "the render's time zone"),
        (
            "md.tzdb",
            "the release of the processor's own tzdb, which a pure expression's named time zones come from",
        ),
    ] {
        let json = books(&format!("{{{{{path}{CARET}}}}}\n"));
        assert_eq!(json["subject"]["name"]["about"], about, "{path}");
    }
    assert_eq!(
        books(&format!("{{{{md.doc.title}}}} {CARET}b\n")),
        Value::Null,
        "past the interpolation"
    );
    assert_eq!(
        books(&format!("\\{{{{md.do{CARET}c}}}}\n")),
        Value::Null,
        "escaped"
    );
}

#[test]
fn after_a_dot_a_value_offers_what_its_type_is_called_with() {
    let after = |frontmatter: &str, path: &str| {
        hint(&format!(
            "---\n{frontmatter}\n---\n\n{{{{{path}.{CARET}}}}}\n"
        ))
    };
    let title = after("title: Notes", "md.doc.title");
    let names = texts(&title);
    for name in ["contains", "startsWith", "lowerAscii", "split", "size"] {
        assert!(names.contains(&name), "{name} in {names:?}");
    }
    assert!(!names.contains(&"join") && !names.contains(&"map"));
    let detail = title["completions"]
        .as_array()
        .and_then(|all| {
            all.iter()
                .find(|completion| completion["label"] == "startsWith")
        })
        .map(|completion| completion["detail"].clone());
    assert_eq!(
        detail,
        Some(json!("string.startsWith(prefix: string) → bool"))
    );
    let list = after("tags: [a, b]", "md.doc.tags");
    let tags = texts(&list);
    for name in ["join", "map", "filter", "size"] {
        assert!(tags.contains(&name), "{name} in {tags:?}");
    }
    assert!(!tags.contains(&"contains"));
    assert_eq!(
        texts(&after("count: 3", "md.doc.count")),
        Vec::<&str>::new(),
        "a number is called with nothing"
    );
}

#[test]
fn a_definitions_body_sees_its_params() {
    let json = hint(&CARD.replacen("{{title}}", "{{tit‸le}}", 1));
    let name = &json["subject"]["name"];
    assert_eq!(name["about"], "a param of `card`: The card's heading.");
    assert_eq!(name["type"], "string");
    let kind = hint(&CARD.replacen("{{title}}", "{{ki‸nd}}", 1));
    assert_eq!(kind["subject"]["name"]["about"], "a param of `card`");
}

#[test]
fn a_caret_inside_a_string_names_the_string_not_a_path() {
    let inside = books(&format!(
        "::: if {{when=(md.doc.title == \"md.do{CARET}c\")}}\nYes.\n::: /if\n"
    ));
    assert_eq!(inside["subject"]["syntax"]["id"], "string");
}

#[test]
fn paths_through_fields_maps_and_lists() {
    let field = books(&format!("{{{{md.data.books.ti{CARET}tle}}}}\n"));
    assert_eq!(
        field["subject"]["name"]["about"],
        "the field `title` of `md.data.books`'s records"
    );
    assert_eq!(
        texts(&field),
        [
            "size",
            "reverse",
            "sort",
            "distinct",
            "flatten",
            "slice",
            "first",
            "last",
            "all",
            "exists",
            "exists_one",
            "filter",
            "map",
            "sortBy",
            "transformList",
            "transformMap",
            "transformMapEntry"
        ],
        "a list has no fields; of a list of records, no `join`"
    );
    let tags = hint(&format!(
        "---\ntags: [a, b]\n---\n\n{{{{md.doc.ta{CARET}gs}}}}\n"
    ));
    assert_eq!(tags["subject"]["name"]["type"], "list(string)");
    assert_eq!(tags["subject"]["name"].get("fields"), None);
    let text = books(&format!("{{{{md.doc.title.x{CARET}}}}}\n"));
    assert_eq!(
        text["subject"]["name"].get("type"),
        None,
        "a string has no fields"
    );
    let raw = hint_with(
        &format!(
            "---\nmd:\n  data:\n    - from: ./raw.json\n      as: raw\n---\n\n{{{{md.data.raw.a.b{CARET}}}}}\n"
        ),
        &[("raw.json", "{}")],
    );
    assert_eq!(
        raw["subject"]["name"]["type"], "dyn",
        "data without a schema"
    );
    let meta = hint(&format!(
        "```compmd component=chip\nparams:\n  meta: object\n---\n{{{{meta.x{CARET}}}}}\n```\n"
    ));
    assert_eq!(meta["subject"]["name"]["type"], "dyn", "a map's values");
    let slot = hint(&CARD.replacen("{{title}}", "{{md.slot.foo‸ter}}", 1));
    assert_eq!(
        slot["subject"]["name"]["about"],
        "the content of the slot `footer`"
    );
    let default = hint(&CARD.replacen("{{title}}", "{{md.sl‸ot}}", 1));
    assert_eq!(
        default["subject"]["name"]["about"],
        "the default slot's content"
    );
    let each = |path: &str| {
        books(&format!(
            "::: each {{in=(md.data.books) as=b}}\n{{{{md.loop.{path}{CARET}}}}}\n::: /each\n"
        ))["subject"]["name"]["about"]
            .clone()
    };
    assert_eq!(each("index"), "the element's position, from 0");
    assert_eq!(each("count"), "how many elements there are");
    assert_eq!(each("first"), "whether it is the first element");
    assert_eq!(each("last"), "whether it is the last element");
    assert_eq!(each("other"), Value::Null);
    let lp = books(&format!(
        "::: each {{in=(md.data.books) as=b}}\n{{{{md.lo{CARET}op}}}}\n::: /each\n"
    ));
    assert!(
        lp["subject"]["name"]["about"]
            .as_str()
            .is_some_and(|about| about.contains("`index`"))
    );
}
