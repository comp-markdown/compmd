//! A function's hint, a literal's, and what a namespace offers.

use super::*;

#[test]
fn an_expression_names_its_paths_and_functions() {
    let exists = books(&format!(
        "::: if {{when=(md.data.books.exi{CARET}sts(b, !b.read))}}\nYes.\n::: /if\n"
    ));
    let subject = &exists["subject"];
    assert_eq!(
        (&subject["kind"], &subject["name"]),
        (&json!("function"), &json!("exists"))
    );
    assert_eq!(
        subject["function"]["signatures"][0]["written"],
        "list | map.exists(x: name, predicate: bool) → bool"
    );
    assert_eq!(subject["function"]["kind"], "macro");
    assert_eq!(exists["range"], range(13, 29, 35));
    assert!(texts(&exists).contains(&"filter") && !texts(&exists).contains(&"has"));
    let detail = |found: &Value, label: &str| {
        found["completions"]
            .as_array()
            .and_then(|all| all.iter().find(|completion| completion["label"] == label))
            .map(|completion| completion["detail"].clone())
    };
    assert_eq!(
        detail(&exists, "size"),
        Some(json!("string | list | map.size() → int")),
        "a method's signature, after a `.`"
    );
    let local = books(&format!(
        "::: if {{when=(md.data.books.exists(b, !b.re{CARET}ad))}}\nYes.\n::: /if\n"
    ));
    assert_eq!(local["subject"]["name"]["type"], "bool");
    let var = books(&format!(
        "::: if {{when=(md.data.books.exists(b, !b{CARET}.read))}}\nYes.\n::: /if\n"
    ));
    assert_eq!(
        var["subject"]["name"]["about"],
        "each element of `md.data.books`"
    );
    let md = books(&format!(
        ":value[x]{{of=(md.cur{CARET}rency(1, \"USD\"))}}\n"
    ));
    assert_eq!(md["subject"]["name"], "md.currency");
    assert_eq!(
        md["subject"]["function"]["signatures"][0]["written"],
        "md.currency(n: number, code: string) → string"
    );
    assert_eq!(
        md["subject"]["function"]["examples"][0]["result"],
        "$120.00"
    );
    assert_eq!(
        detail(&md, "sum"),
        Some(json!("md.sum(list: list(number)) → double"))
    );
    let size = books(&format!(
        ":value[x]{{of=(string(si{CARET}ze(md.data.books)))}}\n"
    ));
    assert_eq!(
        size["subject"]["function"]["description"],
        "The length of a string, in characters, a list or a map."
    );
    assert!(texts(&size).contains(&"has") && !texts(&size).contains(&"trim"));
    assert_eq!(
        detail(&size, "size"),
        Some(json!("size(value: string | list | map) → int")),
        "a function's signature, not a method's"
    );
    let unknown = books(&format!(":value[x]{{of=(nothin{CARET}g(1))}}\n"));
    assert_eq!(unknown["subject"].get("function"), None);
    let text = books(&format!(":value[x]{{of=(\"a b{CARET}\")}}\n"));
    assert_eq!(
        (&text["subject"]["kind"], &text["subject"]["syntax"]["id"]),
        (&json!("syntax"), &json!("string")),
        "inside a string, the string literal's hint"
    );
    let number = books(&format!(":value[x]{{of=(string(1{CARET}2))}}\n"));
    assert_eq!(number["subject"]["syntax"]["id"], "int");
    let unclosed = books(&format!("::: if {{when=(md.input.si{CARET}nce"));
    assert_eq!(unclosed["subject"]["name"]["type"], "double");
    let quoted = books(&format!(
        "::: box {{title=\"In {{{{md.doc.tit{CARET}le}}}}\"}}\n::: /box\n"
    ));
    assert_eq!(
        quoted["subject"]["path"], "md.doc.title",
        "an interpolation in a string"
    );
}

#[test]
fn a_namespace_offers_its_functions() {
    let after = books(&format!(":value[x]{{of=(math.{CARET})}}\n"));
    let names = texts(&after);
    for name in ["round", "abs", "greatest", "least"] {
        assert!(names.contains(&name), "{name} in {names:?}");
    }
    let call = books(&format!(
        ":value[x]{{of=(string(math.gre{CARET}atest(1, 2)))}}\n"
    ));
    assert_eq!(call["subject"]["name"], "math.greatest");
    assert_eq!(
        call["subject"]["function"]["signatures"][0]["written"],
        "math.greatest(value: number) → number"
    );
    assert!(texts(&call).contains(&"least") && !texts(&call).contains(&"size"));
}
