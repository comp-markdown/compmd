use crate::validate::testing::codes_at;

#[test]
fn a_fence_naming_no_component_is_code() {
    let text = "```compmd component=Bad!\n---\nText.\n```\n";
    assert_eq!(codes_at(text), Vec::<String>::new());
}

#[test]
fn text_after_a_fences_param_list_is_f011() {
    let text = "```compmd component=chip {padding=s} more\n---\nChip.\n```\n";
    assert_eq!(codes_at(text), ["F011 1:38"]);
    let unclosed = "```compmd component=chip {padding=\"s}\n---\nChip.\n```\n";
    assert_eq!(
        codes_at(unclosed),
        ["F011 1:35"],
        "at the quote that doesn't close"
    );
}

#[test]
fn a_long_form_file_param_has_no_default() {
    let text = "```compmd component=chip\nparams:\n  src: {type: file, default: ./a.png}\n---\nChip.\n```\n";
    assert_eq!(codes_at(text), ["F009 3:30"], "at its default");
}

#[test]
fn a_file_param_is_writable_only_when_its_declaration_lets_it_be() {
    use serde_json::json;
    let written = |declared: serde_json::Value| super::declaration("src", &declared, None).write;
    assert_eq!(
        written(json!({"type": "file", "write": true, "accept": [".excalidraw"]})),
        Some(true)
    );
    for unwritable in [
        json!({"type": "file", "write": false, "accept": [".excalidraw"]}),
        json!({"type": "file", "write": true}),
        json!({"type": "file", "write": true, "accept": []}),
        json!({"type": "file", "write": true, "read": false, "accept": [".excalidraw"]}),
        json!({"type": "file", "write": true, "accept": [".excalidraw", ".Comp.MD"]}),
        json!({"type": "string", "write": true, "accept": [".excalidraw"]}),
        json!("file"),
    ] {
        assert_eq!(written(unwritable.clone()), None, "{unwritable}");
    }
}

#[test]
fn renders_and_slots_of_the_wrong_kind_are_none() {
    let text = "```compmd component=chip\nrenders: 3\nslots: 3\n---\nChip.\n```\n\n:: chip[Chip]\n";
    assert_eq!(
        codes_at(text),
        Vec::<String>::new(),
        "no `code` param to give"
    );
}

#[test]
fn a_short_default_that_doesnt_parse_is_none_and_enum_alone_is_no_type() {
    let text = "```compmd component=chip\nparams:\n  label: string = \"open\n  tone: enum\n---\nChip.\n```\n";
    assert_eq!(codes_at(text), ["F037 4:9"]);
}
