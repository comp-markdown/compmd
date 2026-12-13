//! A signature's examples (spec §7.3) beyond the conformance set: processed with their document only when it has a
//! place in its root, kept through an edit that doesn't move them, and not shown, so their host-language components
//! are no renderer's.

use compmd::context::RenderContext;
use compmd::expand::Options;
use compmd::{Ambient, ParseOptions, Processor, TextEdit};
use std::collections::HashMap;
use std::rc::Rc;

fn context() -> RenderContext {
    RenderContext::new(0, "UTC", Rc::new(()))
}

fn process(path: &str, text: &str) -> Processor<compmd::processor::Expanded> {
    process_with(path, text, &Options::default())
}

fn process_with(
    path: &str,
    text: &str,
    options: &Options,
) -> Processor<compmd::processor::Expanded> {
    Processor::new(path, text)
        .parse(&ParseOptions::default())
        .resolve(HashMap::<String, String>::new(), (), &Ambient::default())
        .validate(&[])
        .load(context(), (), ())
        .expand(options)
}

#[test]
fn a_tool_gets_the_examples_of_the_components_a_document_imports() {
    let kit = "---\nmd:\n  export:\n    names: [tip]\n---\n\n```compmd component=tip\nexamples:\n  - |\n    :: tip[Bring a coat]\n---\n**Tip:** {{md.fallback}}\n```\n";
    let post = "---\nmd:\n  import:\n    - from: ./kit.comp.md\n      names: [{name: tip, as: hint}]\n---\n\n:: hint[Go early]\n";
    let files: HashMap<String, String> =
        HashMap::from([("kit.comp.md".to_string(), kit.to_string())]);
    let options = {
        let mut options = Options::default();
        options.component_examples = true;
        options
    };
    let processed = Processor::new("post.comp.md", post)
        .parse(&ParseOptions::default())
        .resolve(files.clone(), (), &Ambient::default())
        .validate(&[])
        .load(context(), (), ())
        .expand(&options);
    assert_eq!(found(&processed), []);
    let json = serde_json::to_value(processed.expanded()).expect("a tree");
    let listed = &json["componentExamples"]["hint"];
    assert_eq!(
        listed[0]["source"], ":: tip[Bring a coat]\n",
        "by the name the post gives it"
    );
    let drawn = listed[0]["document"].to_string();
    assert!(
        drawn.contains("\"Tip:\"") && drawn.contains("Bring a coat"),
        "drawn as the kit defines it: {drawn}"
    );
    let edited = processed.edit(&TextEdit {
        start: post.len() - 3,
        end: post.len() - 3,
        text: " now".into(),
    });
    let json = serde_json::to_value(edited.expanded()).expect("a tree");
    assert_eq!(
        json["componentExamples"]["hint"][0]["source"], ":: tip[Bring a coat]\n",
        "kept through an edit"
    );
    for (asked, options) in [
        ("nothing", Options::default()),
        ("a definition's examples", {
            let mut options = Options::default();
            options.definition_examples = true;
            options
        }),
    ] {
        let plain = Processor::new("post.comp.md", post)
            .parse(&ParseOptions::default())
            .resolve(files.clone(), (), &Ambient::default())
            .validate(&[])
            .load(context(), (), ())
            .expand(&options);
        let json = serde_json::to_value(plain.expanded()).expect("a tree");
        assert!(
            json.get("componentExamples").is_none(),
            "only where a tool asks for them, not when it asks for {asked}"
        );
    }
}

#[test]
fn a_tool_gets_the_built_ins_examples_too() {
    let processed = process_with(
        "post.comp.md",
        "::: box {padding=m}\nA walk along the quay.\n::: /box\n",
        &{
            let mut options = Options::default();
            options.component_examples = true;
            options
        },
    );
    assert_eq!(found(&processed), []);
    let json = serde_json::to_value(processed.expanded()).expect("a tree");
    let listed = json["componentExamples"]
        .as_object()
        .expect("listed")
        .keys()
        .collect::<Vec<_>>();
    assert_eq!(
        listed,
        ["box"],
        "the built-in the post uses, documented by @compmd/core"
    );
    let drawn = json["componentExamples"]["box"][0]["document"].to_string();
    assert!(drawn.contains("Opening hours"), "{drawn}");
}

#[test]
fn only_a_tool_that_lists_the_imported_components_examples_expands_the_whole_document_on_an_edit() {
    let kit = "---\nmd:\n  export:\n    names: [tip]\n---\n\n```compmd component=tip\nexamples:\n  - \":: tip[Bring a coat]\"\n---\n**Tip:** {{md.fallback}}\n```\n";
    let post = "---\nmd:\n  import:\n    - from: ./kit.comp.md\n      names: [tip]\n---\n\n:: tip[Go early]\n\nThe last line.\n";
    let files: HashMap<String, String> =
        HashMap::from([("kit.comp.md".to_string(), kit.to_string())]);
    let last = post.find("last").expect("a word");
    let replaced_from = |options: Options| {
        Processor::new("post.comp.md", post)
            .parse(&ParseOptions::default())
            .resolve(files.clone(), (), &Ambient::default())
            .validate(&[])
            .load(context(), (), ())
            .expand(&options)
            .edit(&TextEdit {
                start: last,
                end: last + 4,
                text: "final".into(),
            })
            .splice()
            .from
    };
    assert_eq!(
        replaced_from({
            let mut options = Options::default();
            options.definition_examples = true;
            options
        }),
        1,
        "an editor's preview: only the edited paragraph"
    );
    assert_eq!(
        replaced_from({
            let mut options = Options::default();
            options.component_examples = true;
            options
        }),
        0,
        "a list of the components: the whole document, whose components an edit may change"
    );
}

#[test]
fn a_tool_gets_each_definitions_examples_where_it_is_written() {
    let text = "Intro.\n\n```compmd component=note\nexamples:\n  - |\n    :: note[A note]\n  - \":: note[Another]\"\n---\nA *note*.\n```\n\nEnd.\n";
    let shown = process_with("post.comp.md", text, &{
        let mut options = Options::default();
        options.definition_examples = true;
        options
    });
    let json = serde_json::to_value(shown.expanded()).expect("a tree");
    let children = json["children"].as_array().expect("children");
    let kinds: Vec<&str> = children
        .iter()
        .map(|node| node["type"].as_str().unwrap_or_default())
        .collect();
    assert_eq!(
        kinds,
        ["paragraph", "code", "code", "paragraph"],
        "the examples in the definition's place"
    );
    let example = &children[1];
    assert_eq!(
        (&example["lang"], &example["render"], &example["value"]),
        (
            &serde_json::json!("compmd"),
            &serde_json::json!("both"),
            &serde_json::json!(":: note[A note]\n")
        )
    );
    assert_eq!(
        example["document"]["children"][0]["children"][0]["children"][0]["value"], "A ",
        "what the example draws: the note, its body `A *note*.`"
    );
    assert_eq!(children[2]["value"], ":: note[Another]");
    let json = serde_json::to_value(process("post.comp.md", text).expanded()).expect("a tree");
    assert_eq!(
        json["children"].as_array().map(Vec::len),
        Some(2),
        "without the option, a document renders as before"
    );
}

/// Each diagnostic, as `(code, line, column)`.
fn found(processor: &Processor<compmd::processor::Expanded>) -> Vec<(String, usize, usize)> {
    processor
        .diagnostics()
        .iter()
        .map(|d| (d.code.to_string(), d.range.start.line, d.range.start.column))
        .collect()
}

/// A note whose one example reads a key its frontmatter doesn't have: F014 on its line, 4, at column 23, past the
/// example's indentation.
const NOTE: &str = "```compmd component=note\nexamples:\n  - |\n    :: note[A note, {{md.doc.missing}}]\n---\nN.\n```\n";

#[test]
fn an_examples_diagnostics_are_the_documents() {
    assert_eq!(
        found(&process("post.comp.md", NOTE)),
        [("F014".to_string(), 4, 23)]
    );
}

#[test]
fn an_example_names_the_documents_components_its_own_first() {
    let family = "```compmd component=timeline\nslots: [default]\nexamples:\n  - |\n    ::: timeline\n    :: event[1897]\n    ::: /timeline\n---\n{{md.slot}}\n```\n\n```compmd component=event\n---\n{{md.fallback}}\n```\n";
    assert_eq!(
        found(&process("post.comp.md", family)),
        [],
        "`event` is the document's"
    );
    let own = "```compmd component=note\nexamples:\n  - |\n    ```compmd component=note\n    params:\n      size: number\n    ---\n    N.\n    ```\n\n    :: note[A note] {size=2}\n---\nN.\n```\n";
    assert_eq!(
        found(&process("post.comp.md", own)),
        [],
        "the example's own `note`, which takes `size`"
    );
}

#[test]
fn a_document_with_no_place_in_its_root_processes_no_signatures_example() {
    assert_eq!(found(&process("./post.comp.md", NOTE)), []);
}

#[test]
fn an_edit_keeps_an_example_where_it_is_and_processes_it_again_where_it_moved() {
    let text = format!("Intro.\n\n{NOTE}\nLast.\n");
    let processor = process("post.comp.md", &text);
    let last = text.find("Last").expect("a paragraph");
    let below = processor.edit(&TextEdit {
        start: last,
        end: last + 4,
        text: "End".into(),
    });
    assert_eq!(
        found(&below),
        [("F014".to_string(), 6, 23)],
        "an edit below it"
    );
    let above = below.edit(&TextEdit {
        start: 0,
        end: 0,
        text: "A new first line.\n\n".into(),
    });
    assert_eq!(
        found(&above),
        [("F014".to_string(), 8, 23)],
        "an edit above it moves it"
    );
    let fresh = process(
        "post.comp.md",
        &format!("A new first line.\n\n{}", text.replace("Last", "End")),
    );
    assert_eq!(above.diagnostics(), fresh.diagnostics());
}

#[test]
fn a_signatures_example_isnt_shown_so_its_components_are_no_renderers() {
    let hello = "```js component=hello\nexport default (target) => { target.textContent = \"hi\"; };\n```\n\n```compmd component=hello signature\nexamples:\n  - \":: hello[Hi]\"\n```\n";
    let processor = process("post.comp.md", hello);
    assert_eq!(found(&processor), []);
    assert_eq!(processor.host_components(), []);
    let json = serde_json::to_value(processor.expanded()).expect("a tree");
    assert_eq!(json["children"], serde_json::json!([]));
}
