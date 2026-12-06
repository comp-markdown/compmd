//! Hints on names: a component's, a code renderer's language, a built-in's, an unknown one's, a slot's.

use super::*;

#[test]
fn a_name_is_the_component_it_stands_for() {
    let json = hint(&format!(
        "{CARD}::: ca{CARET}rd {{title=\"Setup\"}}\nText.\n::: /card\n"
    ));
    assert_eq!(json["range"], range(12, 5, 9));
    let subject = &json["subject"];
    assert_eq!(
        (&subject["kind"], &subject["name"]),
        (&json!("component"), &json!("card"))
    );
    let card = &subject["component"];
    assert_eq!(
        (&card["kind"], &card["provided"]),
        (&json!("compmd"), &json!(false))
    );
    assert_eq!(card.get("file"), None, "defined in the document");
    assert_eq!(card["defined"]["start"], json!({ "line": 1, "column": 1 }));
    assert_eq!(card["signature"]["params"][1]["doc"], "The card's heading.");
    let completions = texts(&json);
    assert!(completions.contains(&"card") && completions.contains(&"box"));
    let closer = hint(&format!("{CARD}::: card {{title=x}}\n::: /c{CARET}ard\n"));
    assert_eq!(closer["range"], range(13, 6, 10));
    assert_eq!(closer["subject"]["name"], "card");
}

#[test]
fn a_component_with_a_parent_is_offered_only_inside_a_use_of_it() {
    let defined = "```compmd component=tabs\nslots: [default, aside]\n---\n{{md.slot}}\n```\n\n```compmd component=tab\nparent: tabs\nslots: [default]\n---\n{{md.slot}}\n```\n\n";
    let outside = hint(&format!("{defined}::: ta{CARET}\n"));
    let outside = texts(&outside);
    assert!(outside.contains(&"tabs") && !outside.contains(&"tab"));
    let inside = hint(&format!(
        "{defined}::: tabs\n::: box\n::: ta{CARET}\n::: /box\n::: /tabs\n"
    ));
    let inside = texts(&inside);
    assert!(
        inside.contains(&"tabs") && inside.contains(&"tab"),
        "at any depth: {inside:?}"
    );
    let in_slot = hint(&format!(
        "{defined}::: tabs\nText.\n\n:: #aside\n::: ta{CARET}\n::: /tabs\n"
    ));
    assert!(texts(&in_slot).contains(&"tab"), "in a named slot");
    let after = hint(&format!(
        "{defined}::: tabs\nText.\n::: /tabs\n\nMore text.\n\n::: ta{CARET}\n"
    ));
    assert!(!texts(&after).contains(&"tab"), "after its parent");
}

#[test]
fn a_rendered_code_blocks_language_and_params_are_its_renderers() {
    let shout = "```compmd component=shout\nrenders: [shout, yell]\nparams:\n  loud: boolean = false\n---\n{{code}}\n```\n\n";
    let language = hint(&format!("{shout}  ```ye{CARET}ll {{loud}}\nhi\n```\n"));
    assert_eq!(language["range"], range(9, 6, 10));
    assert_eq!(language["subject"]["kind"], "language");
    assert_eq!(language["subject"]["language"], "yell");
    assert_eq!(language["subject"]["renderer"], "shout");
    assert_eq!(language["subject"]["component"]["kind"], "compmd");
    assert_eq!(texts(&language), ["shout", "yell"]);
    let key = hint(&format!("{shout}```shout {{lo{CARET}ud}}\nhi\n```\n"));
    assert_eq!(key["subject"]["param"]["name"], "loud");
    assert_eq!(key["range"], range(9, 11, 15));
    let keys = texts(&key);
    assert!(keys.contains(&"alt") && keys.contains(&"render") && keys.contains(&"width"));
    assert!(!keys.contains(&"code"), "the block's text is `code`");
    let render = hint(&format!(
        "{shout}```shout {{render=b{CARET}oth}}\nhi\n```\n"
    ));
    assert_eq!(texts(&render), ["output", "source", "both"]);
    let alt = hint(&format!("{shout}```shout {{al{CARET}t=\"Hi\"}}\nhi\n```\n"));
    assert_eq!(alt["subject"]["param"]["origin"], "attribute");
    let controls = hint(&format!(
        "{shout}```shout {{controls=z{CARET}oom}}\nhi\n```\n"
    ));
    assert_eq!(
        controls["subject"]["param"]["default"], "true",
        "on by default"
    );
    assert_eq!(texts(&controls), ["true", "false"]);
    let before = hint(&format!("{shout}```shout {CARET}{{loud}}\nhi\n```\n"));
    assert_eq!(before.get("subject"), None, "before the list");
    assert_eq!(before["diagnostics"][0]["code"], "W101", "no `alt`");
    let body = hint(&format!("{shout}```shout\nh{CARET}i\n```\n"));
    assert_eq!(body, Value::Null, "the code itself");
    let plain = hint(&format!("```sh {{lo{CARET}ud}}\nhi\n```\n"));
    assert_eq!(plain, Value::Null, "no renderer");
    let no_list = hint(&format!("{shout}```shout {{alt=x}} {CARET}\nhi\n```\n"));
    assert_eq!(no_list, Value::Null, "past the list");
    let none = hint(&format!("{shout}```shout {CARET}\nhi\n```\n"));
    assert_eq!(none.get("subject"), None, "no list");
}

#[test]
fn every_fences_language_has_its_hint_an_empty_one_too() {
    let shout = "```compmd component=shout\nrenders: [shout]\n---\n{{code}}\n```\n\n";
    let plain = hint(&format!("{shout}```s{CARET}h\nhi\n```\n"));
    assert_eq!(
        plain["subject"],
        json!({ "kind": "language", "language": "sh" }),
        "no renderer"
    );
    assert_eq!(texts(&plain), ["shout"]);
    let empty = hint(&format!("{shout}```{CARET}\nhi\n```\n"));
    assert_eq!(empty["range"], range(7, 4, 4));
    assert_eq!(empty["subject"]["language"], "");
    assert_eq!(texts(&empty), ["shout"]);
    let tilde = hint(&format!("~~~ ye{CARET}ll\nhi\n~~~\n"));
    assert_eq!(tilde["subject"]["language"], "yell");
    assert_eq!(tilde["range"], range(1, 5, 9));
    let fence = hint(&format!("`{CARET}``sh\nhi\n```\n"));
    assert_eq!(fence, Value::Null, "in the fence");
}

#[test]
fn an_examples_params_are_render_the_common_params_class_and_id() {
    let render = hint(&format!("```compmd {{ren{CARET}der=both}}\n# A\n```\n"));
    assert_eq!(
        (
            &render["subject"]["component"],
            &render["subject"]["param"]["default"]
        ),
        (&json!("compmd"), &json!("source"))
    );
    let keys = texts(&render);
    assert!(
        keys.contains(&"render")
            && keys.contains(&"width")
            && keys.contains(&"class")
            && keys.contains(&"id")
    );
    assert!(
        !keys.contains(&"alt") && !keys.contains(&"lang"),
        "{keys:?}"
    );
    let value = hint(&format!("```compmd {{render=b{CARET}}}\n# A\n```\n"));
    assert_eq!(texts(&value), ["output", "source", "both"]);
    let language = hint(&format!("```comp{CARET}md {{render=both}}\n# A\n```\n"));
    assert_eq!(
        language["subject"],
        json!({ "kind": "language", "language": "compmd" }),
        "the language"
    );
    assert_eq!(
        hint(&format!("```compmd {CARET}\n# A\n```\n")),
        Value::Null,
        "no list"
    );
}

#[test]
fn a_built_in_is_cores_and_an_unknown_name_has_its_diagnostic() {
    let json = hint(&format!("::: bo{CARET}x\n::: /box\n"));
    let core = &json["subject"]["component"];
    assert_eq!(
        (&core["kind"], &core["file"], &core["provided"]),
        (
            &json!("processor"),
            &json!("@compmd/core@1.0.0/index.comp.md"),
            &json!(true)
        )
    );
    let unknown = hint(&format!("::: bxo{CARET}\n::: /bxo\n"));
    assert_eq!(unknown["subject"].get("component"), None);
    assert_eq!(unknown["diagnostics"][0]["code"], "F002");
    assert_eq!(unknown["diagnostics"][0]["fix"]["text"], "box");
    let typed = hint(&format!("::: car{CARET}"));
    assert_eq!(typed["subject"]["name"], "car", "a name being typed");
}

#[test]
fn a_host_language_component_without_a_signature_takes_the_universal_params() {
    let text = format!(
        "---\nmd:\n  import:\n    - from: ./Chart.jsx\n      names: [{{name: Chart, as: chart}}]\n---\n\n:: chart[C] {{{CARET}}}\n"
    );
    let json = hint_with(&text, &[("Chart.jsx", "export default () => null;")]);
    let params = names(&json);
    assert_eq!(params[0], "width");
    let name = hint_with(
        &text.replace("{‸}", "{}").replace(":: chart", ":: ch‸art"),
        &[("Chart.jsx", "export default () => null;")],
    );
    assert_eq!(name["subject"]["component"]["kind"], "jsx");
    assert_eq!(name["subject"]["component"]["file"], "Chart.jsx");
}

#[test]
fn a_slot_line_names_the_containers_slots() {
    let json = hint(&format!(
        "{CARD}::: card {{title=x}}\nBody.\n:: #foo{CARET}ter\nEnd.\n::: /card\n"
    ));
    assert_eq!(json["range"], range(14, 5, 11));
    let subject = &json["subject"];
    assert_eq!(
        (&subject["component"], &subject["slot"]),
        (&json!("card"), &json!("footer"))
    );
    assert_eq!(subject["slots"], json!(["default", "footer"]));
    assert_eq!(texts(&json), ["footer"]);
    let each = hint(&format!(
        "::: box\n::: each {{in=([1]) as=n}}\n{{{{n}}}}\n:: #emp{CARET}ty\nNone.\n::: /each\n::: /box\n"
    ));
    assert_eq!(
        each["subject"]["component"], "each",
        "the innermost container"
    );
    assert_eq!(texts(&each), ["before", "empty"]);
    let outside = hint(&format!(":: #foo{CARET}ter\n"));
    assert_eq!(outside["diagnostics"][0]["code"], "F015");
}
