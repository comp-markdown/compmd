//! Hints on a fence's language and its param list: a code renderer's, an example's, and a plain block's.

use super::*;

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
    let whisper = "```compmd component=whisper\nrenders: [shout]\n---\n{{code}}\n```\n\n";
    let ambiguous = hint(&format!("{shout}{whisper}```s{CARET}h\nhi\n```\n"));
    assert_eq!(
        texts(&ambiguous),
        Vec::<&str>::new(),
        "two renderers of `shout`"
    );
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
    assert_eq!(
        hint(&format!("```compmd  {CARET} {{render=both}}\n# A\n```\n")),
        Value::Null,
        "before the list"
    );
}
